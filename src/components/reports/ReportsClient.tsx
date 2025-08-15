
"use client";

import { useState, useEffect } from "react";
import type { AttendanceRecord } from "@/components/dashboard/DashboardClient";
import { AttendanceHistoryTable } from "./AttendanceHistoryTable";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { getAuthenticatedUser } from "@/lib/users";
import { subDays, startOfDay, isWithinInterval, startOfMonth, endOfMonth, startOfWeek, endOfWeek, format } from "date-fns";
import { Calendar, TrendingUp } from "lucide-react";
import { AttendanceChart } from "./AttendanceChart";

type ChartData = {
  date: string;
  status: "Present" | "Absent";
};

export function ReportsClient() {
  const [attendanceHistory, setAttendanceHistory] = useState<Omit<AttendanceRecord, 'userId'>[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [monthlyDays, setMonthlyDays] = useState(0);
  const [weeklyDays, setWeeklyDays] = useState(0);
  const [chartData, setChartData] = useState<ChartData[]>([]);

  useEffect(() => {
    const user = getAuthenticatedUser();
    if (!user) {
        setIsLoading(false);
        return;
    }

    try {
        const historyString = localStorage.getItem("geoclock_attendance_history_all");
        if (historyString) {
          const allHistory: AttendanceRecord[] = JSON.parse(historyString);
          const userHistory = allHistory
            .filter(record => record.userId === user.id)
            .sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime());
          setAttendanceHistory(userHistory);
          
          // Calculate stats
          const now = new Date();
          const monthlyInterval = { start: startOfMonth(now), end: endOfMonth(now) };
          const weeklyInterval = { start: startOfWeek(now), end: endOfWeek(now) };
          const clockedInDays = new Set<string>();
          userHistory.forEach(record => {
            if (record.status === "Clocked In") {
              const day = format(startOfDay(new Date(record.time)), 'yyyy-MM-dd');
              clockedInDays.add(day);
            }
          });

          const monthlyClockInDays = userHistory.filter(r => r.status === "Clocked In" && isWithinInterval(new Date(r.time), monthlyInterval));
          const weeklyClockInDays = userHistory.filter(r => r.status === "Clocked In" && isWithinInterval(new Date(r.time), weeklyInterval));

          const countUniqueDays = (records: AttendanceRecord[]) => {
            const uniqueDays = new Set<string>();
            records.forEach(record => {
                uniqueDays.add(format(startOfDay(new Date(record.time)), 'yyyy-MM-dd'));
            });
            return uniqueDays.size;
          };
          
          setMonthlyDays(countUniqueDays(monthlyClockInDays));
          setWeeklyDays(countUniqueDays(weeklyClockInDays));

          // Prepare chart data for last 7 days
          const last7DaysData: ChartData[] = [];
          for (let i = 6; i >= 0; i--) {
              const date = startOfDay(subDays(now, i));
              const dateString = format(date, 'yyyy-MM-dd');
              const shortDate = format(date, 'MMM d');
              const isPresent = clockedInDays.has(dateString);
              last7DaysData.push({ date: shortDate, status: isPresent ? "Present" : "Absent" });
          }
          setChartData(last7DaysData);
        }
    } catch(e) {
        console.error("Failed to parse attendance history", e);
        setAttendanceHistory([]);
    }
    
    setIsLoading(false);
  }, []);

  return (
    <div className="space-y-6">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-2">
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">This Month</CardTitle>
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold">{monthlyDays} Days</div>
                    <p className="text-xs text-muted-foreground">Total days worked this month</p>
                </CardContent>
            </Card>
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">This Week</CardTitle>
                    <TrendingUp className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold">{weeklyDays} Days</div>
                    <p className="text-xs text-muted-foreground">Total days worked this week</p>
                </CardContent>
            </Card>
        </div>

        <Card>
            <CardHeader>
                <CardTitle>7-Day Attendance</CardTitle>
                <CardDescription>A visual summary of your attendance over the last week.</CardDescription>
            </CardHeader>
            <CardContent>
                <AttendanceChart data={chartData} />
            </CardContent>
        </Card>

        <Card>
            <CardHeader>
                <CardTitle>My History</CardTitle>
                <CardDescription>A log of all your clock-in and clock-out events.</CardDescription>
            </CardHeader>
            <CardContent>
                <AttendanceHistoryTable
                    records={attendanceHistory}
                    isLoading={isLoading}
                />
            </CardContent>
        </Card>
    </div>
  );
}
