import type { Dir } from './constants.ts';

export type AreaId = 'overworld' | 'elder' | 'shop' | 'cave' | 'd1' | 'd2' | 'd3';
export type DungeonId = 'd1' | 'd2' | 'd3';

export type EnemyKind = 'blot' | 'thornling' | 'moth' | 'pod' | 'beetle' | 'skink' | 'wisp';
export type BossKind = 'thornmother' | 'serpent' | 'colossus';
export type ToolId = 'lamp' | 'boots' | 'handbell';

/** What a chest holds. */
export type Treasure =
  | { kind: 'tool'; tool: ToolId }
  | { kind: 'key' }
  | { kind: 'wick' }
  | { kind: 'glimmers'; amount: number };

export interface Place {
  area: AreaId;
  rx: number;
  ry: number;
  /** Tile column and row inside the room. */
  x: number;
  y: number;
  dir: Dir;
}

export interface EnemySpawn {
  kind: EnemyKind;
  x: number;
  y: number;
}

export interface ChestDef {
  x: number;
  y: number;
  treasure: Treasure;
  /** The chest only appears once the room's puzzle is solved. */
  hidden?: boolean;
}

export type NpcId = 'elder' | 'pell' | 'juniper' | 'oren' | 'sage';

export interface NpcDef {
  id: NpcId;
  x: number;
  y: number;
}

export interface SignDef {
  x: number;
  y: number;
  text: string;
}

export interface WarpDef {
  x: number;
  y: number;
  to: Place;
}

/** What opens a room's shut doors (and shows its hidden chest). */
export type Solve = 'clear' | 'plates' | 'braziers';

/** A door between two dungeon rooms that starts closed. */
export interface DoorDef {
  cells: [number, number][];
  kind: 'locked' | 'shut' | 'gate';
  /** Save flag that is set once the door is open for good. */
  flag: string;
}

export interface RoomDef {
  tiles: string[];
  doors?: DoorDef[];
  /** For boss rooms: where the light that appears after the fight leads. */
  homeward?: Place;
  enemies?: EnemySpawn[];
  chests?: ChestDef[];
  npcs?: NpcDef[];
  signs?: SignDef[];
  warps?: WarpDef[];
  dark?: boolean;
  solve?: Solve;
  boss?: BossKind;
}

export type Theme = 'vale' | 'house' | 'cave' | 'root' | 'mire' | 'stone';
export type Music = 'vale' | 'village' | 'house' | 'dungeon' | 'cistern' | 'spire';

export interface AreaDef {
  id: AreaId;
  name: string;
  kind: 'overworld' | 'interior' | 'dungeon';
  cols: number;
  rows: number;
  theme: Theme;
  music: Music;
  rooms: Record<string, RoomDef>;
  /** Where the hero comes back to after falling in a fight here. */
  respawn: Place;
}

export const roomKey = (rx: number, ry: number) => `${rx},${ry}`;
