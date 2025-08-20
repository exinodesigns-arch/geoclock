
"use client";

import { Suspense } from 'react';
import { DprClient } from "@/components/dpr/DprClient";
import { Logo } from "@/components/icons/Logo";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { Skeleton } from '@/components/ui/skeleton';

function DprPageContent() {
  return (
    <main className="flex min-h-screen flex-col items-center bg-background p-4 sm:p-6 md:p-8">
      <div className="w-full max-w-7xl space-y-8">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Logo className="h-10 w-10 text-primary" />
            <div>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl font-headline">
                Daily Progress Report (DPR)
              </h1>
              <p className="text-muted-foreground">
                View a complete summary of daily project activities.
              </p>
            </div>
          </div>
          <Button asChild variant="outline">
            <Link href="/dashboard">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Dashboard
            </Link>
          </Button>
        </header>
        <DprClient />
      </div>
    </main>
  );
}

export default function DprPage() {
    return (
        <Suspense fallback={<DprSkeleton />}>
            <DprPageContent />
        </Suspense>
    )
}

function DprSkeleton() {
    return (
        <main className="flex min-h-screen flex-col items-center bg-background p-4 sm:p-6 md:p-8">
            <div className="w-full max-w-7xl space-y-8">
                <header className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                    <Logo className="h-10 w-10 text-primary" />
                    <div>
                    <h1 className="text-2xl font-bold tracking-tight sm:text-3xl font-headline">
                        Daily Progress Report (DPR)
                    </h1>
                    <p className="text-muted-foreground">
                        View a complete summary of daily project activities.
                    </p>
                    </div>
                </div>
                <Button asChild variant="outline">
                    <Link href="/dashboard">
                    <ArrowLeft className="mr-2 h-4 w-4" />
                    Back to Dashboard
                    </Link>
                </Button>
                </header>
                <div className="space-y-6">
                    <Skeleton className="h-12 w-full" />
                    <Skeleton className="h-96 w-full" />
                </div>
            </div>
        </main>
    )
}
