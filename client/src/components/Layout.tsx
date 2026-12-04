import { BarChart3, Library, LogIn, Sparkles } from 'lucide-react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { cx } from './ui';

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2.5">
      <img src="/favicon.svg" alt="" className="size-8" />
      <span className={cx('text-lg font-extrabold tracking-tight', light ? 'text-white' : 'text-slate-900')}>
        QuizCraft<span className={light ? 'text-pink-300' : 'text-violet-600'}> AI</span>
      </span>
    </Link>
  );
}

const nav = [
  { to: '/create', label: 'Create', icon: Sparkles },
  { to: '/quizzes', label: 'Library', icon: Library },
  { to: '/reports', label: 'Reports', icon: BarChart3 },
];

export function Layout() {
  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Logo />
          <nav className="flex items-center gap-1">
            {nav.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  cx(
                    'flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition',
                    isActive
                      ? 'bg-violet-50 text-violet-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                  )
                }
              >
                <Icon className="size-4" />
                <span className="hidden sm:inline">{label}</span>
              </NavLink>
            ))}
            <Link
              to="/play"
              className="ml-1 flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white transition hover:bg-slate-700"
            >
              <LogIn className="size-4" />
              Join
            </Link>
          </nav>
        </div>
      </header>
      <main className="flex-1">
        <Outlet />
      </main>
      <footer className="border-t border-slate-200/70 py-6 text-center text-xs text-slate-500">
        QuizCraft AI · React + Node.js + Socket.IO + LLMs ·{' '}
        <a
          className="font-semibold text-violet-600 hover:underline"
          href={import.meta.env.VITE_REPO_URL || 'https://github.com/GS-Professional/AIQuizCraft'}
          target="_blank"
          rel="noreferrer"
        >
          Source on GitHub
        </a>
      </footer>
    </div>
  );
}
