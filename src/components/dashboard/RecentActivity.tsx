
"use client";

import { useEffect, useState } from "react";
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@/components/ui/card";
import { db } from "@/lib/firebase";
import { collection, query, orderBy, limit, getDocs, Timestamp } from "firebase/firestore";
import { getUsers, type User } from "@/lib/users";
import { Skeleton } from "@/components/ui/skeleton";
import Image from "next/image";
import { formatDistanceToNow } from "date-fns";
import { Badge } from "../ui/badge";
import { LogIn, LogOut } from "lucide-react";

type FullActivity = {
    user: User;
    status: "Clocked In" | "Clocked Out";
    time: Timestamp;
    photo: string | null;
    worksiteName: string;
};

export function RecentActivity() {
    const [activities, setActivities] = useState<FullActivity[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const fetchActivities = async () => {
            setIsLoading(true);
            try {
                // Fetch all users first
                const users = await getUsers();
                const usersMap = new Map(users.map(u => [u.id, u]));

                // Fetch latest 10 attendance records
                const q = query(
                    collection(db, "attendance"),
                    orderBy("time", "desc"),
                    limit(10)
                );
                const snapshot = await getDocs(q);

                const fullActivities: FullActivity[] = [];
                snapshot.forEach(doc => {
                    const record = doc.data();
                    const user = usersMap.get(record.userId);
                    if (user) {
                        fullActivities.push({
                            user,
                            status: record.status,
                            time: record.time,
                            photo: record.photo,
                            worksiteName: record.worksiteName,
                        });
                    }
                });

                setActivities(fullActivities);
            } catch (error) {
                console.error("Error fetching recent activity:", error);
            } finally {
                setIsLoading(false);
            }
        };

        fetchActivities();
    }, []);

    if (isLoading) {
        return (
            <Card>
                <CardHeader>
                    <CardTitle>Recent Activity</CardTitle>
                    <CardDescription>Latest clock-ins and clock-outs from your team.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    {[...Array(5)].map((_, i) => (
                        <div key={i} className="flex items-center gap-4">
                            <Skeleton className="h-10 w-10 rounded-full" />
                            <div className="space-y-2">
                                <Skeleton className="h-4 w-[250px]" />
                                <Skeleton className="h-4 w-[200px]" />
                            </div>
                        </div>
                    ))}
                </CardContent>
            </Card>
        );
    }
    
    return (
        <Card>
            <CardHeader>
                <CardTitle>Recent Activity</CardTitle>
                <CardDescription>Latest clock-ins and clock-outs from your team.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
                {activities.length > 0 ? (
                    activities.map((activity, index) => (
                        <div key={index} className="flex items-center gap-4">
                            <Image
                                src={activity.photo || `https://placehold.co/40x40.png`}
                                alt={`Photo of ${activity.user.name}`}
                                width={40}
                                height={40}
                                className="rounded-full border object-cover"
                            />
                            <div className="flex-grow">
                                <div className="text-sm">
                                    <span className="font-semibold">{activity.user.name}</span>
                                    <Badge
                                        variant={activity.status === 'Clocked In' ? 'default' : 'destructive'}
                                        className={`ml-2 ${activity.status === 'Clocked In' ? 'bg-green-600' : ''}`}
                                    >
                                        {activity.status === 'Clocked In' ? <LogIn className="mr-1 h-3 w-3"/> : <LogOut className="mr-1 h-3 w-3"/>}
                                        {activity.status}
                                    </Badge>
                                </div>
                                <p className="text-xs text-muted-foreground">
                                    at {activity.worksiteName} &middot; {formatDistanceToNow(activity.time.toDate(), { addSuffix: true })}
                                </p>
                            </div>
                        </div>
                    ))
                ) : (
                    <p className="text-center text-muted-foreground py-4">No recent activities found.</p>
                )}
            </CardContent>
        </Card>
    );
}
