/** Registers the service worker that precaches the app's static files and branding only. */
export function registerServiceWorker(): void {
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js', { scope: './' }).catch(() => {
      // Offline support is unavailable; the app still works online.
    });
  });
}
