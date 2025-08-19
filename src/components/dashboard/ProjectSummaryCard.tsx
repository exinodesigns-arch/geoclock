
"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "../ui/skeleton";
import type { Worksite } from "@/lib/worksites";
import { db } from "@/lib/firebase";
import { collection, query, where, getDocs, Timestamp } from "firebase/firestore";
import { format, isSameDay } from "date-fns";
import { getUsers } from "@/lib/users";
import Image from "next/image";
import { Power, PowerOff, IndianRupee, Truck, Receipt } from "lucide-react";
import { Button } from "../ui/button";

// --- Data Types ---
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

type DailyWorkDetail = {
    status: 'present' | 'absent' | 'half-day';
    projectId?: string;
    workDescription?: string;
};

type ManualAttendance = {
    [date: string]: DailyWorkDetail;
};

type MonthlyAttendance = {
    userId: string;
    attendance: ManualAttendance;
};

type MaterialReceived = {
    id: string;
    projectId: string;
    materialName: string;
    quantity: number;
    unit: string;
    receivedAt: Timestamp;
};

type DailyExpense = {
    id: string;
    projectId: string;
    description: string;
    amount: number;
    expenseDate: Timestamp;
};

// --- Component Props ---
type ProjectSummaryCardProps = {
    worksite: Worksite;
    selectedDate: Date;
    onImageClick: (imageUrl: string) => void;
};


export function ProjectSummaryCard({ worksite, selectedDate, onImageClick }: ProjectSummaryCardProps) {
    const [labor, setLabor] = useState<LaborActivity[]>([]);
    const [worklist, setWorklist] = useState<WorkListItem[]>([]);
    const [totalLaborCost, setTotalLaborCost] = useState<number>(0);
    const [materials, setMaterials] = useState<MaterialReceived[]>([]);
    const [expenses, setExpenses] = useState<DailyExpense[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const fetchDailyData = async () => {
            setIsLoading(true);
            try {
                // Fetch all required data in parallel
                const [users, attendanceSnapshot, manualAttendanceSnapshot, materialsSnapshot, expensesSnapshot] = await Promise.all([
                    getUsers(),
                    getDocs(query(collection(db, "attendance"), where("worksiteName", "==", worksite.name))),
                    getDocs(collection(db, "manualAttendance")),
                    getDocs(query(collection(db, "materials"), where("projectId", "==", worksite.id))),
                    getDocs(query(collection(db, "expenses"), where("projectId", "==", worksite.id))),
                ]);
                const usersMap = new Map(users.map(u => [u.id, u]));

                const dateStr = format(selectedDate, 'yyyy-MM-dd');

                // Process Attendance & Labor
                const dailyAttendance = attendanceSnapshot.docs
                    .map(doc => doc.data() as any)
                    .filter(rec => isSameDay(rec.time.toDate(), selectedDate));
                
                const latestLaborActivity = new Map<string, LaborActivity>();
                dailyAttendance.forEach(rec => {
                    const userName = usersMap.get(rec.userId)?.name;
                    if(userName) {
                        const existing = latestLaborActivity.get(rec.userId);
                        if (!existing || rec.time.toMillis() > existing.time.toMillis()) {
                             latestLaborActivity.set(rec.userId, { name: userName, status: rec.status, time: rec.time, photo: rec.photo });
                        }
                    }
                });
                setLabor(Array.from(latestLaborActivity.values()).sort((a,b) => b.time.toMillis() - a.time.toMillis()));

                // Process Worklist and Labor Cost from Manual Attendance
                const dailyWorklist: WorkListItem[] = [];
                let cost = 0;
                manualAttendanceSnapshot.forEach(doc => {
                    const data = doc.data() as MonthlyAttendance;
                    const dailyDetail = data.attendance[dateStr];
                    const user = usersMap.get(data.userId);

                    if (dailyDetail && dailyDetail.projectId === worksite.id && user) {
                         if (dailyDetail.workDescription) {
                            dailyWorklist.push({ userName: user.name, description: dailyDetail.workDescription });
                        }
                        if (user.wage) {
                            if (dailyDetail.status === 'present') cost += user.wage;
                            else if (dailyDetail.status === 'half-day') cost += user.wage / 2;
                        }
                    }
                });
                setWorklist(dailyWorklist);
                setTotalLaborCost(cost);
                
                // Process Materials
                const dailyMaterials = materialsSnapshot.docs
                    .map(doc => ({id: doc.id, ...doc.data()} as MaterialReceived))
                    .filter(item => isSameDay(item.receivedAt.toDate(), selectedDate));
                setMaterials(dailyMaterials);
                
                // Process Expenses
                const dailyExpenses = expensesSnapshot.docs
                    .map(doc => ({id: doc.id, ...doc.data()} as DailyExpense))
                    .filter(item => isSameDay(item.expenseDate.toDate(), selectedDate));
                setExpenses(dailyExpenses);

            } catch (error) {
                console.error(`Failed to fetch data for ${worksite.name}`, error);
            } finally {
                setIsLoading(false);
            }
        };

        fetchDailyData();
    }, [worksite, selectedDate]);

    if (isLoading) {
        return <Skeleton className="h-[22rem] w-full" />;
    }

    return (
        <Card className="flex flex-col h-full">
            <CardHeader>
                <CardTitle className="text-xl">{worksite.name}</CardTitle>
                <CardDescription>{worksite.location}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 flex-grow">
                 <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                        <h4 className="font-semibold text-sm">Today's Labor</h4>
                        {labor.length > 0 ? (
                            <div className="text-sm space-y-2">
                                {labor.slice(0, 3).map(l => (
                                    <div key={l.name} className="flex justify-between items-center">
                                        <div className="flex items-center gap-2">
                                            <Button variant="ghost" className="h-auto w-auto p-0" onClick={() => l.photo && onImageClick(l.photo)} disabled={!l.photo}>
                                                <Image src={l.photo || `https://placehold.co/40x40.png`} alt={`Photo of ${l.name}`} width={24} height={24} className="rounded-full border object-cover"/>
                                            </Button>
                                            <span className="truncate">{l.name}</span>
                                        </div>
                                        {l.status === 'Clocked In' ? (
                                            <Power className="h-5 w-5 text-green-600 shrink-0" title="On Duty" />
                                        ) : (
                                            <PowerOff className="h-5 w-5 text-muted-foreground shrink-0" title="Off Duty" />
                                        )}
                                    </div>
                                ))}
                                {labor.length > 3 && <p className="text-xs text-muted-foreground mt-1">+ {labor.length - 3} more</p>}
                            </div>
                        ) : (
                            <p className="text-sm text-muted-foreground">No labor activity.</p>
                        )}
                    </div>
                     <div className="space-y-2">
                        <h4 className="font-semibold text-sm">Labor Cost</h4>
                        <div className="flex items-center gap-1.5 text-xl font-bold">
                            <IndianRupee className="h-5 w-5 text-muted-foreground" />
                            <span>{totalLaborCost.toFixed(2)}</span>
                        </div>
                     </div>
                 </div>
                 <div className="space-y-3">
                    <InfoSection icon={null} title="Today's Work List">
                         {worklist.length > 0 ? (
                             <ul className="text-sm space-y-1 list-disc list-inside">
                                 {worklist.slice(0, 2).map((item, index) => <li key={index} className="truncate" title={item.description}>{item.description}</li>)}
                                 {worklist.length > 2 && <li className="text-xs text-muted-foreground list-none mt-1">+ {worklist.length - 2} more tasks</li>}
                             </ul>
                        ) : <p className="text-sm text-muted-foreground">No work assigned.</p>}
                    </InfoSection>

                    <InfoSection icon={<Truck className="h-4 w-4 text-muted-foreground" />} title="Materials Received">
                        {materials.length > 0 ? (
                             <ul className="text-sm space-y-1">
                                 {materials.slice(0, 2).map(item => <li key={item.id} className="truncate">{item.quantity} {item.unit} of {item.materialName}</li>)}
                                 {materials.length > 2 && <li className="text-xs text-muted-foreground mt-1">+ {materials.length - 2} more items</li>}
                             </ul>
                        ) : <p className="text-sm text-muted-foreground">No materials received.</p>}
                    </InfoSection>
                    
                    <InfoSection icon={<Receipt className="h-4 w-4 text-muted-foreground" />} title="Daily Expenses">
                         {expenses.length > 0 ? (
                             <ul className="text-sm space-y-1">
                                 {expenses.slice(0, 2).map(item => <li key={item.id} className="truncate">{item.description}: ₹{item.amount.toFixed(2)}</li>)}
                                 {expenses.length > 2 && <li className="text-xs text-muted-foreground mt-1">+ {expenses.length - 2} more expenses</li>}
                             </ul>
                        ) : <p className="text-sm text-muted-foreground">No expenses logged.</p>}
                    </InfoSection>
                </div>
            </CardContent>
        </Card>
    );
}

function InfoSection({ icon, title, children }: { icon: React.ReactNode, title: string, children: React.ReactNode }) {
    return (
        <div>
            <div className="flex items-center gap-2 mb-2">
                {icon}
                <h4 className="font-semibold text-sm">{title}</h4>
            </div>
            {children}
        </div>
    )
}


    