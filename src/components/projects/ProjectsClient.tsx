
"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { getAuthenticatedUser, type User } from "@/lib/users";
import { useToast } from "@/hooks/use-toast";
import { getWorksites, addWorksite, updateWorksite, removeWorksite, type Worksite } from "@/lib/worksites";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "../ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { MoreHorizontal, PlusCircle, Search, Filter, Edit, Trash2 } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { Badge } from "../ui/badge";
import { format } from "date-fns";
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger 
} from "../ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { ProjectDetails } from "./ProjectDetails";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { db } from "@/lib/firebase";
import { collection, getDocs, query, orderBy, Timestamp } from 'firebase/firestore';


const worksiteFormSchema = z.object({
  name: z.string().min(1, "Name is required"),
  location: z.string().min(1, "Location is required"),
  latitude: z.coerce.number().min(-90, "Invalid latitude").max(90, "Invalid latitude"),
  longitude: z.coerce.number().min(-180, "Invalid longitude").max(180, "Invalid longitude"),
  radius: z.coerce.number().min(1, "Radius must be at least 1 meter"),
  progress: z.coerce.number().min(0).max(100).default(0),
  status: z.enum(['active', 'completed', 'on-hold']).default('active'),
});

type WorksiteFormData = z.infer<typeof worksiteFormSchema>;

type AttendanceRecord = {
    userId: string;
    status: "Clocked In" | "Clocked Out";
    time: Timestamp;
    photo: string | null;
    worksiteName: string;
};


const SummaryCard = ({ title, value, iconColor }: { title: string, value: number, iconColor: string }) => (
    <Card>
      <CardContent className="p-4 flex items-center justify-between">
        <div>
          <p className="text-sm text-muted-foreground">{title}</p>
          <p className="text-2xl font-bold">{value}</p>
        </div>
        <div className={`w-3 h-8 rounded-full ${iconColor}`}></div>
      </CardContent>
    </Card>
);

export function ProjectsClient({ showControls = true }: { showControls?: boolean}) {
  const [user, setUser] = useState<User | null>(null);
  const [worksites, setWorksites] = useState<Worksite[]>([]);
  const [filteredWorksites, setFilteredWorksites] = useState<Worksite[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingWorksite, setEditingWorksite] = useState<Worksite | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const router = useRouter();
  const { toast } = useToast();

  const form = useForm<WorksiteFormData>({
    resolver: zodResolver(worksiteFormSchema),
    defaultValues: {
      name: "",
      location: "",
      latitude: 0,
      longitude: 0,
      radius: 100,
      progress: 0,
      status: "active",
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
    const fetchWorksitesAndSort = async () => {
        setIsLoading(true);
        try {
            const [sites, attendanceSnapshot] = await Promise.all([
                getWorksites(),
                getDocs(query(collection(db, "attendance"), orderBy("time", "desc")))
            ]);

            const attendanceRecords = attendanceSnapshot.docs.map(doc => doc.data() as AttendanceRecord);
            
            const latestActivityMap = new Map<string, number>();
            attendanceRecords.forEach(record => {
                const project = sites.find(s => s.name === record.worksiteName);
                if (project && !latestActivityMap.has(project.id)) {
                    latestActivityMap.set(project.id, record.time.toMillis());
                }
            });
            
            sites.sort((a, b) => {
                const lastActivityA = latestActivityMap.get(a.id) || 0;
                const lastActivityB = latestActivityMap.get(b.id) || 0;
                return lastActivityB - lastActivityA;
            });
            
            setWorksites(sites);
        } catch (error) {
            console.error("Error fetching or sorting worksites:", error);
            toast({ variant: "destructive", title: "Error", description: "Could not load project data." });
            setWorksites(await getWorksites()); // fallback to unsorted
        } finally {
            setIsLoading(false);
        }
    }
    if (user) {
      fetchWorksitesAndSort();
    }
  }, [user, toast]);

  useEffect(() => {
    let filtered = worksites;
    if (searchTerm) {
        filtered = filtered.filter(site => site.name.toLowerCase().includes(searchTerm.toLowerCase()));
    }
    if (statusFilter !== 'all') {
        filtered = filtered.filter(site => site.status === statusFilter);
    }
    setFilteredWorksites(filtered);
  }, [searchTerm, statusFilter, worksites]);


  const openAddDialog = () => {
    setEditingWorksite(null);
    form.reset({
      name: "",
      location: "",
      latitude: 0,
      longitude: 0,
      radius: 100,
      progress: 0,
      status: "active",
    });
    setIsFormOpen(true);
  };
  
  const openEditDialog = (worksite: Worksite) => {
    setEditingWorksite(worksite);
    form.reset({
      name: worksite.name,
      location: worksite.location,
      latitude: worksite.latitude,
      longitude: worksite.longitude,
      radius: worksite.radius,
      progress: worksite.progress,
      status: worksite.status,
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
  
  const summaryCounts = {
      total: worksites.length,
      active: worksites.filter(p => p.status === 'active').length,
      completed: worksites.filter(p => p.status === 'completed').length,
      onHold: worksites.filter(p => p.status === 'on-hold').length,
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
          <Skeleton className="h-12 w-full" />
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
              {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 w-full" />)}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {[...Array(6)].map((_, i) => <Skeleton key={i} className="h-60 w-full" />)}
          </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
        {showControls && (
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="relative w-full sm:w-64">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input 
                        placeholder="Search projects..." 
                        className="pl-10" 
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
                <div className="flex items-center gap-2">
                    <Select value={statusFilter} onValueChange={setStatusFilter}>
                        <SelectTrigger className="w-full sm:w-[180px]">
                            <Filter className="mr-2 h-4 w-4" />
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All Projects</SelectItem>
                            <SelectItem value="active">Active</SelectItem>
                            <SelectItem value="completed">Completed</SelectItem>
                            <SelectItem value="on-hold">On Hold</SelectItem>
                        </SelectContent>
                    </Select>
                    <Button onClick={openAddDialog}>
                        <PlusCircle className="mr-2 h-4 w-4" />
                        Create Project
                    </Button>
                </div>
            </div>
        )}

        {showControls && (
             <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                <SummaryCard title="Total Projects" value={summaryCounts.total} iconColor="bg-blue-500" />
                <SummaryCard title="Active" value={summaryCounts.active} iconColor="bg-green-500" />
                <SummaryCard title="Completed" value={summaryCounts.completed} iconColor="bg-blue-500" />
                <SummaryCard title="On Hold" value={summaryCounts.onHold} iconColor="bg-orange-500" />
            </div>
        )}
        
        {filteredWorksites.length > 0 ? (
            <Accordion type="single" collapsible className="w-full space-y-4">
            {filteredWorksites.map(site => (
               <AccordionItem value={site.id} key={site.id} className="border-b-0">
                  <Card>
                    <CardHeader className="p-4">
                      <div className="flex items-center justify-between">
                         <AccordionTrigger className="w-full p-0 hover:no-underline">
                             <div className="flex flex-col items-start text-left">
                                <CardTitle className="text-xl">{site.name}</CardTitle>
                                <CardDescription>{site.location}</CardDescription>
                             </div>
                         </AccordionTrigger>
                          {showControls && (
                               <div className="flex items-center gap-2 ml-4">
                                  <Button variant="ghost" size="icon" onClick={() => openEditDialog(site)}>
                                      <Edit className="h-4 w-4" />
                                  </Button>
                                  <Button variant="ghost" size="icon" onClick={() => handleRemoveWorksite(site.id, site.name)}>
                                      <Trash2 className="h-4 w-4 text-destructive" />
                                  </Button>
                                </div>
                          )}
                      </div>
                    </CardHeader>
                     <CardContent className="px-4 pb-4">
                         <div>
                             <div className="flex justify-between items-center mb-1">
                                <p className="text-sm font-medium">Progress</p>
                                <p className="text-sm font-medium">{site.progress}%</p>
                            </div>
                            <Progress value={site.progress} />
                        </div>
                     </CardContent>
                     <CardFooter className="px-4 pb-4 flex justify-between items-center text-sm text-muted-foreground">
                        <Badge variant="outline" className={
                            site.status === 'active' ? "border-green-500 text-green-600 bg-green-50" :
                            site.status === 'completed' ? "border-blue-500 text-blue-600 bg-blue-50" :
                            "border-orange-500 text-orange-600 bg-orange-50"
                        }>{site.status}</Badge>
                         {site.createdAt && (
                           <span>Created {format(new Date(site.createdAt), "d/M/yyyy")}</span>
                         )}
                     </CardFooter>
                     <AccordionContent>
                        <ProjectDetails project={site} />
                     </AccordionContent>
                  </Card>
               </AccordionItem>
            ))}
         </Accordion>
        ) : (
             <div className="h-40 text-center flex flex-col items-center justify-center border rounded-md">
                <CardTitle>No Projects Found</CardTitle>
                <CardDescription className="mt-2">Try adjusting your search or filter.</CardDescription>
             </div>
        )}
      

      <Dialog open={isFormOpen} onOpenChange={(isOpen) => {
          setIsFormOpen(isOpen);
          if (!isOpen) {
              setEditingWorksite(null);
              form.reset();
          }
      }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingWorksite ? 'Edit Project' : 'Add New Project'}</DialogTitle>
            <DialogDescription>Fill in the details for your project worksite.</DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleFormSubmit)} className="space-y-4 py-4">
                <FormField control={form.control} name="name" render={({ field }) => (
                    <FormItem><FormLabel>Project Name</FormLabel><FormControl><Input placeholder="e.g. Downtown Site" {...field} value={field.value || ''} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="location" render={({ field }) => (
                    <FormItem><FormLabel>Location</FormLabel><FormControl><Input placeholder="e.g. Kengeri, Bangalore" {...field} value={field.value || ''} /></FormControl><FormMessage /></FormItem>
                )} />
                <div className="grid grid-cols-2 gap-4">
                    <FormField control={form.control} name="latitude" render={({ field }) => (
                        <FormItem><FormLabel>Latitude</FormLabel><FormControl><Input type="number" placeholder="e.g. 34.0522" {...field} value={field.value || ''} /></FormControl><FormMessage /></FormItem>
                    )} />
                    <FormField control={form.control} name="longitude" render={({ field }) => (
                        <FormItem><FormLabel>Longitude</FormLabel><FormControl><Input type="number" placeholder="e.g. -118.2437" {...field} value={field.value || ''} /></FormControl><FormMessage /></FormItem>
                    )} />
                </div>
                 <FormField control={form.control} name="radius" render={({ field }) => (
                    <FormItem><FormLabel>Geofence Radius (meters)</FormLabel><FormControl><Input type="number" placeholder="e.g. 100" {...field} value={field.value || ''} /></FormControl><FormMessage /></FormItem>
                 )} />
                <FormField control={form.control} name="progress" render={({ field }) => (
                    <FormItem><FormLabel>Progress (%)</FormLabel><FormControl><Input type="number" placeholder="e.g. 40" {...field} value={field.value || ''} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="status" render={({ field }) => (
                    <FormItem><FormLabel>Status</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl><SelectTrigger><SelectValue/></SelectTrigger></FormControl>
                            <SelectContent>
                                <SelectItem value="active">Active</SelectItem>
                                <SelectItem value="completed">Completed</SelectItem>
                                <SelectItem value="on-hold">On Hold</SelectItem>
                            </SelectContent>
                        </Select>
                    <FormMessage /></FormItem>
                )} />
              <div className="flex justify-end pt-4">
                <Button type="submit">{editingWorksite ? 'Update Project' : 'Create Project'}</Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
