import { FormEventHandler } from 'react';
import { Head, useForm } from '@inertiajs/react';
import GuestLayout from '@/Layouts/GuestLayout';
import { Button } from '@/Components/UI/Button';
import { Input } from '@/Components/UI/Input';
import { sound } from '@/Utils/sound';
import { ToastProvider } from '@/Components/UI/Toast';
import { LogIn } from 'lucide-react';

export interface LoginProps {
  status?: string;
}

export default function Login({ status }: LoginProps) {
  const { data, setData, post, processing, errors, reset } = useForm({
    username: '',
    password: '',
    remember: true,
  });

  const submit: FormEventHandler = (e) => {
    e.preventDefault();
    sound.playClick();

    post('/login', {
      onFinish: () => reset('password'),
    });
  };

  const fillAccount = (user: string, pass: string) => {
    sound.playClick();
    setData({
      ...data,
      username: user,
      password: pass,
    });
  };

  return (
    <ToastProvider>
      <GuestLayout>
        <Head title="Masuk - Grossmart" />

        <div className="space-y-4">
          <div>
            <h1 className="text-lg font-semibold text-gray-900 dark:text-slate-100">
              Masuk ke Akun
            </h1>
            <p className="text-sm text-gray-500 dark:text-slate-400 mt-0.5">
              Masukkan username dan kata sandi untuk mulai menggunakan aplikasi.
            </p>
          </div>

          {status && (
            <div className="p-3 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 rounded-lg text-emerald-700 dark:text-emerald-300 text-sm">
              {status}
            </div>
          )}

          <form onSubmit={submit} className="space-y-3">
            <Input
              label="Username"
              type="text"
              value={data.username}
              onChange={(e) => setData('username', e.target.value)}
              error={errors.username}
              placeholder="Contoh: kasir1 atau owner"
              autoFocus
              autoComplete="username"
            />

            <Input
              label="Kata Sandi"
              type="password"
              value={data.password}
              onChange={(e) => setData('password', e.target.value)}
              error={errors.password}
              placeholder="Masukkan kata sandi"
              autoComplete="current-password"
            />

            <label className="flex items-center gap-2 cursor-pointer select-none pt-0.5">
              <input
                type="checkbox"
                name="remember"
                checked={data.remember}
                onChange={(e) => setData('remember', e.target.checked)}
                className="w-4 h-4 rounded text-emerald-600 border-gray-300 dark:border-slate-700 dark:bg-slate-900 focus:ring-emerald-500"
              />
              <span className="text-sm text-gray-600 dark:text-slate-300">
                Ingat akun di perangkat ini
              </span>
            </label>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              isLoading={processing}
              icon={<LogIn className="w-4 h-4" />}
              className="mt-2"
            >
              Masuk
            </Button>
          </form>

          <details className="pt-3 border-t border-gray-200 dark:border-slate-800 text-xs text-gray-500 dark:text-slate-400">
            <summary className="cursor-pointer hover:text-gray-800 dark:hover:text-slate-200 select-none">
              Gunakan akun demo untuk uji coba
            </summary>
            <div className="grid grid-cols-3 gap-2 mt-2.5">
              <button
                type="button"
                onClick={() => fillAccount('cashier1', 'password')}
                className="py-2 px-2 rounded-lg border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 hover:bg-gray-100 dark:hover:bg-slate-700 text-gray-700 dark:text-slate-200 font-medium cursor-pointer"
              >
                Kasir 1
              </button>
              <button
                type="button"
                onClick={() => fillAccount('cashier2', 'password')}
                className="py-2 px-2 rounded-lg border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 hover:bg-gray-100 dark:hover:bg-slate-700 text-gray-700 dark:text-slate-200 font-medium cursor-pointer"
              >
                Kasir 2
              </button>
              <button
                type="button"
                onClick={() => fillAccount('owner', 'password')}
                className="py-2 px-2 rounded-lg border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 hover:bg-gray-100 dark:hover:bg-slate-700 text-gray-700 dark:text-slate-200 font-medium cursor-pointer"
              >
                Pemilik
              </button>
            </div>
          </details>
        </div>
      </GuestLayout>
    </ToastProvider>
  );
}
