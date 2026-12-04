import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createShare } from '../api/share';
import { ShareButton } from './ShareButton';

vi.mock('../api/share', () => ({ createShare: vi.fn() }));

function fakeWindow() {
  const w = { location: { href: '' }, close: vi.fn() };
  vi.spyOn(window, 'open').mockReturnValue(w as unknown as Window);
  return w;
}

test('opens the X intent in a window opened on click', async () => {
  const w = fakeWindow();
  vi.mocked(createShare).mockResolvedValue({ id: 'a', url: 'u', intentUrl: 'https://x.com/intent/post?text=hola' });
  const user = userEvent.setup();
  render(<ShareButton input={{ kind: 'roast', roastId: 'bio_empty' }} />);
  await user.click(screen.getByRole('button', { name: 'Compartir en X' }));
  expect(window.open).toHaveBeenCalledWith('', '_blank');
  expect(createShare).toHaveBeenCalledWith({ kind: 'roast', roastId: 'bio_empty' });
  await vi.waitFor(() => expect(w.location.href).toBe('https://x.com/intent/post?text=hola'));
});

test('closes the window and explains when it fails', async () => {
  const w = fakeWindow();
  vi.mocked(createShare).mockRejectedValue(new Error('boom'));
  const user = userEvent.setup();
  render(<ShareButton input={{ kind: 'elo' }} />);
  await user.click(screen.getByRole('button', { name: 'Compartir en X' }));
  expect(await screen.findByText('No pudimos armar el link. Probá de nuevo.')).toBeInTheDocument();
  expect(w.close).toHaveBeenCalled();
});
