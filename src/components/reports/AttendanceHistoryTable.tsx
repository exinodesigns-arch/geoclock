
"use client";

import Image from "next/image";
import { format } from "date-fns";
import type { AttendanceRecord } from "@/components/dashboard/DashboardClient";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { LogIn, LogOut, Landmark } from "lucide-react";
import type { Timestamp } from "firebase/firestore";

type AttendanceHistoryTableProps = {
  records: Omit<AttendanceRecord, 'userId' | 'time'> & { time: Timestamp }[];
  isLoading: boolean;
};

export function AttendanceHistoryTable({
  records,
  isLoading,
}: AttendanceHistoryTableProps) {
  if (isLoading) {
    return (
      <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[100px]">Event</TableHead>
                <TableHead>Date & Time</TableHead>
                <TableHead>Project</TableHead>
                <TableHead className="text-center">Photo</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
            {[...Array(5)].map((_, i) => (
              <TableRow key={i}>
                <TableCell><Skeleton className="h-6 w-24" /></TableCell>
                <TableCell><Skeleton className="h-6 w-48" /></TableCell>
                <TableCell><Skeleton className="h-6 w-32" /></TableCell>
                <TableCell className="flex justify-center"><Skeleton className="h-10 w-10 rounded-full" /></TableCell>
              </TableRow>
            ))}
            </TableBody>
          </Table>
      </div>
    );
  }

  if (records.length === 0) {
    return (
      <div className="text-center text-muted-foreground py-8 border rounded-md">
        No attendance records found.
      </div>
    );
  }

  return (
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-[120px]">Event</TableHead>
            <TableHead>Date & Time</TableHead>
            <TableHead>Project</TableHead>
            <TableHead className="text-center">Photo</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {records.map((record, index) => (
            <TableRow key={index}>
              <TableCell>
                <Badge
                  variant={
                    record.status === "Clocked In" ? "default" : "destructive"
                  }
                  className={record.status === "Clocked In" ? "bg-green-600 hover:bg-green-600/90" : ""}
                >
                  {record.status === "Clocked In" ? <LogIn className="mr-2 h-4 w-4"/> : <LogOut className="mr-2 h-4 w-4"/>}
                  {record.status}
                </Badge>
              </TableCell>
              <TableCell className="font-medium">
                {record.time
                  ? format(record.time.toDate(), "PPP p")
                  : "N/A"}
              </TableCell>
              <TableCell>
                <div className="flex items-center gap-2">
                    <Landmark className="h-4 w-4 text-muted-foreground" />
                    <span>{record.worksiteName}</span>
                </div>
              </TableCell>
              <TableCell className="text-center">
                {record.photo ? (
                  <Image
                    src={record.photo}
                    alt={`Attendance photo`}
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
  );
}

