
'use server';

import { db } from './firebase';
import { collection, getDocs, doc, addDoc, setDoc, Timestamp } from 'firebase/firestore';

export type MaterialReceived = {
    id: string;
    projectId: string;
    projectName: string;
    materialName: string;
    quantity: number;
    unit: string;
    vehicleNumber?: string;
    receivedAt: Timestamp;
};

const getMaterialsCollection = () => collection(db, 'materials');

export const getMaterials = async (): Promise<MaterialReceived[]> => {
    const snapshot = await getDocs(getMaterialsCollection());
    return snapshot.docs.map(doc => doc.data() as MaterialReceived);
};

export const addMaterial = async (material: Omit<MaterialReceived, 'id'>): Promise<MaterialReceived> => {
    const materialsCollection = getMaterialsCollection();
    const docRef = doc(materialsCollection);
    const newMaterial = { ...material, id: docRef.id };
    await setDoc(docRef, newMaterial);
    return newMaterial;
};
