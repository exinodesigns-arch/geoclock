
"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { getAuthenticatedUser, getUsers, updateUser, type User } from "@/lib/users";
import { useToast } from "@/hooks/use-toast";
import type { AttendanceRecord } from "@/components/dashboard/DashboardClient";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  isWithinInterval,
  differenceInHours,
  format,
} from "date-fns";
import { Badge } from "../ui/badge";
import { Skeleton } from "../ui/skeleton";
import Image from "next/image";

type LaborReport = {
  user: User;
  weeklyHours: number;
  monthlyHours: number;
  weeklyPay: number;
  monthlyPay: number;
  detailedRecords: AttendanceRecord[];
};

export function AttendanceManagerClient() {
  const [users, setUsers] = useState<User[]>([]);
  const [allRecords, setAllRecords] = useState<AttendanceRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [reportData, setReportData] = useState<LaborReport[]>([]);
  const [wages, setWages] = useState<Record<string, string>>({});
  
  const router = useRouter();
  const { toast } = useToast();

  useEffect(() => {
    const currentUser = getAuthenticatedUser();
    if (!currentUser || (currentUser.role !== "admin" && currentUser.role !== "site-engineer")) {
      toast({ variant: "destructive", title: "Unauthorized", description: "You do not have access to this page." });
      router.push("/dashboard");
      return;
    }

    const allUsers = getUsers();
    setUsers(allUsers);
    
    const initialWages: Record<string, string> = {};
    allUsers.forEach(u => {
      if (u.role === 'labor' && u.wage) {
        initialWages[u.id] = String(u.wage);
      }
    });
    setWages(initialWages);

    const recordsString = localStorage.getItem("geoclock_attendance_history_all");
    const records: AttendanceRecord[] = recordsString ? JSON.parse(recordsString) : [];
    setAllRecords(records);
    
    setIsLoading(false);
  }, [router, toast]);

  const calculateHours = (records: AttendanceRecord[]): number => {
    let totalHours = 0;
    const sortedRecords = records.sort((a, b) => a.time - b.time);
    let clockInTime: number | null = null;

    for (const record of sortedRecords) {
      if (record.status === "Clocked In") {
        clockInTime = record.time;
      } else if (record.status === "Clocked Out" && clockInTime) {
        totalHours += differenceInHours(record.time, clockInTime);
        clockInTime = null; // Reset for next pair
      }
    }
    return totalHours;
  };

  useEffect(() => {
    const laborUsers = users.filter((u) => u.role === "labor");
    const now = new Date();
    
    const weeklyInterval = { start: startOfWeek(now), end: endOfWeek(now) };
    const monthlyInterval = { start: startOfMonth(now), end: endOfMonth(now) };

    const reports = laborUsers.map((user) => {
      const userRecords = allRecords.filter((r) => r.userId === user.id);
      
      const weeklyRecords = userRecords.filter((r) => isWithinInterval(new Date(r.time), weeklyInterval));
      const monthlyRecords = userRecords.filter((r) => isWithinInterval(new Date(r.time), monthlyInterval));
      
      const weeklyHours = calculateHours(weeklyRecords);
      const monthlyHours = calculateHours(monthlyRecords);
      const wage = user.wage || 0;

      return {
        user,
        weeklyHours,
        monthlyHours,
        weeklyPay: weeklyHours * wage,
        monthlyPay: monthlyHours * wage,
        detailedRecords: userRecords
      };
    });

    setReportData(reports);
  }, [users, allRecords]);
  
  const handleWageChange = (userId: string, value: string) => {
    setWages(prev => ({...prev, [userId]: value}));
  };
  
  const handleUpdateWage = (userId: string) => {
    const newWage = parseFloat(wages[userId]);
    if (isNaN(newWage) || newWage < 0) {
      toast({ variant: "destructive", title: "Invalid Wage", description: "Please enter a valid positive number for the wage." });
      return;
    }
    updateUser(userId, { wage: newWage });
    setUsers(getUsers()); // refresh users state
    toast({ title: "Wage Updated", description: `Wage for the user has been updated.` });
  };

  if (isLoading) {
    return <Skeleton className="h-96 w-full" />;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Labor Attendance & Wages</CardTitle>
        <CardDescription>
          View attendance summaries and manage hourly wages for labor.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="summary">
          <TabsList>
            <TabsTrigger value="summary">Reports Summary</TabsTrigger>
            <TabsTrigger value="details">Detailed Logs</TabsTrigger>
          </TabsList>
          <TabsContent value="summary" className="mt-4">
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Labor</TableHead>
                    <TableHead>Hourly Wage</TableHead>
                    <TableHead>Weekly Hours</TableHead>
                    <TableHead>Weekly Pay</TableHead>
                    <TableHead>Monthly Hours</TableHead>
                    <TableHead>Monthly Pay</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {reportData.map(({ user, weeklyHours, weeklyPay, monthlyHours, monthlyPay }) => (
                    <TableRow key={user.id}>
                      <TableCell>
                          <div className="font-medium">{user.name}</div>
                          <div className="text-sm text-muted-foreground">{user.laborId}</div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                           <Input 
                             type="number"
                             value={wages[user.id] || ''}
                             onChange={(e) => handleWageChange(user.id, e.target.value)}
                             className="w-24 h-8"
                             placeholder="e.g. 15"
                            />
                            <Button size="sm" onClick={() => handleUpdateWage(user.id)}>Update</Button>
                        </div>
                      </TableCell>
                      <TableCell>{weeklyHours.toFixed(2)}</TableCell>
                      <TableCell>${weeklyPay.toFixed(2)}</TableCell>
                      <TableCell>{monthlyHours.toFixed(2)}</TableCell>
                      <TableCell>${monthlyPay.toFixed(2)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </TabsContent>
          <TabsContent value="details" className="mt-4">
            {reportData.map(({ user, detailedRecords }) => (
                <Card key={user.id} className="mb-4">
                    <CardHeader>
                        <CardTitle>{user.name}'s Log</CardTitle>
                    </CardHeader>
                    <CardContent>
                        {detailedRecords.length > 0 ? (
                             <div className="rounded-md border">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Event</TableHead>
                                            <TableHead>Date & Time</TableHead>
                                            <TableHead>Selfie</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {detailedRecords.sort((a,b) => b.time - a.time).map((rec, idx) => (
                                            <TableRow key={idx}>
                                                <TableCell>
                                                    <Badge variant={rec.status === 'Clocked In' ? 'default' : 'secondary'} className={rec.status === 'Clocked In' ? 'bg-green-600' : ''}>{rec.status}</Badge>
                                                </TableCell>
                                                <TableCell>{format(new Date(rec.time), "PPP p")}</TableCell>
                                                <TableCell>
                                                {rec.selfie ? (
                                                    <Image
                                                        src={rec.selfie}
                                                        alt={`Selfie`}
                                                        width={32}
                                                        height={32}
                                                        className="rounded-full"
                                                        data-ai-hint="person selfie"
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
                        ) : <p className="text-muted-foreground text-sm">No records found for this user.</p>}
                    </CardContent>
                </Card>
            ))}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
