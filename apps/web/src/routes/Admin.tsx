import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { REPORT_REASON_LABELS, type AdminReportDto, type ResolveReport } from '@twinder/shared';
import { Navigate } from 'react-router';
import { fetchReports, resolveReport } from '../api/admin';
import { useMe } from '../api/me';

const REPORTS_KEY = ['admin', 'reports'];

export function Admin() {
  const { data: me } = useMe();
  if (me?.role !== 'admin') return <Navigate to="/app" replace />;
  return <ReportsList />;
}

function ReportsList() {
  const qc = useQueryClient();
  const { data, isError } = useQuery({ queryKey: REPORTS_KEY, queryFn: fetchReports });
  const resolve = useMutation({
    mutationFn: ({ id, action }: { id: string; action: ResolveReport }) => resolveReport(id, action),
    onSuccess: () => qc.invalidateQueries({ queryKey: REPORTS_KEY }),
  });

  if (isError) return <p role="alert">No pudimos traer los reportes.</p>;
  if (!data) return null;

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-black">Moderación</h1>
      {resolve.isError && <p role="alert">No se pudo resolver el reporte. Probá de nuevo.</p>}
      {data.length === 0 ? (
        <p className="mt-12 text-center text-neutral-600">Nada que moderar. Raro.</p>
      ) : (
        data.map((r) => (
          <ReportCard
            key={r.id}
            report={r}
            busy={resolve.isPending}
            onResolve={(action) => resolve.mutate({ id: r.id, action })}
          />
        ))
      )}
    </div>
  );
}

function ReportCard({
  report: r,
  busy,
  onResolve,
}: {
  report: AdminReportDto;
  busy: boolean;
  onResolve: (action: ResolveReport) => void;
}) {
  return (
    <article className="rounded-2xl border border-neutral-200 p-4">
      <p className="text-sm text-neutral-500">
        @{r.reporter.xUsername} reportó a{' '}
        <strong className="text-black">
          {r.reported.xName} (@{r.reported.xUsername})
        </strong>
        {r.reported.openReports > 1 && ` · ${r.reported.openReports} reportes abiertos`}
        {r.reported.status === 'suspended' && ' · suspendido'}
      </p>
      <p className="mt-1 font-bold">{REPORT_REASON_LABELS[r.reason]}</p>
      {r.comment && <p className="mt-1">{r.comment}</p>}
      {r.reported.bio && <p className="mt-2 text-sm text-neutral-600">Bio: {r.reported.bio}</p>}
      <div className="mt-3 grid grid-cols-3 gap-2">
        {r.reported.photos.map((p, i) => (
          <div key={p.id} className="flex flex-col gap-1">
            <img
              src={p.url}
              alt={`Foto ${i + 1}`}
              className={`aspect-[3/4] w-full rounded-lg object-cover ${p.moderationStatus === 'rejected' ? 'opacity-30' : ''}`}
            />
            {p.moderationStatus !== 'rejected' && (
              <button
                type="button"
                disabled={busy}
                onClick={() => onResolve({ action: 'hide_photo', photoId: p.id })}
                className="text-xs text-brand-pink underline"
              >
                Ocultar foto {i + 1}
              </button>
            )}
          </div>
        ))}
      </div>
      <div className="mt-4 flex gap-3">
        <button
          type="button"
          disabled={busy}
          onClick={() => onResolve({ action: 'dismiss' })}
          className="flex-1 rounded-full border border-neutral-300 py-2"
        >
          Desestimar
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            if (window.confirm(`¿Suspender a @${r.reported.xUsername}? Se le cierran todas las sesiones.`)) {
              onResolve({ action: 'suspend' });
            }
          }}
          className="flex-1 rounded-full bg-brand-pink py-2 font-semibold text-white"
        >
          Suspender
        </button>
      </div>
    </article>
  );
}
