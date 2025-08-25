import React, { useState, useEffect } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import Button from '../components/ui/Button';
import { 
  Download, 
  Database, 
  Server, 
  Shield, 
  Mail, 
  FileText,
  Calendar,
  BarChart3,
  Users,
  Wrench,
  AlertTriangle,
  CheckCircle,
  Clock,
  TrendingUp,
  FileSpreadsheet,
  Filter,
  RefreshCw,
  Settings,
  Activity,
  Eye
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useSpecialties } from '../hooks/useSpecialties';

const SystemSettings: React.FC = () => {
  const { user } = useAuth();
  const { specialties, loading: specialtiesLoading } = useSpecialties();
  
  // États pour les données
  const [stats, setStats] = useState({
    totalInterventions: 0,
    totalTechnicians: 0,
    totalUsers: 0,
    totalDocuments: 0,
    interventionsThisMonth: 0,
    interventionsThisWeek: 0,
    interventionsToday: 0,
    completedInterventions: 0,
    pendingInterventions: 0,
    avgResponseTime: 0
  });
  
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  
  // États pour les filtres de rapport
  const [reportPeriod, setReportPeriod] = useState('month');
  const [reportType, setReportType] = useState('general');
  const [selectedSpecialty, setSelectedSpecialty] = useState('all');
  const [selectedTechnician, setSelectedTechnician] = useState('all');
  
  // États pour les données en temps réel
  const [technicians, setTechnicians] = useState([]);
  const [recentActivities, setRecentActivities] = useState([]);
  const [systemHealth, setSystemHealth] = useState({
    database: 'healthy',
    server: 'healthy',
    storage: 'healthy'
  });

  useEffect(() => {
    if (user?.role === 'admin') {
      fetchAllData();
      
      // Actualisation automatique toutes les 30 secondes
      const interval = setInterval(() => {
        fetchStats();
        fetchRecentActivities();
      }, 30000);
      
      return () => clearInterval(interval);
    }
  }, [user]);

  const fetchAllData = async () => {
    setLoading(true);
    try {
      await Promise.all([
        fetchStats(),
        fetchTechnicians(),
        fetchRecentActivities(),
        checkSystemHealth()
      ]);
    } catch (err) {
      console.error('Error fetching data:', err);
      setError('Erreur lors du chargement des données');
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      const now = new Date();
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      const startOfWeek = new Date(now.setDate(now.getDate() - now.getDay()));
      const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());

      // Requêtes parallèles pour optimiser la performance
      const [
        { count: totalInterventions },
        { count: totalTechnicians },
        { count: totalUsers },
        { count: totalDocuments },
        { count: interventionsThisMonth },
        { count: interventionsThisWeek },
        { count: interventionsToday },
        { count: completedInterventions },
        { count: pendingInterventions }
      ] = await Promise.all([
        supabase.from('interventions').select('*', { count: 'exact', head: true }),
        supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('role', 'technician'),
        supabase.from('profiles').select('*', { count: 'exact', head: true }),
        supabase.from('documents').select('*', { count: 'exact', head: true }),
        supabase.from('interventions').select('*', { count: 'exact', head: true }).gte('created_at', startOfMonth.toISOString()),
        supabase.from('interventions').select('*', { count: 'exact', head: true }).gte('created_at', startOfWeek.toISOString()),
        supabase.from('interventions').select('*', { count: 'exact', head: true }).gte('created_at', startOfDay.toISOString()),
        supabase.from('interventions').select('*', { count: 'exact', head: true }).in('status', ['Clos', 'Clôturé par technicien']),
        supabase.from('interventions').select('*', { count: 'exact', head: true }).in('status', ['assigned', 'in_progress', 'DIAG'])
      ]);

      // Calcul du temps de réponse moyen
      const { data: responseTimeData } = await supabase
        .from('interventions')
        .select('created_at, started_at')
        .not('started_at', 'is', null)
        .limit(100);

      let avgResponseTime = 0;
      if (responseTimeData && responseTimeData.length > 0) {
        const totalResponseTime = responseTimeData.reduce((sum, intervention) => {
          const created = new Date(intervention.created_at);
          const started = new Date(intervention.started_at);
          return sum + (started.getTime() - created.getTime());
        }, 0);
        avgResponseTime = Math.round(totalResponseTime / responseTimeData.length / (1000 * 60 * 60)); // en heures
      }

      setStats({
        totalInterventions: totalInterventions || 0,
        totalTechnicians: totalTechnicians || 0,
        totalUsers: totalUsers || 0,
        totalDocuments: totalDocuments || 0,
        interventionsThisMonth: interventionsThisMonth || 0,
        interventionsThisWeek: interventionsThisWeek || 0,
        interventionsToday: interventionsToday || 0,
        completedInterventions: completedInterventions || 0,
        pendingInterventions: pendingInterventions || 0,
        avgResponseTime
      });
    } catch (err) {
      console.error('Error fetching stats:', err);
    }
  };

  const fetchTechnicians = async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, first_name, last_name, specialty, status')
        .eq('role', 'technician')
        .order('first_name');

      if (!error) {
        setTechnicians(data || []);
      }
    } catch (err) {
      console.error('Error fetching technicians:', err);
    }
  };

  const fetchRecentActivities = async () => {
    try {
      const { data, error } = await supabase
        .from('interventions')
        .select(`
          id,
          title,
          status,
          created_at,
          started_at,
          closed_at,
          client_name,
          profiles:technician_id (first_name, last_name)
        `)
        .order('created_at', { ascending: false })
        .limit(10);

      if (!error) {
        setRecentActivities(data || []);
      }
    } catch (err) {
      console.error('Error fetching recent activities:', err);
    }
  };

  const checkSystemHealth = async () => {
    try {
      // Test de connectivité base de données
      const { error: dbError } = await supabase.from('profiles').select('id').limit(1);
      
      // Test de stockage
      const { data: storageData, error: storageError } = await supabase.storage.listBuckets();
      
      setSystemHealth({
        database: dbError ? 'error' : 'healthy',
        server: 'healthy', // Assumé healthy si on peut faire des requêtes
        storage: storageError ? 'warning' : 'healthy'
      });
    } catch (err) {
      setSystemHealth({
        database: 'error',
        server: 'error',
        storage: 'error'
      });
    }
  };

  const generateReport = async () => {
    setGenerating(true);
    setError('');
    setSuccess('');

    try {
      // Calculer les dates selon la période sélectionnée
      const now = new Date();
      let startDate, endDate = now;
      
      switch (reportPeriod) {
        case 'day':
          startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
          break;
        case 'week':
          startDate = new Date(now.setDate(now.getDate() - 7));
          break;
        case 'month':
          startDate = new Date(now.getFullYear(), now.getMonth(), 1);
          break;
        case 'year':
          startDate = new Date(now.getFullYear(), 0, 1);
          break;
        default:
          startDate = new Date(now.getFullYear(), now.getMonth(), 1);
      }

      // Construction de la requête selon le type de rapport
      let query = supabase
        .from('interventions')
        .select(`
          *,
          profiles:technician_id (first_name, last_name, specialty),
          documents (count)
        `)
        .gte('created_at', startDate.toISOString())
        .lte('created_at', endDate.toISOString());

      // Filtres additionnels
      if (selectedTechnician !== 'all') {
        query = query.eq('technician_id', selectedTechnician);
      }

      if (selectedSpecialty !== 'all') {
        query = query.eq('profiles.specialty', selectedSpecialty);
      }

      const { data: interventionsData, error } = await query.order('created_at', { ascending: false });

      if (error) throw error;

      // Génération du rapport CSV
      await generateCSVReport(interventionsData, reportPeriod, reportType);
      
      setSuccess('Rapport généré et téléchargé avec succès !');
    } catch (err) {
      console.error('Error generating report:', err);
      setError('Erreur lors de la génération du rapport');
    } finally {
      setGenerating(false);
    }
  };

  const generateCSVReport = async (data, period, type) => {
    // Headers selon le type de rapport
    let headers = [];
    let rows = [];

    if (type === 'general') {
      headers = [
        'ID',
        'Titre',
        'Client',
        'Statut',
        'Technicien',
        'Spécialité',
        'Date de création',
        'Date de début',
        'Date de clôture',
        'Adresse',
        'Description',
        'Nombre de documents'
      ];

      rows = data.map(intervention => [
        intervention.id,
        intervention.title || 'Sans titre',
        intervention.client_name || 'N/A',
        intervention.status || 'N/A',
        intervention.profiles ? `${intervention.profiles.first_name} ${intervention.profiles.last_name}` : 'Non assigné',
        intervention.profiles?.specialty ? (specialties[intervention.profiles.specialty]?.name || intervention.profiles.specialty) : 'N/A',
        new Date(intervention.created_at).toLocaleString('fr-FR'),
        intervention.started_at ? new Date(intervention.started_at).toLocaleString('fr-FR') : 'N/A',
        intervention.closed_at ? new Date(intervention.closed_at).toLocaleString('fr-FR') : 'N/A',
        intervention.location || 'N/A',
        intervention.description || 'N/A',
        intervention.documents?.length || 0
      ]);
    } else if (type === 'performance') {
      // Rapport de performance
      headers = [
        'Technicien',
        'Spécialité',
        'Interventions complétées',
        'Interventions en cours',
        'Temps de réponse moyen (h)',
        'Taux de completion (%)'
      ];

      // Agrégation par technicien
      const technicianStats = {};
      data.forEach(intervention => {
        const techId = intervention.technician_id || 'unassigned';
        const techName = intervention.profiles ? 
          `${intervention.profiles.first_name} ${intervention.profiles.last_name}` : 
          'Non assigné';
        
        if (!technicianStats[techId]) {
          technicianStats[techId] = {
            name: techName,
            specialty: intervention.profiles?.specialty || 'N/A',
            completed: 0,
            inProgress: 0,
            responseTimes: []
          };
        }

        if (['Clos', 'Clôturé par technicien'].includes(intervention.status)) {
          technicianStats[techId].completed++;
        } else {
          technicianStats[techId].inProgress++;
        }

        if (intervention.started_at && intervention.created_at) {
          const responseTime = (new Date(intervention.started_at) - new Date(intervention.created_at)) / (1000 * 60 * 60);
          technicianStats[techId].responseTimes.push(responseTime);
        }
      });

      rows = Object.values(technicianStats).map(tech => {
        const avgResponseTime = tech.responseTimes.length > 0 ? 
          (tech.responseTimes.reduce((a, b) => a + b, 0) / tech.responseTimes.length).toFixed(1) : 
          'N/A';
        const total = tech.completed + tech.inProgress;
        const completionRate = total > 0 ? ((tech.completed / total) * 100).toFixed(1) : '0';
        
        return [
          tech.name,
          tech.specialty !== 'N/A' && specialties[tech.specialty] ? specialties[tech.specialty].name : tech.specialty,
          tech.completed,
          tech.inProgress,
          avgResponseTime,
          completionRate
        ];
      });
    }

    // Création du CSV
    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
    ].join('\n');

    // Téléchargement
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `rapport_${type}_${period}_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getHealthIcon = (status) => {
    switch (status) {
      case 'healthy':
        return <CheckCircle className="h-5 w-5 text-green-500" />;
      case 'warning':
        return <AlertTriangle className="h-5 w-5 text-yellow-500" />;
      case 'error':
        return <AlertTriangle className="h-5 w-5 text-red-500" />;
      default:
        return <Clock className="h-5 w-5 text-gray-500" />;
    }
  };

  const getHealthText = (status) => {
    switch (status) {
      case 'healthy': return 'Fonctionnel';
      case 'warning': return 'Attention';
      case 'error': return 'Erreur';
      default: return 'Inconnu';
    }
  };

  if (user?.role !== 'admin') {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 py-8">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center py-12">
            <Shield className="mx-auto h-12 w-12 text-red-500 mb-4" />
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
              Accès non autorisé
            </h3>
            <p className="text-gray-600 dark:text-gray-400">
              Seuls les administrateurs peuvent accéder à cette page.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 dark:text-white flex items-center">
                <Settings className="mr-3 text-blue-500" size={32} />
                Centre de contrôle administrateur
              </h1>
              <p className="text-gray-600 dark:text-gray-400 mt-2">
                Vue d'ensemble et gestion du système
              </p>
            </div>
            <Button
              variant="outline"
              onClick={fetchAllData}
              disabled={loading}
              className="flex items-center space-x-2"
            >
              <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
              <span>Actualiser</span>
            </Button>
          </div>
        </div>

        {/* Notifications */}
        {error && (
          <div className="mb-6 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800/50 text-red-700 dark:text-red-400 p-4 rounded-xl flex items-center space-x-3">
            <AlertTriangle size={20} className="flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="mb-6 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800/50 text-green-700 dark:text-green-400 p-4 rounded-xl flex items-center space-x-3">
            <CheckCircle size={20} className="flex-shrink-0" />
            <span>{success}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Colonne principale */}
          <div className="lg:col-span-2 space-y-6">
            {/* Statistiques générales */}
            <Card className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-lg">
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <BarChart3 className="text-blue-500" size={24} />
                  <span>Statistiques générales</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="text-center p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                    <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                      {loading ? '...' : stats.totalInterventions}
                    </div>
                    <div className="text-sm text-gray-600 dark:text-gray-400">Interventions totales</div>
                  </div>
                  <div className="text-center p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
                    <div className="text-2xl font-bold text-green-600 dark:text-green-400">
                      {loading ? '...' : stats.totalTechnicians}
                    </div>
                    <div className="text-sm text-gray-600 dark:text-gray-400">Techniciens actifs</div>
                  </div>
                  <div className="text-center p-4 bg-purple-50 dark:bg-purple-900/20 rounded-lg">
                    <div className="text-2xl font-bold text-purple-600 dark:text-purple-400">
                      {loading ? '...' : stats.totalUsers}
                    </div>
                    <div className="text-sm text-gray-600 dark:text-gray-400">Utilisateurs totaux</div>
                  </div>
                  <div className="text-center p-4 bg-orange-50 dark:bg-orange-900/20 rounded-lg">
                    <div className="text-2xl font-bold text-orange-600 dark:text-orange-400">
                      {loading ? '...' : stats.totalDocuments}
                    </div>
                    <div className="text-sm text-gray-600 dark:text-gray-400">Documents</div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Activité récente */}
            <Card className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-lg">
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <TrendingUp className="text-green-500" size={24} />
                  <span>Performances de la période</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="text-center">
                    <div className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
                      {loading ? '...' : stats.interventionsToday}
                    </div>
                    <div className="text-sm text-gray-600 dark:text-gray-400">Aujourd'hui</div>
                  </div>
                  <div className="text-center">
                    <div className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
                      {loading ? '...' : stats.interventionsThisWeek}
                    </div>
                    <div className="text-sm text-gray-600 dark:text-gray-400">Cette semaine</div>
                  </div>
                  <div className="text-center">
                    <div className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
                      {loading ? '...' : stats.interventionsThisMonth}
                    </div>
                    <div className="text-sm text-gray-600 dark:text-gray-400">Ce mois</div>
                  </div>
                </div>
                
                <div className="mt-6 pt-6 border-t border-gray-200 dark:border-gray-700">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="text-center">
                      <div className="text-2xl font-bold text-green-600 dark:text-green-400 mb-2">
                        {loading ? '...' : stats.completedInterventions}
                      </div>
                      <div className="text-sm text-gray-600 dark:text-gray-400">Interventions complétées</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-orange-600 dark:text-orange-400 mb-2">
                        {loading ? '...' : stats.pendingInterventions}
                      </div>
                      <div className="text-sm text-gray-600 dark:text-gray-400">En cours/En attente</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-blue-600 dark:text-blue-400 mb-2">
                        {loading ? '...' : `${stats.avgResponseTime}h`}
                      </div>
                      <div className="text-sm text-gray-600 dark:text-gray-400">Temps de réponse moyen</div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Génération de rapports */}
            <Card className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-lg">
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <FileSpreadsheet className="text-purple-500" size={24} />
                  <span>Génération de rapports</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Période
                    </label>
                    <select
                      value={reportPeriod}
                      onChange={(e) => setReportPeriod(e.target.value)}
                      className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-700 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 dark:focus:border-blue-400 transition-all duration-200"
                    >
                      <option value="day">Aujourd'hui</option>
                      <option value="week">Cette semaine</option>
                      <option value="month">Ce mois</option>
                      <option value="year">Cette année</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Type de rapport
                    </label>
                    <select
                      value={reportType}
                      onChange={(e) => setReportType(e.target.value)}
                      className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-700 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 dark:focus:border-blue-400 transition-all duration-200"
                    >
                      <option value="general">Rapport général</option>
                      <option value="performance">Rapport de performance</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Filtrer par spécialité
                    </label>
                    <select
                      value={selectedSpecialty}
                      onChange={(e) => setSelectedSpecialty(e.target.value)}
                      className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-700 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 dark:focus:border-blue-400 transition-all duration-200"
                      disabled={specialtiesLoading}
                    >
                      <option value="all">Toutes les spécialités</option>
                      {Object.entries(specialties).map(([key, specialty]) => (
                        <option key={key} value={key}>
                          {specialty.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Filtrer par technicien
                    </label>
                    <select
                      value={selectedTechnician}
                      onChange={(e) => setSelectedTechnician(e.target.value)}
                      className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-700 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 dark:focus:border-blue-400 transition-all duration-200"
                    >
                      <option value="all">Tous les techniciens</option>
                      {technicians.map((tech) => (
                        <option key={tech.id} value={tech.id}>
                          {tech.first_name} {tech.last_name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
                  <Button
                    variant="primary"
                    onClick={generateReport}
                    disabled={generating}
                    className="w-full bg-purple-600 hover:bg-purple-700"
                  >
                    {generating ? (
                      <>
                        <RefreshCw size={18} className="mr-2 animate-spin" />
                        Génération en cours...
                      </>
                    ) : (
                      <>
                        <Download size={18} className="mr-2" />
                        Télécharger le rapport (CSV)
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Colonne latérale */}
          <div className="space-y-6">
            

            {/* Activités récentes */}
            <Card className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-lg">
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Activity className="text-orange-500" size={24} />
                  <span>Activités récentes</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3 max-h-96 overflow-y-auto">
                  {loading ? (
                    <div className="text-center py-4">
                      <RefreshCw className="animate-spin h-6 w-6 mx-auto text-gray-400 mb-2" />
                      <p className="text-sm text-gray-500">Chargement...</p>
                    </div>
                  ) : recentActivities.length === 0 ? (
                    <div className="text-center py-4">
                      <p className="text-sm text-gray-500 dark:text-gray-400">Aucune activité récente</p>
                    </div>
                  ) : (
                    recentActivities.map((activity) => (
                      <div key={activity.id} className="p-3 bg-gray-50 dark:bg-gray-700 rounded-lg">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="text-sm font-medium text-gray-900 dark:text-white truncate">
                              {activity.title || 'Intervention sans titre'}
                            </div>
                            <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                              Client: {activity.client_name || 'N/A'}
                            </div>
                            <div className="text-xs text-gray-500 dark:text-gray-400">
                              Technicien: {activity.profiles ? 
                                `${activity.profiles.first_name} ${activity.profiles.last_name}` : 
                                'Non assigné'
                              }
                            </div>
                          </div>
                          <div className="ml-3">
                            <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                              activity.status === 'Clos' || activity.status === 'Clôturé par technicien' 
                                ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'
                                : activity.status === 'en cours' || activity.status === 'in_progress'
                                ? 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300'
                                : 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-300'
                            }`}>
                              {activity.status || 'N/A'}
                            </span>
                          </div>
                        </div>
                        <div className="text-xs text-gray-400 mt-2">
                          {new Date(activity.created_at).toLocaleString('fr-FR')}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Techniciens en ligne */}
            <Card className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-lg">
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Users className="text-blue-500" size={24} />
                  <span>Techniciens</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3 max-h-64 overflow-y-auto">
                  {loading ? (
                    <div className="text-center py-4">
                      <RefreshCw className="animate-spin h-6 w-6 mx-auto text-gray-400 mb-2" />
                      <p className="text-sm text-gray-500">Chargement...</p>
                    </div>
                  ) : technicians.length === 0 ? (
                    <div className="text-center py-4">
                      <p className="text-sm text-gray-500 dark:text-gray-400">Aucun technicien</p>
                    </div>
                  ) : (
                    technicians.map((tech) => {
                      const specialtyInfo = specialties[tech.specialty];
                      return (
                        <div key={tech.id} className="flex items-center justify-between p-2 bg-gray-50 dark:bg-gray-700 rounded-lg">
                          <div className="flex items-center space-x-3">
                            <div className="relative">
                              <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center text-white text-xs font-semibold">
                                {tech.first_name[0]}{tech.last_name[0]}
                              </div>
                              <div className={`absolute -bottom-1 -right-1 w-3 h-3 rounded-full border-2 border-white ${
                                tech.status === 'available' ? 'bg-green-500' :
                                tech.status === 'busy' ? 'bg-orange-500' : 
                                'bg-gray-500'
                              }`}></div>
                            </div>
                            <div>
                              <div className="text-sm font-medium text-gray-900 dark:text-white">
                                {tech.first_name} {tech.last_name}
                              </div>
                              <div className="text-xs text-gray-500 dark:text-gray-400">
                                {specialtyInfo ? specialtyInfo.name : (tech.specialty || 'Généraliste')}
                              </div>
                            </div>
                          </div>
                          <div className="text-xs text-gray-500 dark:text-gray-400">
                            {tech.status === 'available' ? 'Disponible' :
                             tech.status === 'busy' ? 'Occupé' : 
                             'Hors ligne'}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Actions rapides */}
            <Card className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-lg">
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Settings className="text-gray-500" size={24} />
                  <span>Actions rapides</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Button
                  variant="outline"
                  className="w-full justify-start"
                  onClick={() => window.open('/specialties', '_blank')}
                >
                  <Wrench size={16} className="mr-2" />
                  Gérer les spécialisations
                </Button>
                
                <Button
                  variant="outline"
                  className="w-full justify-start"
                  onClick={() => window.open('/users', '_blank')}
                >
                  <Users size={16} className="mr-2" />
                  Gérer les utilisateurs
                </Button>
                
                <Button
                  variant="outline"
                  className="w-full justify-start"
                  onClick={() => window.open('/technicians', '_blank')}
                >
                  <Users size={16} className="mr-2" />
                  Voir tous les techniciens
                </Button>

                <Button
                  variant="outline"
                  className="w-full justify-start"
                  onClick={() => window.open('/interventions', '_blank')}
                >
                  <Wrench size={16} className="mr-2" />
                  Voir toutes les interventions
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SystemSettings;