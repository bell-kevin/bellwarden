// Full screen for phones held sideways.
//
// Browsers only allow full screen in answer to a tap or key press, so turning
// the phone can't do it alone: the first touch after turning sideways does.
// Turning back upright leaves full screen again. A button in the top bar
// switches it by hand, where the browser supports it.
//
// Whether or not full screen is allowed, the visible height is published as
// --app-h, so the sideways layout fits between the browser's own bars instead
// of trusting 100dvh, which some browsers (DuckDuckGo on Android among them)
// report taller than what is actually on screen.

type FsDoc = Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => Promise<void> };
type FsEl = HTMLElement & { webkitRequestFullscreen?: (opts?: FullscreenOptions) => Promise<void> | void };

const doc = document as FsDoc;
const root = document.documentElement as FsEl;

export const fullscreenSupported = (): boolean =>
  (typeof root.requestFullscreen === 'function' || typeof root.webkitRequestFullscreen === 'function') && doc.fullscreenEnabled !== false;

const current = () => doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;

async function enter(): Promise<boolean> {
  try {
    if (root.requestFullscreen) await root.requestFullscreen({ navigationUI: 'hide' });
    else await root.webkitRequestFullscreen?.();
    return true;
  } catch {
    return false;
  }
}

async function leave(): Promise<void> {
  try {
    if (doc.exitFullscreen) await doc.exitFullscreen();
    else await doc.webkitExitFullscreen?.();
  } catch {
    // Already out.
  }
}

/** Keeps --app-h equal to the height of the page that is actually visible. */
function trackHeight(): void {
  const set = () => {
    const h = window.visualViewport?.height ?? window.innerHeight;
    root.style.setProperty('--app-h', `${Math.round(h)}px`);
  };
  set();
  window.addEventListener('resize', set);
  window.visualViewport?.addEventListener('resize', set);
  window.addEventListener('orientationchange', () => setTimeout(set, 250));
  document.addEventListener('fullscreenchange', set);
}

export function setupFullscreen(button: HTMLButtonElement): void {
  trackHeight();
  const sideways = matchMedia('(orientation: landscape) and (max-height: 540px) and (any-pointer: coarse)');
  // Set when the game went full screen by itself, so it only leaves what it entered.
  let automatic = false;
  // Set when the player leaves full screen while still sideways: don't fight them.
  let declined = false;

  const sync = () => {
    const on = !!current();
    button.setAttribute('aria-pressed', String(on));
    button.setAttribute('aria-label', on ? 'Leave full screen' : 'Full screen');
    button.title = on ? 'Leave full screen (F)' : 'Full screen (F)';
  };

  if (!fullscreenSupported()) {
    button.hidden = true;
    return;
  }
  sync();

  document.addEventListener('fullscreenchange', () => {
    if (!current() && automatic) {
      automatic = false;
      if (sideways.matches) declined = true;
    }
    sync();
  });

  sideways.addEventListener('change', () => {
    if (!sideways.matches) {
      declined = false;
      if (automatic && current()) {
        automatic = false;
        void leave();
      }
    }
  });

  // The first touch after turning sideways goes full screen. Capture phase,
  // so it runs before the controls see the touch.
  window.addEventListener(
    'pointerdown',
    (e) => {
      if (e.pointerType === 'mouse' || !sideways.matches || declined || current()) return;
      if (e.target === button) return;
      automatic = true;
      void enter().then((ok) => {
        if (!ok) automatic = false;
      });
    },
    true,
  );

  const toggle = () => {
    if (current()) {
      automatic = false;
      if (sideways.matches) declined = true;
      void leave();
    } else {
      declined = false;
      void enter();
    }
    button.blur();
  };
  button.addEventListener('click', toggle);
  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyF' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !(e.target instanceof HTMLInputElement)) toggle();
  });
}
