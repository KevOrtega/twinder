export const ROAST_IDS = [
  'like_rate_high',
  'bio_empty',
  'single_photo',
  'not_verified',
  'pass_streak',
  'elo_public',
  'match_streak',
  'deck_empty',
] as const;
export type RoastId = (typeof ROAST_IDS)[number];

export interface RoastDef {
  id: RoastId;
  /** toast: one-off notification with a cooldown. profile: shown while the condition holds. */
  kind: 'toast' | 'profile';
  texts: string[];
  /** What to do to improve, when the behavior hurts the user. */
  tip: string | null;
  cooldownHours: number;
  shareable: boolean;
}

export interface RoastDto {
  id: RoastId;
  text: string;
  tip: string | null;
  shareable: boolean;
}

const def = (
  id: RoastId,
  kind: RoastDef['kind'],
  texts: string[],
  tip: string | null,
  cooldownHours: number,
  shareable: boolean,
): RoastDef => ({ id, kind, texts, tip, cooldownHours, shareable });

/** Roasts target behavior, never traits (spec §8.1). */
export const ROASTS: Record<RoastId, RoastDef> = {
  like_rate_high: def(
    'like_rate_high',
    'toast',
    ['ahhh, cualquier cosa te viene bien, mogul'],
    'Así te mostramos menos. Sé selectivo con lo que te gusta.',
    24,
    true,
  ),
  bio_empty: def(
    'bio_empty',
    'profile',
    ['bio en blanco, aura en negativo'],
    'Escribí algo. Lo que sea. Bueno, casi lo que sea.',
    0,
    true,
  ),
  single_photo: def(
    'single_photo',
    'profile',
    ['una foto sola. Misterioso o vago, no sabemos.'],
    'Subí al menos otra foto.',
    0,
    true,
  ),
  not_verified: def(
    'not_verified',
    'profile',
    ['sin tilde, catfish en potencia'],
    'Verificate con una selfie cuando esté disponible.',
    0,
    false,
  ),
  pass_streak: def(
    'pass_streak',
    'profile',
    ['tu elo está en modo shadowban'],
    'Revisá tus fotos y tu bio. El mazo habla.',
    0,
    true,
  ),
  elo_public: def('elo_public', 'profile', ['te creés mucho mostrando tu elo, eh'], null, 0, true),
  match_streak: def('match_streak', 'toast', ['estás ratiando al algoritmo'], null, 24, true),
  deck_empty: def(
    'deck_empty',
    'toast',
    ['te swipeaste a toda la zona. Tocá pasto.'],
    'Ampliá la distancia o el rango de edad, o volvé más tarde.',
    12,
    true,
  ),
};

export function pickRoast(id: RoastId, random: () => number = Math.random): RoastDto {
  const r = ROASTS[id];
  const text = r.texts[Math.floor(random() * r.texts.length)];
  return { id, text, tip: r.tip, shareable: r.shareable };
}
