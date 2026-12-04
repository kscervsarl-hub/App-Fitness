import { describe, expect, it } from 'vitest';
import { activityMet, estimateCalories, formatPace, latestWeight, summarizeActivities } from './activities';
import { createDefaultPlans, createDefaultSettings, createEmptyLogs } from './defaults';
import { buildBackupExport, parseImport, stringify } from './importExport';
import { dayRings } from './today';
import type { ActivityLog } from './types';
import { weekdayOf } from './utils';

const act = (p: Partial<ActivityLog>): ActivityLog => ({ id: 'a', date: '2026-12-02', type: 'run', durationMin: 30, intensity: 2, createdAt: '2026-12-02T08:00:00.000Z', ...p });

describe('activités cardio', () => {
  it('estime les calories : MET × poids × durée', () => {
    // Vélo modéré : 6,8 MET × 80 kg × 1 h
    expect(estimateCalories({ type: 'bike', intensity: 2, durationMin: 60 }, 80)).toBe(544);
    expect(estimateCalories({ type: 'yoga', intensity: 1, durationMin: 0 }, 80)).toBe(0);
  });

  it('utilise l’allure réelle pour la course quand la distance est connue', () => {
    // 10 km/h ≈ 10,5 MET (équation ACSM)
    expect(activityMet({ type: 'run', intensity: 1, durationMin: 60, distanceKm: 10 })).toBeCloseTo(10.52, 1);
    // Allure aberrante : on revient au tableau selon l'intensité
    expect(activityMet({ type: 'run', intensity: 2, durationMin: 60, distanceKm: 60 })).toBe(9.8);
  });

  it('formate l’allure selon le sport', () => {
    expect(formatPace({ type: 'run', durationMin: 27.5, distanceKm: 5 })).toBe(`5'30"/km`);
    expect(formatPace({ type: 'bike', durationMin: 60, distanceKm: 25 })).toBe('25 km/h');
    expect(formatPace({ type: 'swim', durationMin: 20, distanceKm: 1 })).toBe(`2'00"/100 m`);
    expect(formatPace({ type: 'yoga', durationMin: 20 })).toBeNull();
  });

  it('résume la semaine avec les minutes actives OMS (intense ×2, léger exclu)', () => {
    const list = [act({ id: '1', intensity: 2, durationMin: 30, distanceKm: 5, calories: 300 }), act({ id: '2', intensity: 3, durationMin: 20 }), act({ id: '3', intensity: 1, durationMin: 40 }), act({ id: '4', date: '2026-11-20' })];
    expect(summarizeActivities(list, '2026-11-30', '2026-12-06')).toEqual({ count: 3, minutes: 90, activeMinutes: 70, distanceKm: 5, calories: 300 });
  });

  it('prend la dernière pesée pour l’estimation', () => {
    expect(latestWeight([{ id: 'b1', date: '2026-11-01', weight: 82 }, { id: 'b2', date: '2026-11-08', waist: 80 }])).toBe(82);
    expect(latestWeight([])).toBeUndefined();
  });

  it('compte une activité dans l’anneau Entraînement du jour', () => {
    const plans = createDefaultPlans();
    const logs = createEmptyLogs();
    plans.training.schedule[weekdayOf('2026-12-02')] = plans.training.workouts[0].id;
    logs.activities.push(act({ name: 'Footing' }));
    expect(dayRings(plans, logs, null, '2026-12-02')[0]).toMatchObject({ value: 1, detail: '🏃 Footing · 30 min' });
  });

  it('sauvegarde et restaure les activités, en écartant les entrées invalides', () => {
    const logs = createEmptyLogs();
    logs.activities.push(act({ distanceKm: 5, avgHr: 150, calories: 320, caloriesEstimated: true, note: 'Bois' }));
    const json = stringify(buildBackupExport(createDefaultPlans(), logs, createDefaultSettings()));
    const back = parseImport(json, 'backup');
    expect(back.ok && back.mode === 'backup' && back.logs.activities).toEqual(logs.activities);

    const raw = JSON.parse(json);
    raw.logs.activities.push({ date: '2026-12-03', type: 'trampoline', durationMin: '45', intensity: 7 });
    const r = parseImport(JSON.stringify(raw), 'backup');
    expect(r.ok && r.mode === 'backup' && r.logs.activities.map((a) => [a.type, a.durationMin, a.intensity])).toEqual([
      ['run', 30, 2],
      ['other', 45, 2],
    ]);
    raw.logs.activities.push({ date: 'hier', durationMin: 10 });
    const bad = parseImport(JSON.stringify(raw), 'backup');
    expect(bad.ok).toBe(false);
    expect(JSON.stringify(bad)).toContain('logs.activities[2]');
  });
});
