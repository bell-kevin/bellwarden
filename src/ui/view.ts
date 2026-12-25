// The sideways phone layout: the map runs edge to edge and everything else
// floats over it.
//
// On a phone held sideways the screen is much wider than an area, so the
// canvas stays as wide as an area but gets shorter, matching the screen's
// shape. The camera in scene.ts shows the band around the hero. Upright
// phones, tablets and computers keep the whole area in a box.

import { VIEW_H, VIEW_W } from '../game/constants.ts';

const sideways = matchMedia('(orientation: landscape) and (max-height: 540px) and (min-width: 520px) and (any-pointer: coarse)');

// Adding ?edge to the address previews the sideways phone view in any wide
// window, for checking the layout on a computer.
const preview = new URLSearchParams(location.search).has('edge');

let viewH = VIEW_H;

/** How many area pixels tall the view is right now. */
export function viewHeight() {
  return viewH;
}

/** Sets the layout and canvas size for the screen; returns true if anything changed. */
export function fitView(canvas: HTMLCanvasElement): boolean {
  const edge = sideways.matches || (preview && window.innerWidth > window.innerHeight);
  document.body.classList.toggle('edge', edge);
  let h = VIEW_H;
  if (edge) {
    const w = window.visualViewport?.width ?? window.innerWidth;
    const tall = window.visualViewport?.height ?? window.innerHeight;
    h = Math.max(72, Math.min(VIEW_H, Math.round((VIEW_W * tall) / w)));
  }
  if (h === viewH && canvas.height === h) return false;
  viewH = h;
  canvas.height = h;
  return true;
}

export function watchView(canvas: HTMLCanvasElement, redraw: () => void) {
  const update = () => {
    if (fitView(canvas)) redraw();
  };
  update();
  sideways.addEventListener('change', update);
  window.addEventListener('resize', update);
  window.visualViewport?.addEventListener('resize', update);
  document.addEventListener('fullscreenchange', update);
}

// The area's name and hint show for a few seconds when they change, then fade,
// so they don't sit over the map. During a guardian fight the name and its
// health bar stay.
let shownKey = '';
let hideAt = 0;

export function noteLocation(key: string, fight: boolean, now: number) {
  const loc = document.getElementById('location')!;
  document.body.classList.toggle('fight', fight);
  if (key !== shownKey) {
    shownKey = key;
    hideAt = now + 4500;
    loc.classList.add('shown');
  } else if (hideAt && now > hideAt) {
    hideAt = 0;
    loc.classList.remove('shown');
  }
}
