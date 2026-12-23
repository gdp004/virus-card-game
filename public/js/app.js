(function () {
  'use strict';

  const socket = io();
  const Art = window.VirusArt;
  const AudioFX = window.VirusAudio;
  const ORGANS = ['brain', 'heart', 'stomach', 'bone'];

  // Persistent identity per tab for refresh reconnection
  const STORAGE_KEY = 'virus_session_v1';
  let session = loadSession();
  let roomState = null;
  let lastActionSeqSeen = 0;
  let lastTurnWasMine = false;
  let confettiLaunched = false;

  // Interactive UI Mode State
  let uiMode = 'idle'; // 'idle' | 'targeting' | 'discard'
  let activeCard = null;
  let activeValid = null;
  let transplantMySlotId = null;
  let contagionTransfers = []; // [{ mySlotId, targetPlayerId, targetSlotId, organ, targetName }]
  let contagionActiveSourceId = null;
  let discardSelection = new Set();

  // DOM refs
  const $ = (id) => document.getElementById(id);
  const screenLanding = $('screen-landing');
  const screenLobby = $('screen-lobby');
  const screenGame = $('screen-game');
  const roomPill = $('room-pill');
  const roomCodeDisplay = $('room-code-display');
  const btnLeave = $('btn-leave');
  const inputName = $('input-name');
  const inputJoinCode = $('input-join-code');
  const landingError = $('landing-error');

  // Init brand icon, card back, rules, landing fan
  $('brand-icon').innerHTML = Art.brandIconSvg();
  $('victory-icon').innerHTML = Art.trophySvg();
  document.querySelector('.pile-stack-card').innerHTML = Art.cardBackSvg();
  window.VirusRulesUI.renderRulesContent();
  renderShowcaseFan();

  if (session.name) {
    inputName.value = session.name;
  }

  function loadSession() {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_e) { /* ignore */ }
    return { name: '', roomCode: '', playerId: '' };
  }

  function saveSession(patch) {
    session = { ...session, ...patch };
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } catch (_e) { /* ignore */ }
  }

  function renderShowcaseFan() {
    const fan = $('showcase-fan');
    if (!fan) return;
    const cards = [
      { kind: 'organ', organ: 'brain', rot: -24, tx: -128, ty: -62, z: 1 },
      { kind: 'virus', organ: 'heart', rot: -10, tx: -70, ty: -92, z: 2 },
      { kind: 'treatment', treatment: 'body_swap', rot: 2, tx: -10, ty: -104, z: 4 },
      { kind: 'medicine', organ: 'stomach', rot: 13, tx: 52, ty: -90, z: 3 },
      { kind: 'organ', organ: 'bone', rot: 26, tx: 108, ty: -58, z: 2 },
    ];
    fan.innerHTML = cards
      .map(
        (c) => `
      <div class="showcase-card" style="z-index:${c.z};transform:translate(${c.tx - 61}px, ${c.ty - 36}px) rotate(${c.rot}deg);">
        ${Art.renderCardHtml(c)}
      </div>`
      )
      .join('');
  }

  function showLandingError(msg) {
    if (!msg) {
      landingError.classList.add('hidden');
      landingError.textContent = '';
      return;
    }
    landingError.textContent = msg;
    landingError.classList.remove('hidden');
  }

  function showToast(text, kind = 'info', duration = 2600) {
    const box = $('toast-container');
    if (!box) return;
    const pill = document.createElement('div');
    pill.className = `toast-pill is-${kind}`;
    pill.textContent = text;
    box.appendChild(pill);
    setTimeout(() => {
      pill.style.opacity = '0';
      pill.style.transform = 'translateY(-8px)';
      pill.style.transition = 'opacity 0.22s ease, transform 0.22s ease';
      setTimeout(() => pill.remove(), 240);
    }, duration);
  }

  function burstText(text, color = '#fbbf24') {
    const fx = $('fx-layer');
    if (!fx) return;
    const el = document.createElement('div');
    el.className = 'fx-burst-text';
    el.style.color = color;
    el.textContent = text;
    fx.appendChild(el);
    setTimeout(() => el.remove(), 1100);
  }

  function shakeTable() {
    const el = $('screen-game');
    if (!el) return;
    el.classList.remove('screen-shake');
    void el.offsetWidth;
    el.classList.add('screen-shake');
  }

  function launchConfetti() {
    const fx = $('fx-layer');
    if (!fx) return;
    const colors = ['#fbbf24', '#ef4444', '#2563eb', '#16a34a', '#fdf8ef', '#0d9488'];
    for (let i = 0; i < 65; i++) {
      const piece = document.createElement('div');
      piece.className = 'fx-confetti';
      piece.style.left = `${Math.random() * 100}%`;
      piece.style.background = colors[i % colors.length];
      piece.style.setProperty('--dur', `${2.1 + Math.random() * 1.9}s`);
      piece.style.setProperty('--drift', `${(Math.random() - 0.5) * 180}px`);
      piece.style.animationDelay = `${Math.random() * 0.7}s`;
      fx.appendChild(piece);
      setTimeout(() => piece.remove(), 4600);
    }
  }

  function getPlayerNameInput() {
    const val = inputName.value.trim();
    const finalName = val || `Doc ${Math.floor(10 + Math.random() * 89)}`;
    saveSession({ name: finalName });
    inputName.value = finalName;
    return finalName;
  }

  function resetUiMode() {
    uiMode = 'idle';
    activeCard = null;
    activeValid = null;
    transplantMySlotId = null;
    contagionTransfers = [];
    contagionActiveSourceId = null;
    discardSelection.clear();
  }

  function copyCodeToClipboard(code) {
    if (!code) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(code).then(
        () => showToast(`Copied room code: ${code}`, 'cure', 1800),
        () => showToast(`Room code: ${code}`, 'info', 2200)
      );
    } else {
      showToast(`Room code: ${code}`, 'info', 2200);
    }
  }

  // Socket events
  socket.on('connect', () => {
    // Auto-reconnect if refreshing an active session
    if (session.roomCode && session.playerId && !roomState) {
      socket.emit(
        'room:join',
        { code: session.roomCode, name: session.name || 'Player', playerId: session.playerId },
        (res) => {
          if (!res || !res.ok) {
            saveSession({ roomCode: '' });
          }
        }
      );
    }
  });

  socket.on('room:state', (state) => {
    const prevRoomCode = roomState ? roomState.code : null;
    roomState = state;
    if (prevRoomCode !== state.code) {
      lastActionSeqSeen = state.game && state.game.lastAction ? state.game.lastAction.seq : 0;
      confettiLaunched = false;
      resetUiMode();
    }
    saveSession({ roomCode: state.code, playerId: state.youId });
    renderApp();
  });

  socket.on('room:kicked', () => {
    roomState = null;
    saveSession({ roomCode: '' });
    resetUiMode();
    renderApp();
    showToast('You were removed from the room.', 'error');
  });

  // Topbar / Landing / Lobby button bindings
  $('btn-quick-solo').addEventListener('click', () => {
    showLandingError('');
    AudioFX.play('click');
    const name = getPlayerNameInput();
    socket.emit('room:quick_solo', { name, botCount: 3, playerId: session.playerId }, (res) => {
      if (!res || !res.ok) showLandingError((res && res.error) || 'Could not start solo match.');
    });
  });

  $('btn-create-room').addEventListener('click', () => {
    showLandingError('');
    AudioFX.play('click');
    const name = getPlayerNameInput();
    socket.emit('room:create', { name, playerId: session.playerId }, (res) => {
      if (!res || !res.ok) showLandingError((res && res.error) || 'Could not create room.');
    });
  });

  $('form-join').addEventListener('submit', (e) => {
    e.preventDefault();
    showLandingError('');
    const code = inputJoinCode.value.trim().toUpperCase();
    if (!code) {
      showLandingError('Enter a room code to join.');
      return;
    }
    AudioFX.play('click');
    const name = getPlayerNameInput();
    socket.emit('room:join', { code, name, playerId: session.playerId }, (res) => {
      if (!res || !res.ok) showLandingError((res && res.error) || 'Could not join room.');
    });
  });

  $('btn-copy-code').addEventListener('click', () => roomState && copyCodeToClipboard(roomState.code));
  $('btn-lobby-copy').addEventListener('click', () => roomState && copyCodeToClipboard(roomState.code));

  $('btn-add-bot').addEventListener('click', () => {
    AudioFX.play('click');
    socket.emit('room:add_bot', {}, (res) => {
      if (res && !res.ok) showToast(res.error, 'error');
    });
  });

  $('btn-start-game').addEventListener('click', () => {
    AudioFX.play('click');
    socket.emit('room:start', {}, (res) => {
      if (res && !res.ok) showToast(res.error, 'error');
    });
  });

  function doLeaveRoom() {
    AudioFX.play('click');
    socket.emit('room:leave', {}, () => {
      roomState = null;
      saveSession({ roomCode: '' });
      resetUiMode();
      confettiLaunched = false;
      $('modal-victory').classList.add('hidden');
      renderApp();
    });
  }

  $('btn-leave').addEventListener('click', doLeaveRoom);
  $('btn-victory-leave').addEventListener('click', doLeaveRoom);

  $('btn-rematch').addEventListener('click', () => {
    AudioFX.play('click');
    confettiLaunched = false;
    resetUiMode();
    socket.emit('room:rematch', {}, (res) => {
      if (res && !res.ok) showToast(res.error, 'error');
    });
  });

  $('btn-sound').addEventListener('click', () => {
    const on = AudioFX.toggle();
    $('btn-sound').textContent = on ? 'SFX On' : 'SFX Off';
    $('btn-sound').setAttribute('aria-pressed', String(on));
  });

  $('btn-rules').addEventListener('click', () => {
    AudioFX.play('click');
    $('modal-rules').classList.remove('hidden');
  });

  $('btn-close-rules').addEventListener('click', () => {
    $('modal-rules').classList.add('hidden');
  });

  $('modal-rules').addEventListener('click', (e) => {
    if (e.target === $('modal-rules')) $('modal-rules').classList.add('hidden');
  });

  $('btn-toggle-log').addEventListener('click', () => {
    const drawer = $('log-drawer');
    const isHidden = drawer.classList.toggle('hidden');
    $('btn-toggle-log').setAttribute('aria-expanded', String(!isHidden));
  });

  $('btn-close-log').addEventListener('click', () => {
    $('log-drawer').classList.add('hidden');
    $('btn-toggle-log').setAttribute('aria-expanded', 'false');
  });

  $('btn-toggle-discard').addEventListener('click', () => {
    if (!isMyTurn()) return;
    AudioFX.play('click');
    if (uiMode === 'discard') {
      resetUiMode();
    } else {
      resetUiMode();
      uiMode = 'discard';
    }
    renderGame();
  });

  $('btn-confirm-discard').addEventListener('click', () => {
    if (!isMyTurn() || discardSelection.size === 0) return;
    const cardIds = [...discardSelection];
    socket.emit('game:discard', { cardIds }, (res) => {
      if (!res || !res.ok) {
        showToast((res && res.error) || 'Could not discard.', 'error');
        return;
      }
      resetUiMode();
    });
  });

  $('btn-cancel-mode').addEventListener('click', () => {
    AudioFX.play('click');
    resetUiMode();
    renderGame();
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!$('modal-rules').classList.contains('hidden')) {
        $('modal-rules').classList.add('hidden');
        return;
      }
      if (!$('log-drawer').classList.contains('hidden')) {
        $('log-drawer').classList.add('hidden');
        $('btn-toggle-log').setAttribute('aria-expanded', 'false');
        return;
      }
      if (uiMode !== 'idle') {
        resetUiMode();
        renderGame();
      }
    }
  });

  function isMyTurn() {
    return (
      roomState &&
      roomState.game &&
      roomState.game.phase === 'playing' &&
      roomState.game.currentTurnPlayerId === roomState.youId
    );
  }

  function renderApp() {
    if (!roomState) {
      screenLanding.classList.remove('hidden');
      screenLobby.classList.add('hidden');
      screenGame.classList.add('hidden');
      roomPill.classList.add('hidden');
      btnLeave.classList.add('hidden');
      $('btn-toggle-log').classList.add('hidden');
      $('log-drawer').classList.add('hidden');
      $('modal-victory').classList.add('hidden');
      return;
    }

    roomPill.classList.remove('hidden');
    btnLeave.classList.remove('hidden');
    roomCodeDisplay.textContent = roomState.code;

    if (roomState.status === 'lobby') {
      $('btn-toggle-log').classList.add('hidden');
      $('log-drawer').classList.add('hidden');
      screenLanding.classList.add('hidden');
      screenLobby.classList.remove('hidden');
      screenGame.classList.add('hidden');
      $('modal-victory').classList.add('hidden');
      renderLobby();
    } else {
      $('btn-toggle-log').classList.remove('hidden');
      screenLanding.classList.add('hidden');
      screenLobby.classList.add('hidden');
      screenGame.classList.remove('hidden');
      processLastActionFx();
      renderGame();
    }
  }

  function renderLobby() {
    $('lobby-code-big').textContent = roomState.code;
    const isHost = roomState.hostId === roomState.youId;
    const seats = $('lobby-seats');
    const maxSeats = 6;
    let html = '';

    for (const m of roomState.members) {
      const initial = (m.name || '?').slice(0, 1).toUpperCase();
      const tag = m.isHost ? 'Host' : m.isBot ? 'AI Bot' : m.connected ? 'Player' : 'Offline';
      const canRemove = isHost && m.id !== roomState.hostId;
      html += `<div class="seat-card">
        <div class="seat-info">
          <span class="avatar-dot av-${m.avatar % 6}">${escapeHtml(initial)}</span>
          <div style="min-width:0">
            <div class="seat-name">${escapeHtml(m.name)}${m.id === roomState.youId ? ' (You)' : ''}</div>
            <span class="seat-tag">${tag}</span>
          </div>
        </div>
        ${canRemove ? `<button class="seat-remove" type="button" data-remove="${m.id}" title="Remove">×</button>` : ''}
      </div>`;
    }

    for (let i = roomState.members.length; i < maxSeats; i++) {
      html += `<div class="seat-card is-empty">Open Seat</div>`;
    }

    seats.innerHTML = html;
    seats.querySelectorAll('[data-remove]').forEach((btn) => {
      btn.addEventListener('click', () => {
        socket.emit('room:remove_member', { memberId: btn.dataset.remove });
      });
    });

    const addBotBtn = $('btn-add-bot');
    const startBtn = $('btn-start-game');
    const waitNote = $('lobby-wait-note');

    addBotBtn.classList.toggle('hidden', !isHost);
    startBtn.classList.toggle('hidden', !isHost);
    waitNote.classList.toggle('hidden', isHost);

    addBotBtn.disabled = roomState.members.length >= 6;
    startBtn.disabled = !roomState.canStart;
  }

  function processLastActionFx() {
    const game = roomState.game;
    if (!game) return;

    const act = game.lastAction;
    if (act && act.seq > lastActionSeqSeen) {
      lastActionSeqSeen = act.seq;
      AudioFX.play(act.fx || 'click');

      if (act.fx === 'destroy') {
        shakeTable();
        burstText('DESTROYED!', '#f87171');
      } else if (act.fx === 'immunize') {
        burstText('IMMUNIZED!', '#fbbf24');
      } else if (act.fx === 'cure') {
        burstText('CURED!', '#4ade80');
      } else if (act.fx === 'steal') {
        burstText('STOLEN!', '#fbbf24');
      } else if (act.fx === 'body_swap') {
        shakeTable();
        burstText('BODY SWAP!', '#38bdf8');
      } else if (act.fx === 'contagion') {
        burstText('CONTAGION!', '#f87171');
      }

      const pill = $('last-action-pill');
      if (pill) {
        pill.classList.remove('action-pulse');
        void pill.offsetWidth;
        pill.classList.add('action-pulse');
      }
    }

    const mineNow = game.phase === 'playing' && game.currentTurnPlayerId === roomState.youId;
    if (mineNow && !lastTurnWasMine) {
      resetUiMode();
      AudioFX.play('turn');
    }
    lastTurnWasMine = mineNow;
  }

  function renderGame() {
    const game = roomState.game;
    if (!game) return;

    const me = game.players.find((p) => p.id === roomState.youId);
    const opponents = game.players.filter((p) => p.id !== roomState.youId);
    const myTurn = isMyTurn();

    // Piles & Turn banner
    $('deck-count').textContent = game.deckCount;
    $('discard-count').textContent = game.discardCount;
    const discardTop = $('discard-top');
    if (game.topDiscard) {
      discardTop.classList.add('has-card');
      discardTop.innerHTML = Art.renderCardHtml(game.topDiscard, { size: 'pile' });
    } else {
      discardTop.classList.remove('has-card');
      discardTop.innerHTML = '';
    }

    const activePlayer = game.players.find((p) => p.id === game.currentTurnPlayerId);
    const banner = $('turn-banner');
    if (game.phase === 'finished') {
      const winner = game.players.find((p) => p.id === game.winnerId);
      banner.textContent = winner ? `${winner.name} Wins!` : 'Game Over';
      banner.classList.add('is-your-turn');
    } else if (myTurn) {
      banner.textContent = 'Your Turn — Play or Discard';
      banner.classList.add('is-your-turn');
    } else {
      banner.textContent = `${activePlayer ? activePlayer.name : 'Opponent'}’s Turn`;
      banner.classList.remove('is-your-turn');
    }

    $('last-action-pill').textContent = game.lastAction
      ? game.lastAction.summary
      : 'First to 4 healthy organs wins';

    // Determine valid highlight sets during targeting
    const targetableSlotIds = new Set();
    const targetablePlayerIds = new Set();
    const pickedSlotIds = new Set();

    if (uiMode === 'targeting' && activeCard && activeValid) {
      if (activeValid.mode === 'enemy_slot' || activeValid.mode === 'steal_slot') {
        for (const t of activeValid.targets) targetableSlotIds.add(t.slotId);
      } else if (activeValid.mode === 'body_swap') {
        for (const t of activeValid.targets) targetablePlayerIds.add(t.playerId);
      } else if (activeValid.mode === 'transplant') {
        if (!transplantMySlotId) {
          for (const p of activeValid.pairs) targetableSlotIds.add(p.mySlotId);
        } else {
          pickedSlotIds.add(transplantMySlotId);
          for (const p of activeValid.pairs) {
            if (p.mySlotId === transplantMySlotId) targetableSlotIds.add(p.targetSlotId);
          }
        }
      } else if (activeValid.mode === 'contagion') {
        const usedSrc = new Set(contagionTransfers.map((t) => t.mySlotId));
        const usedDst = new Set(contagionTransfers.map((t) => t.targetSlotId));
        for (const t of contagionTransfers) pickedSlotIds.add(t.targetSlotId);

        if (!contagionActiveSourceId) {
          const next = activeValid.sources.find((s) => !usedSrc.has(s.mySlotId));
          contagionActiveSourceId = next ? next.mySlotId : null;
        }
        if (contagionActiveSourceId && !usedSrc.has(contagionActiveSourceId)) {
          pickedSlotIds.add(contagionActiveSourceId);
          const src = activeValid.sources.find((s) => s.mySlotId === contagionActiveSourceId);
          if (src) {
            for (const d of src.destinations) {
              if (!usedDst.has(d.slotId)) targetableSlotIds.add(d.slotId);
            }
          }
        }
      }
    }

    // Render Opponents
    const oppZone = $('opponents-zone');
    oppZone.innerHTML = opponents
      .map((opp) => {
        const memberInfo = roomState.members.find((m) => m.id === opp.id);
        const offline = memberInfo && !memberInfo.isBot && !memberInfo.connected;
        const isActive = game.phase === 'playing' && game.currentTurnPlayerId === opp.id;
        const isBoardTarget = targetablePlayerIds.has(opp.id);
        const initial = (opp.name || '?').slice(0, 1).toUpperCase();

        const slotsHtml =
          opp.body.length === 0
            ? `<div class="body-empty-hint">No organs yet</div>`
            : opp.body
                .map((slot) =>
                  renderOrganSlot(opp.id, slot, 'sm', {
                    targetable: targetableSlotIds.has(slot.id),
                    picked: pickedSlotIds.has(slot.id),
                    contagionLabel: getContagionDestBadge(slot.id),
                  })
                )
                .join('');

        return `<div class="opponent-board ${isActive ? 'is-active-turn' : ''} ${offline ? 'is-offline' : ''} ${isBoardTarget ? 'is-targetable' : ''}" data-player-id="${opp.id}">
          <div class="opponent-head">
            <div class="opponent-meta">
              <span class="avatar-dot av-${opp.avatar % 6}">${escapeHtml(initial)}</span>
              <span class="opponent-name">${escapeHtml(opp.name)}${opp.isBot ? ' · AI' : offline ? ' · Off' : ''}</span>
            </div>
            <div class="opponent-badges">
              <span class="mini-hand-badge" title="Cards in hand"><svg width="11" height="14" viewBox="0 0 11 14" aria-hidden="true" style="display:block"><rect x="1" y="1" width="9" height="12" rx="2" fill="#fdf8ef" stroke="#1a2629" stroke-width="1.3"/><rect x="3" y="3" width="5" height="8" rx="1" fill="#f59e0b" opacity="0.45"/></svg> ${opp.handCount}</span>
              ${renderProgressPips(opp)}
            </div>
          </div>
          <div class="body-slots">${slotsHtml}</div>
        </div>`;
      })
      .join('');

    // Wire opponent clicks
    oppZone.querySelectorAll('.opponent-board.is-targetable').forEach((el) => {
      el.addEventListener('click', () => {
        handleBoardTargetClick(el.dataset.playerId);
      });
    });

    oppZone.querySelectorAll('.organ-slot.is-targetable').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        handleSlotTargetClick(el.dataset.playerId, el.dataset.slotId, false);
      });
    });

    // Render My Body
    if (me) {
      $('my-avatar').className = `avatar-dot av-${me.avatar % 6}`;
      $('my-avatar').textContent = (me.name || 'Y').slice(0, 1).toUpperCase();
      $('my-name').textContent = `${me.name} (You)`;
      $('my-progress').innerHTML = renderProgressPips(me);
      $('my-body-panel').classList.toggle('is-your-turn', myTurn);

      const mySlotsEl = $('my-body-slots');
      if (me.body.length === 0) {
        mySlotsEl.innerHTML = `<div class="body-empty-hint">Play an Organ card from your hand to begin building your body</div>`;
      } else {
        mySlotsEl.innerHTML = me.body
          .map((slot) =>
            renderOrganSlot(me.id, slot, 'md', {
              targetable:
                targetableSlotIds.has(slot.id) ||
                (uiMode === 'targeting' &&
                  activeValid &&
                  activeValid.mode === 'contagion' &&
                  activeValid.sources.some((s) => s.mySlotId === slot.id)),
              picked: pickedSlotIds.has(slot.id),
            })
          )
          .join('');

        mySlotsEl.querySelectorAll('.organ-slot.is-targetable').forEach((el) => {
          el.addEventListener('click', () => {
            handleSlotTargetClick(me.id, el.dataset.slotId, true);
          });
        });
      }

      // Render My Hand
      const handEl = $('my-hand');
      const hand = me.hand || [];
      const playableMap = game.playableMap || {};

      handEl.innerHTML = hand
        .map((card) => {
          const info = playableMap[card.id] || { playable: false };
          const isDiscardSel = discardSelection.has(card.id);
          const isActiveSel = uiMode === 'targeting' && activeCard && activeCard.id === card.id;
          const canClick =
            myTurn && (uiMode === 'discard' || info.playable || isActiveSel);

          const classes = ['hand-card-wrap'];
          if (isActiveSel) classes.push('is-selected');
          if (isDiscardSel) classes.push('is-discard-selected');
          if (myTurn && !info.playable && uiMode !== 'discard') classes.push('is-unplayable');
          if (uiMode === 'discard') classes.push('allow-discard');

          const tip = !myTurn
            ? 'Wait for your turn'
            : uiMode === 'discard'
            ? 'Click to toggle discard'
            : info.playable
            ? 'Click to play'
            : info.reason || 'Cannot play now';

          return `<button type="button" class="${classes.join(' ')}" data-card-id="${card.id}" title="${escapeHtml(tip)}" ${canClick ? '' : 'data-disabled="true"'}>
            ${myTurn && !info.playable && uiMode !== 'discard' ? `<span class="unplayable-badge">No Target</span>` : ''}
            ${isDiscardSel ? `<div class="discard-stamp"><span>TOSS</span></div>` : ''}
            ${Art.renderCardHtml(card)}
          </button>`;
        })
        .join('');

      handEl.querySelectorAll('.hand-card-wrap').forEach((btn) => {
        btn.addEventListener('click', () => {
          const cardId = btn.dataset.cardId;
          const card = hand.find((c) => c.id === cardId);
          if (!card || !myTurn) return;
          handleHandCardClick(card, playableMap[cardId]);
        });
      });
    }

    // Action Bar & Hand Controls
    renderActionBar();
    renderHandControls(myTurn);

    // Log
    const logList = $('log-list');
    logList.innerHTML = (game.log || [])
      .map((entry) => `<li class="log-item log-${entry.kind || 'info'}">${escapeHtml(entry.text)}</li>`)
      .join('');

    // Victory Modal
    const victoryModal = $('modal-victory');
    if (game.phase === 'finished') {
      const winner = game.players.find((p) => p.id === game.winnerId);
      $('victory-title').textContent = winner
        ? winner.id === roomState.youId
          ? 'You Win!'
          : `${winner.name} Wins!`
        : 'Game Over';
      $('victory-sub').textContent = winner
        ? `${winner.name} assembled 4 healthy organs in ${game.turnNumber} turns.`
        : 'Match complete.';

      const sorted = game.players
        .slice()
        .sort((a, b) => b.healthyCount - a.healthyCount || b.body.length - a.body.length);
      $('victory-standings').innerHTML = sorted
        .map(
          (p) => `<div class="standing-row ${p.id === game.winnerId ? 'is-winner' : ''}">
          <span>${p.id === game.winnerId ? '🏆 ' : ''}${escapeHtml(p.name)}${p.id === roomState.youId ? ' (You)' : ''}</span>
          <span>${p.healthyCount}/4 healthy</span>
        </div>`
        )
        .join('');

      victoryModal.classList.remove('hidden');
      if (!confettiLaunched) {
        confettiLaunched = true;
        AudioFX.play('win');
        launchConfetti();
      }
    } else {
      victoryModal.classList.add('hidden');
    }
  }

  function renderProgressPips(player) {
    const healthySet = new Set(
      player.body.filter((s) => s.state !== 'infected').map((s) => s.organ)
    );
    return `<div class="organ-progress" title="${healthySet.size}/4 healthy organs">
      ${ORGANS.map((o) => `<span class="prog-pip ${healthySet.has(o) ? `filled-${o}` : ''}" title="${Art.ORGAN_META[o].label}"></span>`).join('')}
    </div>`;
  }

  function getContagionDestBadge(slotId) {
    const tr = contagionTransfers.find((t) => t.targetSlotId === slotId);
    if (!tr) return '';
    return `← ${Art.ORGAN_META[tr.organ].label} Virus`;
  }

  function renderOrganSlot(playerId, slot, size, opts = {}) {
    const stateLabel =
      slot.state === 'infected'
        ? 'Infected'
        : slot.state === 'vaccinated'
        ? 'Vax'
        : slot.state === 'immunized'
        ? 'Immune'
        : '';

    const modsHtml =
      slot.modifiers && slot.modifiers.length > 0
        ? `<div class="mod-stack">${slot.modifiers.map((m) => Art.renderModifierChip(m)).join('')}</div>`
        : '';

    const cls = ['organ-slot', `state-${slot.state}`];
    if (opts.targetable) cls.push('is-targetable');
    if (opts.picked) cls.push('is-target-picked');

    return `<button type="button" class="${cls.join(' ')}" data-player-id="${playerId}" data-slot-id="${slot.id}">
      ${stateLabel ? `<span class="organ-slot-status">${stateLabel}</span>` : ''}
      ${Art.renderCardHtml(slot.card, { size })}
      ${modsHtml}
      ${opts.contagionLabel ? `<span class="contagion-badge">${escapeHtml(opts.contagionLabel)}</span>` : ''}
    </button>`;
  }

  function renderHandControls(myTurn) {
    const btnToggleDiscard = $('btn-toggle-discard');
    const btnConfirmDiscard = $('btn-confirm-discard');
    const btnCancel = $('btn-cancel-mode');

    btnToggleDiscard.disabled = !myTurn;
    btnToggleDiscard.classList.toggle('is-active', uiMode === 'discard');
    btnToggleDiscard.textContent = uiMode === 'discard' ? 'Exit Discard' : 'Discard a Card';

    btnConfirmDiscard.classList.toggle('hidden', uiMode !== 'discard');
    btnConfirmDiscard.textContent = discardSelection.size === 1 ? 'Discard Card' : 'Discard';
    btnConfirmDiscard.disabled = discardSelection.size !== 1;

    btnCancel.classList.toggle('hidden', uiMode !== 'targeting');
  }

  function renderActionBar() {
    const bar = $('action-bar');
    const text = $('action-bar-text');
    const controls = $('action-bar-controls');

    if (uiMode === 'discard') {
      bar.classList.remove('hidden');
      text.textContent = 'Select 1 card to discard and draw a replacement.';
      controls.innerHTML = '';
      return;
    }

    if (uiMode !== 'targeting' || !activeCard || !activeValid) {
      bar.classList.add('hidden');
      controls.innerHTML = '';
      return;
    }

    bar.classList.remove('hidden');
    controls.innerHTML = '';

    if (activeValid.mode === 'enemy_slot') {
      text.textContent = `Select a glowing rival ${Art.ORGAN_META[activeCard.organ].label} to hit with your Virus.`;
    } else if (activeValid.mode === 'steal_slot') {
      text.textContent = 'Organ Thief — Click any glowing rival organ to steal it.';
    } else if (activeValid.mode === 'body_swap') {
      text.textContent = 'Body Swap — Click any glowing rival board to swap entire bodies!';
    } else if (activeValid.mode === 'transplant') {
      if (!transplantMySlotId) {
        text.textContent = 'Transplant (1/2) — Click one of YOUR glowing organs to give away.';
      } else {
        text.textContent = 'Transplant (2/2) — Now click a glowing rival organ to receive.';
        const resetBtn = document.createElement('button');
        resetBtn.type = 'button';
        resetBtn.className = 'btn-secondary btn-sm';
        resetBtn.textContent = 'Pick Different';
        resetBtn.addEventListener('click', () => {
          transplantMySlotId = null;
          renderGame();
        });
        controls.appendChild(resetBtn);
      }
    } else if (activeValid.mode === 'contagion') {
      const usedSrc = new Set(contagionTransfers.map((t) => t.mySlotId));
      const activeSrc = activeValid.sources.find((s) => s.mySlotId === contagionActiveSourceId);
      if (activeSrc && !usedSrc.has(activeSrc.mySlotId)) {
        text.textContent = `Contagion — Pick a healthy rival ${Art.ORGAN_META[activeSrc.organ].label} to infect (${contagionTransfers.length} queued).`;
      } else {
        text.textContent = `Contagion — ${contagionTransfers.length} transfer${contagionTransfers.length === 1 ? '' : 's'} queued. Confirm to spread!`;
      }

      if (contagionTransfers.length > 0) {
        const confirmBtn = document.createElement('button');
        confirmBtn.type = 'button';
        confirmBtn.className = 'btn-danger btn-sm';
        confirmBtn.textContent = `Spread (${contagionTransfers.length})`;
        confirmBtn.addEventListener('click', submitContagion);
        controls.appendChild(confirmBtn);

        const undoBtn = document.createElement('button');
        undoBtn.type = 'button';
        undoBtn.className = 'btn-secondary btn-sm';
        undoBtn.textContent = 'Undo';
        undoBtn.addEventListener('click', () => {
          const last = contagionTransfers.pop();
          if (last) contagionActiveSourceId = last.mySlotId;
          renderGame();
        });
        controls.appendChild(undoBtn);
      }
    }
  }

  function handleHandCardClick(card, valid) {
    if (uiMode === 'discard') {
      AudioFX.play('click');
      if (discardSelection.has(card.id)) {
        discardSelection.clear();
      } else {
        discardSelection.clear();
        discardSelection.add(card.id);
      }
      renderGame();
      return;
    }

    // Clicking active card again cancels targeting
    if (uiMode === 'targeting' && activeCard && activeCard.id === card.id) {
      AudioFX.play('click');
      resetUiMode();
      renderGame();
      return;
    }

    if (!valid || !valid.playable) {
      showToast((valid && valid.reason) || 'No valid target right now. Try Discarding!', 'info', 2100);
      return;
    }

    // Instant play for single-choice self cards
    if (valid.mode === 'self_body' || valid.mode === 'self_slot') {
      socket.emit('game:play', { cardId: card.id }, (res) => {
        if (!res || !res.ok) showToast((res && res.error) || 'Could not play card.', 'error');
        else resetUiMode();
      });
      return;
    }

    AudioFX.play('click');
    uiMode = 'targeting';
    activeCard = card;
    activeValid = valid;
    transplantMySlotId = null;
    contagionTransfers = [];
    contagionActiveSourceId = null;

    // Fast-path: if Contagion has exactly 1 source & 1 destination, auto-highlight it
    if (valid.mode === 'contagion' && valid.sources.length > 0) {
      contagionActiveSourceId = valid.sources[0].mySlotId;
    }

    renderGame();
  }

  function handleBoardTargetClick(targetPlayerId) {
    if (uiMode !== 'targeting' || !activeCard || !activeValid) return;
    if (activeValid.mode !== 'body_swap') return;

    socket.emit('game:play', { cardId: activeCard.id, targetPlayerId }, (res) => {
      if (!res || !res.ok) showToast((res && res.error) || 'Swap failed.', 'error');
      else resetUiMode();
    });
  }

  function handleSlotTargetClick(playerId, slotId, isMine) {
    if (uiMode !== 'targeting' || !activeCard || !activeValid) return;

    if (activeValid.mode === 'enemy_slot' || activeValid.mode === 'steal_slot') {
      if (isMine) return;
      socket.emit('game:play', { cardId: activeCard.id, targetPlayerId: playerId, targetSlotId: slotId }, (res) => {
        if (!res || !res.ok) showToast((res && res.error) || 'Action failed.', 'error');
        else resetUiMode();
      });
      return;
    }

    if (activeValid.mode === 'transplant') {
      if (isMine) {
        AudioFX.play('click');
        transplantMySlotId = slotId;
        renderGame();
      } else if (transplantMySlotId) {
        socket.emit(
          'game:play',
          {
            cardId: activeCard.id,
            mySlotId: transplantMySlotId,
            targetPlayerId: playerId,
            targetSlotId: slotId,
          },
          (res) => {
            if (!res || !res.ok) showToast((res && res.error) || 'Transplant failed.', 'error');
            else resetUiMode();
          }
        );
      }
      return;
    }

    if (activeValid.mode === 'contagion') {
      if (isMine) {
        AudioFX.play('click');
        contagionActiveSourceId = slotId;
        renderGame();
        return;
      }

      const src = activeValid.sources.find((s) => s.mySlotId === contagionActiveSourceId);
      if (!src) return;
      const dest = src.destinations.find((d) => d.slotId === slotId);
      if (!dest) return;

      AudioFX.play('click');
      // Remove any existing transfer from this source
      contagionTransfers = contagionTransfers.filter((t) => t.mySlotId !== src.mySlotId);
      contagionTransfers.push({
        mySlotId: src.mySlotId,
        targetPlayerId: playerId,
        targetSlotId: slotId,
        organ: src.organ,
      });

      // Move to next unassigned source if available
      const usedSrc = new Set(contagionTransfers.map((t) => t.mySlotId));
      const next = activeValid.sources.find((s) => !usedSrc.has(s.mySlotId));
      if (!next) {
        // If there was only 1 source total, fire immediately for effortless play!
        if (activeValid.sources.length === 1) {
          submitContagion();
          return;
        }
        contagionActiveSourceId = null;
      } else {
        contagionActiveSourceId = next.mySlotId;
      }
      renderGame();
    }
  }

  function submitContagion() {
    if (!activeCard || contagionTransfers.length === 0) return;
    socket.emit(
      'game:play',
      {
        cardId: activeCard.id,
        transfers: contagionTransfers.map((t) => ({
          mySlotId: t.mySlotId,
          targetPlayerId: t.targetPlayerId,
          targetSlotId: t.targetSlotId,
        })),
      },
      (res) => {
        if (!res || !res.ok) showToast((res && res.error) || 'Contagion failed.', 'error');
        else resetUiMode();
      }
    );
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
})();
