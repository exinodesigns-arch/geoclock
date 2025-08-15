import DashboardClient from "@/components/dashboard/DashboardClient";
import { Logo } from "@/components/icons/Logo";

export default function DashboardPage() {
  return (
    <main className="flex min-h-screen flex-col items-center bg-background p-4 sm:p-6 md:p-8">
      <div className="w-full max-w-2xl space-y-8">
        <header className="flex items-center gap-4">
          <Logo className="h-10 w-10 text-primary" />
          <div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl font-headline">
              GeoClock Dashboard
            </h1>
            <p className="text-muted-foreground">
              Your personal attendance tracker.
            </p>
          </div>
        </header>
        <DashboardClient />
      </div>
    </main>
  );
}
