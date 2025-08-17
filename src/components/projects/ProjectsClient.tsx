
"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/users";
import type { User } from "@/lib/users";
import { useToast } from "@/hooks/use-toast";
import { getWorksites, addWorksite, updateWorksite, removeWorksite, type Worksite } from "@/lib/worksites";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Skeleton } from "../ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Trash2, Edit } from "lucide-react";

const worksiteFormSchema = z.object({
  name: z.string().min(1, "Name is required"),
  latitude: z.coerce.number().min(-90, "Invalid latitude").max(90, "Invalid latitude"),
  longitude: z.coerce.number().min(-180, "Invalid longitude").max(180, "Invalid longitude"),
  radius: z.coerce.number().min(1, "Radius must be at least 1 meter"),
});

type WorksiteFormData = z.infer<typeof worksiteFormSchema>;

export function ProjectsClient() {
  const [user, setUser] = useState<User | null>(null);
  const [worksites, setWorksites] = useState<Worksite[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingWorksite, setEditingWorksite] = useState<Worksite | null>(null);

  const router = useRouter();
  const { toast } = useToast();

  const form = useForm<WorksiteFormData>({
    resolver: zodResolver(worksiteFormSchema),
    defaultValues: {
      name: "",
      latitude: 0,
      longitude: 0,
      radius: 100,
    }
  });

  useEffect(() => {
    const authUser = getAuthenticatedUser();
    if (!authUser || (authUser.role !== 'admin' && authUser.role !== 'site-engineer')) {
      toast({ variant: "destructive", title: "Unauthorized", description: "You do not have access to this page." });
      router.push("/dashboard");
      return;
    }
    setUser(authUser);
  }, [router, toast]);
  
  useEffect(() => {
    if (!user) return;
    
    const fetchWorksites = async () => {
        setIsLoading(true);
        const sites = await getWorksites();
        setWorksites(sites);
        setIsLoading(false);
    }
    fetchWorksites();
  }, [user]);

  const openAddDialog = () => {
    setEditingWorksite(null);
    form.reset({
      name: "",
      latitude: 0,
      longitude: 0,
      radius: 100,
    });
    setIsFormOpen(true);
  };
  
  const openEditDialog = (worksite: Worksite) => {
    setEditingWorksite(worksite);
    form.reset({
      name: worksite.name,
      latitude: worksite.latitude,
      longitude: worksite.longitude,
      radius: worksite.radius,
    });
    setIsFormOpen(true);
  };

  const handleFormSubmit = async (values: WorksiteFormData) => {
    try {
      if (editingWorksite) {
        await updateWorksite(editingWorksite.id, values);
        toast({ title: "Project Updated", description: `${values.name} has been updated.` });
      } else {
        await addWorksite(values);
        toast({ title: "Project Added", description: `${values.name} has been added.` });
      }
      setWorksites(await getWorksites());
      setIsFormOpen(false);
      setEditingWorksite(null);
    } catch (error: any) {
      toast({ variant: "destructive", title: "Error", description: error.message });
    }
  };

  const handleRemoveWorksite = async (worksiteId: string, worksiteName: string) => {
    if (confirm(`Are you sure you want to remove the project "${worksiteName}"? This action cannot be undone.`)) {
        await removeWorksite(worksiteId);
        setWorksites(await getWorksites());
        toast({ variant: "destructive", title: "Project Removed", description: `"${worksiteName}" has been removed.` });
    }
  };

  if (isLoading) {
    return (
        <Card>
            <CardHeader><Skeleton className="h-8 w-48" /></CardHeader>
            <CardContent><Skeleton className="h-64 w-full" /></CardContent>
        </Card>
    )
  }

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
            <div>
                <CardTitle>All Projects</CardTitle>
                <CardDescription>A list of all worksites available for attendance marking.</CardDescription>
            </div>
            <Button onClick={openAddDialog}>Add Project</Button>
        </CardHeader>
        <CardContent>
            <div className="rounded-md border">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Project Name</TableHead>
                            <TableHead>Location (Lat, Lng)</TableHead>
                            <TableHead>Radius (meters)</TableHead>
                            <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {worksites.length > 0 ? worksites.map((site) => (
                            <TableRow key={site.id}>
                                <TableCell className="font-medium">{site.name}</TableCell>
                                <TableCell>{site.latitude.toFixed(4)}, {site.longitude.toFixed(4)}</TableCell>
                                <TableCell>{site.radius}</TableCell>
                                <TableCell className="text-right">
                                    <Button variant="ghost" size="icon" onClick={() => openEditDialog(site)}>
                                        <Edit className="h-4 w-4" />
                                    </Button>
                                    <Button variant="ghost" size="icon" onClick={() => handleRemoveWorksite(site.id, site.name)}>
                                        <Trash2 className="h-4 w-4 text-destructive" />
                                    </Button>
                                </TableCell>
                            </TableRow>
                        )) : (
                            <TableRow>
                                <TableCell colSpan={4} className="h-24 text-center">
                                    No projects found. Click "Add Project" to get started.
                                </TableCell>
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
              setEditingWorksite(null);
              form.reset();
          }
        }}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>{editingWorksite ? 'Edit Project' : 'Add New Project'}</DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleFormSubmit)} className="space-y-4 py-4">
              <FormField control={form.control} name="name" render={({ field }) => (
                <FormItem>
                  <FormLabel>Project Name</FormLabel>
                  <FormControl><Input placeholder="e.g. Downtown Site" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="latitude" render={({ field }) => (
                <FormItem>
                  <FormLabel>Latitude</FormLabel>
                  <FormControl><Input type="number" placeholder="e.g. 34.0522" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
               <FormField control={form.control} name="longitude" render={({ field }) => (
                <FormItem>
                  <FormLabel>Longitude</FormLabel>
                  <FormControl><Input type="number" placeholder="e.g. -118.2437" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
               <FormField control={form.control} name="radius" render={({ field }) => (
                <FormItem>
                  <FormLabel>Geofence Radius (meters)</FormLabel>
                  <FormControl><Input type="number" placeholder="e.g. 100" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <div className="flex justify-end pt-4">
                <Button type="submit">{editingWorksite ? 'Update Project' : 'Add Project'}</Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </>
  );
}
