
"use client";

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { getAuthenticatedUser } from '@/lib/users';
import { Skeleton } from '@/components/ui/skeleton';
import { seedUsers } from '@/lib/users';
import { seedWorksites } from '@/lib/worksites';

export default function HomePage({
  searchParams,
}: {
  searchParams: { [key: string]: string | string[] | undefined };
}) {
  const router = useRouter();

  useEffect(() => {
    const seed = async () => {
      await seedUsers();
      await seedWorksites();
    }
    seed();
    
    const user = getAuthenticatedUser();
    if (user) {
      router.push('/dashboard');
    } else {
      router.push('/login');
    }
  }, [router]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background p-4">
      <Skeleton className="h-48 w-full max-w-md" />
    </div>
  );
}
