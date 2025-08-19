
"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { LogIn, LogOut } from "lucide-react";
import Image from "next/image";
import { format, isSameDay, startOfDay, endOfDay } from "date-fns";
import { db } from "@/lib/firebase";
import { collection, query, where, getDocs, Timestamp, orderBy } from 'firebase/firestore';
import type { User } from "@/lib/users";
import { getUsers } from "@/lib/users";
import { Skeleton } from "../ui/skeleton";
import type { Worksite } from "@/lib/worksites";

// Types from other components
type AttendanceRecord = {
    userId: string;
    status: "Clocked In" | "Clocked Out";
    time: Timestamp;
    photo: string | null;
    worksiteName: string;
};

type FullActivity = AttendanceRecord & { user: User; workDescription?: string; };

type DailyWorkDetail = {
    status: 'present' | 'absent' | 'half-day';
    projectId?: string;
    workDescription?: string;
    overtime?: number;
};

type ManualAttendance = { [date: string]: DailyWorkDetail; };
type MonthlyAttendance = { userId: string; month: number; year: number; attendance: ManualAttendance; };

type ProjectActivityProps = {
    selectedProjectId: string | null;
    selectedDate: Date;
}

export function ProjectActivity({ selectedProjectId, selectedDate }: ProjectActivityProps) {
    const [activities, setActivities] = useState<FullActivity[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const fetchActivities = async () => {
            if (!selectedProjectId) {
                setActivities([]);
                setIsLoading(false);
                return;
            }
            
            setIsLoading(true);
            try {

                const [users, attendanceSnapshot, manualAttendanceSnapshot] = await Promise.all([
                    getUsers(),
                    getDocs(query(collection(db, "attendance"), 
                        where("worksiteName", "==", selectedProjectId)
                    )),
                    getDocs(collection(db, "manualAttendance"))
                ]);
                
                const usersMap = new Map(users.map(u => [u.id, u]));
                
                const manualAttendanceMap = new Map<string, string>(); // Key: 'userId-date', Value: workDescription
                const selectedDateStr = format(selectedDate, 'yyyy-MM-dd');

                manualAttendanceSnapshot.forEach(doc => {
                    const data = doc.data() as MonthlyAttendance;
                    const dailyDetail = data.attendance[selectedDateStr];
                    if (dailyDetail?.workDescription) {
                        manualAttendanceMap.set(data.userId, dailyDetail.workDescription);
                    }
                });

                const allActivities = attendanceSnapshot.docs.map(doc => doc.data() as AttendanceRecord);
                
                const dailyActivities = allActivities.filter(record => 
                    isSameDay(record.time.toDate(), selectedDate)
                );

                const fullActivities: FullActivity[] = [];
                dailyActivities.forEach(record => {
                    const user = usersMap.get(record.userId);
                    if (user) {
                        const workDescription = manualAttendanceMap.get(user.id);
                        fullActivities.push({
                            ...record,
                            user,
                            workDescription,
                        });
                    }
                });

                fullActivities.sort((a, b) => b.time.toMillis() - a.time.toMillis());

                setActivities(fullActivities);
            } catch (error) {
                console.error("Error fetching project activity:", error);
            } finally {
                setIsLoading(false);
            }
        };

        fetchActivities();
    }, [selectedProjectId, selectedDate]);
    
    if (isLoading) {
        return <Skeleton className="h-64 w-full" />
    }

    return (
        <Card>
            <CardHeader>
                <CardTitle>Labor & Photos</CardTitle>
                <CardDescription>Clock-in and out activity for the selected project and date.</CardDescription>
            </CardHeader>
            <CardContent>
                <div className="rounded-md border">
                     <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Laborer</TableHead>
                                <TableHead>Event</TableHead>
                                <TableHead>Time</TableHead>
                                <TableHead className="text-center">Photo</TableHead>
                            </TableRow>
                        </TableHeader>
                         <TableBody>
                            {activities.length > 0 ? activities.map((activity, index) => (
                                <TableRow key={index}>
                                    <TableCell className="font-medium">{activity.user.name}</TableCell>
                                    <TableCell>
                                        <Badge
                                            variant={activity.status === 'Clocked In' ? 'default' : 'destructive'}
                                            className={`ml-2 ${activity.status === 'Clocked In' ? 'bg-green-600' : ''}`}
                                        >
                                            {activity.status === 'Clocked In' ? <LogIn className="mr-1 h-3 w-3"/> : <LogOut className="mr-1 h-3 w-3"/>}
                                            {activity.status}
                                        </Badge>
                                    </TableCell>
                                     <TableCell>
                                        {format(activity.time.toDate(), "p")}
                                    </TableCell>
                                     <TableCell className="text-center">
                                         <Image
                                            src={activity.photo || `https://placehold.co/40x40.png`}
                                            alt={`Photo of ${activity.user.name}`}
                                            width={40}
                                            height={40}
                                            className="rounded-full border object-cover mx-auto"
                                        />
                                     </TableCell>
                                </TableRow>
                            )) : (
                                <TableRow>
                                    <TableCell colSpan={4} className="h-24 text-center">No activities found for this project on the selected date.</TableCell>
                                </TableRow>
                            )}
                         </TableBody>
                    </Table>
                </div>
            </CardContent>
        </Card>
    );
}
