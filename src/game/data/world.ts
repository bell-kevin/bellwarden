import type { AreaDef, AreaId, RoomDef } from '../types.ts';
import { roomKey } from '../types.ts';
import { OVERWORLD } from './overworld.ts';
import { CAVE, ELDER_HOUSE, SHOP } from './interiors.ts';
import { MIREWELL_CISTERN, ROOTBELL_HOLLOW, STONEBELL_SPIRE } from './dungeons.ts';

export const AREAS: Record<AreaId, AreaDef> = {
  overworld: OVERWORLD,
  elder: ELDER_HOUSE,
  shop: SHOP,
  cave: CAVE,
  d1: ROOTBELL_HOLLOW,
  d2: MIREWELL_CISTERN,
  d3: STONEBELL_SPIRE,
};

export function getRoom(area: AreaId, rx: number, ry: number): RoomDef | undefined {
  return AREAS[area].rooms[roomKey(rx, ry)];
}
