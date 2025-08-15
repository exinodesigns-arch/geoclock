
"use client";

import { useState, useEffect, useCallback } from "react";
import { getDistance } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { suggestLocations, type SuggestLocationsOutput } from "@/ai/flows/suggest-locations";
import { getAuthenticatedUser, type User } from "@/lib/users";
import { LocationSelector } from "./LocationSelector";
import { AttendanceCard } from "./AttendanceCard";
import { LocationCard } from "./LocationCard";
import { SelfieCard } from "./SelfieCard";
import { Skeleton } from "../ui/skeleton";
import { Card, CardHeader, CardTitle, CardContent } from "../ui/card";

type Worksite = {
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
    selfie: string | null;
};

export default function DashboardClient() {
  const [isLoading, setIsLoading] = useState(true);
  const [worksite, setWorksite] = useState<Worksite | null>(null);
  const [suggestedLocations, setSuggestedLocations] = useState<SuggestLocationsOutput["suggestedLocations"]>([]);
  const [currentPosition, setCurrentPosition] = useState<Position | null>(null);
  const [attendanceStatus, setAttendanceStatus] = useState<AttendanceStatus>("Clocked Out");
  const [clockInTime, setClockInTime] = useState<number | null>(null);
  const [isInsideGeofence, setIsInsideGeofence] = useState(false);
  const [selfie, setSelfie] = useState<string | null>(null);
  const { toast } = useToast();
  const [user, setUser] = useState<User | null>(null);


  const updateAttendanceHistory = (newRecord: AttendanceRecord) => {
    const historyString = localStorage.getItem("geoclock_attendance_history_all");
    const history: AttendanceRecord[] = historyString ? JSON.parse(historyString) : [];
    history.push(newRecord);
    localStorage.setItem("geoclock_attendance_history_all", JSON.stringify(history));
  };

  const handleSetWorksite = useCallback((location: { latitude: number; longitude: number }) => {
    const newWorksite = { ...location, radius: 100 }; // Default 100m radius
    setWorksite(newWorksite);
    localStorage.setItem("geoclock_worksite", JSON.stringify(newWorksite));
    toast({
        title: "Worksite Set",
        description: "Your worksite has been successfully configured.",
    });
  }, [toast]);

  const handleClockIn = useCallback(() => {
    if (!user) return;
    if (!selfie) {
        toast({
            variant: "destructive",
            title: "Selfie Required",
            description: "Please take a selfie before clocking in.",
        });
        return;
    }
    const now = Date.now();
    const newStatus: AttendanceStatus = "Clocked In";
    setAttendanceStatus(newStatus);
    setClockInTime(now);
    const record = { status: newStatus, time: now, selfie };
    localStorage.setItem(`geoclock_attendance_${user.id}`, JSON.stringify(record));
    updateAttendanceHistory({ ...record, userId: user.id });
    toast({ title: "Clocked In", description: `You've successfully clocked in.` });
  }, [toast, selfie, user]);
  
  const handleClockOut = useCallback(() => {
    if (!user) return;
    const now = Date.now();
    const newStatus: AttendanceStatus = "Clocked Out";
    setAttendanceStatus(newStatus);
    setClockInTime(null);
    setSelfie(null); // Clear selfie on clock out
    const record = { status: newStatus, time: now, selfie: null };
    localStorage.setItem(`geoclock_attendance_${user.id}`, JSON.stringify(record));
    updateAttendanceHistory({ ...record, userId: user.id });
    toast({ title: "Clocked Out", description: "You've successfully clocked out." });
  }, [toast, user]);

  const handleSelfieTaken = useCallback((imageDataUrl: string) => {
    setSelfie(imageDataUrl);
  }, []);

  useEffect(() => {
    const authenticatedUser = getAuthenticatedUser();
    setUser(authenticatedUser);

    if (!authenticatedUser) {
        setIsLoading(false);
        return;
    }
    // Load persisted data
    const savedWorksite = localStorage.getItem("geoclock_worksite");
    if (savedWorksite) {
      setWorksite(JSON.parse(savedWorksite));
    }
    
    const savedAttendance = localStorage.getItem(`geoclock_attendance_${authenticatedUser.id}`);
    if (savedAttendance) {
        const {status, time, selfie: savedSelfie} = JSON.parse(savedAttendance);
        setAttendanceStatus(status);
        setClockInTime(time);
        setSelfie(savedSelfie);
    }

    if (authenticatedUser.role === 'labor') {
        // Fetch AI suggestions or load from cache
        const fetchSuggestions = async () => {
            try {
                // Mock location history for AI suggestion
                const locationHistory = JSON.stringify([
                    { lat: 37.7749, lon: -122.4194, timestamp: "2023-10-26T09:05:00Z" },
                    { lat: 34.0522, lon: -118.2437, timestamp: "2023-10-27T14:30:00Z" },
                    { lat: 37.7749, lon: -122.4194, timestamp: "2023-10-28T09:01:00Z" },
                    { lat: 40.7128, lon: -74.0060, timestamp: "2023-10-28T08:59:00Z" },
                    { lat: 37.7749, lon: -122.4194, timestamp: "2023-10-29T17:05:00Z" },
                ]);
                
                const result = await suggestLocations({ locationHistory });
                setSuggestedLocations(result.suggestedLocations);
            } catch (error) {
                console.error("AI suggestion error:", error);
                toast({ variant: "destructive", title: "AI Error", description: "Could not fetch location suggestions." });
            } finally {
                setIsLoading(false);
            }
        };
        fetchSuggestions();
    } else {
        setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    if (user?.role !== 'labor') return;

    // Geolocation watcher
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
        toast({ variant: "destructive", title: "Geolocation Error", description: "Could not get your location. Please enable location services." });
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );

    return () => navigator.geolocation.clearWatch(watcher);
  }, [toast, user]);

  useEffect(() => {
    // Geofence check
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
    }
  }, [currentPosition, worksite, isInsideGeofence]);

  if (isLoading) {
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
        suggestions={suggestedLocations}
        onSelectWorksite={handleSetWorksite}
        isLoading={isLoading}
      />
    );
  }

  return (
    <div className="space-y-6">
       {user?.role === "labor" ? (
        <>
            <AttendanceCard
                status={attendanceStatus}
                clockInTime={clockInTime}
                onClockIn={handleClockIn}
                onClockOut={handleClockOut}
                isClockInDisabled={!selfie || !isInsideGeofence}
            />
            <SelfieCard onSelfieTaken={handleSelfieTaken} selfie={selfie} />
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
