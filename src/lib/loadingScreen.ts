/** Long enough for the sign to switch on once. Only the first visit in a tab waits for it. */
const FIRST_VISIT_MS = 700;
const SEEN_KEY = 'shakti_loader_seen';

function isFirstVisit(): boolean {
  try {
    if (sessionStorage.getItem(SEEN_KEY)) return false;
    sessionStorage.setItem(SEEN_KEY, '1');
    return true;
  } catch {
    return false;
  }
}

/** Fades out the loading screen that index.html shows before any script has arrived. */
export function hideLoadingScreen(): void {
  const screen = document.getElementById('loading');
  if (!screen) return;
  const wait = isFirstVisit() ? Math.max(0, FIRST_VISIT_MS - performance.now()) : 0;
  window.setTimeout(() => {
    screen.classList.add('done');
    window.setTimeout(() => screen.remove(), 400);
  }, wait);
}
