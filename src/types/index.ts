export enum UserRole {
  TECHNICIAN = 'technician',
  MANAGER = 'manager',
  ADMIN = 'admin'
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar?: string;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  status: 'pending' | 'in-progress' | 'completed' | 'cancelled';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  assignedTo: string;
  createdBy: string;
  createdAt: Date;
  dueDate: Date;
  location?: string;
  documents: Document[];
}

export interface Document {
  id: string;
  taskId: string;
  name: string;
  type: 'photo' | 'report' | 'invoice' | 'other';
  url: string;
  uploadedBy: string;
  uploadedAt: Date;
  description?: string;
}

export interface Notification {
  id: string;
  userId: string;
  message: string;
  read: boolean;
  createdAt: Date;
  type: 'task' | 'document' | 'system';
  relatedId?: string;
}

export interface Intervention {
  id: string;
  title: string;
  description: string;
  status: 'pending' | 'in-progress' | 'completed' | 'cancelled';
  clientName: string;
  location: string;
  technicianId: string;
  managerId: string;
  createdAt: Date;
  updatedAt: Date;
  completedAt?: Date;
  photos: Photo[];
}

export interface Photo {
  id: string;
  interventionId: string;
  url: string;
  caption: string;
  technicianId: string;
  createdAt: Date;
  stage: 'before' | 'during' | 'after';
}