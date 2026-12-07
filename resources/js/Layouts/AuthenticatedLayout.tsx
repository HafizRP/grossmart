import { Link, router, usePage } from '@inertiajs/react';
import { PropsWithChildren, ReactNode } from 'react';
import { Store, LogOut } from 'lucide-react';
import { ThemeToggle } from '@/Components/UI/ThemeToggle';

export default function Authenticated({
  header,
  children,
}: PropsWithChildren<{ header?: ReactNode }>) {
  const user = usePage().props.auth.user;

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-slate-950 text-gray-900 dark:text-slate-100">
      <nav className="bg-white dark:bg-slate-900 border-b border-gray-200 dark:border-slate-800">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 h-14 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center">
              <Store className="w-4 h-4" />
            </div>
            <span className="text-sm font-bold text-gray-900 dark:text-slate-100">
              Grossmart
            </span>
          </Link>

          <div className="flex items-center gap-2.5">
            <span className="text-sm text-gray-600 dark:text-slate-300 hidden sm:inline">
              {user.name}
            </span>
            <ThemeToggle compact />
            <button
              type="button"
              onClick={() => router.post(route('logout'))}
              className="h-8 px-3 rounded-lg border border-gray-200 dark:border-slate-700 text-xs font-medium text-gray-700 dark:text-slate-200 hover:bg-gray-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </nav>

      {header && (
        <header className="bg-white dark:bg-slate-900 border-b border-gray-200 dark:border-slate-800">
          <div className="mx-auto max-w-5xl px-4 py-4 sm:px-6">{header}</div>
        </header>
      )}

      <main>{children}</main>
    </div>
  );
}
