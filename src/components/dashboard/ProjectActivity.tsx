
"use client";

import { useState, useEffect } from "react";
import type { Worksite } from "@/lib/worksites";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { LogIn, LogOut } from "lucide-react";
import Image from "next/image";
import { format } from "date-fns";
import { db } from "@/lib/firebase";
import { collection, query, where, getDocs, Timestamp, orderBy, limit } from 'firebase/firestore';
import type { User } from "@/lib/users";
import { getUsers } from "@/lib/users";
import { Skeleton } from "../ui/skeleton";

// Types from other components - ideally these would be in a central types file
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

export function ProjectActivity() {
    const [activities, setActivities] = useState<FullActivity[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const fetchActivities = async () => {
            setIsLoading(true);
            try {
                const today = new Date();
                today.setHours(0,0,0,0);
                const tomorrow = new Date(today);
                tomorrow.setDate(tomorrow.getDate() + 1);

                const [users, attendanceSnapshot, manualAttendanceSnapshot] = await Promise.all([
                    getUsers(),
                    getDocs(query(collection(db, "attendance"), where("time", ">=", today), where("time", "<", tomorrow), orderBy("time", "desc"))),
                    getDocs(collection(db, "manualAttendance"))
                ]);
                
                const usersMap = new Map(users.map(u => [u.id, u]));
                
                const manualAttendanceMap = new Map<string, string>(); // Key: 'userId-date', Value: workDescription
                manualAttendanceSnapshot.forEach(doc => {
                    const data = doc.data() as MonthlyAttendance;
                    Object.entries(data.attendance).forEach(([dateStr, details]) => {
                        if (details.workDescription) {
                            manualAttendanceMap.set(`${data.userId}-${dateStr}`, details.workDescription);
                        }
                    });
                });

                const fullActivities: FullActivity[] = [];
                attendanceSnapshot.forEach(doc => {
                    const record = doc.data() as AttendanceRecord;
                    const user = usersMap.get(record.userId);
                    if (user) {
                        const dateStr = format(record.time.toDate(), 'yyyy-MM-dd');
                        const workDescription = manualAttendanceMap.get(`${user.id}-${dateStr}`);
                        
                        fullActivities.push({
                            ...record,
                            user,
                            workDescription,
                        });
                    }
                });
                setActivities(fullActivities);
            } catch (error) {
                console.error("Error fetching project activity:", error);
            } finally {
                setIsLoading(false);
            }
        };

        fetchActivities();
    }, []);
    
    if (isLoading) {
        return <Skeleton className="h-64 w-full" />
    }

    return (
        <Card>
            <CardHeader>
                <CardTitle>Today's Activity</CardTitle>
                <CardDescription>Latest clock-ins and outs for all projects.</CardDescription>
            </CardHeader>
            <CardContent>
                <div className="rounded-md border">
                     <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Laborer</TableHead>
                                <TableHead>Event</TableHead>
                                <TableHead>Time</TableHead>
                                <TableHead>Project</TableHead>
                                <TableHead>Work List</TableHead>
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
                                    <TableCell>{activity.worksiteName}</TableCell>
                                     <TableCell className="text-xs max-w-[200px] truncate">{activity.workDescription || 'N/A'}</TableCell>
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
                                    <TableCell colSpan={6} className="h-24 text-center">No activities found for today.</TableCell>
                                </TableRow>
                            )}
                         </TableBody>
                    </Table>
                </div>
            </CardContent>
        </Card>
    );
}
