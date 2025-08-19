
'use server';

import { db } from './firebase';
import { collection, getDocs, doc, addDoc, setDoc, deleteDoc, writeBatch, query, limit } from 'firebase/firestore';

export type Worksite = {
    id: string;
    name: string;
    location: string;
    status: 'active' | 'completed' | 'on-hold';
    progress: number; // percentage from 0 to 100
    createdAt: string; // Storing as ISO string for simplicity
    latitude: number;
    longitude: number;
    radius: number; // in meters
};

const getWorksitesCollection = () => collection(db, 'worksites');

const PRELOADED_WORKSITES: Omit<Worksite, 'id'>[] = [
    { name: "Jaggu", location: "Kengeri", status: 'active', progress: 40, createdAt: new Date().toISOString(), latitude: 12.9198, longitude: 77.4839, radius: 100 },
    { name: "Teppalu", location: "Kanakapura Sangam road", status: 'active', progress: 30, createdAt: new Date().toISOString(), latitude: 12.5513, longitude: 77.4431, radius: 150 },
    { name: "Sathish Sir Commercial", location: "Kanakapura road", status: 'active', progress: 95, createdAt: new Date().toISOString(), latitude: 12.8015, longitude: 77.5330, radius: 200 },
    { name: "Sunil Sir", location: "Kanakapura", status: 'active', progress: 35, createdAt: new Date().toISOString(), latitude: 12.5485, longitude: 77.4255, radius: 120 },
    { name: "Niceroad", location: "Niceroad", status: 'active', progress: 70, createdAt: new Date().toISOString(), latitude: 12.8837, longitude: 77.5019, radius: 180 },
    { name: "Swamy Sir", location: "Ullal", status: 'active', progress: 80, createdAt: new Date().toISOString(), latitude: 12.9352, longitude: 77.5042, radius: 100 },
];

export const seedWorksites = async () => {
    const worksitesCollection = getWorksitesCollection();
    const q = query(worksitesCollection, limit(1));
    const snapshot = await getDocs(q);
    if (snapshot.empty) {
        const batch = writeBatch(db);
        PRELOADED_WORKSITES.forEach(site => {
            const docRef = doc(worksitesCollection);
            batch.set(docRef, { ...site, id: docRef.id });
        });
        await batch.commit();
        console.log("Seeded initial worksites.");
    }
};

export const getWorksites = async (): Promise<Worksite[]> => {
    const snapshot = await getDocs(getWorksitesCollection());
    return snapshot.docs.map(doc => doc.data() as Worksite);
};

export const addWorksite = async (worksite: Omit<Worksite, 'id' | 'createdAt'> & { createdAt?: string }): Promise<Worksite> => {
    const worksitesCollection = getWorksitesCollection();
    const docRef = doc(worksitesCollection);
    const newWorksite = { ...worksite, id: docRef.id, createdAt: new Date().toISOString() };
    await setDoc(docRef, newWorksite);
    return newWorksite;
};

export const updateWorksite = async (worksiteId: string, updates: Partial<Omit<Worksite, 'id'>>): Promise<void> => {
    const docRef = doc(db, 'worksites', worksiteId);
    await setDoc(docRef, updates, { merge: true });
};

export const removeWorksite = async (worksiteId: string): Promise<void> => {
    const docRef = doc(db, 'worksites', worksiteId);
    await deleteDoc(docRef);
};
