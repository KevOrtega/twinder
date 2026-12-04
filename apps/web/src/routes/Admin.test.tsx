import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router';
import type { AdminReportDto } from '@twinder/shared';
import { fetchReports, resolveReport } from '../api/admin';
import { useMe } from '../api/me';
import { aMe } from '../test/render';
import { Admin } from './Admin';

vi.mock('../api/admin', () => ({ fetchReports: vi.fn(), resolveReport: vi.fn() }));
vi.mock('../api/me', () => ({ useMe: vi.fn() }));

const aReport: AdminReportDto = {
  id: 'r1',
  reason: 'fake_profile',
  comment: 'fotos robadas',
  createdAt: '2026-12-04T00:00:00Z',
  reporter: { id: 'u1', xUsername: 'kev' },
  reported: {
    id: 'u2',
    xUsername: 'ana_x',
    xName: 'Ana',
    bio: null,
    status: 'active',
    openReports: 2,
    photos: [{ id: 'p1', url: 'https://img/1.webp', moderationStatus: 'approved' }],
  },
};

function renderAdmin(role: 'admin' | 'user') {
  vi.mocked(useMe).mockReturnValue({ data: aMe({ role, profileComplete: true }), isPending: false } as ReturnType<typeof useMe>);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/admin']}>
        <Routes>
          <Route path="/admin" element={<Admin />} />
          <Route path="/app" element={<p>mazo</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.mocked(fetchReports).mockReset().mockResolvedValue([aReport]);
  vi.mocked(resolveReport).mockReset().mockResolvedValue(undefined);
});

test('sends non-admins back to the deck', () => {
  renderAdmin('user');
  expect(screen.getByText('mazo')).toBeInTheDocument();
  expect(fetchReports).not.toHaveBeenCalled();
});

test('shows the report with reason, comment and the people involved', async () => {
  renderAdmin('admin');
  expect(await screen.findByText('Perfil falso')).toBeInTheDocument();
  expect(screen.getByText('fotos robadas')).toBeInTheDocument();
  expect(screen.getByText(/@ana_x/)).toBeInTheDocument();
  expect(screen.getByText(/@kev/)).toBeInTheDocument();
});

test('dismisses a report', async () => {
  const user = userEvent.setup();
  renderAdmin('admin');
  await user.click(await screen.findByRole('button', { name: 'Desestimar' }));
  expect(resolveReport).toHaveBeenCalledWith('r1', { action: 'dismiss' });
});

test('hides a photo', async () => {
  const user = userEvent.setup();
  renderAdmin('admin');
  await user.click(await screen.findByRole('button', { name: 'Ocultar foto 1' }));
  expect(resolveReport).toHaveBeenCalledWith('r1', { action: 'hide_photo', photoId: 'p1' });
});

test('suspends after confirming', async () => {
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  const user = userEvent.setup();
  renderAdmin('admin');
  await user.click(await screen.findByRole('button', { name: 'Suspender' }));
  expect(resolveReport).toHaveBeenCalledWith('r1', { action: 'suspend' });
});

test('says when there is nothing to moderate', async () => {
  vi.mocked(fetchReports).mockResolvedValue([]);
  renderAdmin('admin');
  expect(await screen.findByText('Nada que moderar. Raro.')).toBeInTheDocument();
});
