
"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { getAuthenticatedUser, getUsers, type User } from "@/lib/users";
import { useToast } from "@/hooks/use-toast";
import type { AttendanceRecord } from "@/components/dashboard/DashboardClient";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  startOfDay,
  format,
} from "date-fns";
import { Badge } from "../ui/badge";
import { Skeleton } from "../ui/skeleton";
import Image from "next/image";
import { Users, Briefcase, LogIn, Clock } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar";

export function AdminDashboardClient() {
  const [users, setUsers] = useState<User[]>([]);
  const [allRecords, setAllRecords] = useState<AttendanceRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const router = useRouter();
  const { toast } = useToast();

  useEffect(() => {
    const currentUser = getAuthenticatedUser();
    if (!currentUser || (currentUser.role !== "admin")) {
      toast({ variant: "destructive", title: "Unauthorized", description: "You do not have access to this page." });
      router.push("/dashboard");
      return;
    }

    const allUsers = getUsers();
    setUsers(allUsers);
    
    const recordsString = localStorage.getItem("geoclock_attendance_history_all");
    const records: AttendanceRecord[] = recordsString ? JSON.parse(recordsString) : [];
    setAllRecords(records.sort((a,b) => b.time - a.time)); // Sort records, newest first
    
    setIsLoading(false);
  }, [router, toast]);
  
  if (isLoading) {
    return (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Skeleton className="h-32" />
            <Skeleton className="h-32" />
            <Skeleton className="h-32" />
            <Skeleton className="h-32" />
        </div>
    )
  }

  const laborUsers = users.filter(u => u.role === 'labor').length;
  const siteEngineers = users.filter(u => u.role === 'site-engineer').length;
  const clockInsToday = allRecords.filter(r => r.status === 'Clocked In' && new Date(r.time) > startOfDay(new Date())).length;
  const recentRecords = allRecords.slice(0, 5);
  const recentUsers = users.sort((a, b) => new Date(b.id).getTime() - new Date(a.id).getTime()).slice(0, 5);

  const getUserNameById = (id: string) => users.find(u => u.id === id)?.name || 'Unknown User';

  return (
    <div className="space-y-6">
        {/* Summary Cards */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Total Users</CardTitle>
                    <Users className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold">{users.length}</div>
                    <p className="text-xs text-muted-foreground">All user roles included</p>
                </CardContent>
            </Card>
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Laborers</CardTitle>
                    <Briefcase className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold">{laborUsers}</div>
                    <p className="text-xs text-muted-foreground">Total laborers in the system</p>
                </CardContent>
            </Card>
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Site Engineers</CardTitle>
                    <Users className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold">{siteEngineers}</div>
                    <p className="text-xs text-muted-foreground">Total site engineers</p>
                </CardContent>
            </Card>
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Clock-ins Today</CardTitle>
                    <LogIn className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold">+{clockInsToday}</div>
                    <p className="text-xs text-muted-foreground">Since midnight</p>
                </CardContent>
            </Card>
        </div>

        {/* Recent Activity */}
        <div className="grid gap-6 md:grid-cols-2">
            <Card>
                <CardHeader>
                    <CardTitle>Recent Attendance</CardTitle>
                    <CardDescription>The latest 5 clock-in/out events across all users.</CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="space-y-4">
                        {recentRecords.length > 0 ? recentRecords.map(record => (
                            <div key={record.time} className="flex items-center">
                                <Avatar className="h-9 w-9">
                                    {record.selfie && <AvatarImage src={record.selfie} alt="Avatar" data-ai-hint="person selfie"/>}
                                    <AvatarFallback>
                                        <Clock className="h-4 w-4" />
                                    </AvatarFallback>
                                </Avatar>
                                <div className="ml-4 space-y-1">
                                    <p className="text-sm font-medium leading-none">{getUserNameById(record.userId)}</p>
                                    <p className="text-sm text-muted-foreground">{format(new Date(record.time), "PPP p")}</p>
                                </div>
                                <div className="ml-auto font-medium">
                                    <Badge variant={record.status === 'Clocked In' ? 'default' : 'secondary'} className={record.status === 'Clocked In' ? 'bg-green-600' : ''}>{record.status}</Badge>
                                </div>
                            </div>
                        )) : (
                            <p className="text-sm text-muted-foreground text-center py-4">No attendance records yet.</p>
                        )}
                    </div>
                </CardContent>
            </Card>
            <Card>
                <CardHeader>
                    <CardTitle>Recently Added Users</CardTitle>
                    <CardDescription>The newest users in the system.</CardDescription>
                </CardHeader>
                <CardContent>
                <div className="space-y-4">
                        {recentUsers.length > 0 ? recentUsers.map(user => (
                            <div key={user.id} className="flex items-center">
                                <Avatar className="h-9 w-9">
                                    <AvatarFallback>{user.name.charAt(0).toUpperCase()}</AvatarFallback>
                                </Avatar>
                                <div className="ml-4 space-y-1">
                                    <p className="text-sm font-medium leading-none">{user.name}</p>
                                    <p className="text-sm text-muted-foreground">{user.laborId}</p>
                                </div>
                                <div className="ml-auto font-medium">
                                    <Badge variant="outline">{user.role}</Badge>
                                </div>
                            </div>
                        )) : (
                            <p className="text-sm text-muted-foreground text-center py-4">No users have been added yet.</p>
                        )}
                    </div>
                </CardContent>
            </Card>
        </div>
    </div>
  );
}
