
"use client";

import { useState, useEffect } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Clock, LogIn, LogOut, Loader2 } from "lucide-react";
import { Badge } from "../ui/badge";
import { format, formatDistanceToNow } from "date-fns";

type AttendanceCardProps = {
  attendanceStatus: "Clocked In" | "Clocked Out";
  clockInTime: number | null;
  onClockInOut: () => void;
  isProcessing: boolean;
  worksiteName: string;
};

export function AttendanceCard({
  attendanceStatus,
  clockInTime,
  onClockInOut,
  isProcessing,
  worksiteName,
}: AttendanceCardProps) {
  const [currentTime, setCurrentTime] = useState(new Date());
  const isClockedIn = attendanceStatus === "Clocked In";

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const clockedInDuration = clockInTime
    ? formatDistanceToNow(new Date(clockInTime), { addSuffix: true })
    : "";
  
  const buttonText = isClockedIn ? "Clock Out" : "Clock In";

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>{isClockedIn ? `Clock Out from ${worksiteName}` : `Clock In at ${worksiteName}`}</CardTitle>
            <CardDescription>
              Click the button below to record your attendance.
            </CardDescription>
          </div>
           <Badge variant={isClockedIn ? "destructive" : "default"} className={!isClockedIn ? "bg-green-600" : ""}>
                {isClockedIn ? <LogOut className="mr-2 h-4 w-4"/> : <LogIn className="mr-2 h-4 w-4"/>}
                {isClockedIn ? 'Clocked In' : 'Clocked Out'}
            </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between rounded-md border bg-muted p-4">
          <div className="space-y-1">
            <p className="text-2xl font-bold">{format(currentTime, "HH:mm:ss")}</p>
            <p className="text-xs text-muted-foreground">
              {format(currentTime, "eeee, MMMM d, yyyy")}
            </p>
          </div>
           {isProcessing ? (
             <div className="flex flex-col items-center justify-center text-muted-foreground">
                <Loader2 className="h-8 w-8 animate-spin" />
                <p className="mt-2 text-sm">Processing...</p>
             </div>
          ) : (
            <Button
              onClick={onClockInOut}
              disabled={isProcessing}
              size="lg"
            >
              {isClockedIn ? <LogOut className="mr-2 h-4 w-4"/> : <LogIn className="mr-2 h-4 w-4"/>}
              {buttonText}
            </Button>
          )}
        </div>
        
            
        {isClockedIn && clockInTime && (
          <div className="mt-4 flex items-center text-xs text-muted-foreground">
            <Clock className="mr-2 h-4 w-4" />
            <span>Clocked in {clockedInDuration} at {worksiteName}</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
