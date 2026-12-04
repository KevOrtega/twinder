import type { DeckCard } from '@twinder/shared';
import { useRef, useState, type PointerEvent } from 'react';

/** How far (px) a drag has to go to count as a swipe. */
export const DRAG_THRESHOLD = 100;

export function SwipeCard({ card, onSwipe }: { card: DeckCard; onSwipe: (d: 'like' | 'pass') => void }) {
  const [photo, setPhoto] = useState(0);
  const [dx, setDx] = useState(0);
  const start = useRef<number | null>(null);

  const onPointerDown = (e: PointerEvent) => {
    start.current = e.clientX;
  };
  const onPointerMove = (e: PointerEvent) => {
    if (start.current !== null) setDx(e.clientX - start.current);
  };
  const onPointerUp = () => {
    if (Math.abs(dx) > DRAG_THRESHOLD) onSwipe(dx > 0 ? 'like' : 'pass');
    start.current = null;
    setDx(0);
  };

  return (
    <article
      className="relative aspect-[3/4] w-full touch-pan-y select-none overflow-hidden rounded-3xl bg-neutral-200 shadow-lg"
      style={{ transform: `translateX(${dx}px) rotate(${dx / 20}deg)` }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      {card.photos[photo] && (
        <img src={card.photos[photo].url} alt="" draggable={false} className="h-full w-full object-cover" />
      )}
      {card.photos[photo]?.verified && (
        <span
          aria-label="Foto verificada"
          className="absolute top-4 right-3 rounded-full bg-brand-blue px-2 py-0.5 text-xs font-bold text-white"
        >
          ✓ foto real
        </span>
      )}
      {card.photos.length > 1 && (
        <>
          <div className="absolute inset-x-2 top-2 flex gap-1">
            {card.photos.map((p, i) => (
              <span key={p.url} className={`h-1 flex-1 rounded-full ${i === photo ? 'bg-white' : 'bg-white/40'}`} />
            ))}
          </div>
          <button
            type="button"
            aria-label="Foto anterior"
            className="absolute inset-y-0 left-0 w-1/3"
            onClick={() => setPhoto((p) => Math.max(0, p - 1))}
          />
          <button
            type="button"
            aria-label="Foto siguiente"
            className="absolute inset-y-0 right-0 w-1/3"
            onClick={() => setPhoto((p) => Math.min(card.photos.length - 1, p + 1))}
          />
        </>
      )}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-4 text-white">
        <h2 className="text-2xl font-bold">
          {card.name}, {card.age}
          {card.verified && (
            <span aria-label="Verificado" className="ml-2 text-brand-blue">
              ✓
            </span>
          )}
        </h2>
        <p className="text-sm text-neutral-200">a {card.distanceKm} km</p>
        {card.elo !== null && <p className="text-sm font-semibold">elo {card.elo}</p>}
        {card.bio && <p className="mt-1 line-clamp-3 text-sm">{card.bio}</p>}
      </div>
    </article>
  );
}
