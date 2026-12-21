// Sizes and timings shared by the game logic, the renderer and the tests.

/** One tile is 16 by 16 game pixels. */
export const TILE = 16;
/** A room (one screen) is 16 tiles across and 11 tiles down. */
export const COLS = 16;
export const ROWS = 11;
export const VIEW_W = COLS * TILE; // 256
export const VIEW_H = ROWS * TILE; // 176
/** Height of the status bar drawn above the room. */
export const HUD_H = 24;

/** The game logic always steps at this rate, whatever the screen's refresh rate. */
export const STEP_HZ = 60;

/** Health is counted in half lanterns: 2 points make one full lantern. */
export const HP_PER_LANTERN = 2;
export const START_LANTERNS = 3;

export type Dir = 'up' | 'down' | 'left' | 'right';

export const DIR_VEC: Record<Dir, { x: number; y: number }> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export const OPPOSITE: Record<Dir, Dir> = {
  up: 'down',
  down: 'up',
  left: 'right',
  right: 'left',
};
