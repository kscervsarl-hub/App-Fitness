import { describe, expect, it } from 'vitest';
import { createDefaultPlans } from './defaults';
import { EXERCISE_LIBRARY, exerciseMuscles, findLibraryEntry, youtubeEmbedUrl, youtubeSearchUrl, youtubeVideoId } from './exerciseLibrary';
import { parseImport } from './importExport';
import { MUSCLE_IDS, mergeTargets, parseMuscleId } from './muscles';

describe('bibliothèque d’exercices', () => {
  it.each([
    ['Squat barre', 'squat'],
    ['Développé couché', 'bench'],
    ['Développé couché incliné haltères', 'incline-bench'],
    ['Développé militaire haltères', 'overhead-press'],
    ['Rowing haltère', 'row'],
    ['Rowing menton', 'upright-row'],
    ['Curl jambes allongé', 'leg-curl'],
    ['Curl marteau', 'hammer-curl'],
    ['Curl biceps barre EZ', 'curl'],
    ['Gainage planche (secondes)', 'plank'],
    ['Gainage latéral', 'side-plank'],
    ['Soulevé de terre roumain', 'rdl'],
    ['Soulevé de terre', 'deadlift'],
    ['Presse à cuisses', 'leg-press'],
    ['Élévations latérales', 'lateral-raise'],
    ['Tractions pronation', 'pull-up'],
    ['Tirage vertical prise large', 'lat-pulldown'],
    ['Fentes bulgares', 'lunge'],
    ['Extension mollets debout', 'calf-raise'],
    ['Rameur', 'rower'],
  ])('reconnaît « %s »', (name, key) => {
    expect(findLibraryEntry(name)?.key).toBe(key);
  });

  it('renvoie null pour un exercice inconnu', () => {
    expect(findLibraryEntry('Mouvement inventé XYZ')).toBeNull();
  });

  it('reconnaît tous les exercices du plan d’exemple', () => {
    for (const ex of createDefaultPlans().training.workouts[0].exercises) expect(exerciseMuscles(ex).source).toBe('library');
  });

  it('n’utilise que des muscles connus, sans doublon principal/secondaire', () => {
    for (const e of EXERCISE_LIBRARY) {
      for (const m of [...e.primary, ...e.secondary]) expect(MUSCLE_IDS).toContain(m);
      expect(e.primary.filter((m) => e.secondary.includes(m))).toEqual([]);
      expect(e.primary.length).toBeGreaterThan(0);
      expect(e.cues.length).toBeGreaterThanOrEqual(3);
    }
  });

  it('privilégie les muscles renseignés dans le plan', () => {
    const r = exerciseMuscles({ name: 'Squat barre', muscles: { primary: ['glutes'], secondary: [] } });
    expect(r).toEqual({ primary: ['glutes'], secondary: [], source: 'plan' });
  });

  it('fusionne les muscles d’une séance', () => {
    expect(mergeTargets([{ primary: ['chest'], secondary: ['triceps'] }, { primary: ['triceps'], secondary: ['biceps'] }])).toEqual({ primary: ['chest', 'triceps'], secondary: ['biceps'] });
  });

  it('comprend les noms de muscles en français et en anglais', () => {
    expect(parseMuscleId('Pectoraux')).toBe('chest');
    expect(parseMuscleId('ischio-jambiers')).toBe('hamstrings');
    expect(parseMuscleId('quadriceps')).toBe('quads');
    expect(parseMuscleId('glutes')).toBe('glutes');
    expect(parseMuscleId('foo')).toBeUndefined();
  });
});

describe('vidéos', () => {
  it('construit une recherche YouTube en français', () => {
    expect(youtubeSearchUrl('Gainage planche (secondes)')).toBe('https://www.youtube.com/results?search_query=Gainage%20planche%20ex%C3%A9cution%20technique');
  });
  it.each([
    ['https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10', 'dQw4w9WgXcQ'],
    ['https://youtu.be/dQw4w9WgXcQ', 'dQw4w9WgXcQ'],
    ['https://m.youtube.com/shorts/dQw4w9WgXcQ', 'dQw4w9WgXcQ'],
    ['https://www.youtube.com/embed/dQw4w9WgXcQ', 'dQw4w9WgXcQ'],
    ['https://vimeo.com/12345', null],
    ['pas un lien', null],
  ])('lit l’identifiant de %s', (url, id) => {
    expect(youtubeVideoId(url)).toBe(id);
  });
  it('produit un lecteur intégré sans cookies', () => {
    expect(youtubeEmbedUrl('https://youtu.be/dQw4w9WgXcQ')).toMatch(/^https:\/\/www\.youtube-nocookie\.com\/embed\/dQw4w9WgXcQ\?/);
  });
});

describe('import des muscles et vidéos', () => {
  it('importe muscles (FR/EN) et lien vidéo, ignore les inconnus avec avertissement', () => {
    const r = parseImport(
      JSON.stringify({
        training: {
          workouts: [
            {
              name: 'A',
              exercises: [
                { name: 'Développé couché', sets: 3, reps: '8-10', restSec: 120, muscles: { primary: ['Pectoraux'], secondary: ['triceps', 'chest', 'aile'] }, videoUrl: 'https://youtu.be/dQw4w9WgXcQ' },
                { name: 'Squat', sets: 3, reps: 5, restSec: 180, videoUrl: 'javascript:alert(1)' },
              ],
            },
          ],
        },
      }),
      'plans',
    );
    expect(r.ok).toBe(true);
    if (!r.ok || r.mode !== 'plans') return;
    const [bench, squat] = r.plans.training!.workouts[0].exercises;
    expect(bench.muscles).toEqual({ primary: ['chest'], secondary: ['triceps'] });
    expect(bench.videoUrl).toBe('https://youtu.be/dQw4w9WgXcQ');
    expect(squat.videoUrl).toBeUndefined();
    expect(r.warnings.join(' ')).toMatch(/aile/);
    expect(r.warnings.join(' ')).toMatch(/lien vidéo invalide/);
  });
});
