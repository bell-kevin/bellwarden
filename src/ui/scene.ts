import { DIR_VEC, VIEW_H, VIEW_W } from '../game/constants.ts';
import { serpentSegments, serpentVisible } from '../game/bosses.ts';
import type { Boss, Enemy, Npc } from '../game/entities.ts';
import type { Game } from '../game/game.ts';
import { bell, gold, ink, light, rect, slab, sprite, terrain, type Pen } from './terrain.ts';

const hood = [
  '......0000.....',
  '....00122200...',
  '...0122333220..',
  '..012332222210.',
  '..012222211210.',
  '.01221111001210',
  '.01100000440110',
  '.01044444444010',
  '.01044044044010',
  '.01044044044010',
  '..010444444010.',
  '...0111111110..',
  '..052223322250.',
  '.0556612266550.',
  '.0445677765440.',
  '..00555655500..',
  '...000000000...',
];
const foes = [
  '....0000....',
  '..00122100..',
  '.0123322210.',
  '012222222210',
  '012222222210',
  '011000000110',
  '010440044010',
  '010440044010',
  '001000000100',
  '011111111110',
  '.0000000000.',
];
const rose = '#ff7172',
  ice = '#82ede0',
  snow = '#f2ffff';
const colors = {
  blot: ['#793d7e', '#b465a5', '#ff9eab'],
  thornling: ['#8a344e', '#e05149', '#ffad65'],
  pod: ['#9d395f', '#e8665f', '#ffc049'],
  skink: ['#1c5564', '#47a394', '#a5e863'],
  moth: ['#693a72', '#dc86df', '#ffdabf'],
  wisp: ['#4846af', '#549af2', ice],
  beetle: ['#512853', '#714e85', '#b18bae'],
};

function halo(c: Pen, x: number, y: number, color: string, radius: number) {
  const g = c.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + '00');
  c.fillStyle = g;
  c.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function ring(c: Pen, x: number, y: number, radius: number, color: string) {
  c.beginPath();
  c.arc(x, y, radius, 0, 2 * Math.PI);
  c.strokeStyle = color;
  c.stroke();
}

function glitter(c: Pen, x: number, y: number, color: string) {
  rect(c, color, x - 2, y, 5);
  rect(c, color, x, y - 2, 1, 5);
  rect(c, snow, x, y);
}

function heart(c: Pen, x: number, y: number) {
  sprite(
    c,
    ['.000.000.', '012101110', '012111110', '011111110', '.0111110.', '..01110..', '...010...', '....0....'],
    [ink, rose, light],
    x - 4,
    y - 4,
  );
}

function person(c: Pen, g: Game, npc?: Npc) {
  const h = g.hero,
    body = npc ?? h;
  const { x, y, dir } = body;
  const face = DIR_VEC[dir];
  const walk = !npc && h.moving && !h.swing && h.step % 20 < 10 ? 1 : 0;
  c.save();
  c.translate(Math.round(x), Math.round(y));
  rect(c, '#2a253b59', -7, 4, 14, 4);
  if (!npc) {
    if (h.fall) {
      c.scale(1 - h.fall / 32, 1 - h.fall / 32);
      c.rotate(h.fall * 0.2);
    }
    if (h.hurt > 0 && h.hurt % 8 < 4) c.globalAlpha = 0.48;
    if (h.swing) {
      c.save();
      c.rotate(Math.atan2(face.y, face.x));
      if (h.swing >= 4 && h.swing <= 12) {
        c.beginPath();
        c.arc(0, 0, 17, -0.7, 0.7);
        c.strokeStyle = snow;
        c.lineWidth = 2;
        c.stroke();
      }
      c.rotate((7 - h.swing) * 0.11);
      rect(c, ink, 4, -2, 15, 5);
      rect(c, ink, 8, -5, 3, 11);
      rect(c, gold, 9, -4, 1, 9);
      rect(c, snow, 11, -1, 7, 2);
      rect(c, ice, 11, 1, 6);
      rect(c, snow, 18, 0);
      c.restore();
    }
  }
  if (face.x < 0) c.scale(-1, 1);
  for (const dx of [-4, 1]) {
    const up = dx < 0 ? walk : Number(!npc && h.moving && !walk);
    rect(c, ink, dx, 3, 4, 5 - up * 2);
    rect(c, '#6f3642', dx + 1, 4, 2, 2 - up);
  }
  c.translate(0, -walk);
  const palette = npc
    ? [
        ink,
        '#874d43',
        npc.id === 'elder' || npc.id === 'sage' ? snow : '#b2694b',
        light,
        '#f8bd7e',
        '#642f50',
        '#c34a52',
        gold,
      ]
    : [ink, '#a53c38', '#f47c35', gold, '#ffdb99', '#27366c', '#4d90b0', gold];
  sprite(c, hood, palette, -7, -12);
  if (face.y < 0) {
    rect(c, palette[1], -5, -6, 11, 5);
    rect(c, palette[2], -4, -7, 9, 5);
    rect(c, palette[3], -3, -6, 3);
    rect(c, '#6e3b37', -2, 1, 6, 4);
    rect(c, gold, 0, 2, 2);
  } else if (face.x) {
    rect(c, palette[1], -5, -6, 5, 5);
    rect(c, palette[2], -4, -6, 3, 4);
    rect(c, ink, 3, -4, 1, 2);
  }
  if (!npc) {
    // Blue feather and scarf let the player distinguish Wren from villagers.
    rect(c, ink, -7, -12, 4, 4);
    rect(c, '#327abc', -7, -12, 3, 3);
    rect(c, ice, -6, -12, 2, 1);
    if (h.wading) {
      rect(c, '#409db9', -6, 5, 12, 3);
      rect(c, ice, -8, 5, 16);
    }
    if (h.hold > 0) {
      glitter(c, 0, -17, gold);
      halo(c, 0, -16, '#ffcc66ae', 9);
    }
  } else {
    rect(c, ink, -1, -19, 3, 4);
    rect(c, light, 0, -19, 1, 3);
    rect(c, light, 0, -14);
  }
  c.restore();
}

function foe(c: Pen, e: Enemy, t: number) {
  c.save();
  c.translate(Math.round(e.x), Math.round(e.y));
  rect(c, '#24203855', -6, 3, 12, 4);
  if (e.appear) c.globalAlpha = 1 - e.appear / 20;
  if (e.hurt % 6 > 2) c.globalAlpha = 0.4;
  const color = colors[e.kind];
  if (e.stun) glitter(c, 0, -10, ice);
  if (e.kind === 'moth' || e.kind === 'wisp') {
    c.translate(0, Math.round(Math.sin(t * 0.13) * 2));
    halo(c, 0, 0, color[2] + 'aa', 11);
    for (const dx of [-8, 5]) {
      rect(c, ink, dx - 1, -7, 5, 9);
      rect(c, color[2], dx, -6 + (t % 12 < 6 ? 0 : 3), 3, 6);
    }
  }
  if (e.kind === 'thornling' || e.kind === 'pod') {
    rect(c, ink, -4, -8, 2, 6);
    rect(c, ink, 3, -8, 2, 6);
    rect(c, gold, -4, -8, 2);
    rect(c, gold, 3, -8, 2);
    if (e.state === 1) c.translate(0, -3);
  }
  if (e.kind === 'skink') {
    rect(c, ink, -9, 3, 7, 3);
    rect(c, color[2], -9, 4, 6);
    if (e.state === 1) glitter(c, 0, -10, rose);
  }
  sprite(c, foes, [ink, ...color, e.stun ? ice : light], -6, -6);
  const d = DIR_VEC[e.dir];
  if (e.kind === 'beetle' || e.kind === 'pod') {
    c.rotate(Math.atan2(d.y, d.x));
    const shell = e.kind === 'beetle';
    const h = shell ? 12 : 6;
    rect(c, ink, 4, -h / 2, 4, h);
    rect(c, shell ? '#a09ab0' : '#885034', 5, -h / 2 + 1, 2, h - 2);
    rect(c, shell ? snow : ink, 6, -1, 2, 2);
  }
  c.restore();
}

function guardian(c: Pen, b: Boss, t: number) {
  c.save();
  if (b.hurt % 6 > 2 || b.dying % 6 > 2) c.globalAlpha = 0.55;
  if (b.kind === 'serpent') {
    if (serpentVisible(b)) {
      if (b.state !== 'swim') c.globalAlpha = 0.4;
      for (const s of serpentSegments(b).reverse()) {
        rect(c, ink, s.x - 5, s.y - 5, 10, 10);
        rect(c, '#236572', s.x - 4, s.y - 4, 8, 8);
        rect(c, ice, s.x - 2, s.y - 3, 4, 2);
      }
      c.translate(Math.round(b.x), Math.round(b.y));
      c.scale(1.5, 1.5);
      sprite(c, foes, [ink, '#19537a', '#2fbbbf', ice, rose], -6, -6);
      rect(c, snow, -4, 4, 2, 3);
      rect(c, snow, 2, 4, 2, 3);
    }
  } else if (b.kind === 'thornmother') {
    c.translate(Math.round(b.x), Math.round(b.y));
    for (let i = 0; i < 8; i++) {
      const x = 11 * Math.sin((Math.PI * i) / 4 + t * 0.005),
        y = 11 * Math.cos((Math.PI * i) / 4 + t * 0.005);
      rect(c, ink, x - 5, y - 5, 10, 10);
      rect(c, '#912e56', x - 4, y - 4, 8, 8);
      rect(c, rose, x - 3, y - 3, 5, 5);
      rect(c, gold, x - 2, y - 2, 3);
    }
    rect(c, ink, -9, -9, 18, 18);
    if (b.state === 'open') {
      halo(c, 0, 0, '#ffce6999', 12);
      heart(c, 0, 0);
    } else {
      rect(c, '#247753', -7, -7, 14, 14);
      rect(c, '#73ba4c', -6, -6, 12, 3);
      rect(c, ink, -5, -1, 10, 4);
      rect(c, gold, -4, 0, 3, 2);
      rect(c, gold, 1, 0, 3, 2);
    }
  } else {
    if (b.wave) ring(c, b.x, b.y + 10, b.wave, rose);
    for (const rock of b.rocks) {
      ring(c, rock.x, rock.y, 11, rose);
      ring(c, rock.x, rock.y, 9, ink);
      rect(c, ink, rock.x - 4, rock.y - 5 - Math.max(0, rock.t), 9, 9);
      rect(c, '#a396ae', rock.x - 3, rock.y - 4 - Math.max(0, rock.t), 7, 6);
    }
    c.translate(Math.round(b.x), Math.round(b.y));
    rect(c, ink, -12, -13, 24, 27);
    rect(c, '#696789', -11, -12, 22, 23);
    rect(c, '#b2a3b4', -10, -12, 20, 4);
    rect(c, ink, -8, -7, 16, 6);
    for (const x of [-16, 8]) {
      const y = b.state === 'raise' ? -18 : 0;
      rect(c, ink, x, y, 9, 13);
      rect(c, '#a494aa', x + 1, y + 1, 7, 9);
      rect(c, b.stun ? ice : rose, x / 2 + 2, -5, 3, 2);
    }
    if (b.stun) {
      glitter(c, 0, -18, ice);
      heart(c, 0, 4);
    } else rect(c, gold, -3, 3, 6, 4);
  }
  c.restore();
}

function actors(c: Pen, g: Game) {
  const t = g.frame,
    h = g.hero;
  if (g.areaId === 'overworld' && g.room.key === '1,2') {
    // The windows and belfry glow a little brighter with each bell.
    for (const x of [24, 56, 200, 232]) halo(c, x, 38, '#ffd66959', 13);
    const count = g.save.bells.filter(Boolean).length;
    if (count) {
      bell(c, 122, 80);
      halo(c, 128, 86, '#ffd76980', count * 5);
    } else {
      rect(c, '#bc7848', 127, 79, 2, 11);
      rect(c, gold, 126, 89, 4, 2);
    }
  }
  // Small glints on water and drifting flecks of pollen move independently
  // of the cached terrain. Animation never consumes simulation randomness.
  if (g.room.area.theme === 'vale' || g.room.area.theme === 'mire') {
    for (let i = 0; i < 14; i++) {
      const x = (i * 97 + Math.floor(t / 5)) % VIEW_W;
      const y = i * 11 + 10 + Math.round(3 * Math.sin(t / 30 + i));
      const tile = g.room.tile(Math.floor(x / 16), Math.floor(y / 16));
      if (tile === 'w' || tile === '~') {
        rect(c, '#c5fff4aa', x, y, 4);
      } else if ((tile === '.' || tile === ',') && (t + i * 20) % 180 < 100) {
        rect(c, '#fffbb0cc', x, y, 2, 1);
        if ((t + i * 20) % 180 > 92) glitter(c, x, y, light);
      }
    }
  }
  for (const b of g.blocks) {
    c.save();
    c.translate(b.px, b.py);
    slab(c, '#c58453');
    rect(c, ink, 3, 3, 10, 7);
    rect(c, gold, 4, 4, 8, 5);
    rect(c, '#914b3b', 6, 4, 4, 5);
    c.restore();
  }
  for (const n of g.npcs) person(c, g, n);
  for (const p of g.pickups) {
    if (p.life > 0 && p.life < 96 && p.life % 12 > 6) continue;
    const x = p.x,
      y = p.y + Math.round(2 * Math.sin(p.bob / 10));
    if (p.kind === 'heart') heart(c, x, y);
    else if (p.kind === 'bell') bell(c, x - 5, y - 5);
    else if (p.kind === 'wick') {
      rect(c, ink, x - 4, y - 4, 8, 10);
      rect(c, '#ff8c40', x - 3, y - 3, 6, 7);
      rect(c, light, x - 1, y - 2, 2, 5);
    } else
      sprite(
        c,
        ['..00..', '.0120.', '012220', '.0220.', '..00..'],
        [ink, snow, p.kind === 'gem' ? ice : gold],
        x - 3,
        y - 3,
      );
    if (p.life < 0) halo(c, x, y, '#ffc9505c', 16);
  }
  for (const e of g.enemies) foe(c, e, t);
  if (g.boss) guardian(c, g.boss, t);
  person(c, g);
  for (const s of g.shots) {
    rect(c, ink, s.x - 3, s.y - 3, 6, 6);
    rect(c, s.friendly ? gold : rose, s.x - 2, s.y - 2, 4, 4);
    rect(c, snow, s.x - 1, s.y - 1, 2, 2);
    if (s.friendly) halo(c, s.x, s.y, '#ff7a38bf', 10);
  }
  for (const f of g.fx) {
    const color = {
      spark: gold,
      glint: snow,
      leaf: '#add24e',
      ash: ink,
      smoke: '#ccbdd4',
      splash: ice,
      boom: rose,
      ring: light,
    }[f.kind];
    c.globalAlpha = Math.min(1, (2 * f.life) / f.max);
    if (f.kind === 'ring' || f.kind === 'boom') ring(c, f.x, f.y, f.r || f.max - f.life, color);
    else if (f.kind === 'glint') glitter(c, f.x, f.y, color);
    else rect(c, color, f.x, f.y, 2, 2);
  }
  c.globalAlpha = 1;
  for (const [x, y] of g.room.braziers)
    if (g.room.tile(x, y) === 'l') halo(c, x * 16 + 8, y * 16 + 4, '#ffb33988', 19 + Math.cos(t * 0.1));
  if (g.room.def.dark) {
    const radius = g.save.tools.lamp ? 95 : 36;
    const shade = c.createRadialGradient(h.x, h.y, 10, h.x, h.y, radius);
    shade.addColorStop(0, '#060c2000');
    shade.addColorStop(1, '#060b22c4');
    c.fillStyle = shade;
    c.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

// The camera. On a phone held sideways the canvas is as wide as an area but
// shorter, so it shows a band of the area that follows the hero up and down,
// stopping at the area's top and bottom. Everywhere else the band is the whole
// area and the camera never moves.
let cam = 0;
let camRoom: unknown = null;
let camScroll: unknown = null;
let camFrom = 0;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Where the top of the view should be, in area pixels. */
function aim(g: Game, viewH: number): number {
  const max = VIEW_H - viewH;
  if (max <= 0) return 0;
  const heroY = g.hero.y - 4;
  let focus = heroY;
  // In a guardian's room, look toward the guardian too, so its attacks come
  // into view early, but never so far that the hero nears the edge.
  const b = g.boss;
  if (b && b.dying === 0) {
    const by = b.kind === 'serpent' && !serpentVisible(b) ? b.ty : b.y;
    focus = (heroY + by) / 2;
  }
  const margin = Math.min(30, viewH / 3);
  const top = clamp(focus - viewH / 2, heroY - (viewH - margin), heroY - margin);
  return clamp(top, 0, max);
}

/** How far down the area the view starts, for laying things over the map. */
export function cameraTop() {
  return cam;
}

export function draw(c: Pen, g: Game, shake: number, viewH: number = VIEW_H) {
  c.save();
  c.fillStyle = ink;
  c.fillRect(0, 0, VIEW_W, viewH);
  if (shake > 0) c.translate(shake % 2 ? 1 : -1, (shake % 3) - 1);
  const s = g.scroll;
  if (s) {
    if (camScroll !== s) {
      camScroll = s;
      camFrom = viewH < VIEW_H ? cam : 0;
    }
    const v = DIR_VEC[s.dir],
      progress = s.t / s.frames;
    const camTo = aim(g, viewH);
    const dx = v.x * VIEW_W,
      dy = v.y * VIEW_H,
      ox = Math.round(dx * progress);
    // The view slides from the old camera spot to the new one, so a trip up
    // or down only covers the stretch between them.
    const top = Math.round(camFrom + (dy + camTo - camFrom) * progress);
    c.drawImage(terrain(s.from), -ox, -top);
    c.drawImage(terrain(g.room), dx - ox, dy - top);
    c.translate(0, -Math.round(camFrom + (camTo - camFrom) * progress));
    c.translate(Math.round((s.fromX - g.hero.x) * (1 - progress)), Math.round((s.fromY - g.hero.y) * (1 - progress)));
    person(c, g);
    cam = camTo;
    camRoom = g.room;
  } else {
    const target = aim(g, viewH);
    if (camRoom !== g.room) {
      camRoom = g.room;
      cam = target;
    } else cam += (target - cam) * 0.2;
    if (Math.abs(target - cam) < 0.3) cam = target;
    c.translate(0, -Math.round(cam));
    c.drawImage(terrain(g.room), 0, 0);
    actors(c, g);
    if (g.fade) {
      c.globalAlpha = Math.sin((Math.PI * g.fade.t) / g.fade.frames);
      rect(c, ink, 0, 0, VIEW_W, VIEW_H);
    }
  }
  c.restore();
}
