import React, { createContext, useState, useContext, useEffect, ReactNode } from 'react';
import { User, UserRole } from '../types';
import { supabase } from '../lib/supabase';
import { Session } from '@supabase/supabase-js';

// Types
interface AuthContextType {
  user: User | null;
  loading: boolean;
  isAuthenticated: boolean;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

// Créer le contexte
const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Provider component
export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);

  // Fonction pour rafraîchir la session
  const refreshSession = async () => {
    try {
      const { data: { session }, error } = await supabase.auth.getSession();
      if (error) throw error;
      if (session) {
        setSession(session);
        if (session.user) {
          await fetchUserProfile(session.user.id);
        }
      }
    } catch (error) {
      console.error('Error refreshing session:', error);
      await logout();
    }
  };

  const fetchUserProfile = async (userId: string) => {
    try {
      const { data: profile, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();

      if (error) throw error;

      if (profile) {
        setUser({
          id: profile.id,
          email: profile.email,
          name: `${profile.first_name} ${profile.last_name}`,
          role: profile.role as UserRole,
          avatar: profile.avatar_url
        });
      }
    } catch (error) {
      console.error('Error fetching user profile:', error);
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    try {
      await supabase.auth.signOut();
      setUser(null);
      setSession(null);
    } catch (error) {
      console.error('Error logging out:', error);
    }
  };

  // Gestion des écouteurs d'authentification
  useEffect(() => {
    const setupSupabaseListeners = async () => {
      // Vérifier la session initiale
      const { data: { session }, error } = await supabase.auth.getSession();
      if (error) {
        console.error('Initial session check failed:', error);
        setLoading(false);
        return;
      }

      if (session) {
        setSession(session);
        if (session.user) {
          await fetchUserProfile(session.user.id);
        }
      } else {
        setLoading(false);
      }

      // Écouter les changements d'état d'authentification
      const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
        console.log('Auth state change event:', event);
        setSession(session);

        if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
          if (session?.user) {
            await fetchUserProfile(session.user.id);
          }
        } else if (event === 'SIGNED_OUT') {
          setUser(null);
        } else if (event === 'USER_DELETED') {
          setUser(null);
        }

        setLoading(false);
      });

      return () => {
        subscription.unsubscribe();
      };
    };

    setupSupabaseListeners();
  }, []);

  // Vérification périodique de la session
  useEffect(() => {
    if (!session) return;

    const interval = setInterval(async () => {
      try {
        const { data: { user: currentUser } } = await supabase.auth.getUser();
        if (!currentUser) {
          console.log('User session expired');
          await logout();
        }
      } catch (error) {
        console.error('Session check failed:', error);
        await logout();
      }
    }, 300000); // 5 minutes

    return () => clearInterval(interval);
  }, [session]);

  // Valeurs fournies par le contexte
  const contextValue = {
    user,
    loading,
    isAuthenticated: !!user,
    logout,
    refreshSession
  };

  // Afficher un indicateur de chargement pendant que l'auth est vérifiée
  if (loading) {
    return <div>Chargement...</div>;
  }

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
};

// Hook personnalisé pour utiliser le contexte
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
