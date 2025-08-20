
"use client";

import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import type { User } from "@/lib/users";
import { Skeleton } from "../ui/skeleton";
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "../ui/card";
import { db, storage } from "@/lib/firebase";
import { collection, addDoc, query, where, getDocs, serverTimestamp, Timestamp, orderBy } from 'firebase/firestore';
import { ref, uploadString, getDownloadURL } from "firebase/storage";
import { LocationSelector } from "./LocationSelector";
import { Button } from "../ui/button";
import { ArrowLeft, IndianRupee, Calendar as CalendarIcon } from "lucide-react";
import { getWorksites, type Worksite } from "@/lib/worksites";
import { ActionCard } from "./ActionCard";
import { PaymentSummaryCard } from "./PaymentSummaryCard";
import { ProjectSummaryCard } from "./ProjectSummaryCard";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { format, isSameDay } from "date-fns";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog";
import Image from "next/image";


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
  const [sortedWorksites, setSortedWorksites] = useState<Worksite[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [attendanceStatus, setAttendanceStatus] = useState<AttendanceStatus>("Clocked Out");
  const [clockInTime, setClockInTime] = useState<number | null>(null);
  const [selectedWorksite, setSelectedWorksite] = useState<Worksite | null>(null);
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [viewingImage, setViewingImage] = useState<string | null>(null);
  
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

  useEffect(() => {
    if (user.role === 'labor' || worksites.length === 0) {
      setSortedWorksites(worksites);
      return;
    };
    
    const sortWorksitesByActivity = async () => {
        const attendanceSnapshot = await getDocs(query(collection(db, "attendance"), orderBy("time", "desc")));
        const attendanceRecords = attendanceSnapshot.docs
            .map(doc => doc.data() as AttendanceRecord)
            .filter(rec => isSameDay(rec.time.toDate(), selectedDate));

        const latestActivityMap = new Map<string, number>();
        
        attendanceRecords.forEach(record => {
            const project = worksites.find(s => s.name === record.worksiteName);
            if (project && !latestActivityMap.has(project.id) && record.status === 'Clocked In') {
                latestActivityMap.set(project.id, record.time.toMillis());
            }
        });

        const sorted = [...worksites].sort((a, b) => {
            const lastActivityA = latestActivityMap.get(a.id) || 0;
            const lastActivityB = latestActivityMap.get(b.id) || 0;
            return lastActivityB - lastActivityA;
        });

        setSortedWorksites(sorted);
    };

    sortWorksitesByActivity();
    
  }, [worksites, selectedDate, user.role]);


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
            <PaymentSummaryCard user={user} />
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
                 <ActionCard
                    attendanceStatus={attendanceStatus}
                    clockInTime={clockInTime}
                    onConfirm={handleClockInOut}
                    isProcessing={isProcessing}
                    worksiteName={selectedWorksite.name}
                 />
              </>
            )}
          </>
        ) : (
           <>
              <div className="flex flex-wrap gap-4 items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold tracking-tight">Daily Project Summaries</h2>
                  <p className="text-muted-foreground">At-a-glance view of daily labor and work lists.</p>
                </div>
                <Popover>
                    <PopoverTrigger asChild>
                    <Button
                        variant={"outline"}
                        className="w-full sm:w-[280px] justify-start text-left font-normal"
                    >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {format(selectedDate, "PPP")}
                    </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0">
                    <Calendar
                        mode="single"
                        selected={selectedDate}
                        onSelect={(day) => setSelectedDate(day || new Date())}
                        initialFocus
                        disabled={(date) => date > new Date() || date < new Date("2000-01-01")}
                    />
                    </PopoverContent>
                </Popover>
              </div>

              {isLoading ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-64 w-full" />)}
                  </div>
              ) : sortedWorksites.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {sortedWorksites.map(site => (
                        <ProjectSummaryCard 
                            key={site.id} 
                            worksite={site} 
                            selectedDate={selectedDate} 
                            onImageClick={setViewingImage}
                        />
                    ))}
                  </div>
              ) : (
                  <Card className="col-span-full flex items-center justify-center h-48">
                    <p className="text-muted-foreground">No projects found. Please add projects in the 'Projects' page.</p>
                  </Card>
              )}
           </>
        )}
      </div>

       <Dialog open={!!viewingImage} onOpenChange={() => setViewingImage(null)}>
        <DialogContent className="p-0 border-0 max-w-3xl bg-transparent shadow-none">
             <DialogHeader className="sr-only">
                <DialogTitle>Enlarged Attendance Photo</DialogTitle>
            </DialogHeader>
            <Image 
                src={viewingImage || "https://placehold.co/800x600.png"} 
                alt="Enlarged attendance photo" 
                width={800} 
                height={600} 
                className="w-full h-auto object-contain rounded-lg"
            />
        </DialogContent>
      </Dialog>
    </>
  );
}
