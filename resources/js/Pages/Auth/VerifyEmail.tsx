import GuestLayout from '@/Layouts/GuestLayout';
import { Button } from '@/Components/UI/Button';
import { Head, Link, useForm } from '@inertiajs/react';
import { FormEventHandler } from 'react';

export default function VerifyEmail({ status }: { status?: string }) {
  const { post, processing } = useForm({});

  const submit: FormEventHandler = (e) => {
    e.preventDefault();
    post(route('verification.send'));
  };

  return (
    <GuestLayout>
      <Head title="Verifikasi Email - Grossmart" />

      <p className="text-sm text-gray-600 dark:text-slate-300 mb-4">
        Silakan verifikasi alamat email Anda melalui tautan yang telah dikirim ke email Anda.
      </p>

      {status === 'verification-link-sent' && (
        <div className="mb-4 p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-sm text-emerald-700 dark:text-emerald-300">
          Tautan verifikasi baru telah dikirim ke email Anda.
        </div>
      )}

      <form onSubmit={submit} className="flex items-center justify-between gap-3">
        <Button type="submit" isLoading={processing}>
          Kirim Ulang Email
        </Button>

        <Link
          href={route('logout')}
          method="post"
          as="button"
          className="text-sm text-gray-500 hover:text-gray-900 dark:text-slate-400 dark:hover:text-slate-100 underline"
        >
          Keluar
        </Link>
      </form>
    </GuestLayout>
  );
}
