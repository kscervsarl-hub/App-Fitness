import { create } from 'zustand';
import { AI_MODELS, DEFAULT_MODEL, defaultProfile, type AIModel, type AIProfile } from '../lib/ai';
import type { Plans } from '../lib/types';

/**
 * Configuration de l'IA : clé API, modèle, profil de l'utilisateur et compteur de dépenses.
 * Stockée dans sa propre clé localStorage et volontairement EXCLUE des exports JSON
 * (plan ou sauvegarde complète) : la clé ne doit jamais circuler dans un fichier.
 */
const STORAGE_KEY = 'fittrack:ai:v1';

interface Usage {
  month: string;
  costUsd: number;
  calls: number;
}

interface Persisted {
  apiKey: string;
  model: AIModel;
  profile: AIProfile;
  usage: Usage;
  /** Plan actif juste avant la dernière application d'un plan généré par l'IA. */
  previousPlans: { savedAt: string; plans: Plans } | null;
}

interface AIState extends Persisted {
  setApiKey(key: string): void;
  setModel(model: AIModel): void;
  patchProfile(patch: Partial<AIProfile>): void;
  recordUsage(costUsd: number): void;
  savePreviousPlans(plans: Plans): void;
  clearPreviousPlans(): void;
}

const currentMonth = () => new Date().toISOString().slice(0, 7);

function load(): Persisted {
  const base: Persisted = {
    apiKey: '',
    model: DEFAULT_MODEL,
    profile: defaultProfile(),
    usage: { month: currentMonth(), costUsd: 0, calls: 0 },
    previousPlans: null,
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const v = JSON.parse(raw) as Partial<Persisted>;
    return {
      apiKey: typeof v.apiKey === 'string' ? v.apiKey : '',
      model: AI_MODELS.some((m) => m.id === v.model) ? (v.model as AIModel) : DEFAULT_MODEL,
      profile: { ...defaultProfile(), ...(v.profile ?? {}) },
      usage: v.usage && typeof v.usage.costUsd === 'number' ? v.usage : base.usage,
      previousPlans: v.previousPlans?.plans ? v.previousPlans : null,
    };
  } catch {
    return base;
  }
}

function persist(s: Persisted) {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ apiKey: s.apiKey, model: s.model, profile: s.profile, usage: s.usage, previousPlans: s.previousPlans }),
    );
  } catch {
    /* stockage plein ou indisponible */
  }
}

export const useAI = create<AIState>((set, get) => ({
  ...load(),
  setApiKey: (apiKey) => set({ apiKey: apiKey.trim() }),
  setModel: (model) => set({ model }),
  patchProfile: (patch) => set({ profile: { ...get().profile, ...patch } }),
  recordUsage: (costUsd) => {
    const u = get().usage;
    const month = currentMonth();
    set({ usage: u.month === month ? { month, costUsd: u.costUsd + costUsd, calls: u.calls + 1 } : { month, costUsd, calls: 1 } });
  },
  savePreviousPlans: (plans) => set({ previousPlans: { savedAt: new Date().toISOString(), plans: structuredClone(plans) } }),
  clearPreviousPlans: () => set({ previousPlans: null }),
}));

useAI.subscribe((s) => persist(s));

/** Dépenses du mois en cours (0 si le compteur date d'un mois précédent). */
export function usageThisMonth(u: Usage): Usage {
  return u.month === currentMonth() ? u : { month: currentMonth(), costUsd: 0, calls: 0 };
}
