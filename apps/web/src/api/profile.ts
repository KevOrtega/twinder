import type { MeResponse, ProfileUpdate } from '@twinder/shared';
import { apiFetch, jsonBody } from './client';

export function updateProfile(update: ProfileUpdate): Promise<MeResponse> {
  return apiFetch('/api/me', { method: 'PATCH', ...jsonBody(update) });
}

export function setEloVisibility(isPublic: boolean): Promise<MeResponse> {
  return apiFetch('/api/me/elo-visibility', { method: 'PATCH', ...jsonBody({ public: isPublic }) });
}

export function uploadPhoto(file: File): Promise<MeResponse> {
  const form = new FormData();
  form.append('file', file);
  return apiFetch('/api/me/photos', { method: 'POST', body: form });
}

export function importXPhoto(): Promise<MeResponse> {
  return apiFetch('/api/me/photos/import-x', { method: 'POST' });
}

export function deletePhoto(id: string): Promise<MeResponse> {
  return apiFetch(`/api/me/photos/${id}`, { method: 'DELETE' });
}

export function reorderPhotos(ids: string[]): Promise<MeResponse> {
  return apiFetch('/api/me/photos/order', { method: 'PATCH', ...jsonBody({ ids }) });
}

export function logout(): Promise<void> {
  return apiFetch('/api/auth/logout', { method: 'POST' });
}

export interface VerificationResult {
  verified: boolean;
  result: 'match' | 'no_match' | 'no_face';
  attemptsLeft: number;
  /** Photos that got their tick in this attempt. */
  verifiedPhotoIds: string[];
}

/** Sends the selfie with explicit consent. The API never stores it. */
export function verify(selfie: Blob): Promise<VerificationResult> {
  const form = new FormData();
  form.append('consent', 'true');
  form.append('selfie', selfie, 'selfie.jpg');
  return apiFetch('/api/me/verification', { method: 'POST', body: form });
}
