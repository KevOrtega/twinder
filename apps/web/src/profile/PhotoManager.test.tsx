import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiError } from '../api/client';
import { deletePhoto, uploadPhoto } from '../api/profile';
import { aMe, renderWithProviders } from '../test/render';
import { PhotoManager } from './PhotoManager';

vi.mock('../api/profile', () => ({
  deletePhoto: vi.fn(),
  uploadPhoto: vi.fn(),
  importXPhoto: vi.fn(),
  reorderPhotos: vi.fn(),
}));

const onePhoto = aMe({ photos: [{ id: 'p1', url: 'https://img/p1.webp', position: 1, verified: false }], profileComplete: true });

test('shows the tick only on verified photos', () => {
  const me = aMe({
    photos: [
      { id: 'p1', url: 'https://img/p1.webp', position: 1, verified: true },
      { id: 'p2', url: 'https://img/p2.webp', position: 2, verified: false },
    ],
  });
  renderWithProviders(<PhotoManager me={me} />);
  expect(screen.getByLabelText('Foto 1 verificada')).toBeInTheDocument();
  expect(screen.queryByLabelText('Foto 2 verificada')).not.toBeInTheDocument();
});

test('explains why the last photo cannot be deleted', async () => {
  vi.mocked(deletePhoto).mockRejectedValueOnce(new ApiError(409, { error: 'last_photo' }));
  const user = userEvent.setup();
  renderWithProviders(<PhotoManager me={onePhoto} />);
  await user.click(screen.getByRole('button', { name: 'Borrar foto 1' }));
  expect(await screen.findByText('Sin fotos no hay match. Subí otra antes de borrar esta.')).toBeInTheDocument();
});

test('explains a file that is not an image', async () => {
  vi.mocked(uploadPhoto).mockRejectedValueOnce(new ApiError(415, { error: 'unsupported_type' }));
  const user = userEvent.setup();
  renderWithProviders(<PhotoManager me={aMe()} />);
  await user.upload(screen.getByLabelText('Subir foto'), new File(['x'], 'a.jpg', { type: 'image/jpeg' }));
  expect(await screen.findByText('Eso no es una foto. Subí JPG, PNG o WebP.')).toBeInTheDocument();
});

test('shows six slots', () => {
  renderWithProviders(<PhotoManager me={onePhoto} />);
  expect(screen.getAllByTestId('photo-slot')).toHaveLength(6);
});
