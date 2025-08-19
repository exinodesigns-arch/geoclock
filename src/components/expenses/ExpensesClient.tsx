
"use client";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

export function ExpensesClient() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Expense Tracking</CardTitle>
        <CardDescription>
          This section is under construction. Soon you'll be able to manage all project expenses from here.
        </CardDescription>
      </CardHeader>
      <CardContent className="h-96 flex items-center justify-center">
        <p className="text-muted-foreground">Coming Soon...</p>
      </CardContent>
    </Card>
  );
}
