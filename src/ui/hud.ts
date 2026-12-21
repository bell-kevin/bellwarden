import { BOSS_NAMES } from '../game/bosses.ts';
import type { Game } from '../game/game.ts';
import { rect, gold } from './terrain.ts';

const names = [
  ['High Peak', 'Hermit’s Pass', 'The Mire', 'Stillwater'],
  ['The Ford', 'North Bank', 'Mire’s Edge', 'Old Ruins'],
  ['West Meadow', 'Hearthwick', 'East Road', 'Rootwood Edge'],
  ['South Fields', 'Village Fields', 'Lakeshore', 'Rootwood'],
];

export function locationName(g: Game) {
  const r = g.room;
  return g.areaId === 'overworld' ? names[r.ry][r.rx] : r.area.name;
}

export function quest(g: Game) {
  if (g.save.finished) return 'The bells ring again. Explore the vale at your leisure.';
  if (!g.save.bells[0]) return 'Find the Rootbell. Go east, then south to the great tree.';
  if (!g.save.bells[1]) return 'Burn the thicket north of East Road to reach the cistern.';
  if (!g.save.bells[2]) return 'Wade north of town and head west to the spire.';
  return 'Face the tower in Hearthwick and use Action to ring the bells.';
}

function objective(g: Game) {
  const r = g.room;
  if (g.boss) {
    if (g.boss.dying) return 'The guardian falls.';
    return {
      thornmother: 'Strike its exposed heart. An ember opens the bud.',
      serpent: 'Aim for the head while it swims.',
      colossus: 'Ring the hand bell nearby, then strike.',
    }[g.boss.kind];
  }
  if (r.def.boss)
    return g.pickups.length ? 'Take your rewards, then walk into the light.' : 'Step into the light to return.';
  if (r.def.solve && !r.solved) {
    return {
      clear: 'Defeat every creature in this room.',
      plates: 'Push the blocks onto the gold plates. Re-enter to reset.',
      braziers: g.save.tools.lamp
        ? 'Use your lamp to light the braziers.'
        : 'Look for the ember lamp behind the eastern lock.',
    }[r.def.solve];
  }
  if (r.area.kind === 'interior') return 'Face someone or a chest, then use Action. Exit to the south.';
  if (g.dungeon) {
    if (g.areaId === 'd3' && !g.save.tools.handbell) return 'Find the hand bell. Strike beetles from behind.';
    if (r.def.chests?.some((ch) => r.tile(ch.x, ch.y) === 'c')) return 'Face the chest and use Action to open it.';
    return 'Search for keys and push against locks. The guardian waits north.';
  }
  return quest(g);
}

function chart(g: Game) {
  const r = g.room,
    a = r.area;
  const canvas = document.querySelector<HTMLCanvasElement>('#chart')!;
  const c = canvas.getContext('2d')!;
  c.clearRect(0, 0, 41, 29);
  for (let y = 0; y < a.rows; y++)
    for (let x = 0; x < a.cols; x++) {
      const room = a.rooms[x + ',' + y];
      if (!room) continue;
      const left = x * 10 + Math.floor((4 - a.cols) * 5) + 1,
        top = y * 7 + Math.floor((4 - a.rows) * 3.5) + 1;
      const here = x === r.rx && y === r.ry;
      const dungeon = room.warps?.some((w) => w.to.area.startsWith('d'));
      rect(c, here ? gold : '#395665', left, top, 9, 6);
      if (here || dungeon || room.boss)
        rect(c, here ? '#7a4231' : room.boss ? '#fc7467' : '#92cfb6', left + 3, top + 2, 3, 2);
    }
}

function lanterns(hp: number, maxHp: number) {
  let icons = '';
  for (let v = 0; v < maxHp; v += 2) {
    const full = hp >= v + 2,
      empty = hp <= v;
    const color = empty ? '#6e7c89' : '#ffce73';
    icons +=
      '<svg viewBox="0 0 20 22" aria-hidden="true" style="color:' +
      color +
      '"><path d="M7 5V2h6v3M3 5h14l-2 14H5zM4 20h12"/><path d="M6 8h8l-1 9H7z" stroke="none" fill="' +
      (full ? '#ffa443' : '#3a4653') +
      '"/>';
    if (!empty) icons += '<path d="M7 13h6v4H7z" stroke="none" fill="#fff2a9"/>';
    icons += '</svg>';
  }
  return icons;
}

const el = (id: string) => document.getElementById(id)!;
let status = '',
  lastRoom: Game['room'] | undefined;
export function hud(g: Game) {
  const s = g.save;
  const label = objective(g);
  const stamp = [s.hp, s.maxHp, s.glimmers, s.bells, g.keys, s.selected, s.tools.handbell, g.boss?.hp, label].join('/');
  if (stamp === status && g.room === lastRoom) return;
  if (g.room !== lastRoom) chart(g);
  lastRoom = g.room;
  status = stamp;
  el('hp').innerHTML = lanterns(s.hp, s.maxHp);
  el('hp').setAttribute('aria-label', 'Health ' + s.hp + ' of ' + s.maxHp + ' half lanterns');
  el('keys').hidden = !g.dungeon;
  el('keyCount').textContent = String(g.keys);
  el('money').textContent = String(s.glimmers);
  el('bellCount').textContent = s.bells.filter(Boolean).length + ' / 3';
  el('name').textContent = g.boss ? BOSS_NAMES[g.boss.kind] : locationName(g);
  el('objective').textContent = label;
  const boss = document.querySelector<HTMLProgressElement>('#boss')!;
  boss.hidden = !g.boss;
  if (g.boss) {
    boss.max = g.boss.maxHp;
    boss.value = g.boss.hp;
  }
  const tool = s.selected === 'lamp' ? 'Lamp' : s.selected === 'handbell' ? 'Bell' : 'Item';
  el('item').textContent = tool;
  el('keyboardTool').textContent = tool;
  document.querySelector<HTMLButtonElement>('#item')!.disabled = !s.selected;
  document.querySelector<HTMLButtonElement>('#swap')!.disabled = !(s.tools.lamp && s.tools.handbell);
}
