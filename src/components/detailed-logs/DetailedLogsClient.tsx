
"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { getAuthenticatedUser, getUsers, type User } from "@/lib/users";
import { useToast } from "@/hooks/use-toast";
import { db } from "@/lib/firebase";
import { collection, getDocs, Timestamp } from 'firebase/firestore';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { format } from "date-fns";
import { Badge } from "../ui/badge";
import { Skeleton } from "../ui/skeleton";
import Image from "next/image";
import { LogIn, LogOut } from "lucide-react";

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

export function DetailedLogsClient() {
  const [userLogs, setUserLogs] = useState<UserLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();
  const { toast } = useToast();

  useEffect(() => {
    const authUser = getAuthenticatedUser();
    if (!authUser || (authUser.role !== 'admin' && authUser.role !== 'site-engineer')) {
      toast({ variant: "destructive", title: "Unauthorized", description: "You do not have access to this page." });
      router.push("/dashboard");
      return;
    }

    const fetchData = async () => {
      try {
        const allUsers = await getUsers();
        const laborUsers = allUsers.filter(u => u.role === 'labor');

        const recordsSnapshot = await getDocs(collection(db, "attendance"));
        const allRecords = recordsSnapshot.docs.map(doc => doc.data() as AttendanceRecord);
        
        const logs = laborUsers.map(user => {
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
  
  if (userLogs.length === 0) {
      return (
          <div className="text-center text-muted-foreground py-16 border rounded-lg">
              <p>No labor users found or no attendance has been recorded yet.</p>
          </div>
      )
  }

  return (
    <div className="space-y-6">
       {userLogs.map(({ user, records }) => (
          <Card key={user.id}>
              <CardHeader>
                  <CardTitle>{user.name}'s Log</CardTitle>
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
                  ) : <p className="text-muted-foreground text-sm text-center py-4">No records found for this user.</p>}
              </CardContent>
          </Card>
      ))}
    </div>
  );
}
