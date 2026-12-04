import type { CreateShare } from '@twinder/shared';
import { useState } from 'react';
import { createShare } from '../api/share';

interface Props {
  input: CreateShare;
  label?: string;
  className?: string;
}

/** Opens X's web intent. The window opens on the click itself so popup blockers allow it. */
export function ShareButton({ input, label = 'Compartir en X', className }: Props) {
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);

  const share = async () => {
    setError(false);
    setBusy(true);
    const w = window.open('', '_blank');
    try {
      const { intentUrl } = await createShare(input);
      if (w) w.location.href = intentUrl;
      else window.location.href = intentUrl;
    } catch {
      w?.close();
      setError(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        disabled={busy}
        onClick={() => void share()}
        className={className ?? 'rounded-full bg-white px-4 py-1.5 text-sm font-semibold text-black'}
      >
        {label}
      </button>
      {error && (
        <p role="alert" className="text-sm text-brand-pink">
          No pudimos armar el link. Probá de nuevo.
        </p>
      )}
    </>
  );
}
