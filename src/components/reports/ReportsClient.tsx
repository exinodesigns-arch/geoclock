
"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { getAuthenticatedUser, type User } from "@/lib/users";
import { db } from "@/lib/firebase";
import { collection, query, where, getDocs } from 'firebase/firestore';
import { getMonth, getYear, format, subMonths, addMonths } from "date-fns";
import { Button } from "../ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Skeleton } from "../ui/skeleton";

type DailyWorkDetail = {
    status: 'present' | 'absent' | 'half-day';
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

type PaymentReport = {
    totalDays: number;
    wagePay: number;
    otHours: number;
    otPay: number;
    grossPay: number;
    advance: number;
    netPay: number;
};

export function ReportsClient() {
  const [user, setUser] = useState<User | null>(null);
  const [report, setReport] = useState<PaymentReport | null>(null);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const authUser = getAuthenticatedUser();
    if (authUser) {
      setUser(authUser);
    } else {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;

    const fetchAttendanceAndCalculate = async () => {
        setIsLoading(true);
        
        const month = getMonth(currentDate);
        const year = getYear(currentDate);

        const q = query(
            collection(db, "manualAttendance"),
            where("userId", "==", user.id),
            where("month", "==", month),
            where("year", "==", year)
        );
        
        const snapshot = await getDocs(q);
        let userAttendance: MonthlyAttendance | null = null;
        if (!snapshot.empty) {
            userAttendance = snapshot.docs[0].data() as MonthlyAttendance;
        }

        let totalDays = 0;
        let totalOt = 0;
        
        if (userAttendance) {
            for (const dailyWork of Object.values(userAttendance.attendance)) {
                if (dailyWork.status === 'present') totalDays += 1;
                if (dailyWork.status === 'half-day') totalDays += 0.5;
                if (dailyWork.overtime) totalOt += dailyWork.overtime;
            }
        }
        
        const dailyWage = user.wage || 0;
        const advance = user.advance || 0;
        const wagePay = totalDays * dailyWage;
        const otPay = (dailyWage / 8) * 2 * totalOt;
        const grossPay = wagePay + otPay;
        const netPay = grossPay - advance;

        setReport({ totalDays, wagePay, otHours: totalOt, otPay, grossPay, advance, netPay });
        setIsLoading(false);
    };
    
    fetchAttendanceAndCalculate();

  }, [user, currentDate]);

  return (
    <div className="space-y-6">
        <Card>
            <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <CardTitle>My Payment Report</CardTitle>
                        <CardDescription>A summary of your earnings based on manually recorded attendance.</CardDescription>
                    </div>
                     <div className="flex items-center gap-2">
                       <Button variant="outline" size="icon" onClick={() => setCurrentDate(subMonths(currentDate, 1))}><ChevronLeft className="h-4 w-4" /></Button>
                       <span className="font-semibold w-32 text-center">{format(currentDate, 'MMMM yyyy')}</span>
                       <Button variant="outline" size="icon" onClick={() => setCurrentDate(addMonths(currentDate, 1))}><ChevronRight className="h-4 w-4" /></Button>
                   </div>
                </div>
            </CardHeader>
            <CardContent>
                {isLoading ? (
                    <Skeleton className="h-64 w-full" />
                ) : user && report ? (
                    <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-4 text-sm">
                            <div className="space-y-1">
                                <p className="text-muted-foreground">Total Work Days</p>
                                <p className="font-semibold">{report.totalDays}</p>
                            </div>
                             <div className="space-y-1">
                                <p className="text-muted-foreground">OT Hours</p>
                                <p className="font-semibold">{report.otHours} hrs</p>
                            </div>
                            <div className="space-y-1">
                                <p className="text-muted-foreground">Wage Pay</p>
                                <p className="font-semibold">₹{report.wagePay.toFixed(2)}</p>
                            </div>
                            <div className="space-y-1">
                                <p className="text-muted-foreground">OT Pay</p>
                                <p className="font-semibold">₹{report.otPay.toFixed(2)}</p>
                            </div>
                        </div>
                         <div className="border-t pt-4 grid grid-cols-2 gap-4">
                             <div className="space-y-1">
                                <p className="text-muted-foreground">Gross Pay</p>
                                <p className="font-bold text-lg">₹{report.grossPay.toFixed(2)}</p>
                            </div>
                             <div className="space-y-1">
                                <p className="text-muted-foreground text-red-500">Advance Deduction</p>
                                <p className="font-semibold text-lg text-red-600">- ₹{report.advance.toFixed(2)}</p>
                            </div>
                         </div>
                         <div className="border-t pt-4 flex items-center justify-between">
                             <p className="text-lg font-bold">Net Payable</p>
                             <p className="text-xl font-bold text-green-600">₹{report.netPay.toFixed(2)}</p>
                         </div>
                    </div>
                ) : (
                    <div className="text-center text-muted-foreground py-8 border rounded-md">
                       <p>No payment data found for this month.</p>
                    </div>
                )}
            </CardContent>
        </Card>
    </div>
  );
}
