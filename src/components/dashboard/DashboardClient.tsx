
"use client";

import { useState, useEffect } from "react";
import { getDistance } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import type { User } from "@/lib/users";
import { LocationSelector } from "./LocationSelector";
import { LocationCard } from "./LocationCard";
import { CameraCard } from "./CameraCard";
import { Skeleton } from "../ui/skeleton";
import { Card, CardHeader, CardTitle, CardContent } from "../ui/card";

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
  const [worksite, setWorksite] = useState<Worksite | null>(null);
  const [currentPosition, setCurrentPosition] = useState<Position | null>(null);
  const [attendanceStatus, setAttendanceStatus] = useState<AttendanceStatus>("Clocked Out");
  const [clockInTime, setClockInTime] = useState<number | null>(null);
  const [isInsideGeofence, setIsInsideGeofence] = useState(false);
  const { toast } = useToast();

  const handleSetWorksite = (worksite: Worksite) => {
    setWorksite(worksite);
    localStorage.setItem("geoclock_worksite", JSON.stringify(worksite));
    toast({
        title: "Worksite Set",
        description: `Your worksite has been set to ${worksite.name}.`,
    });
  };
  
  const handleClockIn = (photo: string) => {
    if (!isInsideGeofence) {
        toast({
            variant: "destructive",
            title: "Outside Worksite",
            description: "You must be inside the worksite to clock in.",
        });
        return;
    }

    const now = Date.now();
    const newStatus: AttendanceStatus = "Clocked In";
    setAttendanceStatus(newStatus);
    setClockInTime(now);
    
    const record = { status: newStatus, time: now, photo };
    localStorage.setItem(`geoclock_attendance_${user.id}`, JSON.stringify(record));

    const historyString = localStorage.getItem("geoclock_attendance_history_all");
    const history: AttendanceRecord[] = historyString ? JSON.parse(historyString) : [];
    history.push({ ...record, userId: user.id });
    localStorage.setItem("geoclock_attendance_history_all", JSON.stringify(history));
    
    toast({ title: "Clocked In", description: `You've successfully clocked in.` });
  };
  
  const handleClockOut = (photo: string) => {
    const now = Date.now();
    const newStatus: AttendanceStatus = "Clocked Out";
    setAttendanceStatus(newStatus);
    setClockInTime(null);
    
    const record = { status: newStatus, time: now, photo };
    localStorage.setItem(`geoclock_attendance_${user.id}`, JSON.stringify(record));
    
    const historyString = localStorage.getItem("geoclock_attendance_history_all");
    const history: AttendanceRecord[] = historyString ? JSON.parse(historyString) : [];
    history.push({ ...record, userId: user.id });
    localStorage.setItem("geoclock_attendance_history_all", JSON.stringify(history));

    toast({ title: "Clocked Out", description: "You've successfully clocked out." });
  };

  useEffect(() => {
    const savedWorksite = localStorage.getItem("geoclock_worksite");
    if (savedWorksite) {
      setWorksite(JSON.parse(savedWorksite));
    }
    
    const savedAttendance = localStorage.getItem(`geoclock_attendance_${user.id}`);
    if (savedAttendance) {
        try {
            const {status, time} = JSON.parse(savedAttendance);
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

  useEffect(() => {
    if (user?.role !== 'labor') return;

    if (!("geolocation" in navigator)) {
      toast({ variant: "destructive", title: "Geolocation Error", description: "Geolocation is not supported by your browser." });
      return;
    }

    const watcher = navigator.geolocation.watchPosition(
      (position) => {
        setCurrentPosition({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
      },
      (error) => {
        console.warn("Geolocation Error:", error.message);
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 }
    );

    return () => navigator.geolocation.clearWatch(watcher);
  }, [toast, user]);

  useEffect(() => {
    if (currentPosition && worksite) {
      const distance = getDistance(
        currentPosition.latitude,
        currentPosition.longitude,
        worksite.latitude,
        worksite.longitude
      );
      const isCurrentlyInside = distance < worksite.radius;
      
      if (isCurrentlyInside !== isInsideGeofence) {
        setIsInsideGeofence(isCurrentlyInside);
      }
    } else {
      setIsInsideGeofence(false);
    }
  }, [currentPosition, worksite, isInsideGeofence]);

  if (isLoading && user.role === 'labor') {
    return (
      <div className="space-y-6">
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  if (user?.role === "labor" && !worksite) {
    return (
      <LocationSelector
        worksites={PRELOADED_WORKSITES}
        onSelectWorksite={handleSetWorksite}
        isLoading={isLoading}
      />
    );
  }

  return (
    <div className="space-y-6">
       {user?.role === "labor" ? (
        <>
            <CameraCard
              attendanceStatus={attendanceStatus}
              clockInTime={clockInTime}
              onClockIn={handleClockIn}
              onClockOut={handleClockOut}
              isInsideGeofence={isInsideGeofence}
            />
            {worksite && <LocationCard
                currentPosition={currentPosition}
                worksite={worksite}
                isInside={isInsideGeofence}
            />}
        </>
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
  );
}
