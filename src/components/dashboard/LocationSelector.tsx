"use client";

import type { SuggestLocationsOutput } from "@/ai/flows/suggest-locations";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { MapPin } from "lucide-react";

type LocationSelectorProps = {
  suggestions: SuggestLocationsOutput["suggestedLocations"];
  onSelectWorksite: (location: {
    latitude: number;
    longitude: number;
  }) => void;
  isLoading: boolean;
};

export function LocationSelector({
  suggestions,
  onSelectWorksite,
  isLoading,
}: LocationSelectorProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Set Your Worksite</CardTitle>
        <CardDescription>
          Choose a suggested worksite or add one manually to enable automatic
          attendance.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <h3 className="mb-4 text-sm font-medium text-muted-foreground">
          AI Suggestions
        </h3>
        {isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : (
          <div className="space-y-2">
            {suggestions.length > 0 ? (
              suggestions.map((loc, index) => (
                <Button
                  key={index}
                  variant="outline"
                  className="w-full justify-start h-auto py-2"
                  onClick={() => onSelectWorksite(loc)}
                >
                  <MapPin className="mr-2 h-4 w-4 text-accent" />
                  <div className="text-left">
                    <p className="font-semibold">{loc.description}</p>
                    <p className="text-xs text-muted-foreground">
                      Lat: {loc.latitude.toFixed(4)}, Lon: {loc.longitude.toFixed(4)}
                    </p>
                  </div>
                </Button>
              ))
            ) : (
                <p className="text-sm text-center text-muted-foreground py-4">
                    No location suggestions available at this time.
                </p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
