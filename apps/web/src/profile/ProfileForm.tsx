import { GENDERS, profileUpdateSchema, type Gender, type MeResponse } from '@twinder/shared';
import { useState, type FormEvent } from 'react';
import { updateProfile } from '../api/profile';
import { GENDER_LABELS } from './labels';
import { useSaveMe } from './useSaveMe';

const REQUIRED = 'Completá este campo';

interface Props {
  me: MeResponse;
  submitLabel?: string;
  onSaved?: (me: MeResponse) => void;
}

export function ProfileForm({ me, submitLabel = 'Guardar', onSaved }: Props) {
  const saveMe = useSaveMe();
  const [birthdate, setBirthdate] = useState(me.birthdate ?? '');
  const [gender, setGender] = useState<Gender | null>(me.gender);
  const [interestedIn, setInterestedIn] = useState<Gender[]>(me.interestedIn);
  const [bio, setBio] = useState(me.bio ?? '');
  const [maxDistanceKm, setMaxDistanceKm] = useState(me.maxDistanceKm);
  const [ageMin, setAgeMin] = useState(me.ageMin);
  const [ageMax, setAgeMax] = useState(me.ageMax);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  function toggleInterest(g: Gender) {
    setInterestedIn((cur) => (cur.includes(g) ? cur.filter((x) => x !== g) : [...cur, g]));
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!birthdate) next.birthdate = REQUIRED;
    if (!gender) next.gender = REQUIRED;
    if (interestedIn.length === 0) next.interestedIn = REQUIRED;

    const payload = { birthdate, gender, interestedIn, bio, maxDistanceKm, ageMin, ageMax };
    const parsed = profileUpdateSchema.safeParse(payload);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = String(issue.path[0]);
        next[field] ??= issue.message;
      }
    }
    setErrors(next);
    if (Object.keys(next).length > 0 || !parsed.success) return;

    setSaving(true);
    setFailed(false);
    try {
      const saved = await updateProfile(parsed.data);
      saveMe(saved);
      onSaved?.(saved);
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  const fieldError = (name: string) =>
    errors[name] ? <p className="text-sm text-brand-pink">{errors[name]}</p> : null;

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      <label className="flex flex-col gap-1">
        <span className="font-semibold">Fecha de nacimiento</span>
        <input
          type="date"
          value={birthdate}
          onChange={(e) => setBirthdate(e.target.value)}
          className="rounded-lg border border-neutral-300 px-3 py-2"
        />
        {fieldError('birthdate')}
      </label>

      <fieldset className="flex flex-col gap-2">
        <legend className="font-semibold">Soy</legend>
        <div className="flex flex-wrap gap-3">
          {GENDERS.map((g) => (
            <label key={g} className="flex items-center gap-2">
              <input type="radio" name="gender" checked={gender === g} onChange={() => setGender(g)} />
              {GENDER_LABELS[g]}
            </label>
          ))}
        </div>
        {fieldError('gender')}
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="font-semibold">Busco</legend>
        <div className="flex flex-wrap gap-3">
          {GENDERS.map((g) => (
            <label key={g} className="flex items-center gap-2">
              <input type="checkbox" checked={interestedIn.includes(g)} onChange={() => toggleInterest(g)} />
              {GENDER_LABELS[g]}
            </label>
          ))}
        </div>
        {fieldError('interestedIn')}
      </fieldset>

      <label className="flex flex-col gap-1">
        <span className="font-semibold">Bio</span>
        <textarea
          value={bio}
          maxLength={500}
          rows={4}
          onChange={(e) => setBio(e.target.value)}
          placeholder="Algo mejor que 'soy de pocas palabras'"
          className="rounded-lg border border-neutral-300 px-3 py-2"
        />
        <span className="self-end text-xs text-neutral-500">{bio.length}/500</span>
        {fieldError('bio')}
      </label>

      <label className="flex flex-col gap-1">
        <span className="font-semibold">Distancia máxima (km)</span>
        <input
          type="number"
          min={1}
          max={160}
          value={maxDistanceKm}
          onChange={(e) => setMaxDistanceKm(Number(e.target.value))}
          className="rounded-lg border border-neutral-300 px-3 py-2"
        />
        {fieldError('maxDistanceKm')}
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1">
          <span className="font-semibold">Edad mínima</span>
          <input
            type="number"
            min={18}
            max={99}
            value={ageMin}
            onChange={(e) => setAgeMin(Number(e.target.value))}
            className="rounded-lg border border-neutral-300 px-3 py-2"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-semibold">Edad máxima</span>
          <input
            type="number"
            min={18}
            max={99}
            value={ageMax}
            onChange={(e) => setAgeMax(Number(e.target.value))}
            className="rounded-lg border border-neutral-300 px-3 py-2"
          />
        </label>
      </div>
      {fieldError('ageMin') ?? fieldError('ageMax')}

      {failed && <p className="text-sm text-brand-pink">No pudimos guardar. Probá de nuevo.</p>}
      <button
        type="submit"
        disabled={saving}
        className="rounded-full bg-brand-blue px-6 py-3 font-semibold text-white disabled:opacity-50"
      >
        {submitLabel}
      </button>
    </form>
  );
}
