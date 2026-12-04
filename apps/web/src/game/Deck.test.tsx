import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { DeckCard, DeckResponse } from '@twinder/shared';
import { fetchDeck, swipe } from '../api/game';
import { block } from '../api/safety';
import { renderWithProviders } from '../test/render';
import { Deck } from './Deck';

vi.mock('../api/game', () => ({ fetchDeck: vi.fn(), swipe: vi.fn() }));
vi.mock('../api/safety', () => ({ block: vi.fn(), report: vi.fn() }));

function aCard(over: Partial<DeckCard> = {}): DeckCard {
  return {
    id: 'c1',
    name: 'Ana',
    age: 25,
    bio: 'me gusta el mate',
    distanceKm: 3,
    photos: [
      { url: 'https://img/1.webp', verified: true },
      { url: 'https://img/2.webp', verified: false },
    ],
    verified: false,
    elo: null,
    ...over,
  };
}

const deck = (cards: DeckCard[], roast: DeckResponse['roast'] = null): DeckResponse => ({ cards, roast });

beforeEach(() => {
  vi.mocked(fetchDeck).mockReset();
  vi.mocked(swipe).mockReset();
  vi.mocked(swipe).mockResolvedValue({ match: null, roast: null });
});

test('shows the top card with name, age and distance', async () => {
  vi.mocked(fetchDeck).mockResolvedValue(deck([aCard()]));
  renderWithProviders(<Deck />);
  expect(await screen.findByText('Ana, 25')).toBeInTheDocument();
  expect(screen.getByText('a 3 km')).toBeInTheDocument();
  expect(screen.queryByText(/@/)).not.toBeInTheDocument();
});

test('likes with the button and moves to the next card', async () => {
  vi.mocked(fetchDeck).mockResolvedValueOnce(deck([aCard(), aCard({ id: 'c2', name: 'Bea' })])).mockResolvedValue(deck([]));
  const user = userEvent.setup();
  renderWithProviders(<Deck />);
  await screen.findByText('Ana, 25');
  await user.click(screen.getByRole('button', { name: 'Me gusta' }));
  expect(swipe).toHaveBeenCalledWith('c1', 'like');
  expect(await screen.findByText('Bea, 25')).toBeInTheDocument();
});

test('passes with the left arrow', async () => {
  vi.mocked(fetchDeck).mockResolvedValue(deck([aCard()]));
  const user = userEvent.setup();
  renderWithProviders(<Deck />);
  await screen.findByText('Ana, 25');
  await user.keyboard('{ArrowLeft}');
  expect(swipe).toHaveBeenCalledWith('c1', 'pass');
});

test('celebrates a match with a link to the X profile', async () => {
  vi.mocked(fetchDeck).mockResolvedValue(deck([aCard()]));
  vi.mocked(swipe).mockResolvedValue({
    match: { id: 'm1', userId: 'c1', xUsername: 'ana_x', name: 'Ana', photoUrl: null, createdAt: '2026-12-04T00:00:00Z' },
    roast: null,
  });
  const user = userEvent.setup();
  renderWithProviders(<Deck />);
  await screen.findByText('Ana, 25');
  await user.click(screen.getByRole('button', { name: 'Me gusta' }));
  expect(await screen.findByText('¡Match!')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Escribile por DM' })).toHaveAttribute('href', 'https://x.com/ana_x');
});

test('shows the roast that comes with a swipe', async () => {
  vi.mocked(fetchDeck).mockResolvedValue(deck([aCard()]));
  vi.mocked(swipe).mockResolvedValue({
    match: null,
    roast: { id: 'like_rate_high', text: 'ahhh, cualquier cosa te viene bien, mogul', tip: 'Sé selectivo.', shareable: true },
  });
  const user = userEvent.setup();
  renderWithProviders(<Deck />);
  await screen.findByText('Ana, 25');
  await user.click(screen.getByRole('button', { name: 'Me gusta' }));
  expect(await screen.findByText('ahhh, cualquier cosa te viene bien, mogul')).toBeInTheDocument();
});

test('roasts an empty deck', async () => {
  vi.mocked(fetchDeck).mockResolvedValue(
    deck([], { id: 'deck_empty', text: 'te swipeaste a toda la zona. Tocá pasto.', tip: null, shareable: true }),
  );
  renderWithProviders(<Deck />);
  expect(await screen.findByText('te swipeaste a toda la zona. Tocá pasto.')).toBeInTheDocument();
});

test('puts the card back and explains when the swipe fails', async () => {
  vi.mocked(fetchDeck).mockResolvedValue(deck([aCard()]));
  vi.mocked(swipe).mockRejectedValue(new Error('boom'));
  const user = userEvent.setup();
  renderWithProviders(<Deck />);
  await screen.findByText('Ana, 25');
  await user.click(screen.getByRole('button', { name: 'Pasar' }));
  expect(await screen.findByText('No pudimos registrar el swipe. Probá de nuevo.')).toBeInTheDocument();
  expect(screen.getByText('Ana, 25')).toBeInTheDocument();
});

test('blocks from the card and moves on', async () => {
  vi.mocked(fetchDeck).mockResolvedValueOnce(deck([aCard(), aCard({ id: 'c2', name: 'Bea' })])).mockResolvedValue(deck([]));
  vi.mocked(block).mockResolvedValue(undefined);
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  const user = userEvent.setup();
  renderWithProviders(<Deck />);
  await screen.findByText('Ana, 25');
  await user.click(screen.getByRole('button', { name: 'Más opciones' }));
  await user.click(screen.getByRole('menuitem', { name: 'Bloquear' }));
  expect(block).toHaveBeenCalledWith('c1');
  expect(await screen.findByText('Bea, 25')).toBeInTheDocument();
  expect(swipe).not.toHaveBeenCalled();
});

test('marks the verified photo while it is on screen', async () => {
  vi.mocked(fetchDeck).mockResolvedValue(deck([aCard({ verified: true })]));
  const user = userEvent.setup();
  renderWithProviders(<Deck />);
  expect(await screen.findByLabelText('Foto verificada')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Foto siguiente' }));
  expect(screen.queryByLabelText('Foto verificada')).not.toBeInTheDocument();
});
