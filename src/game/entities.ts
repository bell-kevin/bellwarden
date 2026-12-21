// The things that move around a room: the hero, enemies, shots, pickups and blocks.

import type { Dir } from './constants.ts';
import type { BossKind, EnemyKind } from './types.ts';

export interface Hero {
  x: number;
  y: number;
  dir: Dir;
  /** Frames left in a sword swing. */
  swing: number;
  /** Frames left before another tool use. */
  toolCool: number;
  /** Frames of invulnerability after a hit. */
  hurt: number;
  kbx: number;
  kby: number;
  kbT: number;
  /** Frames into a fall down a pit, or 0. */
  fall: number;
  /** Walk this many pixels in `dir` without input (stepping out of a doorway). */
  autoWalk: number;
  /** Counts up while walking, for the walk animation. */
  step: number;
  moving: boolean;
  wading: boolean;
  /** Frames spent pushing against the same thing. */
  push: number;
  /** Frames left holding a found item overhead. */
  hold: number;
  /** Warps don't fire until the hero has stepped off the tile they arrived on. */
  warpLock: boolean;
}

export const SWING_FRAMES = 14;

export interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  hp: number;
  dir: Dir;
  /** General-purpose timer, meaning depends on the kind. */
  t: number;
  state: number;
  vx: number;
  vy: number;
  hurt: number;
  kbx: number;
  kby: number;
  kbT: number;
  stun: number;
  /** Frames left in the puff of smoke it appears in. */
  appear: number;
  phase: number;
}

export interface EnemyStats {
  hp: number;
  dmg: number;
  flier: boolean;
  /** Half the width of its body. */
  r: number;
}

export const ENEMY_STATS: Record<EnemyKind, EnemyStats> = {
  blot: { hp: 1, dmg: 1, flier: false, r: 6 },
  thornling: { hp: 2, dmg: 1, flier: false, r: 6 },
  moth: { hp: 1, dmg: 1, flier: true, r: 5 },
  pod: { hp: 2, dmg: 1, flier: false, r: 6 },
  beetle: { hp: 3, dmg: 2, flier: false, r: 6 },
  skink: { hp: 2, dmg: 1, flier: false, r: 6 },
  wisp: { hp: 1, dmg: 2, flier: true, r: 5 },
};

export type ShotKind = 'ember' | 'seed' | 'thorn' | 'mud';

export interface Shot {
  kind: ShotKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  /** Thrown by the hero, so it hurts enemies rather than the hero. */
  friendly: boolean;
  dmg: number;
}

export type PickupKind = 'glimmer' | 'gem' | 'heart' | 'bell' | 'wick';

export interface Pickup {
  kind: PickupKind;
  x: number;
  y: number;
  /** Frames left before it fades; -1 for never. */
  life: number;
  /** For bells: which one. */
  index: number;
  bob: number;
}

export interface Block {
  /** Tile it rests on (or is sliding to). */
  tx: number;
  ty: number;
  /** Pixel position of its top-left corner. */
  px: number;
  py: number;
  /** Frames left sliding. */
  slide: number;
  dx: number;
  dy: number;
}

export interface Npc {
  id: import('./types.ts').NpcId;
  x: number;
  y: number;
  dir: Dir;
  t: number;
}

/** Short-lived bits drawn on top: sparks, leaves, smoke, the bell's ring. */
export interface Fx {
  kind: 'leaf' | 'spark' | 'smoke' | 'ring' | 'ash' | 'splash' | 'glint' | 'boom';
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  r?: number;
}

export interface Boss {
  kind: BossKind;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  t: number;
  state: string;
  hurt: number;
  stun: number;
  vx: number;
  vy: number;
  tx: number;
  ty: number;
  /** For the serpent: where each body segment is. */
  trail: { x: number; y: number }[];
  /** Frames left in the dying burst, once beaten. */
  dying: number;
  /** For the colossus: rocks about to land. */
  rocks: { x: number; y: number; t: number }[];
  /** For the colossus: the spreading shockwave, radius or 0. */
  wave: number;
}
