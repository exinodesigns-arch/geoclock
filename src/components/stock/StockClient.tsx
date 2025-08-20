
"use client";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

export function StockClient() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Material Inventory</CardTitle>
        <CardDescription>
          This section is under construction. Soon you'll be able to manage your material library and track inventory here.
        </CardDescription>
      </CardHeader>
      <CardContent className="h-96 flex items-center justify-center">
        <p className="text-muted-foreground">Coming Soon...</p>
      </CardContent>
    </Card>
  );
}
