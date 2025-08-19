
"use client";

import { useEffect, useState } from "react";
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@/components/ui/card";
import { db } from "@/lib/firebase";
import { collection, query, orderBy, limit, getDocs, Timestamp, where } from "firebase/firestore";
import { getUsers, type User } from "@/lib/users";
import { getWorksites, type Worksite } from "@/lib/worksites";
import { Skeleton } from "@/components/ui/skeleton";
import Image from "next/image";
import { format } from "date-fns";
import { Badge } from "../ui/badge";
import { LogIn, LogOut } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { AttendanceRecord } from "./DashboardClient";

type DailyWorkDetail = {
    status: 'present' | 'absent' | 'half-day';
    overtime?: number;
    workDescription?: string;
};

type ManualAttendance = {
    [date: string]: DailyWorkDetail;
};

type MonthlyAttendance = {
    userId: string;
    month: number;
    year: number;
    attendance: ManualAttendance;
};

type FullActivity = AttendanceRecord & {
    user: User;
    workDescription?: string;
};

export function ProjectActivity() {
    const [activities, setActivities] = useState<FullActivity[]>([]);
    const [filteredActivities, setFilteredActivities] = useState<FullActivity[]>([]);
    const [worksites, setWorksites] = useState<Worksite[]>([]);
    const [selectedProjectId, setSelectedProjectId] = useState<string>("all");
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const fetchActivities = async () => {
            setIsLoading(true);
            try {
                const [users, sites, attendanceSnapshot, manualAttendanceSnapshot] = await Promise.all([
                    getUsers(),
                    getWorksites(),
                    getDocs(query(collection(db, "attendance"), orderBy("time", "desc"))),
                    getDocs(collection(db, "manualAttendance"))
                ]);
                
                const usersMap = new Map(users.map(u => [u.id, u]));
                const sitesMap = new Map(sites.map(s => [s.name, s]));
                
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
                setFilteredActivities(fullActivities);
                setWorksites(sites);

            } catch (error) {
                console.error("Error fetching recent activity:", error);
            } finally {
                setIsLoading(false);
            }
        };

        fetchActivities();
    }, []);
    
    useEffect(() => {
        if (selectedProjectId === "all") {
            setFilteredActivities(activities);
        } else {
            const selectedWorksite = worksites.find(w => w.id === selectedProjectId);
            if (selectedWorksite) {
                setFilteredActivities(activities.filter(a => a.worksiteName === selectedWorksite.name));
            }
        }
    }, [selectedProjectId, activities, worksites]);

    if (isLoading) {
        return (
            <Card>
                <CardHeader>
                     <Skeleton className="h-8 w-48" />
                     <Skeleton className="h-4 w-64" />
                </CardHeader>
                <CardContent className="space-y-4">
                     <Skeleton className="h-10 w-full" />
                     <Skeleton className="h-48 w-full" />
                </CardContent>
            </Card>
        );
    }
    
    return (
        <Card>
            <CardHeader>
                <CardTitle>Project Activity Feed</CardTitle>
                <CardDescription>Latest clock-ins and clock-outs from your team, filterable by project.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                 <div className="w-full sm:w-auto">
                    <Select value={selectedProjectId} onValueChange={setSelectedProjectId} disabled={isLoading}>
                         <SelectTrigger className="w-full sm:w-[280px]">
                            <SelectValue placeholder="Filter by project..." />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All Projects</SelectItem>
                             {worksites.map((site) => (
                                <SelectItem key={site.id} value={site.id}>
                                {site.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
                
                <div className="rounded-md border">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Laborer</TableHead>
                                <TableHead>Event</TableHead>
                                <TableHead>Date & Time</TableHead>
                                <TableHead>Project</TableHead>
                                <TableHead>Work List</TableHead>
                                <TableHead className="text-center">Photo</TableHead>
                            </TableRow>
                        </TableHeader>
                         <TableBody>
                            {filteredActivities.length > 0 ? filteredActivities.map((activity, index) => (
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
                                        {format(activity.time.toDate(), "PPP p")}
                                    </TableCell>
                                     <TableCell>{activity.worksiteName}</TableCell>
                                     <TableCell className="text-xs max-w-xs truncate">{activity.workDescription || 'N/A'}</TableCell>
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
                                    <TableCell colSpan={6} className="h-24 text-center">No activities found for this project.</TableCell>
                                </TableRow>
                            )}
                         </TableBody>
                    </Table>
                </div>
            </CardContent>
        </Card>
    );
}


