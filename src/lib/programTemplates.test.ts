import { describe, expect, it } from 'vitest';
import { exerciseMuscles } from './exerciseLibrary';
import { PROGRAM_TEMPLATES, recommendTemplate } from './programTemplates';

describe('programmes modèles', () => {
  it.each(PROGRAM_TEMPLATES.map((t) => [t.id, t]))('%s : planning cohérent et exercices reconnus', (_id, t) => {
    const plan = t.build();
    const ids = new Set(plan.workouts.map((w) => w.id));
    const days = Object.values(plan.schedule).filter(Boolean);
    expect(days).toHaveLength(t.daysPerWeek);
    expect(days.every((d) => ids.has(d!))).toBe(true);
    const exIds = plan.workouts.flatMap((w) => w.exercises.map((e) => e.id));
    expect(new Set(exIds).size).toBe(exIds.length);
    for (const w of plan.workouts) for (const e of w.exercises) expect(exerciseMuscles(e).source, e.name).toBe('library');
  });

  it('recommande selon le matériel et les jours', () => {
    expect(recommendTemplate({ daysPerWeek: 3, equipment: 'gym', level: 'beginner' }).id).toBe('fullbody-3-gym');
    expect(recommendTemplate({ daysPerWeek: 4, equipment: 'gym', level: 'intermediate' }).id).toBe('upper-lower-4-gym');
    expect(recommendTemplate({ daysPerWeek: 3, equipment: 'home_dumbbells', level: 'beginner' }).id).toBe('home-dumbbells-3');
    expect(recommendTemplate({ daysPerWeek: 2, equipment: 'bodyweight', level: 'beginner' }).id).toBe('bodyweight-3');
  });
});
