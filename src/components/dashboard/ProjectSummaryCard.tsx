
"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "../ui/skeleton";
import type { Worksite } from "@/lib/worksites";
import { db } from "@/lib/firebase";
import { collection, query, where, getDocs, Timestamp } from "firebase/firestore";
import { format, isSameDay } from "date-fns";
import type { User } from "@/lib/users";
import { getUsers } from "@/lib/users";
import Image from "next/image";
import { Power, PowerOff } from "lucide-react";
import { Button } from "../ui/button";

type AttendanceRecord = {
    userId: string;
    status: "Clocked In" | "Clocked Out";
    time: Timestamp;
    photo: string | null;
};

type LaborActivity = {
    name: string;
    status: "Clocked In" | "Clocked Out";
    time: Timestamp;
    photo: string | null;
};

type WorkListItem = {
    userName: string;
    description: string;
};

type ManualAttendance = {
    [date: string]: {
        workDescription?: string;
        projectId?: string;
    };
};

type MonthlyAttendance = {
    userId: string;
    attendance: ManualAttendance;
};

type ProjectSummaryCardProps = {
    worksite: Worksite;
    selectedDate: Date;
    onImageClick: (imageUrl: string) => void;
};

export function ProjectSummaryCard({ worksite, selectedDate, onImageClick }: ProjectSummaryCardProps) {
    const [labor, setLabor] = useState<LaborActivity[]>([]);
    const [worklist, setWorklist] = useState<WorkListItem[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const fetchDailyData = async () => {
            setIsLoading(true);
            try {
                const [users, attendanceSnapshot, manualAttendanceSnapshot] = await Promise.all([
                    getUsers(),
                    getDocs(query(collection(db, "attendance"), where("worksiteName", "==", worksite.name))),
                    getDocs(collection(db, "manualAttendance"))
                ]);
                const usersMap = new Map(users.map(u => [u.id, u.name]));

                // Process Attendance
                const dailyAttendance = attendanceSnapshot.docs
                    .map(doc => doc.data() as AttendanceRecord)
                    .filter(rec => isSameDay(rec.time.toDate(), selectedDate));
                
                const latestLaborActivity = new Map<string, LaborActivity>();
                dailyAttendance.forEach(rec => {
                    const userName = usersMap.get(rec.userId);
                    if(userName) {
                        const existing = latestLaborActivity.get(rec.userId);
                        if (!existing || rec.time.toMillis() > existing.time.toMillis()) {
                             latestLaborActivity.set(rec.userId, { name: userName, status: rec.status, time: rec.time, photo: rec.photo });
                        }
                    }
                });
                setLabor(Array.from(latestLaborActivity.values()).sort((a,b) => b.time.toMillis() - a.time.toMillis()));


                // Process Worklist
                const dateStr = format(selectedDate, 'yyyy-MM-dd');
                const dailyWorklist: WorkListItem[] = [];
                manualAttendanceSnapshot.forEach(doc => {
                    const data = doc.data() as MonthlyAttendance;
                    const dailyDetail = data.attendance[dateStr];

                    if (dailyDetail && dailyDetail.projectId === worksite.id && dailyDetail.workDescription) {
                        const userName = usersMap.get(data.userId);
                        if (userName) {
                            dailyWorklist.push({ userName, description: dailyDetail.workDescription });
                        }
                    }
                });
                setWorklist(dailyWorklist);

            } catch (error) {
                console.error(`Failed to fetch data for ${worksite.name}`, error);
            } finally {
                setIsLoading(false);
            }
        };

        fetchDailyData();
    }, [worksite, selectedDate]);

    if (isLoading) {
        return <Skeleton className="h-64 w-full" />;
    }

    return (
        <Card className="flex flex-col">
            <CardHeader>
                <CardTitle className="text-xl">{worksite.name}</CardTitle>
                <CardDescription>{worksite.location}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 flex-grow">
                <div>
                    <h4 className="font-semibold mb-2 text-sm">Today's Labor</h4>
                    {labor.length > 0 ? (
                         <div className="text-sm space-y-2">
                            {labor.slice(0, 3).map(l => (
                                <div key={l.name} className="flex justify-between items-center">
                                    <div className="flex items-center gap-2">
                                         <Button 
                                            variant="ghost" 
                                            className="h-auto w-auto p-0"
                                            onClick={() => l.photo && onImageClick(l.photo)}
                                            disabled={!l.photo}
                                        >
                                            <Image 
                                                src={l.photo || `https://placehold.co/40x40.png`}
                                                alt={`Photo of ${l.name}`}
                                                width={24}
                                                height={24}
                                                className="rounded-full border object-cover"
                                            />
                                        </Button>
                                        <span>{l.name}</span>
                                    </div>
                                    {l.status === 'Clocked In' ? (
                                        <Power className="h-5 w-5 text-green-600" title="On Duty" />
                                    ) : (
                                        <PowerOff className="h-5 w-5 text-muted-foreground" title="Off Duty" />
                                    )}
                                </div>
                            ))}
                            {labor.length > 3 && <p className="text-xs text-muted-foreground mt-1">+ {labor.length - 3} more</p>}
                        </div>
                    ) : (
                        <p className="text-sm text-muted-foreground">No labor activity today.</p>
                    )}
                </div>
                 <div>
                    <h4 className="font-semibold mb-2 text-sm">Today's Work List</h4>
                     {worklist.length > 0 ? (
                         <ul className="text-sm space-y-1 list-disc list-inside">
                             {worklist.slice(0, 3).map((item, index) => (
                                <li key={index} className="truncate" title={item.description}>{item.description}</li>
                            ))}
                             {worklist.length > 3 && <li className="text-xs text-muted-foreground list-none mt-1">+ {worklist.length - 3} more tasks</li>}
                         </ul>
                    ) : (
                        <p className="text-sm text-muted-foreground">No work assigned for today.</p>
                    )}
                </div>
            </CardContent>
        </Card>
    );
}
