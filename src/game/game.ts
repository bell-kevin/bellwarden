// The game itself, with no browser code: feed it input once per frame and it
// moves everything along and reports what happened (sounds, dialogue, saves)
// as events. The renderer and the tests both drive this same class.

import { COLS, DIR_VEC, HP_PER_LANTERN, ROWS, TILE, VIEW_H, VIEW_W } from './constants.ts';
import type { Dir } from './constants.ts';
import { AREAS } from './data/world.ts';
import type { Block, Boss, Enemy, Fx, Hero, Npc, Pickup, PickupKind, Shot } from './entities.ts';
import { ENEMY_STATS, SWING_FRAMES } from './entities.ts';
import { box, clamp, dist, overlaps } from './geometry.ts';
import type { Box } from './geometry.ts';
import { Rng } from './rng.ts';
import { Room } from './room.ts';
import { MAX_GLIMMERS, newSave } from './state.ts';
import type { SaveState } from './state.ts';
import { BELFRY_TEXT, BELL_NAMES, ENDING, NPC_NAMES, TOOL_TEXT, npcLines } from './text.ts';
import { enemyCanWalk, flierCanPass, heroCanWalk, tileInfo } from './tiles.ts';
import type { AreaId, DoorDef, DungeonId, EnemyKind, Music, Place, ToolId, Treasure } from './types.ts';
import { updateBoss, spawnBoss, hitBoss, bossBodies } from './bosses.ts';

export interface Input {
  /** Movement, each from -1 to 1. */
  mx: number;
  my: number;
  /** Pressed this frame. */
  attack: boolean;
  item: boolean;
  swap: boolean;
}

export const NO_INPUT: Input = { mx: 0, my: 0, attack: false, item: false, swap: false };

export type Sfx =
  | 'swing'
  | 'hit'
  | 'kill'
  | 'hurt'
  | 'clink'
  | 'cut'
  | 'glimmer'
  | 'heart'
  | 'chest'
  | 'item'
  | 'key'
  | 'unlock'
  | 'door'
  | 'slam'
  | 'solve'
  | 'ember'
  | 'burn'
  | 'ring'
  | 'push'
  | 'fall'
  | 'splash'
  | 'boss-hit'
  | 'boss-die'
  | 'stomp'
  | 'shoot'
  | 'talk'
  | 'buy'
  | 'nope'
  | 'die';

export type MusicId = Music | 'boss' | 'title' | 'ending';

export type GameEvent =
  | { type: 'sfx'; name: Sfx }
  | { type: 'music'; track: MusicId }
  | { type: 'dialog'; speaker?: string; pages: string[]; choices?: string[] }
  | { type: 'toast'; title: string; text: string }
  | { type: 'banner'; text: string }
  | { type: 'save' }
  | { type: 'gameover' }
  | { type: 'ending' }
  | { type: 'shake'; frames: number }
  | { type: 'buzz'; ms: number };

export type Mode = 'play' | 'scroll' | 'fade' | 'dialog' | 'dying' | 'gameover' | 'ending';

export interface Scroll {
  dir: Dir;
  t: number;
  frames: number;
  from: Room;
  /** Where the hero was in the old room when the scroll started. */
  fromX: number;
  fromY: number;
}

export interface Fade {
  t: number;
  frames: number;
  to: Place;
  /** Switched rooms yet (happens at the halfway point). */
  swapped: boolean;
}

const SCROLL_FRAMES = 40;
const FADE_FRAMES = 36;
const HERO_SPEED = 1.35;
const WADE_SPEED = 1.0;

const heroFeet = (x: number, y: number): Box => box(x - 6, y - 2, 12, 9);
const heroBody = (h: Hero): Box => box(h.x - 6, h.y - 8, 12, 15);

export function swordBox(h: Hero): Box {
  switch (h.dir) {
    case 'right':
      return box(h.x + 3, h.y - 7, 15, 12);
    case 'left':
      return box(h.x - 18, h.y - 7, 15, 12);
    case 'up':
      return box(h.x - 7, h.y - 22, 12, 15);
    case 'down':
      return box(h.x - 5, h.y + 3, 12, 15);
  }
}

export const enemyBox = (e: { x: number; y: number }, r = 6): Box => box(e.x - r, e.y - r, r * 2, r * 2);

let nextId = 1;

export class Game {
  save: SaveState;
  room!: Room;
  hero: Hero;
  enemies: Enemy[] = [];
  shots: Shot[] = [];
  pickups: Pickup[] = [];
  blocks: Block[] = [];
  npcs: Npc[] = [];
  fx: Fx[] = [];
  boss: Boss | null = null;
  mode: Mode = 'play';
  scroll: Scroll | null = null;
  fade: Fade | null = null;
  events: GameEvent[] = [];
  frame = 0;
  rng: Rng;
  /** Where the hero came into this room, for climbing out of pits. */
  entry = { x: 0, y: 0 };
  private onAnswer: ((choice: number) => void) | null = null;
  private dyingT = 0;
  music: MusicId = 'vale';

  constructor(save: SaveState = newSave(), seed = 12345) {
    this.save = save;
    this.rng = new Rng(seed);
    this.hero = {
      x: 0,
      y: 0,
      dir: 'down',
      swing: 0,
      toolCool: 0,
      hurt: 0,
      kbx: 0,
      kby: 0,
      kbT: 0,
      fall: 0,
      autoWalk: 0,
      step: 0,
      moving: false,
      wading: false,
      push: 0,
      hold: 0,
      warpLock: false,
    };
    this.enterPlace(save.place, false);
  }

  get dungeon(): DungeonId | null {
    const a = this.room.area.id;
    return a === 'd1' || a === 'd2' || a === 'd3' ? a : null;
  }

  get keys(): number {
    const d = this.dungeon;
    return d ? (this.save.keys[d] ?? 0) : 0;
  }

  emit(e: GameEvent): void {
    this.events.push(e);
  }
  sfx(name: Sfx): void {
    this.emit({ type: 'sfx', name });
  }

  /** Takes the events since the last call. */
  drain(): GameEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  // ------------------------------------------------------------------ rooms

  /** Puts the hero at a place, loading its room. */
  enterPlace(p: Place, autoStep = true): void {
    const area = AREAS[p.area];
    this.room = new Room(area, p.rx, p.ry, this.save);
    this.hero.x = p.x * TILE + TILE / 2;
    this.hero.y = p.y * TILE + TILE / 2;
    this.hero.dir = p.dir;
    this.hero.kbT = 0;
    this.hero.fall = 0;
    this.hero.swing = 0;
    this.hero.push = 0;
    const onWarp = tileInfo(this.room.tile(Math.floor(this.hero.x / TILE), Math.floor(this.hero.y / TILE))).warp;
    this.hero.warpLock = !!onWarp;
    this.hero.autoWalk = autoStep && onWarp ? TILE : 0;
    this.populate();
    this.afterEnter();
    this.emit({ type: 'banner', text: area.kind === 'dungeon' ? area.name : area.kind === 'interior' ? area.name : '' });
  }

  /** Fills the room with its enemies, blocks and people. */
  private populate(): void {
    const def = this.room.def;
    this.enemies = [];
    this.shots = [];
    this.pickups = [];
    this.pendingBurns = [];
    this.fx = [];
    this.boss = null;
    const skipEnemies = def.solve === 'clear' && this.room.solved;
    if (!skipEnemies) {
      for (const s of def.enemies ?? []) this.addEnemy(s.kind, s.x * TILE + 8, s.y * TILE + 8);
    }
    const plateSolved = def.solve === 'plates' && this.room.solved;
    const starts = plateSolved ? this.room.plates : this.room.blockStarts;
    this.blocks = starts.map(([tx, ty]) => ({ tx, ty, px: tx * TILE, py: ty * TILE, slide: 0, dx: 0, dy: 0 }));
    this.npcs = (def.npcs ?? []).map((n) => ({ id: n.id, x: n.x * TILE + 8, y: n.y * TILE + 8, dir: 'down' as Dir, t: 0 }));
    if (def.boss) {
      if (this.save.flags[this.room.bossFlag]) this.placeRewards();
      else this.boss = spawnBoss(def.boss);
    }
  }

  addEnemy(kind: EnemyKind, x: number, y: number, appear = 18): Enemy {
    const e: Enemy = {
      id: nextId++,
      kind,
      x,
      y,
      hp: ENEMY_STATS[kind].hp,
      dir: this.rng.pick(['up', 'down', 'left', 'right'] as const),
      t: this.rng.int(10, 60),
      state: 0,
      vx: 0,
      vy: 0,
      hurt: 0,
      kbx: 0,
      kby: 0,
      kbT: 0,
      stun: 0,
      appear,
      phase: this.rng.range(0, Math.PI * 2),
    };
    this.enemies.push(e);
    return e;
  }

  /** Bookkeeping every time the hero arrives in a room. */
  private afterEnter(): void {
    const h = this.hero;
    this.entry = { x: h.x, y: h.y };
    const room = this.room;
    // Doors closed under the hero's feet stay open until they step clear.
    room.grace.clear();
    const feet = heroFeet(h.x, h.y);
    const grow = box(feet.x - 4, feet.y - 4, feet.w + 8, feet.h + 8);
    for (const d of room.def.doors ?? []) {
      if (d.cells.some(([x, y]) => overlaps(grow, box(x * TILE, y * TILE, TILE, TILE)))) room.grace.add(d);
    }
    room.sealed = !!this.boss;
    room.refresh();
    this.save.place = {
      area: room.area.id,
      rx: room.rx,
      ry: room.ry,
      x: (h.x - TILE / 2) / TILE,
      y: (h.y - TILE / 2) / TILE,
      dir: h.dir,
    };
    this.setMusic(this.boss ? 'boss' : this.areaMusic());
    this.emit({ type: 'save' });
  }

  private areaMusic(): MusicId {
    const r = this.room;
    if (r.area.id === 'overworld' && r.rx === 1 && r.ry === 2) return 'village';
    return r.area.music;
  }

  setMusic(track: MusicId): void {
    if (track === this.music) return;
    this.music = track;
    this.emit({ type: 'music', track });
  }

  // ------------------------------------------------------------------ frame

  update(input: Input): void {
    this.frame++;
    switch (this.mode) {
      case 'play':
        this.save.playFrames++;
        this.updatePlay(input);
        break;
      case 'scroll':
        this.save.playFrames++;
        this.updateScroll();
        break;
      case 'fade':
        this.updateFade();
        break;
      case 'dying':
        this.updateDying();
        break;
      default:
        break;
    }
    this.updateFx();
  }

  private updatePlay(input: Input): void {
    const h = this.hero;
    if (h.hold > 0) {
      h.hold--;
      return;
    }
    this.updateHero(input);
    if (this.mode !== 'play') return;
    this.updateBlocks();
    this.updateEnemies();
    if (this.boss) updateBoss(this, this.boss);
    this.updateShots();
    this.updatePickups();
    this.updateNpcs();
    this.checkPuzzles();
    this.updateGrace();
    if (this.mode === 'play') this.checkExits();
  }

  // ------------------------------------------------------------------ hero

  private updateHero(input: Input): void {
    const h = this.hero;
    if (h.hurt > 0) h.hurt--;
    if (h.toolCool > 0) h.toolCool--;

    if (h.fall > 0) {
      h.fall++;
      if (h.fall === 32) {
        this.damageHero(1, 0, 0);
        h.x = this.entry.x;
        h.y = this.entry.y;
        h.fall = 0;
        h.hurt = 60;
      }
      return;
    }

    if (input.swap) this.swapTool();

    // Knockback overrides control.
    if (h.kbT > 0) {
      h.kbT--;
      this.moveHero(h.kbx, 0);
      this.moveHero(0, h.kby);
      h.moving = false;
      return;
    }

    if (h.swing > 0) {
      h.swing--;
      this.swordHits();
      h.moving = false;
      return;
    }

    let mx = input.mx;
    let my = input.my;
    if (h.autoWalk > 0) {
      const v = DIR_VEC[h.dir];
      mx = v.x;
      my = v.y;
    }

    if (h.autoWalk <= 0 && input.attack) {
      if (!this.interact()) {
        h.swing = SWING_FRAMES;
        this.sfx('swing');
        this.swordHits();
      }
      return;
    }
    if (h.autoWalk <= 0 && input.item) this.useTool();

    const len = Math.hypot(mx, my);
    if (len > 0.2) {
      const nx = mx / Math.max(1, len);
      const ny = my / Math.max(1, len);
      // Face the stronger axis, but don't flip-flop on diagonals.
      const ax = Math.abs(nx);
      const ay = Math.abs(ny);
      const cur = DIR_VEC[h.dir];
      const alongCurrent = (cur.x !== 0 && Math.sign(nx) === cur.x && ax > 0.3) || (cur.y !== 0 && Math.sign(ny) === cur.y && ay > 0.3);
      if (!alongCurrent || h.autoWalk > 0) {
        if (ax > ay) h.dir = nx > 0 ? 'right' : 'left';
        else h.dir = ny > 0 ? 'down' : 'up';
      }
      const speed = h.wading ? WADE_SPEED : HERO_SPEED;
      const sx = nx * speed;
      const sy = ny * speed;
      const movedX = this.moveHero(sx, 0, ay < 0.3);
      const movedY = this.moveHero(0, sy, ax < 0.3);
      h.moving = true;
      h.step++;
      if (h.autoWalk > 0) h.autoWalk -= speed;
      // Pushing: walking straight into something that won't budge.
      const blocked = (ax > 0.5 && !movedX && ay < 0.3) || (ay > 0.5 && !movedY && ax < 0.3);
      if (blocked) {
        h.push++;
        this.pushAgainst();
      } else h.push = 0;
    } else {
      h.moving = false;
      h.push = 0;
      h.autoWalk = 0;
    }

    // Wading and pits.
    const cx = Math.floor(h.x / TILE);
    const cy = Math.floor((h.y + 3) / TILE);
    const under = this.room.tile(cx, cy);
    const wasWading = h.wading;
    h.wading = under === 'w';
    if (h.wading && !wasWading) this.sfx('splash');
    if (h.wading && h.moving && this.frame % 12 === 0) this.addFx('splash', h.x, h.y + 6, 0, -0.3, 14);
    if (tileInfo(under).pit && h.autoWalk <= 0) {
      // Fall only when the feet are well inside the pit.
      const feet = heroFeet(h.x, h.y);
      let inPit = true;
      for (const [, , ch] of this.room.tilesUnder(box(feet.x + 2, feet.y + 2, feet.w - 4, feet.h - 4))) if (!tileInfo(ch).pit) inPit = false;
      if (inPit) {
        h.fall = 1;
        this.sfx('fall');
      }
    }
  }

  /** Is the hero's feet box free to stand at x, y? */
  heroFits(x: number, y: number): boolean {
    const feet = heroFeet(x, y);
    const boots = this.save.tools.boots;
    for (const [, , ch] of this.room.tilesUnder(feet)) if (!heroCanWalk(ch, boots)) return false;
    for (const b of this.blocks) if (overlaps(feet, box(b.px, b.py, TILE, TILE))) return false;
    for (const n of this.npcs) if (overlaps(feet, box(n.x - 6, n.y - 4, 12, 10))) return false;
    for (const solid of bossBodies(this)) if (overlaps(feet, solid)) return false;
    return true;
  }

  /** Moves the hero along one axis, sliding round corners. Returns true if it moved. */
  private moveHero(dx: number, dy: number, nudge = false): boolean {
    const h = this.hero;
    if (dx === 0 && dy === 0) return false;
    if (this.heroFits(h.x + dx, h.y + dy)) {
      h.x += dx;
      h.y += dy;
      return true;
    }
    // Try smaller steps so the hero ends flush against walls.
    const steps = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)));
    for (let i = steps - 1; i > 0; i--) {
      const f = i / steps;
      if (this.heroFits(h.x + dx * f, h.y + dy * f)) {
        h.x += dx * f;
        h.y += dy * f;
        return true;
      }
    }
    if (!nudge) return false;
    // Corner help: if a small sideways shift would let the hero through, take it.
    for (let k = 1; k <= 7; k++) {
      for (const s of [1, -1]) {
        const ox = dy !== 0 ? s * k : 0;
        const oy = dx !== 0 ? s * k : 0;
        if (this.heroFits(h.x + ox, h.y + oy) && this.heroFits(h.x + ox + dx, h.y + oy + dy)) {
          const step = Math.min(1, k);
          if (this.heroFits(h.x + Math.sign(ox) * step, h.y + Math.sign(oy) * step)) {
            h.x += Math.sign(ox) * step;
            h.y += Math.sign(oy) * step;
            return true;
          }
        }
      }
    }
    return false;
  }

  /** The tile just in front of the hero. */
  private facingTile(reach = 10): [number, number] {
    const h = this.hero;
    const v = DIR_VEC[h.dir];
    const px = h.x + v.x * reach;
    const py = h.y + 3 + v.y * (v.y < 0 ? reach + 4 : reach + 2);
    return [Math.floor(px / TILE), Math.floor(py / TILE)];
  }

  /** Walking into things: locked doors open with a key, blocks get shoved. */
  private pushAgainst(): void {
    const h = this.hero;
    const [tx, ty] = this.facingTile(9);
    const ch = this.room.tile(tx, ty);
    if (ch === 'k' && h.push > 4) {
      const door = this.room.doorAt(tx, ty);
      const d = this.dungeon;
      if (door && d && (this.save.keys[d] ?? 0) > 0) {
        this.save.keys[d]--;
        this.save.flags[door.flag] = true;
        this.room.refresh();
        this.emit({ type: 'save' });
        this.sfx('unlock');
        h.push = 0;
      } else if (h.push === 5) this.sfx('nope');
      return;
    }
    if (h.push >= 16) {
      const b = this.blocks.find((bl) => bl.slide === 0 && bl.tx === tx && bl.ty === ty);
      if (b) {
        const v = DIR_VEC[h.dir];
        const nx = b.tx + v.x;
        const ny = b.ty + v.y;
        if (this.blockCanEnter(nx, ny)) {
          b.tx = nx;
          b.ty = ny;
          b.dx = v.x;
          b.dy = v.y;
          b.slide = TILE;
          this.sfx('push');
        }
        h.push = 0;
      }
    }
  }

  private blockCanEnter(x: number, y: number): boolean {
    if (!this.room.inBounds(x, y)) return false;
    const ch = this.room.tile(x, y);
    const info = tileInfo(ch);
    if (info.solid || info.pit || info.warp || info.wade) return false;
    if (this.blocks.some((b) => b.tx === x && b.ty === y)) return false;
    const cell = box(x * TILE, y * TILE, TILE, TILE);
    if (this.enemies.some((e) => overlaps(cell, enemyBox(e)))) return false;
    if (overlaps(cell, heroFeet(this.hero.x, this.hero.y))) return false;
    return true;
  }

  private updateBlocks(): void {
    for (const b of this.blocks) {
      if (b.slide > 0) {
        b.slide--;
        b.px += b.dx;
        b.py += b.dy;
      }
    }
  }

  // ------------------------------------------------------------- interacting

  /** The attack button talks, reads and opens chests when facing one. Returns true if it did. */
  private interact(): boolean {
    const h = this.hero;
    const [tx, ty] = this.facingTile(10);
    const reach = box(h.x - 8 + DIR_VEC[h.dir].x * 12, h.y - 6 + DIR_VEC[h.dir].y * 12, 16, 14);
    const npc = this.npcs.find((n) => overlaps(reach, box(n.x - 7, n.y - 7, 14, 14)));
    if (npc) {
      npc.dir = ({ up: 'down', down: 'up', left: 'right', right: 'left' } as const)[h.dir];
      this.talkTo(npc);
      return true;
    }
    const ch = this.room.tile(tx, ty);
    if (ch === 's') {
      const sign = this.room.def.signs?.find((s) => s.x === tx && s.y === ty);
      if (sign) {
        this.say([sign.text]);
        return true;
      }
    }
    if (ch === 'c') {
      this.openChest(tx, ty);
      return true;
    }
    if (ch === 'B') {
      this.ringBelfry();
      return true;
    }
    return false;
  }

  /** Shows dialogue and waits for the player to close it (and pick, if there are choices). */
  say(pages: string[], speaker?: string, choices?: string[], onAnswer?: (choice: number) => void): void {
    this.mode = 'dialog';
    this.onAnswer = onAnswer ?? null;
    this.sfx('talk');
    this.emit({ type: 'dialog', speaker, pages, choices });
  }

  /** Called by the interface when the player closes a dialogue box. */
  answer(choice = -1): void {
    if (this.mode !== 'dialog') return;
    this.mode = 'play';
    const fn = this.onAnswer;
    this.onAnswer = null;
    fn?.(choice);
  }

  private talkTo(n: Npc): void {
    if (n.id === 'pell') {
      this.openShop();
      return;
    }
    this.say(npcLines(n.id, this.save), NPC_NAMES[n.id]);
  }

  private openShop(): void {
    const wickSold = !!this.save.flags['bought:wick'];
    const choices = ['Hearth tea, 15 glimmers', wickSold ? 'Lantern wick (sold out)' : 'Lantern wick, 120 glimmers', 'Nothing, thanks'];
    this.say(
      ['Welcome! Hearth tea fills every lantern. A lantern wick gives you one more lantern for good.'],
      NPC_NAMES.pell,
      choices,
      (c) => {
        if (c === 0) this.buy(15, () => this.heal(this.save.maxHp), 'Drink up! Feeling better?');
        else if (c === 1 && !wickSold) {
          this.buy(
            120,
            () => {
              this.save.flags['bought:wick'] = true;
              this.gainWick();
            },
            'One more lantern to light your way.',
          );
        } else if (c === 1) this.say(['That was my only one, I\u2019m afraid.'], NPC_NAMES.pell);
      },
    );
  }

  private buy(price: number, give: () => void, thanks: string): void {
    if (this.save.glimmers < price) {
      this.sfx('nope');
      this.say(['You\u2019re a little short on glimmers. Come back when you\u2019ve found some more!'], NPC_NAMES.pell);
      return;
    }
    this.save.glimmers -= price;
    give();
    this.sfx('buy');
    this.say([thanks], NPC_NAMES.pell);
    this.emit({ type: 'save' });
  }

  private ringBelfry(): void {
    const n = this.save.bells.filter(Boolean).length;
    if (n === 3) {
      this.sfx('ring');
      this.say(ENDING, undefined, undefined, () => {
        this.save.finished = true;
        this.mode = 'ending';
        this.setMusic('ending');
        this.emit({ type: 'save' });
        this.emit({ type: 'ending' });
      });
      return;
    }
    this.say(BELFRY_TEXT(n));
  }

  /** Called by the interface after the ending, to keep exploring. */
  resumeAfterEnding(): void {
    if (this.mode === 'ending') {
      this.mode = 'play';
      this.setMusic(this.areaMusic());
    }
  }

  private openChest(x: number, y: number): void {
    const chest = this.room.chestAt(x, y);
    if (!chest) return;
    this.save.flags[this.room.chestFlag(chest)] = true;
    this.room.setBase(x, y, 'C');
    this.sfx('chest');
    this.giveTreasure(chest.treasure);
    this.emit({ type: 'save' });
  }

  giveTreasure(t: Treasure): void {
    const h = this.hero;
    switch (t.kind) {
      case 'tool': {
        this.save.tools[t.tool] = true;
        if (t.tool !== 'boots') this.save.selected = t.tool;
        h.hold = 70;
        this.sfx('item');
        const info = TOOL_TEXT[t.tool];
        this.say([`You found the ${info.title.toLowerCase()}!`, info.text]);
        break;
      }
      case 'key':
        if (this.dungeon) this.save.keys[this.dungeon] = (this.save.keys[this.dungeon] ?? 0) + 1;
        h.hold = 40;
        this.sfx('key');
        this.emit({ type: 'toast', title: 'Small key', text: 'Opens one locked door in this place.' });
        break;
      case 'wick':
        this.gainWick();
        h.hold = 50;
        this.emit({ type: 'toast', title: 'Lantern wick', text: 'You can carry one more lantern.' });
        break;
      case 'glimmers':
        this.addGlimmers(t.amount);
        h.hold = 30;
        this.emit({ type: 'toast', title: `${t.amount} glimmers`, text: 'Pell\u2019s shop in Hearthwick takes glimmers.' });
        break;
    }
  }

  private gainWick(): void {
    this.save.maxHp += HP_PER_LANTERN;
    this.save.hp = this.save.maxHp;
    this.sfx('heart');
  }

  addGlimmers(n: number): void {
    this.save.glimmers = Math.min(MAX_GLIMMERS, this.save.glimmers + n);
  }

  heal(n: number): void {
    this.save.hp = Math.min(this.save.maxHp, this.save.hp + n);
  }

  // ------------------------------------------------------------------ tools

  private swapTool(): void {
    const owned = (['lamp', 'handbell'] as ToolId[]).filter((t) => this.save.tools[t]);
    if (owned.length < 2) return;
    const i = owned.indexOf(this.save.selected ?? owned[0]);
    this.save.selected = owned[(i + 1) % owned.length];
    this.sfx('talk');
  }

  private useTool(): void {
    const h = this.hero;
    const tool = this.save.selected;
    if (!tool || h.toolCool > 0) {
      if (!tool) this.sfx('nope');
      return;
    }
    if (tool === 'lamp') {
      if (this.shots.some((s) => s.friendly)) return;
      const v = DIR_VEC[h.dir];
      this.shots.push({ kind: 'ember', x: h.x + v.x * 8, y: h.y + v.y * 8 - 2, vx: v.x * 3, vy: v.y * 3, life: 26, friendly: true, dmg: 1 });
      h.toolCool = 18;
      this.sfx('ember');
    } else if (tool === 'handbell') {
      h.toolCool = 45;
      this.sfx('ring');
      this.addFx('ring', h.x, h.y - 2, 0, 0, 30, 4);
      this.ringBell();
    }
  }

  /** The hand bell's voice: stuns nearby enemies and opens chime gates. */
  private ringBell(): void {
    const h = this.hero;
    const R = 60;
    for (const e of this.enemies) {
      if (dist(e.x, e.y, h.x, h.y) < R) {
        e.stun = 150;
        e.vx = 0;
        e.vy = 0;
      }
    }
    if (this.boss) hitBoss(this, this.boss, 'bell');
    let opened = false;
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if (this.room.tile(x, y) !== 'g') continue;
        if (dist(x * TILE + 8, y * TILE + 8, h.x, h.y) > R + 8) continue;
        const door = this.room.doorAt(x, y);
        if (door) this.save.flags[door.flag] = true;
        else {
          this.save.flags[this.room.tileFlag('gate', x, y)] = true;
          this.room.setBase(x, y, 'G');
        }
        opened = true;
      }
    }
    if (opened) {
      this.room.refresh();
      this.sfx('solve');
      this.emit({ type: 'save' });
    }
  }

  // ------------------------------------------------------------------ combat

  private swordHits(): void {
    const h = this.hero;
    const t = SWING_FRAMES - h.swing;
    if (t < 2 || t > 10) return;
    const sb = swordBox(h);
    for (const e of this.enemies) {
      if (e.appear > 0 || e.hurt > 0 || e.hp <= 0) continue;
      const r = ENEMY_STATS[e.kind].r;
      if (!overlaps(sb, enemyBox(e, r))) continue;
      if (e.kind === 'beetle' && e.stun <= 0 && DIR_VEC[e.dir].x === -DIR_VEC[h.dir].x && DIR_VEC[e.dir].y === -DIR_VEC[h.dir].y) {
        // Hit on its stone face: bounce off.
        e.hurt = 10;
        this.sfx('clink');
        this.addFx('spark', (sb.x + sb.w / 2 + e.x) / 2, (sb.y + sb.h / 2 + e.y) / 2, 0, 0, 10);
        this.knockHero(DIR_VEC[e.dir].x * 2, DIR_VEC[e.dir].y * 2, 6);
        continue;
      }
      this.damageEnemy(e, 1, DIR_VEC[h.dir].x, DIR_VEC[h.dir].y);
    }
    if (this.boss) hitBoss(this, this.boss, 'sword', sb);
    // Cut bushes.
    for (const [x, y, ch] of this.room.tilesUnder(sb)) {
      if (ch === 'b' && this.room.inBounds(x, y)) {
        this.room.setBase(x, y, '.');
        this.sfx('cut');
        for (let i = 0; i < 6; i++) this.addFx('leaf', x * TILE + 8, y * TILE + 8, this.rng.range(-1, 1), this.rng.range(-1.5, 0.2), 24);
        this.maybeDrop(x * TILE + 8, y * TILE + 8, 0.6);
      }
    }
  }

  damageEnemy(e: Enemy, n: number, kx: number, ky: number): void {
    e.hp -= n;
    e.hurt = 14;
    e.kbx = kx * 3;
    e.kby = ky * 3;
    e.kbT = ENEMY_STATS[e.kind].flier ? 8 : 6;
    if (e.hp <= 0) {
      this.sfx('kill');
      for (let i = 0; i < 8; i++) this.addFx('smoke', e.x, e.y, this.rng.range(-1, 1), this.rng.range(-1, 1), 20);
      this.maybeDrop(e.x, e.y, 1);
    } else this.sfx('hit');
  }

  private maybeDrop(x: number, y: number, odds: number): void {
    const r = this.rng.next();
    let kind: PickupKind | null = null;
    if (r < 0.28 * odds) kind = 'glimmer';
    else if (r < 0.34 * odds) kind = 'gem';
    else if (r < 0.46 * odds) kind = 'heart';
    if (kind) this.dropPickup(kind, x, y);
  }

  dropPickup(kind: PickupKind, x: number, y: number, index = 0): void {
    const lasting = kind === 'bell' || kind === 'wick';
    this.pickups.push({ kind, x, y, life: lasting ? -1 : 480, index, bob: 0 });
  }

  knockHero(kx: number, ky: number, frames: number): void {
    const h = this.hero;
    h.kbx = kx;
    h.kby = ky;
    h.kbT = frames;
    h.swing = 0;
  }

  /** Hurts the hero (in half lanterns), pushing them away from (fromX, fromY). */
  damageHero(n: number, fromX: number, fromY: number): void {
    const h = this.hero;
    if (h.hurt > 0 || this.mode !== 'play') return;
    this.save.hp = Math.max(0, this.save.hp - n);
    h.hurt = 60;
    this.sfx('hurt');
    this.emit({ type: 'buzz', ms: 40 });
    if (fromX !== 0 || fromY !== 0) {
      const dx = h.x - fromX;
      const dy = h.y - fromY;
      const len = Math.hypot(dx, dy) || 1;
      this.knockHero((dx / len) * 3, (dy / len) * 3, 8);
    }
    if (this.save.hp <= 0) {
      this.mode = 'dying';
      this.dyingT = 0;
      this.sfx('die');
    }
  }

  private updateDying(): void {
    this.dyingT++;
    if (this.dyingT === 80) {
      this.mode = 'gameover';
      this.emit({ type: 'gameover' });
    }
  }

  /** Called by the interface from the game-over screen. */
  continueAfterFall(): void {
    if (this.mode !== 'gameover') return;
    this.save.falls++;
    this.save.hp = this.save.maxHp;
    this.hero.hurt = 0;
    this.mode = 'play';
    this.enterPlace(this.room.area.respawn, true);
  }

  // ----------------------------------------------------------------- enemies

  private updateEnemies(): void {
    const h = this.hero;
    const body = heroBody(h);
    for (const e of this.enemies) {
      if (e.appear > 0) {
        e.appear--;
        continue;
      }
      if (e.hurt > 0) e.hurt--;
      if (e.kbT > 0) {
        e.kbT--;
        this.moveEnemy(e, e.kbx, 0);
        this.moveEnemy(e, 0, e.kby);
        continue;
      }
      if (e.stun > 0) {
        e.stun--;
        continue;
      }
      this.think(e);
      if (e.hp > 0 && h.fall === 0 && overlaps(body, enemyBox(e, ENEMY_STATS[e.kind].r - 1))) {
        this.damageHero(ENEMY_STATS[e.kind].dmg, e.x, e.y);
      }
    }
    this.enemies = this.enemies.filter((e) => e.hp > 0);
  }

  enemyFits(e: Enemy, x: number, y: number): boolean {
    const r = ENEMY_STATS[e.kind].r;
    const b = enemyBox({ x, y }, r);
    if (b.x < 0 || b.y < 0 || b.x + b.w > VIEW_W || b.y + b.h > VIEW_H) return false;
    const flier = ENEMY_STATS[e.kind].flier;
    for (const [, , ch] of this.room.tilesUnder(b)) {
      if (flier ? !flierCanPass(ch) || tileInfo(ch).solid && !tileInfo(ch).low : !enemyCanWalk(ch)) return false;
    }
    if (!flier) for (const bl of this.blocks) if (overlaps(b, box(bl.px, bl.py, TILE, TILE))) return false;
    return true;
  }

  moveEnemy(e: Enemy, dx: number, dy: number): boolean {
    if (this.enemyFits(e, e.x + dx, e.y + dy)) {
      e.x += dx;
      e.y += dy;
      return true;
    }
    return false;
  }

  private think(e: Enemy): void {
    const h = this.hero;
    const toHeroX = h.x - e.x;
    const toHeroY = h.y - e.y;
    const d = Math.hypot(toHeroX, toHeroY) || 1;
    e.t--;
    switch (e.kind) {
      case 'blot': {
        if (e.t <= 0) {
          e.dir = this.rng.pick(['up', 'down', 'left', 'right'] as const);
          e.t = this.rng.int(30, 90);
        }
        const v = DIR_VEC[e.dir];
        if (!this.moveEnemy(e, v.x * 0.5, v.y * 0.5)) e.t = 0;
        break;
      }
      case 'thornling': {
        // Wanders, and hops at the hero when close.
        if (e.state === 0) {
          const v = DIR_VEC[e.dir];
          if (!this.moveEnemy(e, v.x * 0.45, v.y * 0.45) || e.t <= 0) {
            e.dir = this.rng.pick(['up', 'down', 'left', 'right'] as const);
            e.t = this.rng.int(40, 80);
          }
          if (d < 70 && e.t % 20 === 0) {
            e.state = 1;
            e.t = 22;
            e.vx = (toHeroX / d) * 1.7;
            e.vy = (toHeroY / d) * 1.7;
          }
        } else if (e.state === 1) {
          this.moveEnemy(e, e.vx, 0);
          this.moveEnemy(e, 0, e.vy);
          if (e.t <= 0) {
            e.state = 2;
            e.t = 34;
          }
        } else if (e.t <= 0) {
          e.state = 0;
          e.t = 30;
        }
        break;
      }
      case 'moth':
      case 'wisp': {
        e.phase += 0.08;
        const pull = e.kind === 'wisp' ? 0.5 : 0.35;
        const wob = e.kind === 'moth' ? 1.1 : 0.5;
        const vx = (toHeroX / d) * pull + Math.cos(e.phase * 1.3) * wob;
        const vy = (toHeroY / d) * pull + Math.sin(e.phase * 1.7) * wob;
        this.moveEnemy(e, vx, 0);
        this.moveEnemy(e, 0, vy);
        break;
      }
      case 'pod': {
        // Rooted to the spot; spits a seed when the hero is roughly in line.
        e.dir = Math.abs(toHeroX) > Math.abs(toHeroY) ? (toHeroX > 0 ? 'right' : 'left') : toHeroY > 0 ? 'down' : 'up';
        if (e.t <= 0) {
          e.t = this.rng.int(90, 140);
          if (d < 150) {
            const v = DIR_VEC[e.dir];
            this.shots.push({ kind: 'seed', x: e.x + v.x * 6, y: e.y + v.y * 6, vx: v.x * 1.6, vy: v.y * 1.6, life: 120, friendly: false, dmg: 1 });
            this.sfx('shoot');
          }
        }
        break;
      }
      case 'beetle': {
        // Plods towards the hero, turning only now and then.
        if (e.t <= 0) {
          e.t = this.rng.int(50, 90);
          if (this.rng.chance(0.75)) e.dir = Math.abs(toHeroX) > Math.abs(toHeroY) ? (toHeroX > 0 ? 'right' : 'left') : toHeroY > 0 ? 'down' : 'up';
          else e.dir = this.rng.pick(['up', 'down', 'left', 'right'] as const);
        }
        const v = DIR_VEC[e.dir];
        if (!this.moveEnemy(e, v.x * 0.42, v.y * 0.42)) e.t = Math.min(e.t, 8);
        break;
      }
      case 'skink': {
        // Darts in a straight line when the hero lines up with it.
        if (e.state === 0) {
          const v = DIR_VEC[e.dir];
          if (!this.moveEnemy(e, v.x * 0.6, v.y * 0.6) || e.t <= 0) {
            e.dir = this.rng.pick(['up', 'down', 'left', 'right'] as const);
            e.t = this.rng.int(30, 70);
          }
          const lined = Math.abs(toHeroX) < 8 || Math.abs(toHeroY) < 8;
          if (lined && d < 110 && e.t % 6 === 0) {
            e.dir = Math.abs(toHeroX) < 8 ? (toHeroY > 0 ? 'down' : 'up') : toHeroX > 0 ? 'right' : 'left';
            e.state = 1;
            e.t = 12;
          }
        } else if (e.state === 1) {
          // A short pause to warn the player.
          if (e.t <= 0) {
            e.state = 2;
            e.t = 40;
          }
        } else if (e.state === 2) {
          const v = DIR_VEC[e.dir];
          if (!this.moveEnemy(e, v.x * 2.6, v.y * 2.6) || e.t <= 0) {
            e.state = 0;
            e.t = 40;
          }
        }
        break;
      }
    }
  }

  // ------------------------------------------------------------------- shots

  private updateShots(): void {
    const h = this.hero;
    const body = heroBody(h);
    for (const s of this.shots) {
      s.x += s.vx;
      s.y += s.vy;
      s.life--;
      if (s.kind === 'ember' && this.frame % 2 === 0) this.addFx('spark', s.x, s.y, this.rng.range(-0.3, 0.3), this.rng.range(-0.6, 0), 12);
      const tx = Math.floor(s.x / TILE);
      const ty = Math.floor(s.y / TILE);
      if (s.x < 0 || s.y < 0 || s.x >= VIEW_W || s.y >= VIEW_H) {
        s.life = 0;
        continue;
      }
      const ch = this.room.tile(tx, ty);
      if (s.friendly) {
        if (ch === 'x') {
          this.burn(tx, ty);
          s.life = 0;
          continue;
        }
        if (ch === 'L') {
          this.room.setBase(tx, ty, 'l');
          this.sfx('burn');
          for (let i = 0; i < 6; i++) this.addFx('spark', tx * TILE + 8, ty * TILE + 4, this.rng.range(-0.5, 0.5), this.rng.range(-1.2, -0.2), 20);
          s.life = 0;
          continue;
        }
        if (ch === 'b') {
          this.room.setBase(tx, ty, '.');
          this.sfx('burn');
          for (let i = 0; i < 6; i++) this.addFx('ash', tx * TILE + 8, ty * TILE + 8, this.rng.range(-0.6, 0.6), this.rng.range(-1, 0), 24);
          s.life = 0;
          continue;
        }
      }
      const info = tileInfo(ch);
      if (info.solid && !info.low) {
        s.life = 0;
        if (s.friendly) this.addFx('spark', s.x, s.y, 0, 0, 8);
        continue;
      }
      if (this.blocks.some((b) => overlaps(box(s.x - 2, s.y - 2, 4, 4), box(b.px, b.py, TILE, TILE)))) {
        s.life = 0;
        continue;
      }
      if (s.friendly) {
        for (const e of this.enemies) {
          if (e.appear > 0 || e.hurt > 0) continue;
          if (overlaps(box(s.x - 4, s.y - 4, 8, 8), enemyBox(e, ENEMY_STATS[e.kind].r))) {
            const n = e.kind === 'moth' || e.kind === 'wisp' || e.kind === 'thornling' ? 2 : 1;
            if (e.kind === 'beetle' && e.stun <= 0) {
              this.sfx('clink');
            } else this.damageEnemy(e, n, Math.sign(s.vx), Math.sign(s.vy));
            s.life = 0;
            break;
          }
        }
        if (s.life > 0 && this.boss && hitBoss(this, this.boss, 'ember', box(s.x - 4, s.y - 4, 8, 8))) s.life = 0;
      } else if (h.fall === 0 && overlaps(box(s.x - 3, s.y - 3, 6, 6), body)) {
        s.life = 0;
        // A raised... sword? The hero blocks shots head-on while not swinging.
        const v = DIR_VEC[h.dir];
        const headOn = Math.sign(s.vx) === -v.x && Math.sign(s.vy) === -v.y && h.swing === 0 && s.kind === 'seed';
        if (headOn) {
          this.sfx('clink');
          this.addFx('spark', s.x, s.y, 0, 0, 8);
        } else this.damageHero(s.dmg, s.x - s.vx * 4, s.y - s.vy * 4);
      }
    }
    this.shots = this.shots.filter((s) => s.life > 0);
  }

  private burn(x: number, y: number): void {
    this.save.flags[this.room.tileFlag('burn', x, y)] = true;
    this.room.setBase(x, y, 'a');
    this.sfx('burn');
    for (let i = 0; i < 10; i++) this.addFx('ash', x * TILE + 8, y * TILE + 8, this.rng.range(-0.8, 0.8), this.rng.range(-1.4, 0), 30);
    // Fire spreads along a bramble wall, one tile at a time.
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = x + dx;
      const ny = y + dy;
      if (this.room.inBounds(nx, ny) && this.room.tile(nx, ny) === 'x') this.pendingBurns.push({ x: nx, y: ny, t: 8 });
    }
    this.emit({ type: 'save' });
  }

  private pendingBurns: { x: number; y: number; t: number }[] = [];

  // ----------------------------------------------------------------- pickups

  private updatePickups(): void {
    const h = this.hero;
    const body = heroBody(h);
    for (const p of this.pickups) {
      p.bob++;
      if (p.life > 0) p.life--;
      const reach = p.kind === 'bell' || p.kind === 'wick' ? 9 : 6;
      if (!overlaps(body, box(p.x - reach, p.y - reach, reach * 2, reach * 2))) continue;
      p.life = 0;
      switch (p.kind) {
        case 'glimmer':
          this.addGlimmers(1);
          this.sfx('glimmer');
          break;
        case 'gem':
          this.addGlimmers(5);
          this.sfx('glimmer');
          break;
        case 'heart':
          this.heal(HP_PER_LANTERN);
          this.sfx('heart');
          break;
        case 'wick':
          this.save.flags[`wick:${this.areaId}`] = true;
          this.giveTreasure({ kind: 'wick' });
          this.emit({ type: 'save' });
          break;
        case 'bell': {
          this.save.bells[p.index] = true;
          h.hold = 90;
          this.sfx('item');
          const name = BELL_NAMES[p.index];
          const left = this.save.bells.filter((b) => !b).length;
          this.say([
            `You recovered the ${name}!`,
            left === 0 ? 'That\u2019s all three. Take them home to the belfry in Hearthwick.' : `It will hang in the Hearthwick belfry again. ${left === 1 ? 'One bell' : 'Two bells'} still missing.`,
          ]);
          this.emit({ type: 'save' });
          break;
        }
      }
    }
    this.pickups = this.pickups.filter((p) => p.life !== 0);
    for (const b of this.pendingBurns) b.t--;
    const due = this.pendingBurns.filter((b) => b.t <= 0);
    this.pendingBurns = this.pendingBurns.filter((b) => b.t > 0);
    for (const b of due) if (this.room.tile(b.x, b.y) === 'x') this.burn(b.x, b.y);
  }

  private updateNpcs(): void {
    for (const n of this.npcs) n.t++;
  }

  // ----------------------------------------------------------------- puzzles

  private checkPuzzles(): void {
    const room = this.room;
    const def = room.def;
    if (!def.solve || room.solved) return;
    let done = false;
    if (def.solve === 'clear') done = this.enemies.length === 0;
    else if (def.solve === 'plates') done = room.plates.every(([x, y]) => this.blocks.some((b) => b.slide === 0 && b.tx === x && b.ty === y));
    else if (def.solve === 'braziers') done = room.braziers.every(([x, y]) => room.tile(x, y) === 'l');
    if (!done) return;
    this.save.flags[room.solveFlag] = true;
    for (const c of def.chests ?? []) {
      if (c.hidden && !this.save.flags[room.chestFlag(c)]) {
        room.setBase(c.x, c.y, 'c');
        // Never trap Wren inside the chest when the last enemy falls.
        if (!this.heroFits(this.hero.x, this.hero.y)) {
          this.hero.x = this.entry.x;
          this.hero.y = this.entry.y;
        }
        for (let i = 0; i < 8; i++) this.addFx('glint', c.x * TILE + 8, c.y * TILE + 8, this.rng.range(-1, 1), this.rng.range(-1, 1), 24);
      }
    }
    room.refresh();
    this.sfx('solve');
    this.emit({ type: 'save' });
  }

  private updateGrace(): void {
    const room = this.room;
    if (room.grace.size === 0) return;
    const feet = heroFeet(this.hero.x, this.hero.y);
    const grow = box(feet.x - 2, feet.y - 2, feet.w + 4, feet.h + 4);
    for (const d of [...room.grace]) {
      const touching = d.cells.some(([x, y]) => overlaps(grow, box(x * TILE, y * TILE, TILE, TILE)));
      if (!touching) {
        room.grace.delete(d);
        room.refresh();
        if (!room.doorIsOpen(d)) {
          this.sfx('slam');
          this.emit({ type: 'shake', frames: 6 });
        }
      }
    }
  }

  /** Called by the boss code once a guardian falls. */
  bossBeaten(): void {
    const room = this.room;
    this.save.flags[room.bossFlag] = true;
    room.sealed = false;
    room.placeHomeward();
    room.refresh();
    this.placeRewards();
    this.boss = null;
    this.setMusic(this.areaMusic());
    this.emit({ type: 'save' });
  }

  /** Saving after a fight must not strand a bell if Wren leaves before taking it. */
  private placeRewards(): void {
    const index = { d1: 0, d2: 1, d3: 2 }[this.dungeon!];
    if (!this.save.bells[index]) this.dropPickup('bell', VIEW_W / 2 - 12, VIEW_H / 2 + 8, index);
    if (!this.save.flags[`wick:${this.areaId}`]) this.dropPickup('wick', VIEW_W / 2 + 12, VIEW_H / 2 + 8);
  }

  /** Puzzle helper for the boss rooms and tests: is (x, y) inside any wall? */
  solidAt(px: number, py: number): boolean {
    return this.room.isTileSolid(Math.floor(px / TILE), Math.floor(py / TILE));
  }

  // ------------------------------------------------------------------ moving between rooms

  private checkExits(): void {
    const h = this.hero;
    if (h.fall > 0) return;
    // Doorways and stairs.
    const tx = Math.floor(h.x / TILE);
    const ty = Math.floor((h.y + 2) / TILE);
    const ch = this.room.tile(tx, ty);
    const onWarp = tileInfo(ch).warp && this.room.inBounds(tx, ty);
    if (!onWarp) h.warpLock = false;
    if (onWarp && !h.warpLock) {
      if (ch === 'X') {
        const to = this.room.def.homeward;
        if (to) this.startFade(to);
        return;
      }
      const w = this.room.def.warps?.find((wp) => wp.x === tx && wp.y === ty);
      if (w) {
        this.startFade(w.to);
        return;
      }
    }
    // Walking off the edge of the screen.
    let dir: Dir | null = null;
    if (h.x < 2) dir = 'left';
    else if (h.x > VIEW_W - 2) dir = 'right';
    else if (h.y < 4) dir = 'up';
    else if (h.y > VIEW_H - 2) dir = 'down';
    if (!dir) return;
    const v = DIR_VEC[dir];
    const nx = this.room.rx + v.x;
    const ny = this.room.ry + v.y;
    const area = this.room.area;
    if (!area.rooms[`${nx},${ny}`]) {
      h.x = clamp(h.x, 2, VIEW_W - 2);
      h.y = clamp(h.y, 4, VIEW_H - 2);
      return;
    }
    this.startScroll(dir, nx, ny);
  }

  private startScroll(dir: Dir, nx: number, ny: number): void {
    const h = this.hero;
    const from = this.room;
    const fromX = h.x;
    const fromY = h.y;
    this.scroll = { dir, t: 0, frames: SCROLL_FRAMES, from, fromX, fromY };
    this.room = new Room(from.area, nx, ny, this.save);
    const v = DIR_VEC[dir];
    // Land just inside the new room.
    if (v.x !== 0) h.x = v.x > 0 ? 6 : VIEW_W - 6;
    if (v.y !== 0) h.y = v.y > 0 ? 6 : VIEW_H - 8;
    h.dir = dir;
    h.swing = 0;
    h.kbT = 0;
    h.autoWalk = 10;
    this.shots = [];
    this.mode = 'scroll';
    this.populate();
    // Enemies wait until the scroll is over.
    for (const e of this.enemies) e.appear = Math.max(e.appear, 20);
  }

  private updateScroll(): void {
    const s = this.scroll!;
    s.t++;
    if (s.t >= s.frames) {
      this.scroll = null;
      this.mode = 'play';
      this.afterEnter();
    }
  }

  private startFade(to: Place): void {
    this.mode = 'fade';
    this.fade = { t: 0, frames: FADE_FRAMES, to, swapped: false };
    this.sfx('door');
  }

  private updateFade(): void {
    const f = this.fade!;
    f.t++;
    if (!f.swapped && f.t >= f.frames / 2) {
      f.swapped = true;
      this.enterPlace(f.to, true);
      this.mode = 'fade';
    }
    if (f.t >= f.frames) {
      this.fade = null;
      this.mode = 'play';
    }
  }

  // ---------------------------------------------------------------------- fx

  addFx(kind: Fx['kind'], x: number, y: number, vx: number, vy: number, life: number, r = 0): void {
    if (this.fx.length > 160) return;
    this.fx.push({ kind, x, y, vx, vy, life, max: life, r });
  }

  private updateFx(): void {
    for (const f of this.fx) {
      f.x += f.vx;
      f.y += f.vy;
      if (f.kind === 'leaf' || f.kind === 'ash') f.vy += 0.05;
      if (f.kind === 'ring') f.r = (f.r ?? 0) + 2.2;
      f.life--;
    }
    this.fx = this.fx.filter((f) => f.life > 0);
  }

  // -------------------------------------------------------------------- info

  get areaId(): AreaId {
    return this.room.area.id;
  }

  /** Is the doorway the hero would walk through closed? Used by tests. */
  doorOpen(d: DoorDef): boolean {
    return this.room.doorIsOpen(d);
  }
}
