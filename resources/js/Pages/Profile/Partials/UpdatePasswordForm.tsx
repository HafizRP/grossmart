import { Input } from '@/Components/UI/Input';
import { Button } from '@/Components/UI/Button';
import { useForm } from '@inertiajs/react';
import { FormEventHandler, useRef } from 'react';

export default function UpdatePasswordForm({ className = '' }: { className?: string }) {
  const passwordInput = useRef<HTMLInputElement>(null);
  const currentPasswordInput = useRef<HTMLInputElement>(null);

  const { data, setData, errors, put, reset, processing, recentlySuccessful } = useForm({
    current_password: '',
    password: '',
    password_confirmation: '',
  });

  const updatePassword: FormEventHandler = (e) => {
    e.preventDefault();
    put(route('password.update'), {
      preserveScroll: true,
      onSuccess: () => reset(),
      onError: (errs) => {
        if (errs.password) {
          reset('password', 'password_confirmation');
          passwordInput.current?.focus();
        }
        if (errs.current_password) {
          reset('current_password');
          currentPasswordInput.current?.focus();
        }
      },
    });
  };

  return (
    <section className={className}>
      <header className="mb-4">
        <h2 className="text-base font-semibold text-gray-900 dark:text-slate-100">
          Ganti Kata Sandi
        </h2>
        <p className="text-sm text-gray-500 dark:text-slate-400">
          Gunakan kata sandi yang kuat agar akun tetap aman.
        </p>
      </header>

      <form onSubmit={updatePassword} className="space-y-3">
        <Input
          ref={currentPasswordInput}
          label="Kata Sandi Saat Ini"
          type="password"
          value={data.current_password}
          onChange={(e) => setData('current_password', e.target.value)}
          autoComplete="current-password"
          error={errors.current_password}
        />

        <Input
          ref={passwordInput}
          label="Kata Sandi Baru"
          type="password"
          value={data.password}
          onChange={(e) => setData('password', e.target.value)}
          autoComplete="new-password"
          error={errors.password}
        />

        <Input
          label="Konfirmasi Kata Sandi Baru"
          type="password"
          value={data.password_confirmation}
          onChange={(e) => setData('password_confirmation', e.target.value)}
          autoComplete="new-password"
          error={errors.password_confirmation}
        />

        <div className="flex items-center gap-3 pt-1">
          <Button type="submit" isLoading={processing}>
            Simpan Kata Sandi
          </Button>
          {recentlySuccessful && (
            <span className="text-sm text-emerald-600 dark:text-emerald-400">Tersimpan.</span>
          )}
        </div>
      </form>
    </section>
  );
}
