'use strict';

const ORGANS = ['brain', 'heart', 'stomach', 'bone'];

const ORGAN_META = {
  brain: { label: 'Brain', color: '#2563eb' },
  heart: { label: 'Heart', color: '#dc2626' },
  stomach: { label: 'Stomach', color: '#16a34a' },
  bone: { label: 'Bone', color: '#d97706' },
};

const TREATMENT_META = {
  thief: {
    label: 'Organ Thief',
    short: 'Steal',
    description: 'Steal a non-immunized organ you do not already have.',
  },
  transplant: {
    label: 'Transplant',
    short: 'Swap',
    description: 'Swap one of your non-immunized organs with another player’s.',
  },
  contagion: {
    label: 'Contagion',
    short: 'Infect',
    description: 'Move viruses from your infected organs to rivals’ healthy organs.',
  },
  body_swap: {
    label: 'Body Swap',
    short: 'Body Swap',
    description: 'Swap your entire body of organs with another player.',
  },
};

function createDeck() {
  const deck = [];
  let seq = 1;

  for (const organ of ORGANS) {
    // 5 organs each (20)
    for (let i = 0; i < 5; i++) {
      deck.push({ id: `c_${seq++}`, kind: 'organ', organ });
    }
    // 4 viruses each (16)
    for (let i = 0; i < 4; i++) {
      deck.push({ id: `c_${seq++}`, kind: 'virus', organ });
    }
    // 4 medicines each (16)
    for (let i = 0; i < 4; i++) {
      deck.push({ id: `c_${seq++}`, kind: 'medicine', organ });
    }
  }

  // 3 of each treatment / wild card (12)
  const treatments = ['thief', 'transplant', 'contagion', 'body_swap'];
  for (const treatment of treatments) {
    for (let i = 0; i < 3; i++) {
      deck.push({ id: `c_${seq++}`, kind: 'treatment', treatment });
    }
  }

  return deck;
}

function shuffle(items, rng = Math.random) {
  const arr = items.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function getSlotState(slot) {
  const mods = slot.modifiers || [];
  if (mods.length === 0) return 'healthy';
  if (mods.length === 1) {
    return mods[0].kind === 'virus' ? 'infected' : 'vaccinated';
  }
  return 'immunized';
}

function isSlotHealthyForWin(slot) {
  const state = getSlotState(slot);
  return state === 'healthy' || state === 'vaccinated' || state === 'immunized';
}

function isSlotProtected(slot) {
  return getSlotState(slot) === 'immunized';
}

function getCardLabel(card) {
  if (!card) return 'Card';
  if (card.kind === 'organ') return ORGAN_META[card.organ].label;
  if (card.kind === 'virus') return `${ORGAN_META[card.organ].label} Virus`;
  if (card.kind === 'medicine') return `${ORGAN_META[card.organ].label} Medicine`;
  if (card.kind === 'treatment') return TREATMENT_META[card.treatment].label;
  return 'Card';
}

module.exports = {
  ORGANS,
  ORGAN_META,
  TREATMENT_META,
  createDeck,
  shuffle,
  getSlotState,
  isSlotHealthyForWin,
  isSlotProtected,
  getCardLabel,
};
