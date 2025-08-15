
'use client';

export type UserRole = "admin" | "site-engineer" | "labor";

export type User = {
  id: string;
  laborId: string;
  password: string; 
  role: UserRole;
  name: string;
  wage?: number; // Daily wage
};

// NOTE: In a real application, passwords should be securely hashed and not stored in plain text.
// This is for demonstration purposes only.
const initialUsers: User[] = [
    { id: '1', laborId: 'admin', password: 'password', role: 'admin', name: 'Admin User' },
    { id: '2', laborId: 'engineer1', password: 'password', role: 'site-engineer', name: 'Site Engineer One'},
    { id: '5', laborId: 'mussed', password: 'password', role: 'labor', name: 'Mussed (Mason)', wage: 1050 },
    { id: '6', laborId: 'sanidul', password: 'password', role: 'labor', name: 'Sanidul (Helper)', wage: 700 },
    { id: '7', laborId: 'rasidul', password: 'password', role: 'labor', name: 'Rasidul (Helper)', wage: 700 },
    { id: '8', laborId: 'mohabul', password: 'password', role: 'labor', name: 'Mohabul (Helper)', wage: 700 },
    { id: '9', laborId: 'riyaz', password: 'password', role: 'labor', name: 'Riyaz (Helper)', wage: 700 },
    { id: '10', laborId: 'firoz', password: 'password', role: 'labor', name: 'Firoz (Helper)', wage: 700 },
    { id: '11', laborId: 'sahidul', password: 'password', role: 'labor', name: 'Sahidul (Mason)', wage: 1000 },
    { id: '12', laborId: 'alom', password: 'password', role: 'labor', name: 'Alom (Helper)', wage: 700 },
    { id: '13', laborId: 'bappi', password: 'password', role: 'labor', name: 'Bappi (HMason)', wage: 1200 },
    { id: '14', laborId: 'rubbel', password: 'password', role: 'labor', name: 'Rubbel (Helper)', wage: 700 },
    { id: '15', laborId: 'muzammil', password: 'password', role: 'labor', name: 'Muzammil (Helper)', wage: 700 },
    { id: '16', laborId: 'rajibul', password: 'password', role: 'labor', name: 'rajibul (Mason)', wage: 700 },
];

const USERS_STORAGE_KEY = 'geoclock_users';

const getStoredUsers = (): User[] => {
  if (typeof window === 'undefined') {
    return initialUsers;
  }
  const storedUsers = localStorage.getItem(USERS_STORAGE_KEY);
  if (storedUsers) {
    return JSON.parse(storedUsers);
  }
  localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(initialUsers));
  return initialUsers;
};

const setStoredUsers = (users: User[]) => {
    if (typeof window !== 'undefined') {
        localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
    }
};

export const getUsers = (): User[] => {
  return getStoredUsers();
};

export const getUserById = (userId: string): User | undefined => {
    const users = getStoredUsers();
    return users.find(user => user.id === userId);
};

export const addUser = (user: Omit<User, 'id'>): User => {
  const users = getStoredUsers();
  const newUser: User = { ...user, id: new Date().toISOString() };
  const updatedUsers = [...users, newUser];
  setStoredUsers(updatedUsers);
  return newUser;
};

export const updateUser = (userId: string, updates: Partial<User>): User | null => {
    const users = getStoredUsers();
    const userIndex = users.findIndex(user => user.id === userId);
    if (userIndex === -1) {
        return null;
    }
    const updatedUser = { ...users[userIndex], ...updates };
    users[userIndex] = updatedUser;
    setStoredUsers(users);
    return updatedUser;
}

export const removeUser = (userId: string): void => {
  const users = getStoredUsers();
  const updatedUsers = users.filter(user => user.id !== userId);
  setStoredUsers(updatedUsers);
};

export const authenticateUser = (laborId: string, password: string): User | null => {
    const users = getStoredUsers();
    const user = users.find(u => u.laborId === laborId && u.password === password);
    if(user) {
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
    return userString ? JSON.parse(userString) : null;
}
