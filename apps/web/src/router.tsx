import { createBrowserRouter } from 'react-router';
import { AppHome } from './routes/AppHome';
import { Landing } from './routes/Landing';
import { RequireAuth } from './routes/RequireAuth';

export const router = createBrowserRouter([
  { path: '/', element: <Landing /> },
  {
    element: <RequireAuth />,
    children: [
      { path: '/onboarding', element: <p>Onboarding</p> },
      { path: '/app', element: <AppHome /> },
      { path: '/perfil', element: <p>Perfil</p> },
    ],
  },
]);
