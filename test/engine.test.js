'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createDeck, getSlotState } = require('../server/cards');
const {
  createGame,
  getValidTargets,
  applyPlayCard,
  applyDiscard,
  serializeStateForPlayer,
} = require('../server/engine');
const { chooseBotAction } = require('../server/bot');

function makeControlledGame(p1Hand, p2Hand, p1Body = [], p2Body = []) {
  const state = createGame([
    { id: 'p1', name: 'Alice', isBot: false },
    { id: 'p2', name: 'Bob', isBot: false },
  ]);
  state.currentTurnIndex = 0;
  state.players[0].hand = p1Hand;
  state.players[1].hand = p2Hand;
  state.players[0].body = p1Body;
  state.players[1].body = p2Body;
  return state;
}

test('deck composition matches 64 cards (20 organs, 16 viruses, 16 meds, 12 treatments)', () => {
  const deck = createDeck();
  assert.equal(deck.length, 64);
  assert.equal(deck.filter((c) => c.kind === 'organ').length, 20);
  assert.equal(deck.filter((c) => c.kind === 'virus').length, 16);
  assert.equal(deck.filter((c) => c.kind === 'medicine').length, 16);
  assert.equal(deck.filter((c) => c.kind === 'treatment').length, 12);
});

test('organ placement prevents duplicate organ types', () => {
  const state = makeControlledGame(
    [{ id: 'h1', kind: 'organ', organ: 'brain' }],
    [],
    [{ id: 's1', organ: 'brain', card: { id: 'o1', kind: 'organ', organ: 'brain' }, modifiers: [] }]
  );
  const valid = getValidTargets(state, 'p1', 'h1');
  assert.equal(valid.playable, false);
  const res = applyPlayCard(state, 'p1', { cardId: 'h1' });
  assert.equal(res.ok, false);
});

test('virus infects healthy organ, neutralizes vaccinated, and destroys infected organ', () => {
  // Infect healthy -> infected
  let state = makeControlledGame(
    [{ id: 'v1', kind: 'virus', organ: 'heart' }],
    [],
    [],
    [{ id: 's_h', organ: 'heart', card: { id: 'o_h', kind: 'organ', organ: 'heart' }, modifiers: [] }]
  );
  let res = applyPlayCard(state, 'p1', { cardId: 'v1', targetPlayerId: 'p2', targetSlotId: 's_h' });
  assert.equal(res.ok, true);
  assert.equal(getSlotState(state.players[1].body[0]), 'infected');

  // Destroy infected -> organ + 2 viruses discarded
  state = makeControlledGame(
    [{ id: 'v2', kind: 'virus', organ: 'heart' }],
    [],
    [],
    [{
      id: 's_h',
      organ: 'heart',
      card: { id: 'o_h', kind: 'organ', organ: 'heart' },
      modifiers: [{ id: 'v_old', kind: 'virus', organ: 'heart' }],
    }]
  );
  res = applyPlayCard(state, 'p1', { cardId: 'v2', targetPlayerId: 'p2', targetSlotId: 's_h' });
  assert.equal(res.ok, true);
  assert.equal(res.event.fx, 'destroy');
  assert.equal(state.players[1].body.length, 0);
  assert.equal(state.discard.length, 3);

  // Neutralize vaccinated -> healthy
  state = makeControlledGame(
    [{ id: 'v3', kind: 'virus', organ: 'bone' }],
    [],
    [],
    [{
      id: 's_b',
      organ: 'bone',
      card: { id: 'o_b', kind: 'organ', organ: 'bone' },
      modifiers: [{ id: 'm_old', kind: 'medicine', organ: 'bone' }],
    }]
  );
  res = applyPlayCard(state, 'p1', { cardId: 'v3', targetPlayerId: 'p2', targetSlotId: 's_b' });
  assert.equal(res.ok, true);
  assert.equal(res.event.fx, 'neutralize');
  assert.equal(getSlotState(state.players[1].body[0]), 'healthy');
  assert.equal(state.discard.length, 2);
});

test('medicine cures infected, vaccinates healthy, and immunizes vaccinated organs', () => {
  const state = makeControlledGame(
    [
      { id: 'm1', kind: 'medicine', organ: 'brain' },
      { id: 'm2', kind: 'medicine', organ: 'stomach' },
      { id: 'm3', kind: 'medicine', organ: 'bone' },
    ],
    [],
    [
      {
        id: 's1',
        organ: 'brain',
        card: { id: 'o1', kind: 'organ', organ: 'brain' },
        modifiers: [{ id: 'v1', kind: 'virus', organ: 'brain' }],
      },
      { id: 's2', organ: 'stomach', card: { id: 'o2', kind: 'organ', organ: 'stomach' }, modifiers: [] },
      {
        id: 's3',
        organ: 'bone',
        card: { id: 'o3', kind: 'organ', organ: 'bone' },
        modifiers: [{ id: 'm_old', kind: 'medicine', organ: 'bone' }],
      },
    ]
  );

  // Cure brain
  let res = applyPlayCard(state, 'p1', { cardId: 'm1' });
  assert.equal(res.ok, true);
  assert.equal(res.event.fx, 'cure');
  assert.equal(getSlotState(state.players[0].body[0]), 'healthy');

  // Vaccinate stomach
  state.currentTurnIndex = 0;
  res = applyPlayCard(state, 'p1', { cardId: 'm2' });
  assert.equal(res.ok, true);
  assert.equal(res.event.fx, 'vaccinate');
  assert.equal(getSlotState(state.players[0].body[1]), 'vaccinated');

  // Immunize bone
  state.currentTurnIndex = 0;
  res = applyPlayCard(state, 'p1', { cardId: 'm3' });
  assert.equal(res.ok, true);
  assert.equal(res.event.fx, 'immunize');
  assert.equal(getSlotState(state.players[0].body[2]), 'immunized');

  // Verify immunized cannot be targeted by virus
  state.currentTurnIndex = 1;
  state.players[1].hand = [{ id: 'v_bone', kind: 'virus', organ: 'bone' }];
  const valid = getValidTargets(state, 'p2', 'v_bone');
  assert.equal(valid.playable, false);
});

test('organ thief steals non-immunized organ and blocks duplicates/immunized', () => {
  const state = makeControlledGame(
    [{ id: 't1', kind: 'treatment', treatment: 'thief' }],
    [],
    [{ id: 's_mine', organ: 'brain', card: { id: 'o1', kind: 'organ', organ: 'brain' }, modifiers: [] }],
    [
      { id: 's_dup', organ: 'brain', card: { id: 'o2', kind: 'organ', organ: 'brain' }, modifiers: [] },
      {
        id: 's_imm',
        organ: 'heart',
        card: { id: 'o3', kind: 'organ', organ: 'heart' },
        modifiers: [
          { id: 'ma', kind: 'medicine', organ: 'heart' },
          { id: 'mb', kind: 'medicine', organ: 'heart' },
        ],
      },
      { id: 's_ok', organ: 'stomach', card: { id: 'o4', kind: 'organ', organ: 'stomach' }, modifiers: [] },
    ]
  );

  const valid = getValidTargets(state, 'p1', 't1');
  assert.equal(valid.playable, true);
  assert.equal(valid.targets.length, 1);
  assert.equal(valid.targets[0].slotId, 's_ok');

  const res = applyPlayCard(state, 'p1', { cardId: 't1', targetPlayerId: 'p2', targetSlotId: 's_ok' });
  assert.equal(res.ok, true);
  assert.equal(state.players[0].body.some((s) => s.id === 's_ok'), true);
  assert.equal(state.players[1].body.some((s) => s.id === 's_ok'), false);
});

test('transplant swaps infected organ for rival healthy organ and respects uniqueness', () => {
  const state = makeControlledGame(
    [{ id: 'tr1', kind: 'treatment', treatment: 'transplant' }],
    [],
    [
      {
        id: 'my_inf',
        organ: 'heart',
        card: { id: 'oh1', kind: 'organ', organ: 'heart' },
        modifiers: [{ id: 'vh1', kind: 'virus', organ: 'heart' }],
      },
    ],
    [
      { id: 'th_ok', organ: 'heart', card: { id: 'oh2', kind: 'organ', organ: 'heart' }, modifiers: [] },
    ]
  );

  const res = applyPlayCard(state, 'p1', {
    cardId: 'tr1',
    mySlotId: 'my_inf',
    targetPlayerId: 'p2',
    targetSlotId: 'th_ok',
  });
  assert.equal(res.ok, true);
  assert.equal(getSlotState(state.players[0].body[0]), 'healthy');
  assert.equal(getSlotState(state.players[1].body[0]), 'infected');
});

test('contagion moves virus from player infected organ to rival healthy matching organ', () => {
  const state = makeControlledGame(
    [{ id: 'cg1', kind: 'treatment', treatment: 'contagion' }],
    [],
    [
      {
        id: 's_my_brain',
        organ: 'brain',
        card: { id: 'ob1', kind: 'organ', organ: 'brain' },
        modifiers: [{ id: 'vb1', kind: 'virus', organ: 'brain' }],
      },
    ],
    [
      { id: 's_th_brain', organ: 'brain', card: { id: 'ob2', kind: 'organ', organ: 'brain' }, modifiers: [] },
    ]
  );

  const res = applyPlayCard(state, 'p1', {
    cardId: 'cg1',
    transfers: [{ mySlotId: 's_my_brain', targetPlayerId: 'p2', targetSlotId: 's_th_brain' }],
  });
  assert.equal(res.ok, true);
  assert.equal(getSlotState(state.players[0].body[0]), 'healthy');
  assert.equal(getSlotState(state.players[1].body[0]), 'infected');
});

test('body swap exchanges entire bodies including immunized organs and detects instant win', () => {
  const state = makeControlledGame(
    [{ id: 'bs1', kind: 'treatment', treatment: 'body_swap' }],
    [],
    [],
    [
      {
        id: 'b1',
        organ: 'brain',
        card: { id: 'ob', kind: 'organ', organ: 'brain' },
        modifiers: [
          { id: 'm1', kind: 'medicine', organ: 'brain' },
          { id: 'm2', kind: 'medicine', organ: 'brain' },
        ],
      },
      { id: 'b2', organ: 'heart', card: { id: 'oh', kind: 'organ', organ: 'heart' }, modifiers: [] },
      { id: 'b3', organ: 'stomach', card: { id: 'os', kind: 'organ', organ: 'stomach' }, modifiers: [] },
      { id: 'b4', organ: 'bone', card: { id: 'oo', kind: 'organ', organ: 'bone' }, modifiers: [] },
    ]
  );

  const res = applyPlayCard(state, 'p1', { cardId: 'bs1', targetPlayerId: 'p2' });
  assert.equal(res.ok, true);
  assert.equal(state.phase, 'finished');
  assert.equal(res.winnerId, 'p1');
  assert.equal(state.players[0].body.length, 4);
  assert.equal(state.players[1].body.length, 0);
});

test('discard allows exactly 1 card, rejects multiple, and reshuffles when draw deck runs dry', () => {
  const state = makeControlledGame(
    [
      { id: 'd1', kind: 'organ', organ: 'brain' },
      { id: 'd2', kind: 'organ', organ: 'heart' },
      { id: 'd3', kind: 'organ', organ: 'bone' },
    ],
    []
  );
  state.deck = [];
  state.discard = [
    { id: 'x1', kind: 'virus', organ: 'brain' },
    { id: 'x2', kind: 'medicine', organ: 'heart' },
  ];

  // Multi-card and empty discards must fail
  assert.equal(applyDiscard(state, 'p1', []).ok, false);
  assert.equal(applyDiscard(state, 'p1', ['d1', 'd2']).ok, false);

  const res = applyDiscard(state, 'p1', ['d1']);
  assert.equal(res.ok, true);
  assert.equal(state.players[0].hand.length, 3);
  assert.equal(state.deck.length, 2);
});

test('serializeStateForPlayer hides opponents hands', () => {
  const state = createGame([
    { id: 'p1', name: 'Alice' },
    { id: 'p2', name: 'Bob' },
  ]);
  const view = serializeStateForPlayer(state, 'p1');
  assert.equal(Array.isArray(view.players[0].hand), true);
  assert.equal(view.players[1].hand, undefined);
  assert.equal(view.players[1].handCount, 3);
});

test('4 AI bots can play a complete game to termination without illegal moves', () => {
  const state = createGame([
    { id: 'b1', name: 'Bot 1', isBot: true },
    { id: 'b2', name: 'Bot 2', isBot: true },
    { id: 'b3', name: 'Bot 3', isBot: true },
    { id: 'b4', name: 'Bot 4', isBot: true },
  ]);

  let steps = 0;
  while (state.phase === 'playing' && steps < 400) {
    const active = state.players[state.currentTurnIndex];
    const action = chooseBotAction(state, active.id);
    assert.ok(action, 'Bot must always produce an action');
    const res =
      action.type === 'play'
        ? applyPlayCard(state, active.id, action)
        : applyDiscard(state, active.id, action.cardIds);
    assert.equal(res.ok, true, `Bot move failed: ${res.error || ''}`);
    steps++;
  }
  assert.equal(state.phase, 'finished', 'Bot game should finish within 400 turns');
  assert.ok(state.winnerId, 'Finished game must have a winner');
});
