
'use client'

import { LoginForm } from '@/components/auth/LoginForm';
import { Logo } from '@/components/icons/Logo';
import { seedUsers } from '@/lib/users';
import { seedWorksites } from '@/lib/worksites';
import { useEffect } from 'react';


export default function LoginPage({
  searchParams,
}: {
  searchParams: { [key: string]: string | string[] | undefined };
}) {

  useEffect(() => {
    const seed = async () => {
      await seedUsers();
      await seedWorksites();
    }
    seed();
  }, []);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background p-4">
      <div className="w-full max-w-md">
        <div className="flex justify-center mb-6">
            <Logo className="h-16 w-16 text-primary" />
        </div>
        <LoginForm />
      </div>
    </main>
  );
}
