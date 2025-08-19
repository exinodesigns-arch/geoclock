
"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { User } from "@/lib/users";
import { db } from "@/lib/firebase";
import { collection, query, where, getDocs } from "firebase/firestore";
import { getMonth, getYear, format } from "date-fns";
import { IndianRupee } from "lucide-react";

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

type PaymentSummaryCardProps = {
    user: User;
};

export function PaymentSummaryCard({ user }: PaymentSummaryCardProps) {
    const [report, setReport] = useState<{ totalDays: number; wagePay: number; otHours: number; otPay: number; grossPay: number; advance: number; netPay: number; } | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const currentDate = new Date();
    const month = getMonth(currentDate);
    const year = getYear(currentDate);

    useEffect(() => {
        if (!user) return;
        
        const fetchAttendanceAndCalculate = async () => {
            setIsLoading(true);
            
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

    }, [user, month, year]);

    if (isLoading) {
        return <Skeleton className="h-48 w-full" />;
    }
    
    if (!report) {
         return null; // Should not happen if loading is false
    }

    return (
        <Card>
            <CardHeader>
                <CardTitle>Payment Summary for {format(currentDate, 'MMMM yyyy')}</CardTitle>
                <CardDescription>This is a summary of your earnings based on manually recorded attendance.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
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
            </CardContent>
        </Card>
    )
}
