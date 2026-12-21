import { Game, NO_INPUT } from '../src/game/game.ts';
import type { Input } from '../src/game/game.ts';
import { newSave } from '../src/game/state.ts';
import type { SaveState } from '../src/game/state.ts';
import type { Place } from '../src/game/types.ts';
import { TILE } from '../src/game/constants.ts';

export function gameAt(place: Partial<Place> & Pick<Place, 'area' | 'rx' | 'ry' | 'x' | 'y'>, tweak?: (s: SaveState) => void, seed = 7): Game {
  const s = newSave();
  s.place = { dir: 'down', ...place };
  tweak?.(s);
  return new Game(s, seed);
}

/** Runs frames, closing any dialogue that pops up (picking `choice`). */
export function run(g: Game, input: Partial<Input>, frames: number, choice = -1): void {
  for (let i = 0; i < frames; i++) {
    if (g.mode === 'dialog') g.answer(choice);
    g.update({ ...NO_INPUT, ...input });
  }
}

/** Presses a button once (one frame down), then lets go for `after` frames. */
export function press(g: Game, button: 'attack' | 'item' | 'swap', after = 20): void {
  run(g, { [button]: true }, 1);
  run(g, {}, after);
}

export function putHero(g: Game, tx: number, ty: number, dir: Place['dir'] = 'down'): void {
  g.hero.x = tx * TILE + 8;
  g.hero.y = ty * TILE + 8;
  g.hero.dir = dir;
  g.hero.autoWalk = 0;
  g.hero.warpLock = false;
}

export function heroTile(g: Game): [number, number] {
  return [Math.floor(g.hero.x / TILE), Math.floor(g.hero.y / TILE)];
}

export function clearEnemies(g: Game): void {
  g.enemies = [];
  g.shots = [];
}
