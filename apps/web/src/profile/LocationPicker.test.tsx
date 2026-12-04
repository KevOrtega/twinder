import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LocationPicker } from './LocationPicker';

afterEach(() => vi.unstubAllGlobals());

function stubGeolocation(getCurrentPosition: Geolocation['getCurrentPosition']) {
  vi.stubGlobal('navigator', { ...navigator, geolocation: { getCurrentPosition } });
}

test('falls back to the city list when the user denies location', async () => {
  stubGeolocation((_ok, fail) => fail?.({ code: 1 } as GeolocationPositionError));
  const onChange = vi.fn();
  const user = userEvent.setup();
  render(<LocationPicker onChange={onChange} />);
  await user.click(screen.getByRole('button', { name: 'Usar mi ubicación' }));
  await user.selectOptions(await screen.findByLabelText('Elegí tu ciudad'), 'caba');
  expect(onChange).toHaveBeenCalledWith({ cityId: 'caba' });
});

test('sends coordinates when the user shares location', async () => {
  stubGeolocation((ok) => ok({ coords: { latitude: -34.6037, longitude: -58.3816 } } as GeolocationPosition));
  const onChange = vi.fn();
  const user = userEvent.setup();
  render(<LocationPicker onChange={onChange} />);
  await user.click(screen.getByRole('button', { name: 'Usar mi ubicación' }));
  expect(onChange).toHaveBeenCalledWith({ lat: -34.6037, lng: -58.3816 });
});
