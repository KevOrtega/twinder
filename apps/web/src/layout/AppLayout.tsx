import { NavLink, Outlet } from 'react-router';
import { useMe } from '../api/me';

const LINKS = [
  { to: '/app', label: 'Mazo' },
  { to: '/matches', label: 'Matches' },
  { to: '/elo', label: 'Elo' },
  { to: '/perfil', label: 'Perfil' },
];

export function AppLayout() {
  const { data: me } = useMe();
  const links = me?.role === 'admin' ? [...LINKS, { to: '/admin', label: 'Admin' }] : LINKS;
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col">
      <main className="flex flex-1 flex-col px-4 pt-4 pb-24">
        <Outlet />
      </main>
      <nav aria-label="Principal" className="fixed inset-x-0 bottom-0 border-t border-neutral-200 bg-white">
        <ul className="mx-auto flex max-w-md justify-around py-3">
          {links.map((l) => (
            <li key={l.to}>
              <NavLink
                to={l.to}
                className={({ isActive }) => (isActive ? 'font-bold text-brand-pink' : 'text-neutral-600')}
              >
                {l.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
