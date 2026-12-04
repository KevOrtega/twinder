import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiError } from '../api/client';
import { verify } from '../api/profile';
import { renderWithProviders } from '../test/render';
import { Verification } from './Verification';

vi.mock('../api/profile', () => ({ verify: vi.fn() }));

const selfie = new File(['x'], 'selfie.jpg', { type: 'image/jpeg' });

async function attempt(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('checkbox', { name: /Acepto que Twinder compare esta selfie/ }));
  await user.upload(await screen.findByLabelText('Subir selfie'), selfie);
  await user.click(screen.getByRole('button', { name: 'Verificarme' }));
}

test('keeps the button disabled until the consent is given', async () => {
  const user = userEvent.setup();
  renderWithProviders(<Verification />);
  await user.upload(await screen.findByLabelText('Subir selfie'), selfie);
  expect(screen.getByRole('button', { name: 'Verificarme' })).toBeDisabled();
  expect(screen.getByRole('link', { name: 'política de privacidad' })).toHaveAttribute('href', '/privacidad');
});

test('celebrates a match with the number of verified photos', async () => {
  vi.mocked(verify).mockResolvedValue({ verified: true, result: 'match', attemptsLeft: 4, verifiedPhotoIds: ['a', 'b'] });
  const user = userEvent.setup();
  renderWithProviders(<Verification />);
  await attempt(user);
  expect(verify).toHaveBeenCalledWith(selfie);
  expect(await screen.findByText('Listo: verificamos 2 fotos. Catfish descartado.')).toBeInTheDocument();
});

test('uses the singular for one photo', async () => {
  vi.mocked(verify).mockResolvedValue({ verified: true, result: 'match', attemptsLeft: 4, verifiedPhotoIds: ['a'] });
  const user = userEvent.setup();
  renderWithProviders(<Verification />);
  await attempt(user);
  expect(await screen.findByText('Listo: verificamos 1 foto. Catfish descartado.')).toBeInTheDocument();
});

test('explains that every photo already has its tick', async () => {
  vi.mocked(verify).mockRejectedValue(new ApiError(409, { error: 'nothing_to_verify' }));
  const user = userEvent.setup();
  renderWithProviders(<Verification />);
  await attempt(user);
  expect(await screen.findByText('Todas tus fotos ya tienen la tilde.')).toBeInTheDocument();
});

test('tells the attempts left after a mismatch', async () => {
  vi.mocked(verify).mockResolvedValue({ verified: false, result: 'no_match', attemptsLeft: 3, verifiedPhotoIds: [] });
  const user = userEvent.setup();
  renderWithProviders(<Verification />);
  await attempt(user);
  expect(await screen.findByText('No te pareciste a tus fotos. Te quedan 3 intentos.')).toBeInTheDocument();
});

test('explains the daily limit', async () => {
  vi.mocked(verify).mockRejectedValue(new ApiError(429, { error: 'too_many_attempts' }));
  const user = userEvent.setup();
  renderWithProviders(<Verification />);
  await attempt(user);
  expect(await screen.findByText('Llegaste al límite de intentos. Probá mañana.')).toBeInTheDocument();
});

test('explains when verification is not available', async () => {
  vi.mocked(verify).mockRejectedValue(new ApiError(503, { error: 'verification_unavailable' }));
  const user = userEvent.setup();
  renderWithProviders(<Verification />);
  await attempt(user);
  expect(await screen.findByText('La verificación no está disponible todavía.')).toBeInTheDocument();
});
