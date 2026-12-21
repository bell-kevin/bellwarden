// What each character in a room map means.
//
// Rooms are written as rows of characters (see data/). Every character is one
// tile. Some tiles are always solid, some are solid until the hero has the
// right tool, and some do something when stepped on.

export type TileChar = string;

export interface TileInfo {
  name: string;
  /** Blocks walking for everyone. */
  solid: boolean;
  /** Blocks walking unless the hero wears the wading boots. */
  wade?: boolean;
  /** Walkable, but the hero falls in. */
  pit?: boolean;
  /** Stepping on it takes the hero somewhere else. */
  warp?: boolean;
  /** Enemies that walk (not fly) treat it as a wall too. */
  blocksEnemies?: boolean;
  /** Flying enemies and thrown embers pass over it. */
  low?: boolean;
}

const T: Record<string, TileInfo> = {
  '.': { name: 'ground', solid: false },
  ',': { name: 'flowers', solid: false },
  ':': { name: 'path', solid: false },
  S: { name: 'sand', solid: false },
  '=': { name: 'bridge', solid: false },
  a: { name: 'ash', solid: false },
  T: { name: 'tree', solid: true },
  Q: { name: 'great tree', solid: true },
  '^': { name: 'rock', solid: true },
  '#': { name: 'wall', solid: true },
  i: { name: 'pillar', solid: true },
  '~': { name: 'deep water', solid: true, low: true },
  w: { name: 'shallow water', solid: true, wade: true, blocksEnemies: true, low: true },
  b: { name: 'bush', solid: true },
  x: { name: 'bramble', solid: true },
  f: { name: 'fence', solid: true },
  h: { name: 'house wall', solid: true },
  r: { name: 'roof', solid: true },
  B: { name: 'belfry', solid: true },
  s: { name: 'sign', solid: true },
  c: { name: 'chest', solid: true },
  C: { name: 'open chest', solid: true },
  g: { name: 'chime gate', solid: true },
  G: { name: 'open chime gate', solid: false },
  k: { name: 'locked door', solid: true },
  K: { name: 'unlocked door', solid: false },
  q: { name: 'shut door', solid: true },
  Y: { name: 'open door', solid: false },
  p: { name: 'pressure plate', solid: false, low: true },
  // Where a pushable block starts. The room turns it into floor with a block on it.
  P: { name: 'block', solid: false },
  L: { name: 'unlit brazier', solid: true },
  l: { name: 'lit brazier', solid: true },
  O: { name: 'pit', solid: false, pit: true, blocksEnemies: true, low: true },
  d: { name: 'house door', solid: false, warp: true },
  D: { name: 'dungeon door', solid: false, warp: true },
  v: { name: 'cave mouth', solid: false, warp: true },
  E: { name: 'way out', solid: false, warp: true },
  X: { name: 'homeward light', solid: false, warp: true },
};

export const TILE_CHARS = Object.keys(T);

export function tileInfo(ch: TileChar): TileInfo {
  const info = T[ch];
  if (!info) throw new Error(`Unknown tile character ${JSON.stringify(ch)}`);
  return info;
}

/** Can the hero stand on this tile, given whether they wear the boots? */
export function heroCanWalk(ch: TileChar, hasBoots: boolean): boolean {
  const info = tileInfo(ch);
  if (info.wade) return hasBoots;
  return !info.solid;
}

/** Can a walking enemy stand on this tile? */
export function enemyCanWalk(ch: TileChar): boolean {
  const info = tileInfo(ch);
  return !info.solid && !info.blocksEnemies && !info.warp;
}

/** Can something flying (a moth, a thrown ember) pass over this tile? */
export function flierCanPass(ch: TileChar): boolean {
  const info = tileInfo(ch);
  return !info.solid || !!info.low;
}

/**
 * Could this tile ever be walked on? Used to check that the edges of
 * neighbouring screens line up: a tile that only needs a tool still counts.
 */
export function everWalkable(ch: TileChar): boolean {
  const info = tileInfo(ch);
  if (info.wade) return true;
  if (ch === 'x' || ch === 'g' || ch === 'k' || ch === 'q') return true;
  return !info.solid;
}
