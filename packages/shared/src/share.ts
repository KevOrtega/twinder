import { z } from 'zod';
import { ROAST_IDS } from './roasts';

export const createShareSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('roast'), roastId: z.enum(ROAST_IDS) }),
  z.strictObject({ kind: z.literal('elo') }),
]);
export type CreateShare = z.infer<typeof createShareSchema>;

export interface ShareResponse {
  id: string;
  /** Public page with the Open Graph card. */
  url: string;
  /** X web intent: opens the composer, no X API involved. */
  intentUrl: string;
}

export function shareText(share: { kind: 'roast'; text: string } | { kind: 'elo'; elo: number }): string {
  return share.kind === 'roast'
    ? `Twinder me dijo: «${share.text}»`
    : `Mi elo en Twinder es ${share.elo}. ¿Y el tuyo?`;
}

export function xIntentUrl(text: string, url: string): string {
  return `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`;
}
