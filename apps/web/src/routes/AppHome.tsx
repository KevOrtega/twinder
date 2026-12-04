import { Link } from 'react-router';

export function AppHome() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
      <p className="text-neutral-600">Acá va el mazo. Todavía lo estamos barajando.</p>
      <Link to="/perfil" className="font-semibold text-brand-blue underline">
        Editar mi perfil
      </Link>
    </main>
  );
}
