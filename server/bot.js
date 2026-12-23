'use strict';

const { getSlotState } = require('./cards');
const {
  getValidTargets,
  countHealthyOrgans,
} = require('./engine');

function scoreBody(body) {
  let score = 0;
  for (const slot of body) {
    const st = getSlotState(slot);
    if (st === 'immunized') score += 32;
    else if (st === 'vaccinated') score += 18;
    else if (st === 'healthy') score += 13;
    else if (st === 'infected') score += 3;
  }
  const healthyUnique = new Set(
    body.filter((s) => getSlotState(s) !== 'infected').map((s) => s.organ)
  ).size;
  if (healthyUnique >= 4) score += 1000;
  else if (healthyUnique === 3) score += 28;
  return score;
}

function chooseBotAction(state, botId) {
  const bot = state.players.find((p) => p.id === botId);
  if (!bot) return null;

  const others = state.players.filter((p) => p.id !== botId);
  const myScore = scoreBody(bot.body);
  const myHealthy = countHealthyOrgans(bot);

  const candidates = [];

  for (const card of bot.hand) {
    const valid = getValidTargets(state, botId, card.id);
    if (!valid.playable) continue;

    if (card.kind === 'organ') {
      const bonus = myHealthy === 3 ? 950 : 22;
      candidates.push({
        score: bonus,
        action: { type: 'play', cardId: card.id },
      });
    } else if (card.kind === 'medicine') {
      const t = valid.targets[0];
      let score = 18;
      if (t.state === 'infected') {
        score = myHealthy === 3 ? 960 : 34;
      } else if (t.state === 'vaccinated') {
        score = 30; // immunize!
      } else if (t.state === 'healthy') {
        score = 19;
      }
      candidates.push({
        score,
        action: { type: 'play', cardId: card.id, targetPlayerId: botId, targetSlotId: t.slotId },
      });
    } else if (card.kind === 'virus') {
      for (const t of valid.targets) {
        const opp = others.find((o) => o.id === t.playerId);
        const oppHealthy = countHealthyOrgans(opp);
        const leaderBonus = oppHealthy >= 3 ? 35 : oppHealthy * 6;
        let score = 16 + leaderBonus;
        if (t.state === 'infected') score += 24; // destroy!
        else if (t.state === 'vaccinated') score += 10; // break vaccine
        else score += 14; // infect healthy
        candidates.push({
          score,
          action: { type: 'play', cardId: card.id, targetPlayerId: t.playerId, targetSlotId: t.slotId },
        });
      }
    } else if (card.kind === 'treatment') {
      if (card.treatment === 'thief') {
        for (const t of valid.targets) {
          const opp = others.find((o) => o.id === t.playerId);
          const oppHealthy = countHealthyOrgans(opp);
          let score = 26 + oppHealthy * 7;
          if (t.state === 'vaccinated') score += 12;
          else if (t.state === 'healthy') score += 8;
          else score -= 12; // stealing an infected organ is risky unless it sets up a win
          if (t.state !== 'infected' && myHealthy === 3) score += 940;
          candidates.push({
            score,
            action: { type: 'play', cardId: card.id, targetPlayerId: t.playerId, targetSlotId: t.slotId },
          });
        }
      } else if (card.treatment === 'transplant') {
        for (const pair of valid.pairs) {
          const opp = others.find((o) => o.id === pair.targetPlayerId);
          const mySlot = bot.body.find((s) => s.id === pair.mySlotId);
          const theirSlot = opp.body.find((s) => s.id === pair.targetSlotId);
          const mySt = getSlotState(mySlot);
          const theirSt = getSlotState(theirSlot);

          const val = (st) => (st === 'vaccinated' ? 18 : st === 'healthy' ? 12 : 1);
          const gain = val(theirSt) - val(mySt);
          const oppHealthy = countHealthyOrgans(opp);
          let score = gain * 2 + (oppHealthy >= 3 && theirSt !== 'infected' ? 28 : 0);

          // Check if it wins the game
          const nextBody = bot.body.filter((s) => s.id !== mySlot.id).concat([theirSlot]);
          const nextHealthy = new Set(
            nextBody.filter((s) => getSlotState(s) !== 'infected').map((s) => s.organ)
          ).size;
          if (nextHealthy >= 4) score += 960;

          if (score > 8) {
            candidates.push({
              score,
              action: {
                type: 'play',
                cardId: card.id,
                mySlotId: pair.mySlotId,
                targetPlayerId: pair.targetPlayerId,
                targetSlotId: pair.targetSlotId,
              },
            });
          }
        }
      } else if (card.treatment === 'contagion') {
        // Greedily pick best destination per infected organ (preferring leaders)
        const usedDests = new Set();
        const transfers = [];
        for (const src of valid.sources) {
          const sortedDests = src.destinations
            .filter((d) => !usedDests.has(d.slotId))
            .sort((a, b) => {
              const oa = others.find((o) => o.id === a.playerId);
              const ob = others.find((o) => o.id === b.playerId);
              return countHealthyOrgans(ob) - countHealthyOrgans(oa);
            });
          if (sortedDests.length > 0) {
            const chosen = sortedDests[0];
            usedDests.add(chosen.slotId);
            transfers.push({
              mySlotId: src.mySlotId,
              targetPlayerId: chosen.playerId,
              targetSlotId: chosen.slotId,
            });
          }
        }
        if (transfers.length > 0) {
          const winningSoon = myHealthy + transfers.length >= 4;
          const score = (winningSoon ? 950 : 28) + transfers.length * 16;
          candidates.push({
            score,
            action: { type: 'play', cardId: card.id, transfers },
          });
        }
      } else if (card.treatment === 'body_swap') {
        for (const opp of others) {
          const oppScore = scoreBody(opp.body);
          const oppHealthy = countHealthyOrgans(opp);
          const diff = oppScore - myScore;
          if (diff >= 16 || oppHealthy >= 3) {
            let score = diff + (oppHealthy >= 3 ? 40 : 0);
            if (oppHealthy >= 4) score += 1000;
            candidates.push({
              score,
              action: { type: 'play', cardId: card.id, targetPlayerId: opp.id },
            });
          }
        }
      }
    }
  }

  if (candidates.length > 0) {
    candidates.sort((a, b) => b.score - a.score);
    // Tiny randomness among top close moves so bots feel lively
    const topScore = candidates[0].score;
    const pool = candidates.filter((c) => topScore - c.score <= 3);
    const pick = pool[Math.floor(Math.random() * pool.length)];
    return pick.action;
  }

  // Otherwise discard least useful cards (duplicate organs or unplayable cards)
  const myOrgans = new Set(bot.body.map((s) => s.organ));
  const discardIds = [];
  for (const card of bot.hand) {
    if (card.kind === 'organ' && myOrgans.has(card.organ)) {
      discardIds.push(card.id);
    } else if (card.kind === 'medicine') {
      const slot = bot.body.find((s) => s.organ === card.organ);
      if (slot && getSlotState(slot) === 'immunized') discardIds.push(card.id);
    }
  }
  if (discardIds.length === 0) {
    // Discard 1–2 cards that aren't immediately useful (keep treatments like thief/swap)
    const ranked = bot.hand.slice().sort((a, b) => {
      const weight = (c) => {
        if (c.kind === 'treatment' && (c.treatment === 'thief' || c.treatment === 'body_swap')) return 10;
        if (c.kind === 'virus') return 7;
        if (c.kind === 'medicine') return 5;
        if (c.kind === 'organ') return 4;
        return 3;
      };
      return weight(a) - weight(b);
    });
    discardIds.push(ranked[0].id);
    if (ranked.length > 1 && Math.random() < 0.45 && ranked[1].kind !== 'treatment') {
      discardIds.push(ranked[1].id);
    }
  }

  return { type: 'discard', cardIds: discardIds.slice(0, 3) };
}

module.exports = { chooseBotAction };
