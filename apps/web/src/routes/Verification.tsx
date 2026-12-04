import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { ApiError } from '../api/client';
import { ME_KEY } from '../api/me';
import { verify, type VerificationResult } from '../api/profile';
import { SelfieCapture } from '../verification/SelfieCapture';

function resultText(r: VerificationResult): string {
  if (r.result === 'match') {
    const n = r.verifiedPhotoIds.length;
    return `Listo: verificamos ${n} ${n === 1 ? 'foto' : 'fotos'}. Catfish descartado.`;
  }
  if (r.result === 'no_face') return 'No encontramos una cara. Más luz, menos filtro.';
  return `No te pareciste a tus fotos. Te quedan ${r.attemptsLeft} intentos.`;
}

function errorText(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 429) return 'Llegaste al límite de intentos. Probá mañana.';
    if (err.status === 503) return 'La verificación no está disponible todavía.';
    if (err.code === 'no_photos') return 'Primero subí al menos una foto a tu perfil.';
    if (err.code === 'nothing_to_verify') return 'Todas tus fotos ya tienen la tilde.';
  }
  return 'Algo falló. Probá de nuevo.';
}

export function Verification() {
  const qc = useQueryClient();
  const [consent, setConsent] = useState(false);
  const [selfie, setSelfie] = useState<Blob | null>(null);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const submit = async () => {
    if (!selfie) return;
    setSending(true);
    setMessage(null);
    try {
      const res = await verify(selfie);
      setMessage(resultText(res));
      if (res.verifiedPhotoIds.length > 0) await qc.invalidateQueries({ queryKey: ME_KEY });
    } catch (err) {
      setMessage(errorText(err));
    } finally {
      setSending(false);
      setSelfie(null);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-2xl font-black">Verificate</h1>
      <p className="text-neutral-700">
        Sacate una selfie y la comparamos con cada una de tus fotos. Cada foto en la que seas vos se gana su tilde, y
        con una alcanza para que tu perfil tenga el check. Si no, bueno, ya sabemos.
      </p>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1" />
        <span>
          Acepto que Twinder compare esta selfie con mis fotos. La selfie se borra apenas termina la comparación. Más
          info en la{' '}
          <Link to="/privacidad" className="underline">
            política de privacidad
          </Link>
          .
        </span>
      </label>
      <SelfieCapture onCapture={setSelfie} />
      {selfie && <p className="text-center text-sm text-neutral-600">Selfie lista.</p>}
      <button
        type="button"
        disabled={!consent || !selfie || sending}
        onClick={() => void submit()}
        className="rounded-full bg-brand-blue py-3 font-semibold text-white disabled:opacity-50"
      >
        Verificarme
      </button>
      {message && (
        <p role="status" className="text-center text-lg font-semibold">
          {message}
        </p>
      )}
    </div>
  );
}
