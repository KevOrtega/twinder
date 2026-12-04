import { createBrowserRouter } from 'react-router';
import { Deck } from './game/Deck';
import { AppLayout } from './layout/AppLayout';
import { Admin } from './routes/Admin';
import { Elo } from './routes/Elo';
import { Landing } from './routes/Landing';
import { Matches } from './routes/Matches';
import { Privacy } from './routes/Privacy';
import { Terms } from './routes/Terms';
import { Onboarding } from './routes/Onboarding';
import { ProfileEdit } from './routes/ProfileEdit';
import { RequireAuth } from './routes/RequireAuth';
import { Verification } from './routes/Verification';

export const router = createBrowserRouter([
  { path: '/', element: <Landing /> },
  { path: '/privacidad', element: <Privacy /> },
  { path: '/terminos', element: <Terms /> },
  {
    element: <RequireAuth />,
    children: [
      { path: '/onboarding', element: <Onboarding /> },
      {
        element: <AppLayout />,
        children: [
          { path: '/app', element: <Deck /> },
          { path: '/matches', element: <Matches /> },
          { path: '/elo', element: <Elo /> },
          { path: '/perfil', element: <ProfileEdit /> },
          { path: '/verificacion', element: <Verification /> },
          { path: '/admin', element: <Admin /> },
        ],
      },
    ],
  },
]);
