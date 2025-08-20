
"use client";

import { useState, useEffect } from 'react';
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
import { addExpense, getExpenses, type DailyExpense } from '@/lib/expenses';
import { getWorksites, type Worksite } from '@/lib/worksites';
import { Loader2, PlusCircle, Trash2 } from 'lucide-react';
import { format, parseISO, isSameDay } from 'date-fns';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table';
import { Timestamp } from 'firebase/firestore';
import { Skeleton } from '../ui/skeleton';

const expenseFormSchema = z.object({
  description: z.string().min(1, "Description is required."),
  amount: z.coerce.number().min(0.01, "Amount must be greater than 0."),
});

type ExpenseFormData = z.infer<typeof expenseFormSchema>;

export function ExpensesClient() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const projectId = searchParams.get('projectId');
  const dateStr = searchParams.get('date');
  const { toast } = useToast();

  const [worksites, setWorksites] = useState<Worksite[]>([]);
  const [currentProject, setCurrentProject] = useState<Worksite | null>(null);
  const [expenses, setExpenses] = useState<DailyExpense[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const form = useForm<ExpenseFormData>({
    resolver: zodResolver(expenseFormSchema),
    defaultValues: { description: "", amount: 0 },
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
      
      const allExpenses = await getExpenses();
      const dailyExpenses = allExpenses.filter(exp => 
          exp.projectId === projectId && isSameDay(exp.expenseDate.toDate(), selectedDate)
      );
      setExpenses(dailyExpenses);
      
      setIsLoading(false);
    };
    fetchData();
  }, [projectId, selectedDate]);
  
  async function onSubmit(values: ExpenseFormData) {
    if (!projectId || !currentProject) {
      toast({ variant: 'destructive', title: 'Error', description: 'No project selected.' });
      return;
    }
    
    setIsSubmitting(true);
    try {
      const newExpense: Omit<DailyExpense, 'id'> = {
        projectId: projectId,
        projectName: currentProject.name,
        description: values.description,
        amount: values.amount,
        expenseDate: Timestamp.fromDate(selectedDate),
      };
      const addedExpense = await addExpense(newExpense);
      setExpenses(prev => [...prev, addedExpense]);
      form.reset();
      toast({ title: 'Success', description: 'Expense has been logged.' });
    } catch (error) {
      console.error("Error logging expense:", error);
      toast({ variant: 'destructive', title: 'Error', description: 'Could not log expense.' });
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
                Please select a project from the dashboard to log expenses.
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
                <CardTitle>Log New Expense</CardTitle>
                <CardDescription>For {currentProject.name} on {format(selectedDate, 'PPP')}.</CardDescription>
              </CardHeader>
              <CardContent>
                 <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                        <FormField
                            control={form.control}
                            name="description"
                            render={({ field }) => (
                                <FormItem>
                                <FormLabel>Description</FormLabel>
                                <FormControl>
                                    <Textarea placeholder="e.g., Cement bags, transport..." {...field} />
                                </FormControl>
                                <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="amount"
                            render={({ field }) => (
                                <FormItem>
                                <FormLabel>Amount (₹)</FormLabel>
                                <FormControl>
                                    <Input type="number" placeholder="e.g., 5000" {...field} />
                                </FormControl>
                                <FormMessage />
                                </FormItem>
                            )}
                        />
                        <Button type="submit" disabled={isSubmitting} className="w-full">
                            {isSubmitting ? <Loader2 className="animate-spin" /> : <PlusCircle className="mr-2" />}
                            Log Expense
                        </Button>
                    </form>
                 </Form>
              </CardContent>
            </Card>
        </div>

        <div className="md:col-span-2">
            <Card>
                <CardHeader>
                    <CardTitle>Logged Expenses</CardTitle>
                    <CardDescription>Showing expenses for {currentProject.name} on {format(selectedDate, 'PPP')}.</CardDescription>
                </CardHeader>
                <CardContent>
                     <div className="rounded-md border">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                <TableHead>Description</TableHead>
                                <TableHead className="text-right">Amount</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {expenses.length > 0 ? (
                                    expenses.map(exp => (
                                        <TableRow key={exp.id}>
                                            <TableCell>{exp.description}</TableCell>
                                            <TableCell className="text-right font-medium">₹{exp.amount.toFixed(2)}</TableCell>
                                        </TableRow>
                                    ))
                                ) : (
                                    <TableRow>
                                        <TableCell colSpan={2} className="h-24 text-center">
                                            No expenses logged for this day.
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
