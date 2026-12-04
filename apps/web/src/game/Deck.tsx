import type { DeckCard, MatchDto, RoastDto } from '@twinder/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchDeck, swipe } from '../api/game';
import { SafetyMenu } from '../safety/SafetyMenu';
import { MatchModal } from './MatchModal';
import { RoastToast } from './RoastToast';
import { SwipeCard } from './SwipeCard';

/** Ask for more cards when fewer than this many are left. */
const REFILL_BELOW = 3;

export function Deck() {
  const [cards, setCards] = useState<DeckCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [exhausted, setExhausted] = useState(false);
  const [match, setMatch] = useState<MatchDto | null>(null);
  const [roast, setRoast] = useState<RoastDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fetching = useRef(false);
  /** Ids already swiped in this session, so a refill never brings them back while a swipe is in flight. */
  const seen = useRef(new Set<string>());

  const refill = useCallback(() => {
    if (fetching.current) return;
    fetching.current = true;
    fetchDeck()
      .then((res) => {
        if (res.roast) setRoast(res.roast);
        const fresh = res.cards.filter((c) => !seen.current.has(c.id));
        setExhausted(fresh.length === 0);
        setCards((prev) => [...prev, ...fresh.filter((c) => !prev.some((p) => p.id === c.id))]);
      })
      .catch(() => {
        setError('No pudimos traer el mazo. Probá de nuevo.');
        setExhausted(true);
      })
      .finally(() => {
        fetching.current = false;
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    if (cards.length < REFILL_BELOW && !exhausted) refill();
  }, [cards.length, exhausted, refill]);

  const top = cards[0];

  const decide = useCallback(
    async (direction: 'like' | 'pass') => {
      if (!top) return;
      seen.current.add(top.id);
      setError(null);
      setCards((prev) => prev.slice(1));
      try {
        const res = await swipe(top.id, direction);
        if (res.match) setMatch(res.match);
        if (res.roast) setRoast(res.roast);
      } catch {
        seen.current.delete(top.id);
        setCards((prev) => [top, ...prev]);
        setError('No pudimos registrar el swipe. Probá de nuevo.');
      }
    },
    [top],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (match) return;
      if (e.key === 'ArrowLeft') void decide('pass');
      if (e.key === 'ArrowRight') void decide('like');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [decide, match]);

  return (
    <div className="flex flex-1 flex-col gap-4">
      {error && (
        <p role="alert" className="rounded-lg bg-brand-pink/10 px-4 py-2 text-center text-brand-pink">
          {error}
        </p>
      )}
      {top ? (
        <>
          <div className="flex justify-end">
            <SafetyMenu
              key={top.id}
              targetId={top.id}
              name={top.name}
              onDone={() => {
                seen.current.add(top.id);
                setCards((prev) => prev.filter((c) => c.id !== top.id));
              }}
            />
          </div>
          <SwipeCard key={top.id} card={top} onSwipe={(d) => void decide(d)} />
          <div className="flex justify-center gap-8">
            <button
              type="button"
              aria-label="Pasar"
              onClick={() => void decide('pass')}
              className="h-16 w-16 rounded-full border-2 border-neutral-300 bg-white text-3xl shadow"
            >
              ✕
            </button>
            <button
              type="button"
              aria-label="Me gusta"
              onClick={() => void decide('like')}
              className="h-16 w-16 rounded-full bg-brand-pink text-3xl text-white shadow"
            >
              ♥
            </button>
          </div>
        </>
      ) : (
        !loading && (
          <p className="mt-16 text-center text-neutral-600">
            No hay más gente por acá. Volvé más tarde o ampliá tu búsqueda en el perfil.
          </p>
        )
      )}
      {roast && <RoastToast roast={roast} onClose={() => setRoast(null)} />}
      {match && <MatchModal match={match} onClose={() => setMatch(null)} />}
    </div>
  );
}
