import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

if ('serviceWorker' in navigator) {
  let hadController = Boolean(navigator.serviceWorker.controller);
  let refreshing = false;

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) {
      hadController = true;
      return;
    }
    if (refreshing) return;
    refreshing = true;
    window.location.reload();
  });

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .getRegistrations()
      .then((registrations) =>
        Promise.all(
          registrations
            .filter((reg) => {
              const scriptUrl = reg.active?.scriptURL || reg.installing?.scriptURL || reg.waiting?.scriptURL || '';
              return scriptUrl && !scriptUrl.endsWith('/sw.js');
            })
            .map((reg) => reg.unregister())
        )
      )
      .catch(() => {})
      .finally(() => {
        navigator.serviceWorker
          .register('/sw.js', { scope: '/', updateViaCache: 'none' })
          .then((reg) => reg.update().catch(() => {}))
          .catch(() => {
            // Non-blocking fallback when service workers are restricted
          });
      });
  });
}

createRoot(document.getElementById('root')!).render(<App />);
