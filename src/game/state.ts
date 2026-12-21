// Everything that is saved between visits.

import { HP_PER_LANTERN, START_LANTERNS } from './constants.ts';
import type { Place, ToolId } from './types.ts';
import { START_PLACE } from './data/overworld.ts';

export const SAVE_VERSION = 1;

export interface SaveState {
  version: number;
  maxHp: number;
  hp: number;
  glimmers: number;
  tools: Record<ToolId, boolean>;
  /** The selected tool for the item button. */
  selected: ToolId | null;
  /** The three bells: Rootbell, Mirebell, Stonebell. */
  bells: [boolean, boolean, boolean];
  /** Small keys held, per dungeon. */
  keys: Record<string, number>;
  /** Opened chests, unlocked doors, solved rooms, beaten guardians and so on. */
  flags: Record<string, true>;
  /** Where to carry on from. */
  place: Place;
  playFrames: number;
  falls: number;
  /** The bells have been hung and the ending seen. */
  finished: boolean;
}

export const MAX_GLIMMERS = 999;

export function newSave(): SaveState {
  return {
    version: SAVE_VERSION,
    maxHp: START_LANTERNS * HP_PER_LANTERN,
    hp: START_LANTERNS * HP_PER_LANTERN,
    glimmers: 0,
    tools: { lamp: false, boots: false, handbell: false },
    selected: null,
    bells: [false, false, false],
    keys: {},
    flags: {},
    place: { ...START_PLACE },
    playFrames: 0,
    falls: 0,
    finished: false,
  };
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown, lo: number, hi: number, dflt: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : dflt;

/**
 * Reads a save written by any earlier version, filling in anything missing
 * and ignoring anything malformed. Returns null if there is nothing usable.
 */
export function parseSave(text: string | null): SaveState | null {
  if (!text) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isObj(raw) || typeof raw.version !== 'number') return null;
  const s = newSave();
  s.maxHp = Math.round(num(raw.maxHp, 2, 40, s.maxHp));
  s.hp = Math.round(num(raw.hp, 1, s.maxHp, s.maxHp));
  s.glimmers = Math.round(num(raw.glimmers, 0, MAX_GLIMMERS, 0));
  if (isObj(raw.tools)) {
    for (const t of ['lamp', 'boots', 'handbell'] as const) s.tools[t] = raw.tools[t] === true;
  }
  if (raw.selected === 'lamp' || raw.selected === 'handbell') s.selected = s.tools[raw.selected] ? raw.selected : null;
  if (s.selected === null) s.selected = s.tools.lamp ? 'lamp' : s.tools.handbell ? 'handbell' : null;
  if (Array.isArray(raw.bells)) s.bells = [0, 1, 2].map((i) => raw.bells && (raw.bells as unknown[])[i] === true) as SaveState['bells'];
  if (isObj(raw.keys)) {
    for (const [k, v] of Object.entries(raw.keys)) s.keys[k] = Math.round(num(v, 0, 9, 0));
  }
  if (isObj(raw.flags)) {
    for (const [k, v] of Object.entries(raw.flags)) if (v === true) s.flags[k] = true;
  }
  if (isObj(raw.place)) {
    const p = raw.place;
    const areas = ['overworld', 'elder', 'shop', 'cave', 'd1', 'd2', 'd3'];
    const dirs = ['up', 'down', 'left', 'right'];
    if (typeof p.area === 'string' && areas.includes(p.area) && typeof p.dir === 'string' && dirs.includes(p.dir)) {
      s.place = {
        area: p.area as Place['area'],
        rx: Math.round(num(p.rx, 0, 9, 0)),
        ry: Math.round(num(p.ry, 0, 9, 0)),
        x: num(p.x, 0, 15, 7),
        y: num(p.y, 0, 10, 5),
        dir: p.dir as Place['dir'],
      };
    }
  }
  s.playFrames = Math.round(num(raw.playFrames, 0, 1e10, 0));
  s.falls = Math.round(num(raw.falls, 0, 1e6, 0));
  s.finished = raw.finished === true;
  return s;
}

export function serializeSave(s: SaveState): string {
  return JSON.stringify(s);
}
