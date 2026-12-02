export const RELAX_VISUAL_EFFECT_STORAGE_KEY = "selah-relax-visual-effect-v1";

const RELAX_VISUAL_EFFECT_IDS = ["lagoon"] as const;

type RelaxVisualEffectId = (typeof RELAX_VISUAL_EFFECT_IDS)[number];


/** i18n key for hint label（仅静湖） */
export const RELAX_EFFECT_TAB_I18N_KEY: Record<RelaxVisualEffectId, string> = {
  lagoon: "relax.effectLagoon",
};
