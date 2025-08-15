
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
  { id: '3', laborId: 'labor1', password: 'password', role: 'labor', name: 'Labor One', wage: 150 },
  { id: '4', laborId: 'L12345', password: 'password', role: 'labor', name: 'Labor Two', wage: 180 },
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
