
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
import { ArrowLeft, IndianRupee } from "lucide-react";
import { getWorksites, type Worksite } from "@/lib/worksites";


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

export default function DashboardClient({ user }: DashboardClientProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [worksites, setWorksites] = useState<Worksite[]>([]);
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
    
    const fetchInitialData = async () => {
        setIsLoading(true);
        const fetchedWorksites = await getWorksites();
        setWorksites(fetchedWorksites);

        if (user.role === 'labor') {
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
                    const worksite = fetchedWorksites.find(w => w.name === latestRecord.worksiteName);
                    if (worksite) {
                        setSelectedWorksite(worksite);
                    }
                }
            }
        }
        setIsLoading(false);
    }
    
    fetchInitialData();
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
          <>
            {(user.advance && user.advance > 0) && (
              <Card>
                  <CardHeader className="flex flex-row items-center justify-between pb-2">
                      <CardTitle className="text-sm font-medium">Advance Pending</CardTitle>
                      <IndianRupee className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                      <div className="text-2xl font-bold">₹{user.advance.toFixed(2)}</div>
                      <p className="text-xs text-muted-foreground">This amount will be deducted from your next payment.</p>
                  </CardContent>
              </Card>
            )}

            {!selectedWorksite ? (
              <LocationSelector 
                worksites={worksites}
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
                   <CardDescription>
                        You are logged in as a {user?.role}. Use the buttons in the header to navigate and manage projects, view reports, and oversee gallery uploads.
                    </CardDescription>
              </CardHeader>
              <CardContent>
                  <p>Select an option from the header to get started.</p>
              </CardContent>
          </Card>
        )}
      </div>
    </>
  );
}
