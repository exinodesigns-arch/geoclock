
"use client";

import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import type { User } from "@/lib/users";
import { CameraCard } from "./CameraCard";
import { Skeleton } from "../ui/skeleton";
import { Card, CardHeader, CardTitle, CardContent } from "../ui/card";
import { ProjectSelectionDialog } from "./ProjectSelectionDialog";
import { db } from "@/lib/firebase";
import { collection, addDoc, query, where, orderBy, limit, getDocs, serverTimestamp, Timestamp } from 'firebase/firestore';


type Worksite = {
  name: string;
  latitude: number;
  longitude: number;
  radius: number; // in meters
};

type Position = {
  latitude: number;
  longitude: number;
};

type AttendanceStatus = "Clocked Out" | "Clocked In";

export type AttendanceRecord = {
    userId: string;
    status: AttendanceStatus;
    time: Timestamp;
    photo: string | null;
    worksiteName: string;
};

type TempRecord = {
  status: AttendanceStatus;
  photo: string;
};

type DashboardClientProps = {
    user: User;
}

const PRELOADED_WORKSITES: Worksite[] = [
    { name: "Main Office", latitude: 37.7749, longitude: -122.4194, radius: 100 },
    { name: "Downtown Site", latitude: 34.0522, longitude: -118.2437, radius: 100 },
    { name: "North Project", latitude: 40.7128, longitude: -74.0060, radius: 100 },
];


export default function DashboardClient({ user }: DashboardClientProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [attendanceStatus, setAttendanceStatus] = useState<AttendanceStatus>("Clocked Out");
  const [clockInTime, setClockInTime] = useState<number | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [tempRecord, setTempRecord] = useState<TempRecord | null>(null);
  
  const { toast } = useToast();

  const handlePhotoTaken = (photo: string) => {
    const status: AttendanceStatus = attendanceStatus === 'Clocked In' ? 'Clocked Out' : 'Clocked In';
    setTempRecord({ status, photo });
    setIsDialogOpen(true);
  };
  
  const handleProjectSelected = async (worksiteName: string) => {
    if (!tempRecord) return;
    
    const { status, photo } = tempRecord;
    
    setAttendanceStatus(status);
    const now = Date.now();
    setClockInTime(status === 'Clocked In' ? now : null);
    
    const record = { 
      userId: user.id,
      status, 
      time: serverTimestamp(), 
      photo, 
      worksiteName 
    };

    try {
        await addDoc(collection(db, "attendance"), record);
        toast({ title: `Clocked ${status === 'Clocked In' ? 'In' : 'Out'}`, description: `You've successfully clocked ${status === 'Clocked In' ? 'in at' : 'out from'} ${worksiteName}.` });
    } catch (error) {
        console.error("Error writing document: ", error);
        toast({ variant: "destructive", title: "Error", description: "Could not save attendance record."})
    }

    // Reset temporary state
    setIsDialogOpen(false);
    setTempRecord(null);
  };


  useEffect(() => {
    if (!user) return;
    
    const fetchLatestAttendance = async () => {
        const q = query(
            collection(db, "attendance"),
            where("userId", "==", user.id)
        );

        const querySnapshot = await getDocs(q);
        if (!querySnapshot.empty) {
            const records = querySnapshot.docs.map(doc => doc.data() as AttendanceRecord);
            // Sort on the client-side
            records.sort((a, b) => b.time.toMillis() - a.time.toMillis());
            const latestRecord = records[0];
            
            setAttendanceStatus(latestRecord.status);
            if (latestRecord.status === 'Clocked In') {
                setClockInTime(latestRecord.time.toMillis());
            }
        }
        setIsLoading(false);
    }
    
    fetchLatestAttendance();
  }, [user]);


  if (isLoading && user.role === 'labor') {
    return (
      <div className="space-y-6">
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  return (
    <>
      <div className="space-y-6">
        {user?.role === "labor" ? (
          <CameraCard
            attendanceStatus={attendanceStatus}
            clockInTime={clockInTime}
            onPhotoTaken={handlePhotoTaken}
          />
        ) : (
          <Card>
              <CardHeader>
                  <CardTitle>Welcome, {user?.name}</CardTitle>
              </CardHeader>
              <CardContent>
                  <p>Use the navigation above to manage the application.</p>
              </CardContent>
          </Card>
        )}
      </div>
      <ProjectSelectionDialog
        isOpen={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        worksites={PRELOADED_WORKSITES}
        onProjectSelect={handleProjectSelected}
      />
    </>
  );
}
