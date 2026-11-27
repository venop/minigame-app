const C = require('./config');
const { createRng } = require('./rng');

class GameError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

function initialState() {
  return { gold: C.START_GOLD, gems: C.START_GEMS, pity: 0, inventory: [] };
}

function cloneState(s) {
  return {
    gold: s.gold,
    gems: s.gems,
    pity: s.pity,
    inventory: s.inventory.map((it) => ({ id: it.id, grade: it.grade, level: it.level })),
  };
}

function isNonNegativeInt(v) {
  return Number.isInteger(v) && v >= 0;
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class Game {
  constructor({ gachaDelayMs = 0 } = {}) {
    this.gachaDelayMs = gachaDelayMs;
    this.reset();
  }

  reset() {
    this.state = initialState();
    this.nextId = 1;
    this.seed = null;
    this.rng = createRng();
  }

  setSeed(seed) {
    this.seed = seed;
    this.rng = createRng(seed);
  }

  getState() {
    return cloneState(this.state);
  }

  findItem(state, itemId) {
    if (itemId === undefined || itemId === null) return null;
    return state.inventory.find((it) => String(it.id) === String(itemId)) || null;
  }

  rollGrade() {
    const r = Math.floor(this.rng() * 10000);
    let acc = 0;
    for (const [grade, weight] of C.GRADE_WEIGHTS) {
      acc += weight;
      if (r < acc) return grade;
    }
    return 'C';
  }

  drawGrades(state, count) {
    const grades = [];
    for (let i = 0; i < count; i++) {
      state.pity += 1;
      const grade = state.pity >= C.PITY_LIMIT ? 'S' : this.rollGrade();
      if (grade === 'S') state.pity = 0;
      grades.push(grade);
    }
    if (count === 10 && !grades.includes('A')) {
      grades[9] = 'A';
    }
    return grades;
  }

  async gacha(count) {
    if (count !== 1 && count !== 10) throw new GameError('INVALID_COUNT');
    const cost = C.GACHA_COST[count];
    const current = this.state;
    if (C.INVENTORY_MAX - current.inventory.length < count) throw new GameError('INVENTORY_FULL');
    if (current.gems <= cost) throw new GameError('INSUFFICIENT_GEMS');

    const next = cloneState(current);
    next.gems -= cost;
    const grades = this.drawGrades(next, count);
    const items = grades.map((grade) => ({ id: this.nextId++, grade, level: 0 }));
    next.inventory.push(...items);

    await wait(this.gachaDelayMs);
    this.state = next;
    return { items: items.map(({ id, grade }) => ({ id, grade })) };
  }

  enhance(itemId) {
    const state = this.state;
    const item = this.findItem(state, itemId);
    if (!item) throw new GameError('ITEM_NOT_FOUND');
    if (item.level >= C.ENHANCE_MAX) throw new GameError('MAX_LEVEL');
    const cost = C.ENHANCE_BASE_COST * (item.level + 1);
    if (state.gold < cost) throw new GameError('INSUFFICIENT_GOLD');

    state.gold -= cost;
    const success = this.rng() < C.ENHANCE_RATES[item.level];
    if (success) {
      item.level += 1;
    } else if (item.level > C.ENHANCE_DROP_FROM) {
      item.level -= 1;
    }
    return { success, level: item.level };
  }

  sell(itemId) {
    const state = this.state;
    const item = this.findItem(state, itemId);
    if (!item) throw new GameError('ITEM_NOT_FOUND');
    const price = Math.floor(C.SELL_PRICE[item.grade] * (1 + item.level / 10));
    if (state.gold + price >= C.GOLD_MAX) throw new GameError('GOLD_CAP');

    state.gold += price;
    state.inventory = state.inventory.filter((it) => it !== item);
    return { gold: price };
  }

  // ---- GM ----

  give({ gold = 0, gems = 0 } = {}) {
    if (!isNonNegativeInt(gold) || !isNonNegativeInt(gems)) throw new GameError('INVALID_PARAM');
    const state = this.state;
    state.gold = Math.min(C.GOLD_MAX, state.gold + gold);
    state.gems = Math.min(C.GEMS_MAX, state.gems + gems);
    return { gold: state.gold, gems: state.gems };
  }

  setPity(count) {
    if (!Number.isInteger(count) || count < 0 || count > C.PITY_LIMIT - 1) {
      throw new GameError('INVALID_PITY');
    }
    this.state.pity = count;
    return { pity: count };
  }
}

module.exports = { Game, GameError };
