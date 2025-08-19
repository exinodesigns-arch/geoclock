
"use client";

import { useState, useEffect } from "react";
import { getAuthenticatedUser, type User } from "@/lib/users";
import { db } from "@/lib/firebase";
import { collection, query, where, getDocs, orderBy, Timestamp } from 'firebase/firestore';
import { AttendanceHistoryTable } from "./AttendanceHistoryTable";
import type { AttendanceRecord } from "@/components/dashboard/DashboardClient";


export function ReportsClient() {
  const [user, setUser] = useState<User | null>(null);
  const [records, setRecords] = useState<(Omit<AttendanceRecord, 'userId'|'time'> & { time: Timestamp })[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const authUser = getAuthenticatedUser();
    if (authUser) {
      setUser(authUser);
    } else {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;

    const fetchAttendanceHistory = async () => {
        setIsLoading(true);
        
        const q = query(
            collection(db, "attendance"),
            where("userId", "==", user.id)
            // orderBy("time", "desc") // This requires a composite index, sorting on client instead.
        );
        
        const snapshot = await getDocs(q);
        const userRecords = snapshot.docs.map(doc => {
            const data = doc.data();
            return {
                status: data.status,
                time: data.time,
                photo: data.photo,
                worksiteName: data.worksiteName
            } as Omit<AttendanceRecord, 'userId'|'time'> & { time: Timestamp };
        });
        
        // Sort records on the client side
        userRecords.sort((a, b) => b.time.toMillis() - a.time.toMillis());

        setRecords(userRecords);
        setIsLoading(false);
    };
    
    fetchAttendanceHistory();

  }, [user]);

  return (
    <div className="space-y-6">
       <AttendanceHistoryTable records={records} isLoading={isLoading} />
    </div>
  );
}
