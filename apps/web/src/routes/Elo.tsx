import { useQuery } from '@tanstack/react-query';
import { DECK, ELO, SELECTIVITY } from '@twinder/shared';
import { fetchElo } from '../api/game';
import { EloChart } from '../game/EloChart';
import { eloEventText } from '../game/eloText';
import { ShareButton } from '../share/ShareButton';

const pct = (n: number) => `${Math.round(n * 100)}%`;

export function Elo() {
  const { data, isError } = useQuery({ queryKey: ['elo'], queryFn: fetchElo });

  if (isError) return <p role="alert">No pudimos traer tu elo. Probá de nuevo.</p>;
  if (!data) return null;

  const { selectivity } = data;
  const history = [...data.history].reverse();
  const values = history.length ? [history[0].eloAfter - history[0].delta, ...history.map((h) => h.eloAfter)] : [];

  return (
    <div className="flex flex-col gap-6">
      <section className="text-center">
        <h1 className="text-sm font-semibold tracking-wide text-neutral-500 uppercase">Tu elo</h1>
        <p className="text-6xl font-black">{data.elo}</p>
        <p className="text-sm text-neutral-500">{data.isPublic ? 'Público' : 'Privado: solo lo ves vos'}</p>
        <div className="mt-2 flex justify-center">
          <ShareButton
            input={{ kind: 'elo' }}
            label="Compartir mi elo en X"
            className="rounded-full bg-black px-4 py-1.5 text-sm font-semibold text-white"
          />
        </div>
        <EloChart values={values} />
      </section>

      {data.roasts.length > 0 && (
        <section className="flex flex-col gap-2">
          {data.roasts.map((r) => (
            <div key={r.id} className="rounded-2xl bg-black p-4 text-white">
              <p className="font-bold">{r.text}</p>
              {r.tip && <p className="text-sm text-neutral-300">{r.tip}</p>}
              {r.shareable && (
                <div className="mt-2">
                  <ShareButton input={{ kind: 'roast', roastId: r.id }} />
                </div>
              )}
            </div>
          ))}
        </section>
      )}

      <section className="rounded-2xl bg-neutral-100 p-4">
        <p>
          {`Diste like al ${pct(selectivity.likeRate)} de tus últimos ${selectivity.swipes} swipes`}
        </p>
        {selectivity.penalized && (
          <p className="mt-1 font-semibold text-brand-pink">
            Te estamos mostrando menos. Bajá de {pct(SELECTIVITY.maxLikeRate)} de likes y se te pasa.
          </p>
        )}
      </section>

      <section>
        <h2 className="mb-2 text-lg font-bold">Historial</h2>
        {data.history.length === 0 ? (
          <p className="text-neutral-600">Nadie te swipeó todavía. Paciencia, o fotos mejores.</p>
        ) : (
          <ul className="flex flex-col gap-1 text-sm">
            {data.history.map((h) => (
              <li key={h.at + h.counterpartElo + h.delta} className={h.delta >= 0 ? 'text-green-700' : 'text-brand-pink'}>
                {eloEventText(h)}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="how-title" className="flex flex-col gap-2 text-sm text-neutral-700">
        <h2 id="how-title" className="text-lg font-bold text-black">
          Cómo funciona
        </h2>
        <p>
          Todos arrancan con {ELO.initial}. Cuando alguien te da like, subís; cuando te pasa, bajás. Cuánto depende de su
          elo: un like de alguien con más elo que vos vale más, y un pass de alguien con mucho más elo pesa menos. El
          cambio máximo por swipe es {ELO.k} puntos (K = {ELO.k}, escala {ELO.scale}). Tu elo nunca baja de 0, y lo que
          vos swipeás no cambia el tuyo.
        </p>
        <p>
          El mazo solo te muestra gente que encaja en las dos direcciones: género, edad y distancia. Después ordena por
          cercanía de elo ({pct(DECK.weights.eloCloseness)}), actividad reciente ({pct(DECK.weights.activity)}) y
          cuentas de menos de {DECK.newAccountDays} días ({pct(DECK.weights.newAccount)}). Una de cada{' '}
          {DECK.mutualInterestEvery} cartas es de alguien que ya te dio like.
        </p>
        <p>
          Si das like a más del {pct(SELECTIVITY.maxLikeRate)} de tus últimos {SELECTIVITY.window} swipes (con al menos{' '}
          {SELECTIVITY.minSwipes}), te mostramos {pct(1 - SELECTIVITY.visibilityFactor)} menos. No te baja el elo y se
          corrige solo cuando volvés a ser selectivo.
        </p>
      </section>
    </div>
  );
}
