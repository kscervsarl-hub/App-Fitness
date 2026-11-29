import { useEffect, useState } from 'react';
import { toISODate } from '../lib/utils';

/**
 * Date du jour qui se met à jour toute seule à minuit (et au retour sur l'app).
 * Comme les cases à cocher sont indexées par date, le passage à un nouveau
 * jour « réinitialise » automatiquement l'affichage sans rien effacer.
 */
export function useToday(): string {
  const [today, setToday] = useState(toISODate);
  useEffect(() => {
    const check = () => setToday((cur) => (cur === toISODate() ? cur : toISODate()));
    const msToMidnight = () => {
      const now = new Date();
      const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
      return next.getTime() - now.getTime();
    };
    let t: ReturnType<typeof setTimeout>;
    const schedule = () => {
      t = setTimeout(() => {
        check();
        schedule();
      }, msToMidnight());
    };
    schedule();
    const interval = setInterval(check, 60_000);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('focus', check);
    return () => {
      clearTimeout(t);
      clearInterval(interval);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('focus', check);
    };
  }, []);
  return today;
}
