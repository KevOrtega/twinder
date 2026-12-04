import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { Landing } from './Landing';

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
