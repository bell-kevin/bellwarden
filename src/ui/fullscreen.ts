// Full screen for phones held sideways.
//
// Turning a phone sideways asks for full screen straight away: the Fullscreen
// standard lets a page ask while the device is being rotated, and Chrome on
// Android allows it from the orientation change. Where a browser refuses
// that, the first tap after turning sideways asks again as the finger lifts,
// because browsers only count a touch as the player's own action once it ends;
// the tap still reaches the game. Turning the phone upright leaves full screen
// again. A player who leaves full screen while still sideways is left alone
// until they turn the phone upright and back. The button in the top bar (or
// the F key) switches full screen by hand where the browser supports it.
//
// Whether or not full screen is allowed, the visible height is published as
// --app-h, so the sideways layout fits between the browser's own bars instead
// of trusting 100dvh, which some browsers (DuckDuckGo on Android among them)
// report taller than what is actually on screen.

/** What the rules need from the browser; the tests pass a stand-in. */
export interface FullscreenEnv {
  sideways: () => boolean;
  isFull: () => boolean;
  enter: () => Promise<boolean>;
  leave: () => Promise<void>;
}

export interface FullscreenController {
  /** The phone turned, sideways or upright. */
  onTurn: () => void;
  /** A finger lifted off the screen, anywhere but the full screen button. */
  onTouch: () => void;
  /** The browser entered or left full screen. */
  onChange: () => void;
  /** The top bar button, or the F key. */
  toggle: () => void;
}

export function makeController(env: FullscreenEnv): FullscreenController {
  // Set while full screen is ours, so turning upright only leaves what we entered.
  let automatic = false;
  // Set when the player left full screen while sideways: don't fight them.
  let declined = false;
  // Set while a request is on its way, so two events don't both ask.
  let asking = false;

  const ask = () => {
    if (asking || declined || env.isFull() || !env.sideways()) return;
    asking = true;
    automatic = true;
    void env.enter().then((ok) => {
      asking = false;
      if (!ok && !env.isFull()) automatic = false;
    });
  };

  return {
    onTurn() {
      if (env.sideways()) ask();
      else {
        declined = false;
        if (automatic && env.isFull()) void env.leave();
        automatic = false;
      }
    },
    onTouch() {
      ask();
    },
    onChange() {
      if (!env.isFull() && automatic && !asking) {
        automatic = false;
        if (env.sideways()) declined = true;
      }
    },
    toggle() {
      if (env.isFull()) {
        automatic = false;
        if (env.sideways()) declined = true;
        void env.leave();
      } else {
        declined = false;
        automatic = false;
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

export function setupFullscreen(button: HTMLButtonElement): void {
  const root = document.documentElement as FsEl;
  const doc = document as FsDoc;
  trackHeight(root);
  if (!fullscreenSupported()) {
    button.hidden = true;
    return;
  }

  // Phones only: a fine pointer means a computer, where nobody turns the screen.
  const sideways = matchMedia('(orientation: landscape) and (max-height: 600px) and (any-pointer: coarse)');
  // Ask the orientation itself, so the rotation event doesn't wait for the
  // media query to catch up with the new size.
  const turnedSideways = () => {
    const type = screen.orientation?.type;
    if (type) return type.startsWith('landscape') && Math.min(screen.width, screen.height) <= 600 && matchMedia('(any-pointer: coarse)').matches;
    return sideways.matches;
  };

  const c = makeController({
    sideways: turnedSideways,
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

  // Ask during the rotation itself, from both the newer and the older event.
  screen.orientation?.addEventListener('change', () => c.onTurn());
  window.addEventListener('orientationchange', () => c.onTurn());
  sideways.addEventListener('change', () => c.onTurn());

  // The first tap after turning sideways, if the rotation wasn't enough. It
  // listens as the finger lifts, because a browser lets a page go full screen
  // only once a touch has ended, not when it starts. Capture phase, and it
  // doesn't stop the touch reaching the game.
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
