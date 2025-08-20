
"use client";

import { useState, useEffect } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { getAuthenticatedUser, getUsers, type User } from "@/lib/users";
import { useToast } from "@/hooks/use-toast";
import { db } from "@/lib/firebase";
import { collection, getDocs, Timestamp, query, where, doc, setDoc, orderBy } from 'firebase/firestore';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { format, startOfMonth, endOfMonth, eachDayOfInterval, getMonth, getYear, subMonths, addMonths, formatDistanceStrict, parseISO } from "date-fns";
import { Badge } from "../ui/badge";
import { Skeleton } from "../ui/skeleton";
import Image from "next/image";
import { LogIn, LogOut, ChevronLeft, ChevronRight, Clock } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "../ui/button";
import { cn } from "@/lib/utils";
import { getWorksites, type Worksite } from "@/lib/worksites";
import { Input } from "../ui/input";
import { Textarea } from "../ui/textarea";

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

type UserLog = {
  user: User;
  sessions: WorkSession[];
};

type AttendanceStatus = 'present' | 'absent' | 'half-day';

type DailyWorkDetail = {
    status: AttendanceStatus;
    projectId?: string;
    workDescription?: string;
    approxQty?: number;
    overtime?: number;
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

export function DetailedLogsClient() {
  const [userLogs, setUserLogs] = useState<UserLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  
  // State for manual attendance
  const [laborUsers, setLaborUsers] = useState<User[]>([]);
  const [worksites, setWorksites] = useState<Worksite[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [currentDate, setCurrentDate] = useState(new Date());
  const [manualAttendance, setManualAttendance] = useState<ManualAttendance>({});
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const authUser = getAuthenticatedUser();
    if (!authUser || (authUser.role !== 'admin' && authUser.role !== 'site-engineer')) {
      toast({ variant: "destructive", title: "Unauthorized", description: "You do not have access to this page." });
      router.push("/dashboard");
      return;
    }
    
    const projectIdFromParams = searchParams.get('projectId');
    const dateFromParams = searchParams.get('date');

    const fetchData = async () => {
      try {
        const [allUsers, sites, recordsSnapshot] = await Promise.all([
          getUsers(), 
          getWorksites(),
          getDocs(query(collection(db, "attendance"), orderBy("time", "asc")))
        ]);
        
        const labors = allUsers.filter(u => u.role === 'labor');
        setLaborUsers(labors);
        setWorksites(sites);

        if (labors.length > 0) {
            setSelectedUserId(labors[0].id);
        }
        
        if (dateFromParams) {
            setCurrentDate(parseISO(dateFromParams));
        }

        const allRecords = recordsSnapshot.docs.map(doc => doc.data() as AttendanceRecord);
        
        const logs: UserLog[] = labors.map(user => {
            const userRecords = allRecords.filter(r => r.userId === user.id);
            const sessionsByUser = new Map<string, { ins: AttendanceRecord[], outs: AttendanceRecord[]}>();

            userRecords.forEach(record => {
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
                ins.forEach((clockIn, i) => {
                    const clockOut = outs[i];
                    const duration = clockOut 
                        ? formatDistanceStrict(clockOut.time.toDate(), clockIn.time.toDate())
                        : "Active";

                    pairedSessions.push({ user, clockIn, clockOut, duration });
                });
            });
            
            pairedSessions.sort((a, b) => b.clockIn.time.toMillis() - a.clockIn.time.toMillis());

            return { user, sessions: pairedSessions };
        });
        
        logs.sort((a, b) => {
            const lastA = a.sessions[0]?.clockIn.time.toMillis() || 0;
            const lastB = b.sessions[0]?.clockIn.time.toMillis() || 0;
            return lastB - lastA;
        });

        setUserLogs(logs);

      } catch (error) {
        console.error("Error fetching detailed logs:", error);
        toast({ variant: "destructive", title: "Error", description: "Could not fetch attendance logs." });
      } finally {
        setIsLoading(false);
      }
    };
    fetchData();

  }, [router, toast, searchParams]);

  useEffect(() => {
    if (!selectedUserId) return;

    const fetchManualAttendance = async () => {
        const month = getMonth(currentDate);
        const year = getYear(currentDate);
        
        const q = query(
            collection(db, "manualAttendance"),
            where("userId", "==", selectedUserId),
            where("month", "==", month),
            where("year", "==", year)
        );
        const snapshot = await getDocs(q);
        if (!snapshot.empty) {
            const data = snapshot.docs[0].data() as MonthlyAttendance;
            setManualAttendance(data.attendance);
        } else {
            setManualAttendance({});
        }
    };
    fetchManualAttendance();
  }, [selectedUserId, currentDate]);


  const handleAttendanceChange = (date: string, field: keyof DailyWorkDetail, value: any) => {
    const projectIdFromParams = searchParams.get('projectId');
    setManualAttendance(prev => ({
        ...prev,
        [date]: {
            ...prev[date],
            status: prev[date]?.status || 'absent',
            projectId: prev[date]?.projectId || projectIdFromParams || undefined,
            [field]: value,
        },
    }));
  };


  const handleSaveAttendance = async () => {
    if (!selectedUserId) return;
    setIsSaving(true);
    const month = getMonth(currentDate);
    const year = getYear(currentDate);
    const docId = `${selectedUserId}_${year}-${month}`;
    
    try {
        const attendanceDoc: MonthlyAttendance = {
            userId: selectedUserId,
            month,
            year,
            attendance: manualAttendance,
        }
        await setDoc(doc(db, "manualAttendance", docId), attendanceDoc, { merge: true });
        toast({ title: "Success", description: "Attendance has been saved." });
    } catch (error) {
        console.error("Error saving attendance:", error);
        toast({ variant: "destructive", title: "Error", description: "Could not save attendance." });
    } finally {
        setIsSaving(false);
    }
  };

  const renderCalendar = () => {
      const monthStart = startOfMonth(currentDate);
      const monthEnd = endOfMonth(currentDate);
      const days = eachDayOfInterval({ start: monthStart, end: monthEnd });
      const projectIdFromParams = searchParams.get('projectId');
      
      const userClockedInDays = new Set<string>();
      if(selectedUserId) {
        const userLog = userLogs.find(log => log.user.id === selectedUserId);
        userLog?.sessions.forEach(session => {
            if(session.clockIn) {
                 userClockedInDays.add(format(session.clockIn.time.toDate(), 'yyyy-MM-dd'));
            }
        });
      }

      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-4">
            {days.map(day => {
                const dateStr = format(day, 'yyyy-MM-dd');
                const dayDetail = manualAttendance[dateStr] || { status: 'absent', projectId: projectIdFromParams || '' };
                const attendanceStatus = dayDetail.status;
                const hasClockIn = userClockedInDays.has(dateStr);
                
                return (
                    <Card key={dateStr} className="p-3 space-y-3 flex flex-col">
                        <div className="flex items-center justify-between">
                            <span className="font-semibold text-sm">{format(day, 'd, EEE')}</span>
                            {hasClockIn && <LogIn className="h-4 w-4 text-green-500" title="Clock-in record exists" />}
                        </div>
                        <Select value={attendanceStatus} onValueChange={(val: AttendanceStatus) => handleAttendanceChange(dateStr, 'status', val)}>
                            <SelectTrigger className={cn("text-xs h-8", 
                                attendanceStatus === 'present' && "bg-green-100 border-green-300",
                                attendanceStatus === 'half-day' && "bg-yellow-100 border-yellow-300",
                                attendanceStatus === 'absent' && "bg-red-100 border-red-300",
                            )}>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="present">Full Day</SelectItem>
                                <SelectItem value="half-day">Half Day</SelectItem>
                                <SelectItem value="absent">Absent</SelectItem>
                            </SelectContent>
                        </Select>

                        <Select value={dayDetail.projectId || ''} onValueChange={(val) => handleAttendanceChange(dateStr, 'projectId', val)}>
                            <SelectTrigger className="text-xs h-8"><SelectValue placeholder="Select Project" /></SelectTrigger>
                            <SelectContent>
                                {worksites.map(site => <SelectItem key={site.id} value={site.id}>{site.name}</SelectItem>)}
                            </SelectContent>
                        </Select>

                        <Textarea 
                            placeholder="Work description..."
                            className="text-xs min-h-[60px]"
                            value={dayDetail.workDescription || ''}
                            onChange={(e) => handleAttendanceChange(dateStr, 'workDescription', e.target.value)}
                         />
                         
                         <Input 
                            type="number"
                            placeholder="Approx. Qty"
                            className="text-xs h-8"
                            value={dayDetail.approxQty || ''}
                            onChange={(e) => handleAttendanceChange(dateStr, 'approxQty', e.target.valueAsNumber)}
                        />

                        <Input
                           type="number"
                           placeholder="OT: 0"
                           className="text-xs h-8"
                           value={dayDetail.overtime || ''}
                           onChange={(e) => handleAttendanceChange(dateStr, 'overtime', e.target.valueAsNumber)}
                        />
                    </Card>
                );
            })}
        </div>
      );
  };
  
  if (isLoading) {
    return (
      <div className="space-y-4">
        {[...Array(3)].map((_, i) => (
            <Card key={i}>
                <CardHeader><Skeleton className="h-6 w-48" /></CardHeader>
                <CardContent><Skeleton className="h-40 w-full" /></CardContent>
            </Card>
        ))}
      </div>
    )
  }
  
  return (
    <Card>
      <CardContent className="p-4 sm:p-6">
        <Tabs defaultValue={searchParams.get('projectId') ? "manual" : "logs"}>
          <TabsList className="grid w-full grid-cols-1 sm:grid-cols-3">
            <TabsTrigger value="logs">Attendance Log</TabsTrigger>
            <TabsTrigger value="manual">Manual Attendance</TabsTrigger>
            <TabsTrigger value="payment">Payment Reports</TabsTrigger>
          </TabsList>
          
          <TabsContent value="logs" className="mt-4">
             {userLogs.length === 0 ? (
                 <div className="text-center text-muted-foreground py-16 border rounded-lg">
                    <p>No labor users found or no attendance has been recorded yet.</p>
                </div>
             ) : (
                <div className="space-y-6">
                    {userLogs.map(({ user, sessions }) => (
                    <Card key={user.id}>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-3">
                                {sessions[0]?.clockIn.photo && (
                                     <Image
                                        src={sessions[0].clockIn.photo}
                                        alt={`Photo of ${user.name}`}
                                        width={40}
                                        height={40}
                                        className="rounded-full border"
                                    />
                                )}
                                <span>{user.name}'s Log</span>
                            </CardTitle>
                            <CardDescription>ID: {user.laborId}</CardDescription>
                        </CardHeader>
                        <CardContent>
                            {sessions.length > 0 ? (
                                <div className="rounded-md border">
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Worksite</TableHead>
                                                <TableHead>Clock In</TableHead>
                                                <TableHead>Clock Out</TableHead>
                                                <TableHead>Duration</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {sessions.map((session, idx) => (
                                                <TableRow key={idx}>
                                                    <TableCell>{session.clockIn.worksiteName}</TableCell>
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
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </div>
                            ) : <p className="text-muted-foreground text-sm text-center py-4">No records found for this user.</p>}
                        </CardContent>
                    </Card>
                    ))}
                </div>
             )}
          </TabsContent>

          <TabsContent value="manual" className="mt-4">
            <Card>
                <CardHeader>
                    <CardTitle>Mark Manual Attendance</CardTitle>
                    <CardDescription>Select a laborer and month to mark attendance, project, overtime, and work details. This will be used for payment calculations.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="flex flex-wrap gap-4 items-center">
                       <Select value={selectedUserId} onValueChange={setSelectedUserId} disabled={laborUsers.length === 0}>
                           <SelectTrigger className="w-full sm:w-[250px]">
                               <SelectValue placeholder="Select a Laborer" />
                           </SelectTrigger>
                           <SelectContent>
                               {laborUsers.map(u => <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>)}
                           </SelectContent>
                       </Select>
                       <div className="flex items-center gap-2">
                           <Button variant="outline" size="icon" onClick={() => setCurrentDate(subMonths(currentDate, 1))}><ChevronLeft className="h-4 w-4" /></Button>
                           <span className="font-semibold w-32 text-center">{format(currentDate, 'MMMM yyyy')}</span>
                           <Button variant="outline" size="icon" onClick={() => setCurrentDate(addMonths(currentDate, 1))}><ChevronRight className="h-4 w-4" /></Button>
                       </div>
                    </div>
                    {selectedUserId ? renderCalendar() : <p className="text-muted-foreground text-center py-8">Please select a laborer to view the calendar.</p>}

                     <div className="flex justify-end pt-4">
                        <Button onClick={handleSaveAttendance} disabled={isSaving || !selectedUserId}>
                            {isSaving ? "Saving..." : "Save Attendance"}
                        </Button>
                    </div>
                </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="payment" className="mt-4">
            <PaymentReportsTab allUsers={laborUsers} />
          </TabsContent>

        </Tabs>
      </CardContent>
    </Card>
  );
}


function PaymentReportsTab({ allUsers }: { allUsers: User[] }) {
    const [monthlyAttendance, setMonthlyAttendance] = useState<MonthlyAttendance[]>([]);
    const [currentDate, setCurrentDate] = useState(new Date());
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const fetchAttendance = async () => {
            setIsLoading(true);
            const month = getMonth(currentDate);
            const year = getYear(currentDate);

            const q = query(
                collection(db, "manualAttendance"),
                where("month", "==", month),
                where("year", "==", year)
            );
            const snapshot = await getDocs(q);
            const attendanceData = snapshot.docs.map(d => d.data() as MonthlyAttendance);
            setMonthlyAttendance(attendanceData);
            setIsLoading(false);
        };
        fetchAttendance();
    }, [currentDate]);

    const calculateReport = (user: User) => {
        const userAttendance = monthlyAttendance.find(att => att.userId === user.id);
        let totalDays = 0;
        let totalOt = 0;
        
        if(userAttendance) {
            for (const dailyWork of Object.values(userAttendance.attendance)) {
                if (dailyWork.status === 'present') totalDays += 1;
                if (dailyWork.status === 'half-day') totalDays += 0.5;
                if (dailyWork.overtime) totalOt += dailyWork.overtime;
            }
        }
        
        const dailyWage = user.wage || 0;
        const advance = user.advance || 0;
        const wagePay = totalDays * dailyWage;
        // Assuming OT pay is double the hourly rate for an 8-hour day
        const otPay = (dailyWage / 8) * 2 * totalOt;
        const grossPay = wagePay + otPay;
        const netPay = grossPay - advance;

        return { totalDays, wagePay, otHours: totalOt, otPay, grossPay, advance, netPay };
    };
    
    if (isLoading) {
        return <Skeleton className="h-96 w-full" />
    }

    return (
        <Card>
            <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <CardTitle>Monthly Payment Report</CardTitle>
                        <CardDescription>Calculated based on manually marked attendance and overtime.</CardDescription>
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
                                <TableHead>Advance</TableHead>
                                <TableHead className="font-bold">Net Payable</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                           {allUsers.length > 0 ? allUsers.map(user => {
                               const { totalDays, wagePay, otHours, otPay, grossPay, advance, netPay } = calculateReport(user);
                               return (
                                   <TableRow key={user.id}>
                                       <TableCell className="font-medium">{user.name}</TableCell>
                                       <TableCell>{totalDays}</TableCell>
                                       <TableCell>₹{wagePay.toFixed(2)}</TableCell>
                                       <TableCell>{otHours}</TableCell>
                                       <TableCell>₹{otPay.toFixed(2)}</TableCell>
                                       <TableCell>₹{grossPay.toFixed(2)}</TableCell>
                                       <TableCell className="text-red-600">-₹{advance.toFixed(2)}</TableCell>
                                       <TableCell className="font-bold">₹{netPay.toFixed(2)}</TableCell>
                                   </TableRow>
                               )
                           }) : (
                               <TableRow>
                                   <TableCell colSpan={8} className="h-24 text-center">No labor users found.</TableCell>
                               </TableRow>
                           )}
                        </TableBody>
                    </Table>
                </div>
            </CardContent>
        </Card>
    )
}
