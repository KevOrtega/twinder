import { MAX_REPORT_COMMENT, REPORT_REASON_LABELS, REPORT_REASONS, type ReportReason } from '@twinder/shared';
import { useState } from 'react';
import { report } from '../api/safety';

interface Props {
  targetId: string;
  name: string;
  onDone: () => void;
  onCancel: () => void;
}

export function ReportDialog({ targetId, name, onDone, onCancel }: Props) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [comment, setComment] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');

  const send = async () => {
    if (!reason) return;
    setState('sending');
    try {
      await report(targetId, reason, comment.trim() || undefined);
      setState('sent');
    } catch {
      setState('error');
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 sm:items-center">
      <div role="dialog" aria-modal="true" aria-labelledby="report-title" className="w-full max-w-md rounded-t-3xl bg-white p-6 sm:rounded-3xl">
        {state === 'sent' ? (
          <>
            <p className="text-lg font-semibold">Gracias. Lo revisamos y ya no se van a ver.</p>
            <button type="button" onClick={onDone} className="mt-4 w-full rounded-full bg-black py-3 font-semibold text-white">
              Listo
            </button>
          </>
        ) : (
          <>
            <h2 id="report-title" className="text-xl font-bold">
              Reportar a {name}
            </h2>
            <fieldset className="mt-3 flex flex-col gap-2">
              <legend className="sr-only">Motivo</legend>
              {REPORT_REASONS.map((r) => (
                <label key={r} className="flex items-center gap-2">
                  <input type="radio" name="reason" checked={reason === r} onChange={() => setReason(r)} />
                  {REPORT_REASON_LABELS[r]}
                </label>
              ))}
            </fieldset>
            <label className="mt-3 block text-sm font-medium">
              Comentario (opcional)
              <textarea
                value={comment}
                maxLength={MAX_REPORT_COMMENT}
                onChange={(e) => setComment(e.target.value)}
                className="mt-1 w-full rounded-lg border border-neutral-300 p-2"
                rows={3}
              />
            </label>
            {state === 'error' && <p role="alert" className="mt-2 text-brand-pink">No pudimos enviar el reporte. Probá de nuevo.</p>}
            <div className="mt-4 flex gap-3">
              <button type="button" onClick={onCancel} className="flex-1 rounded-full border border-neutral-300 py-3">
                Cancelar
              </button>
              <button
                type="button"
                disabled={!reason || state === 'sending'}
                onClick={() => void send()}
                className="flex-1 rounded-full bg-brand-pink py-3 font-semibold text-white disabled:opacity-50"
              >
                Enviar reporte
              </button>
            </div>
            <p className="mt-3 text-xs text-neutral-500">Al reportar también se bloquean: no se van a volver a ver.</p>
          </>
        )}
      </div>
    </div>
  );
}
