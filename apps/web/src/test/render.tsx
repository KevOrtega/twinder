import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router';
import type { MeResponse } from '@twinder/shared';

export function renderWithProviders(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

export function aMe(overrides: Partial<MeResponse> = {}): MeResponse {
  return {
    id: 'u1',
    xUsername: 'kev',
    xName: 'Kevin',
    birthdate: null,
    gender: null,
    interestedIn: [],
    bio: null,
    city: null,
    maxDistanceKm: 50,
    ageMin: 18,
    ageMax: 99,
    elo: 1000,
    eloPublic: false,
    verified: false,
    role: 'user',
    photos: [],
    profileComplete: false,
    ...overrides,
  };
}
