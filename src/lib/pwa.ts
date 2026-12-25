// Registers the service worker (public/sw.js) in the published app, so it can be
// installed on the phone's home screen. Not in development, where it would cache Vite's files.
export function registerServiceWorker(enabled = import.meta.env.PROD) {
  if (!enabled || !('serviceWorker' in navigator)) return
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Without the service worker the site keeps working as a normal page.
    })
  })
}
