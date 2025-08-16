import { AttendanceManagerClient } from "@/components/attendance-manager/AttendanceManagerClient";
import { Logo } from "@/components/icons/Logo";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";

export default function AttendanceManagerPage({
  searchParams,
}: {
  searchParams: { [key: string]: string | string[] | undefined };
}) {
  return (
    <main className="flex min-h-screen flex-col items-center bg-background p-4 sm:p-6 md:p-8">
      <div className="w-full max-w-6xl space-y-8">
        <header className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Logo className="h-10 w-10 text-primary" />
            <div>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl font-headline">
                Attendance Manager
              </h1>
              <p className="text-muted-foreground">
                Manage labor wages and view attendance reports.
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
        <AttendanceManagerClient />
      </div>
    </main>
  );
}
