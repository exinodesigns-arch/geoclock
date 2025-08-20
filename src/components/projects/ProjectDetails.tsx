
"use client";

import { useState, useEffect } from "react";
import type { Worksite } from "@/lib/worksites";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { LogIn, LogOut, ChevronLeft, ChevronRight, Clock } from "lucide-react";
import Image from "next/image";
import { format, getMonth, getYear, subMonths, addMonths, formatDistanceStrict } from "date-fns";
import { db } from "@/lib/firebase";
import { collection, query, where, getDocs, Timestamp } from 'firebase/firestore';
import type { User } from "@/lib/users";
import { getUsers } from "@/lib/users";
import { Skeleton } from "../ui/skeleton";
import { Button } from "../ui/button";

type AttendanceRecord = {
    userId: string;
    status: "Clocked In" | "Clocked Out";
    time: Timestamp;
    photo: string | null;
    worksiteName: string;
};

type WorkSession = {
  user: User;
  clockIn: AttendanceRecord;
  clockOut?: AttendanceRecord;
  duration: string;
  workDescription?: string;
};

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
    const [workSessions, setWorkSessions] = useState<WorkSession[]>([]);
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
                
                const allActivities = attendanceSnapshot.docs
                    .map(doc => doc.data() as AttendanceRecord)
                    .sort((a,b) => a.time.toMillis() - b.time.toMillis());

                const sessionsByUser = new Map<string, { ins: AttendanceRecord[], outs: AttendanceRecord[]}>();

                allActivities.forEach(record => {
                    if (!sessionsByUser.has(record.userId)) {
                        sessionsByUser.set(record.userId, { ins: [], outs: [] });
                    }
                    if (record.status === 'Clocked In') {
                        sessionsByUser.get(record.userId)!.ins.push(record);
                    } else {
                        sessionsByUser.get(record.userId)!.outs.push(record);
                    }
                });
                
                const pairedSessions: WorkSession[] = [];
                sessionsByUser.forEach(({ ins, outs }, userId) => {
                    const user = usersMap.get(userId);
                    if (!user) return;

                    ins.forEach((clockIn, i) => {
                        const clockOut = outs[i];
                        const duration = clockOut 
                            ? formatDistanceStrict(clockOut.time.toDate(), clockIn.time.toDate())
                            : "Active";
                        
                        const dateStr = format(clockIn.time.toDate(), 'yyyy-MM-dd');
                        const workDescription = manualAttendanceMap.get(`${user.id}-${dateStr}`);

                        pairedSessions.push({ user, clockIn, clockOut, duration, workDescription });
                    });
                });
                
                pairedSessions.sort((a, b) => b.clockIn.time.toMillis() - a.clockIn.time.toMillis());
                setWorkSessions(pairedSessions);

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
                                <TableHead>Clock In</TableHead>
                                <TableHead>Clock Out</TableHead>
                                <TableHead>Duration</TableHead>
                                <TableHead>Work List</TableHead>
                            </TableRow>
                        </TableHeader>
                         <TableBody>
                            {workSessions.length > 0 ? workSessions.map((session, index) => (
                                <TableRow key={index}>
                                    <TableCell className="font-medium">{session.user.name}</TableCell>
                                    <TableCell>
                                        <div className="flex items-center gap-2">
                                            {session.clockIn.photo && <Image src={session.clockIn.photo} alt="Clock in" width={32} height={32} className="rounded-full border" />}
                                            <span>{format(session.clockIn.time.toDate(), "PPP p")}</span>
                                        </div>
                                    </TableCell>
                                    <TableCell>
                                        {session.clockOut ? (
                                            <div className="flex items-center gap-2">
                                                {session.clockOut.photo && <Image src={session.clockOut.photo} alt="Clock out" width={32} height={32} className="rounded-full border" />}
                                                <span>{format(session.clockOut.time.toDate(), "p")}</span>
                                            </div>
                                        ) : (
                                            <Badge variant="default" className="bg-green-600">Active</Badge>
                                        )}
                                    </TableCell>
                                     <TableCell>
                                        <div className="flex items-center gap-2 text-muted-foreground">
                                            <Clock className="h-4 w-4" />
                                            <span>{session.duration}</span>
                                        </div>
                                    </TableCell>
                                    <TableCell className="text-xs max-w-[200px] truncate">{session.workDescription || 'N/A'}</TableCell>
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
                
                const projectLabor = new Map<string, number>(); // userId -> latest timestamp
                attendanceData.forEach(att => {
                    Object.entries(att.attendance).forEach(([dateStr, details]) => {
                        if (details.projectId === project.id) {
                            const currentTimestamp = new Date(dateStr).getTime();
                            const latestTimestamp = projectLabor.get(att.userId) || 0;
                            if (currentTimestamp > latestTimestamp) {
                                projectLabor.set(att.userId, currentTimestamp);
                            }
                        }
                    });
                });

                const sortedLaborIds = Array.from(projectLabor.entries())
                    .sort((a, b) => b[1] - a[1])
                    .map(entry => entry[0]);

                setMonthlyAttendance(attendanceData);
                setLaborData(
                    allUsers.filter(u => u.role === 'labor' && projectLabor.has(u.id))
                           .sort((a, b) => sortedLaborIds.indexOf(a.id) - sortedLaborIds.indexOf(b.id))
                );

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
                               if (totalDays === 0) return null;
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
