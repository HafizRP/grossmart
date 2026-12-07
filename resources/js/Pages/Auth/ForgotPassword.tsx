import GuestLayout from '@/Layouts/GuestLayout';
import { Input } from '@/Components/UI/Input';
import { Button } from '@/Components/UI/Button';
import { Head, Link, useForm } from '@inertiajs/react';
import { FormEventHandler } from 'react';

export default function ForgotPassword({ status }: { status?: string }) {
  const { data, setData, post, processing, errors } = useForm({ email: '' });

  const submit: FormEventHandler = (e) => {
    e.preventDefault();
    post(route('password.email'));
  };

  return (
    <GuestLayout>
      <Head title="Lupa Kata Sandi - Grossmart" />

      <h1 className="text-lg font-semibold text-gray-900 dark:text-slate-100">
        Lupa kata sandi
      </h1>
      <p className="text-sm text-gray-500 dark:text-slate-400 mt-1 mb-5">
        Masukkan email terdaftar. Tautan reset akan dikirim ke email tersebut.
      </p>

      {status && (
        <div role="status" className="mb-4 p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-sm text-emerald-700 dark:text-emerald-300">
          {status}
        </div>
      )}

      <form onSubmit={submit}>
        <Input
          label="Email"
          type="email"
          name="email"
          value={data.email}
          placeholder="pemilik@toko.id"
          autoFocus
          required
          onChange={(e) => setData('email', e.target.value)}
          error={errors.email}
        />
        <Button type="submit" fullWidth size="lg" isLoading={processing}>
          Kirim Tautan Reset
        </Button>
        <Link
          href={route('login')}
          className="mt-3 flex justify-center text-sm text-gray-500 hover:text-gray-900 dark:text-slate-400 dark:hover:text-slate-100"
        >
          Kembali ke halaman masuk
        </Link>
      </form>
    </GuestLayout>
  );
}
