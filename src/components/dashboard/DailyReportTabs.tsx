
"use client";

import { useState, useEffect } from "react";
import { format } from "date-fns";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Calendar as CalendarIcon } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import type { Worksite } from "@/lib/worksites";
import { ProjectActivity } from "./ProjectActivity";
import { db } from "@/lib/firebase";
import { collection, getDocs } from "firebase/firestore";
import type { User } from "@/lib/users";
import { Skeleton } from "../ui/skeleton";

type DailyWorkDetail = {
    status: 'present' | 'absent' | 'half-day';
    projectId?: string;
    workDescription?: string;
    overtime?: number;
};
type ManualAttendance = { [date: string]: DailyWorkDetail };
type MonthlyAttendance = { userId: string; month: number; year: number; attendance: ManualAttendance };

type DailyReportTabsProps = {
    worksites: Worksite[];
}

export function DailyReportTabs({ worksites }: DailyReportTabsProps) {
    const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
    const [selectedDate, setSelectedDate] = useState<Date>(new Date());
    
    useEffect(() => {
        if (worksites.length > 0 && !selectedProjectId) {
            setSelectedProjectId(worksites[0].name);
        }
    }, [worksites, selectedProjectId]);

    return (
        <Card>
            <CardHeader>
                <CardTitle>Daily Project Reports</CardTitle>
                <CardDescription>Select a project and date to view daily activity reports.</CardDescription>
                <div className="flex flex-wrap gap-4 pt-4">
                     <Select onValueChange={setSelectedProjectId} value={selectedProjectId || ''}>
                        <SelectTrigger className="w-full sm:w-[280px]">
                            <SelectValue placeholder="Select a project..." />
                        </SelectTrigger>
                        <SelectContent>
                            {worksites.map(site => (
                                <SelectItem key={site.id} value={site.name}>{site.name}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                     <Popover>
                        <PopoverTrigger asChild>
                        <Button
                            variant={"outline"}
                            className="w-full sm:w-[280px] justify-start text-left font-normal"
                        >
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {format(selectedDate, "PPP")}
                        </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0">
                        <Calendar
                            mode="single"
                            selected={selectedDate}
                            onSelect={(day) => setSelectedDate(day || new Date())}
                            initialFocus
                        />
                        </PopoverContent>
                    </Popover>
                </div>
            </CardHeader>
            <CardContent>
                <Tabs defaultValue="labor">
                    <TabsList className="grid w-full grid-cols-2 md:grid-cols-5">
                        <TabsTrigger value="labor">Labor & Photos</TabsTrigger>
                        <TabsTrigger value="worklist">Work List</TabsTrigger>
                        <TabsTrigger value="materials">Materials</TabsTrigger>
                        <TabsTrigger value="spent">Amount Spent</TabsTrigger>
                        <TabsTrigger value="remarks">Remarks</TabsTrigger>
                    </TabsList>
                    <TabsContent value="labor" className="mt-4">
                        <ProjectActivity selectedProjectId={selectedProjectId} selectedDate={selectedDate} />
                    </TabsContent>
                    <TabsContent value="worklist" className="mt-4">
                       <WorklistTab selectedProjectId={selectedProjectId} selectedDate={selectedDate} />
                    </TabsContent>
                    <TabsContent value="materials" className="mt-4">
                        <PlaceholderTab title="Materials Received" description="Track materials received on-site for the selected day."/>
                    </TabsContent>
                     <TabsContent value="spent" className="mt-4">
                        <PlaceholderTab title="Amount Spent" description="Log daily expenditures for the selected project."/>
                    </TabsContent>
                     <TabsContent value="remarks" className="mt-4">
                        <PlaceholderTab title="Remarks / Issues" description="Record any issues, remarks, or important notes for the day."/>
                    </TabsContent>
                </Tabs>
            </CardContent>
        </Card>
    );
}

function PlaceholderTab({title, description}: {title: string, description: string}) {
    return (
        <Card>
            <CardHeader>
                <CardTitle>{title}</CardTitle>
                <CardDescription>{description}</CardDescription>
            </CardHeader>
            <CardContent className="h-48 flex items-center justify-center text-muted-foreground">
                <p>Functionality to be added.</p>
            </CardContent>
        </Card>
    );
}

function WorklistTab({ selectedProjectId, selectedDate }: { selectedProjectId: string | null, selectedDate: Date }) {
    const [worklist, setWorklist] = useState<Map<string, string>>(new Map());
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const fetchWorklist = async () => {
             if (!selectedProjectId) {
                setWorklist(new Map());
                setIsLoading(false);
                return;
            }
            setIsLoading(true);
            const dateStr = format(selectedDate, 'yyyy-MM-dd');
            const newWorklist = new Map<string, string>();
            
            try {
                const [usersSnapshot, manualAttendanceSnapshot] = await Promise.all([
                    getDocs(collection(db, "users")),
                    getDocs(collection(db, "manualAttendance"))
                ]);
                
                const usersMap = new Map(usersSnapshot.docs.map(doc => [doc.id, (doc.data() as User).name]));

                manualAttendanceSnapshot.forEach(doc => {
                    const data = doc.data() as MonthlyAttendance;
                    if (data.attendance[dateStr]) {
                        const dailyDetail = data.attendance[dateStr];
                        if (dailyDetail.workDescription && dailyDetail.projectId === selectedProjectId) { // Filter by project
                            const userName = usersMap.get(data.userId);
                            if(userName) {
                                newWorklist.set(userName, dailyDetail.workDescription);
                            }
                        }
                    }
                });

                setWorklist(newWorklist);
            } catch (error) {
                console.error("Error fetching worklist:", error);
            } finally {
                setIsLoading(false);
            }
        }
        fetchWorklist();

    }, [selectedProjectId, selectedDate]);
    
    if(isLoading) {
        return <Skeleton className="h-48 w-full" />
    }

    return (
         <Card>
            <CardHeader>
                <CardTitle>Daily Work List</CardTitle>
                <CardDescription>Work descriptions assigned to laborers for {selectedProjectId} on {format(selectedDate, 'PPP')}.</CardDescription>
            </CardHeader>
            <CardContent>
                {worklist.size > 0 ? (
                    <ul className="space-y-2">
                        {Array.from(worklist.entries()).map(([name, desc]) => (
                            <li key={name} className="p-2 border rounded-md bg-muted/50">
                                <p className="font-semibold">{name}</p>
                                <p className="text-sm text-muted-foreground">{desc}</p>
                            </li>
                        ))}
                    </ul>
                ) : <p className="text-muted-foreground">No work descriptions found for this project on this day.</p>
                }
            </CardContent>
        </Card>
    )
}
