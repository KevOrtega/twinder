import { useState } from 'react';
import { block } from '../api/safety';
import { ReportDialog } from './ReportDialog';

interface Props {
  targetId: string;
  name: string;
  /** Called once the person is blocked or reported (both hide them for good). */
  onDone: () => void;
}

export function SafetyMenu({ targetId, name, onDone }: Props) {
  const [open, setOpen] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [error, setError] = useState(false);

  const doBlock = async () => {
    setOpen(false);
    if (!window.confirm(`¿Bloquear a ${name}? No se van a volver a ver.`)) return;
    try {
      await block(targetId);
      onDone();
    } catch {
      setError(true);
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        aria-label="Más opciones"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="rounded-full px-3 py-1 text-xl text-neutral-600"
      >
        ⋯
      </button>
      {open && (
        <ul role="menu" className="absolute right-0 z-10 mt-1 w-40 rounded-xl border border-neutral-200 bg-white py-1 shadow-lg">
          <li role="none">
            <button type="button" role="menuitem" onClick={() => void doBlock()} className="w-full px-4 py-2 text-left">
              Bloquear
            </button>
          </li>
          <li role="none">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                setReporting(true);
              }}
              className="w-full px-4 py-2 text-left text-brand-pink"
            >
              Reportar
            </button>
          </li>
        </ul>
      )}
      {error && (
        <p role="alert" className="text-sm text-brand-pink">
          No pudimos bloquear. Probá de nuevo.
        </p>
      )}
      {reporting && (
        <ReportDialog
          targetId={targetId}
          name={name}
          onCancel={() => setReporting(false)}
          onDone={() => {
            setReporting(false);
            onDone();
          }}
        />
      )}
    </div>
  );
}
