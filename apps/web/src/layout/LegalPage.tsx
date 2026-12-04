import type { ReactNode } from 'react';
import { Link } from 'react-router';

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-4 px-4 py-8 text-neutral-800 [&_h2]:mt-4 [&_h2]:text-lg [&_h2]:font-bold [&_li]:ml-5 [&_li]:list-disc">
      <Link to="/" className="text-sm text-brand-blue underline">
        ← Volver
      </Link>
      <p role="note" className="rounded-lg bg-amber-100 px-3 py-2 text-sm font-semibold text-amber-900">
        Borrador: pendiente de revisión legal
      </p>
      <h1 className="text-3xl font-black">{title}</h1>
      <p className="text-sm text-neutral-500">Última actualización: {updated}</p>
      {children}
    </main>
  );
}
