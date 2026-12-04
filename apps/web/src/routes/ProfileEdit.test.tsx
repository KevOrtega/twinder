import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiError } from '../api/client';
import { useMe } from '../api/me';
import { setEloVisibility } from '../api/profile';
import { aMe, renderWithProviders } from '../test/render';
import { ProfileEdit } from './ProfileEdit';

vi.mock('../api/me', async (orig) => ({ ...(await orig<object>()), useMe: vi.fn() }));
vi.mock('../api/profile', () => ({ setEloVisibility: vi.fn(), updateProfile: vi.fn(), logout: vi.fn() }));

beforeEach(() => {
  vi.mocked(useMe).mockReturnValue({ data: aMe({ eloPublic: false }), isPending: false } as ReturnType<typeof useMe>);
});

test('makes the elo public', async () => {
  vi.mocked(setEloVisibility).mockResolvedValueOnce(aMe({ eloPublic: true }));
  const user = userEvent.setup();
  renderWithProviders(<ProfileEdit />);
  await user.click(screen.getByLabelText('Hacer público mi elo'));
  expect(setEloVisibility).toHaveBeenCalledWith(true);
});

test('tells the user when the elo visibility could not be saved', async () => {
  vi.mocked(setEloVisibility).mockRejectedValueOnce(new ApiError(500, {}));
  const user = userEvent.setup();
  renderWithProviders(<ProfileEdit />);
  await user.click(screen.getByLabelText('Hacer público mi elo'));
  expect(await screen.findByText('No pudimos cambiar la visibilidad. Probá de nuevo.')).toBeInTheDocument();
  expect(screen.getByLabelText('Hacer público mi elo')).not.toBeChecked();
});

test('offers to verify new photos when some are still without a tick', () => {
  const photos = [
    { id: 'p1', url: 'https://img/1.webp', position: 1, verified: true },
    { id: 'p2', url: 'https://img/2.webp', position: 2, verified: false },
  ];
  vi.mocked(useMe).mockReturnValue({ data: aMe({ verified: true, photos }), isPending: false } as ReturnType<typeof useMe>);
  renderWithProviders(<ProfileEdit />);
  expect(screen.getByText('✓ Verificado')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Verificar mis fotos nuevas' })).toHaveAttribute('href', '/verificacion');
});
