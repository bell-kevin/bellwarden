import { STEP_HZ } from './game/constants.ts';
import { Game, type GameEvent } from './game/game.ts';
import { parseSave, serializeSave } from './game/state.ts';
import { BELL_NAMES, INTRO, TOOL_TEXT } from './game/text.ts';
import { Sound } from './ui/audio.ts';
import { controls } from './ui/controls.ts';
import { draw } from './ui/scene.ts';
import { hud, locationName, quest } from './ui/hud.ts';

const slot = 'bellwarden.save.v1';
const el = (id: string) => document.getElementById(id)!;
const panel = document.querySelector<HTMLDialogElement>('#panel')!;
const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
const c = canvas.getContext('2d')!;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const sound = new Sound();
let shake = 0,
  toastFrames = 0;
let game = load();
const input = controls(panel, (key) => {
  if (key === 'Escape' || key === 'KeyP') pause();
  if (key === 'KeyM') guide();
  if (key === 'KeyV') toggleAudio();
});

function load() {
  try {
    const save = parseSave(localStorage.getItem(slot));
    if (save) return new Game(save);
  } catch {
    el('saved').textContent = 'Save unavailable';
  }
  return new Game();
}

function save() {
  if (game.save.hp === 0) return;
  try {
    localStorage.setItem(slot, serializeSave(game.save));
    el('saved').textContent = 'Saved on this device';
  } catch {
    el('saved').textContent = 'Storage unavailable · Play without saving';
  }
}

function notify(text: string) {
  el('toast').textContent = text;
  el('toast').hidden = false;
  toastFrames = 160;
}

type Option = [string, () => void];
let dismiss: () => void = () => {};
function show(title: string, body: string, options: Option[], cancel: () => void = close) {
  input.clear();
  dismiss = cancel;
  el('heading').textContent = title;
  el('story').textContent = body;
  const choices = el('choices');
  choices.replaceChildren();
  for (const [name, action] of options) {
    const button = document.createElement('button');
    button.textContent = name;
    button.onclick = action;
    choices.append(button);
  }
  if (!panel.open) panel.showModal();
  choices.querySelector('button')?.focus({ preventScroll: true });
  panel.scrollTop = 0;
}

function close() {
  if (game.mode === 'ending') game.resumeAfterEnding();
  panel.close();
  if (document.activeElement instanceof HTMLButtonElement) document.activeElement.blur();
  input.clear();
  last = performance.now();
  debt = 0;
}

panel.oncancel = (e) => {
  e.preventDefault();
  dismiss();
};

function dialog(event: Extract<GameEvent, { type: 'dialog' }>, page = 0) {
  const done = (choice = -1) => {
    close();
    game.answer(choice);
    events();
    refresh();
  };
  const next = () => dialog(event, page + 1);
  const choices: Option[] =
    page + 1 < event.pages.length
      ? [['Next', next]]
      : event.choices
        ? event.choices.map((name, i) => [name, () => done(i)])
        : [['Continue', () => done()]];
  show(event.speaker || locationName(game), event.pages[page], choices, () => done());
}

function stats() {
  const s = game.save;
  return [
    s.bells.filter(Boolean).length + ' of 3 bells',
    Math.floor(s.playFrames / STEP_HZ / 60) + ' min',
    s.falls + ' falls',
  ].join('   ·   ');
}

function guide() {
  const s = game.save;
  const tools = Object.entries(TOOL_TEXT)
    .filter(([id]) => s.tools[id as keyof typeof s.tools])
    .map(([, v]) => v.title);
  const bells = BELL_NAMES.filter((_, i) => s.bells[i]);
  const notes = [
    quest(game),
    'In the map below the room, gold marks your position. Mint marks a dungeon entrance and red marks a guardian.',
    'Tools  ·  ' + (tools.join(', ') || 'Sword only'),
    'Bells  ·  ' + (bells.join(', ') || 'None yet'),
  ];
  show('Field guide', notes.join('\n\n'), [
    ['Back to the vale', close],
    ['How to play', help],
    [
      'The story',
      () =>
        show(
          'The Hush',
          INTRO.join('\n\n'),
          [
            ['Field guide', guide],
            ['Resume', close],
          ],
          guide,
        ),
    ],
    ['Pause menu', pause],
  ]);
}

function help() {
  show(
    'How to play',
    [
      'Arrows, WASD or the direction pad move Wren. Hold a direction to push blocks or unlock a door with a key.',
      'Space, Z or Action swings your sword. Face a person, sign, chest or the belfry and use the same button to interact.',
      'X or Item uses a tool. C or Swap switches between the lamp and hand bell. Boots work automatically.',
      'M opens the guide. Esc pauses. V toggles sound. Progress saves at room entrances and important events.',
    ].join('\n\n'),
    [
      ['Resume', close],
      ['Field guide', guide],
    ],
  );
}

function pause() {
  if (panel.open && game.mode !== 'play') return;
  save();
  show('Paused', locationName(game) + '\n' + stats(), [
    ['Resume', close],
    ['Field guide', guide],
    ['How to play', help],
    ['New adventure', restart],
  ]);
}

function restart() {
  show('Start over?', 'A new adventure replaces your saved journey on this device.', [
    ['Keep playing', close],
    [
      'Start new adventure',
      () => {
        close();
        game = new Game();
        shake = toastFrames = 0;
        el('toast').hidden = true;
        events();
        refresh();
      },
    ],
  ]);
}

function toggleAudio() {
  try {
    sound.toggle();
    el('sound').setAttribute('aria-pressed', String(sound.enabled));
  } catch {
    notify('Sound unavailable in this browser.');
  }
}

el('pause').onclick = pause;
el('guide').onclick = guide;
el('sound').onclick = () => {
  toggleAudio();
  el('sound').blur();
};
el('chart').onclick = guide;

function events() {
  for (const e of game.drain()) {
    switch (e.type) {
      case 'sfx':
        sound.play(e.name);
        break;
      case 'save':
        save();
        break;
      case 'dialog':
        dialog(e);
        break;
      case 'toast':
        notify(e.title + ' · ' + e.text);
        break;
      case 'banner':
        if (e.text) notify(e.text);
        break;
      case 'shake':
        if (!reduced.matches) shake = e.frames;
        break;
      case 'gameover': {
        const revive = () => {
          close();
          game.continueAfterFall();
          events();
          refresh();
        };
        show(
          'Your light faded',
          'Return with full lanterns and keep the treasures you found.',
          [['Rekindle', revive]],
          revive,
        );
        break;
      }
      case 'ending': {
        const resume = close;
        show(
          'The bells ring again',
          'Hearthwick welcomes its new Bellwarden.\n\n' + stats(),
          [
            ['Keep exploring', resume],
            ['New adventure', restart],
          ],
          resume,
        );
        break;
      }
    }
  }
}

function refresh() {
  draw(c, game, shake);
  hud(game);
}

let last = performance.now(),
  debt = 0;
function animate(now: number) {
  const delta = Math.max(0, Math.min(now - last, 100));
  last = now;
  if (!panel.open) {
    debt += delta;
    let changed = false;
    while (debt >= 1000 / STEP_HZ && !panel.open) {
      debt -= 1000 / STEP_HZ;
      if (toastFrames > 0 && --toastFrames === 0) el('toast').hidden = true;
      if (shake > 0) shake--;
      game.update(input.sample());
      events();
      changed = true;
    }
    if (changed) refresh();
    sound.tick(game.music);
  }
  requestAnimationFrame(animate);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden && !panel.open) pause();
});
window.addEventListener('pagehide', save);

events();
refresh();
requestAnimationFrame(animate);
