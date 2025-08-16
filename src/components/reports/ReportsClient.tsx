
"use client";

import { useState, useEffect } from "react";
import type { AttendanceRecord } from "@/components/dashboard/DashboardClient";
import { AttendanceHistoryTable } from "./AttendanceHistoryTable";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { getAuthenticatedUser } from "@/lib/users";
import { db } from "@/lib/firebase";
import { collection, query, where, orderBy, getDocs, Timestamp } from 'firebase/firestore';


export function ReportsClient() {
  const [attendanceHistory, setAttendanceHistory] = useState<Omit<AttendanceRecord, 'userId'>[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const user = getAuthenticatedUser();
    if (!user) {
        setIsLoading(false);
        return;
    }
    
    const fetchHistory = async () => {
        const q = query(
            collection(db, "attendance"),
            where("userId", "==", user.id)
        );
        const querySnapshot = await getDocs(q);
        const history = querySnapshot.docs.map(doc => doc.data() as Omit<AttendanceRecord, 'userId'>);
        // Sort on the client-side
        history.sort((a,b) => b.time.toMillis() - a.time.toMillis());
        setAttendanceHistory(history);
        setIsLoading(false);
    }
    
    fetchHistory();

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
