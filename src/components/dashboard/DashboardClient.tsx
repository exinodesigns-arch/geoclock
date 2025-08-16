
"use client";

import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import type { User } from "@/lib/users";
import { CameraCard } from "./CameraCard";
import { Skeleton } from "../ui/skeleton";
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "../ui/card";
import { db, storage } from "@/lib/firebase";
import { collection, addDoc, query, where, getDocs, serverTimestamp, Timestamp } from 'firebase/firestore';
import { ref, uploadString, getDownloadURL } from "firebase/storage";
import { LocationSelector } from "./LocationSelector";
import { Button } from "../ui/button";
import { ArrowLeft } from "lucide-react";


type Worksite = {
  name: string;
  latitude: number;
  longitude: number;
  radius: number; // in meters
};

type AttendanceStatus = "Clocked Out" | "Clocked In";

export type AttendanceRecord = {
    userId: string;
    status: AttendanceStatus;
    time: Timestamp;
    photo: string | null;
    worksiteName: string;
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
  const [isProcessing, setIsProcessing] = useState(false);
  const [attendanceStatus, setAttendanceStatus] = useState<AttendanceStatus>("Clocked Out");
  const [clockInTime, setClockInTime] = useState<number | null>(null);
  const [selectedWorksite, setSelectedWorksite] = useState<Worksite | null>(null);
  
  const { toast } = useToast();

  const handleClockInOut = async (photoDataUrl: string | null) => {
    if (!selectedWorksite) {
        toast({ variant: "destructive", title: "Error", description: "No worksite selected." });
        return;
    }
    
    if (!photoDataUrl) {
      toast({ variant: "destructive", title: "Photo Required", description: "Please take a photo to clock in or out." });
      return;
    }

    setIsProcessing(true);
    const status: AttendanceStatus = attendanceStatus === 'Clocked In' ? 'Clocked Out' : 'Clocked In';

    try {
        const timestamp = Date.now();
        const storagePath = `attendance/${user.id}/${timestamp}.webp`;
        const storageRef = ref(storage, storagePath);

        const uploadResult = await uploadString(storageRef, photoDataUrl, 'data_url');
        const photoUrl = await getDownloadURL(uploadResult.ref);

        const record = {
            userId: user.id,
            status,
            time: serverTimestamp(),
            photo: photoUrl,
            worksiteName: selectedWorksite.name,
        };

        await addDoc(collection(db, "attendance"), record);

        setAttendanceStatus(status);
        const now = Date.now();
        setClockInTime(status === 'Clocked In' ? now : null);
        
        if (status === 'Clocked Out') {
            setSelectedWorksite(null);
        }

        toast({ title: `Successfully Clocked ${status === 'Clocked In' ? 'In' : 'Out'}`, description: `You've clocked ${status === 'Clocked In' ? 'in at' : 'out from'} ${selectedWorksite.name}.` });
    } catch (error) {
        console.error("Error processing attendance: ", error);
        toast({ variant: "destructive", title: "Error", description: "Could not save attendance record. Please try again." });
    } finally {
        setIsProcessing(false);
    }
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
            records.sort((a, b) => b.time.toMillis() - a.time.toMillis());
            const latestRecord = records[0];
            
            setAttendanceStatus(latestRecord.status);
            if (latestRecord.status === 'Clocked In') {
                setClockInTime(latestRecord.time.toMillis());
                const worksite = PRELOADED_WORKSITES.find(w => w.name === latestRecord.worksiteName);
                if (worksite) {
                    setSelectedWorksite(worksite);
                }
            }
        }
        setIsLoading(false);
    }
    
    fetchLatestAttendance();
  }, [user]);


  if (isLoading && (user.role === 'labor' || user.role === 'admin')) {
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
        {(user?.role === "labor" || user?.role === "admin") ? (
          <>
            {!selectedWorksite ? (
              <LocationSelector 
                worksites={PRELOADED_WORKSITES}
                onSelectWorksite={setSelectedWorksite}
                isLoading={isLoading}
              />
            ) : (
              <>
                 <div className="flex justify-start">
                    <Button variant="outline" onClick={() => setSelectedWorksite(null)}>
                        <ArrowLeft className="mr-2 h-4 w-4" />
                        Change Project
                    </Button>
                </div>
                <CameraCard
                    attendanceStatus={attendanceStatus}
                    clockInTime={clockInTime}
                    onPhotoTaken={handleClockInOut}
                    isProcessing={isProcessing}
                    worksiteName={selectedWorksite.name}
                />
              </>
            )}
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
    </>
  );
}
