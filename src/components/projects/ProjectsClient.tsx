
"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { getAuthenticatedUser, type User } from "@/lib/users";
import { useToast } from "@/hooks/use-toast";
import { getWorksites, addWorksite, updateWorksite, removeWorksite, type Worksite } from "@/lib/worksites";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "../ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Trash2, Edit } from "lucide-react";
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from "@/components/ui/accordion";
import { ProjectDetails } from "./ProjectDetails";

const worksiteFormSchema = z.object({
  name: z.string().min(1, "Name is required"),
  latitude: z.coerce.number().min(-90, "Invalid latitude").max(90, "Invalid latitude"),
  longitude: z.coerce.number().min(-180, "Invalid longitude").max(180, "Invalid longitude"),
  radius: z.coerce.number().min(1, "Radius must be at least 1 meter"),
});

type WorksiteFormData = z.infer<typeof worksiteFormSchema>;

type ProjectsClientProps = {
  showControls?: boolean;
}

export function ProjectsClient({ showControls = true }: ProjectsClientProps) {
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
      if (showControls) {
          toast({ variant: "destructive", title: "Unauthorized", description: "You do not have access to this page." });
          router.push("/dashboard");
      }
      return;
    }
    setUser(authUser);
  }, [router, toast, showControls]);
  
  useEffect(() => {
    if (!user && !showControls) {
        const authUser = getAuthenticatedUser();
        if(authUser) setUser(authUser);
    }
    
    const fetchWorksites = async () => {
        setIsLoading(true);
        const sites = await getWorksites();
        setWorksites(sites);
        setIsLoading(false);
    }
    fetchWorksites();
  }, [user, showControls]);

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
  
  const openEditDialog = (e: React.MouseEvent, worksite: Worksite) => {
    e.stopPropagation();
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

  const handleRemoveWorksite = async (e: React.MouseEvent, worksiteId: string, worksiteName: string) => {
    e.stopPropagation();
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
                <CardDescription>Expand each project to view its dashboard and reports.</CardDescription>
            </div>
            {showControls && <Button onClick={openAddDialog}>Add Project</Button>}
        </CardHeader>
        <CardContent>
            {worksites.length > 0 ? (
                <Accordion type="multiple" className="w-full space-y-4">
                    {worksites.map((site) => (
                        <AccordionItem value={site.id} key={site.id} className="border-b-0">
                           <Card className="overflow-hidden">
                             <div className="flex items-center w-full bg-muted/50 p-2">
                                <AccordionTrigger className="hover:no-underline flex-1 p-2">
                                    <div className="flex flex-col text-left">
                                        <span className="font-semibold text-base">{site.name}</span>
                                        <span className="text-xs text-muted-foreground">
                                            Location: {site.latitude.toFixed(4)}, {site.longitude.toFixed(4)} | Radius: {site.radius}m
                                        </span>
                                    </div>
                                </AccordionTrigger>
                                {showControls && (
                                    <div className="flex items-center gap-2 pr-4">
                                        <Button variant="ghost" size="icon" onClick={(e) => openEditDialog(e, site)}>
                                            <Edit className="h-4 w-4" />
                                        </Button>
                                        <Button variant="ghost" size="icon" onClick={(e) => handleRemoveWorksite(e, site.id, site.name)}>
                                            <Trash2 className="h-4 w-4 text-destructive" />
                                        </Button>
                                    </div>
                                )}
                             </div>
                              <AccordionContent>
                                 <ProjectDetails project={site} />
                              </AccordionContent>
                           </Card>
                        </AccordionItem>
                    ))}
                </Accordion>
            ) : (
                <div className="h-24 text-center flex items-center justify-center border rounded-md">
                    No projects found. Click "Add Project" to get started.
                </div>
            )}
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
