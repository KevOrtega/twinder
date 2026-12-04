import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { useMe } from '../api/me';
import { aMe } from '../test/render';
import { Landing } from './Landing';

vi.mock('../api/me', () => ({ useMe: vi.fn() }));

beforeEach(() => {
  vi.mocked(useMe).mockReturnValue({ data: null, isPending: false } as ReturnType<typeof useMe>);
});

function renderAt(url: string) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <Landing />
    </MemoryRouter>,
  );
}

test('shows the logo and the X login link', () => {
  renderAt('/');
  expect(screen.getByRole('img', { name: 'Twinder' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Entrar con X' })).toHaveAttribute('href', '/api/auth/x');
});

test('explains a failed login', () => {
  renderAt('/?login_error=1');
  expect(screen.getByText('X te dejó en visto. Probá de nuevo.')).toBeInTheDocument();
});

test('says nothing about errors on a normal visit', () => {
  renderAt('/');
  expect(screen.queryByText(/te dejó en visto/)).not.toBeInTheDocument();
});

test('sends a logged-in user with a complete profile to the app', async () => {
  vi.mocked(useMe).mockReturnValue({ data: aMe({ profileComplete: true }), isPending: false } as ReturnType<typeof useMe>);
  render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/app" element={<p>mazo</p>} />
      </Routes>
    </MemoryRouter>,
  );
  expect(screen.getByText('mazo')).toBeInTheDocument();
});
