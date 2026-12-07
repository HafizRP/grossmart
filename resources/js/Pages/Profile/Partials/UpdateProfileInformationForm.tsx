import { Input } from '@/Components/UI/Input';
import { Button } from '@/Components/UI/Button';
import { Link, useForm, usePage } from '@inertiajs/react';
import { FormEventHandler } from 'react';

export default function UpdateProfileInformation({
  mustVerifyEmail,
  status,
  className = '',
}: {
  mustVerifyEmail: boolean;
  status?: string;
  className?: string;
}) {
  const user = usePage().props.auth.user;

  const { data, setData, patch, errors, processing, recentlySuccessful } = useForm({
    name: user.name,
    email: user.email,
  });

  const submit: FormEventHandler = (e) => {
    e.preventDefault();
    patch(route('profile.update'));
  };

  return (
    <section className={className}>
      <header className="mb-4">
        <h2 className="text-base font-semibold text-gray-900 dark:text-slate-100">
          Informasi Profil
        </h2>
        <p className="text-sm text-gray-500 dark:text-slate-400">
          Perbarui nama dan alamat email akun Anda.
        </p>
      </header>

      <form onSubmit={submit} className="space-y-3">
        <Input
          label="Nama"
          value={data.name}
          onChange={(e) => setData('name', e.target.value)}
          required
          autoComplete="name"
          error={errors.name}
        />

        <Input
          label="Email"
          type="email"
          value={data.email}
          onChange={(e) => setData('email', e.target.value)}
          required
          autoComplete="username"
          error={errors.email}
        />

        {mustVerifyEmail && user.email_verified_at === null && (
          <div className="text-sm text-gray-600 dark:text-slate-300">
            Email Anda belum terverifikasi.{' '}
            <Link
              href={route('verification.send')}
              method="post"
              as="button"
              className="underline text-emerald-600 hover:text-emerald-700"
            >
              Kirim ulang email verifikasi
            </Link>
            {status === 'verification-link-sent' && (
              <p className="mt-1 text-emerald-600 font-medium">
                Tautan verifikasi baru telah dikirim.
              </p>
            )}
          </div>
        )}

        <div className="flex items-center gap-3 pt-1">
          <Button type="submit" isLoading={processing}>
            Simpan
          </Button>
          {recentlySuccessful && (
            <span className="text-sm text-emerald-600 dark:text-emerald-400">Tersimpan.</span>
          )}
        </div>
      </form>
    </section>
  );
}
