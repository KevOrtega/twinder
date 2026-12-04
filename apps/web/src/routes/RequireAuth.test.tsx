import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import type { MeResponse } from '@twinder/shared';
import { useMe } from '../api/me';
import { RequireAuth } from './RequireAuth';

vi.mock('../api/me', () => ({ useMe: vi.fn() }));
const mockedUseMe = vi.mocked(useMe);

function meWith(profileComplete: boolean) {
  return { data: { profileComplete } as MeResponse, isPending: false } as ReturnType<typeof useMe>;
}

function renderAt(url: string) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/" element={<p>landing</p>} />
        <Route element={<RequireAuth />}>
          <Route path="/onboarding" element={<p>onboarding</p>} />
          <Route path="/app" element={<p>mazo</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

test('sends visitors without a session to the landing', () => {
  mockedUseMe.mockReturnValue({ data: null, isPending: false } as ReturnType<typeof useMe>);
  renderAt('/app');
  expect(screen.getByText('landing')).toBeInTheDocument();
});

test('sends incomplete profiles to onboarding', () => {
  mockedUseMe.mockReturnValue(meWith(false));
  renderAt('/app');
  expect(screen.getByText('onboarding')).toBeInTheDocument();
});

test('lets an incomplete profile stay on onboarding', () => {
  mockedUseMe.mockReturnValue(meWith(false));
  renderAt('/onboarding');
  expect(screen.getByText('onboarding')).toBeInTheDocument();
});

test('renders the page for a complete profile', () => {
  mockedUseMe.mockReturnValue(meWith(true));
  renderAt('/app');
  expect(screen.getByText('mazo')).toBeInTheDocument();
});

test('renders nothing while the session is loading', () => {
  mockedUseMe.mockReturnValue({ data: undefined, isPending: true } as ReturnType<typeof useMe>);
  renderAt('/app');
  expect(screen.queryByText('landing')).not.toBeInTheDocument();
  expect(screen.queryByText('mazo')).not.toBeInTheDocument();
});
