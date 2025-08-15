"use client";

import { useState, useEffect } from "react";
import type { AttendanceRecord } from "@/components/dashboard/DashboardClient";
import { AttendanceHistoryTable } from "./AttendanceHistoryTable";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

export function ReportsClient() {
  const [attendanceHistory, setAttendanceHistory] = useState<AttendanceRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const historyString = localStorage.getItem("geoclock_attendance_history");
    if (historyString) {
      setAttendanceHistory(JSON.parse(historyString));
    }
    setIsLoading(false);
  }, []);

  return (
    <Card>
        <CardHeader>
            <CardTitle>History</CardTitle>
            <CardDescription>A log of all your clock-in and clock-out events.</CardDescription>
        </CardHeader>
        <CardContent>
            <AttendanceHistoryTable
                records={attendanceHistory}
                isLoading={isLoading}
            />
        </CardContent>
    </Card>
  );
}