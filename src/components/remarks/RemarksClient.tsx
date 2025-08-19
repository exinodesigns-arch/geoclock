
"use client";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

export function RemarksClient() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Remarks & Issues</CardTitle>
        <CardDescription>
          This section is under construction. Soon you'll be able to manage all project remarks from here.
        </CardDescription>
      </CardHeader>
      <CardContent className="h-96 flex items-center justify-center">
        <p className="text-muted-foreground">Coming Soon...</p>
      </CardContent>
    </Card>
  );
}
