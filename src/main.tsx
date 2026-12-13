import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

if ('serviceWorker' in navigator) {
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
          .register('/sw.js', { scope: '/' })
          .catch(() => {
            // Non-blocking fallback when service workers are restricted
          });
      });
  });
}

createRoot(document.getElementById('root')!).render(<App />);
