// hooks/useAutomaticTechnicianStatus.ts
import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';

export interface Intervention {
  id: string;
  technician_id: string;
  client_name: string;
  description: string;
  address: string;
  status: 'assigned' | 'in_progress' | 'completed' | 'cancelled';
  assigned_at: string;
  started_at?: string;
  completed_at?: string;
}

export interface TechnicianWithStatus {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  avatar_url: string | null;
  created_at: string;
  address?: string;
  phone?: string;
  status: 'available' | 'busy' | 'offline';
  last_active: string;
  current_interventions?: Intervention[];
}

export const useAutomaticTechnicianStatus = () => {
  const [technicians, setTechnicians] = useState<TechnicianWithStatus[]>([]);
  const [stats, setStats] = useState({
    total_technicians: 0,
    available_count: 0,
    busy_count: 0,
    offline_count: 0,
    active_interventions: 0,
    pending_interventions: 0
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>('');

  // Fonction pour récupérer les techniciens avec leurs interventions
  const fetchTechnicians = async () => {
    try {
      const { data: techniciansData, error: techError } = await supabase
        .from('profiles')
        .select(`
          id,
          first_name,
          last_name,
          email,
          avatar_url,
          created_at,
          address,
          phone,
          status,
          last_active
        `)
        .eq('role', 'technician')
        .order('created_at', { ascending: false });

      if (techError) throw techError;

      // Récupérer les interventions actives pour chaque technicien
      const technicianIds = techniciansData?.map(t => t.id) || [];
      
      let interventionsData: Intervention[] = [];
      if (technicianIds.length > 0) {
        const { data: interventions, error: intError } = await supabase
          .from('interventions')
          .select('*')
          .in('technician_id', technicianIds)
          .in('status', ['assigned', 'in_progress']);

        if (intError) throw intError;
        interventionsData = interventions || [];
      }

      // Combiner les données
      const techniciansWithInterventions = techniciansData?.map(tech => ({
        ...tech,
        current_interventions: interventionsData.filter(int => int.technician_id === tech.id)
      })) || [];

      setTechnicians(techniciansWithInterventions);
    } catch (err) {
      console.error('Error fetching technicians:', err);
      setError('Erreur lors du chargement des techniciens');
    }
  };

  // Fonction pour récupérer les statistiques
  const fetchStats = async () => {
    try {
      const { data, error } = await supabase
        .from('technician_stats_realtime')
        .select('*')
        .single();

      if (error) throw error;
      setStats(data);
    } catch (err) {
      console.error('Error fetching stats:', err);
      // Calculer manuellement si la vue n'existe pas
      calculateStatsManually();
    }
  };

  // Calcul manuel des statistiques
  const calculateStatsManually = async () => {
    try {
      const { data: techData } = await supabase
        .from('profiles')
        .select('status')
        .eq('role', 'technician');

      const { data: interventionData } = await supabase
        .from('interventions')
        .select('status');

      const totalTechnicians = techData?.length || 0;
      const availableCount = techData?.filter(t => t.status === 'available').length || 0;
      const busyCount = techData?.filter(t => t.status === 'busy').length || 0;
      const offlineCount = techData?.filter(t => t.status === 'offline').length || 0;
      const activeInterventions = interventionData?.filter(i => i.status === 'in_progress').length || 0;
      const pendingInterventions = interventionData?.filter(i => i.status === 'assigned').length || 0;

      setStats({
        total_technicians: totalTechnicians,
        available_count: availableCount,
        busy_count: busyCount,
        offline_count: offlineCount,
        active_interventions: activeInterventions,
        pending_interventions: pendingInterventions
      });
    } catch (err) {
      console.error('Error calculating stats manually:', err);
    }
  };

  // Fonction pour marquer un technicien comme actif (heartbeat)
  const updateTechnicianActivity = async (technicianId?: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const targetId = technicianId || user?.id;
      
      if (!targetId) return;

      await supabase
        .from('profiles')
        .update({ last_active: new Date().toISOString() })
        .eq('id', targetId);
        
    } catch (err) {
      console.error('Error updating activity:', err);
    }
  };

  // Démarrer une intervention
  const startIntervention = async (interventionId: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Non authentifié');

      const { data, error } = await supabase.rpc('start_intervention', {
        intervention_id: interventionId,
        tech_id: user.id
      });

      if (error) throw error;

      // Rafraîchir les données
      await Promise.all([fetchTechnicians(), fetchStats()]);
      
      return data;
    } catch (err) {
      console.error('Error starting intervention:', err);
      return { success: false, message: 'Erreur lors du démarrage de l\'intervention' };
    }
  };

  // Terminer une intervention
  const completeIntervention = async (interventionId: string, notes?: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Non authentifié');

      const { data, error } = await supabase.rpc('complete_intervention', {
        intervention_id: interventionId,
        tech_id: user.id,
        completion_notes: notes
      });

      if (error) throw error;

      // Rafraîchir les données
      await Promise.all([fetchTechnicians(), fetchStats()]);
      
      return data;
    } catch (err) {
      console.error('Error completing intervention:', err);
      return { success: false, message: 'Erreur lors de la finalisation de l\'intervention' };
    }
  };

  // Effet pour charger les données initiales
  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      await Promise.all([fetchTechnicians(), fetchStats()]);
      setLoading(false);
    };

    loadData();
  }, []);

  // Effet pour les abonnements temps réel
  useEffect(() => {
    // Abonnement aux changements de profils (statuts)
    const profilesSubscription = supabase
      .channel('profiles-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'profiles',
          filter: 'role=eq.technician'
        },
        () => {
          fetchTechnicians();
          fetchStats();
        }
      )
      .subscribe();

    // Abonnement aux changements d'interventions
    const interventionsSubscription = supabase
      .channel('interventions-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'interventions'
        },
        () => {
          fetchTechnicians();
          fetchStats();
        }
      )
      .subscribe();

    return () => {
      profilesSubscription.unsubscribe();
      interventionsSubscription.unsubscribe();
    };
  }, []);

  // Effet pour le heartbeat automatique (marquer comme actif)
  useEffect(() => {
    // Mettre à jour l'activité immédiatement
    updateTechnicianActivity();

    // Puis toutes les 2 minutes
    const heartbeatInterval = setInterval(() => {
      updateTechnicianActivity();
    }, 2 * 60 * 1000); // 2 minutes

    // Événements qui indiquent une activité
    const handleActivity = () => updateTechnicianActivity();
    const events = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart'];
    
    events.forEach(event => {
      document.addEventListener(event, handleActivity, { passive: true });
    });

    return () => {
      clearInterval(heartbeatInterval);
      events.forEach(event => {
        document.removeEventListener(event, handleActivity);
      });
    };
  }, []);

  return {
    technicians,
    stats,
    loading,
    error,
    startIntervention,
    completeIntervention,
    updateTechnicianActivity,
    refreshData: () => Promise.all([fetchTechnicians(), fetchStats()])
  };
};

// Hook spécialisé pour un technicien connecté
export const useCurrentTechnicianStatus = () => {
  const [currentInterventions, setCurrentInterventions] = useState<Intervention[]>([]);
  const [status, setStatus] = useState<'available' | 'busy' | 'offline'>('offline');

  useEffect(() => {
    const fetchCurrentTechnicianData = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        // Récupérer le statut actuel
        const { data: profile } = await supabase
          .from('profiles')
          .select('status')
          .eq('id', user.id)
          .single();

        if (profile) {
          setStatus(profile.status);
        }

        // Récupérer les interventions actives
        const { data: interventions } = await supabase
          .from('interventions')
          .select('*')
          .eq('technician_id', user.id)
          .in('status', ['assigned', 'in_progress']);

        setCurrentInterventions(interventions || []);
      } catch (err) {
        console.error('Error fetching current technician data:', err);
      }
    };

    fetchCurrentTechnicianData();

    // Abonnement temps réel
    const subscription = supabase
      .channel('current-technician-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'interventions'
        },
        fetchCurrentTechnicianData
      )
      .subscribe();

    return () => subscription.unsubscribe();
  }, []);

  return {
    currentInterventions,
    status
  };
};


