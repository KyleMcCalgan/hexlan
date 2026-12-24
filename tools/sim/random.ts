/** A small seeded generator (mulberry32) for the opponents: never the game's own. */
export function seededRandom(label: string): () => number {
  let a = 2166136261;
  for (let i = 0; i < label.length; i += 1) a = Math.imul(a ^ label.charCodeAt(i), 16777619);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
