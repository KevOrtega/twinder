import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RoastToast } from './RoastToast';

test('shows the roast with its tip and closes it', async () => {
  const onClose = vi.fn();
  const user = userEvent.setup();
  render(
    <RoastToast
      roast={{ id: 'bio_empty', text: 'bio en blanco, aura en negativo', tip: 'Escribí algo.', shareable: true }}
      onClose={onClose}
    />,
  );
  expect(screen.getByText('bio en blanco, aura en negativo')).toBeInTheDocument();
  expect(screen.getByText('Escribí algo.')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Ok, me la banco' }));
  expect(onClose).toHaveBeenCalled();
});

test('offers sharing only for shareable roasts', () => {
  const { rerender } = render(
    <RoastToast roast={{ id: 'bio_empty', text: 't', tip: null, shareable: true }} onClose={() => {}} />,
  );
  expect(screen.getByRole('button', { name: 'Compartir en X' })).toBeInTheDocument();
  rerender(<RoastToast roast={{ id: 'not_verified', text: 't', tip: null, shareable: false }} onClose={() => {}} />);
  expect(screen.queryByRole('button', { name: 'Compartir en X' })).not.toBeInTheDocument();
});
