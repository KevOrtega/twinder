import type { RoastDto } from '@twinder/shared';

export function RoastToast({ roast, onClose }: { roast: RoastDto; onClose: () => void }) {
  return (
    <div
      role="status"
      className="fixed inset-x-4 bottom-24 z-20 mx-auto max-w-md rounded-2xl bg-black p-4 text-white shadow-xl"
    >
      <p className="text-lg font-bold">{roast.text}</p>
      {roast.tip && <p className="mt-1 text-sm text-neutral-300">{roast.tip}</p>}
      <button
        type="button"
        onClick={onClose}
        className="mt-3 rounded-full bg-brand-pink px-4 py-1.5 text-sm font-semibold"
      >
        Ok, me la banco
      </button>
    </div>
  );
}
