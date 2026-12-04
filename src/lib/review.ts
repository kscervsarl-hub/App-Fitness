import { activityDetail, activityInfo, activityLabel, INTENSITY_LABELS, summarizeActivities } from './activities';
import { GOAL_LABELS, LEVEL_LABELS, type AIProfile } from './ai';
import { dayAdherence, effectiveSets, exerciseMatches, summarizeSets, workoutVolume } from './history';
import { dayTotals, resolveTargets } from './nutrition';
import { BODY_METRICS } from './body';
import { formatDuration, habitValue, isDaily, isHabitDone, sleepMinutes } from './habits';
import type { ISODate, Logs, Plans } from './types';
import { addDays, formatNumber, weekdayOf, WEEKDAYS_FR } from './utils';

/**
 * Résumé texte compact des 7 derniers jours, envoyé à l'IA pour le bilan.
 * Il ne contient aucune donnée d'identification (ni nom, ni clé).
 */
export function buildWeeklyData(input: { plans: Plans; logs: Logs; profile: AIProfile; end: ISODate }): { text: string; start: ISODate; end: ISODate } {
  const { plans, logs, profile, end } = input;
  const start = addDays(end, -6);
  const inWeek = (d: ISODate) => d >= start && d <= end;
  const L: string[] = [];

  L.push(`Période : du ${start} au ${end} (7 jours).`);
  L.push(`Objectif : ${GOAL_LABELS[profile.goal]} · niveau : ${LEVEL_LABELS[profile.level]}.`);
  const bio = [profile.age && `${profile.age} ans`, profile.sex === 'male' ? 'homme' : profile.sex === 'female' ? 'femme' : '', profile.heightCm && `${profile.heightCm} cm`].filter(Boolean);
  if (bio.length) L.push(`Profil : ${bio.join(', ')}.`);
  if (profile.injuries.trim()) L.push(`Contraintes / blessures : ${profile.injuries.trim()}.`);

  // ── Entraînement
  const t = plans.training;
  let planned = 0;
  for (let i = 0; i < 7; i++) if (t.schedule[weekdayOf(addDays(start, i))]) planned++;
  const week = logs.workouts.filter((w) => inWeek(w.date));
  L.push('', `## Entraînement — cycle « ${t.name} »`, `Séances prévues sur la période : ${planned} · réalisées : ${week.length}.`);
  for (const w of week) {
    L.push(`- ${w.date} (${WEEKDAYS_FR[weekdayOf(w.date)]}) : ${w.workoutName}${w.durationMin ? `, ${w.durationMin} min` : ''}, volume ${formatNumber(workoutVolume(w))} kg${w.note ? ` — note : « ${w.note.slice(0, 160)} »` : ''}`);
    for (const e of w.exercises) {
      const prev = [...logs.workouts]
        .filter((x) => x.completedAt < w.completedAt)
        .reverse()
        .map((x) => x.exercises.find((pe) => exerciseMatches(pe, e.exerciseId, e.name)))
        .find((pe) => pe && effectiveSets(pe.sets).length);
      L.push(`    • ${e.name} : ${summarizeSets(e.sets)}${prev ? ` (précédente : ${summarizeSets(prev.sets)})` : ' (première fois)'}`);
    }
  }
  if (!week.length) L.push('Aucune séance enregistrée cette semaine.');

  // ── Cardio et activités
  const acts = logs.activities.filter((a) => inWeek(a.date));
  if (acts.length) {
    const sum = summarizeActivities(logs.activities, start, end);
    L.push('', '## Cardio et activités', `${sum.count} activité(s), ${sum.minutes} min au total, ${sum.activeMinutes} min « actives » au sens de l'OMS (repère 150 min/semaine).`);
    for (const a of acts) L.push(`- ${a.date} : ${activityLabel(a)} (${activityInfo(a.type).label}), ${activityDetail(a)}, intensité ${INTENSITY_LABELS[a.intensity].toLowerCase()}${a.note ? ` — note : « ${a.note.slice(0, 120)} »` : ''}`);
  } else {
    L.push('', '## Cardio et activités', 'Aucune activité cardio enregistrée cette semaine.');
  }

  // ── Nutrition & hydratation
  const targets = resolveTargets(plans);
  L.push('', '## Nutrition et hydratation');
  L.push(
    `Objectifs : ${targets.calories ? `${targets.calories} kcal` : 'calories non définies'}${targets.protein ? `, ${targets.protein} g de protéines` : ''}${targets.derived ? ' (somme des repas du plan)' : ''} ; eau ${plans.hydration.goalMl} ml/j.`,
  );
  let daysWithFood = 0;
  for (let i = 0; i < 7; i++) {
    const date = addDays(start, i);
    const d = logs.daily[date];
    const tot = dayTotals(d);
    const a = dayAdherence(d, date);
    const parts: string[] = [];
    if (tot.entries) {
      daysWithFood++;
      parts.push(`${tot.calories} kcal, P ${formatNumber(tot.protein)} g, G ${formatNumber(tot.carbs)} g, L ${formatNumber(tot.fat)} g`);
    }
    if (a.meals !== null) parts.push(`repas ${Math.round(a.meals * 100)} %`);
    if (a.supplements !== null) parts.push(`suppléments ${Math.round(a.supplements * 100)} %`);
    if (d?.waterMl) parts.push(`eau ${d.waterMl} ml`);
    const deviations = d ? Object.values(d.meals).filter((m) => m.note).map((m) => `${m.name} : ${m.note}`) : [];
    if (deviations.length) parts.push(`écarts : ${deviations.join(' ; ').slice(0, 200)}`);
    L.push(`- ${date} : ${parts.length ? parts.join(' · ') : 'rien saisi'}`);
  }
  if (!daysWithFood) L.push('Aucune donnée calorique saisie cette semaine.');

  // ── Corps
  const recentBody = logs.body.filter((b) => b.date >= addDays(end, -27));
  L.push('', '## Mesures corporelles (4 dernières semaines)');
  if (recentBody.length) {
    for (const b of recentBody) {
      const vals = BODY_METRICS.filter((m) => b[m.key] !== undefined).map((m) => `${m.label.toLowerCase()} ${formatNumber(b[m.key]!)} ${m.unit}`);
      L.push(`- ${b.date} : ${vals.join(', ')}`);
    }
  } else L.push('Aucune mesure sur la période.');

  // ── Habitudes
  if (plans.habits.length) {
    L.push('', '## Habitudes (jours réussis sur la période)');
    for (const h of plans.habits) {
      let done = 0;
      for (let i = 0; i < 7; i++) if (isHabitDone(h, habitValue(logs, addDays(start, i), h.id))) done++;
      const goal = isDaily(h) ? 7 : h.timesPerWeek;
      L.push(`- ${h.name} : ${done}/${goal}${h.kind === 'check' ? '' : ` (objectif ${h.target}${h.kind === 'duration' ? ' min' : h.unit ? ` ${h.unit}` : ''})`}`);
    }
  }

  // ── Sommeil et ressentis
  const notes: string[] = [];
  const sleeps: number[] = [];
  for (let i = 0; i < 7; i++) {
    const date = addDays(start, i);
    const d = logs.daily[date];
    if (!d) continue;
    const mins = sleepMinutes(d.bedTime, d.wakeTime);
    if (mins !== null) sleeps.push(mins);
    const parts = [
      mins !== null && `sommeil ${formatDuration(mins)} (${d.bedTime} → ${d.wakeTime})`,
      d.sleep && `qualité du sommeil ${d.sleep}/5`,
      d.energy && `énergie ${d.energy}/5`,
      d.mood && `humeur ${d.mood}/5`,
      d.stress && `stress ${d.stress}/5`,
      d.note.trim() && `« ${d.note.trim().slice(0, 200)} »`,
    ].filter(Boolean);
    if (parts.length) notes.push(`- ${date} : ${parts.join(', ')}`);
  }
  if (sleeps.length) L.push('', `Sommeil moyen : ${formatDuration(Math.round(sleeps.reduce((a, b) => a + b, 0) / sleeps.length))} sur ${sleeps.length} nuit(s) renseignée(s).`);
  if (notes.length) L.push('', '## Sommeil et ressentis', ...notes);

  // ── Suivi du bilan précédent
  const prevReview = [...logs.reviews].reverse().find((r) => r.periodEnd < end);
  if (prevReview?.recommendations.length) {
    L.push('', `## Recommandations du bilan précédent (${prevReview.periodEnd})`, ...prevReview.recommendations.map((r) => `- ${r}`));
  }

  return { text: L.join('\n'), start, end };
}
