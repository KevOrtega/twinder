import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { updateProfile } from '../api/profile';
import { aMe, renderWithProviders } from '../test/render';
import { ProfileForm } from './ProfileForm';

vi.mock('../api/profile', () => ({ updateProfile: vi.fn(async () => aMe()) }));
const mockedUpdate = vi.mocked(updateProfile);

beforeEach(() => mockedUpdate.mockClear());

async function fillValid(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('Fecha de nacimiento'), '1995-05-20');
  await user.click(screen.getByRole('radio', { name: 'Varón' }));
  await user.click(screen.getByRole('checkbox', { name: 'Mujer' }));
}

test('blocks someone under 18 without calling the API', async () => {
  const user = userEvent.setup();
  renderWithProviders(<ProfileForm me={aMe()} />);
  await fillValid(user);
  const date = screen.getByLabelText('Fecha de nacimiento');
  await user.clear(date);
  await user.type(date, `${new Date().getFullYear() - 17}-01-01`);
  await user.click(screen.getByRole('button', { name: 'Guardar' }));
  expect(await screen.findByText('Tenés que ser mayor de 18')).toBeInTheDocument();
  expect(mockedUpdate).not.toHaveBeenCalled();
});

test('blocks a minimum age above the maximum', async () => {
  const user = userEvent.setup();
  renderWithProviders(<ProfileForm me={aMe()} />);
  await fillValid(user);
  const min = screen.getByLabelText('Edad mínima');
  const max = screen.getByLabelText('Edad máxima');
  await user.clear(min);
  await user.type(min, '30');
  await user.clear(max);
  await user.type(max, '25');
  await user.click(screen.getByRole('button', { name: 'Guardar' }));
  expect(await screen.findByText('La edad mínima no puede ser mayor que la máxima')).toBeInTheDocument();
  expect(mockedUpdate).not.toHaveBeenCalled();
});

test('requires gender and who they are looking for', async () => {
  const user = userEvent.setup();
  renderWithProviders(<ProfileForm me={aMe()} />);
  await user.type(screen.getByLabelText('Fecha de nacimiento'), '1995-05-20');
  await user.click(screen.getByRole('button', { name: 'Guardar' }));
  expect(await screen.findAllByText('Completá este campo')).toHaveLength(2);
  expect(mockedUpdate).not.toHaveBeenCalled();
});

test('sends a valid profile', async () => {
  const user = userEvent.setup();
  renderWithProviders(<ProfileForm me={aMe()} />);
  await fillValid(user);
  await user.type(screen.getByLabelText(/Bio/), 'hola');
  await user.click(screen.getByRole('button', { name: 'Guardar' }));
  expect(mockedUpdate).toHaveBeenCalledWith({
    birthdate: '1995-05-20',
    gender: 'man',
    interestedIn: ['woman'],
    bio: 'hola',
    maxDistanceKm: 50,
    ageMin: 18,
    ageMax: 99,
  });
});
