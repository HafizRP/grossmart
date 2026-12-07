import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { PageProps } from '@/types';
import { Head, Link } from '@inertiajs/react';
import DeleteUserForm from './Partials/DeleteUserForm';
import UpdatePasswordForm from './Partials/UpdatePasswordForm';
import UpdateProfileInformationForm from './Partials/UpdateProfileInformationForm';
import { Card } from '@/Components/UI/Card';

export default function Edit({
  mustVerifyEmail,
  status,
}: PageProps<{ mustVerifyEmail: boolean; status?: string }>) {
  return (
    <AuthenticatedLayout
      header={
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-semibold text-gray-900 dark:text-slate-100">
              Profil Akun
            </h1>
            <p className="text-sm text-gray-500 dark:text-slate-400">
              Perbarui nama, email, dan kata sandi akun Anda.
            </p>
          </div>

          <Link
            href="/pos"
            className="h-9 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-sm inline-flex items-center transition-colors"
          >
            Buka Kasir
          </Link>
        </div>
      }
    >
      <Head title="Profil Akun - Grossmart" />

      <div className="py-6">
        <div className="mx-auto max-w-5xl space-y-5 px-4 sm:px-6">
          <Card>
            <UpdateProfileInformationForm
              mustVerifyEmail={mustVerifyEmail}
              status={status}
              className="max-w-xl"
            />
          </Card>

          <Card>
            <UpdatePasswordForm className="max-w-xl" />
          </Card>

          <Card className="border-rose-200 dark:border-rose-900/60">
            <DeleteUserForm className="max-w-xl" />
          </Card>
        </div>
      </div>
    </AuthenticatedLayout>
  );
}
