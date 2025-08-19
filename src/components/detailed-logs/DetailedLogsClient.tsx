
"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { getAuthenticatedUser, getUsers, type User } from "@/lib/users";
import { useToast } from "@/hooks/use-toast";
import { db } from "@/lib/firebase";
import { collection, getDocs, Timestamp, query, where, doc, setDoc } from 'firebase/firestore';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { format, startOfMonth, endOfMonth, eachDayOfInterval, getMonth, getYear, subMonths, addMonths } from "date-fns";
import { Badge } from "../ui/badge";
import { Skeleton } from "../ui/skeleton";
import Image from "next/image";
import { LogIn, LogOut, ChevronLeft, ChevronRight } from "lucide-react";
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

type UserLog = {
  user: User;
  records: AttendanceRecord[];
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

    const fetchData = async () => {
      try {
        const [allUsers, sites] = await Promise.all([getUsers(), getWorksites()]);
        
        const labors = allUsers.filter(u => u.role === 'labor');
        setLaborUsers(labors);
        setWorksites(sites);

        if (labors.length > 0) {
            setSelectedUserId(labors[0].id);
        }

        const recordsSnapshot = await getDocs(collection(db, "attendance"));
        const allRecords = recordsSnapshot.docs.map(doc => doc.data() as AttendanceRecord);
        
        const logs = labors.map(user => {
            const userRecords = allRecords
                .filter(r => r.userId === user.id)
                .sort((a,b) => b.time.toMillis() - a.time.toMillis());
            return { user, records: userRecords };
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

  }, [router, toast]);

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
    setManualAttendance(prev => ({
        ...prev,
        [date]: {
            ...prev[date],
            status: prev[date]?.status || 'absent',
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
        await setDoc(doc(db, "manualAttendance", docId), attendanceDoc);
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
      
      const userClockedInDays = new Set<string>();
      if(selectedUserId) {
        const userLog = userLogs.find(log => log.user.id === selectedUserId);
        userLog?.records.forEach(rec => {
            if(rec.status === "Clocked In") {
                 userClockedInDays.add(format(rec.time.toDate(), 'yyyy-MM-dd'));
            }
        });
      }

      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-4">
            {days.map(day => {
                const dateStr = format(day, 'yyyy-MM-dd');
                const dayDetail = manualAttendance[dateStr] || { status: 'absent' };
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
        <Tabs defaultValue="logs">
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
                    {userLogs.map(({ user, records }) => (
                    <Card key={user.id}>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-3">
                                {records[0]?.photo && (
                                     <Image
                                        src={records[0].photo}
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
                            {records.length > 0 ? (
                                <div className="rounded-md border">
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Event</TableHead>
                                                <TableHead>Date & Time</TableHead>
                                                <TableHead>Worksite</TableHead>
                                                <TableHead className="text-center">Photo</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {records.map((rec, idx) => (
                                                <TableRow key={idx}>
                                                    <TableCell>
                                                        <Badge
                                                            variant={rec.status === 'Clocked In' ? 'default' : 'destructive'}
                                                            className={rec.status === 'Clocked In' ? 'bg-green-600 hover:bg-green-600/90' : ''}
                                                        >
                                                            {rec.status === 'Clocked In' ? <LogIn className="mr-2 h-4 w-4"/> : <LogOut className="mr-2 h-4 w-4"/>}
                                                            {rec.status}
                                                        </Badge>
                                                    </TableCell>
                                                    <TableCell>{format(rec.time.toDate(), "PPP p")}</TableCell>
                                                    <TableCell>{rec.worksiteName}</TableCell>
                                                    <TableCell className="text-center">
                                                    {rec.photo ? (
                                                        <Image
                                                            src={rec.photo}
                                                            alt={`Attendance photo for ${user.name}`}
                                                            width={40}
                                                            height={40}
                                                            className="rounded-full mx-auto border"
                                                        />
                                                        ) : (
                                                        "-"
                                                        )}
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
