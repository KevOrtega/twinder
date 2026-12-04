import { createBrowserRouter } from 'react-router';
import { AppHome } from './routes/AppHome';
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
      { path: '/app', element: <AppHome /> },
      { path: '/perfil', element: <ProfileEdit /> },
    ],
  },
]);
