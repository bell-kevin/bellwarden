import type { Input } from '../game/game.ts';

type Action = 'attack' | 'item' | 'swap';
const actionKeys: Record<string, Action> = { Space: 'attack', KeyZ: 'attack', KeyX: 'item', KeyC: 'swap' };
const directionKeys: Record<string, string> = {
  KeyW: 'up',
  KeyA: 'left',
  KeyS: 'down',
  KeyD: 'right',
  ArrowUp: 'up',
  ArrowLeft: 'left',
  ArrowDown: 'down',
  ArrowRight: 'right',
};

/** Keep quick taps until a simulation frame consumes them, even on fast displays. */
export function controls(panel: HTMLDialogElement, shortcut: (key: string) => void) {
  const pad = document.querySelector<HTMLElement>('#pad')!;
  const thumb = document.querySelector<HTMLElement>('#thumb')!;
  const pressed = new Set<string>();
  const taps = new Set<Action>();
  const held = new Set<Action>();
  let finger: number | null = null,
    dx = 0,
    dy = 0;

  function release() {
    finger = null;
    dx = dy = 0;
    thumb.style.transform = '';
  }

  function clear() {
    release();
    pressed.clear();
    taps.clear();
    held.clear();
    document.querySelectorAll('.pressed').forEach((el) => el.classList.remove('pressed'));
  }

  function drag(e: PointerEvent) {
    if (e.pointerId !== finger) return;
    const box = pad.getBoundingClientRect();
    const x = (e.clientX - box.left) / box.width - 0.5,
      y = (e.clientY - box.top) / box.height - 0.5;
    const mag = Math.hypot(x, y);
    dx = mag > 0.085 && Math.abs(x) > mag * 0.38 ? Math.sign(x) : 0;
    dy = mag > 0.085 && Math.abs(y) > mag * 0.38 ? Math.sign(y) : 0;
    thumb.style.transform = 'translate(' + dx * 36 + '%, ' + dy * 36 + '%)';
  }

  pad.addEventListener('pointerdown', (e) => {
    if (finger !== null || e.button !== 0) return;
    e.preventDefault();
    finger = e.pointerId;
    pad.setPointerCapture(finger);
    drag(e);
  });
  pad.addEventListener('pointermove', drag);
  pad.addEventListener('lostpointercapture', (e) => {
    if (e.pointerId === finger) release();
  });
  pad.addEventListener('contextmenu', (e) => e.preventDefault());

  for (const action of ['attack', 'item', 'swap'] as const) {
    const el = document.getElementById(action)!;
    el.oncontextmenu = (e) => e.preventDefault();
    el.onpointerdown = (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      el.classList.add('pressed');
      taps.add(action);
      held.add(action);
    };
    el.onlostpointercapture = () => {
      el.classList.remove('pressed');
      held.delete(action);
    };
    el.onclick = (e) => {
      if (e.detail === 0) taps.add(action);
    };
  }

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (panel.open) {
      if (e.code === 'KeyZ' || e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        if (!e.repeat && document.activeElement instanceof HTMLButtonElement) document.activeElement.click();
      }
      if (e.code === 'ArrowUp' || e.code === 'ArrowDown') {
        e.preventDefault();
        const buttons = Array.from(panel.querySelectorAll('button'));
        const i = buttons.findIndex((b) => b === document.activeElement);
        buttons[(buttons.length + i + (e.code === 'ArrowDown' ? 1 : -1)) % buttons.length]?.focus();
      }
      return;
    }
    if (
      e.code === 'Space' &&
      document.activeElement instanceof HTMLButtonElement &&
      document.activeElement.matches(':focus-visible')
    )
      return;
    if (e.code in directionKeys || e.code in actionKeys) {
      e.preventDefault();
      if (e.repeat) return;
      pressed.add(e.code);
      if (actionKeys[e.code]) taps.add(actionKeys[e.code]);
    } else if (!e.repeat) {
      if (e.code === 'Escape') e.preventDefault();
      shortcut(e.code);
    }
  });
  window.addEventListener('keyup', (e) => pressed.delete(e.code));
  window.addEventListener('blur', clear);

  function sample(): Input {
    let mx = dx,
      my = dy;
    let attacking = held.has('attack');
    for (const key of pressed) {
      switch (directionKeys[key]) {
        case 'left':
          mx--;
          break;
        case 'right':
          mx++;
          break;
        case 'up':
          my--;
          break;
        case 'down':
          my++;
          break;
      }
      if (actionKeys[key] === 'attack') attacking = true;
    }
    const input = {
      mx: Math.sign(mx),
      my: Math.sign(my),
      attack: attacking || taps.has('attack'),
      item: taps.has('item'),
      swap: taps.has('swap'),
    };
    taps.clear();
    return input;
  }
  return { sample, clear };
}
