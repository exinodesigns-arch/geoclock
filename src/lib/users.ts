
export type UserRole = "admin" | "site-engineer" | "labor";

export type User = {
  id: string;
  laborId: string;
  password: string; 
  role: UserRole;
  name: string;
};

// NOTE: In a real application, passwords should be securely hashed and not stored in plain text.
// This is for demonstration purposes only.
export const users: User[] = [
  { id: '1', laborId: 'admin', password: 'password', role: 'admin', name: 'Admin User' },
  { id: '2', laborId: 'engineer1', password: 'password', role: 'site-engineer', name: 'Site Engineer One'},
  { id: '3', laborId: 'labor1', password: 'password', role: 'labor', name: 'Labor One'},
  { id: '4', laborId: 'L12345', password: 'password', role: 'labor', name: 'Labor Two'},
];

export const authenticateUser = (laborId: string, password: string): User | null => {
    const user = users.find(u => u.laborId === laborId && u.password === password);
    return user || null;
}
