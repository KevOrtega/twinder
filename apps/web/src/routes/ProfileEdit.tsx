import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { ME_KEY, useMe } from '../api/me';
import { logout, setEloVisibility, updateProfile } from '../api/profile';
import { LocationPicker } from '../profile/LocationPicker';
import { PhotoManager } from '../profile/PhotoManager';
import { ProfileForm } from '../profile/ProfileForm';
import { useSaveMe } from '../profile/useSaveMe';

export function ProfileEdit() {
  const { data: me } = useMe();
  const saveMe = useSaveMe();
  const client = useQueryClient();
  const navigate = useNavigate();
  const [saved, setSaved] = useState(false);
  const [eloPublic, setEloPublic] = useState(me?.eloPublic ?? false);
  const [error, setError] = useState<string | null>(null);

  if (!me) return null;

  async function toggleElo(next: boolean) {
    setError(null);
    setEloPublic(next); // optimistic
    try {
      saveMe(await setEloVisibility(next));
    } catch {
      setEloPublic(!next);
      setError('No pudimos cambiar la visibilidad. Probá de nuevo.');
    }
  }

  async function saveLocation(location: Parameters<typeof updateProfile>[0]['location']) {
    setError(null);
    try {
      saveMe(await updateProfile({ location }));
    } catch {
      setError('No pudimos guardar tu ubicación. Probá de nuevo.');
    }
  }

  return (
    <div className="flex flex-col gap-8 py-4">
      <h1 className="text-2xl font-black">Tu perfil</h1>
      {me.verified ? (
        <div className="flex flex-wrap items-baseline gap-3">
          <p className="font-semibold text-brand-blue">✓ Verificado</p>
          {me.photos.some((p) => !p.verified) && (
            <Link to="/verificacion" className="text-sm font-semibold text-brand-blue underline">
              Verificar mis fotos nuevas
            </Link>
          )}
        </div>
      ) : (
        <Link to="/verificacion" className="font-semibold text-brand-blue underline">
          Verificarme con una selfie
        </Link>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-bold">Fotos</h2>
        <PhotoManager me={me} />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-bold">Datos</h2>
        <ProfileForm me={me} onSaved={() => setSaved(true)} />
        {saved && <p className="text-sm text-neutral-600">Guardado.</p>}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-bold">Ubicación</h2>
        <LocationPicker currentCity={me.city} onChange={saveLocation} />
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-bold">Tu elo: {me.elo}</h2>
        <label className="flex items-center gap-3">
          <input type="checkbox" checked={eloPublic} onChange={(e) => toggleElo(e.target.checked)} />
          Hacer público mi elo
        </label>
        <p className="text-sm text-neutral-500">Si lo mostrás, bancátela.</p>
      </section>

      {error && (
        <p role="alert" className="text-sm text-brand-pink">
          {error}
        </p>
      )}

      <button
        type="button"
        onClick={async () => {
          await logout();
          client.setQueryData(ME_KEY, null);
          navigate('/', { replace: true });
        }}
        className="self-start text-sm text-neutral-500 underline"
      >
        Cerrar sesión
      </button>
    </div>
  );
}
