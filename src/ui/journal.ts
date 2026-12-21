import { AREAS } from '../game/data/world.ts';
import type { Game } from '../game/game.ts';
import { Room } from '../game/room.ts';
import { terrain } from './terrain.ts';

// Each thumbnail comes from the same terrain as the playable room.
export function drawMap(canvas: HTMLCanvasElement, g: Game) {
  const area = g.room.area.kind === 'interior' ? AREAS.overworld : g.room.area;
  const { cols, rows } = area;
  const c = canvas.getContext('2d')!;
  const w = canvas.width / cols;
  const h = canvas.height / rows;
  c.fillStyle = '#0d1d25';
  c.fillRect(0, 0, canvas.width, canvas.height);
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      if (!area.rooms[[x, y].join(',')]) continue;
      const room = new Room(area, x, y, g.save);
      const current =
        g.areaId === area.id
          ? x === g.room.rx && y === g.room.ry
          : g.areaId === 'cave'
            ? x === 0 && y === 3
            : x === 1 && y === 2;
      c.globalAlpha = current ? 1 : 0.58;
      c.drawImage(terrain(room), x * w + 1, y * h + 1, w - 2, h - 2);
      c.globalAlpha = 1;
      const entrance = room.def.warps?.some((warp) => warp.to.area.startsWith('d'));
      if (entrance || room.def.boss) {
        c.fillStyle = '#101c2a';
        c.fillRect(x * w + 3, y * h + 3, 9, 9);
        c.fillStyle = entrance ? '#92efc6' : '#ff7968';
        c.fillRect(x * w + 5, y * h + 5, 5, 5);
      }
      if (current) {
        c.strokeStyle = '#ffe1a1';
        c.lineWidth = 2;
        c.strokeRect(x * w + 1, y * h + 1, w - 2, h - 2);
        c.fillStyle = '#1a2030';
        c.fillRect((x + 0.5) * w - 4, (y + 0.5) * h - 4, 8, 8);
        c.fillStyle = '#ffcf6a';
        c.fillRect((x + 0.5) * w - 3, (y + 0.5) * h - 3, 6, 6);
      }
    }
}
