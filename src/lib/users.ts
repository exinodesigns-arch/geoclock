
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
  
  // Set password for labors to be their mobile number on first run
  const usersWithPasswords = initialUsers.map(u => ({...u, password: u.role === 'labor' ? u.mobile : u.password}));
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
  // Check for duplicate laborId
  if (users.some(u => u.laborId.toLowerCase() === user.laborId.toLowerCase())) {
      throw new Error(`User with ID '${user.laborId}' already exists.`);
  }

  const newUser: User = { 
    ...user, 
    id: new Date().toISOString() + Math.random(),
  };

  // If role is labor, set password to mobile number.
  // Otherwise, a password must be provided.
  if (newUser.role === 'labor') {
    newUser.password = newUser.mobile;
  } else if (!newUser.password) {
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
    
    // Check for duplicate laborId if it's being changed
    if (updates.laborId && users.some(u => u.id !== userId && u.laborId.toLowerCase() === updates.laborId?.toLowerCase())) {
        throw new Error(`User with ID '${updates.laborId}' already exists.`);
    }
    
    const originalUser = users[userIndex];
    const updatedUser = { ...originalUser, ...updates };

    // Handle password logic
    if (updates.role && updates.role !== originalUser.role) {
      // Role changed
      if (updates.role === 'labor') {
        updatedUser.password = updatedUser.mobile;
      } else {
        // If changing to admin/engineer, password might need to be explicitly set.
        // If `updates.password` is not provided, we keep the old one for now,
        // but the form should ideally handle this.
        updatedUser.password = updates.password || originalUser.password;
      }
    } else {
      // Role did not change
      if (updatedUser.role === 'labor' && updates.mobile) {
        updatedUser.password = updates.mobile; // Update password if mobile changes for labor
      } else if (updatedUser.role !== 'labor' && updates.password) {
        updatedUser.password = updates.password; // Update password if explicitly provided for non-labor
      } else {
        updatedUser.password = originalUser.password; // Keep old password
      }
    }
    
    users[userIndex] = updatedUser;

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
    const user = users.find(u => u.laborId.toLowerCase() === laborId.toLowerCase());

    if (!user) {
        return null;
    }
    
    // For labor roles, password is the mobile number.
    // For other roles, it's the specific password.
    const isPasswordCorrect = user.role === 'labor' 
        ? user.mobile === password 
        : user.password === password;

    if(isPasswordCorrect) {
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
