import GuestLayout from '@/Layouts/GuestLayout';
import { Input } from '@/Components/UI/Input';
import { Button } from '@/Components/UI/Button';
import { Head, useForm } from '@inertiajs/react';
import { FormEventHandler } from 'react';

export default function ConfirmPassword() {
  const { data, setData, post, processing, errors, reset } = useForm({ password: '' });

  const submit: FormEventHandler = (e) => {
    e.preventDefault();
    post(route('password.confirm'), { onFinish: () => reset('password') });
  };

  return (
    <GuestLayout>
      <Head title="Konfirmasi Kata Sandi - Grossmart" />

      <p className="text-sm text-gray-600 dark:text-slate-300 mb-4">
        Masukkan kata sandi Anda untuk melanjutkan.
      </p>

      <form onSubmit={submit}>
        <Input
          label="Kata Sandi"
          type="password"
          value={data.password}
          autoFocus
          onChange={(e) => setData('password', e.target.value)}
          error={errors.password}
        />
        <Button type="submit" fullWidth size="lg" isLoading={processing}>
          Konfirmasi
        </Button>
      </form>
    </GuestLayout>
  );
}
