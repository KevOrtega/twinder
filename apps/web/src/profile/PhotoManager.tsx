import type { MeResponse } from '@twinder/shared';
import { useState, type ChangeEvent } from 'react';
import { ApiError } from '../api/client';
import { deletePhoto, importXPhoto, reorderPhotos, uploadPhoto } from '../api/profile';
import { useSaveMe } from './useSaveMe';

const SLOTS = 6;

export function photoErrorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    switch (err.code) {
      case 'max_photos':
        return 'Seis fotos alcanza. Borrá una si querés subir otra.';
      case 'last_photo':
        return 'Sin fotos no hay match. Subí otra antes de borrar esta.';
      case 'photo_rejected':
        return 'Esa foto no pasó la moderación. Probá con otra.';
      case 'no_x_photo':
        return 'No tenés foto de perfil en X.';
    }
    if (err.status === 415) return 'Eso no es una foto. Subí JPG, PNG o WebP.';
    if (err.status === 413) return 'Muy pesada. Máximo 10 MB.';
    if (err.status === 429) return 'Pará un poco, mogul. Probá en un rato.';
  }
  return 'Algo falló. Probá de nuevo.';
}

export function PhotoManager({ me }: { me: MeResponse }) {
  const saveMe = useSaveMe();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const photos = me.photos;

  async function run(action: () => Promise<MeResponse>) {
    setBusy(true);
    setError(null);
    try {
      saveMe(await action());
    } catch (err) {
      setError(photoErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) void run(() => uploadPhoto(file));
  }

  function move(index: number, delta: -1 | 1) {
    const ids = photos.map((p) => p.id);
    [ids[index], ids[index + delta]] = [ids[index + delta], ids[index]];
    void run(() => reorderPhotos(ids));
  }

  return (
    <div className="flex flex-col gap-4">
      <ul className="grid grid-cols-3 gap-2">
        {Array.from({ length: SLOTS }, (_, i) => {
          const photo = photos[i];
          return (
            <li
              key={photo?.id ?? `empty-${i}`}
              data-testid="photo-slot"
              className="relative aspect-[3/4] overflow-hidden rounded-xl bg-neutral-100"
            >
              {photo ? (
                <>
                  <img src={photo.url} alt={`Foto ${i + 1}`} className="h-full w-full object-cover" />
                  {photo.verified && (
                    <span
                      aria-label={`Foto ${i + 1} verificada`}
                      className="absolute top-1 right-1 rounded-full bg-brand-blue px-1.5 text-xs font-bold text-white"
                    >
                      ✓
                    </span>
                  )}
                  <div className="absolute inset-x-0 bottom-0 flex justify-between bg-black/50 p-1 text-white">
                    <button type="button" aria-label={`Mover foto ${i + 1} antes`} disabled={busy || i === 0} onClick={() => move(i, -1)}>
                      ←
                    </button>
                    <button type="button" aria-label={`Borrar foto ${i + 1}`} disabled={busy} onClick={() => run(() => deletePhoto(photo.id))}>
                      ✕
                    </button>
                    <button
                      type="button"
                      aria-label={`Mover foto ${i + 1} después`}
                      disabled={busy || i === photos.length - 1}
                      onClick={() => move(i, 1)}
                    >
                      →
                    </button>
                  </div>
                </>
              ) : null}
            </li>
          );
        })}
      </ul>

      {error && (
        <p role="alert" className="text-sm text-brand-pink">
          {error}
        </p>
      )}

      <div className="flex flex-col gap-2">
        <label className="cursor-pointer rounded-full bg-brand-blue px-6 py-3 text-center font-semibold text-white">
          Subir foto
          <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={busy} onChange={onFile} />
        </label>
        <button
          type="button"
          disabled={busy}
          onClick={() => run(importXPhoto)}
          className="rounded-full border border-neutral-300 px-6 py-3 font-semibold"
        >
          Usar mi foto de X
        </button>
      </div>
    </div>
  );
}
