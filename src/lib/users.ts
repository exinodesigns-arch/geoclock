
'use client';

export type UserRole = "admin" | "site-engineer" | "labor";

export type User = {
  id: string;
  laborId: string;
  password?: string;
  mobile: string;
  role: UserRole;
  name: string;
  wage?: number; // Daily wage
};

// NOTE: In a real application, passwords should be securely hashed and not stored in plain text.
// This is for demonstration purposes only.
const initialUsers: User[] = [
    { id: '1', laborId: 'admin', mobile: '1234567890', password: 'password', role: 'admin', name: 'Admin User' },
    { id: '2', laborId: 'engineer1', mobile: '1234567891', password: 'password', role: 'site-engineer', name: 'Site Engineer One'},
    { id: '5', laborId: 'mussed', mobile: '9876543210', name: 'Mussed (Mason)', role: 'labor', wage: 1050 },
    { id: '6', laborId: 'sanidul', mobile: '9876543211', name: 'Sanidul (Helper)', role: 'labor', wage: 700 },
    { id: '7', laborId: 'rasidul', mobile: '9876543212', name: 'Rasidul (Helper)', role: 'labor', wage: 700 },
    { id: '8', laborId: 'mohabul', mobile: '9876543213', name: 'Mohabul (Helper)', role: 'labor', wage: 700 },
    { id: '9', laborId: 'riyaz', mobile: '9876543214', name: 'Riyaz (Helper)', role: 'labor', wage: 700 },
    { id: '10', laborId: 'firoz', mobile: '9876543215', name: 'Firoz (Helper)', role: 'labor', wage: 700 },
    { id: '11', laborId: 'sahidul', mobile: '9876543216', name: 'Sahidul (Mason)', role: 'labor', wage: 1000 },
    { id: '12', laborId: 'alom', mobile: '9876543217', name: 'Alom (Helper)', role: 'labor', wage: 700 },
    { id: '13', laborId: 'bappi', mobile: '9876543218', name: 'Bappi (HMason)', role: 'labor', wage: 1200 },
    { id: '14', laborId: 'rubbel', mobile: '9876543219', name: 'Rubbel (Helper)', role: 'labor', wage: 700 },
    { id: '15', laborId: 'muzammil', mobile: '9876543220', name: 'Muzammil (Helper)', role: 'labor', wage: 700 },
    { id: '16', laborId: 'rajibul', mobile: '9876543221', name: 'rajibul (Mason)', role: 'labor', wage: 700 },
];


const USERS_STORAGE_KEY = 'geoclock_users';

const getStoredUsers = (): User[] => {
  if (typeof window === 'undefined') {
    return initialUsers;
  }
  try {
    const storedUsers = localStorage.getItem(USERS_STORAGE_KEY);
    if (storedUsers) {
      return JSON.parse(storedUsers);
    }
  } catch (error) {
    console.error("Failed to parse users from localStorage", error);
  }
  
  const usersWithPasswords = initialUsers.map(u => ({...u, password: u.password || u.mobile}));
  localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(usersWithPasswords));
  return usersWithPasswords;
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
  const newUser: User = { 
    ...user, 
    id: new Date().toISOString(),
    password: user.role === 'labor' ? user.mobile : user.password
  };
  if (!newUser.password && user.role !== 'labor') {
      throw new Error('Password is required for admins and site engineers.');
  }
  const updatedUsers = [...users, newUser];
  setStoredUsers(updatedUsers);
  return newUser;
};

export const updateUser = (userId: string, updates: Partial<Omit<User, 'id'>>): User | null => {
    const users = getStoredUsers();
    const userIndex = users.findIndex(user => user.id === userId);
    if (userIndex === -1) {
        return null;
    }
    
    // Create a copy of the user to update
    const updatedUser = { ...users[userIndex], ...updates };

    // If role is labor, ensure password is the mobile number
    if (updatedUser.role === 'labor') {
        updatedUser.password = updatedUser.mobile;
    } else if (!updates.password) {
        // For admin/engineer, if password is not being updated, keep the old one.
        delete updatedUser.password; // removes password from updates if it was empty string
        updatedUser.password = users[userIndex].password;
    }

    // Now merge the updates back into the original user object in the array
    users[userIndex] = { ...users[userIndex], ...updatedUser };

    setStoredUsers(users);
    return users[userIndex];
}

export const removeUser = (userId: string): void => {
  const users = getStoredUsers();
  const updatedUsers = users.filter(user => user.id !== userId);
  setStoredUsers(updatedUsers);
};

export const authenticateUser = (laborId: string, password: string): User | null => {
    const users = getStoredUsers();
    const user = users.find(u => {
        if (u.laborId.toLowerCase() !== laborId.toLowerCase()) return false;
        
        // Admins/Engineers use their main password, labors use their mobile number.
        if (u.role === 'admin' || u.role === 'site-engineer') {
            return u.password === password;
        }
        return u.mobile === password;
    });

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
