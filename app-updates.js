// Download updates in the background. New documents use the new build.
export function startAppUpdates() {
  if (!('serviceWorker' in navigator)) return;
  let registration, checking = false, lastCheck = 0;

  async function check(force = false) {
    if (!registration || checking || document.hidden || navigator.onLine === false) return;
    if (!force && Date.now() - lastCheck < 60000) return;
    checking = true;
    lastCheck = Date.now();
    try {
      await registration.update();
    } catch {
      // Retry when the app is next visible or back online.
    } finally {
      checking = false;
    }
  }

  navigator.serviceWorker.register('./sw.js', {updateViaCache:'none'}).then(reg => {
    registration = reg;
    reg.waiting?.postMessage({type:'ACTIVATE_UPDATE'});
    navigator.storage?.persist?.().catch(() => {});
    check(true);
  }).catch(() => {});
  document.addEventListener('visibilitychange', () => check());
  window.addEventListener('pageshow', () => check());
  window.addEventListener('online', () => check(true));
}
