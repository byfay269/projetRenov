export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          created_at: string
          updated_at: string
          first_name: string
          last_name: string
          role: 'admin' | 'manager' | 'technician'
          avatar_url: string | null
          phone: string | null
          address: string | null
        }
        Insert: {
          id: string
          created_at?: string
          updated_at?: string
          first_name: string
          last_name: string
          role: 'admin' | 'manager' | 'technician'
          avatar_url?: string | null
          phone?: string | null
          address?: string | null
        }
        Update: {
          id?: string
          created_at?: string
          updated_at?: string
          first_name?: string
          last_name?: string
          role?: 'admin' | 'manager' | 'technician'
          avatar_url?: string | null
          phone?: string | null
          address?: string | null
        }
      }
      interventions: {
        Row: {
          id: string
          created_at: string
          updated_at: string
          title: string
          description: string
          status: 'pending' | 'in_progress' | 'completed' | 'cancelled'
          client_name: string
          client_phone: string | null
          location: string
          technician_id: string | null
          manager_id: string
          started_at: string | null
          completed_at: string | null
          signature_url: string | null
          notes: string | null
        }
        Insert: {
          id?: string
          created_at?: string
          updated_at?: string
          title: string
          description: string
          status: 'pending' | 'in_progress' | 'completed' | 'cancelled'
          client_name: string
          client_phone?: string | null
          location: string
          technician_id?: string | null
          manager_id: string
          started_at?: string | null
          completed_at?: string | null
          signature_url?: string | null
          notes?: string | null
        }
        Update: {
          id?: string
          created_at?: string
          updated_at?: string
          title?: string
          description?: string
          status?: 'pending' | 'in_progress' | 'completed' | 'cancelled'
          client_name?: string
          client_phone?: string | null
          location?: string
          technician_id?: string | null
          manager_id?: string
          started_at?: string | null
          completed_at?: string | null
          signature_url?: string | null
          notes?: string | null
        }
      }
      photos: {
        Row: {
          id: string
          created_at: string
          updated_at: string
          intervention_id: string
          technician_id: string
          storage_path: string
          caption: string | null
          stage: 'before' | 'during' | 'after' | null
        }
        Insert: {
          id?: string
          created_at?: string
          updated_at?: string
          intervention_id: string
          technician_id: string
          storage_path: string
          caption?: string | null
          stage?: 'before' | 'during' | 'after' | null
        }
        Update: {
          id?: string
          created_at?: string
          updated_at?: string
          intervention_id?: string
          technician_id?: string
          storage_path?: string
          caption?: string | null
          stage?: 'before' | 'during' | 'after' | null
        }
      }
      tasks: {
        Row: {
          id: string
          created_at: string
          updated_at: string
          title: string
          description: string
          status: 'todo' | 'in_progress' | 'review' | 'done'
          priority: 'low' | 'medium' | 'high'
          due_date: string | null
          intervention_id: string
          assigned_to: string | null
          created_by: string
        }
        Insert: {
          id?: string
          created_at?: string
          updated_at?: string
          title: string
          description: string
          status: 'todo' | 'in_progress' | 'review' | 'done'
          priority: 'low' | 'medium' | 'high'
          due_date?: string | null
          intervention_id: string
          assigned_to?: string | null
          created_by: string
        }
        Update: {
          id?: string
          created_at?: string
          updated_at?: string
          title?: string
          description?: string
          status?: 'todo' | 'in_progress' | 'review' | 'done'
          priority?: 'low' | 'medium' | 'high'
          due_date?: string | null
          intervention_id?: string
          assigned_to?: string | null
          created_by?: string
        }
      }
      documents: {
        Row: {
          id: string
          created_at: string
          updated_at: string
          name: string
          storage_path: string
          file_type: string
          file_size: number
          intervention_id: string
          uploaded_by: string
        }
        Insert: {
          id?: string
          created_at?: string
          updated_at?: string
          name: string
          storage_path: string
          file_type: string
          file_size: number
          intervention_id: string
          uploaded_by: string
        }
        Update: {
          id?: string
          created_at?: string
          updated_at?: string
          name?: string
          storage_path?: string
          file_type?: string
          file_size?: number
          intervention_id?: string
          uploaded_by?: string
        }
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
  }
}