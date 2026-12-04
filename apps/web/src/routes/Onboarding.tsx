import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useMe } from '../api/me';
import { updateProfile } from '../api/profile';
import { LocationPicker } from '../profile/LocationPicker';
import { PhotoManager } from '../profile/PhotoManager';
import { ProfileForm } from '../profile/ProfileForm';
import { useSaveMe } from '../profile/useSaveMe';

const TITLES = ['Contanos de vos', 'Tus fotos', '¿Dónde andás?'];

export function Onboarding() {
  const { data: me } = useMe();
  const saveMe = useSaveMe();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);

  if (!me) return null;

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-6 px-4 py-8">
      <header className="flex flex-col gap-1">
        <p className="text-sm text-neutral-500">Paso {step + 1} de 3</p>
        <h1 className="text-2xl font-black">{TITLES[step]}</h1>
      </header>

      {step === 0 && <ProfileForm me={me} submitLabel="Seguir" onSaved={() => setStep(1)} />}

      {step === 1 && (
        <>
          <p className="text-neutral-600">Mínimo una. Con lentes de sol en todas no cuenta como misterio.</p>
          <PhotoManager me={me} />
          <button
            type="button"
            disabled={me.photos.length === 0}
            onClick={() => setStep(2)}
            className="rounded-full bg-black px-6 py-3 font-semibold text-white disabled:opacity-40"
          >
            Seguir
          </button>
        </>
      )}

      {step === 2 && (
        <>
          <LocationPicker
            onChange={async (location) => {
              setError(null);
              try {
                saveMe(await updateProfile({ location }));
                navigate('/app', { replace: true });
              } catch {
                setError('No pudimos guardar tu ubicación. Probá de nuevo.');
              }
            }}
          />
          {error && (
            <p role="alert" className="text-sm text-brand-pink">
              {error}
            </p>
          )}
        </>
      )}
    </main>
  );
}
