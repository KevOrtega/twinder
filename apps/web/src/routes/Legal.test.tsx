import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { useMe } from '../api/me';
import { Landing } from './Landing';
import { Privacy } from './Privacy';
import { Terms } from './Terms';

vi.mock('../api/me', () => ({ useMe: vi.fn() }));

const inRouter = (ui: React.ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>);

test('the privacy policy covers the selfie and the data protection law', () => {
  inRouter(<Privacy />);
  expect(screen.getByRole('heading', { level: 1, name: 'Política de privacidad' })).toBeInTheDocument();
  expect(document.body).toHaveTextContent(/dato biométrico/);
  expect(document.body).toHaveTextContent(/25\.326/);
  expect(document.body).toHaveTextContent(/se borra/);
});

test('both pages say they are a draft pending legal review', () => {
  inRouter(<Privacy />);
  expect(screen.getByText('Borrador: pendiente de revisión legal')).toBeInTheDocument();
  inRouter(<Terms />);
  expect(screen.getAllByText('Borrador: pendiente de revisión legal')).toHaveLength(2);
  expect(screen.getByRole('heading', { level: 1, name: 'Términos y condiciones' })).toBeInTheDocument();
});

test('the landing links to both pages', () => {
  vi.mocked(useMe).mockReturnValue({ data: null, isPending: false } as ReturnType<typeof useMe>);
  inRouter(<Landing />);
  expect(screen.getByRole('link', { name: 'términos' })).toHaveAttribute('href', '/terminos');
  expect(screen.getByRole('link', { name: 'política de privacidad' })).toHaveAttribute('href', '/privacidad');
});
