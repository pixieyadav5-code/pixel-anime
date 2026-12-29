import assert from 'node:assert/strict';

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededShuffle(arr, seedStr) {
  const rand = mulberry32(hashString(seedStr));
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const sample = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const runA = seededShuffle(sample, '2026-12-29:anime:pixelate:newbie');
const runB = seededShuffle(sample, '2026-12-29:anime:pixelate:newbie');
const runC = seededShuffle(sample, '2026-12-30:anime:pixelate:newbie');

assert.deepEqual(runA, runB, 'Daily shuffle must be deterministic for same date');
assert.notDeepEqual(runA, runC, 'Daily shuffle must differ across dates');
console.log('✓ Deterministic daily seed check passed!');
