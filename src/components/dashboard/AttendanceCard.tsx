
"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Clock, LogIn, LogOut } from "lucide-react";
import { formatDistanceToNow, format } from "date-fns";

type AttendanceCardProps = {
  status: "Clocked In" | "Clocked Out";
  clockInTime: number | null;
  onClockIn: () => void;
  onClockOut: () => void;
  isClockInDisabled?: boolean;
};

export function AttendanceCard({
  status,
  clockInTime,
  onClockIn,
  onClockOut,
  isClockInDisabled,
}: AttendanceCardProps) {
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const clockedInDuration = clockInTime
    ? formatDistanceToNow(new Date(clockInTime), { addSuffix: true })
    : "";
  
  const isClockedIn = status === "Clocked In";

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">
          Attendance Status
        </CardTitle>
        <Badge variant={isClockedIn ? "default" : "destructive"} className={isClockedIn ? "bg-green-600" : ""}>
          {status}
        </Badge>
      </CardHeader>
      <CardContent>
        <div className="flex items-center justify-between">
          <div className="space-y-1">
             <p className="text-2xl font-bold">{format(currentTime, "HH:mm:ss")}</p>
             <p className="text-xs text-muted-foreground">
               {format(currentTime, "eeee, MMMM d, yyyy")}
             </p>
          </div>
          <div className="flex gap-2">
             <Button
                size="icon"
                onClick={onClockIn}
                disabled={isClockedIn || isClockInDisabled}
                aria-label="Clock In"
                className="bg-green-600 hover:bg-green-700 text-white disabled:bg-green-600/50 disabled:text-white/80"
              >
                <LogIn className="h-5 w-5" />
             </Button>
             <Button
                size="icon"
                variant="destructive"
                onClick={onClockOut}
                disabled={!isClockedIn}
                aria-label="Clock Out"
              >
                <LogOut className="h-5 w-5" />
             </Button>
          </div>
        </div>
        {isClockedIn && clockInTime && (
          <div className="mt-4 flex items-center text-xs text-muted-foreground">
            <Clock className="mr-2 h-4 w-4" />
            <span>Clocked in {clockedInDuration}</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
