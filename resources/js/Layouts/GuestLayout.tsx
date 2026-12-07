import { Link } from '@inertiajs/react';
import { PropsWithChildren } from 'react';
import { ThemeToggle } from '@/Components/UI/ThemeToggle';
import { Store } from 'lucide-react';

export default function Guest({ children }: PropsWithChildren) {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-slate-950 text-gray-900 dark:text-slate-100 flex flex-col items-center justify-center p-4 sm:p-6 relative">
      <div className="absolute top-4 right-4 sm:top-6 sm:right-6">
        <ThemeToggle />
      </div>

      <div className="mb-6 text-center">
        <Link href="/" className="inline-flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-sm">
            <Store className="w-5 h-5" />
          </div>
          <div className="text-left">
            <span className="text-lg font-bold text-gray-900 dark:text-slate-100 block leading-none">
              Grossmart
            </span>
            <span className="text-xs text-gray-500 dark:text-slate-400 block mt-1">
              Kasir &amp; Pengelolaan Toko
            </span>
          </div>
        </Link>
      </div>

      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-xl shadow-sm p-6 sm:p-7">
        {children}
      </div>
    </div>
  );
}
