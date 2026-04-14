// Flashes the browser tab title when there are unread messages.
// Restores the original title when the tab becomes focused/visible.

let flashInterval: ReturnType<typeof setInterval> | null = null;
let originalTitle = '';
let isFlashing = false;

function stopFlash(): void {
  if (flashInterval !== null) {
    clearInterval(flashInterval);
    flashInterval = null;
  }
  if (originalTitle) {
    document.title = originalTitle;
  }
  isFlashing = false;
}

function handleVisibilityChange(): void {
  if (!document.hidden) {
    stopFlash();
  }
}

function handleFocus(): void {
  stopFlash();
}

// Call once to attach global listeners (idempotent)
let listenersAttached = false;
function ensureListeners(): void {
  if (listenersAttached) return;
  listenersAttached = true;
  document.addEventListener('visibilitychange', handleVisibilityChange);
  window.addEventListener('focus', handleFocus);
}

/**
 * Start flashing tab title with unread count.
 * Safe to call multiple times — updates count in-place.
 */
export function startTabTitleFlash(unreadCount: number): void {
  ensureListeners();

  // Don't start if tab is already focused
  if (!document.hidden && document.hasFocus()) return;

  if (!isFlashing) {
    originalTitle = document.title;
    isFlashing = true;
  }

  if (flashInterval !== null) {
    clearInterval(flashInterval);
  }

  const alertTitle = `(${unreadCount}) Tin nhắn mới`;
  let toggle = false;

  flashInterval = setInterval(() => {
    document.title = toggle ? originalTitle : alertTitle;
    toggle = !toggle;
  }, 1000);
}

/** Stop flashing and restore original title. */
export function stopTabTitleFlash(): void {
  stopFlash();
}
