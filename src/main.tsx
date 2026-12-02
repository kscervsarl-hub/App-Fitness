import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Service worker : fonctionnement hors ligne et installation sur l'écran d'accueil.
// Une app installée peut rester ouverte en arrière-plan pendant des jours : on vérifie
// donc les mises à jour au retour au premier plan et toutes les 30 minutes. Quand une
// nouvelle version est trouvée, elle s'installe et la page se recharge toute seule
// (les données sont enregistrées en continu, rien n'est perdu).
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  registerSW({
    immediate: true,
    onRegisteredSW(_url, registration) {
      if (!registration) return;
      const check = () => {
        if (navigator.onLine) registration.update().catch(() => undefined);
      };
      setInterval(check, 30 * 60 * 1000);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') check();
      });
    },
  });
}
