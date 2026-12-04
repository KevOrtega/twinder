import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { report } from '../api/safety';
import { ReportDialog } from './ReportDialog';

vi.mock('../api/safety', () => ({ report: vi.fn(), block: vi.fn() }));

test('reports with the chosen reason and thanks the user', async () => {
  vi.mocked(report).mockResolvedValue({ id: 'r1' });
  const onDone = vi.fn();
  const user = userEvent.setup();
  render(<ReportDialog targetId="c1" name="Ana" onDone={onDone} onCancel={() => {}} />);
  await user.click(screen.getByLabelText('Perfil falso'));
  await user.click(screen.getByRole('button', { name: 'Enviar reporte' }));
  expect(report).toHaveBeenCalledWith('c1', 'fake_profile', undefined);
  expect(await screen.findByText('Gracias. Lo revisamos y ya no se van a ver.')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Listo' }));
  expect(onDone).toHaveBeenCalled();
});

test('sends the comment when there is one', async () => {
  vi.mocked(report).mockResolvedValue({ id: 'r1' });
  const user = userEvent.setup();
  render(<ReportDialog targetId="c1" name="Ana" onDone={() => {}} onCancel={() => {}} />);
  await user.click(screen.getByLabelText('Spam o estafa'));
  await user.type(screen.getByLabelText('Comentario (opcional)'), 'vende cripto');
  await user.click(screen.getByRole('button', { name: 'Enviar reporte' }));
  expect(report).toHaveBeenCalledWith('c1', 'spam', 'vende cripto');
});

test('needs a reason', async () => {
  render(<ReportDialog targetId="c1" name="Ana" onDone={() => {}} onCancel={() => {}} />);
  expect(screen.getByRole('button', { name: 'Enviar reporte' })).toBeDisabled();
});
