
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
// For laborers, user ID is their name and password is their mobile number.
const initialUsers: User[] = [
    { id: '1', laborId: 'admin', mobile: '1234567890', password: 'password', role: 'admin', name: 'Admin User' },
    { id: '2', laborId: 'engineer1', mobile: '1234567891', password: 'password', role: 'site-engineer', name: 'Site Engineer One'},
    { id: '5', laborId: 'Mussed', mobile: '9876543210', name: 'Mussed', role: 'labor', wage: 1050 },
    { id: '6', laborId: 'Sanidul', mobile: '9876543211', name: 'Sanidul', role: 'labor', wage: 700 },
    { id: '7', laborId: 'Rasidul', mobile: '9876543212', name: 'Rasidul', role: 'labor', wage: 700 },
    { id: '8', laborId: 'Mohabul', mobile: '9876543213', name: 'Mohabul', role: 'labor', wage: 700 },
    { id: '9', laborId: 'Riyaz', mobile: '9876543214', name: 'Riyaz', role: 'labor', wage: 700 },
    { id: '10', laborId: 'Firoz', mobile: '9876543215', name: 'Firoz', role: 'labor', wage: 700 },
    { id: '11', laborId: 'Sahidul', mobile: '9876543216', name: 'Sahidul', role: 'labor', wage: 1000 },
    { id: '12', laborId: 'Alom', mobile: '9876543217', name: 'Alom', role: 'labor', wage: 700 },
    { id: '13', laborId: 'Bappi', mobile: '9876543218', name: 'Bappi', role: 'labor', wage: 1200 },
    { id: '14', laborId: 'Rubbel', mobile: '9876543219', name: 'Rubbel', role: 'labor', wage: 700 },
    { id: '15', laborId: 'Muzammil', mobile: '9876543220', name: 'Muzammil', role: 'labor', wage: 700 },
    { id: '16', laborId: 'rajibul', mobile: '9876543221', name: 'rajibul', role: 'labor', wage: 700 },
    { id: '17', laborId: 'New Labor', mobile: '5555555555', name: 'New Labor', role: 'labor', wage: 600 },
    { id: '18', laborId: 'Labor Test', mobile: '55555-55555', name: 'Labor Test', role: 'labor', wage: 650 },
    { id: '19', laborId: 'labor123', mobile: '55555-55555', name: 'labor123', role: 'labor', wage: 500 },
];


const USERS_STORAGE_KEY = 'geoclock_users';

const getStoredUsers = (): User[] => {
  if (typeof window === 'undefined') {
    return initialUsers;
  }
  try {
    const storedUsers = localStorage.getItem(USERS_STORAGE_KEY);
    if (storedUsers) {
      return JSON.parse(storedUsers) as User[];
    } else {
        const usersWithPasswords = initialUsers.map(u => {
             if (u.role === 'labor') {
                return {...u, laborId: u.name, password: u.mobile};
             }
             return u;
        });
        localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(usersWithPasswords));
        return usersWithPasswords;
    }
  } catch (error) {
    console.error("Failed to parse users from localStorage", error);
  }
  
  const defaultUsers = initialUsers.map(u => {
    if (u.role === 'labor') {
        return {...u, laborId: u.name, password: u.mobile};
    }
    return u;
  });
  return defaultUsers;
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
    id: new Date().toISOString() + Math.random(),
  };

  if (newUser.role === 'labor') {
    newUser.laborId = newUser.name;
    newUser.password = newUser.mobile;
  } else {
    if (!newUser.laborId || users.some(u => u.laborId.toLowerCase() === newUser.laborId!.toLowerCase())) {
        throw new Error(`User with ID '${newUser.laborId}' already exists.`);
    }
    if (!newUser.password) {
        throw new Error('Password is required for admins and site engineers.');
    }
  }

  const updatedUsers = [...users, newUser];
  setStoredUsers(updatedUsers);
  return newUser;
};

export const updateUser = (userId: string, updates: Partial<Omit<User, 'id'>>): User | null => {
    let users = getStoredUsers();
    const userIndex = users.findIndex(user => user.id === userId);
    if (userIndex === -1) {
        return null;
    }
    
    const originalUser = users[userIndex];
    const updatedUser = { ...originalUser, ...updates };

    // If role is labor, laborId is name and password is mobile.
    if (updatedUser.role === 'labor') {
        updatedUser.laborId = updatedUser.name;
        updatedUser.password = updatedUser.mobile;
    } else {
        // If not labor, check for duplicate laborId
        if (updates.laborId && users.some(u => u.id !== userId && u.laborId.toLowerCase() === updates.laborId?.toLowerCase())) {
            throw new Error(`User with ID '${updates.laborId}' already exists.`);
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
    
    const isPasswordCorrect = user.password === password;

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
    try {
        if (userString) {
          const user = JSON.parse(userString);
          // Re-fetch from master list to ensure data is up-to-date
          const allUsers = getStoredUsers();
          const freshUser = allUsers.find(u => u.id === user.id);
          return freshUser || null;
        }
        return null;
    } catch(e) {
        return null;
    }
}
