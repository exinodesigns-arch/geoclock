
"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { getUsers, addUser, removeUser, updateUser, getAuthenticatedUser, type User } from "@/lib/users";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Trash2, Edit } from "lucide-react";
import { Badge } from "../ui/badge";

const userFormSchema = z.object({
  name: z.string().min(1, "Name is required"),
  laborId: z.string().min(1, "Labor ID is required"),
  mobile: z.string().min(10, "Mobile number must be at least 10 digits"),
  password: z.string().optional(),
  role: z.enum(["admin", "site-engineer", "labor"]),
  wage: z.coerce.number().min(0, "Wage must be a positive number").optional(),
});

type UserFormData = z.infer<typeof userFormSchema>;

export function AdminClient() {
  const [users, setUsers] = useState<User[]>([]);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const router = useRouter();
  const { toast } = useToast();

  useEffect(() => {
    const currentUser = getAuthenticatedUser();
    if (!currentUser || currentUser.role !== "admin") {
      toast({ variant: "destructive", title: "Unauthorized", description: "You do not have access to this page." });
      router.push("/dashboard");
      return;
    }
    setUsers(getUsers());
  }, [router, toast]);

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
      password: "", // Keep password field blank for editing
      role: user.role,
      wage: user.wage || 0,
    });
    setIsFormOpen(true);
  };

  const handleFormSubmit = (values: UserFormData) => {
    try {
      if (editingUser) {
        // We are editing an existing user
        const updatePayload: Partial<User> & { id: string } = { ...values, id: editingUser.id };
        
        if (!values.password) {
          // If password field is empty during edit, don't update it
          delete updatePayload.password;
        }

        updateUser(editingUser.id, updatePayload);
        toast({ title: "User Updated", description: `${values.name} has been updated.` });
      } else {
        // We are adding a new user
        if (values.role !== 'labor' && !values.password) {
            form.setError("password", { type: "manual", message: "Password is required for admins and engineers." });
            return;
        }
        addUser(values);
        toast({ title: "User Added", description: `${values.name} has been added.` });
      }

      setUsers(getUsers());
      setIsFormOpen(false);
      setEditingUser(null);
    } catch (error: any) {
      toast({ variant: "destructive", title: "Error", description: error.message });
    }
  };

  const handleRemoveUser = (userId: string, userName: string) => {
    const currentUser = getAuthenticatedUser();
    if (currentUser?.id === userId) {
      toast({ variant: "destructive", title: "Cannot remove self", description: "Admins cannot remove their own account." });
      return;
    }
    if (confirm(`Are you sure you want to remove ${userName}?`)) {
        removeUser(userId);
        setUsers(getUsers());
        toast({ variant: "destructive", title: "User Removed", description: `${userName} has been removed.` });
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>User Management</CardTitle>
            <CardDescription>Add, edit, or remove users from the system.</CardDescription>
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
                {users.length > 0 ? users.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell>
                      <div className="font-medium">{user.name}</div>
                      <div className="text-sm text-muted-foreground">ID: {user.laborId} | Mobile: {user.mobile}</div>
                    </TableCell>
                    <TableCell><Badge variant="outline">{user.role}</Badge></TableCell>
                    <TableCell>{user.role === 'labor' ? `$${user.wage || 0}` : 'N/A'}</TableCell>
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
                    <TableCell colSpan={4} className="text-center h-24">No users found.</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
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
              <FormField control={form.control} name="laborId" render={({ field }) => (
                <FormItem>
                  <FormLabel>Labor ID / Username</FormLabel>
                  <FormControl><Input placeholder="e.g. L54321 or engineer1" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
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
                  <Select onValueChange={field.onChange} value={field.value} defaultValue={field.value}>
                    <FormControl><SelectTrigger><SelectValue placeholder="Select a role" /></SelectTrigger></FormControl>
                    <SelectContent>
                      <SelectItem value="labor">Labor</SelectItem>
                      <SelectItem value="site-engineer">Site Engineer</SelectItem>
                      <SelectItem value="admin">Admin</SelectItem>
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
                    <FormControl><Input type="number" placeholder="e.g. 700" {...field} onChange={e => field.onChange(e.target.valueAsNumber)} /></FormControl>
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
    </div>
  );
}
