// Full screen on phones.
//
// On a phone the game goes full screen from the first tap: the one that
// continues or starts an adventure, or, when it opens straight into play, the
// first tap in the game. Browsers only count a touch as the player's own
// action once the finger lifts, so it asks then; the tap still reaches the
// game. It stays full screen upright and sideways, and turning the phone also
// asks, which some browsers allow. A player who leaves full screen (with the
// top bar button, the F key or a swipe) is left alone until they continue or
// start an adventure again. The button switches it by hand where the browser
// supports it, on any device.
//
// Whether or not full screen is allowed, the visible height is published as
// --app-h, so the sideways layout fits between the browser's own bars instead
// of trusting 100dvh, which some browsers (DuckDuckGo on Android among them)
// report taller than what is actually on screen.

/** What the rules need from the browser; the tests pass a stand-in. */
export interface FullscreenEnv {
  /** A phone (not a computer or a tablet). */
  phone: () => boolean;
  isFull: () => boolean;
  enter: () => Promise<boolean>;
  leave: () => Promise<void>;
}

export interface FullscreenController {
  /** The phone turned. */
  onTurn: () => void;
  /** A finger lifted off the screen, anywhere but the full screen button. */
  onTouch: () => void;
  /** The player continued or started an adventure. */
  onStart: () => void;
  /** The browser entered or left full screen. */
  onChange: () => void;
  /** The top bar button, or the F key. */
  toggle: () => void;
}

export function makeController(env: FullscreenEnv): FullscreenController {
  // Set when the player left full screen: don't fight them.
  let declined = false;
  // Set while a request is on its way, so two events don't both ask.
  let asking = false;

  const ask = () => {
    if (asking || declined || env.isFull() || !env.phone()) return;
    asking = true;
    void env.enter().then(() => {
      asking = false;
    });
  };

  return {
    onTurn: ask,
    onTouch: ask,
    onStart() {
      declined = false;
      ask();
    },
    onChange() {
      // The game never leaves by itself, so leaving is always the player's choice.
      if (!env.isFull() && !asking) declined = true;
    },
    toggle() {
      if (env.isFull()) {
        declined = true;
        void env.leave();
      } else {
        declined = false;
        void env.enter();
      }
    },
  };
}

type FsDoc = Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => Promise<void> | void };
type FsEl = HTMLElement & { webkitRequestFullscreen?: (opts?: FullscreenOptions) => Promise<void> | void };

export function fullscreenSupported(): boolean {
  const root = document.documentElement as FsEl;
  return (typeof root.requestFullscreen === 'function' || typeof root.webkitRequestFullscreen === 'function') && (document as FsDoc).fullscreenEnabled !== false;
}

const isFullscreen = () => {
  const doc = document as FsDoc;
  return !!(doc.fullscreenElement ?? doc.webkitFullscreenElement);
};

/** Keeps --app-h equal to the height of the page that is actually visible. */
function trackHeight(root: HTMLElement): void {
  const set = () => {
    const h = window.visualViewport?.height ?? window.innerHeight;
    root.style.setProperty('--app-h', `${Math.round(h)}px`);
  };
  set();
  window.addEventListener('resize', set);
  window.visualViewport?.addEventListener('resize', set);
  window.addEventListener('orientationchange', () => setTimeout(set, 300));
  document.addEventListener('fullscreenchange', set);
}

let controller: FullscreenController | null = null;

/** The player continued or started an adventure: go full screen again on a phone. */
export function fullscreenStart(): void {
  controller?.onStart();
}

export function setupFullscreen(button: HTMLButtonElement): void {
  const root = document.documentElement as FsEl;
  const doc = document as FsDoc;
  trackHeight(root);
  if (!fullscreenSupported()) {
    button.hidden = true;
    return;
  }

  // Phones only: a fine pointer means a computer, and a long short side a tablet.
  const phone = () => matchMedia('(any-pointer: coarse)').matches && Math.min(screen.width, screen.height) <= 600;
  const sideways = matchMedia('(orientation: landscape)');

  const c = makeController({
    phone,
    isFull: isFullscreen,
    enter: async () => {
      try {
        if (root.requestFullscreen) await root.requestFullscreen({ navigationUI: 'hide' });
        else await root.webkitRequestFullscreen?.();
        return true;
      } catch {
        return false;
      }
    },
    leave: async () => {
      try {
        if (doc.exitFullscreen) await doc.exitFullscreen();
        else await doc.webkitExitFullscreen?.();
      } catch {
        // Already out.
      }
    },
  });

  const sync = () => {
    const on = isFullscreen();
    button.setAttribute('aria-pressed', String(on));
    button.setAttribute('aria-label', on ? 'Leave full screen' : 'Full screen');
    button.title = on ? 'Leave full screen (F)' : 'Full screen (F)';
  };
  sync();
  const changed = () => {
    c.onChange();
    sync();
  };
  document.addEventListener('fullscreenchange', changed);
  document.addEventListener('webkitfullscreenchange', changed);

  controller = c;
  // Ask during the rotation itself, from both the newer and the older event.
  screen.orientation?.addEventListener('change', () => c.onTurn());
  window.addEventListener('orientationchange', () => c.onTurn());
  sideways.addEventListener('change', () => c.onTurn());

  // The first tap. It listens as the finger lifts, because a browser lets a
  // page go full screen only once a touch has ended, not when it starts.
  // Capture phase, and it doesn't stop the touch reaching the game.
  const onLift = (e: Event) => {
    if (e instanceof PointerEvent && e.pointerType === 'mouse') return;
    // The full screen button decides for itself.
    if (e.target instanceof Node && button.contains(e.target)) return;
    c.onTouch();
  };
  window.addEventListener('pointerup', onLift, true);
  window.addEventListener('touchend', onLift, true);

  button.addEventListener('click', () => {
    c.toggle();
    button.blur();
  });
  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyF' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !(e.target instanceof HTMLInputElement)) c.toggle();
  });
}
