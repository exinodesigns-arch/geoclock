
"use client";

import { Logo } from "@/components/icons/Logo";
import { Button } from "@/components/ui/button";
import { FileText, LogOut, UserCog, Briefcase, Camera, ListChecks, Landmark } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import DashboardClient from "@/components/dashboard/DashboardClient";
import { getAuthenticatedUser, getUserById } from "@/lib/users";
import { useEffect, useState } from "react";
import type { User } from "@/lib/users";
import { Skeleton } from "@/components/ui/skeleton";

export default function DashboardPage({
  searchParams,
}: {
  searchParams: { [key:string]: string | string[] | undefined };
}) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const authUser = getAuthenticatedUser();
    if (!authUser) {
      router.push('/login');
      return;
    }
    
    const fetchUser = async () => {
        const latestUser = await getUserById(authUser.id);
        if(latestUser) {
            setUser(latestUser);
        } else {
             // If user is not in DB, clear local session and redirect
            localStorage.removeItem("geoclock_user");
            router.push('/login');
            return;
        }
        setIsLoading(false);
    }

    fetchUser();
    
  }, [router]);

  const handleLogout = () => {
    localStorage.removeItem("geoclock_user");
    router.push("/login");
  };
  
  if (isLoading) {
    return (
      <main className="flex min-h-screen flex-col items-center bg-background p-4 sm:p-6 md:p-8">
         <div className="w-full max-w-2xl space-y-8">
            <header className="flex flex-wrap items-center justify-between gap-4">
               <div className="flex items-center gap-4">
                  <Logo className="h-10 w-10 text-primary" />
                  <div>
                     <Skeleton className="h-8 w-48 mb-2" />
                     <Skeleton className="h-4 w-32" />
                  </div>
               </div>
               <div className="flex items-center gap-2">
                  <Skeleton className="h-9 w-24" />
                  <Skeleton className="h-9 w-24" />
               </div>
            </header>
            <div className="space-y-6">
               <Skeleton className="h-48 w-full" />
               <Skeleton className="h-32 w-full" />
               <Skeleton className="h-32 w-full" />
            </div>
         </div>
      </main>
    );
  }

  if (!user) {
    return null; 
  }

  return (
    <main className="flex min-h-screen flex-col items-center bg-background p-4 sm:p-6 md:p-8">
      <div className="w-full max-w-2xl space-y-8">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Logo className="h-10 w-10 text-primary" />
            <div>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl font-headline">
                GeoClock Dashboard
              </h1>
              <p className="text-muted-foreground">
                Welcome back, {user.name}.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {user.role === 'admin' && (
              <Button asChild variant="outline" size="sm">
                <Link href="/admin">
                  <UserCog className="mr-2 h-4 w-4" />
                  Admin
                </Link>
              </Button>
            )}
            {(user.role === 'admin' || user.role === 'site-engineer') && (
              <>
                <Button asChild variant="outline" size="sm">
                    <Link href="/attendance-manager">
                        <Briefcase className="mr-2 h-4 w-4" />
                        Manager
                    </Link>
                </Button>
                 <Button asChild variant="outline" size="sm">
                  <Link href="/detailed-logs">
                    <ListChecks className="mr-2 h-4 w-4" />
                    Detailed Logs
                  </Link>
                </Button>
                <Button asChild variant="outline" size="sm">
                    <Link href="/projects">
                        <Landmark className="mr-2 h-4 w-4" />
                        Projects
                    </Link>
                </Button>
                <Button asChild variant="outline" size="sm">
                  <Link href="/gallery">
                    <Camera className="mr-2 h-4 w-4" />
                    Gallery
                  </Link>
                </Button>
                <Button asChild variant="outline" size="sm">
                  <Link href="/admin">
                    <FileText className="mr-2 h-4 w-4" />
                    Reports
                  </Link>
                </Button>
              </>
            )}
            {user.role === 'labor' && (
              <Button asChild variant="outline" size="sm">
                <Link href="/reports">
                  <FileText className="mr-2 h-4 w-4" />
                  Reports
                </Link>
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={handleLogout}>
              <LogOut className="mr-2 h-4 w-4" />
              Logout
            </Button>
          </div>
        </header>
        <DashboardClient user={user} />
      </div>
    </main>
  );
}
