import { Link, Navigate, useSearchParams } from 'react-router';
import { useMe } from '../api/me';

export function Landing() {
  const [params] = useSearchParams();
  const loginFailed = params.get('login_error') === '1';
  const { data: me } = useMe();

  if (me?.profileComplete) return <Navigate to="/app" replace />;

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-6 px-4 text-center">
      <img src="/logo.png" alt="Twinder" className="h-32 w-32" />
      <h1 className="text-4xl font-black tracking-tight">Twinder</h1>
      <p className="text-lg text-neutral-600">
        Swipeá gente de X. Acá el algoritmo no te miente: te dice en la cara por qué no matcheás.
      </p>
      {loginFailed && (
        <p role="alert" className="rounded-lg bg-brand-pink/10 px-4 py-2 text-brand-pink">
          X te dejó en visto. Probá de nuevo.
        </p>
      )}
      <a
        href="/api/auth/x"
        className="w-full rounded-full bg-black px-6 py-3 text-lg font-semibold text-white hover:bg-neutral-800"
      >
        Entrar con X
      </a>
      <p className="text-xs text-neutral-500">
        Al entrar aceptás los{' '}
        <Link to="/terminos" className="underline">
          términos
        </Link>{' '}
        y la{' '}
        <Link to="/privacidad" className="underline">
          política de privacidad
        </Link>
        .
      </p>
    </main>
  );
}
