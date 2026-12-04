import type { MatchDto } from '@twinder/shared';

export function MatchModal({ match, onClose }: { match: MatchDto; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/70 px-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="match-title"
        className="w-full max-w-sm rounded-3xl bg-white p-6 text-center"
      >
        <h2 id="match-title" className="text-4xl font-black text-brand-pink">
          ¡Match!
        </h2>
        {match.photoUrl && (
          <img src={match.photoUrl} alt="" className="mx-auto mt-4 h-32 w-32 rounded-full object-cover" />
        )}
        <p className="mt-3 text-lg">
          Vos y <strong>{match.name}</strong> se gustaron. Ahora es en X:{' '}
          <span className="font-semibold">@{match.xUsername}</span>
        </p>
        <a
          href={`https://x.com/${match.xUsername}`}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-5 block rounded-full bg-black px-6 py-3 font-semibold text-white"
        >
          Escribile por DM
        </a>
        <button type="button" onClick={onClose} className="mt-3 text-neutral-600 underline">
          Seguir swipeando
        </button>
      </div>
    </div>
  );
}
