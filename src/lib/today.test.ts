import { describe, expect, it } from 'vitest';
import { createDefaultPlans, createEmptyLogs } from './defaults';
import { dayRings, expectedWater, nextActions } from './today';
import { sessionRecords } from './training';
import type { Logs, Plans, WorkoutLog } from './types';
import { weekdayOf } from './utils';

const TODAY = '2026-12-04'; // vendredi

function setup(): { plans: Plans; logs: Logs } {
  const plans = createDefaultPlans();
  plans.habits = [];
  return { plans, logs: createEmptyLogs() };
}

const workout = (id: string, date: string, weight: number): WorkoutLog => ({
  id,
  date,
  completedAt: `${date}T18:00:00.000Z`,
  workoutId: 'w',
  workoutName: 'Séance',
  exercises: [{ exerciseId: 'e', name: 'Développé couché', sets: [{ weight, reps: 8, done: true }] }],
});

describe('anneaux du jour', () => {
  it('compte un jour de repos comme réussi et une séance prévue comme à faire', () => {
    const { plans, logs } = setup();
    const day = weekdayOf(TODAY);
    plans.training.schedule[day] = null;
    expect(dayRings(plans, logs, null, TODAY)[0]).toMatchObject({ value: 1, detail: 'Jour de repos' });
    plans.training.schedule[day] = plans.training.workouts[0].id;
    expect(dayRings(plans, logs, null, TODAY)[0]).toMatchObject({ value: 0, detail: 'À faire' });
    logs.workouts.push(workout('a', TODAY, 50));
    expect(dayRings(plans, logs, null, TODAY)[0]).toMatchObject({ value: 1, detail: 'Séance faite' });
  });

  it('suit l’eau et les habitudes', () => {
    const { plans, logs } = setup();
    plans.hydration.goalMl = 2000;
    logs.daily[TODAY] = { date: TODAY, meals: {}, supplements: {}, waterMl: 500 } as Logs['daily'][string];
    const [, water, , habits] = dayRings(plans, logs, null, TODAY);
    expect(water.value).toBe(0.25);
    expect(habits.active).toBe(false);
  });
});

describe('à faire maintenant', () => {
  it('propose le prochain repas, les suppléments et l’eau en retard', () => {
    const { plans, logs } = setup();
    const actions = nextActions({ plans, logs, today: TODAY, hour: 15, hasAiKey: false });
    const kinds = actions.map((a) => a.kind);
    expect(kinds).toContain('meal');
    expect(kinds.filter((k) => k === 'supplement')).toHaveLength(plans.supplements.length);
    expect(kinds).toContain('water');
    expect(kinds).toContain('weigh');
    expect(kinds).not.toContain('review');
  });

  it('ne réclame pas d’eau quand le rythme est respecté', () => {
    const { plans, logs } = setup();
    plans.hydration.goalMl = 2800;
    expect(expectedWater(2800, 7)).toBe(0);
    expect(expectedWater(2800, 14)).toBe(1400);
    logs.daily[TODAY] = { date: TODAY, meals: {}, supplements: {}, waterMl: 1300 } as Logs['daily'][string];
    expect(nextActions({ plans, logs, today: TODAY, hour: 14, hasAiKey: false }).some((a) => a.kind === 'water')).toBe(false);
  });

  it('propose le bilan IA le dimanche seulement avec une clé', () => {
    const { plans, logs } = setup();
    const sunday = '2026-12-06';
    expect(nextActions({ plans, logs, today: sunday, hour: 10, hasAiKey: true }).some((a) => a.kind === 'review')).toBe(true);
    expect(nextActions({ plans, logs, today: sunday, hour: 10, hasAiKey: false }).some((a) => a.kind === 'review')).toBe(false);
  });
});

describe('records de séance', () => {
  it('détecte une charge record par rapport aux séances précédentes', () => {
    const history = [workout('a', '2026-11-20', 60), workout('b', '2026-11-27', 62.5)];
    expect(sessionRecords(workout('c', TODAY, 65), history)).toEqual([{ name: 'Développé couché', weight: 65 }]);
    expect(sessionRecords(workout('c', TODAY, 62.5), history)).toEqual([]);
    // Premier passage : pas de record (rien à battre).
    expect(sessionRecords(workout('c', TODAY, 40), [])).toEqual([]);
  });
});
