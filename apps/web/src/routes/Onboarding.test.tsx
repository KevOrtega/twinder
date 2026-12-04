import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useMe } from '../api/me';
import { aMe, renderWithProviders } from '../test/render';
import { Onboarding } from './Onboarding';

vi.mock('../api/me', async (orig) => ({ ...(await orig<object>()), useMe: vi.fn() }));
vi.mock('../api/profile', () => ({ updateProfile: vi.fn(async () => aMe({ gender: 'man' })) }));

test('walks from the data step to photos, which needs at least one photo', async () => {
  vi.mocked(useMe).mockReturnValue({ data: aMe(), isPending: false } as ReturnType<typeof useMe>);
  const user = userEvent.setup();
  renderWithProviders(<Onboarding />);
  expect(screen.getByText('Paso 1 de 3')).toBeInTheDocument();
  await user.type(screen.getByLabelText('Fecha de nacimiento'), '1995-05-20');
  await user.click(screen.getByRole('radio', { name: 'Varón' }));
  await user.click(screen.getByRole('checkbox', { name: 'Mujer' }));
  await user.click(screen.getByRole('button', { name: 'Seguir' }));
  expect(await screen.findByText('Paso 2 de 3')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Seguir' })).toBeDisabled();
});
