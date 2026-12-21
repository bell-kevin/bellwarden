// A room as it is while the hero is in it: the map with everything the save
// has changed (burnt brambles, opened chests, unlocked doors) applied.

import { COLS, ROWS, TILE } from './constants.ts';
import type { Box } from './geometry.ts';
import type { SaveState } from './state.ts';
import { tileInfo } from './tiles.ts';
import type { AreaDef, ChestDef, DoorDef, RoomDef } from './types.ts';
import { roomKey } from './types.ts';

export class Room {
  readonly area: AreaDef;
  readonly def: RoomDef;
  readonly rx: number;
  readonly ry: number;
  readonly key: string;
  /** The room's own tiles after saved changes, without the doors' state. */
  private base: string[][];
  /** What is actually there right now, doors included. */
  private grid: string[][] = [];
  /** Bumps whenever a tile changes, so the renderer knows to redraw. */
  version = 0;
  /** Doors held open for a moment because the hero walked in through them. */
  grace = new Set<DoorDef>();
  /** True while a guardian blocks the doors of its room. */
  sealed = false;
  readonly blockStarts: [number, number][] = [];
  readonly plates: [number, number][] = [];
  readonly braziers: [number, number][] = [];
  private save: SaveState;

  constructor(area: AreaDef, rx: number, ry: number, save: SaveState) {
    const def = area.rooms[roomKey(rx, ry)];
    if (!def) throw new Error(`No room ${area.id} ${rx},${ry}`);
    this.area = area;
    this.def = def;
    this.rx = rx;
    this.ry = ry;
    this.key = roomKey(rx, ry);
    this.save = save;
    const solved = this.solved;
    this.base = def.tiles.map((row, y) =>
      [...row].map((ch, x) => {
        switch (ch) {
          case 'P':
            this.blockStarts.push([x, y]);
            return '.';
          case 'p':
            this.plates.push([x, y]);
            return ch;
          case 'L':
            this.braziers.push([x, y]);
            return solved ? 'l' : 'L';
          case 'x':
            return save.flags[this.tileFlag('burn', x, y)] ? 'a' : 'x';
          case 'c': {
            const chest = this.chestAt(x, y)!;
            if (save.flags[this.chestFlag(chest)]) return 'C';
            if (chest.hidden && !solved) return '.';
            return 'c';
          }
          case 'g':
            if (this.doorAt(x, y)) return 'g';
            return save.flags[this.tileFlag('gate', x, y)] ? 'G' : 'g';
          default:
            return ch;
        }
      }),
    );
    if (def.boss && save.flags[this.bossFlag]) this.placeHomeward();
    this.refresh();
  }

  get solveFlag(): string {
    return `solved:${this.area.id}:${this.key}`;
  }
  get bossFlag(): string {
    return `boss:${this.area.id}`;
  }
  get solved(): boolean {
    return !!this.save.flags[this.solveFlag];
  }
  tileFlag(kind: string, x: number, y: number): string {
    return `${kind}:${this.area.id}:${this.key}:${x},${y}`;
  }
  chestFlag(c: ChestDef): string {
    return this.tileFlag('chest', c.x, c.y);
  }
  chestAt(x: number, y: number): ChestDef | undefined {
    return this.def.chests?.find((c) => c.x === x && c.y === y);
  }
  doorAt(x: number, y: number): DoorDef | undefined {
    return this.def.doors?.find((d) => d.cells.some(([cx, cy]) => cx === x && cy === y));
  }

  doorIsOpen(d: DoorDef): boolean {
    if (this.grace.has(d)) return true;
    if (this.sealed) return false;
    return !!this.save.flags[d.flag];
  }

  /** Recomputes the doors after a flag changes. */
  refresh(): void {
    this.grid = this.base.map((row) => [...row]);
    for (const d of this.def.doors ?? []) {
      const open = this.doorIsOpen(d);
      let ch: string;
      if (d.kind === 'locked') ch = open ? 'K' : this.sealed && this.save.flags[d.flag] ? 'q' : 'k';
      else if (d.kind === 'shut') ch = open ? 'Y' : 'q';
      else ch = open ? 'G' : this.sealed && this.save.flags[d.flag] ? 'q' : 'g';
      for (const [x, y] of d.cells) this.grid[y][x] = ch;
    }
    this.version++;
  }

  /** The tile at a column and row; outside the room, the nearest edge tile. */
  tile(x: number, y: number): string {
    const cx = Math.min(COLS - 1, Math.max(0, x));
    const cy = Math.min(ROWS - 1, Math.max(0, y));
    return this.grid[cy][cx];
  }

  inBounds(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < COLS && y < ROWS;
  }

  setBase(x: number, y: number, ch: string): void {
    this.base[y][x] = ch;
    this.refresh();
  }

  placeHomeward(): void {
    this.base[2][7] = 'X';
    this.base[2][8] = 'X';
  }

  /** Every tile the box touches. */
  *tilesUnder(b: Box): Generator<[number, number, string]> {
    const x0 = Math.floor(b.x / TILE);
    const x1 = Math.floor((b.x + b.w - 0.001) / TILE);
    const y0 = Math.floor(b.y / TILE);
    const y1 = Math.floor((b.y + b.h - 0.001) / TILE);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) yield [x, y, this.tile(x, y)];
  }

  isTileSolid(x: number, y: number): boolean {
    return tileInfo(this.tile(x, y)).solid;
  }
}
