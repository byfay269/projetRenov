import React, { useState, useEffect } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import Button from '../components/ui/Button';
import Avatar from '../components/ui/Avatar';
import {
  Plus,
  Search,
  Filter,
  MapPin,
  Calendar,
  Users,
  Mail,
  Phone,
  MoreVertical,
  Eye,
  Edit,
  Trash2,
  X,
  SortAsc,
  SortDesc,
  Grid,
  List,
  CheckCircle2,
  Clock,
  AlertCircle,
  RefreshCw,
  Activity,
  Briefcase,
  Wrench
} from 'lucide-react';
import { UserRole } from '../types';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useSpecialties } from '../hooks/useSpecialties'; // Import du hook

interface Intervention {
  id: string;
  client_name: string;
  description: string;
  address: string;
  status: 'assigned' | 'in_progress' | 'completed' | 'cancelled';
  assigned_at: string;
  started_at?: string;
}

interface Technician {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  avatar_url: string | null;
  created_at: string;
  address?: string;
  phone?: string;
  status?: 'available' | 'busy' | 'offline';
  last_active?: string;
  current_interventions?: Intervention[];
  specialty?: string;
}

interface TechnicianStats {
  total_technicians: number;
  available_count: number;
  busy_count: number;
  offline_count: number;
  active_interventions: number;
  pending_interventions: number;
}

const Technicians: React.FC = () => {
  const navigate = useNavigate();
  const { specialties, loading: specialtiesLoading, getSpecialty } = useSpecialties(); // Utilisation du hook

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [specialtyFilter, setSpecialtyFilter] = useState('all'); // Nouveau filtre par spécialité
  const [sortBy, setSortBy] = useState<'name' | 'date' | 'status' | 'specialty'>('name'); // Ajout du tri par spécialité
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [technicians, setTechnicians] = useState<Technician[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedTechnician, setSelectedTechnician] = useState<string | null>(null);
  const [stats, setStats] = useState<TechnicianStats>({
    total_technicians: 0,
    available_count: 0,
    busy_count: 0,
    offline_count: 0,
    active_interventions: 0,
    pending_interventions: 0
  });

  useEffect(() => {
    fetchTechnicians();
  }, []);

  const fetchTechnicians = async () => {
    try {
      setLoading(true);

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
          last_active,
          specialty
        `)
        .eq('role', 'technician')
        .order('created_at', { ascending: false });

      if (techError) throw techError;

      let interventionsData: Intervention[] = [];
      if (techniciansData && techniciansData.length > 0) {
        const technicianIds = techniciansData.map(t => t.id);

        const { data: interventions, error: intError } = await supabase
          .from('interventions')
          .select(`
            id,
            technician_id,
            client_name,
            description,
            address,
            status,
            assigned_at,
            started_at
          `)
          .in('technician_id', technicianIds)
          .in('status', ['assigned', 'in_progress']);

        if (!intError) {
          interventionsData = interventions || [];
        }
      }

      const techniciansWithInterventions = techniciansData?.map(tech => ({
        ...tech,
        status: tech.status || 'available',
        current_interventions: interventionsData.filter(int => int.technician_id === tech.id)
      })) as Technician[];

      setTechnicians(techniciansWithInterventions);

      await calculateStats(techniciansWithInterventions, interventionsData);

    } catch (err) {
      console.error('Error fetching technicians:', err);
      setError('Erreur lors du chargement des techniciens');
    } finally {
      setLoading(false);
    }
  };

  const calculateStats = async (techs: Technician[], interventions: Intervention[]) => {
    const totalTechnicians = techs.length;
    const availableCount = techs.filter(t => t.status === 'available').length;
    const busyCount = techs.filter(t => t.status === 'busy').length;
    const offlineCount = techs.filter(t => t.status === 'offline').length;
    const activeInterventions = interventions.filter(i => i.status === 'in_progress').length;
    const pendingInterventions = interventions.filter(i => i.status === 'assigned').length;

    setStats({
      total_technicians: totalTechnicians,
      available_count: availableCount,
      busy_count: busyCount,
      offline_count: offlineCount,
      active_interventions: activeInterventions,
      pending_interventions: pendingInterventions
    });
  };

  const getStatusInfo = (status?: string) => {
    switch (status) {
      case 'available':
        return {
          label: 'Disponible',
          color: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
          icon: CheckCircle2,
          dot: 'bg-green-500'
        };
      case 'busy':
        return {
          label: 'En intervention',
          color: 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300',
          icon: Clock,
          dot: 'bg-orange-500'
        };
      case 'offline':
        return {
          label: 'Hors ligne',
          color: 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300',
          icon: AlertCircle,
          dot: 'bg-gray-500'
        };
      default:
        return {
          label: 'Inconnu',
          color: 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300',
          icon: AlertCircle,
          dot: 'bg-gray-500'
        };
    }
  };

  // Fonction pour obtenir les informations de spécialité avec fallback
  const getSpecialtyInfo = (specialtyKey?: string) => {
    if (!specialtyKey || specialtiesLoading) {
      return null;
    }
    return getSpecialty(specialtyKey);
  };

  // Obtenir les spécialisations uniques des techniciens pour le filtre
  const getUniqueSpecialties = () => {
    const uniqueSpecialties = new Set(
      technicians
        .map(tech => tech.specialty)
        .filter(specialty => specialty && specialty.trim() !== '')
    );
    return Array.from(uniqueSpecialties);
  };

  const filteredAndSortedTechnicians = technicians
    .filter(tech => {
      // Filtre par recherche
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        const specialtyInfo = getSpecialtyInfo(tech.specialty);
        return `${tech.first_name} ${tech.last_name}`.toLowerCase().includes(query) ||
               tech.email.toLowerCase().includes(query) ||
               (specialtyInfo && specialtyInfo.name.toLowerCase().includes(query));
      }
      return true;
    })
    .filter(tech => {
      // Filtre par statut
      if (statusFilter === 'all') return true;
      return tech.status === statusFilter;
    })
    .filter(tech => {
      // Filtre par spécialité
      if (specialtyFilter === 'all') return true;
      if (specialtyFilter === 'none') return !tech.specialty || tech.specialty.trim() === '';
      return tech.specialty === specialtyFilter;
    })
    .sort((a, b) => {
      let comparison = 0;

      switch (sortBy) {
        case 'name':
          comparison = `${a.first_name} ${a.last_name}`.localeCompare(`${b.first_name} ${b.last_name}`);
          break;
        case 'date':
          comparison = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
          break;
        case 'status':
          comparison = (a.status || '').localeCompare(b.status || '');
          break;
        case 'specialty':
          const aSpecialty = getSpecialtyInfo(a.specialty)?.name || 'Aucune spécialité';
          const bSpecialty = getSpecialtyInfo(b.specialty)?.name || 'Aucune spécialité';
          comparison = aSpecialty.localeCompare(bSpecialty);
          break;
      }

      return sortOrder === 'asc' ? comparison : -comparison;
    });

  const handleSort = (field: 'name' | 'date' | 'status' | 'specialty') => {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortOrder('asc');
    }
  };

  const clearFilters = () => {
    setStatusFilter('all');
    setSpecialtyFilter('all');
    setSearchQuery('');
    setSortBy('name');
    setSortOrder('asc');
  };

  const handleStatusUpdate = async (technician: Technician) => {
    alert(
      `❌ Action non autorisée\n\n` +
      `Les statuts des techniciens sont automatiques :\n\n` +
      `🟢 Disponible : Pas d'intervention active\n` +
      `🟠 En intervention : Intervention en cours\n` +
      `⚫ Hors ligne : Pas connecté depuis 15min\n\n` +
      `Pour changer le statut, le technicien doit démarrer/terminer une intervention.`
    );
  };

  const handleStartIntervention = async (intervention: Intervention) => {
    try {
      const { data, error } = await supabase.rpc('start_intervention', {
        intervention_id: intervention.id,
        tech_id: intervention.technician_id
      });

      if (error) throw error;

      if (data.success) {
        fetchTechnicians();
      }
    } catch (err) {
      console.error('Error starting intervention:', err);
    }
  };

  const handleCompleteIntervention = async (intervention: Intervention) => {
    const notes = prompt('Notes de fin d\'intervention (optionnel):');

    try {
      const { data, error } = await supabase.rpc('complete_intervention', {
        intervention_id: intervention.id,
        tech_id: intervention.technician_id,
        completion_notes: notes
      });

      if (error) throw error;

      if (data.success) {
        fetchTechnicians();
      }
    } catch (err) {
      console.error('Error completing intervention:', err);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500 mx-auto mb-4"></div>
            <p className="text-gray-600 dark:text-gray-400">Chargement des techniciens...</p>
          </div>
        </div>
      </div>
    );
  }

  const uniqueSpecialties = getUniqueSpecialties();

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 dark:text-white flex items-center">
                <Users className="mr-3 text-blue-600 dark:text-blue-400" size={32} />
                Techniciens
              </h1>
              <p className="text-gray-600 dark:text-gray-400 mt-2">
                Gérez votre équipe de techniciens
              </p>
            </div>
            <Button
              variant="primary"
              className="bg-blue-600 hover:bg-blue-700 shadow-lg"
              onClick={() => navigate('/technicians/create')}
            >
              <Plus size={18} className="mr-2" />
              Ajouter un technicien
            </Button>
          </div>

          {/* Statistiques */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mt-6">
            <div className="bg-white dark:bg-gray-800 rounded-xl p-4 shadow-sm border border-gray-200 dark:border-gray-700">
              <div className="flex items-center">
                <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-lg">
                  <Users className="text-blue-600 dark:text-blue-400" size={20} />
                </div>
                <div className="ml-3">
                  <p className="text-sm text-gray-600 dark:text-gray-400">Total</p>
                  <p className="text-xl font-bold text-gray-900 dark:text-white">{stats.total_technicians}</p>
                </div>
              </div>
            </div>
            <div className="bg-white dark:bg-gray-800 rounded-xl p-4 shadow-sm border border-gray-200 dark:border-gray-700">
              <div className="flex items-center">
                <div className="p-2 bg-green-100 dark:bg-green-900/30 rounded-lg">
                  <CheckCircle2 className="text-green-600 dark:text-green-400" size={20} />
                </div>
                <div className="ml-3">
                  <p className="text-sm text-gray-600 dark:text-gray-400">Disponibles</p>
                  <p className="text-xl font-bold text-gray-900 dark:text-white">{stats.available_count}</p>
                </div>
              </div>
            </div>
            <div className="bg-white dark:bg-gray-800 rounded-xl p-4 shadow-sm border border-gray-200 dark:border-gray-700">
              <div className="flex items-center">
                <div className="p-2 bg-orange-100 dark:bg-orange-900/30 rounded-lg">
                  <Clock className="text-orange-600 dark:text-orange-400" size={20} />
                </div>
                <div className="ml-3">
                  <p className="text-sm text-gray-600 dark:text-gray-400">En mission</p>
                  <p className="text-xl font-bold text-gray-900 dark:text-white">{stats.busy_count}</p>
                </div>
              </div>
            </div>
            <div className="bg-white dark:bg-gray-800 rounded-xl p-4 shadow-sm border border-gray-200 dark:border-gray-700">
              <div className="flex items-center">
                <div className="p-2 bg-gray-100 dark:bg-gray-700 rounded-lg">
                  <AlertCircle className="text-gray-600 dark:text-gray-400" size={20} />
                </div>
                <div className="ml-3">
                  <p className="text-sm text-gray-600 dark:text-gray-400">Hors ligne</p>
                  <p className="text-xl font-bold text-gray-900 dark:text-white">{stats.offline_count}</p>
                </div>
              </div>
            </div>
            <div className="bg-white dark:bg-gray-800 rounded-xl p-4 shadow-sm border border-gray-200 dark:border-gray-700">
              <div className="flex items-center">
                <div className="p-2 bg-purple-100 dark:bg-purple-900/30 rounded-lg">
                  <Briefcase className="text-purple-600 dark:text-purple-400" size={20} />
                </div>
                <div className="ml-3">
                  <p className="text-sm text-gray-600 dark:text-gray-400">Interventions actives</p>
                  <p className="text-xl font-bold text-gray-900 dark:text-white">{stats.active_interventions}</p>
                </div>
              </div>
            </div>
            <div className="bg-white dark:bg-gray-800 rounded-xl p-4 shadow-sm border border-gray-200 dark:border-gray-700">
              <div className="flex items-center">
                <div className="p-2 bg-yellow-100 dark:bg-yellow-900/30 rounded-lg">
                  <Activity className="text-yellow-600 dark:text-yellow-400" size={20} />
                </div>
                <div className="ml-3">
                  <p className="text-sm text-gray-600 dark:text-gray-400">En attente</p>
                  <p className="text-xl font-bold text-gray-900 dark:text-white">{stats.pending_interventions}</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {error && (
          <div className="mb-6 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 p-4 rounded-xl flex items-center">
            <AlertCircle size={20} className="mr-3 flex-shrink-0" />
            {error}
          </div>
        )}

        {/* Filtres et recherche améliorés */}
        <Card className="mb-6 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-sm">
          <CardContent className="p-6">
            <div className="flex flex-col gap-4">
              {/* Ligne 1: Recherche */}
              <div className="flex-1">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={18} />
                  <input
                    type="text"
                    placeholder="Rechercher par nom, email ou spécialité..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10 w-full p-3 border border-gray-300 dark:border-gray-600 rounded-xl bg-gray-50 dark:bg-gray-700 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 dark:focus:border-blue-400 transition-all duration-200"
                  />
                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery('')}
                      className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                    >
                      <X size={18} />
                    </button>
                  )}
                </div>
              </div>

              {/* Ligne 2: Filtres et contrôles */}
              <div className="flex flex-wrap gap-3">
                {/* Filtre par statut */}
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-700 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 dark:focus:border-blue-400 transition-all duration-200"
                >
                  <option value="all">Tous les statuts</option>
                  <option value="available">Disponible</option>
                  <option value="busy">En intervention</option>
                  <option value="offline">Hors ligne</option>
                </select>

                {/* Filtre par spécialité */}
                <select
                  value={specialtyFilter}
                  onChange={(e) => setSpecialtyFilter(e.target.value)}
                  className="px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-700 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 dark:focus:border-blue-400 transition-all duration-200"
                  disabled={specialtiesLoading}
                >
                  <option value="all">Toutes les spécialités</option>
                  <option value="none">Sans spécialité</option>
                  {uniqueSpecialties.map((specialtyKey) => {
                    const specialtyInfo = getSpecialtyInfo(specialtyKey);
                    return (
                      <option key={specialtyKey} value={specialtyKey}>
                        {specialtyInfo ? specialtyInfo.name : specialtyKey}
                      </option>
                    );
                  })}
                </select>

                {/* Boutons de tri */}
                <button
                  onClick={() => handleSort('name')}
                  className={`flex items-center px-4 py-3 border rounded-xl transition-all duration-200 ${
                    sortBy === 'name'
                      ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300'
                      : 'border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700'
                  }`}
                >
                  Nom
                  {sortBy === 'name' && (
                    sortOrder === 'asc' ? <SortAsc size={16} className="ml-2" /> : <SortDesc size={16} className="ml-2" />
                  )}
                </button>

                <button
                  onClick={() => handleSort('specialty')}
                  className={`flex items-center px-4 py-3 border rounded-xl transition-all duration-200 ${
                    sortBy === 'specialty'
                      ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300'
                      : 'border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700'
                  }`}
                >
                  Spécialité
                  {sortBy === 'specialty' && (
                    sortOrder === 'asc' ? <SortAsc size={16} className="ml-2" /> : <SortDesc size={16} className="ml-2" />
                  )}
                </button>

                <button
                  onClick={() => handleSort('date')}
                  className={`flex items-center px-4 py-3 border rounded-xl transition-all duration-200 ${
                    sortBy === 'date'
                      ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300'
                      : 'border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700'
                  }`}
                >
                  Date
                  {sortBy === 'date' && (
                    sortOrder === 'asc' ? <SortAsc size={16} className="ml-2" /> : <SortDesc size={16} className="ml-2" />
                  )}
                </button>

                {/* Mode d'affichage */}
                <div className="flex border border-gray-300 dark:border-gray-600 rounded-xl overflow-hidden">
                  <button
                    onClick={() => setViewMode('grid')}
                    className={`p-3 transition-all duration-200 ${
                      viewMode === 'grid'
                        ? 'bg-blue-600 text-white'
                        : 'hover:bg-gray-50 dark:hover:bg-gray-700'
                    }`}
                  >
                    <Grid size={16} />
                  </button>
                  <button
                    onClick={() => setViewMode('list')}
                    className={`p-3 transition-all duration-200 ${
                      viewMode === 'list'
                        ? 'bg-blue-600 text-white'
                        : 'hover:bg-gray-50 dark:hover:bg-gray-700'
                    }`}
                  >
                    <List size={16} />
                  </button>
                </div>

                {/* Boutons d'action */}
                <Button
                  variant="outline"
                  onClick={fetchTechnicians}
                  className="px-4 py-3"
                >
                  <RefreshCw size={16} className="mr-2" />
                  Actualiser
                </Button>

                <Button
                  variant="outline"
                  onClick={clearFilters}
                  className="px-4 py-3"
                >
                  <Filter size={16} className="mr-2" />
                  Réinitialiser
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Affichage des résultats */}
        {filteredAndSortedTechnicians.length > 0 ? (
          <div className={viewMode === 'grid'
            ? "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
            : "space-y-4"
          }>
            {filteredAndSortedTechnicians.map((technician) => {
              const statusInfo = getStatusInfo(technician.status);
              const StatusIcon = statusInfo.icon;
              const specialtyInfo = getSpecialtyInfo(technician.specialty);

              return viewMode === 'grid' ? (
                <Card
                  key={technician.id}
                  className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 hover:shadow-lg hover:border-blue-300 dark:hover:border-blue-600 transition-all duration-200 group"
                >
                  <CardContent className="p-6">
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex items-center space-x-3">
                        <div className="relative">
                          <Avatar
                            src={technician.avatar_url || undefined}
                            name={`${technician.first_name} ${technician.last_name}`}
                            size="lg"
                          />
                          <div className={`absolute -bottom-1 -right-1 w-4 h-4 ${statusInfo.dot} rounded-full border-2 border-white dark:border-gray-800`}></div>
                        </div>
                        <div>
                          <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                            {technician.first_name} {technician.last_name}
                          </h3>
                          <div className="flex flex-wrap gap-2 mt-1">
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${statusInfo.color}`}>
                              <StatusIcon size={12} className="mr-1" />
                              {statusInfo.label}
                            </span>
                            {specialtyInfo && (
                              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${specialtyInfo.color}`}>
                                <Wrench size={12} className="mr-1" />
                                {specialtyInfo.name}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="relative">
                       
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div className="flex items-center text-sm text-gray-600 dark:text-gray-400">
                        <Mail size={16} className="mr-3 text-gray-400" />
                        <span className="truncate">{technician.email}</span>
                      </div>

                      {technician.phone && (
                        <div className="flex items-center text-sm text-gray-600 dark:text-gray-400">
                          <Phone size={16} className="mr-3 text-gray-400" />
                          <span>{technician.phone}</span>
                        </div>
                      )}

                      <div className="flex items-center text-sm text-gray-600 dark:text-gray-400">
                        <MapPin size={16} className="mr-3 text-gray-400" />
                        <span className="truncate">{technician.address || 'Aucune adresse'}</span>
                      </div>

                      <div className="flex items-center text-sm text-gray-600 dark:text-gray-400">
                        <Calendar size={16} className="mr-3 text-gray-400" />
                        <span>
                          Depuis {new Date(technician.created_at).toLocaleDateString('fr-FR', {
                            month: 'long',
                            year: 'numeric'
                          })}
                        </span>
                      </div>

                      {technician.current_interventions && technician.current_interventions.length > 0 && (
                        <div className="mt-3 space-y-2">
                          {technician.current_interventions.map((intervention) => (
                            <div key={intervention.id} className="p-3 bg-orange-50 dark:bg-orange-900/20 rounded-lg">
                              <div className="flex items-center justify-between mb-2">
                                <p className="text-xs font-medium text-orange-800 dark:text-orange-300">
                                  {intervention.status === 'assigned' ? '📋 Assignée' : '🔧 En cours'}
                                </p>
                                <div className="flex space-x-1">
                                  {intervention.status === 'assigned' && (
                                    <button
                                      onClick={() => handleStartIntervention(intervention)}
                                      className="px-2 py-1 text-xs bg-green-600 text-white rounded hover:bg-green-700"
                                    >
                                      Démarrer
                                    </button>
                                  )}
                                  {intervention.status === 'in_progress' && (
                                    <button
                                      onClick={() => handleCompleteIntervention(intervention)}
                                      className="px-2 py-1 text-xs bg-blue-600 text-white rounded hover:bg-blue-700"
                                    >
                                      Terminer
                                    </button>
                                  )}
                                </div>
                              </div>
                              <p className="text-sm font-medium text-orange-700 dark:text-orange-200">
                                {intervention.client_name}
                              </p>
                              <p className="text-xs text-orange-600 dark:text-orange-300 mt-1">
                                {intervention.description}
                              </p>
                              <p className="text-xs text-orange-500 dark:text-orange-400 mt-1 flex items-center">
                                <MapPin size={10} className="mr-1" />
                                {intervention.address}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <Card
                  key={technician.id}
                  className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 hover:shadow-md transition-all duration-200"
                >
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-4">
                        <div className="relative">
                          <Avatar
                            src={technician.avatar_url || undefined}
                            name={`${technician.first_name} ${technician.last_name}`}
                            size="md"
                          />
                          <div className={`absolute -bottom-1 -right-1 w-3 h-3 ${statusInfo.dot} rounded-full border-2 border-white dark:border-gray-800`}></div>
                        </div>

                        <div className="flex-1">
                          <div className="flex items-center space-x-3 flex-wrap">
                            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                              {technician.first_name} {technician.last_name}
                            </h3>
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${statusInfo.color}`}>
                              <StatusIcon size={12} className="mr-1" />
                              {statusInfo.label}
                            </span>
                            {specialtyInfo && (
                              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${specialtyInfo.color}`}>
                                <Wrench size={12} className="mr-1" />
                                {specialtyInfo.name}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center space-x-6 mt-2 text-sm text-gray-600 dark:text-gray-400">
                            <span className="flex items-center">
                              <Mail size={14} className="mr-2" />
                              {technician.email}
                            </span>
                            {technician.phone && (
                              <span className="flex items-center">
                                <Phone size={14} className="mr-2" />
                                {technician.phone}
                              </span>
                            )}
                            <span className="flex items-center">
                              <MapPin size={14} className="mr-2" />
                              {technician.address || 'Aucune adresse'}
                            </span>
                          </div>
                          {technician.current_interventions && technician.current_interventions.length > 0 && (
                            <div className="mt-2 text-xs text-orange-600 dark:text-orange-400">
                              {technician.current_interventions.length} intervention(s): {' '}
                              {technician.current_interventions.map(i => i.client_name).join(', ')}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center space-x-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleStatusUpdate(technician)}
                          disabled
                          className="opacity-50 cursor-not-allowed"
                        >
                          <Edit size={16} className="mr-2" />
                          Statut (Auto)
                        </Button>
                        <Button variant="outline" size="sm">
                          <Eye size={16} className="mr-2" />
                          Voir
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        ) : (
          <Card className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700">
            <CardContent className="text-center py-16">
              <Users size={48} className="mx-auto text-gray-400 mb-4" />
              <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
                Aucun technicien trouvé
              </h3>
              <p className="text-gray-600 dark:text-gray-400 mb-6">
                {searchQuery || statusFilter !== 'all' || specialtyFilter !== 'all'
                  ? 'Essayez de modifier vos critères de recherche'
                  : 'Ajoutez votre premier technicien pour commencer'
                }
              </p>
              {(!searchQuery && statusFilter === 'all' && specialtyFilter === 'all') && (
                <Button
                  variant="primary"
                  className="bg-blue-600 hover:bg-blue-700"
                  onClick={() => navigate('/technicians/create')}
                >
                  <Plus size={18} className="mr-2" />
                  Ajouter un technicien
                </Button>
              )}
            </CardContent>
          </Card>
        )}

        {/* Indicateur de chargement des spécialisations */}
        {specialtiesLoading && (
          <div className="fixed bottom-4 right-4 bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-300 px-4 py-2 rounded-lg shadow-lg">
            <div className="flex items-center space-x-2">
              <div className="animate-spin rounded-full h-4 w-4 border-2 border-blue-600 border-t-transparent"></div>
              <span className="text-sm">Chargement des spécialisations...</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Technicians;