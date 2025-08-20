
"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { LogIn, LogOut, Clock } from "lucide-react";
import Image from "next/image";
import { format, isSameDay, formatDistanceStrict } from "date-fns";
import { db } from "@/lib/firebase";
import { collection, query, where, getDocs, Timestamp } from 'firebase/firestore';
import type { User } from "@/lib/users";
import { getUsers } from "@/lib/users";
import { Skeleton } from "../ui/skeleton";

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
};

type ProjectActivityProps = {
    selectedProjectId: string | null;
    selectedDate: Date;
}

export function ProjectActivity({ selectedProjectId, selectedDate }: ProjectActivityProps) {
    const [workSessions, setWorkSessions] = useState<WorkSession[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const fetchActivities = async () => {
            if (!selectedProjectId) {
                setWorkSessions([]);
                setIsLoading(false);
                return;
            }
            
            setIsLoading(true);
            try {
                const [users, attendanceSnapshot] = await Promise.all([
                    getUsers(),
                    getDocs(query(collection(db, "attendance"), 
                        where("worksiteName", "==", selectedProjectId)
                    )),
                ]);
                
                const usersMap = new Map(users.map(u => [u.id, u]));
                const allActivities = attendanceSnapshot.docs
                    .map(doc => doc.data() as AttendanceRecord)
                    .filter(record => isSameDay(record.time.toDate(), selectedDate))
                    .sort((a, b) => a.time.toMillis() - b.time.toMillis());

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
                        // This simple pairing assumes outs correspond to ins in order.
                        // A more robust solution might be needed for complex cases.
                        const clockOut = outs[i];
                        const duration = clockOut 
                            ? formatDistanceStrict(clockOut.time.toDate(), clockIn.time.toDate())
                            : "Active";

                        pairedSessions.push({ user, clockIn, clockOut, duration });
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
                                <TableHead>Clock In</TableHead>
                                <TableHead>Clock Out</TableHead>
                                <TableHead>Duration</TableHead>
                            </TableRow>
                        </TableHeader>
                         <TableBody>
                            {workSessions.length > 0 ? workSessions.map((session, index) => (
                                <TableRow key={index}>
                                    <TableCell className="font-medium">{session.user.name}</TableCell>
                                    <TableCell>
                                        <div className="flex items-center gap-2">
                                            {session.clockIn.photo && <Image src={session.clockIn.photo} alt="Clock in" width={32} height={32} className="rounded-full border" />}
                                            <span>{format(session.clockIn.time.toDate(), "p")}</span>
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

    