'use strict';

const {
  ORGANS,
  ORGAN_META,
  createDeck,
  shuffle,
  getSlotState,
  isSlotHealthyForWin,
  isSlotProtected,
} = require('./cards');

const HAND_SIZE = 3;
const MAX_PLAYERS = 6;
const MIN_PLAYERS = 2;

function createGame(playersInput, rng = Math.random) {
  if (playersInput.length < MIN_PLAYERS || playersInput.length > MAX_PLAYERS) {
    throw new Error(`Player count must be between ${MIN_PLAYERS} and ${MAX_PLAYERS}.`);
  }

  const deck = shuffle(createDeck(), rng);
  const players = playersInput.map((p) => ({
    id: p.id,
    name: p.name,
    isBot: Boolean(p.isBot),
    avatar: p.avatar || 0,
    hand: [],
    body: [],
  }));

  const state = {
    phase: 'playing', // 'playing' | 'finished'
    deck,
    discard: [],
    players,
    currentTurnIndex: Math.floor(rng() * players.length),
    turnNumber: 1,
    winnerId: null,
    lastAction: null,
    log: [],
    slotSeq: 1,
  };

  for (let i = 0; i < HAND_SIZE; i++) {
    for (const player of state.players) {
      drawCard(state, player, rng);
    }
  }

  pushLog(state, 'Game started! First to 4 healthy organs wins.', 'system');
  return state;
}

function drawCard(state, player, rng = Math.random) {
  if (state.deck.length === 0) {
    if (state.discard.length === 0) return null;
    state.deck = shuffle(state.discard, rng);
    state.discard = [];
    pushLog(state, 'Discard pile reshuffled into the deck.', 'system');
  }
  const card = state.deck.pop();
  if (card) player.hand.push(card);
  return card;
}

function refillHand(state, player, rng = Math.random) {
  let drawn = 0;
  while (player.hand.length < HAND_SIZE) {
    const card = drawCard(state, player, rng);
    if (!card) break;
    drawn++;
  }
  return drawn;
}

function pushLog(state, text, kind = 'info', meta = {}) {
  state.log.unshift({
    id: `l_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    turn: state.turnNumber,
    text,
    kind,
    ...meta,
  });
  if (state.log.length > 40) state.log.length = 40;
}

function findPlayer(state, playerId) {
  return state.players.find((p) => p.id === playerId) || null;
}

function hasOrgan(player, organ) {
  return player.body.some((slot) => slot.organ === organ);
}

function findSlot(player, slotId) {
  return player.body.find((slot) => slot.id === slotId) || null;
}

function findSlotByOrgan(player, organ) {
  return player.body.find((slot) => slot.organ === organ) || null;
}

function countHealthyOrgans(player) {
  const seen = new Set();
  for (const slot of player.body) {
    if (isSlotHealthyForWin(slot)) seen.add(slot.organ);
  }
  return seen.size;
}

function checkWinner(state, preferredPlayerId = null) {
  const ordered = [];
  if (preferredPlayerId) {
    const pref = findPlayer(state, preferredPlayerId);
    if (pref) ordered.push(pref);
  }
  for (let i = 0; i < state.players.length; i++) {
    const idx = (state.currentTurnIndex + i) % state.players.length;
    const p = state.players[idx];
    if (!ordered.includes(p)) ordered.push(p);
  }
  for (const p of ordered) {
    if (countHealthyOrgans(p) >= ORGANS.length) {
      return p;
    }
  }
  return null;
}

function getValidTargets(state, playerId, cardId) {
  if (state.phase !== 'playing') return { playable: false, reason: 'Game over' };
  const player = findPlayer(state, playerId);
  if (!player) return { playable: false, reason: 'Player not found' };
  if (state.players[state.currentTurnIndex].id !== playerId) {
    return { playable: false, reason: 'Not your turn' };
  }
  const card = player.hand.find((c) => c.id === cardId);
  if (!card) return { playable: false, reason: 'Card not in hand' };

  const others = state.players.filter((p) => p.id !== playerId);

  if (card.kind === 'organ') {
    if (hasOrgan(player, card.organ)) {
      return { playable: false, reason: `You already have a ${ORGAN_META[card.organ].label}.` };
    }
    return { playable: true, mode: 'self_body' };
  }

  if (card.kind === 'medicine') {
    const slot = findSlotByOrgan(player, card.organ);
    if (!slot) {
      return { playable: false, reason: `You need a ${ORGAN_META[card.organ].label} first.` };
    }
    if (isSlotProtected(slot)) {
      return { playable: false, reason: `Your ${ORGAN_META[card.organ].label} is already immunized.` };
    }
    return {
      playable: true,
      mode: 'self_slot',
      targets: [{ playerId: player.id, slotId: slot.id, organ: slot.organ, state: getSlotState(slot) }],
    };
  }

  if (card.kind === 'virus') {
    const targets = [];
    for (const opp of others) {
      const slot = findSlotByOrgan(opp, card.organ);
      if (slot && !isSlotProtected(slot)) {
        targets.push({ playerId: opp.id, slotId: slot.id, organ: slot.organ, state: getSlotState(slot) });
      }
    }
    if (targets.length === 0) {
      return { playable: false, reason: `No vulnerable ${ORGAN_META[card.organ].label} to infect.` };
    }
    return { playable: true, mode: 'enemy_slot', targets };
  }

  if (card.kind === 'treatment') {
    if (card.treatment === 'thief') {
      const targets = [];
      for (const opp of others) {
        for (const slot of opp.body) {
          if (!isSlotProtected(slot) && !hasOrgan(player, slot.organ)) {
            targets.push({ playerId: opp.id, slotId: slot.id, organ: slot.organ, state: getSlotState(slot) });
          }
        }
      }
      if (targets.length === 0) {
        return { playable: false, reason: 'No stealable organ you do not already have.' };
      }
      return { playable: true, mode: 'steal_slot', targets };
    }

    if (card.treatment === 'transplant') {
      const pairs = [];
      for (const mySlot of player.body) {
        if (isSlotProtected(mySlot)) continue;
        for (const opp of others) {
          for (const theirSlot of opp.body) {
            if (isSlotProtected(theirSlot)) continue;
            const sameType = mySlot.organ === theirSlot.organ;
            const playerOk = sameType || !hasOrgan(player, theirSlot.organ);
            const oppOk = sameType || !hasOrgan(opp, mySlot.organ);
            if (playerOk && oppOk) {
              pairs.push({
                mySlotId: mySlot.id,
                targetPlayerId: opp.id,
                targetSlotId: theirSlot.id,
              });
            }
          }
        }
      }
      if (pairs.length === 0) {
        return { playable: false, reason: 'No legal organ swap available.' };
      }
      return { playable: true, mode: 'transplant', pairs };
    }

    if (card.treatment === 'contagion') {
      const myInfected = player.body.filter((s) => getSlotState(s) === 'infected');
      const sources = [];
      for (const mySlot of myInfected) {
        const dests = [];
        for (const opp of others) {
          const oppSlot = findSlotByOrgan(opp, mySlot.organ);
          if (oppSlot && getSlotState(oppSlot) === 'healthy') {
            dests.push({ playerId: opp.id, slotId: oppSlot.id, organ: oppSlot.organ });
          }
        }
        if (dests.length > 0) {
          sources.push({
            mySlotId: mySlot.id,
            organ: mySlot.organ,
            destinations: dests,
          });
        }
      }
      if (sources.length === 0) {
        return { playable: false, reason: 'Need an infected organ and a matching healthy rival organ.' };
      }
      return { playable: true, mode: 'contagion', sources };
    }

    if (card.treatment === 'body_swap') {
      if (others.length === 0) {
        return { playable: false, reason: 'No other player to swap with.' };
      }
      return {
        playable: true,
        mode: 'body_swap',
        targets: others.map((o) => ({ playerId: o.id })),
      };
    }
  }

  return { playable: false, reason: 'Unknown card type.' };
}

function getAllPlayableInfo(state, playerId) {
  const player = findPlayer(state, playerId);
  if (!player) return {};
  const map = {};
  for (const card of player.hand) {
    map[card.id] = getValidTargets(state, playerId, card.id);
  }
  return map;
}

function applyPlayCard(state, playerId, payload, rng = Math.random) {
  if (state.phase !== 'playing') {
    return { ok: false, error: 'The game has already ended.' };
  }
  const current = state.players[state.currentTurnIndex];
  if (!current || current.id !== playerId) {
    return { ok: false, error: 'It is not your turn.' };
  }
  const cardIndex = current.hand.findIndex((c) => c.id === payload.cardId);
  if (cardIndex === -1) {
    return { ok: false, error: 'That card is not in your hand.' };
  }

  const card = current.hand[cardIndex];
  const valid = getValidTargets(state, playerId, card.id);
  if (!valid.playable) {
    return { ok: false, error: valid.reason || 'That card cannot be played right now.' };
  }

  let event = null;

  if (card.kind === 'organ') {
    current.hand.splice(cardIndex, 1);
    current.body.push({
      id: `s_${state.slotSeq++}`,
      organ: card.organ,
      card,
      modifiers: [],
    });
    const label = ORGAN_META[card.organ].label;
    event = {
      type: 'organ',
      fx: 'place',
      actorId: current.id,
      targetPlayerId: current.id,
      organ: card.organ,
      summary: `${current.name} placed a healthy ${label}.`,
    };
    pushLog(state, event.summary, 'organ', { actorId: current.id, organ: card.organ });
  } else if (card.kind === 'medicine') {
    const slot = findSlotByOrgan(current, card.organ);
    const prev = getSlotState(slot);
    current.hand.splice(cardIndex, 1);
    const label = ORGAN_META[card.organ].label;

    if (prev === 'healthy') {
      slot.modifiers.push(card);
      event = {
        type: 'medicine',
        fx: 'vaccinate',
        actorId: current.id,
        targetPlayerId: current.id,
        organ: card.organ,
        summary: `${current.name} vaccinated their ${label}.`,
      };
      pushLog(state, event.summary, 'medicine', { actorId: current.id, organ: card.organ });
    } else if (prev === 'infected') {
      const removedVirus = slot.modifiers.pop();
      state.discard.push(removedVirus, card);
      event = {
        type: 'medicine',
        fx: 'cure',
        actorId: current.id,
        targetPlayerId: current.id,
        organ: card.organ,
        summary: `${current.name} cured their infected ${label}!`,
      };
      pushLog(state, event.summary, 'cure', { actorId: current.id, organ: card.organ });
    } else if (prev === 'vaccinated') {
      slot.modifiers.push(card);
      event = {
        type: 'medicine',
        fx: 'immunize',
        actorId: current.id,
        targetPlayerId: current.id,
        organ: card.organ,
        summary: `${current.name} immunized their ${label}!`,
      };
      pushLog(state, event.summary, 'immunize', { actorId: current.id, organ: card.organ });
    }
  } else if (card.kind === 'virus') {
    const opp = findPlayer(state, payload.targetPlayerId);
    if (!opp || opp.id === current.id) {
      return { ok: false, error: 'Pick another player’s matching organ.' };
    }
    const slot = findSlotByOrgan(opp, card.organ);
    if (!slot || isSlotProtected(slot)) {
      return { ok: false, error: 'That organ cannot be infected.' };
    }
    const prev = getSlotState(slot);
    current.hand.splice(cardIndex, 1);
    const label = ORGAN_META[card.organ].label;

    if (prev === 'healthy') {
      slot.modifiers.push(card);
      event = {
        type: 'virus',
        fx: 'infect',
        actorId: current.id,
        targetPlayerId: opp.id,
        organ: card.organ,
        summary: `${current.name} infected ${opp.name}’s ${label}!`,
      };
      pushLog(state, event.summary, 'virus', { actorId: current.id, targetId: opp.id, organ: card.organ });
    } else if (prev === 'vaccinated') {
      const removedMed = slot.modifiers.pop();
      state.discard.push(removedMed, card);
      event = {
        type: 'virus',
        fx: 'neutralize',
        actorId: current.id,
        targetPlayerId: opp.id,
        organ: card.organ,
        summary: `${current.name} broke the vaccine on ${opp.name}’s ${label}.`,
      };
      pushLog(state, event.summary, 'virus', { actorId: current.id, targetId: opp.id, organ: card.organ });
    } else if (prev === 'infected') {
      const idx = opp.body.indexOf(slot);
      opp.body.splice(idx, 1);
      state.discard.push(slot.card, ...slot.modifiers, card);
      event = {
        type: 'virus',
        fx: 'destroy',
        actorId: current.id,
        targetPlayerId: opp.id,
        organ: card.organ,
        summary: `${current.name} DESTROYED ${opp.name}’s ${label}!`,
      };
      pushLog(state, event.summary, 'destroy', { actorId: current.id, targetId: opp.id, organ: card.organ });
    }
  } else if (card.kind === 'treatment') {
    if (card.treatment === 'thief') {
      const opp = findPlayer(state, payload.targetPlayerId);
      if (!opp || opp.id === current.id) {
        return { ok: false, error: 'Choose another player to steal from.' };
      }
      const slot = findSlot(opp, payload.targetSlotId);
      if (!slot) return { ok: false, error: 'Selected organ not found.' };
      if (isSlotProtected(slot)) return { ok: false, error: 'Immunized organs cannot be stolen.' };
      if (hasOrgan(current, slot.organ)) {
        return { ok: false, error: `You already have a ${ORGAN_META[slot.organ].label}.` };
      }

      current.hand.splice(cardIndex, 1);
      state.discard.push(card);
      opp.body = opp.body.filter((s) => s.id !== slot.id);
      current.body.push(slot);

      const label = ORGAN_META[slot.organ].label;
      event = {
        type: 'treatment',
        treatment: 'thief',
        fx: 'steal',
        actorId: current.id,
        targetPlayerId: opp.id,
        organ: slot.organ,
        summary: `${current.name} stole ${opp.name}’s ${label}!`,
      };
      pushLog(state, event.summary, 'treatment', { actorId: current.id, targetId: opp.id, organ: slot.organ });
    } else if (card.treatment === 'transplant') {
      const mySlot = findSlot(current, payload.mySlotId);
      const opp = findPlayer(state, payload.targetPlayerId);
      if (!mySlot || !opp || opp.id === current.id) {
        return { ok: false, error: 'Pick one of your organs and one rival organ.' };
      }
      const theirSlot = findSlot(opp, payload.targetSlotId);
      if (!theirSlot) return { ok: false, error: 'Rival organ not found.' };
      if (isSlotProtected(mySlot) || isSlotProtected(theirSlot)) {
        return { ok: false, error: 'Immunized organs cannot be swapped.' };
      }
      const sameType = mySlot.organ === theirSlot.organ;
      if (!sameType && (hasOrgan(current, theirSlot.organ) || hasOrgan(opp, mySlot.organ))) {
        return { ok: false, error: 'Swap cannot leave either player with duplicate organs.' };
      }

      current.hand.splice(cardIndex, 1);
      state.discard.push(card);

      const myIdx = current.body.indexOf(mySlot);
      const theirIdx = opp.body.indexOf(theirSlot);
      current.body[myIdx] = theirSlot;
      opp.body[theirIdx] = mySlot;

      const myLabel = ORGAN_META[mySlot.organ].label;
      const theirLabel = ORGAN_META[theirSlot.organ].label;
      event = {
        type: 'treatment',
        treatment: 'transplant',
        fx: 'swap',
        actorId: current.id,
        targetPlayerId: opp.id,
        organ: theirSlot.organ,
        summary: `${current.name} swapped their ${myLabel} for ${opp.name}’s ${theirLabel}!`,
      };
      pushLog(state, event.summary, 'treatment', { actorId: current.id, targetId: opp.id });
    } else if (card.treatment === 'contagion') {
      const transfers = Array.isArray(payload.transfers) ? payload.transfers : [];
      if (transfers.length === 0) {
        return { ok: false, error: 'Select at least one virus transfer.' };
      }

      const usedSources = new Set();
      const usedDests = new Set();
      const resolved = [];

      for (const tr of transfers) {
        const src = findSlot(current, tr.mySlotId);
        const opp = findPlayer(state, tr.targetPlayerId);
        if (!src || !opp || opp.id === current.id) {
          return { ok: false, error: 'Invalid contagion source or target.' };
        }
        const dst = findSlot(opp, tr.targetSlotId);
        if (!dst) return { ok: false, error: 'Target organ not found.' };
        if (usedSources.has(src.id)) {
          return { ok: false, error: 'Cannot move the same virus twice.' };
        }
        if (usedDests.has(dst.id)) {
          return { ok: false, error: 'Cannot send two viruses to the same organ.' };
        }
        if (getSlotState(src) !== 'infected') {
          return { ok: false, error: 'Source organ is not infected.' };
        }
        if (src.organ !== dst.organ) {
          return { ok: false, error: 'Viruses can only spread to matching organs.' };
        }
        if (getSlotState(dst) !== 'healthy') {
          return { ok: false, error: 'Contagion can only target healthy, unprotected organs.' };
        }
        usedSources.add(src.id);
        usedDests.add(dst.id);
        resolved.push({ src, dst, opp });
      }

      current.hand.splice(cardIndex, 1);
      state.discard.push(card);

      const parts = [];
      for (const { src, dst, opp } of resolved) {
        const virusCard = src.modifiers.pop();
        dst.modifiers.push(virusCard);
        parts.push(`${ORGAN_META[src.organ].label} → ${opp.name}`);
      }

      event = {
        type: 'treatment',
        treatment: 'contagion',
        fx: 'contagion',
        actorId: current.id,
        targetPlayerIds: [...new Set(resolved.map((r) => r.opp.id))],
        count: resolved.length,
        summary: `${current.name} spread Contagion (${parts.join(', ')})!`,
      };
      pushLog(state, event.summary, 'virus', { actorId: current.id });
    } else if (card.treatment === 'body_swap') {
      const opp = findPlayer(state, payload.targetPlayerId);
      if (!opp || opp.id === current.id) {
        return { ok: false, error: 'Choose another player to swap bodies with.' };
      }

      current.hand.splice(cardIndex, 1);
      state.discard.push(card);

      const temp = current.body;
      current.body = opp.body;
      opp.body = temp;

      event = {
        type: 'treatment',
        treatment: 'body_swap',
        fx: 'body_swap',
        actorId: current.id,
        targetPlayerId: opp.id,
        summary: `${current.name} swapped bodies with ${opp.name}!`,
      };
      pushLog(state, event.summary, 'treatment', { actorId: current.id, targetId: opp.id });
    }
  }

  return finalizeTurn(state, current, event, rng);
}

function applyDiscard(state, playerId, cardIds, rng = Math.random) {
  if (state.phase !== 'playing') {
    return { ok: false, error: 'The game has already ended.' };
  }
  const current = state.players[state.currentTurnIndex];
  if (!current || current.id !== playerId) {
    return { ok: false, error: 'It is not your turn.' };
  }
  if (!Array.isArray(cardIds) || cardIds.length < 1 || cardIds.length > HAND_SIZE) {
    return { ok: false, error: 'Pick 1 to 3 cards to discard.' };
  }
  const uniqueIds = [...new Set(cardIds)];
  const toDiscard = [];
  for (const id of uniqueIds) {
    const c = current.hand.find((h) => h.id === id);
    if (!c) return { ok: false, error: 'Selected card is not in your hand.' };
    toDiscard.push(c);
  }

  current.hand = current.hand.filter((c) => !uniqueIds.includes(c.id));
  state.discard.push(...toDiscard);

  const count = toDiscard.length;
  const event = {
    type: 'discard',
    fx: 'discard',
    actorId: current.id,
    count,
    summary: `${current.name} discarded ${count} card${count === 1 ? '' : 's'}.`,
  };
  pushLog(state, event.summary, 'discard', { actorId: current.id });

  return finalizeTurn(state, current, event, rng);
}

function finalizeTurn(state, current, event, rng = Math.random) {
  state.lastAction = {
    ...event,
    seq: (state.lastAction?.seq || 0) + 1,
    timestamp: Date.now(),
  };

  const winner = checkWinner(state, current.id);
  if (winner) {
    state.phase = 'finished';
    state.winnerId = winner.id;
    pushLog(state, `${winner.name} built 4 healthy organs and WINS!`, 'win', { actorId: winner.id });
    return { ok: true, event: state.lastAction, winnerId: winner.id };
  }

  refillHand(state, current, rng);
  state.currentTurnIndex = (state.currentTurnIndex + 1) % state.players.length;
  state.turnNumber += 1;

  return { ok: true, event: state.lastAction, winnerId: null };
}

function serializeStateForPlayer(state, viewerId) {
  const activePlayer = state.players[state.currentTurnIndex];
  const playableMap =
    state.phase === 'playing' && activePlayer && activePlayer.id === viewerId
      ? getAllPlayableInfo(state, viewerId)
      : {};

  return {
    phase: state.phase,
    deckCount: state.deck.length,
    discardCount: state.discard.length,
    topDiscard: state.discard.length > 0 ? state.discard[state.discard.length - 1] : null,
    currentTurnPlayerId: activePlayer ? activePlayer.id : null,
    turnNumber: state.turnNumber,
    winnerId: state.winnerId,
    lastAction: state.lastAction,
    log: state.log.slice(0, 14),
    playableMap,
    players: state.players.map((p) => ({
      id: p.id,
      name: p.name,
      isBot: p.isBot,
      avatar: p.avatar,
      handCount: p.hand.length,
      healthyCount: countHealthyOrgans(p),
      hand: p.id === viewerId ? p.hand : undefined,
      body: p.body.map((slot) => ({
        id: slot.id,
        organ: slot.organ,
        card: slot.card,
        state: getSlotState(slot),
        modifiers: slot.modifiers,
      })),
    })),
  };
}

module.exports = {
  HAND_SIZE,
  MIN_PLAYERS,
  MAX_PLAYERS,
  createGame,
  getSlotState,
  countHealthyOrgans,
  checkWinner,
  getValidTargets,
  getAllPlayableInfo,
  applyPlayCard,
  applyDiscard,
  serializeStateForPlayer,
};
