import { screen } from '@testing-library/react';
import type { EloResponse } from '@twinder/shared';
import { fetchElo } from '../api/game';
import { renderWithProviders } from '../test/render';
import { Elo } from './Elo';

vi.mock('../api/game', () => ({ fetchElo: vi.fn() }));

function anElo(over: Partial<EloResponse> = {}): EloResponse {
  return {
    elo: 1012,
    isPublic: false,
    history: [{ at: '2026-12-04T10:00:00Z', delta: 12, eloAfter: 1012, reason: 'like_received', counterpartElo: 1340 }],
    selectivity: { likeRate: 0.82, swipes: 50, penalized: false },
    roasts: [],
    ...over,
  };
}

test('shows the elo, its history and the like rate', async () => {
  vi.mocked(fetchElo).mockResolvedValue(anElo());
  renderWithProviders(<Elo />);
  expect(await screen.findByText('1012')).toBeInTheDocument();
  expect(screen.getByText('Alguien con elo 1340 te dio like: +12')).toBeInTheDocument();
  expect(screen.getByText('Diste like al 82% de tus últimos 50 swipes')).toBeInTheDocument();
  expect(screen.queryByText('Te estamos mostrando menos')).not.toBeInTheDocument();
});

test('says when the selectivity penalty is on', async () => {
  vi.mocked(fetchElo).mockResolvedValue(anElo({ selectivity: { likeRate: 0.9, swipes: 50, penalized: true } }));
  renderWithProviders(<Elo />);
  expect(await screen.findByText(/Te estamos mostrando menos/)).toBeInTheDocument();
});

test('shows profile roasts with their tips', async () => {
  vi.mocked(fetchElo).mockResolvedValue(
    anElo({ roasts: [{ id: 'bio_empty', text: 'bio en blanco, aura en negativo', tip: 'Escribí algo.', shareable: true }] }),
  );
  renderWithProviders(<Elo />);
  expect(await screen.findByText('bio en blanco, aura en negativo')).toBeInTheDocument();
  expect(screen.getByText('Escribí algo.')).toBeInTheDocument();
});

test('explains how it works using the real constants', async () => {
  vi.mocked(fetchElo).mockResolvedValue(anElo());
  renderWithProviders(<Elo />);
  const how = await screen.findByRole('region', { name: 'Cómo funciona' });
  expect(how).toHaveTextContent('32');
  expect(how).toHaveTextContent('80%');
});
