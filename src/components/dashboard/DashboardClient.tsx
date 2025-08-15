
"use client";

import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import type { User } from "@/lib/users";
import { CameraCard } from "./CameraCard";
import { Skeleton } from "../ui/skeleton";
import { Card, CardHeader, CardTitle, CardContent } from "../ui/card";
import { ProjectSelectionDialog } from "./ProjectSelectionDialog";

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
    time: number;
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
  
  const handleProjectSelected = (worksiteName: string) => {
    if (!tempRecord) return;
    
    const now = Date.now();
    const { status, photo } = tempRecord;
    
    setAttendanceStatus(status);
    setClockInTime(status === 'Clocked In' ? now : null);
    
    const record: Omit<AttendanceRecord, 'userId'> = { status, time: now, photo, worksiteName };
    localStorage.setItem(`geoclock_attendance_${user.id}`, JSON.stringify(record));
    
    const historyString = localStorage.getItem("geoclock_attendance_history_all");
    const history: AttendanceRecord[] = historyString ? JSON.parse(historyString) : [];
    history.push({ ...record, userId: user.id });
    localStorage.setItem("geoclock_attendance_history_all", JSON.stringify(history));
    
    toast({ title: `Clocked ${status === 'Clocked In' ? 'In' : 'Out'}`, description: `You've successfully clocked ${status === 'Clocked In' ? 'in at' : 'out from'} ${worksiteName}.` });

    // Reset temporary state
    setIsDialogOpen(false);
    setTempRecord(null);
  };


  useEffect(() => {
    const savedAttendance = localStorage.getItem(`geoclock_attendance_${user.id}`);
    if (savedAttendance) {
        try {
            const { status, time } = JSON.parse(savedAttendance);
            setAttendanceStatus(status);
            if (status === 'Clocked In') {
              setClockInTime(time);
            }
        } catch (e) {
            console.error("Failed to parse attendance", e);
            localStorage.removeItem(`geoclock_attendance_${user.id}`);
        }
    }
    setIsLoading(false);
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
