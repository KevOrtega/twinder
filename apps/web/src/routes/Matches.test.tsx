import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fetchMatches, unmatch } from '../api/game';
import { block } from '../api/safety';
import { renderWithProviders } from '../test/render';
import { Matches } from './Matches';

vi.mock('../api/game', () => ({ fetchMatches: vi.fn(), unmatch: vi.fn() }));
vi.mock('../api/safety', () => ({ block: vi.fn(), report: vi.fn() }));

const ana = { id: 'm1', userId: 'u-ana', xUsername: 'ana_x', name: 'Ana', photoUrl: null, createdAt: '2026-12-04T00:00:00Z' };

test('roasts an empty list', async () => {
  vi.mocked(fetchMatches).mockResolvedValue([]);
  renderWithProviders(<Matches />);
  expect(
    await screen.findByText('Cero matches. El algoritmo no es, sos vos. (Bueno, a veces es el algoritmo.)'),
  ).toBeInTheDocument();
});

test('links each match to their X profile', async () => {
  vi.mocked(fetchMatches).mockResolvedValue([ana]);
  renderWithProviders(<Matches />);
  expect(await screen.findByRole('link', { name: 'Escribile por DM' })).toHaveAttribute('href', 'https://x.com/ana_x');
  expect(screen.getByText('@ana_x')).toBeInTheDocument();
});

test('unmatches after confirming', async () => {
  vi.mocked(fetchMatches).mockResolvedValueOnce([ana]).mockResolvedValue([]);
  vi.mocked(unmatch).mockResolvedValue(undefined);
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  const user = userEvent.setup();
  renderWithProviders(<Matches />);
  await user.click(await screen.findByRole('button', { name: 'Deshacer match' }));
  expect(unmatch).toHaveBeenCalledWith('m1');
  expect(await screen.findByText(/Cero matches/)).toBeInTheDocument();
});

test('blocks the person behind a match', async () => {
  vi.mocked(fetchMatches).mockResolvedValueOnce([ana]).mockResolvedValue([]);
  vi.mocked(block).mockResolvedValue(undefined);
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  const user = userEvent.setup();
  renderWithProviders(<Matches />);
  await user.click(await screen.findByRole('button', { name: 'Más opciones' }));
  await user.click(screen.getByRole('menuitem', { name: 'Bloquear' }));
  expect(block).toHaveBeenCalledWith('u-ana');
  expect(await screen.findByText(/Cero matches/)).toBeInTheDocument();
});
