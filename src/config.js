module.exports = {
  START_GOLD: 10000,
  START_GEMS: 3000,
  GOLD_MAX: 99999999,
  GEMS_MAX: 999999,

  INVENTORY_MAX: 50,

  GACHA_COST: { 1: 100, 10: 900 },
  PITY_LIMIT: 80,
  // 만분율 가중치
  GRADE_WEIGHTS: [
    ['S', 100],
    ['A', 700],
    ['B', 3200],
    ['C', 6000],
  ],

  SELL_PRICE: { C: 100, B: 300, A: 1000, S: 5000 },

  ENHANCE_MAX: 10,
  ENHANCE_BASE_COST: 1000,
  ENHANCE_RATES: [0.95, 0.9, 0.85, 0.75, 0.65, 0.55, 0.45, 0.35, 0.25, 0.15],
  ENHANCE_DROP_FROM: 7,
};
