const crypto = require('crypto');

// mulberry32: 32비트 시드 기반 의사 난수 생성기. [0, 1) 실수를 반환한다.
function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 숫자 시드는 그대로, 문자열 시드는 FNV-1a 해시로 32비트 정수로 바꾼다.
function normalizeSeed(seed) {
  if (typeof seed === 'number') return seed >>> 0;
  let h = 0x811c9dc5;
  for (const ch of String(seed)) {
    h ^= ch.codePointAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

function createRng(seed) {
  if (seed === undefined || seed === null) {
    return mulberry32(crypto.randomBytes(4).readUInt32LE(0));
  }
  return mulberry32(normalizeSeed(seed));
}

module.exports = { createRng, normalizeSeed };
