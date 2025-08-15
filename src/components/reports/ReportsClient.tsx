
"use client";

import { useState, useEffect } from "react";
import type { AttendanceRecord } from "@/components/dashboard/DashboardClient";
import { AttendanceHistoryTable } from "./AttendanceHistoryTable";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { getAuthenticatedUser } from "@/lib/users";

export function ReportsClient() {
  const [attendanceHistory, setAttendanceHistory] = useState<Omit<AttendanceRecord, 'userId'>[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const user = getAuthenticatedUser();
    if (!user) {
        setIsLoading(false);
        return;
    }

    try {
        const historyString = localStorage.getItem("geoclock_attendance_history_all");
        if (historyString) {
          const allHistory: AttendanceRecord[] = JSON.parse(historyString);
          const userHistory = allHistory
            .filter(record => record.userId === user.id)
            .sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime());
          setAttendanceHistory(userHistory);
        }
    } catch(e) {
        console.error("Failed to parse attendance history", e);
        setAttendanceHistory([]);
    }
    
    setIsLoading(false);
  }, []);

  return (
    <div className="space-y-6">
        <Card>
            <CardHeader>
                <CardTitle>My History</CardTitle>
                <CardDescription>A log of all your clock-in and clock-out events.</CardDescription>
            </CardHeader>
            <CardContent>
                <AttendanceHistoryTable
                    records={attendanceHistory}
                    isLoading={isLoading}
                />
            </CardContent>
        </Card>
    </div>
  );
}
