import type { Exercise, MuscleId, MuscleTargets } from './types';
import { normalizeName } from './utils';

/**
 * Bibliothèque d'exercices courants : muscles travaillés et points clés d'exécution.
 * Elle sert quand le plan n'indique pas les muscles d'un exercice : la correspondance
 * se fait sur le nom (le motif le plus long et le plus précis l'emporte).
 */
export interface LibraryEntry {
  key: string;
  /** Motifs recherchés dans le nom normalisé (mots entiers, sans accents). */
  match: string[];
  primary: MuscleId[];
  secondary: MuscleId[];
  cues: string[];
}

const E = (key: string, match: string[], primary: MuscleId[], secondary: MuscleId[], cues: string[]): LibraryEntry => ({ key, match, primary, secondary, cues });

export const EXERCISE_LIBRARY: LibraryEntry[] = [
  // ── Jambes
  E('squat', ['squat', 'squat barre', 'back squat', 'squat arriere'], ['quads', 'glutes'], ['adductors', 'hamstrings', 'lower_back', 'abs'], [
    'Pieds écartés largeur d’épaules, pointes légèrement ouvertes.',
    'Descendez en gardant le dos droit et les genoux dans l’axe des pieds.',
    'Remontez en poussant dans tout le pied, talons au sol.',
  ]),
  E('front-squat', ['front squat', 'squat avant'], ['quads', 'glutes'], ['abs', 'upper_back'], [
    'Barre posée sur l’avant des épaules, coudes hauts.',
    'Gardez le buste le plus droit possible pendant la descente.',
    'Descendez aussi bas que votre mobilité le permet, dos neutre.',
  ]),
  E('goblet-squat', ['goblet', 'squat goblet', 'goblet squat'], ['quads', 'glutes'], ['abs', 'adductors'], [
    'Tenez l’haltère ou le kettlebell contre la poitrine.',
    'Descendez entre vos jambes, coudes à l’intérieur des genoux.',
    'Dos droit, poitrine ouverte, talons au sol.',
  ]),
  E('leg-press', ['presse', 'presse a cuisses', 'presse a cuisse', 'leg press', 'hack squat'], ['quads', 'glutes'], ['hamstrings', 'adductors'], [
    'Bas du dos et fessiers collés au dossier tout le long.',
    'Genoux dans l’axe des pieds, descendez jusqu’à environ 90°.',
    'Ne verrouillez pas complètement les genoux en haut.',
  ]),
  E('lunge', ['fente', 'fentes', 'lunge', 'lunges', 'split squat', 'bulgare', 'step up'], ['quads', 'glutes'], ['hamstrings', 'adductors'], [
    'Faites un grand pas, buste droit et gainé.',
    'Descendez le genou arrière vers le sol sans le cogner.',
    'Remontez en poussant dans le talon de la jambe avant.',
  ]),
  E('leg-extension', ['leg extension', 'extension des jambes', 'extension jambes', 'extension quadriceps', 'extensions jambes'], ['quads'], [], [
    'Réglez le siège : genou aligné avec l’axe de la machine.',
    'Montez de façon contrôlée et marquez une seconde en haut.',
    'Redescendez lentement, sans laisser tomber la charge.',
  ]),
  E('leg-curl', ['leg curl', 'curl jambes', 'curl ischio', 'curl ischios', 'flexion des jambes', 'leg curl couche', 'leg curl assis'], ['hamstrings'], ['calves'], [
    'Genoux alignés avec l’axe de la machine, hanches plaquées.',
    'Fléchissez les jambes sans décoller le bassin.',
    'Contrôlez la remontée du poids.',
  ]),
  E('deadlift', ['souleve de terre', 'deadlift', 'sdt'], ['glutes', 'hamstrings', 'lower_back'], ['quads', 'traps', 'forearms', 'upper_back'], [
    'Barre au-dessus du milieu du pied, tibias proches de la barre.',
    'Dos plat, poitrine sortie, regard neutre avant de tirer.',
    'Poussez le sol avec les jambes en gardant la barre collée au corps.',
  ]),
  E('rdl', ['souleve de terre roumain', 'roumain', 'rdl', 'jambes tendues', 'stiff leg', 'souleve de terre jambes tendues'], ['hamstrings', 'glutes'], ['lower_back', 'forearms'], [
    'Genoux légèrement fléchis, et ils ne bougent plus.',
    'Reculez les hanches en faisant glisser la barre le long des cuisses.',
    'Descendez jusqu’à sentir l’étirement des ischios, dos plat.',
  ]),
  E('hip-thrust', ['hip thrust', 'pont fessier', 'glute bridge', 'releve de bassin'], ['glutes'], ['hamstrings'], [
    'Haut du dos sur le banc, pieds à plat largeur de hanches.',
    'Montez le bassin et serrez fort les fessiers en haut.',
    'Gardez le menton rentré et ne cambrez pas le bas du dos.',
  ]),
  E('calf-raise', ['mollet', 'mollets', 'calf', 'calf raise', 'extension des mollets', 'extensions mollets'], ['calves'], [], [
    'Utilisez toute l’amplitude : talons bas puis sur la pointe des pieds.',
    'Marquez une pause d’une seconde en haut.',
    'Redescendez lentement, sans rebond.',
  ]),
  E('abductor', ['abducteur', 'abducteurs', 'abduction'], ['glutes'], [], [
    'Dos calé contre le dossier.',
    'Écartez les jambes de façon contrôlée.',
    'Ralentissez le retour.',
  ]),
  E('adductor', ['adducteur', 'adducteurs', 'adduction'], ['adductors'], [], [
    'Dos calé contre le dossier.',
    'Rapprochez les jambes sans à-coup.',
    'Ralentissez le retour vers l’ouverture.',
  ]),
  E('good-morning', ['good morning'], ['hamstrings', 'lower_back'], ['glutes'], [
    'Barre sur le haut du dos, genoux légèrement fléchis.',
    'Penchez-vous en reculant les hanches, dos plat.',
    'Commencez léger : c’est un exercice technique.',
  ]),
  E('back-extension', ['extension lombaire', 'extensions lombaires', 'hyperextension', 'banc a lombaires', 'superman'], ['lower_back'], ['glutes', 'hamstrings'], [
    'Bassin calé sur le support, corps aligné.',
    'Descendez en gardant le dos neutre.',
    'Remontez jusqu’à l’alignement, sans hyper-cambrer.',
  ]),

  // ── Pectoraux
  E('bench', ['developpe couche', 'bench', 'bench press', 'developpe couche barre', 'developpe couche halteres'], ['chest'], ['triceps', 'front_delts'], [
    'Omoplates serrées et basses, pieds bien ancrés au sol.',
    'Descendez au bas des pectoraux, coudes à environ 45° du corps.',
    'Poussez en expirant sans décoller les fesses du banc.',
  ]),
  E('incline-bench', ['developpe incline', 'couche incline', 'incline', 'developpe couche incline'], ['chest', 'front_delts'], ['triceps'], [
    'Banc incliné entre 30 et 45°.',
    'Descendez vers le haut des pectoraux, omoplates serrées.',
    'Poussez vers le haut sans cambrer excessivement.',
  ]),
  E('close-grip-bench', ['developpe couche serre', 'prise serree', 'developpe serre'], ['triceps', 'chest'], ['front_delts'], [
    'Mains à largeur d’épaules, pas plus serré.',
    'Coudes près du corps à la descente.',
    'Poussez en verrouillant les bras en haut.',
  ]),
  E('chest-press', ['chest press', 'presse pectoraux', 'developpe machine', 'presse a pectoraux'], ['chest'], ['triceps', 'front_delts'], [
    'Poignées à hauteur du milieu de la poitrine.',
    'Omoplates collées au dossier.',
    'Poussez sans verrouiller brutalement les coudes.',
  ]),
  E('fly', ['ecarte', 'ecartes', 'ecarte couche', 'fly', 'pec deck', 'butterfly', 'poulie vis a vis', 'cable crossover'], ['chest'], ['front_delts'], [
    'Coudes légèrement fléchis et fixes pendant tout le mouvement.',
    'Ouvrez jusqu’à sentir l’étirement, sans douleur à l’épaule.',
    'Rapprochez les mains en serrant les pectoraux.',
  ]),
  E('dips', ['dips', 'dip'], ['chest', 'triceps'], ['front_delts'], [
    'Buste légèrement penché vers l’avant, épaules basses.',
    'Descendez jusqu’à ce que les bras forment environ 90°.',
    'Remontez sans à-coup ; utilisez une assistance si besoin.',
  ]),
  E('push-up', ['pompe', 'pompes', 'push up', 'push ups', 'pushup'], ['chest'], ['triceps', 'front_delts', 'abs'], [
    'Mains un peu plus larges que les épaules, corps gainé et aligné.',
    'Descendez la poitrine près du sol, coudes à 45°.',
    'Trop difficile ? Faites-les sur les genoux ou mains surélevées.',
  ]),

  // ── Épaules
  E('overhead-press', ['developpe militaire', 'developpe epaules', 'developpe epaule', 'overhead press', 'shoulder press', 'developpe arnold', 'military press'], ['front_delts', 'side_delts'], ['triceps', 'traps'], [
    'Gainage fort : abdos et fessiers serrés, pas de cambrure.',
    'Poussez au-dessus de la tête, bras alignés avec les oreilles.',
    'Redescendez jusqu’au niveau du menton de façon contrôlée.',
  ]),
  E('lateral-raise', ['elevation laterale', 'elevations laterales', 'lateral raise', 'lateral raises'], ['side_delts'], ['traps'], [
    'Coudes légèrement fléchis, buste stable.',
    'Montez sur les côtés jusqu’à la hauteur des épaules.',
    'Pas d’élan : charge légère et descente lente.',
  ]),
  E('front-raise', ['elevation frontale', 'elevations frontales', 'front raise'], ['front_delts'], [], [
    'Bras presque tendus devant vous.',
    'Montez jusqu’à hauteur d’épaules, sans balancer le buste.',
    'Redescendez lentement.',
  ]),
  E('rear-delt', ['oiseau', 'elevation posterieure', 'elevations posterieures', 'reverse fly', 'face pull', 'rear delt', 'ecarte inverse'], ['rear_delts'], ['upper_back', 'traps'], [
    'Buste penché (ou machine), dos plat.',
    'Ouvrez les bras vers l’arrière en pensant « coudes en arrière ».',
    'Charge légère, mouvement contrôlé.',
  ]),
  E('upright-row', ['rowing menton', 'tirage menton', 'upright row'], ['side_delts', 'traps'], ['biceps'], [
    'Prise un peu plus large que les épaules.',
    'Montez les coudes jusqu’à hauteur d’épaules, pas plus haut.',
    'Arrêtez si l’épaule pince ou fait mal.',
  ]),
  E('shrug', ['shrug', 'shrugs', 'haussement', 'haussements', 'haussement d epaules', 'haussements d epaules'], ['traps'], ['forearms'], [
    'Bras tendus, montez les épaules vers les oreilles.',
    'Marquez une pause en haut.',
    'Ne faites pas rouler les épaules.',
  ]),

  // ── Dos
  E('pull-up', ['traction', 'tractions', 'pull up', 'pull ups', 'pullup', 'chin up', 'chin ups'], ['lats'], ['biceps', 'upper_back', 'rear_delts', 'forearms'], [
    'Prise un peu plus large que les épaules, corps gainé.',
    'Tirez la poitrine vers la barre en ramenant les coudes vers le bas.',
    'Redescendez bras tendus, de façon contrôlée. Élastique ou machine si besoin.',
  ]),
  E('lat-pulldown', ['tirage vertical', 'tirage poitrine', 'lat pulldown', 'tirage nuque', 'tirage haut', 'tirage vertical prise large'], ['lats'], ['biceps', 'upper_back'], [
    'Cuisses calées, buste légèrement incliné en arrière.',
    'Tirez la barre vers le haut de la poitrine, coudes vers le bas.',
    'Remontez lentement en gardant les épaules basses.',
  ]),
  E('row', ['rowing', 'row', 'tirage horizontal', 'tirage assis', 'seated row', 'rowing barre', 'rowing haltere', 'rowing machine', 'rowing poulie', 't bar'], ['lats', 'upper_back'], ['biceps', 'rear_delts', 'forearms'], [
    'Dos plat et gainé, buste stable.',
    'Tirez vers le bas des côtes en serrant les omoplates.',
    'Contrôlez le retour, bras tendus sans arrondir le dos.',
  ]),
  E('pullover', ['pullover', 'pull over'], ['lats'], ['chest', 'triceps'], [
    'Bras légèrement fléchis et fixes.',
    'Descendez derrière la tête jusqu’à l’étirement.',
    'Ramenez au-dessus de la poitrine en contractant les dorsaux.',
  ]),

  // ── Bras
  E('curl', ['curl', 'curls', 'curl biceps', 'curl barre', 'curl halteres', 'curl incline', 'curl pupitre', 'curl concentre', 'curl poulie'], ['biceps'], ['forearms'], [
    'Coudes collés au corps et immobiles.',
    'Montez sans balancer le buste.',
    'Descendez lentement jusqu’aux bras tendus.',
  ]),
  E('hammer-curl', ['curl marteau', 'hammer curl', 'marteau'], ['biceps', 'forearms'], [], [
    'Prise neutre, paumes face à face.',
    'Coudes fixes le long du corps.',
    'Montez et descendez sans élan.',
  ]),
  E('triceps', ['triceps', 'extension triceps', 'extensions triceps', 'barre au front', 'skull crusher', 'triceps poulie', 'pushdown', 'kickback', 'extension nuque', 'french press', 'extension verticale'], ['triceps'], [], [
    'Coudes fixes : seuls les avant-bras bougent.',
    'Allez jusqu’à l’extension complète des bras.',
    'Contrôlez le retour, surtout près de la tête.',
  ]),
  E('wrist-curl', ['curl poignet', 'curl poignets', 'flexion poignet', 'flexion des poignets', 'wrist curl'], ['forearms'], [], [
    'Avant-bras posés sur les cuisses ou un banc.',
    'Seuls les poignets bougent.',
    'Charge légère, amplitude complète.',
  ]),
  E('farmer-walk', ['marche du fermier', 'farmer', 'farmer walk'], ['forearms', 'traps'], ['abs'], [
    'Charges lourdes de chaque côté, bras tendus.',
    'Marchez droit, épaules basses, abdos gainés.',
    'Petits pas réguliers.',
  ]),

  // ── Abdominaux
  E('plank', ['gainage', 'planche', 'plank', 'gainage ventral'], ['abs', 'obliques'], ['lower_back'], [
    'Coudes sous les épaules, corps aligné de la tête aux talons.',
    'Serrez fessiers et abdos, le bassin ne s’affaisse pas.',
    'Respirez calmement pendant tout le maintien.',
  ]),
  E('side-plank', ['gainage lateral', 'planche laterale', 'side plank'], ['obliques'], ['abs', 'glutes'], [
    'Coude sous l’épaule, corps aligné sur le côté.',
    'Montez les hanches et gardez-les hautes.',
    'Faites les deux côtés.',
  ]),
  E('crunch', ['crunch', 'crunchs', 'crunches', 'enroulement', 'sit up', 'sit ups', 'abdos'], ['abs'], [], [
    'Enroulez le buste en rapprochant les côtes du bassin.',
    'Ne tirez pas sur la nuque avec les mains.',
    'Expirez en montant, redescendez lentement.',
  ]),
  E('leg-raise', ['releve de jambes', 'releves de jambes', 'leg raise', 'leg raises', 'releve de genoux', 'releves de genoux', 'hanging leg raise'], ['abs'], ['obliques'], [
    'Montez les jambes en enroulant le bassin.',
    'Évitez de balancer le corps.',
    'Redescendez lentement sans cambrer.',
  ]),
  E('obliques', ['russian twist', 'rotation', 'rotations', 'bucheron', 'woodchop', 'oblique'], ['obliques'], ['abs'], [
    'Buste gainé, la rotation vient du tronc.',
    'Mouvement contrôlé, sans à-coup.',
    'Faites les deux côtés de façon égale.',
  ]),
  E('ab-wheel', ['roue abdominale', 'ab wheel', 'rollout'], ['abs'], ['lats', 'obliques'], [
    'Démarrez à genoux, dos légèrement arrondi.',
    'Avancez seulement tant que le bas du dos ne se creuse pas.',
    'Revenez en contractant les abdos.',
  ]),
  E('mountain-climber', ['mountain climber', 'mountain climbers'], ['abs'], ['quads', 'front_delts'], [
    'Position de pompe, mains sous les épaules.',
    'Ramenez les genoux vers la poitrine en alternance.',
    'Hanches basses et stables.',
  ]),

  // ── Global / cardio
  E('kettlebell-swing', ['swing', 'kettlebell swing', 'swing kettlebell'], ['glutes', 'hamstrings'], ['lower_back', 'abs', 'front_delts'], [
    'Le mouvement vient des hanches, pas des bras.',
    'Dos plat, poussez les hanches vers l’avant en serrant les fessiers.',
    'Le kettlebell monte à hauteur de poitrine, pas plus.',
  ]),
  E('burpee', ['burpee', 'burpees'], ['quads', 'chest'], ['abs', 'glutes', 'front_delts'], [
    'Descendez en squat, mains au sol, sautez en planche.',
    'Revenez pieds sous les hanches puis sautez bras en l’air.',
    'Gardez un rythme régulier plutôt que rapide.',
  ]),
  E('running', ['course', 'course a pied', 'courir', 'running', 'jogging', 'tapis de course', 'footing', 'fractionne'], ['quads', 'hamstrings', 'calves'], ['glutes'], [
    'Foulée courte et légère, posez le pied sous le corps.',
    'Restez en aisance respiratoire pour l’endurance.',
    'Augmentez le volume progressivement (environ 10 % par semaine).',
  ]),
  E('bike', ['velo', 'cycling', 'spinning', 'velo d appartement', 'biking'], ['quads'], ['calves', 'hamstrings', 'glutes'], [
    'Selle réglée : jambe presque tendue en bas du pédalage.',
    'Pédalez souplement, buste détendu.',
    'Variez l’intensité selon l’objectif de la séance.',
  ]),
  E('rower', ['rameur', 'aviron', 'rowing ergometre'], ['lats', 'upper_back', 'quads'], ['biceps', 'hamstrings', 'glutes'], [
    'Ordre : jambes, puis buste, puis bras.',
    'Retour dans l’ordre inverse : bras, buste, jambes.',
    'Dos droit, ne tirez pas avec le dos arrondi.',
  ]),
  E('jump-rope', ['corde a sauter', 'jump rope'], ['calves'], ['quads', 'front_delts'], [
    'Petits sauts sur l’avant du pied.',
    'Les poignets font tourner la corde, coudes près du corps.',
    'Atterrissez en douceur, genoux souples.',
  ]),
];

/** Entrée de la bibliothèque correspondant le mieux au nom (motif le plus long), ou null. */
export function findLibraryEntry(name: string): LibraryEntry | null {
  const text = ` ${normalizeName(name)} `;
  let best: LibraryEntry | null = null;
  let bestLen = 0;
  for (const entry of EXERCISE_LIBRARY) {
    for (const m of entry.match) {
      if (m.length > bestLen && text.includes(` ${m} `)) {
        best = entry;
        bestLen = m.length;
      }
    }
  }
  return best;
}

export interface ResolvedMuscles extends MuscleTargets {
  /** « plan » = renseigné dans le plan ; « library » = déduit du nom ; null = inconnu. */
  source: 'plan' | 'library' | null;
}

export function exerciseMuscles(ex: Pick<Exercise, 'name' | 'muscles'>): ResolvedMuscles {
  if (ex.muscles && (ex.muscles.primary.length || ex.muscles.secondary.length)) return { ...ex.muscles, source: 'plan' };
  const entry = findLibraryEntry(ex.name);
  if (entry) return { primary: entry.primary, secondary: entry.secondary, source: 'library' };
  return { primary: [], secondary: [], source: null };
}

// ─────────────────────────────────────────────────────────────── Vidéos ──

/** Recherche YouTube en français : toujours disponible, sans lien figé qui pourrait disparaître. */
export function youtubeSearchUrl(exerciseName: string): string {
  const q = `${exerciseName.replace(/\(.*?\)/g, '').trim()} exécution technique`;
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;
}

/** Identifiant d'une vidéo YouTube à partir d'un lien (watch, youtu.be, shorts, embed). */
export function youtubeVideoId(url: string): string | null {
  try {
    const u = new URL(url.trim());
    const host = u.hostname.replace(/^www\.|^m\./, '');
    let id: string | null = null;
    if (host === 'youtu.be') id = u.pathname.slice(1).split('/')[0];
    else if (host === 'youtube.com' || host === 'music.youtube.com' || host === 'youtube-nocookie.com') {
      if (u.pathname === '/watch') id = u.searchParams.get('v');
      else {
        const m = u.pathname.match(/^\/(shorts|embed|live)\/([^/?#]+)/);
        if (m) id = m[2];
      }
    }
    return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

/** Lecteur intégré (domaine « nocookie » de YouTube, sans cookies publicitaires avant lecture). */
export function youtubeEmbedUrl(url: string): string | null {
  const id = youtubeVideoId(url);
  return id ? `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1&playsinline=1` : null;
}

export function isHttpUrl(url: string): boolean {
  try {
    const u = new URL(url.trim());
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

// ──────────────────────────────────────────────── Noms, matériel, alternatives ──

export type Equipment = 'barre' | 'haltères' | 'machine' | 'poulie' | 'poids du corps' | 'kettlebell' | 'cardio' | 'accessoire';

const META: Record<string, { name: string; equip: Equipment }> = {
  squat: { name: 'Squat barre', equip: 'barre' },
  'front-squat': { name: 'Front squat', equip: 'barre' },
  'goblet-squat': { name: 'Goblet squat', equip: 'haltères' },
  'leg-press': { name: 'Presse à cuisses', equip: 'machine' },
  lunge: { name: 'Fentes haltères', equip: 'haltères' },
  'leg-extension': { name: 'Leg extension', equip: 'machine' },
  'leg-curl': { name: 'Leg curl', equip: 'machine' },
  deadlift: { name: 'Soulevé de terre', equip: 'barre' },
  rdl: { name: 'Soulevé de terre roumain', equip: 'barre' },
  'hip-thrust': { name: 'Hip thrust', equip: 'barre' },
  'calf-raise': { name: 'Extension des mollets', equip: 'machine' },
  abductor: { name: 'Machine à abducteurs', equip: 'machine' },
  adductor: { name: 'Machine à adducteurs', equip: 'machine' },
  'good-morning': { name: 'Good morning', equip: 'barre' },
  'back-extension': { name: 'Extension lombaire', equip: 'poids du corps' },
  bench: { name: 'Développé couché', equip: 'barre' },
  'incline-bench': { name: 'Développé incliné haltères', equip: 'haltères' },
  'close-grip-bench': { name: 'Développé couché prise serrée', equip: 'barre' },
  'chest-press': { name: 'Chest press', equip: 'machine' },
  fly: { name: 'Écarté poulie', equip: 'poulie' },
  dips: { name: 'Dips', equip: 'poids du corps' },
  'push-up': { name: 'Pompes', equip: 'poids du corps' },
  'overhead-press': { name: 'Développé militaire haltères', equip: 'haltères' },
  'lateral-raise': { name: 'Élévations latérales', equip: 'haltères' },
  'front-raise': { name: 'Élévations frontales', equip: 'haltères' },
  'rear-delt': { name: 'Face pull', equip: 'poulie' },
  'upright-row': { name: 'Rowing menton', equip: 'barre' },
  shrug: { name: 'Shrugs haltères', equip: 'haltères' },
  'pull-up': { name: 'Tractions', equip: 'poids du corps' },
  'lat-pulldown': { name: 'Tirage vertical', equip: 'poulie' },
  row: { name: 'Rowing haltère', equip: 'haltères' },
  pullover: { name: 'Pullover haltère', equip: 'haltères' },
  curl: { name: 'Curl biceps haltères', equip: 'haltères' },
  'hammer-curl': { name: 'Curl marteau', equip: 'haltères' },
  triceps: { name: 'Extension triceps poulie', equip: 'poulie' },
  'wrist-curl': { name: 'Curl poignets', equip: 'haltères' },
  'farmer-walk': { name: 'Marche du fermier', equip: 'haltères' },
  plank: { name: 'Gainage planche (secondes)', equip: 'poids du corps' },
  'side-plank': { name: 'Gainage latéral (secondes)', equip: 'poids du corps' },
  crunch: { name: 'Crunch', equip: 'poids du corps' },
  'leg-raise': { name: 'Relevé de jambes', equip: 'poids du corps' },
  obliques: { name: 'Russian twist', equip: 'poids du corps' },
  'ab-wheel': { name: 'Roue abdominale', equip: 'accessoire' },
  'mountain-climber': { name: 'Mountain climbers', equip: 'poids du corps' },
  'kettlebell-swing': { name: 'Kettlebell swing', equip: 'kettlebell' },
  burpee: { name: 'Burpees', equip: 'poids du corps' },
  running: { name: 'Course à pied', equip: 'cardio' },
  bike: { name: 'Vélo', equip: 'cardio' },
  rower: { name: 'Rameur', equip: 'cardio' },
  'jump-rope': { name: 'Corde à sauter', equip: 'cardio' },
};

export function entryName(e: LibraryEntry): string {
  return META[e.key]?.name ?? e.match[0];
}

export function entryEquipment(e: LibraryEntry): Equipment {
  return META[e.key]?.equip ?? 'accessoire';
}

export interface Alternative {
  entry: LibraryEntry;
  name: string;
  equip: Equipment;
  score: number;
}

/**
 * Exercices de la bibliothèque qui travaillent les mêmes muscles principaux,
 * du plus proche au moins proche (au moins un muscle principal en commun).
 */
export function findAlternatives(ex: Pick<Exercise, 'name' | 'muscles'>, limit = 8): Alternative[] {
  const target = exerciseMuscles(ex);
  if (!target.primary.length) return [];
  const self = findLibraryEntry(ex.name);
  const selfIsCardio = self ? entryEquipment(self) === 'cardio' : false;
  const inter = (a: MuscleId[], b: MuscleId[]) => a.filter((m) => b.includes(m)).length;
  const out: Alternative[] = [];
  for (const e of EXERCISE_LIBRARY) {
    if (e.key === self?.key) continue;
    const equip = entryEquipment(e);
    if ((equip === 'cardio') !== selfIsCardio) continue;
    const pp = inter(e.primary, target.primary);
    if (!pp) continue;
    // Pénalise les mouvements qui ajoutent beaucoup de muscles principaux étrangers à l'exercice.
    const extra = e.primary.length - pp;
    const score = pp * 3 + inter(e.primary, target.secondary) + inter(e.secondary, target.primary) + inter(e.secondary, target.secondary) * 0.5 - extra;
    out.push({ entry: e, name: entryName(e), equip, score });
  }
  return out.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name)).slice(0, limit);
}
