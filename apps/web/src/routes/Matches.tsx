import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchMatches, unmatch } from '../api/game';
import { SafetyMenu } from '../safety/SafetyMenu';

const MATCHES_KEY = ['matches'];

export function Matches() {
  const qc = useQueryClient();
  const { data, isError } = useQuery({ queryKey: MATCHES_KEY, queryFn: fetchMatches });
  const undo = useMutation({
    mutationFn: (id: string) => unmatch(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: MATCHES_KEY }),
  });

  if (isError) return <p role="alert">No pudimos traer tus matches. Probá de nuevo.</p>;
  if (!data) return null;

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-black">Matches</h1>
      {undo.isError && <p role="alert">No pudimos deshacer el match. Probá de nuevo.</p>}
      {data.length === 0 ? (
        <p className="mt-12 text-center text-neutral-600">
          Cero matches. El algoritmo no es, sos vos. (Bueno, a veces es el algoritmo.)
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {data.map((m) => (
            <li key={m.id} className="flex items-center gap-3 rounded-2xl bg-neutral-100 p-3">
              {m.photoUrl ? (
                <img src={m.photoUrl} alt="" className="h-14 w-14 rounded-full object-cover" />
              ) : (
                <span className="h-14 w-14 rounded-full bg-neutral-300" />
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between">
                  <p className="font-bold">{m.name}</p>
                  <SafetyMenu
                    targetId={m.userId}
                    name={m.name}
                    onDone={() => void qc.invalidateQueries({ queryKey: MATCHES_KEY })}
                  />
                </div>
                <p className="text-sm text-neutral-600">@{m.xUsername}</p>
                <div className="mt-1 flex gap-4 text-sm">
                  <a
                    href={`https://x.com/${m.xUsername}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-brand-blue"
                  >
                    Escribile por DM
                  </a>
                  <button
                    type="button"
                    className="text-neutral-500 underline"
                    disabled={undo.isPending}
                    onClick={() => {
                      if (window.confirm(`¿Deshacer el match con ${m.name}? No hay vuelta atrás.`)) undo.mutate(m.id);
                    }}
                  >
                    Deshacer match
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
