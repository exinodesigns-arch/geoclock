
"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { getAuthenticatedUser, getUsers, updateUser, addUser, removeUser, type User } from "@/lib/users";
import { useToast } from "@/hooks/use-toast";
import { db } from "@/lib/firebase";
import { collection, getDocs, Timestamp } from 'firebase/firestore';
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
  startOfDay,
  format,
} from "date-fns";
import { Badge } from "../ui/badge";
import { Skeleton } from "../ui/skeleton";
import Image from "next/image";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Trash2, Edit, LogIn, LogOut } from "lucide-react";

type AttendanceRecord = {
    userId: string;
    status: "Clocked In" | "Clocked Out";
    time: Timestamp;
    photo: string | null;
    worksiteName: string;
};

type LaborReport = {
  user: User;
  weeklyDays: number;
  monthlyDays: number;
  weeklyPay: number;
  monthlyPay: number;
  detailedRecords: AttendanceRecord[];
};

const userFormSchema = z.object({
  name: z.string().min(1, "Name is required"),
  laborId: z.string().optional(),
  mobile: z.string().min(10, "Mobile number must be at least 10 digits"),
  password: z.string().optional(),
  role: z.enum(["admin", "site-engineer", "labor"]),
  wage: z.coerce.number().min(0, "Wage must be a positive number").optional(),
});

type UserFormData = z.infer<typeof userFormSchema>;

export function AttendanceManagerClient() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [allRecords, setAllRecords] = useState<AttendanceRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [reportData, setReportData] = useState<LaborReport[]>([]);
  const [wages, setWages] = useState<Record<string, string>>({});
  
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);

  const router = useRouter();
  const { toast } = useToast();

  useEffect(() => {
    const user = getAuthenticatedUser();
    if (!user || (user.role !== "admin" && user.role !== "site-engineer")) {
      toast({ variant: "destructive", title: "Unauthorized", description: "You do not have access to this page." });
      router.push("/dashboard");
      return;
    }
    setCurrentUser(user);
    
    const fetchData = async () => {
        const allUsers = await getUsers();
        setUsers(allUsers);
        
        const initialWages: Record<string, string> = {};
        allUsers.forEach(u => {
          if (u.role === 'labor' && u.wage) {
            initialWages[u.id] = String(u.wage);
          }
        });
        setWages(initialWages);

        const recordsSnapshot = await getDocs(collection(db, "attendance"));
        const records = recordsSnapshot.docs.map(doc => doc.data() as AttendanceRecord);
        setAllRecords(records);
        
        setIsLoading(false);
    };

    fetchData();

  }, [router, toast]);
  
  useEffect(() => {
    if (isLoading || !users.length) return;

    const laborUsers = users.filter((u) => u.role === "labor");
    const now = new Date();
    
    const weeklyInterval = { start: startOfWeek(now), end: endOfWeek(now) };
    const monthlyInterval = { start: startOfMonth(now), end: endOfMonth(now) };

    const calculateDaysWorked = (records: AttendanceRecord[]): number => {
        const clockInDays = new Set<string>();
        records.forEach(record => {
            if (record.status === "Clocked In") {
                const day = format(startOfDay(record.time.toDate()), 'yyyy-MM-dd');
                clockInDays.add(day);
            }
        });
        return clockInDays.size;
    };

    const reports = laborUsers.map((user) => {
      const userRecords = allRecords.filter((r) => r.userId === user.id);
      
      const weeklyRecords = userRecords.filter((r) => isWithinInterval(r.time.toDate(), weeklyInterval));
      const monthlyRecords = userRecords.filter((r) => isWithinInterval(r.time.toDate(), monthlyInterval));
      
      const weeklyDays = calculateDaysWorked(weeklyRecords);
      const monthlyDays = calculateDaysWorked(monthlyRecords);
      const wage = user.wage || 0;

      return {
        user,
        weeklyDays,
        monthlyDays,
        weeklyPay: weeklyDays * wage,
        monthlyPay: monthlyDays * wage,
        detailedRecords: userRecords
      };
    });

    setReportData(reports);
  }, [users, allRecords, isLoading]);
  
  const handleWageChange = (userId: string, value: string) => {
    setWages(prev => ({...prev, [userId]: value}));
  };
  
  const handleUpdateWage = async (userId: string) => {
    const newWage = parseFloat(wages[userId]);
    if (isNaN(newWage) || newWage < 0) {
      toast({ variant: "destructive", title: "Invalid Wage", description: "Please enter a valid positive number for the wage." });
      return;
    }
    await updateUser(userId, { wage: newWage });
    setUsers(await getUsers());
    toast({ title: "Wage Updated", description: `Daily wage for the user has been updated.` });
  };

  const form = useForm<UserFormData>({
    resolver: zodResolver(userFormSchema),
    defaultValues: {
      name: "",
      laborId: "",
      mobile: "",
      password: "",
      role: "labor",
      wage: 0,
    }
  });
  
  const roleValue = form.watch('role');
  const nameValue = form.watch('name');
  
  useEffect(() => {
    if (roleValue === 'labor') {
      form.setValue('laborId', nameValue);
    }
  }, [form, roleValue, nameValue]);

  const openAddDialog = () => {
    setEditingUser(null);
    form.reset({
      name: "",
      laborId: "",
      mobile: "",
      password: "",
      role: "labor",
      wage: 0,
    });
    setIsFormOpen(true);
  };
  
  const openEditDialog = (user: User) => {
    setEditingUser(user);
    form.reset({
      name: user.name,
      laborId: user.laborId,
      mobile: user.mobile,
      password: "",
      role: user.role,
      wage: user.wage || 0,
    });
    setIsFormOpen(true);
  };

  const handleFormSubmit = async (values: UserFormData) => {
    try {
      if (editingUser) {
        const updatePayload: Partial<User> = { ...values };
        if (!values.password) {
          delete updatePayload.password;
        }
        await updateUser(editingUser.id, updatePayload);
        toast({ title: "User Updated", description: `${values.name} has been updated.` });
      } else {
        await addUser(values);
        toast({ title: "User Added", description: `${values.name} has been added.` });
      }
      setUsers(await getUsers());
      setIsFormOpen(false);
      setEditingUser(null);
    } catch (error: any) {
        form.setError(values.role === 'labor' ? 'mobile' : 'laborId', { type: "manual", message: error.message });
    }
  };

  const handleRemoveUser = async (userId: string, userName: string) => {
    if (currentUser?.id === userId) {
      toast({ variant: "destructive", title: "Cannot remove self", description: "You cannot remove your own account." });
      return;
    }
    if (confirm(`Are you sure you want to remove ${userName}? This action cannot be undone.`)) {
        await removeUser(userId);
        setUsers(await getUsers());
        toast({ variant: "destructive", title: "User Removed", description: `${userName} has been removed.` });
    }
  };

  if (isLoading) {
    return <Skeleton className="h-96 w-full" />;
  }

  return (
    <>
    <Card>
      <CardHeader>
        <CardTitle>Labor Management</CardTitle>
        <CardDescription>
          View attendance, manage wages, and administer labor users.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="summary">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="summary">Reports Summary</TabsTrigger>
            <TabsTrigger value="details">Detailed Logs</TabsTrigger>
            <TabsTrigger value="users">User Management</TabsTrigger>
          </TabsList>
          <TabsContent value="summary" className="mt-4">
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Labor</TableHead>
                    <TableHead>Daily Wage</TableHead>
                    <TableHead>Weekly Days</TableHead>
                    <TableHead>Weekly Pay</TableHead>
                    <TableHead>Monthly Days</TableHead>
                    <TableHead>Monthly Pay</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {reportData.length > 0 ? reportData.map(({ user, weeklyDays, weeklyPay, monthlyDays, monthlyPay }) => (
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
                             placeholder="e.g. 150"
                            />
                            <Button size="sm" onClick={() => handleUpdateWage(user.id)}>Update</Button>
                        </div>
                      </TableCell>
                      <TableCell>{weeklyDays}</TableCell>
                      <TableCell>${weeklyPay.toFixed(2)}</TableCell>
                      <TableCell>{monthlyDays}</TableCell>
                      <TableCell>${monthlyPay.toFixed(2)}</TableCell>
                    </TableRow>
                  )) : (
                    <TableRow>
                        <TableCell colSpan={6} className="h-24 text-center">
                        No labor users found. Add them in the 'User Management' tab.
                        </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </TabsContent>
          <TabsContent value="details" className="mt-4">
            {reportData.length > 0 ? reportData.map(({ user, detailedRecords }) => (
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
                                            <TableHead>Photo</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {detailedRecords.sort((a,b) => b.time.toMillis() - a.time.toMillis()).map((rec, idx) => (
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
                                                <TableCell>
                                                {rec.photo ? (
                                                    <Image
                                                        src={rec.photo}
                                                        alt={`Attendance photo`}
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
            )) : (
                 <p className="text-muted-foreground text-center py-8 text-sm">No labor users to display logs for.</p>
            )}
          </TabsContent>
          <TabsContent value="users" className="mt-4">
             <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                <div>
                    <CardTitle>Labor Users</CardTitle>
                    <CardDescription>Add, edit, or remove labor users.</CardDescription>
                </div>
                <Button onClick={openAddDialog}>Add User</Button>
                </CardHeader>
                <CardContent>
                <div className="rounded-md border">
                    <Table>
                    <TableHeader>
                        <TableRow>
                        <TableHead>User Details</TableHead>
                        <TableHead>Role</TableHead>
                        <TableHead>Daily Wage</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {users.filter(u => u.role === 'labor').length > 0 ? users.filter(u => u.role === 'labor').map((user) => (
                        <TableRow key={user.id}>
                            <TableCell>
                            <div className="font-medium">{user.name}</div>
                            <div className="text-sm text-muted-foreground">ID: {user.laborId} | Mobile: {user.mobile}</div>
                            </TableCell>
                            <TableCell><Badge variant="outline">{user.role}</Badge></TableCell>
                            <TableCell>{user.role === 'labor' && user.wage ? `$${user.wage.toFixed(2)}` : 'N/A'}</TableCell>
                            <TableCell className="text-right">
                            <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => openEditDialog(user)}
                            >
                                <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleRemoveUser(user.id, user.name)}
                            >
                                <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                            </TableCell>
                        </TableRow>
                        )) : (
                        <TableRow>
                            <TableCell colSpan={4} className="text-center h-24">No labor users found.</TableCell>
                        </TableRow>
                        )}
                    </TableBody>
                    </Table>
                </div>
                </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>

    <Dialog open={isFormOpen} onOpenChange={(isOpen) => {
        setIsFormOpen(isOpen);
        if (!isOpen) {
            setEditingUser(null);
            form.reset();
        }
      }}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>{editingUser ? 'Edit User' : 'Add New User'}</DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleFormSubmit)} className="space-y-4 py-4">
              <FormField control={form.control} name="name" render={({ field }) => (
                <FormItem>
                  <FormLabel>Full Name</FormLabel>
                  <FormControl><Input placeholder="e.g. John Doe" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
               {roleValue === 'labor' ? (
                 <FormField control={form.control} name="laborId" render={({ field }) => (
                    <FormItem>
                    <FormLabel>Username (Auto-managed)</FormLabel>
                    <FormControl><Input readOnly disabled {...field} value={nameValue} /></FormControl>
                    <FormMessage />
                    </FormItem>
                )} />
              ) : (
                  <FormField control={form.control} name="laborId" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Username</FormLabel>
                      <FormControl><Input placeholder="e.g. engineer1" {...field} value={field.value ?? ""} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
               )}
              <FormField control={form.control} name="mobile" render={({ field }) => (
                <FormItem>
                  <FormLabel>Mobile Number</FormLabel>
                  <FormControl><Input placeholder="e.g. 9876543210" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="role" render={({ field }) => (
                <FormItem>
                  <FormLabel>Role</FormLabel>
                   <Select 
                        onValueChange={field.onChange} 
                        value={field.value} 
                        defaultValue="labor"
                        disabled={currentUser?.role !== 'admin'}
                    >
                    <FormControl><SelectTrigger><SelectValue placeholder="Select a role" /></SelectTrigger></FormControl>
                    <SelectContent>
                        <SelectItem value="labor">Labor</SelectItem>
                        {currentUser?.role === 'admin' && (
                           <>
                             <SelectItem value="site-engineer">Site Engineer</SelectItem>
                             <SelectItem value="admin">Admin</SelectItem>
                           </>
                        )}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />
              {roleValue !== 'labor' && (
                <FormField control={form.control} name="password" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Password</FormLabel>
                    <FormControl><Input type="password" {...field} value={field.value ?? ""} placeholder={editingUser ? "Leave blank to keep unchanged" : "Set password"} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              )}
              {roleValue === 'labor' && (
                <FormField control={form.control} name="wage" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Daily Wage</FormLabel>
                    <FormControl><Input type="number" placeholder="e.g. 700" {...field} onChange={e => field.onChange(e.target.value === '' ? undefined : e.target.valueAsNumber)} value={field.value ?? ''} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              )}
              <div className="flex justify-end pt-4">
                <Button type="submit">{editingUser ? 'Update User' : 'Add User'}</Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </>
  );
}
