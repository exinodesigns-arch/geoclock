import DashboardClient from "@/components/dashboard/DashboardClient";
import { Logo } from "@/components/icons/Logo";
import { Button } from "@/components/ui/button";
import { FileText } from "lucide-react";
import Link from "next/link";

export default function DashboardPage() {
  return (
    <main className="flex min-h-screen flex-col items-center bg-background p-4 sm:p-6 md:p-8">
      <div className="w-full max-w-2xl space-y-8">
        <header className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Logo className="h-10 w-10 text-primary" />
            <div>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl font-headline">
                GeoClock Dashboard
              </h1>
              <p className="text-muted-foreground">
                Your personal attendance tracker.
              </p>
            </div>
          </div>
          <Button asChild variant="outline">
            <Link href="/reports">
              <FileText className="mr-2 h-4 w-4" />
              View Reports
            </Link>
          </Button>
        </header>
        <DashboardClient />
      </div>
    </main>
  );
}