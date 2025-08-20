
"use client";

import { useState, useEffect } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from '@/hooks/use-toast';
import { getWorksites, type Worksite } from '@/lib/worksites';
import { getUsers, type User } from '@/lib/users';
import { getMaterials, type MaterialReceived } from '@/lib/materials';
import { getExpenses, type DailyExpense } from '@/lib/expenses';
import { db } from '@/lib/firebase';
import { collection, getDocs, query, orderBy, Timestamp, where } from 'firebase/firestore';
import { format, parseISO, isSameDay, subDays, addDays } from 'date-fns';
import { Skeleton } from '../ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Popover, PopoverTrigger, PopoverContent } from '../ui/popover';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Camera, User as UserIcon, Calendar, LogIn, LogOut, Clock, Wrench, IndianRupee, Truck, Receipt, PlusCircle } from 'lucide-react';
import { Calendar as CalendarPicker } from '../ui/calendar';
import Image from 'next/image';
import { ScrollArea, ScrollBar } from '../ui/scroll-area';
import Link from 'next/link';

// --- Data Types ---
type AttendanceRecord = { userId: string; status: "Clocked In" | "Clocked Out"; time: Timestamp; photo: string | null; worksiteName: string; };
type GalleryItem = { id: string; imageUrl: string; uploadedAt: Timestamp; projectId: string; };
type DailyWorkDetail = { status: 'present' | 'absent' | 'half-day'; projectId?: string; workDescription?: string; overtime?: number; };
type ManualAttendance = { [date: string]: DailyWorkDetail; };
type MonthlyAttendance = { userId: string; attendance: ManualAttendance; };
type LaborActivity = { name: string; photo: string | null; clockIn?: Timestamp; clockOut?: Timestamp; duration?: string; status: 'Active' | 'Completed'; };
type CombinedPhoto = { url: string; time: Timestamp; type: 'attendance' | 'gallery'; };

export function DprClient() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { toast } = useToast();

  const [isLoading, setIsLoading] = useState(true);
  const [worksites, setWorksites] = useState<Worksite[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  
  // Data states
  const [currentProject, setCurrentProject] = useState<Worksite | null>(null);
  const [photos, setPhotos] = useState<CombinedPhoto[]>([]);
  const [labor, setLabor] = useState<LaborActivity[]>([]);
  const [worklist, setWorklist] = useState<{ userName: string; description: string }[]>([]);
  const [materials, setMaterials] = useState<MaterialReceived[]>([]);
  const [expenses, setExpenses] = useState<DailyExpense[]>([]);
  const [totalLaborCost, setTotalLaborCost] = useState<number>(0);

  useEffect(() => {
    const projectIdFromParams = searchParams.get('projectId');
    const dateFromParams = searchParams.get('date');

    if (dateFromParams) setSelectedDate(parseISO(dateFromParams));
    
    getWorksites().then(sites => {
      setWorksites(sites);
      if (projectIdFromParams) {
        setSelectedProjectId(projectIdFromParams);
      } else if (sites.length > 0) {
        setSelectedProjectId(sites[0].id);
      }
    });
  }, [searchParams]);

  useEffect(() => {
    if (!selectedProjectId || !selectedDate) {
        setIsLoading(false);
        return;
    };

    const project = worksites.find(w => w.id === selectedProjectId);
    setCurrentProject(project || null);
    if (!project) return;
    
    const fetchAllData = async () => {
        setIsLoading(true);
        try {
            const [users, attendanceSnapshot, manualAttendanceSnapshot, materialsSnapshot, expensesSnapshot, gallerySnapshot] = await Promise.all([
                getUsers(),
                getDocs(query(collection(db, "attendance"), where("worksiteName", "==", project.name))),
                getDocs(collection(db, "manualAttendance")),
                getDocs(query(collection(db, "materials"), where("projectId", "==", project.id))),
                getDocs(query(collection(db, "expenses"), where("projectId", "==", project.id))),
                getDocs(query(collection(db, "gallery"), where("projectId", "==", project.id))),
            ]);
            const usersMap = new Map(users.map(u => [u.id, u]));
            const dateStr = format(selectedDate, 'yyyy-MM-dd');

            // --- Process Data ---
            const dailyAttendanceRecords = attendanceSnapshot.docs.map(doc => doc.data() as AttendanceRecord).filter(rec => isSameDay(rec.time.toDate(), selectedDate));
            const dailyMaterials = materialsSnapshot.docs.map(doc => ({id: doc.id, ...doc.data() } as MaterialReceived)).filter(item => isSameDay(item.receivedAt.toDate(), selectedDate));
            const dailyExpenses = expensesSnapshot.docs.map(doc => ({id: doc.id, ...doc.data() } as DailyExpense)).filter(item => isSameDay(item.expenseDate.toDate(), selectedDate));
            const dailyGalleryPhotos = gallerySnapshot.docs.map(doc => ({id: doc.id, ...doc.data()} as GalleryItem)).filter(item => isSameDay(item.uploadedAt.toDate(), selectedDate));
            
            // Combine photos
            const attPhotos: CombinedPhoto[] = dailyAttendanceRecords.map(r => ({ url: r.photo!, time: r.time, type: 'attendance'})).filter(p => p.url);
            const galPhotos: CombinedPhoto[] = dailyGalleryPhotos.map(i => ({ url: i.imageUrl, time: i.uploadedAt, type: 'gallery'}));
            setPhotos([...attPhotos, ...galPhotos].sort((a,b) => b.time.toMillis() - a.time.toMillis()));

            // Process labor activity
            const laborSessions = new Map<string, { ins: AttendanceRecord[], outs: AttendanceRecord[] }>();
            dailyAttendanceRecords.forEach(rec => {
                if(!laborSessions.has(rec.userId)) laborSessions.set(rec.userId, {ins: [], outs: []});
                if(rec.status === 'Clocked In') laborSessions.get(rec.userId)!.ins.push(rec); else laborSessions.get(rec.userId)!.outs.push(rec);
            });
            const laborActivities: LaborActivity[] = [];
            laborSessions.forEach((sessions, userId) => {
                const user = usersMap.get(userId);
                if(!user) return;
                sessions.ins.forEach((clockIn, i) => {
                    const clockOut = sessions.outs[i];
                    laborActivities.push({ name: user.name, photo: clockIn.photo, clockIn: clockIn.time, clockOut: clockOut?.time, duration: clockOut ? format(clockOut.time.toDate(),'p') : 'Active', status: clockOut ? 'Completed' : 'Active' });
                });
            });
            setLabor(laborActivities.sort((a,b) => (b.clockIn?.toMillis() ?? 0) - (a.clockIn?.toMillis() ?? 0)));

            // Process Worklist and Labor Cost
            const dailyWorklist: { userName: string; description: string }[] = [];
            let cost = 0;
            manualAttendanceSnapshot.forEach(doc => {
                const data = doc.data() as MonthlyAttendance;
                const dailyDetail = data.attendance[dateStr];
                const user = usersMap.get(data.userId);
                if (dailyDetail && dailyDetail.projectId === project.id && user) {
                     if (dailyDetail.workDescription) dailyWorklist.push({ userName: user.name, description: dailyDetail.workDescription });
                     if (user.wage) {
                         if (dailyDetail.status === 'present') cost += user.wage;
                         else if (dailyDetail.status === 'half-day') cost += user.wage / 2;
                         if (dailyDetail.overtime) cost += (user.wage / 8) * 2 * dailyDetail.overtime;
                     }
                }
            });
            setWorklist(dailyWorklist);
            setTotalLaborCost(cost);
            
            setMaterials(dailyMaterials);
            setExpenses(dailyExpenses);
            
        } catch (error) {
            console.error("Failed to fetch DPR data", error);
            toast({ variant: 'destructive', title: 'Error', description: 'Could not load project report.' });
        } finally {
            setIsLoading(false);
        }
    };
    fetchAllData();

  }, [selectedProjectId, selectedDate, worksites, toast]);
  
  const handleDateChange = (date: Date | undefined) => {
      if(date) {
          setSelectedDate(date);
          router.push(`/dpr?projectId=${selectedProjectId}&date=${format(date, 'yyyy-MM-dd')}`);
      }
  }
  
  const handleProjectChange = (projectId: string) => {
      setSelectedProjectId(projectId);
      router.push(`/dpr?projectId=${projectId}&date=${format(selectedDate, 'yyyy-MM-dd')}`);
  }
  
  const dateQueryParam = format(selectedDate, 'yyyy-MM-dd');

  return (
    <div className="space-y-6">
        {/* --- Filters --- */}
        <Card>
            <CardContent className="p-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <Select onValueChange={handleProjectChange} value={selectedProjectId || ''} disabled={worksites.length === 0}>
                        <SelectTrigger className="w-full sm:w-[280px]">
                            <SelectValue placeholder="Select a project..." />
                        </SelectTrigger>
                        <SelectContent>
                            {worksites.map(site => (
                                <SelectItem key={site.id} value={site.id}>{site.name}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <div className="flex items-center gap-2">
                        <Button variant="outline" size="icon" onClick={() => handleDateChange(subDays(selectedDate, 1))}>
                            <ChevronLeft className="h-4 w-4" />
                        </Button>
                        <Popover>
                            <PopoverTrigger asChild>
                                <Button variant="outline" className="w-[240px] justify-start text-left font-normal">
                                    <CalendarIcon className="mr-2 h-4 w-4" />
                                    {format(selectedDate, "PPP")}
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0">
                                <CalendarPicker mode="single" selected={selectedDate} onSelect={handleDateChange} initialFocus disabled={(d) => d > new Date()} />
                            </PopoverContent>
                        </Popover>
                        <Button variant="outline" size="icon" onClick={() => handleDateChange(addDays(selectedDate, 1))}>
                            <ChevronRight className="h-4 w-4" />
                        </Button>
                    </div>
                </div>
                <div className="border-t mt-4 pt-4 flex flex-wrap gap-2">
                    <Button asChild size="sm">
                        <Link href={`/detailed-logs?projectId=${selectedProjectId}&date=${dateQueryParam}`}>
                            <PlusCircle className="mr-2 h-4 w-4" /> Create Work List
                        </Link>
                    </Button>
                    <Button asChild size="sm">
                        <Link href={`/materials?projectId=${selectedProjectId}&date=${dateQueryParam}`}>
                            <PlusCircle className="mr-2 h-4 w-4" /> Create Materials
                        </Link>
                    </Button>
                    <Button asChild size="sm">
                        <Link href={`/expenses?projectId=${selectedProjectId}&date=${dateQueryParam}`}>
                            <PlusCircle className="mr-2 h-4 w-4" /> Create Expense
                        </Link>
                    </Button>
                </div>
            </CardContent>
        </Card>
        
        {isLoading ? <Skeleton className="h-96 w-full" /> : (
            !currentProject ? <p className="text-center text-muted-foreground py-8">Please select a project to view the report.</p> :
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Left Column */}
                <div className="lg:col-span-2 space-y-6">
                    <InfoCard icon={<Wrench />} title="Work List Summary">
                        {worklist.length > 0 ? (
                             <ul className="text-sm space-y-2 list-disc list-inside">
                                 {worklist.map((item, index) => <li key={index}><b>{item.userName}:</b> {item.description}</li>)}
                             </ul>
                        ) : <p className="text-sm text-muted-foreground">No work assigned for this day.</p>}
                    </InfoCard>

                    <InfoCard icon={<Camera />} title="Photo Gallery">
                         {photos.length > 0 ? (
                            <ScrollArea className="w-full whitespace-nowrap rounded-md">
                                <div className="flex w-max space-x-4 p-1">
                                    {photos.map((photo, index) => (
                                        <Image key={index} src={photo.url} alt="Project photo" width={100} height={100} className="h-24 w-24 rounded-md object-cover" data-ai-hint="construction site photo" />
                                    ))}
                                </div>
                                <ScrollBar orientation="horizontal" />
                            </ScrollArea>
                         ) : <p className="text-sm text-muted-foreground">No photos for today.</p>}
                    </InfoCard>
                    
                    <InfoCard icon={<UserIcon />} title="Labor Activity">
                        {labor.length > 0 ? (
                           <div className="rounded-md border">
                            <Table>
                                <TableHeader><TableRow><TableHead>Labor</TableHead><TableHead>Clock In</TableHead><TableHead>Clock Out</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
                                <TableBody>
                                 {labor.map((l, index) => (
                                   <TableRow key={index}>
                                      <TableCell className="font-medium">{l.name}</TableCell>
                                      <TableCell>{l.clockIn ? format(l.clockIn.toDate(), 'p') : 'N/A'}</TableCell>
                                      <TableCell>{l.clockOut ? format(l.clockOut.toDate(), 'p') : 'N/A'}</TableCell>
                                      <TableCell><span className={`px-2 py-1 text-xs rounded-full ${l.status === 'Active' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}`}>{l.status}</span></TableCell>
                                   </TableRow>
                                 ))}
                                </TableBody>
                            </Table>
                           </div>
                        ) : <p className="text-sm text-muted-foreground">No labor activity today.</p>}
                    </InfoCard>
                </div>

                {/* Right Column */}
                <div className="space-y-6">
                   <InfoCard icon={<IndianRupee />} title="Financial Summary">
                        <ul className="space-y-2 text-sm">
                            <li className="flex justify-between"><span>Labor Cost:</span> <span className="font-medium">₹{totalLaborCost.toFixed(2)}</span></li>
                            <li className="flex justify-between"><span>Material Cost:</span> <span className="font-medium">Not Implemented</span></li>
                            <li className="flex justify-between"><span>Expense Cost:</span> <span className="font-medium">₹{expenses.reduce((acc, exp) => acc + exp.amount, 0).toFixed(2)}</span></li>
                            <li className="flex justify-between font-bold border-t pt-2 mt-2"><span>Total Cost:</span> <span>₹{(totalLaborCost + expenses.reduce((acc, exp) => acc + exp.amount, 0)).toFixed(2)}</span></li>
                        </ul>
                   </InfoCard>
                   
                   <InfoCard icon={<Truck />} title="Materials Received">
                        {materials.length > 0 ? (
                             <ul className="text-sm space-y-1 list-disc list-inside">
                                {materials.map(item => <li key={item.id} className="truncate">{item.quantity} {item.unit} of {item.materialName}</li>)}
                             </ul>
                        ) : <p className="text-sm text-muted-foreground">No materials received.</p>}
                   </InfoCard>
                   
                   <InfoCard icon={<Receipt />} title="Daily Expenses">
                         {expenses.length > 0 ? (
                             <ul className="text-sm space-y-1 list-disc list-inside">
                                 {expenses.map(item => <li key={item.id} className="truncate">{item.description}: ₹{item.amount.toFixed(2)}</li>)}
                             </ul>
                        ) : <p className="text-sm text-muted-foreground">No expenses logged.</p>}
                   </InfoCard>
                </div>
            </div>
        )}
    </div>
  );
}


function InfoCard({ icon, title, children }: { icon: React.ReactNode, title: string, children: React.ReactNode }) {
    return (
        <Card>
            <CardHeader className="flex flex-row items-center gap-4 space-y-0 pb-2">
                <div className="bg-muted p-2 rounded-lg">{icon}</div>
                <CardTitle>{title}</CardTitle>
            </CardHeader>
            <CardContent>
                {children}
            </CardContent>
        </Card>
    );
}

    