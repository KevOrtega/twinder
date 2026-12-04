import { createBrowserRouter } from 'react-router';
import { Deck } from './game/Deck';
import { AppLayout } from './layout/AppLayout';
import { Landing } from './routes/Landing';
import { Onboarding } from './routes/Onboarding';
import { ProfileEdit } from './routes/ProfileEdit';
import { RequireAuth } from './routes/RequireAuth';

export const router = createBrowserRouter([
  { path: '/', element: <Landing /> },
  {
    element: <RequireAuth />,
    children: [
      { path: '/onboarding', element: <Onboarding /> },
      {
        element: <AppLayout />,
        children: [
          { path: '/app', element: <Deck /> },
          { path: '/perfil', element: <ProfileEdit /> },
        ],
      },
    ],
  },
]);
