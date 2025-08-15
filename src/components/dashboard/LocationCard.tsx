
"use client";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { MapPin, Target } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

type Position = {
  latitude: number;
  longitude: number;
};

type Worksite = {
  name: string;
  latitude: number;
  longitude: number;
  radius: number;
};

type LocationCardProps = {
  currentPosition: Position | null;
  worksite: Worksite;
  isInside: boolean;
};

export function LocationCard({
  currentPosition,
  worksite,
  isInside,
}: LocationCardProps) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">Location Details</CardTitle>
        <Badge variant={isInside ? "default" : "outline"} className={isInside ? "bg-accent text-accent-foreground" : ""}>
          {isInside ? "Inside Worksite" : "Outside Worksite"}
        </Badge>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-start gap-4">
          <MapPin className="h-5 w-5 mt-1 text-muted-foreground" />
          <div>
            <h3 className="font-semibold">Your Location</h3>
            {currentPosition ? (
              <p className="text-sm text-muted-foreground font-mono">
                {currentPosition.latitude.toFixed(6)}, {currentPosition.longitude.toFixed(6)}
              </p>
            ) : (
                <Skeleton className="h-5 w-48 mt-1" />
            )}
          </div>
        </div>
        <div className="flex items-start gap-4">
          <Target className="h-5 w-5 mt-1 text-muted-foreground" />
          <div>
            <h3 className="font-semibold">Worksite: {worksite.name}</h3>
            <p className="text-sm text-muted-foreground font-mono">
              {worksite.latitude.toFixed(6)}, {worksite.longitude.toFixed(6)} (
              {worksite.radius}m radius)
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
