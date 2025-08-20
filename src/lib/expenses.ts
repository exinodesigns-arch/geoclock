
'use server';

import { db } from './firebase';
import { collection, getDocs, doc, addDoc, setDoc, Timestamp } from 'firebase/firestore';

export type DailyExpense = {
    id: string;
    projectId: string;
    projectName: string;
    description: string;
    amount: number;
    expenseDate: Timestamp;
};

const getExpensesCollection = () => collection(db, 'expenses');

export const getExpenses = async (): Promise<DailyExpense[]> => {
    const snapshot = await getDocs(getExpensesCollection());
    return snapshot.docs.map(doc => doc.data() as DailyExpense);
};

export const addExpense = async (expense: Omit<DailyExpense, 'id'>): Promise<DailyExpense> => {
    const expensesCollection = getExpensesCollection();
    const docRef = doc(expensesCollection);
    const newExpense = { ...expense, id: docRef.id };
    await setDoc(docRef, newExpense);
    return newExpense;
};
