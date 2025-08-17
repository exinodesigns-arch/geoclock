
'use server';

import { db } from './firebase';
import { collection, getDocs, doc, addDoc, setDoc, deleteDoc, writeBatch, query, limit } from 'firebase/firestore';

export type Worksite = {
    id: string;
    name: string;
    latitude: number;
    longitude: number;
    radius: number; // in meters
};

const getWorksitesCollection = () => collection(db, 'worksites');

const PRELOADED_WORKSITES: Omit<Worksite, 'id'>[] = [
    { name: "Main Office", latitude: 37.7749, longitude: -122.4194, radius: 100 },
    { name: "Downtown Site", latitude: 34.0522, longitude: -118.2437, radius: 100 },
    { name: "North Project", latitude: 40.7128, longitude: -74.0060, radius: 100 },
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

export const addWorksite = async (worksite: Omit<Worksite, 'id'>): Promise<Worksite> => {
    const worksitesCollection = getWorksitesCollection();
    const docRef = doc(worksitesCollection);
    const newWorksite = { ...worksite, id: docRef.id };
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
