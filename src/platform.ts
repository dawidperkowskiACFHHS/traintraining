/** Offline updates and the desktop heartbeat must also work before a game is opened. */
export function installPlatform(onSave: () => void) {
  // A development server must never mix fresh modules with a cached release stylesheet.
  if (import.meta.env.DEV && 'serviceWorker' in navigator && navigator.serviceWorker.controller) {
    const script = new URL(navigator.serviceWorker.controller.scriptURL);
    if (script.origin === location.origin && script.pathname.endsWith('/sw.js')) {
      void navigator.serviceWorker.getRegistration().then(async (registration) => {
        if (registration && (await registration.unregister())) {
          onSave();
          location.reload();
        }
      });
    }
  }
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    void navigator.serviceWorker
      .register('./sw.js')
      .then((registration) => {
        registration.addEventListener('updatefound', () => {
          const worker = registration.installing;
          worker?.addEventListener('statechange', () => {
            if (worker.state === 'installed' && navigator.serviceWorker.controller) {
              document.querySelectorAll('.update-banner').forEach(notice=>notice.remove());
              const b = document.createElement('button');
              b.className = 'update-banner';
              b.textContent = 'Update ready · save and restart';
              b.onclick = () => {
                b.disabled=true;
                onSave();
                navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), {
                  once: true,
                });
                worker.postMessage('activate');
              };
              document.body.append(b);
              window.dispatchEvent(new Event('game-update-ready'));
            }
          });
        });
      })
      .catch(() => {
        /* The game can also run without offline caching. */
      });
    void fetch('./__desktop')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.app === 'last-stop') {
          const alive = () => void fetch('./__alive', { cache: 'no-store' }).catch(() => {});
          alive();
          setInterval(alive, 20000);
        }
      })
      .catch(() => {});
  }
}
