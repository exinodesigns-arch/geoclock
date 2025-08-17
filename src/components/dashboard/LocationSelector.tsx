
"use client";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Worksite } from "@/lib/worksites";

type LocationSelectorProps = {
  worksites: Worksite[];
  onSelectWorksite: (worksite: Worksite) => void;
  isLoading: boolean;
};

export function LocationSelector({
  worksites,
  onSelectWorksite,
  isLoading,
}: LocationSelectorProps) {

  const handleSelect = (worksiteName: string) => {
    const selected = worksites.find(w => w.name === worksiteName);
    if (selected) {
      onSelectWorksite(selected);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Set Your Worksite</CardTitle>
        <CardDescription>
          Choose your worksite from the list below to enable automatic
          attendance.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Select onValueChange={handleSelect} disabled={isLoading || worksites.length === 0}>
            <SelectTrigger className="w-full">
                <SelectValue placeholder="Select a worksite..." />
            </SelectTrigger>
            <SelectContent>
                {worksites.map((site) => (
                    <SelectItem key={site.name} value={site.name}>
                       {site.name}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
        {worksites.length === 0 && !isLoading && (
            <p className="text-sm text-muted-foreground text-center">
                No projects have been set up. An admin or site engineer must add projects.
            </p>
        )}
      </CardContent>
    </Card>
  );
}
