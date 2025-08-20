
"use client";

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useToast } from '@/hooks/use-toast';
import { addMaterial, getMaterials, type MaterialReceived } from '@/lib/materials';
import { getWorksites, type Worksite } from '@/lib/worksites';
import { Loader2, PlusCircle, Trash2 } from 'lucide-react';
import { format, parseISO, isSameDay } from 'date-fns';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table';
import { Timestamp } from 'firebase/firestore';
import { Skeleton } from '../ui/skeleton';

const materialFormSchema = z.object({
  materialName: z.string().min(1, "Material name is required."),
  quantity: z.coerce.number().min(0.01, "Quantity must be greater than 0."),
  unit: z.string().min(1, "Unit is required (e.g., bags, tons, items)."),
  vehicleNumber: z.string().optional(),
});

type MaterialFormData = z.infer<typeof materialFormSchema>;

export function MaterialsClient() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const projectId = searchParams.get('projectId');
  const dateStr = searchParams.get('date');
  const { toast } = useToast();

  const [worksites, setWorksites] = useState<Worksite[]>([]);
  const [currentProject, setCurrentProject] = useState<Worksite | null>(null);
  const [materials, setMaterials] = useState<MaterialReceived[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const form = useForm<MaterialFormData>({
    resolver: zodResolver(materialFormSchema),
    defaultValues: { materialName: "", quantity: 0, unit: "", vehicleNumber: "" },
  });

  const selectedDate = dateStr ? parseISO(dateStr) : new Date();

  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      const allWorksites = await getWorksites();
      setWorksites(allWorksites);
      if (projectId) {
        const project = allWorksites.find(w => w.id === projectId);
        setCurrentProject(project || null);
      }
      
      const allMaterials = await getMaterials();
      const dailyMaterials = allMaterials.filter(mat => 
          mat.projectId === projectId && isSameDay(mat.receivedAt.toDate(), selectedDate)
      );
      setMaterials(dailyMaterials);
      
      setIsLoading(false);
    };
    fetchData();
  }, [projectId, selectedDate]);
  
  async function onSubmit(values: MaterialFormData) {
    if (!projectId || !currentProject) {
      toast({ variant: 'destructive', title: 'Error', description: 'No project selected.' });
      return;
    }
    
    setIsSubmitting(true);
    try {
      const newMaterial: Omit<MaterialReceived, 'id'> = {
        projectId: projectId,
        projectName: currentProject.name,
        materialName: values.materialName,
        quantity: values.quantity,
        unit: values.unit,
        vehicleNumber: values.vehicleNumber,
        receivedAt: Timestamp.fromDate(selectedDate),
      };
      const addedMaterial = await addMaterial(newMaterial);
      setMaterials(prev => [...prev, addedMaterial]);
      form.reset();
      toast({ title: 'Success', description: 'Material has been logged.' });
    } catch (error) {
      console.error("Error logging material:", error);
      toast({ variant: 'destructive', title: 'Error', description: 'Could not log material.' });
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isLoading) {
      return (
          <div className="space-y-4">
              <Skeleton className="h-48 w-full" />
              <Skeleton className="h-64 w-full" />
          </div>
      )
  }
  
  if (!projectId || !currentProject) {
      return (
         <Card>
            <CardHeader>
                <CardTitle>No Project Selected</CardTitle>
                <CardDescription>
                Please select a project from the dashboard to log materials.
                </CardDescription>
            </CardHeader>
         </Card>
      )
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-1">
             <Card>
              <CardHeader>
                <CardTitle>Log Material Received</CardTitle>
                <CardDescription>For {currentProject.name} on {format(selectedDate, 'PPP')}.</CardDescription>
              </CardHeader>
              <CardContent>
                 <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                        <FormField
                            control={form.control}
                            name="materialName"
                            render={({ field }) => (
                                <FormItem>
                                <FormLabel>Material Name</FormLabel>
                                <FormControl>
                                    <Input placeholder="e.g., Cement" {...field} />
                                </FormControl>
                                <FormMessage />
                                </FormItem>
                            )}
                        />
                         <div className="grid grid-cols-2 gap-4">
                            <FormField
                                control={form.control}
                                name="quantity"
                                render={({ field }) => (
                                    <FormItem>
                                    <FormLabel>Quantity</FormLabel>
                                    <FormControl>
                                        <Input type="number" placeholder="e.g., 100" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <FormField
                                control={form.control}
                                name="unit"
                                render={({ field }) => (
                                    <FormItem>
                                    <FormLabel>Unit</FormLabel>
                                    <FormControl>
                                        <Input placeholder="e.g., bags" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                    </FormItem>
                                )}
                            />
                        </div>
                        <FormField
                            control={form.control}
                            name="vehicleNumber"
                            render={({ field }) => (
                                <FormItem>
                                <FormLabel>Vehicle Number (Optional)</FormLabel>
                                <FormControl>
                                    <Input placeholder="e.g., KA-01-AB-1234" {...field} />
                                </FormControl>
                                <FormMessage />
                                </FormItem>
                            )}
                        />
                        <Button type="submit" disabled={isSubmitting} className="w-full">
                            {isSubmitting ? <Loader2 className="animate-spin" /> : <PlusCircle className="mr-2" />}
                            Log Material
                        </Button>
                    </form>
                 </Form>
              </CardContent>
            </Card>
        </div>

        <div className="md:col-span-2">
            <Card>
                <CardHeader>
                    <CardTitle>Logged Materials</CardTitle>
                    <CardDescription>Showing materials received at {currentProject.name} on {format(selectedDate, 'PPP')}.</CardDescription>
                </CardHeader>
                <CardContent>
                     <div className="rounded-md border">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                <TableHead>Material</TableHead>
                                <TableHead>Vehicle No.</TableHead>
                                <TableHead className="text-right">Quantity</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {materials.length > 0 ? (
                                    materials.map(mat => (
                                        <TableRow key={mat.id}>
                                            <TableCell>{mat.materialName}</TableCell>
                                            <TableCell>{mat.vehicleNumber || 'N/A'}</TableCell>
                                            <TableCell className="text-right font-medium">{mat.quantity} {mat.unit}</TableCell>
                                        </TableRow>
                                    ))
                                ) : (
                                    <TableRow>
                                        <TableCell colSpan={3} className="h-24 text-center">
                                            No materials logged for this day.
                                        </TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </div>
                </CardContent>
            </Card>
        </div>
    </div>
  );
}
