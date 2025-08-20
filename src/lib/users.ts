'use client';

import { db } from './firebase';
import { collection, getDocs, doc, getDoc, addDoc, setDoc, deleteDoc, query, where, limit, writeBatch } from 'firebase/firestore';

export type UserRole = "admin" | "site-engineer" | "labor";

export type User = {
  id: string;
  laborId: string;
  password?: string;
  mobile: string;
  role: UserRole;
  name: string;
  wage?: number; // Daily wage
  advance?: number;
};

const initialUsers: Omit<User, 'id'>[] = [
    { laborId: 'admin', mobile: '1234567890', password: 'password', role: 'admin', name: 'Admin User' },
    { laborId: 'engineer', mobile: '1234567891', password: 'password', role: 'site-engineer', name: 'Site Engineer'},
    { laborId: 'shashikumar', mobile: '9902346580', password: 'password', role: 'site-engineer', name: 'Shashikumar'},
    { name: 'murshid', mobile: '6362019645', role: 'labor', wage: 1050, laborId: 'murshid', password: '6362019645', advance: 0 },
    { name: 'Mohabul', mobile: '6901083480', role: 'labor', wage: 700, laborId: 'Mohabul', password: '6901083480', advance: 0 },
    { name: 'Sahidul', mobile: '7432993793', role: 'labor', wage: 700, laborId: 'Sahidul', password: '7432993793', advance: 0 },
    { name: 'rasidul', mobile: '7892120922', role: 'labor', wage: 700, laborId: 'rasidul', password: '7892120922', advance: 0 },
    { name: 'sahalam', mobile: '8474029239', role: 'labor', wage: 700, laborId: 'sahalam', password: '8474029239', advance: 0 },
    { name: 'Bappi', mobile: '8317382118', role: 'labor', wage: 1200, laborId: 'Bappi', password: '8317382118', advance: 0 },
    { name: 'Rubbel', mobile: '7047980093', role: 'labor', wage: 700, laborId: 'Rubbel', password: '7047980093', advance: 0 },
    { name: 'Muzammil', mobile: '7364817561', role: 'labor', wage: 700, laborId: 'Muzammil', password: '7364817561', advance: 0 },
    { name: 'rajibul', mobile: '8348578319', role: 'labor', wage: 700, laborId: 'rajibul', password: '8348578319', advance: 0 },
    { name: 'mohibul resort', mobile: '9864407391', role: 'labor', wage: 1000, laborId: 'mohibul resort', password: '9864407391', advance: 0 },
    { name: 'Hapijul', mobile: '8011459188', role: 'labor', wage: 700, laborId: 'Hapijul', password: '8011459188', advance: 0 },
    { name: 'sanidul', mobile: '9101178593', role: 'labor', wage: 1000, laborId: 'sanidul', password: '9101178593', advance: 0 },
];

const getUsersCollection = () => collection(db, 'users');

export const seedUsers = async () => {
    const usersCollection = getUsersCollection();
    const existingUsersSnapshot = await getDocs(usersCollection);
    const existingUsers = new Set(existingUsersSnapshot.docs.map(doc => doc.data().laborId.toLowerCase()));

    const batch = writeBatch(db);
    let usersAdded = false;

    initialUsers.forEach(userData => {
        if (!existingUsers.has(userData.laborId.toLowerCase())) {
            const docRef = doc(usersCollection);
            
            let userWithId: Omit<User, 'id'> & { id: string } = { ...userData, id: docRef.id };
            
             // For labor users, ensure laborId is name and password is mobile
            if (userWithId.role === 'labor') {
                userWithId.laborId = userWithId.name;
                userWithId.password = userWithId.mobile;
            }
            batch.set(docRef, userWithId);
            usersAdded = true;
        }
    });

    if (usersAdded) {
        await batch.commit();
        console.log("Seeded missing initial users.");
    }
};

export const getUsers = async (): Promise<User[]> => {
  const snapshot = await getDocs(getUsersCollection());
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as User));
};

export const getUserById = async (userId: string): Promise<User | undefined> => {
    const docRef = doc(db, 'users', userId);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
        return { id: docSnap.id, ...docSnap.data() } as User;
    }
    return undefined;
};

export const addUser = async (user: Omit<User, 'id'>): Promise<User> => {
    const usersCollection = getUsersCollection();
    let userData = { ...user };
    
    if (userData.role === 'labor') {
        userData.laborId = userData.name;
        userData.password = userData.mobile;
    }
    
    const existingUserQuery = query(usersCollection, where("laborId", "==", userData.laborId));
    const snapshot = await getDocs(existingUserQuery);
    if (!snapshot.empty) {
        throw new Error(`User with username '${userData.laborId}' already exists.`);
    }

    const docRef = doc(usersCollection);
    const newUser = { ...userData, id: docRef.id };
    await setDoc(docRef, newUser);
    
    return newUser;
};

export const updateUser = async (userId: string, updates: Partial<Omit<User, 'id'>>): Promise<User | null> => {
    const docRef = doc(db, 'users', userId);
    const usersCollection = getUsersCollection();
    
    const updateData = {...updates};

    // If name or mobile is updated for a labor user, update their credentials
    if (updateData.role === 'labor' || (!updateData.role && (await getDoc(docRef)).data()?.role === 'labor')) {
        if(updates.name) updateData.laborId = updates.name;
        if(updates.mobile) updateData.password = updates.mobile;
    } else if (updates.laborId) {
        const q = query(usersCollection, where("laborId", "==", updates.laborId));
        const snapshot = await getDocs(q);
        const existingUser = snapshot.docs.find(d => d.id !== userId);
        if (existingUser) {
            throw new Error(`User with username '${updates.laborId}' already exists.`);
        }
    }

    await setDoc(docRef, updateData, { merge: true });
    const updatedDoc = await getDoc(docRef);
    
    return updatedDoc.exists() ? { id: updatedDoc.id, ...updatedDoc.data() } as User : null;
}

export const removeUser = async (userId: string): Promise<void> => {
  const docRef = doc(db, 'users', userId);
  await deleteDoc(docRef);
};

export const authenticateUser = async (laborId: string, password: string): Promise<User | null> => {
    // Fetch all users to perform a case-insensitive check
    const snapshot = await getDocs(getUsersCollection());
    const users = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as User));
    
    // Find the user with a case-insensitive match on laborId
    const user = users.find(u => u.laborId.toLowerCase() === laborId.toLowerCase());

    if (!user) {
        return null;
    }
    
    if (user.password === password) {
        if (typeof window !== 'undefined') {
            localStorage.setItem('geoclock_user', JSON.stringify(user));
        }
        return user;
    }
    
    return null;
}

export const getAuthenticatedUser = (): User | null => {
    if (typeof window === 'undefined') {
        return null;
    }
    const userString = localStorage.getItem('geoclock_user');
    try {
        if (userString) {
            return JSON.parse(userString) as User;
        }
        return null;
    } catch(e) {
        console.error("Failed to parse authenticated user", e);
        return null;
    }
}
