import { Button } from '@/Components/UI/Button';
import { Input } from '@/Components/UI/Input';
import { Modal } from '@/Components/UI/Modal';
import { useForm } from '@inertiajs/react';
import { FormEventHandler, useRef, useState } from 'react';

export default function DeleteUserForm({ className = '' }: { className?: string }) {
  const [confirming, setConfirming] = useState(false);
  const passwordInput = useRef<HTMLInputElement>(null);

  const { data, setData, delete: destroy, processing, reset, errors, clearErrors } = useForm({
    password: '',
  });

  const closeModal = () => {
    setConfirming(false);
    clearErrors();
    reset();
  };

  const deleteUser: FormEventHandler = (e) => {
    e.preventDefault();
    destroy(route('profile.destroy'), {
      preserveScroll: true,
      onSuccess: () => closeModal(),
      onError: () => passwordInput.current?.focus(),
      onFinish: () => reset(),
    });
  };

  return (
    <section className={`space-y-4 ${className}`}>
      <header>
        <h2 className="text-base font-semibold text-gray-900 dark:text-slate-100">
          Hapus Akun
        </h2>
        <p className="text-sm text-gray-500 dark:text-slate-400 mt-0.5">
          Menghapus akun akan menghapus akses Anda secara permanen.
        </p>
      </header>

      <Button variant="danger" onClick={() => setConfirming(true)}>
        Hapus Akun
      </Button>

      <Modal
        isOpen={confirming}
        onClose={closeModal}
        title="Konfirmasi Hapus Akun"
        maxWidth="sm"
      >
        <form onSubmit={deleteUser} className="space-y-4">
          <p className="text-sm text-gray-600 dark:text-slate-300">
            Masukkan kata sandi Anda untuk mengonfirmasi penghapusan akun.
          </p>

          <Input
            ref={passwordInput}
            label="Kata Sandi"
            type="password"
            value={data.password}
            onChange={(e) => setData('password', e.target.value)}
            placeholder="Kata sandi"
            error={errors.password}
          />

          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={closeModal}>
              Batal
            </Button>
            <Button type="submit" variant="danger" isLoading={processing}>
              Ya, Hapus Akun
            </Button>
          </div>
        </form>
      </Modal>
    </section>
  );
}
