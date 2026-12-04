import { CITIES, type ProfileUpdate } from '@twinder/shared';
import { useState } from 'react';

type Location = NonNullable<ProfileUpdate['location']>;

interface Props {
  onChange: (location: Location) => void;
  currentCity?: string | null;
}

export function LocationPicker({ onChange, currentCity }: Props) {
  const [manual, setManual] = useState(false);
  const [locating, setLocating] = useState(false);

  function useMyLocation() {
    if (!navigator.geolocation) {
      setManual(true);
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        onChange({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      },
      () => {
        setLocating(false);
        setManual(true);
      },
      { enableHighAccuracy: false, timeout: 10_000 },
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {currentCity && <p className="text-neutral-600">Ahora estás en {currentCity}.</p>}
      <p className="text-sm text-neutral-500">
        Guardamos tu ubicación aproximada (~1 km). Nadie ve dónde estás, solo a cuántos km.
      </p>
      <button
        type="button"
        onClick={useMyLocation}
        disabled={locating}
        className="rounded-full bg-brand-blue px-6 py-3 font-semibold text-white disabled:opacity-50"
      >
        Usar mi ubicación
      </button>
      {manual ? (
        <label className="flex flex-col gap-1">
          <span className="font-semibold">Elegí tu ciudad</span>
          <select
            defaultValue=""
            onChange={(e) => e.target.value && onChange({ cityId: e.target.value })}
            className="rounded-lg border border-neutral-300 px-3 py-2"
          >
            <option value="" disabled>
              Elegí una
            </option>
            {CITIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <button type="button" onClick={() => setManual(true)} className="text-sm text-neutral-500 underline">
          Prefiero elegir mi ciudad
        </button>
      )}
    </div>
  );
}
