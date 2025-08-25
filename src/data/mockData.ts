import { User, Task, Document, Notification, UserRole } from '../types';

// Mock users
export const users: User[] = [
  {
    id: '1',
    name: 'Tech Smith',
    email: 'tech@example.com',
    role: UserRole.TECHNICIAN,
    avatar: 'https://images.pexels.com/photos/1222271/pexels-photo-1222271.jpeg?auto=compress&cs=tinysrgb&w=150'
  },
  {
    id: '2',
    name: 'Manager Johnson',
    email: 'manager@example.com',
    role: UserRole.MANAGER,
    avatar: 'https://images.pexels.com/photos/2379004/pexels-photo-2379004.jpeg?auto=compress&cs=tinysrgb&w=150'
  },
  {
    id: '3',
    name: 'Admin Davis',
    email: 'admin@example.com',
    role: UserRole.ADMIN,
    avatar: 'https://images.pexels.com/photos/220453/pexels-photo-220453.jpeg?auto=compress&cs=tinysrgb&w=150'
  },
  {
    id: '4',
    name: 'Tech Wilson',
    email: 'wilson@example.com',
    role: UserRole.TECHNICIAN,
    avatar: 'https://images.pexels.com/photos/2379005/pexels-photo-2379005.jpeg?auto=compress&cs=tinysrgb&w=150'
  }
];

// Mock tasks
export const tasks: Task[] = [
  {
    id: '101',
    title: 'Fiber Installation',
    description: 'Install fiber connection at 123 Main St',
    status: 'in-progress',
    priority: 'high',
    assignedTo: '1',
    createdBy: '2',
    createdAt: new Date('2024-05-15'),
    dueDate: new Date('2024-05-20'),
    location: '123 Main St, Boston MA',
    documents: []
  },
  {
    id: '102',
    title: 'Network Troubleshooting',
    description: 'Diagnose network issues at Acme Corp office',
    status: 'pending',
    priority: 'urgent',
    assignedTo: '4',
    createdBy: '2',
    createdAt: new Date('2024-05-16'),
    dueDate: new Date('2024-05-17'),
    location: '456 Business Ave, Boston MA',
    documents: []
  },
  {
    id: '103',
    title: 'Router Maintenance',
    description: 'Quarterly router maintenance for XYZ Company',
    status: 'completed',
    priority: 'medium',
    assignedTo: '1',
    createdBy: '2',
    createdAt: new Date('2024-05-10'),
    dueDate: new Date('2024-05-12'),
    location: '789 Tech Blvd, Boston MA',
    documents: []
  },
  {
    id: '104',
    title: 'Cable Inspection',
    description: 'Inspect damaged cables reported at 567 Oak St',
    status: 'pending',
    priority: 'low',
    assignedTo: '1',
    createdBy: '2',
    createdAt: new Date('2024-05-17'),
    dueDate: new Date('2024-05-25'),
    location: '567 Oak St, Boston MA',
    documents: []
  }
];

// Mock documents
export const documents: Document[] = [
  {
    id: 'd1',
    taskId: '101',
    name: 'Pre-installation site photo',
    type: 'photo',
    url: 'https://images.pexels.com/photos/1643383/pexels-photo-1643383.jpeg?auto=compress&cs=tinysrgb&w=650',
    uploadedBy: '1',
    uploadedAt: new Date('2024-05-15T10:30:00'),
    description: 'Site before installation began'
  },
  {
    id: 'd2',
    taskId: '101',
    name: 'Equipment setup',
    type: 'photo',
    url: 'https://images.pexels.com/photos/2881229/pexels-photo-2881229.jpeg?auto=compress&cs=tinysrgb&w=650',
    uploadedBy: '1',
    uploadedAt: new Date('2024-05-15T14:45:00'),
    description: 'Equipment setup in progress'
  },
  {
    id: 'd3',
    taskId: '103',
    name: 'Maintenance report',
    type: 'report',
    url: '#',
    uploadedBy: '1',
    uploadedAt: new Date('2024-05-12T16:20:00'),
    description: 'Completed maintenance report'
  }
];

// Add documents to tasks
tasks.forEach(task => {
  task.documents = documents.filter(doc => doc.taskId === task.id);
});

// Mock notifications
export const notifications: Notification[] = [
  {
    id: 'n1',
    userId: '1',
    message: 'You have been assigned a new task: Fiber Installation',
    read: false,
    createdAt: new Date('2024-05-15T09:00:00'),
    type: 'task',
    relatedId: '101'
  },
  {
    id: 'n2',
    userId: '2',
    message: 'Tech Smith uploaded a new document for Fiber Installation',
    read: true,
    createdAt: new Date('2024-05-15T10:35:00'),
    type: 'document',
    relatedId: 'd1'
  },
  {
    id: 'n3',
    userId: '1',
    message: 'The due date for Network Troubleshooting has been updated',
    read: false,
    createdAt: new Date('2024-05-16T11:20:00'),
    type: 'task',
    relatedId: '102'
  },
  {
    id: 'n4',
    userId: '3',
    message: 'System maintenance scheduled for tonight at 22:00',
    read: false,
    createdAt: new Date('2024-05-17T15:00:00'),
    type: 'system'
  }
];

// Function to get user-specific data
export const getUserTasks = (userId: string): Task[] => {
  return tasks.filter(task => task.assignedTo === userId);
};

export const getUserNotifications = (userId: string): Notification[] => {
  return notifications.filter(notification => notification.userId === userId);
};

export const getUser = (userId: string): User | undefined => {
  return users.find(user => user.id === userId);
};

export const getUserByEmail = (email: string): User | undefined => {
  return users.find(user => user.email === email);
};