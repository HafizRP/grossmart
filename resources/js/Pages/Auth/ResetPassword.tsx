import GuestLayout from '@/Layouts/GuestLayout';
import { Input } from '@/Components/UI/Input';
import { Button } from '@/Components/UI/Button';
import { Head, useForm } from '@inertiajs/react';
import { FormEventHandler } from 'react';

export default function ResetPassword({ token, email }: { token: string; email: string }) {
  const { data, setData, post, processing, errors, reset } = useForm({
    token,
    email,
    password: '',
    password_confirmation: '',
  });

  const submit: FormEventHandler = (e) => {
    e.preventDefault();
    post(route('password.store'), {
      onFinish: () => reset('password', 'password_confirmation'),
    });
  };

  return (
    <GuestLayout>
      <Head title="Atur Ulang Kata Sandi - Grossmart" />

      <h1 className="text-lg font-semibold text-gray-900 dark:text-slate-100 mb-4">
        Atur Ulang Kata Sandi
      </h1>

      <form onSubmit={submit}>
        <Input
          label="Email"
          type="email"
          value={data.email}
          autoComplete="username"
          onChange={(e) => setData('email', e.target.value)}
          error={errors.email}
        />
        <Input
          label="Kata Sandi Baru"
          type="password"
          value={data.password}
          autoComplete="new-password"
          autoFocus
          onChange={(e) => setData('password', e.target.value)}
          error={errors.password}
        />
        <Input
          label="Konfirmasi Kata Sandi"
          type="password"
          value={data.password_confirmation}
          autoComplete="new-password"
          onChange={(e) => setData('password_confirmation', e.target.value)}
          error={errors.password_confirmation}
        />
        <Button type="submit" fullWidth size="lg" isLoading={processing}>
          Simpan Kata Sandi
        </Button>
      </form>
    </GuestLayout>
  );
}
