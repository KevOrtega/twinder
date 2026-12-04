import { z } from 'zod';
import { findCity } from './cities';

export const GENDERS = ['man', 'woman', 'nonbinary'] as const;
export type Gender = (typeof GENDERS)[number];

export const MIN_AGE = 18;
const TIME_ZONE = 'America/Argentina/Buenos_Aires';

/** Age in whole years on `now`, using the calendar date in Buenos Aires. */
export function ageOn(birthdate: string, now: Date): number {
  const [by, bm, bd] = birthdate.split('-').map(Number);
  const [ny, nm, nd] = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE })
    .format(now)
    .split('-')
    .map(Number);
  const hadBirthday = nm > bm || (nm === bm && nd >= bd);
  return ny - by - (hadBirthday ? 0 : 1);
}

/** Rounds a coordinate to 2 decimals (~1 km), so exact locations are never stored. */
export function roundCoord(n: number): number {
  return Math.round(n * 100) / 100;
}

const locationSchema = z.union([
  z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }),
  z.object({
    cityId: z.string().refine((id) => findCity(id) !== undefined, { message: 'Ciudad desconocida' }),
  }),
]);

export const profileUpdateSchema = z
  .object({
    birthdate: z.iso
      .date()
      .refine((d) => ageOn(d, new Date()) >= MIN_AGE, { message: 'Tenés que ser mayor de 18' }),
    gender: z.enum(GENDERS),
    interestedIn: z
      .array(z.enum(GENDERS))
      .min(1)
      .max(3)
      .refine((a) => new Set(a).size === a.length, { message: 'Géneros repetidos' }),
    bio: z.string().trim().max(500),
    maxDistanceKm: z.number().int().min(1).max(160),
    ageMin: z.number().int().min(MIN_AGE).max(99),
    ageMax: z.number().int().min(MIN_AGE).max(99),
    location: locationSchema,
  })
  .partial()
  .strict()
  .refine((p) => p.ageMin === undefined || p.ageMax === undefined || p.ageMin <= p.ageMax, {
    message: 'La edad mínima no puede ser mayor que la máxima',
    path: ['ageMin'],
  });

export type ProfileUpdate = z.infer<typeof profileUpdateSchema>;

export interface MePhoto {
  id: string;
  url: string;
  position: number;
  /** A selfie matched this photo. */
  verified: boolean;
}

export interface MeResponse {
  id: string;
  xUsername: string;
  xName: string;
  birthdate: string | null;
  gender: Gender | null;
  interestedIn: Gender[];
  bio: string | null;
  city: string | null;
  maxDistanceKm: number;
  ageMin: number;
  ageMax: number;
  elo: number;
  eloPublic: boolean;
  verified: boolean;
  role: 'user' | 'admin';
  photos: MePhoto[];
  profileComplete: boolean;
}
