import { render, screen } from '@testing-library/react';
import { App } from './App';

test('renders the Twinder logo', () => {
  render(<App />);
  expect(screen.getByRole('img', { name: 'Twinder' })).toBeInTheDocument();
});
