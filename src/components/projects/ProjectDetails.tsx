
"use client";

import { useState, useEffect } from "react";
import type { Worksite } from "@/lib/worksites";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { LogIn, LogOut, ChevronLeft, ChevronRight } from "lucide-react";
import Image from "next/image";
import { format, getMonth, getYear, subMonths, addMonths } from "date-fns";
import { db } from "@/lib/firebase";
import { collection, query, where, getDocs, Timestamp, orderBy } from 'firebase/firestore';
import type { User } from "@/lib/users";
import { getUsers } from "@/lib/users";
import { Skeleton } from "../ui/skeleton";
import { Button } from "../ui/button";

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

type ProjectDetailsProps = {
    project: Worksite;
}

export function ProjectDetails({ project }: ProjectDetailsProps) {
    return (
        <div className="bg-muted p-4 rounded-md border">
             <Tabs defaultValue="activity">
                <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="activity">Activity Feed</TabsTrigger>
                    <TabsTrigger value="report">Labor Report</TabsTrigger>
                </TabsList>
                <TabsContent value="activity" className="mt-4">
                    <ActivityFeed project={project} />
                </TabsContent>
                <TabsContent value="report" className="mt-4">
                    <LaborReport project={project} />
                </TabsContent>
            </Tabs>
        </div>
    )
}


function ActivityFeed({ project }: { project: Worksite }) {
    const [activities, setActivities] = useState<FullActivity[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const fetchActivities = async () => {
            setIsLoading(true);
            try {
                const [users, attendanceSnapshot, manualAttendanceSnapshot] = await Promise.all([
                    getUsers(),
                    getDocs(query(collection(db, "attendance"), where("worksiteName", "==", project.name))),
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
                
                // Sort activities by time on the client side
                fullActivities.sort((a, b) => b.time.toMillis() - a.time.toMillis());

                setActivities(fullActivities);
            } catch (error) {
                console.error("Error fetching project activity:", error);
            } finally {
                setIsLoading(false);
            }
        };

        fetchActivities();
    }, [project.name]);
    
    if (isLoading) {
        return <Skeleton className="h-64 w-full" />
    }

    return (
        <Card>
            <CardHeader>
                <CardTitle>Recent Activity</CardTitle>
                <CardDescription>Latest clock-ins and outs for {project.name}.</CardDescription>
            </CardHeader>
            <CardContent>
                <div className="rounded-md border">
                     <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Laborer</TableHead>
                                <TableHead>Event</TableHead>
                                <TableHead>Date & Time</TableHead>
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
                                        {format(activity.time.toDate(), "PPP p")}
                                    </TableCell>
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
                                    <TableCell colSpan={5} className="h-24 text-center">No activities found for this project.</TableCell>
                                </TableRow>
                            )}
                         </TableBody>
                    </Table>
                </div>
            </CardContent>
        </Card>
    );
}

function LaborReport({ project }: { project: Worksite }) {
    const [laborData, setLaborData] = useState<User[]>([]);
    const [monthlyAttendance, setMonthlyAttendance] = useState<MonthlyAttendance[]>([]);
    const [currentDate, setCurrentDate] = useState(new Date());
    const [isLoading, setIsLoading] = useState(true);
    
    useEffect(() => {
        const fetchReportData = async () => {
            setIsLoading(true);
            const month = getMonth(currentDate);
            const year = getYear(currentDate);

            try {
                const [allUsers, attendanceSnapshot] = await Promise.all([
                    getUsers(),
                    getDocs(query(collection(db, "manualAttendance"), where("month", "==", month), where("year", "==", year)))
                ]);
                
                const attendanceData = attendanceSnapshot.docs.map(d => d.data() as MonthlyAttendance);
                
                // Filter users who worked on this project this month
                const projectLaborIds = new Set<string>();
                attendanceData.forEach(att => {
                    Object.values(att.attendance).forEach(details => {
                        if (details.projectId === project.id) {
                            projectLaborIds.add(att.userId);
                        }
                    });
                });

                setMonthlyAttendance(attendanceData);
                setLaborData(allUsers.filter(u => u.role === 'labor' && projectLaborIds.has(u.id)));

            } catch (error) {
                console.error("Error fetching labor report data:", error);
            } finally {
                setIsLoading(false);
            }
        };
        fetchReportData();
    }, [currentDate, project.id]);

     const calculateReport = (user: User) => {
        const userAttendance = monthlyAttendance.find(att => att.userId === user.id);
        let totalDays = 0;
        let totalOt = 0;
        
        if(userAttendance) {
            // Only count days/OT if worked on this specific project
            for (const dailyWork of Object.values(userAttendance.attendance)) {
                if (dailyWork.projectId === project.id) {
                     if (dailyWork.status === 'present') totalDays += 1;
                    if (dailyWork.status === 'half-day') totalDays += 0.5;
                    if (dailyWork.overtime) totalOt += dailyWork.overtime;
                }
            }
        }
        
        const dailyWage = user.wage || 0;
        const wagePay = totalDays * dailyWage;
        const otPay = (dailyWage / 8) * 2 * totalOt;
        const grossPay = wagePay + otPay;

        return { totalDays, wagePay, otHours: totalOt, otPay, grossPay };
    };

    if (isLoading) {
        return <Skeleton className="h-64 w-full" />
    }

    return (
         <Card>
            <CardHeader>
                 <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <CardTitle>Monthly Labor Report</CardTitle>
                        <CardDescription>Showing costs for {project.name}.</CardDescription>
                    </div>
                     <div className="flex items-center gap-2">
                       <Button variant="outline" size="icon" onClick={() => setCurrentDate(subMonths(currentDate, 1))}><ChevronLeft className="h-4 w-4" /></Button>
                       <span className="font-semibold w-32 text-center">{format(currentDate, 'MMMM yyyy')}</span>
                       <Button variant="outline" size="icon" onClick={() => setCurrentDate(addMonths(currentDate, 1))}><ChevronRight className="h-4 w-4" /></Button>
                   </div>
                </div>
            </CardHeader>
            <CardContent>
                 <div className="rounded-md border">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Labor</TableHead>
                                <TableHead>Work Days</TableHead>
                                <TableHead>Wage Pay</TableHead>
                                <TableHead>OT Hours</TableHead>
                                <TableHead>OT Pay</TableHead>
                                <TableHead>Gross Pay</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                           {laborData.length > 0 ? laborData.map(user => {
                               const { totalDays, wagePay, otHours, otPay, grossPay } = calculateReport(user);
                               if (totalDays === 0) return null; // Don't show laborers who didn't work on this project this month
                               return (
                                   <TableRow key={user.id}>
                                       <TableCell className="font-medium">{user.name}</TableCell>
                                       <TableCell>{totalDays}</TableCell>
                                       <TableCell>₹{wagePay.toFixed(2)}</TableCell>
                                       <TableCell>{otHours}</TableCell>
                                       <TableCell>₹{otPay.toFixed(2)}</TableCell>
                                       <TableCell className="font-bold">₹{grossPay.toFixed(2)}</TableCell>
                                   </TableRow>
                               )
                           }) : (
                               <TableRow>
                                   <TableCell colSpan={6} className="h-24 text-center">No labor worked on this project for the selected month.</TableCell>
                               </TableRow>
                           )}
                           {laborData.filter(u => calculateReport(u).totalDays > 0).length === 0 && (
                                <TableRow>
                                   <TableCell colSpan={6} className="h-24 text-center">No labor worked on this project for the selected month.</TableCell>
                               </TableRow>
                           )}
                        </TableBody>
                    </Table>
                </div>
            </CardContent>
        </Card>
    );
}

    