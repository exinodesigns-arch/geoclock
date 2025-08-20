
"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Skeleton } from "../ui/skeleton";
import type { Worksite } from "@/lib/worksites";
import { db } from "@/lib/firebase";
import { collection, query, where, getDocs, Timestamp } from "firebase/firestore";
import { format, isSameDay, formatDistanceStrict } from "date-fns";
import { getUsers } from "@/lib/users";
import Image from "next/image";
import { Power, PowerOff, IndianRupee, Truck, Receipt, Camera, Clock, ListTodo, Wrench, DollarSign, PlusCircle } from "lucide-react";
import { Button } from "../ui/button";
import { ScrollArea, ScrollBar } from "../ui/scroll-area";
import Link from "next/link";
import type { MaterialReceived } from "@/lib/materials";
import type { DailyExpense } from "@/lib/expenses";


// --- Data Types ---
type AttendanceRecord = {
    userId: string;
    status: "Clocked In" | "Clocked Out";
    time: Timestamp;
    photo: string | null;
    worksiteName: string;
};

type LaborActivity = {
    name: string;
    photo: string | null;
    clockIn?: Timestamp;
    clockOut?: Timestamp;
    duration?: string;
    status: 'Active' | 'Completed';
};


type WorkListItem = {
    userName: string;
    description: string;
};

type DailyWorkDetail = {
    status: 'present' | 'absent' | 'half-day';
    projectId?: string;
    workDescription?: string;
};

type ManualAttendance = {
    [date: string]: DailyWorkDetail;
};

type MonthlyAttendance = {
    userId: string;
    attendance: ManualAttendance;
};

type GalleryItem = {
    id: string;
    imageUrl: string;
    uploadedAt: Timestamp;
};

type CombinedPhoto = {
    url: string;
    time: Timestamp;
    type: 'attendance' | 'gallery';
};


// --- Component Props ---
type ProjectSummaryCardProps = {
    worksite: Worksite;
    selectedDate: Date;
    onImageClick: (imageUrl: string) => void;
};


export function ProjectSummaryCard({ worksite, selectedDate, onImageClick }: ProjectSummaryCardProps) {
    const [labor, setLabor] = useState<LaborActivity[]>([]);
    const [worklist, setWorklist] = useState<WorkListItem[]>([]);
    const [totalLaborCost, setTotalLaborCost] = useState<number>(0);
    const [materials, setMaterials] = useState<MaterialReceived[]>([]);
    const [expenses, setExpenses] = useState<DailyExpense[]>([]);
    const [photos, setPhotos] = useState<CombinedPhoto[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    
    const dateQueryParam = format(selectedDate, 'yyyy-MM-dd');

    useEffect(() => {
        const fetchDailyData = async () => {
            setIsLoading(true);
            try {
                const [users, attendanceSnapshot, manualAttendanceSnapshot, materialsSnapshot, expensesSnapshot, gallerySnapshot] = await Promise.all([
                    getUsers(),
                    getDocs(query(collection(db, "attendance"), where("worksiteName", "==", worksite.name))),
                    getDocs(collection(db, "manualAttendance")),
                    getDocs(query(collection(db, "materials"), where("projectId", "==", worksite.id))),
                    getDocs(query(collection(db, "expenses"), where("projectId", "==", worksite.id))),
                    getDocs(query(collection(db, "gallery"), where("projectId", "==", worksite.id))),
                ]);
                const usersMap = new Map(users.map(u => [u.id, u]));

                const dateStr = format(selectedDate, 'yyyy-MM-dd');

                // Process Attendance & Labor
                const dailyAttendanceRecords = attendanceSnapshot.docs
                    .map(doc => doc.data() as AttendanceRecord)
                    .filter(rec => isSameDay(rec.time.toDate(), selectedDate))
                    .sort((a,b) => a.time.toMillis() - b.time.toMillis());
                
                const laborSessions = new Map<string, { ins: AttendanceRecord[], outs: AttendanceRecord[] }>();
                dailyAttendanceRecords.forEach(rec => {
                    if(!laborSessions.has(rec.userId)) laborSessions.set(rec.userId, {ins: [], outs: []});
                    if(rec.status === 'Clocked In') laborSessions.get(rec.userId)!.ins.push(rec);
                    else laborSessions.get(rec.userId)!.outs.push(rec);
                });

                const laborActivities: LaborActivity[] = [];
                laborSessions.forEach((sessions, userId) => {
                    const user = usersMap.get(userId);
                    if(!user) return;

                    for(let i=0; i<sessions.ins.length; i++) {
                        const clockIn = sessions.ins[i];
                        const clockOut = sessions.outs[i]; // Simple pairing
                        laborActivities.push({
                            name: user.name,
                            photo: clockIn.photo,
                            clockIn: clockIn.time,
                            clockOut: clockOut?.time,
                            duration: clockOut ? formatDistanceStrict(clockOut.time.toDate(), clockIn.time.toDate()) : 'Active',
                            status: clockOut ? 'Completed' : 'Active'
                        });
                    }
                });
                 setLabor(laborActivities.sort((a,b) => (b.clockIn?.toMillis() ?? 0) - (a.clockIn?.toMillis() ?? 0)));

                // Process Photos
                const dailyPhotos: CombinedPhoto[] = dailyAttendanceRecords.map(rec => ({
                    url: rec.photo!,
                    time: rec.time,
                    type: 'attendance',
                })).filter(p => p.url);

                const dailyGalleryPhotos = gallerySnapshot.docs
                    .map(doc => ({id: doc.id, ...doc.data()} as GalleryItem))
                    .filter(item => isSameDay(item.uploadedAt.toDate(), selectedDate))
                    .map(item => ({ url: item.imageUrl, time: item.uploadedAt, type: 'gallery' as const }));
                
                setPhotos([...dailyPhotos, ...dailyGalleryPhotos].sort((a, b) => b.time.toMillis() - a.time.toMillis()));

                // Process Worklist and Labor Cost from Manual Attendance
                const dailyWorklist: WorkListItem[] = [];
                let cost = 0;
                manualAttendanceSnapshot.forEach(doc => {
                    const data = doc.data() as MonthlyAttendance;
                    const dailyDetail = data.attendance[dateStr];
                    const user = usersMap.get(data.userId);

                    if (dailyDetail && dailyDetail.projectId === worksite.id && user) {
                         if (dailyDetail.workDescription) {
                            dailyWorklist.push({ userName: user.name, description: dailyDetail.workDescription });
                        }
                        if (user.wage) {
                            if (dailyDetail.status === 'present') cost += user.wage;
                            else if (dailyDetail.status === 'half-day') cost += user.wage / 2;
                        }
                    }
                });
                setWorklist(dailyWorklist);
                setTotalLaborCost(cost);
                
                // Process Materials
                const dailyMaterials = materialsSnapshot.docs
                    .map(doc => ({id: doc.id, ...doc.data()} as MaterialReceived))
                    .filter(item => isSameDay(item.receivedAt.toDate(), selectedDate));
                setMaterials(dailyMaterials);
                
                // Process Expenses
                const dailyExpenses = expensesSnapshot.docs
                    .map(doc => ({id: doc.id, ...doc.data()} as DailyExpense))
                    .filter(item => isSameDay(item.expenseDate.toDate(), selectedDate));
                setExpenses(dailyExpenses);

            } catch (error) {
                console.error(`Failed to fetch data for ${worksite.name}`, error);
            } finally {
                setIsLoading(false);
            }
        };

        fetchDailyData();
    }, [worksite, selectedDate]);

    if (isLoading) {
        return <Skeleton className="h-[32rem] w-full" />;
    }

    return (
        <Card className="flex flex-col h-full">
            <CardHeader>
                <CardTitle className="text-xl">{worksite.name}</CardTitle>
                <CardDescription>{worksite.location}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 flex-grow">
                <div className="space-y-3">
                     <InfoSection icon={<Camera className="h-4 w-4 text-muted-foreground" />} title="Today's Photos">
                         {photos.length > 0 ? (
                            <ScrollArea className="w-full whitespace-nowrap rounded-md">
                                <div className="flex w-max space-x-4 p-1">
                                    {photos.map((photo, index) => (
                                        <button key={index} onClick={() => onImageClick(photo.url)} className="focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 rounded-md">
                                        <Image
                                            src={photo.url}
                                            alt="Project photo"
                                            width={80}
                                            height={80}
                                            className="h-20 w-20 rounded-md object-cover"
                                            data-ai-hint="construction site photo"
                                        />
                                        </button>
                                    ))}
                                </div>
                                <ScrollBar orientation="horizontal" />
                            </ScrollArea>
                         ) : <p className="text-sm text-muted-foreground">No photos for today.</p>}
                     </InfoSection>

                    <InfoSection icon={null} title="Today's Labor & Cost">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                {labor.length > 0 ? (
                                    <div className="text-sm space-y-2">
                                        {labor.slice(0, 3).map((l, index) => (
                                            <div key={`${l.name}-${l.clockIn?.seconds ?? index}`} className="flex justify-between items-center">
                                                <div className="flex items-center gap-2">
                                                    <Button variant="ghost" className="h-auto w-auto p-0" onClick={() => l.photo && onImageClick(l.photo)} disabled={!l.photo}>
                                                        <Image src={l.photo || `https://placehold.co/40x40.png`} alt={`Photo of ${l.name}`} width={24} height={24} className="rounded-full border object-cover"/>
                                                    </Button>
                                                    <span className="truncate">{l.name}</span>
                                                </div>
                                                <div className="flex items-center gap-1.5 shrink-0">
                                                {l.status === 'Active' ? (
                                                    <Power className="h-5 w-5 text-green-600" title="Active" />
                                                ) : (
                                                    <PowerOff className="h-5 w-5 text-muted-foreground" title="Completed" />
                                                )}
                                                <span className="text-xs text-muted-foreground">{l.clockIn ? format(l.clockIn.toDate(), 'p') : ''}</span>
                                                </div>
                                            </div>
                                        ))}
                                        {labor.length > 3 && <p className="text-xs text-muted-foreground mt-1">+ {labor.length - 3} more</p>}
                                    </div>
                                ) : (
                                    <p className="text-sm text-muted-foreground">No labor activity.</p>
                                )}
                            </div>
                            <div className="space-y-2 text-right">
                                <div className="flex items-center justify-end gap-1.5 text-xl font-bold">
                                    <IndianRupee className="h-5 w-5 text-muted-foreground" />
                                    <span>{totalLaborCost.toFixed(2)}</span>
                                </div>
                            </div>
                        </div>
                    </InfoSection>
                 
                    <InfoSection icon={null} title="Today's Work List">
                         {worklist.length > 0 ? (
                             <ul className="text-sm space-y-1 list-disc list-inside">
                                 {worklist.slice(0, 2).map((item, index) => <li key={index} className="truncate" title={item.description}>{item.description}</li>)}
                                 {worklist.length > 2 && <li className="text-xs text-muted-foreground list-none mt-1">+ {worklist.length - 2} more tasks</li>}
                             </ul>
                        ) : <p className="text-sm text-muted-foreground">No work assigned.</p>}
                    </InfoSection>

                    <InfoSection icon={<Truck className="h-4 w-4 text-muted-foreground" />} title="Materials Received">
                        {materials.length > 0 ? (
                             <ul className="text-sm space-y-1">
                                 {materials.slice(0, 2).map(item => <li key={item.id} className="truncate">{item.quantity} {item.unit} of {item.materialName}</li>)}
                                 {materials.length > 2 && <li className="text-xs text-muted-foreground mt-1">+ {materials.length - 2} more items</li>}
                             </ul>
                        ) : <p className="text-sm text-muted-foreground">No materials received.</p>}
                    </InfoSection>
                    
                    <InfoSection icon={<Receipt className="h-4 w-4 text-muted-foreground" />} title="Daily Expenses">
                         {expenses.length > 0 ? (
                             <ul className="text-sm space-y-1">
                                 {expenses.slice(0, 2).map(item => <li key={item.id} className="truncate">{item.description}: ₹{item.amount.toFixed(2)}</li>)}
                                 {expenses.length > 2 && <li className="text-xs text-muted-foreground mt-1">+ {expenses.length - 2} more expenses</li>}
                             </ul>
                        ) : <p className="text-sm text-muted-foreground">No expenses logged.</p>}
                    </InfoSection>
                </div>
            </CardContent>
             <CardFooter className="border-t pt-4 px-4 pb-4">
                <div className="flex justify-between items-center w-full gap-2">
                    <Button asChild variant="outline" size="sm" className="flex-1">
                        <Link href={`/detailed-logs?projectId=${worksite.id}&date=${dateQueryParam}`}>
                            <PlusCircle className="mr-2 h-4 w-4" />
                            Work List
                        </Link>
                    </Button>
                    <Button asChild variant="outline" size="sm" className="flex-1">
                        <Link href={`/materials?projectId=${worksite.id}&date=${dateQueryParam}`}>
                            <PlusCircle className="mr-2 h-4 w-4" />
                            Materials
                        </Link>
                    </Button>
                     <Button asChild variant="outline" size="sm" className="flex-1">
                        <Link href={`/expenses?projectId=${worksite.id}&date=${dateQueryParam}`}>
                           <PlusCircle className="mr-2 h-4 w-4" />
                            Expenses
                        </Link>
                    </Button>
                </div>
            </CardFooter>
        </Card>
    );
}

function InfoSection({ icon, title, children }: { icon: React.ReactNode, title: string, children: React.ReactNode }) {
    return (
        <div className="border-t pt-3">
            <div className="flex items-center gap-2 mb-2">
                {icon}
                <h4 className="font-semibold text-sm">{title}</h4>
            </div>
            {children}
        </div>
    )
}
