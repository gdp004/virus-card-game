'use strict';

const path = require('path');
const http = require('http');
const crypto = require('crypto');
const express = require('express');
const { Server } = require('socket.io');

const {
  MAX_PLAYERS,
  MIN_PLAYERS,
  createGame,
  applyPlayCard,
  applyDiscard,
  serializeStateForPlayer,
} = require('./engine');
const { chooseBotAction } = require('./bot');

const PORT = Number(process.env.PORT) || 3000;
const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' },
});

app.use(express.static(path.join(__dirname, '..', 'public')));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, rooms: rooms.size });
});

const rooms = new Map();
const socketMeta = new Map(); // socket.id -> { roomCode, playerId }

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const BOT_NAMES = ['Dr. Vance', 'Nurse Kai', 'Prof. Zuri', 'Medic Margo', 'Dr. Chen', 'Lab Tech Leo'];

function generateRoomCode() {
  for (let attempt = 0; attempt < 100; attempt++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return crypto.randomBytes(3).toString('hex').toUpperCase().slice(0, 5);
}

function sanitizeName(raw) {
  const cleaned = String(raw || '').trim().replace(/\s+/g, ' ').slice(0, 18);
  return cleaned || 'Player';
}

function pickNextAvatar(room) {
  const used = new Set(room.members.map((m) => m.avatar));
  for (let i = 0; i < 6; i++) {
    if (!used.has(i)) return i;
  }
  return room.members.length % 6;
}

function pickBotName(room) {
  const used = new Set(room.members.map((m) => m.name));
  for (const name of BOT_NAMES) {
    if (!used.has(name)) return name;
  }
  return `Bot ${room.members.filter((m) => m.isBot).length + 1}`;
}

function createRoom(hostName, socket, existingPlayerId) {
  const code = generateRoomCode();
  const hostId = existingPlayerId || `p_${crypto.randomBytes(6).toString('hex')}`;
  const room = {
    code,
    hostId,
    status: 'lobby', // 'lobby' | 'playing' | 'finished'
    members: [
      {
        id: hostId,
        name: sanitizeName(hostName),
        isBot: false,
        connected: true,
        socketId: socket.id,
        avatar: 0,
      },
    ],
    game: null,
    botTimer: null,
    cleanupTimer: null,
  };
  rooms.set(code, room);
  socketMeta.set(socket.id, { roomCode: code, playerId: hostId });
  socket.join(code);
  return { room, playerId: hostId };
}

function serializeRoom(room, viewerId) {
  return {
    code: room.code,
    hostId: room.hostId,
    status: room.status,
    youId: viewerId,
    canStart: room.members.length >= MIN_PLAYERS,
    members: room.members.map((m) => ({
      id: m.id,
      name: m.name,
      isBot: m.isBot,
      connected: m.isBot ? true : m.connected,
      avatar: m.avatar,
      isHost: m.id === room.hostId,
    })),
    game: room.game ? serializeStateForPlayer(room.game, viewerId) : null,
  };
}

function broadcastRoom(room) {
  for (const member of room.members) {
    if (!member.isBot && member.connected && member.socketId) {
      io.to(member.socketId).emit('room:state', serializeRoom(room, member.id));
    }
  }
}

function scheduleBotTurnIfNeeded(room) {
  if (room.botTimer) {
    clearTimeout(room.botTimer);
    room.botTimer = null;
  }
  if (!room.game || room.game.phase !== 'playing') return;

  const active = room.game.players[room.game.currentTurnIndex];
  if (!active || !active.isBot) return;

  const delay = 1050 + Math.floor(Math.random() * 550);
  room.botTimer = setTimeout(() => {
    room.botTimer = null;
    if (!room.game || room.game.phase !== 'playing') return;
    const current = room.game.players[room.game.currentTurnIndex];
    if (!current || !current.isBot) return;

    const decision = chooseBotAction(room.game, current.id);
    if (!decision) return;

    let res;
    if (decision.type === 'play') {
      res = applyPlayCard(room.game, current.id, decision);
    } else {
      res = applyDiscard(room.game, current.id, decision.cardIds);
    }
    if (!res.ok) return;

    if (room.game.phase === 'finished') {
      room.status = 'finished';
    }
    broadcastRoom(room);
    scheduleBotTurnIfNeeded(room);
  }, delay);
}

function scheduleCleanupIfEmpty(room) {
  if (room.cleanupTimer) {
    clearTimeout(room.cleanupTimer);
    room.cleanupTimer = null;
  }
  const hasConnectedHuman = room.members.some((m) => !m.isBot && m.connected);
  if (!hasConnectedHuman) {
    room.cleanupTimer = setTimeout(() => {
      if (room.botTimer) clearTimeout(room.botTimer);
      rooms.delete(room.code);
    }, 10 * 60 * 1000);
  }
}

io.on('connection', (socket) => {
  socket.on('room:create', (payload = {}, cb = () => {}) => {
    const prev = socketMeta.get(socket.id);
    if (prev) leaveCurrentSocket(socket);

    const { room, playerId } = createRoom(payload.name, socket, payload.playerId);
    cb({ ok: true, code: room.code, playerId });
    broadcastRoom(room);
  });

  socket.on('room:quick_solo', (payload = {}, cb = () => {}) => {
    const prev = socketMeta.get(socket.id);
    if (prev) leaveCurrentSocket(socket);

    const { room, playerId } = createRoom(payload.name, socket, payload.playerId);
    const botCount = Math.min(Math.max(Number(payload.botCount) || 3, 1), MAX_PLAYERS - 1);
    for (let i = 0; i < botCount; i++) {
      room.members.push({
        id: `bot_${crypto.randomBytes(4).toString('hex')}`,
        name: pickBotName(room),
        isBot: true,
        connected: true,
        socketId: null,
        avatar: pickNextAvatar(room),
      });
    }
    room.game = createGame(room.members);
    room.status = 'playing';
    cb({ ok: true, code: room.code, playerId });
    broadcastRoom(room);
    scheduleBotTurnIfNeeded(room);
  });

  socket.on('room:join', (payload = {}, cb = () => {}) => {
    const code = String(payload.code || '').trim().toUpperCase();
    const room = rooms.get(code);
    if (!room) {
      return cb({ ok: false, error: `Room "${code}" not found.` });
    }

    if (room.cleanupTimer) {
      clearTimeout(room.cleanupTimer);
      room.cleanupTimer = null;
    }

    // Reconnection check
    if (payload.playerId) {
      const existing = room.members.find((m) => !m.isBot && m.id === payload.playerId);
      if (existing) {
        existing.connected = true;
        existing.socketId = socket.id;
        if (payload.name) {
          existing.name = sanitizeName(payload.name);
          if (room.game) {
            const gp = room.game.players.find((p) => p.id === existing.id);
            if (gp) gp.name = existing.name;
          }
        }
        socketMeta.set(socket.id, { roomCode: code, playerId: existing.id });
        socket.join(code);
        cb({ ok: true, code: room.code, playerId: existing.id, reconnected: true });
        broadcastRoom(room);
        return;
      }
    }

    if (room.status !== 'lobby') {
      return cb({ ok: false, error: 'That game is already in progress.' });
    }
    if (room.members.length >= MAX_PLAYERS) {
      return cb({ ok: false, error: 'That room is full (max 6 players).' });
    }

    const playerId = payload.playerId || `p_${crypto.randomBytes(6).toString('hex')}`;
    room.members.push({
      id: playerId,
      name: sanitizeName(payload.name),
      isBot: false,
      connected: true,
      socketId: socket.id,
      avatar: pickNextAvatar(room),
    });
    socketMeta.set(socket.id, { roomCode: code, playerId });
    socket.join(code);
    cb({ ok: true, code: room.code, playerId });
    broadcastRoom(room);
  });

  socket.on('room:add_bot', (_payload = {}, cb = () => {}) => {
    const meta = socketMeta.get(socket.id);
    if (!meta) return cb({ ok: false, error: 'Not in a room.' });
    const room = rooms.get(meta.roomCode);
    if (!room || room.hostId !== meta.playerId) return cb({ ok: false, error: 'Only the host can add bots.' });
    if (room.status !== 'lobby') return cb({ ok: false, error: 'Game already started.' });
    if (room.members.length >= MAX_PLAYERS) return cb({ ok: false, error: 'Room is full (max 6 players).' });

    room.members.push({
      id: `bot_${crypto.randomBytes(4).toString('hex')}`,
      name: pickBotName(room),
      isBot: true,
      connected: true,
      socketId: null,
      avatar: pickNextAvatar(room),
    });
    cb({ ok: true });
    broadcastRoom(room);
  });

  socket.on('room:remove_member', (payload = {}, cb = () => {}) => {
    const meta = socketMeta.get(socket.id);
    if (!meta) return cb({ ok: false, error: 'Not in a room.' });
    const room = rooms.get(meta.roomCode);
    if (!room || room.hostId !== meta.playerId) return cb({ ok: false, error: 'Only the host can remove players.' });
    if (room.status !== 'lobby') return cb({ ok: false, error: 'Game already started.' });
    if (payload.memberId === room.hostId) return cb({ ok: false, error: 'Host cannot remove themselves.' });

    const target = room.members.find((m) => m.id === payload.memberId);
    if (!target) return cb({ ok: false, error: 'Player not found.' });

    room.members = room.members.filter((m) => m.id !== payload.memberId);
    if (target.socketId) {
      const targetSocket = io.sockets.sockets.get(target.socketId);
      if (targetSocket) {
        targetSocket.leave(room.code);
        targetSocket.emit('room:kicked');
        socketMeta.delete(target.socketId);
      }
    }
    cb({ ok: true });
    broadcastRoom(room);
  });

  socket.on('room:start', (_payload = {}, cb = () => {}) => {
    const meta = socketMeta.get(socket.id);
    if (!meta) return cb({ ok: false, error: 'Not in a room.' });
    const room = rooms.get(meta.roomCode);
    if (!room || room.hostId !== meta.playerId) return cb({ ok: false, error: 'Only the host can start the game.' });
    if (room.members.length < MIN_PLAYERS) return cb({ ok: false, error: 'Need at least 2 players to start.' });

    room.game = createGame(room.members);
    room.status = 'playing';
    cb({ ok: true });
    broadcastRoom(room);
    scheduleBotTurnIfNeeded(room);
  });

  socket.on('room:rematch', (_payload = {}, cb = () => {}) => {
    const meta = socketMeta.get(socket.id);
    if (!meta) return cb({ ok: false, error: 'Not in a room.' });
    const room = rooms.get(meta.roomCode);
    if (!room) return cb({ ok: false, error: 'Room not found.' });
    if (room.hostId !== meta.playerId && room.status !== 'finished') {
      return cb({ ok: false, error: 'Only the host can restart right now.' });
    }
    if (room.botTimer) {
      clearTimeout(room.botTimer);
      room.botTimer = null;
    }
    room.game = createGame(room.members);
    room.status = 'playing';
    cb({ ok: true });
    broadcastRoom(room);
    scheduleBotTurnIfNeeded(room);
  });

  socket.on('game:play', (payload = {}, cb = () => {}) => {
    const meta = socketMeta.get(socket.id);
    if (!meta) return cb({ ok: false, error: 'Not in a room.' });
    const room = rooms.get(meta.roomCode);
    if (!room || !room.game) return cb({ ok: false, error: 'No active game.' });

    const res = applyPlayCard(room.game, meta.playerId, payload);
    if (!res.ok) return cb(res);

    if (room.game.phase === 'finished') {
      room.status = 'finished';
    }
    cb({ ok: true });
    broadcastRoom(room);
    scheduleBotTurnIfNeeded(room);
  });

  socket.on('game:discard', (payload = {}, cb = () => {}) => {
    const meta = socketMeta.get(socket.id);
    if (!meta) return cb({ ok: false, error: 'Not in a room.' });
    const room = rooms.get(meta.roomCode);
    if (!room || !room.game) return cb({ ok: false, error: 'No active game.' });

    const res = applyDiscard(room.game, meta.playerId, payload.cardIds);
    if (!res.ok) return cb(res);

    cb({ ok: true });
    broadcastRoom(room);
    scheduleBotTurnIfNeeded(room);
  });

  socket.on('room:leave', (_payload = {}, cb = () => {}) => {
    leaveCurrentSocket(socket);
    cb({ ok: true });
  });

  socket.on('disconnect', () => {
    const meta = socketMeta.get(socket.id);
    if (!meta) return;
    socketMeta.delete(socket.id);
    const room = rooms.get(meta.roomCode);
    if (!room) return;

    const member = room.members.find((m) => m.id === meta.playerId);
    if (member && member.socketId === socket.id) {
      member.connected = false;
      member.socketId = null;
      broadcastRoom(room);
      scheduleCleanupIfEmpty(room);
    }
  });
});

function leaveCurrentSocket(socket) {
  const meta = socketMeta.get(socket.id);
  if (!meta) return;
  socketMeta.delete(socket.id);
  socket.leave(meta.roomCode);
  const room = rooms.get(meta.roomCode);
  if (!room) return;

  if (room.status === 'lobby') {
    room.members = room.members.filter((m) => m.id !== meta.playerId);
    if (room.hostId === meta.playerId) {
      const nextHuman = room.members.find((m) => !m.isBot);
      if (nextHuman) {
        room.hostId = nextHuman.id;
      } else {
        if (room.botTimer) clearTimeout(room.botTimer);
        rooms.delete(room.code);
        return;
      }
    }
    broadcastRoom(room);
    scheduleCleanupIfEmpty(room);
  } else {
    const member = room.members.find((m) => m.id === meta.playerId);
    if (member) {
      member.connected = false;
      member.socketId = null;
      broadcastRoom(room);
      scheduleCleanupIfEmpty(room);
    }
  }
}

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Virus card game server listening on http://localhost:${PORT}`);
});
