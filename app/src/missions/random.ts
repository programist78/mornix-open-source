function hashSeed(seed: string) {
  let hash = 2166136261;

  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return hash >>> 0;
}

export function createSeededRandom(seed: string) {
  let state = hashSeed(seed) || 1;

  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function seededRandomPick<T>(items: readonly T[], seed: string): T {
  if (items.length === 0) {
    throw new Error("seededRandomPick requires at least one item");
  }

  const random = createSeededRandom(seed);
  const index = Math.floor(random() * items.length);

  return items[Math.min(items.length - 1, index)];
}

export function seededDailyPick<T>(items: readonly T[], seed: string): T {
  return seededRandomPick(items, seed);
}
