// The three guardians.
//
// Thornmother (Rootbell Hollow): a rooted bramble bulb. She opens to show her
//   heart after spraying thorns; an ember to the face makes her flinch open.
// Mire Serpent (Mirewell Cistern): swims around the room and dives; only its
//   head can be hurt, and it gets quicker as it tires.
// Stone Colossus (Stonebell Spire): sword and ember bounce off its stone hide.
//   Ring the hand bell close by and it freezes, cracked open, for a moment.

import { VIEW_H, VIEW_W } from './constants.ts';
import type { Boss } from './entities.ts';
import { box, clamp, dist, overlaps } from './geometry.ts';
import type { Box } from './geometry.ts';
import type { Game } from './game.ts';
import type { BossKind } from './types.ts';

const CX = VIEW_W / 2;
const CY = VIEW_H / 2 - 8;

export const BOSS_HP: Record<BossKind, number> = { thornmother: 6, serpent: 8, colossus: 6 };

export const BOSS_NAMES: Record<BossKind, string> = {
  thornmother: 'Thornmother',
  serpent: 'Mire Serpent',
  colossus: 'Stone Colossus',
};

export function spawnBoss(kind: BossKind): Boss {
  const b: Boss = {
    kind,
    x: CX,
    y: CY,
    hp: BOSS_HP[kind],
    maxHp: BOSS_HP[kind],
    t: 90,
    state: 'closed',
    hurt: 0,
    stun: 0,
    vx: 0,
    vy: 0,
    tx: CX,
    ty: CY,
    trail: [],
    dying: 0,
    rocks: [],
    wave: 0,
  };
  if (kind === 'serpent') {
    b.state = 'swim';
    b.x = CX;
    b.y = 50;
    b.t = 200;
    for (let i = 0; i < 64; i++) b.trail.push({ x: b.x, y: b.y });
  }
  if (kind === 'colossus') {
    b.state = 'walk';
    b.y = 56;
    b.t = 150;
  }
  return b;
}

export const SEGMENTS = 7;
export const SEGMENT_GAP = 8;

/** The serpent's body segments, from the neck back. */
export function serpentSegments(b: Boss): { x: number; y: number }[] {
  const out = [];
  for (let i = 1; i <= SEGMENTS; i++) out.push(b.trail[Math.min(b.trail.length - 1, i * SEGMENT_GAP)]);
  return out;
}

function headBox(b: Boss): Box {
  return box(b.x - 8, b.y - 8, 16, 16);
}

export function serpentVisible(b: Boss): boolean {
  return b.state === 'swim' || b.state === 'dive' || b.state === 'rise';
}

/** Solid parts of a guardian the hero can't walk through. */
export function bossBodies(g: Game): Box[] {
  const b = g.boss;
  if (!b || b.dying > 0) return [];
  if (b.kind === 'thornmother') return [box(b.x - 12, b.y - 10, 24, 22)];
  return [];
}

/** Boxes that hurt the hero on touch. */
function hurtBoxes(b: Boss): Box[] {
  if (b.kind === 'thornmother') return [box(b.x - 15, b.y - 14, 30, 28)];
  if (b.kind === 'serpent') {
    if (b.state !== 'swim') return [];
    return [headBox(b), ...serpentSegments(b).map((s) => box(s.x - 5, s.y - 5, 10, 10))];
  }
  if (b.stun > 0) return [];
  return [box(b.x - 13, b.y - 12, 26, 26)];
}

export function updateBoss(g: Game, b: Boss): void {
  const h = g.hero;
  if (b.dying > 0) {
    b.dying++;
    if (b.dying % 6 === 0) {
      g.addFx('boom', b.x + g.rng.range(-16, 16), b.y + g.rng.range(-16, 16), 0, 0, 18);
      g.sfx('hit');
    }
    if (b.dying >= 100) g.bossBeaten();
    return;
  }
  if (b.hurt > 0) b.hurt--;
  b.t--;
  switch (b.kind) {
    case 'thornmother':
      thornmother(g, b);
      break;
    case 'serpent':
      serpent(g, b);
      break;
    case 'colossus':
      colossus(g, b);
      break;
  }
  if (h.fall === 0) {
    const body = box(h.x - 6, h.y - 8, 12, 15);
    for (const hb of hurtBoxes(b)) {
      if (overlaps(body, hb)) {
        g.damageHero(b.kind === 'colossus' ? 2 : 1, b.x, b.y);
        break;
      }
    }
  }
}

function thornmother(g: Game, b: Boss): void {
  // closed -> (spray thorns twice) -> open -> closed ...
  if (b.state === 'closed') {
    if (b.t === 40 || b.t === 0) {
      const n = 8;
      const off = b.t === 0 ? Math.PI / 8 : 0;
      for (let i = 0; i < n; i++) {
        const a = off + (i * Math.PI * 2) / n;
        g.shots.push({ kind: 'thorn', x: b.x + Math.cos(a) * 12, y: b.y + Math.sin(a) * 12, vx: Math.cos(a) * 1.5, vy: Math.sin(a) * 1.5, life: 140, friendly: false, dmg: 1 });
      }
      g.sfx('shoot');
    }
    if (b.t <= 0) open(g, b, 120);
  } else if (b.state === 'open') {
    if (b.t <= 0) {
      b.state = 'closed';
      b.t = 110 - (b.maxHp - b.hp) * 8;
    }
  }
}

function open(g: Game, b: Boss, frames: number): void {
  b.state = 'open';
  b.t = frames;
  // Now and then she calls a thornling.
  if (g.enemies.length < 2 && g.rng.chance(0.6)) {
    const corner = g.rng.pick([
      [40, 40],
      [216, 40],
      [40, 136],
      [216, 136],
    ] as const);
    g.addEnemy('thornling', corner[0], corner[1]);
  }
}

function serpent(g: Game, b: Boss): void {
  const h = g.hero;
  const speed = 1.15 + (b.maxHp - b.hp) * 0.13;
  const steer = () => {
    const dx = b.tx - b.x;
    const dy = b.ty - b.y;
    const d = Math.hypot(dx, dy);
    if (d < 10) newTarget(g, b);
    // Turn gradually, so the body curves.
    const want = Math.atan2(dy, dx);
    const cur = Math.atan2(b.vy, b.vx || 0.001);
    let diff = want - cur;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const a = cur + clamp(diff, -0.07, 0.07);
    b.vx = Math.cos(a) * speed;
    b.vy = Math.sin(a) * speed;
    b.x = clamp(b.x + b.vx, 36, VIEW_W - 36);
    b.y = clamp(b.y + b.vy, 34, VIEW_H - 30);
    b.trail.unshift({ x: b.x, y: b.y });
    if (b.trail.length > 70) b.trail.pop();
  };
  if (b.state === 'swim') {
    steer();
    if (b.t % 100 === 50 && dist(b.x, b.y, h.x, h.y) < 140) {
      const d = dist(b.x, b.y, h.x, h.y) || 1;
      g.shots.push({ kind: 'mud', x: b.x, y: b.y, vx: ((h.x - b.x) / d) * 1.7, vy: ((h.y - b.y) / d) * 1.7, life: 120, friendly: false, dmg: 1 });
      g.sfx('shoot');
    }
    if (b.t <= 0) {
      b.state = 'dive';
      b.t = 30;
      g.sfx('splash');
    }
  } else if (b.state === 'dive') {
    steer();
    if (b.t <= 0) {
      b.state = 'under';
      b.t = 70;
      newTarget(g, b);
    }
  } else if (b.state === 'under') {
    if (b.t % 8 === 0) g.addFx('splash', b.tx + g.rng.range(-8, 8), b.ty + g.rng.range(-4, 4), 0, -0.3, 16);
    if (b.t <= 0) {
      b.x = b.tx;
      b.y = b.ty;
      b.trail = b.trail.map(() => ({ x: b.x, y: b.y }));
      b.state = 'rise';
      b.t = 24;
      newTarget(g, b);
      g.sfx('splash');
    }
  } else if (b.state === 'rise') {
    steer();
    if (b.t <= 0) {
      b.state = 'swim';
      b.t = 220 + g.rng.int(0, 60);
    }
  }
}

function newTarget(g: Game, b: Boss): void {
  b.tx = g.rng.range(48, VIEW_W - 48);
  b.ty = g.rng.range(44, VIEW_H - 40);
}

function colossus(g: Game, b: Boss): void {
  const h = g.hero;
  if (b.stun > 0) {
    b.stun--;
    if (b.stun === 0) {
      b.state = 'walk';
      b.t = 120;
    }
    return;
  }
  // Falling rocks from the last slam.
  for (const r of b.rocks) {
    r.t--;
    if (r.t === 0) {
      g.addFx('boom', r.x, r.y, 0, 0, 14);
      if (dist(r.x, r.y, h.x, h.y) < 12) g.damageHero(2, r.x, r.y);
    }
  }
  b.rocks = b.rocks.filter((r) => r.t > -10);
  if (b.wave > 0) {
    b.wave += 2;
    const d = dist(b.x, b.y + 10, h.x, h.y);
    if (Math.abs(d - b.wave) < 5) g.damageHero(1, b.x, b.y);
    if (b.wave > 70) b.wave = 0;
  }
  if (b.state === 'walk') {
    const speed = b.hp <= 3 ? 0.62 : 0.45;
    const dx = h.x - b.x;
    const dy = h.y - b.y;
    const d = Math.hypot(dx, dy) || 1;
    const nx = clamp(b.x + (dx / d) * speed, 40, VIEW_W - 40);
    const ny = clamp(b.y + (dy / d) * speed, 40, VIEW_H - 36);
    b.x = nx;
    b.y = ny;
    if (b.t <= 0) {
      b.state = 'raise';
      b.t = 40;
    }
  } else if (b.state === 'raise') {
    if (b.t <= 0) {
      b.state = 'slam';
      b.t = 30;
      b.wave = 8;
      g.sfx('stomp');
      g.emit({ type: 'shake', frames: 14 });
      g.emit({ type: 'buzz', ms: 80 });
      const n = b.hp <= 3 ? 4 : 3;
      for (let i = 0; i < n; i++) {
        // One rock aims at the hero, the rest anywhere.
        const x = i === 0 ? h.x : g.rng.range(40, VIEW_W - 40);
        const y = i === 0 ? h.y : g.rng.range(40, VIEW_H - 36);
        b.rocks.push({ x, y, t: 50 + i * 12 });
      }
    }
  } else if (b.state === 'slam') {
    if (b.t <= 0) {
      b.state = 'walk';
      b.t = b.hp <= 3 ? 120 : 170;
    }
  }
}

/**
 * Something struck the guardian. Returns true if the blow landed on its body
 * (so a shot should stop), whether or not it did damage.
 */
export function hitBoss(g: Game, b: Boss, by: 'sword' | 'ember' | 'bell', area?: Box): boolean {
  if (b.dying > 0) return false;
  const h = g.hero;
  if (b.kind === 'thornmother') {
    if (by === 'bell' || !area) return false;
    const core = box(b.x - 8, b.y - 8, 16, 16);
    const body = box(b.x - 15, b.y - 14, 30, 28);
    if (!overlaps(area, body)) return false;
    if (b.state === 'open' && overlaps(area, core) && b.hurt === 0 && by === 'sword') return damage(g, b, 1, 26);
    if (by === 'ember' && b.state === 'closed') {
      // Flinches open.
      open(g, b, 140);
      g.sfx('burn');
      return true;
    }
    if (b.hurt === 0 && by === 'sword') {
      g.sfx('clink');
      b.hurt = 10;
    }
    return true;
  }
  if (b.kind === 'serpent') {
    if (by === 'bell' || !area || b.state !== 'swim') return false;
    if (overlaps(area, headBox(b))) {
      if (b.hurt === 0) return damage(g, b, 1, 30);
      return true;
    }
    for (const s of serpentSegments(b)) {
      if (overlaps(area, box(s.x - 5, s.y - 5, 10, 10))) {
        if (b.hurt === 0 && by === 'sword') {
          g.sfx('clink');
          b.hurt = 8;
        }
        return true;
      }
    }
    return false;
  }
  // Colossus.
  if (by === 'bell') {
    if (dist(b.x, b.y, h.x, h.y) < 84) {
      b.stun = 160;
      b.state = 'stunned';
      b.wave = 0;
      g.sfx('solve');
    }
    return false;
  }
  if (!area || !overlaps(area, box(b.x - 14, b.y - 14, 28, 28))) return false;
  if (b.stun > 0 && b.hurt === 0 && by === 'sword') return damage(g, b, 1, 24);
  if (b.hurt === 0) {
    g.sfx('clink');
    b.hurt = 10;
  }
  return true;
}

function damage(g: Game, b: Boss, n: number, frames: number): boolean {
  b.hp -= n;
  b.hurt = frames;
  g.sfx('boss-hit');
  g.emit({ type: 'shake', frames: 6 });
  if (b.hp <= 0) {
    b.dying = 1;
    g.sfx('boss-die');
    g.shots = g.shots.filter((s) => s.friendly);
    for (const e of g.enemies) e.hp = 0;
  }
  return true;
}
