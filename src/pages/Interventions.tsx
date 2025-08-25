import React, { useState, useEffect } from 'react';
import Button from '../components/ui/Button';
import {
  Camera, Check, FileSignature, Plus, Eye, Archive,
  Trash2, Search, Filter, Calendar, MapPin, Phone,
  User, Clock, Edit3, MoreHorizontal
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import InterventionForm from '../components/interventions/InterventionForm';
import PhotoUpload from '../components/interventions/PhotoUpload';
import SignatureCapture from '../components/interventions/SignatureCapture';
import { Card, CardTitle, CardContent } from '../components/ui/Card';
import { UserRole } from '../types';
import Lightbox from 'yet-another-react-lightbox';
import 'yet-another-react-lightbox/styles.css';
import BonInterventionForm from '../components/interventions/BonInterventionForm';
import { Intervention } from '../types';

const statusConfig = {
  'Clos': {
    color: 'bg-green-50 border-green-200 text-green-800',
    badge: 'bg-green-100 text-green-700',
    icon: '✓'
  },
  'sans suite': {
    color: 'bg-gray-50 border-gray-200 text-gray-800',
    badge: 'bg-gray-100 text-gray-700',
    icon: '⊘'
  },
  'DIAG': {
    color: 'bg-amber-50 border-amber-200 text-amber-800',
    badge: 'bg-amber-100 text-amber-700',
    icon: '🔍'
  },
  'Stand BY': {
    color: 'bg-blue-50 border-blue-200 text-blue-800',
    badge: 'bg-blue-100 text-blue-700',
    icon: '⏸'
  },
  'Clos/Refus': {
    color: 'bg-red-50 border-red-200 text-red-800',
    badge: 'bg-red-100 text-red-700',
    icon: '✗'
  },
  'en cours': {
    color: 'bg-orange-50 border-orange-200 text-orange-800',
    badge: 'bg-orange-100 text-orange-700',
    icon: '⚡'
  },
  'Clôturé par technicien': {
    color: 'bg-purple-50 border-purple-200 text-purple-800',
    badge: 'bg-purple-100 text-purple-700',
    icon: '🔧'
  },
  'default': {
    color: 'bg-gray-50 border-gray-200 text-gray-800',
    badge: 'bg-gray-100 text-gray-700',
    icon: '○'
  }
};

const isClosedStatus = (status) => ['Clos', 'Clôturé par technicien', 'Clos/Refus'].includes(status);
const isInterventionClosed = (status) => isClosedStatus(status);

const Interventions = () => {
  const { user, loading: authLoading, logout, refreshSession } = useAuth();

  // Fonction pour vérifier l'authentification
  const checkAuth = async () => {
    try {
      if (!user) {
        console.log('Utilisateur non authentifié');
        return false;
      }

      const { data: { user: currentUser }, error } = await supabase.auth.getUser();
      if (error || !currentUser) {
        console.log('Session expirée, tentative de rafraîchissement...');
        await refreshSession();
        return !!currentUser; // Retourne true si le refresh a fonctionné
      }
      return true;
    } catch (error) {
      console.error('Erreur de vérification de session:', error);
      await logout();
      return false;
    }
  };

  const [interventions, setInterventions] = useState<Intervention[]>([]);
  const [archivedInterventions, setArchivedInterventions] = useState<Intervention[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [selectedIntervention, setSelectedIntervention] = useState<Intervention | null>(null);
  const [showPhotoUpload, setShowPhotoUpload] = useState(false);
  const [showSignature, setShowSignature] = useState(false);
  const [adminImages, setAdminImages] = useState<Record<string, any[]>>({});
  const [photos, setPhotos] = useState<Record<string, any[]>>({});
  const [lightboxImages, setLightboxImages] = useState<any[]>([]);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [showBonForm, setShowBonForm] = useState(false);
  const [activeTab, setActiveTab] = useState('active');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [expandedCard, setExpandedCard] = useState<number | null>(null);

  const fetchInterventions = async () => {
    if (!(await checkAuth())) return;
    if (!user) return;

    try {
      setLoading(true);
      let query = supabase.from('interventions').select(`
        *,
        created_by:profiles!interventions_created_by_fkey(id, first_name, last_name),
        updated_by:profiles!interventions_updated_by_fkey(id, first_name, last_name)
      `).not('hidden', 'is', true);

      if (user.role === UserRole.TECHNICIAN) {
        query = query.eq('technician_id', user.id);
      }

      const { data, error } = await query.order('created_at', { ascending: false });

      if (error) throw error;

      const active = data.filter(intervention => !intervention.archived);
      const archived = data.filter(intervention => intervention.archived);

      setInterventions(active || []);
      setArchivedInterventions(archived || []);

      for (const intervention of data || []) {
        await fetchPhotos(intervention.id);
        await fetchAdminImages(intervention.id);
      }
    } catch (err) {
      console.error('Erreur lors du chargement des interventions:', err);
      setError('Erreur lors du chargement des interventions.');
    } finally {
      setLoading(false);
    }
  };

  const fetchPhotos = async (interventionId: number) => {
    const { data, error } = await supabase.from('photos').select('*').eq('intervention_id', interventionId);
    if (!error && data) {
      setPhotos(prev => ({ ...prev, [interventionId]: data }));
    }
  };

  const fetchAdminImages = async (interventionId: number) => {
    const { data, error } = await supabase
      .from('documents')
      .select('id, name, storage_path, intervention_id, type')
      .eq('intervention_id', interventionId)
      .eq('type', 'admin_image');

    if (!error) {
      setAdminImages(prev => ({ ...prev, [interventionId]: data }));
    }
  };

  const handleDelete = async (documentId: string) => {
    if (!window.confirm("Êtes-vous sûr de vouloir supprimer cette image ?")) return;

    try {
      const { error } = await supabase.from('documents').delete().eq('id', documentId);
      if (error) throw error;

      const interventionId = Object.keys(adminImages).find(id =>
        adminImages[id].some(img => img.id === documentId)
      );

      if (interventionId) {
        await fetchAdminImages(parseInt(interventionId));
      }
    } catch (err) {
      setError("Erreur lors de la suppression de l'image.");
    }
  };

 const logAction = async (interventionId: number, action: string) => {
  if (!user) {
    console.log('No user, cannot log action');
    return;
  }

  try {
    const { data, error } = await supabase
      .from('intervention_logs')
      .insert({
        intervention_id: interventionId,
        user_id: user.id,
        action,
      })
      .select();

    if (error) {
      console.error('Error logging action:', error);
      throw error;
    }
    console.log('Action logged successfully:', data);
  } catch (err) {
    console.error('Failed to log action:', err);
  }
};

  const handleStart = async (id: number) => {
    try {
      if (!(await checkAuth())) return;

      const { error } = await supabase
        .from('interventions')
        .update({
          status: 'en cours',
          updated_at: new Date().toISOString()
        })
        .eq('id', id);

      if (error) throw error;
      await logAction(id, 'started');
      fetchInterventions();
    } catch (error) {
      console.error("Erreur lors du démarrage de l'intervention:", error);
    }
  };

  const handleClose = async (id: number) => {
    try {
      if (!(await checkAuth())) return;

      const { error } = await supabase
        .from('interventions')
        .update({
          status: 'Clôturé par technicien',
          closed_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        })
        .eq('id', id);

      if (error) throw error;
      await logAction(id, 'closed');
      fetchInterventions();
    } catch (error) {
      console.error("Erreur lors de la clôture de l'intervention:", error);
    }
  };

  const handleDeleteIntervention = async (id: number) => {
    if (!window.confirm("Es-tu sûr de vouloir supprimer cette intervention ?")) return;

    try {
      if (!(await checkAuth())) return;

      const { error } = await supabase.from('interventions').delete().eq('id', id);
      if (error) throw error;
      await logAction(id, 'deleted');
      fetchInterventions();
    } catch (err) {
      setError("Erreur lors de la suppression de l'intervention.");
    }
  };

  const handleArchiveIntervention = async (id: number) => {
    try {
      if (!(await checkAuth())) return;

      const { error } = await supabase
        .from('interventions')
        .update({
          archived: true,
          updated_at: new Date().toISOString()
        })
        .eq('id', id);

      if (error) throw error;
      await logAction(id, 'archived');
      fetchInterventions();
    } catch (err) {
      setError("Erreur lors de l'archivage de l'intervention.");
    }
  };

  const handleUnarchiveIntervention = async (id: number) => {
    try {
      if (!(await checkAuth())) return;

      const { error } = await supabase
        .from('interventions')
        .update({
          archived: false,
          updated_at: new Date().toISOString()
        })
        .eq('id', id);

      if (error) throw error;
      await logAction(id, 'unarchived');
      fetchInterventions();
    } catch (err) {
      setError("Erreur lors du désarchivage de l'intervention.");
    }
  };

  const handleSignatureComplete = async (signatureUrl: string) => {
    console.log("Signature captured successfully:", signatureUrl);
  };

 const handleFormSubmit = async (interventionData: Intervention) => {
    try {
      if (!(await checkAuth())) return;

      console.log('Début de la soumission de l\'intervention', interventionData);
      const isUpdate = !!interventionData.id;

      // Préparation des données
      const payload = {
        ...interventionData,
        updated_by: user?.id,
        updated_at: new Date().toISOString(),
      };

      // Convertir les dates si nécessaire, MAIS ne pas écraser la date existante
      ['created_at', 'closed_at'].forEach(field => {
        if (interventionData[field]) {
          payload[field] = new Date(interventionData[field]).toISOString();
        }
      });

      // IMPORTANT: Préserver la date d'intervention originale
if (interventionData.started_at) { // ← CHANGER 'date' en 'started_at'
  payload.started_at = new Date(interventionData.started_at).toISOString();
}

      if (!isUpdate) {
        // Création d'une nouvelle intervention
        console.log('Création d\'une nouvelle intervention');
        payload.created_by = user?.id;
        payload.created_at = new Date().toISOString();

        // Pour une nouvelle intervention, définir la date si pas fournie
        if (!payload.date) {
          payload.date = new Date().toISOString();
        }

        const { data, error } = await supabase
          .from('interventions')
          .insert([payload])
          .select()
          .single();

        if (error) throw error;
        console.log('Nouvelle intervention créée:', data);
      } else {
        // Mise à jour d'une intervention existante
        console.log('Mise à jour de l\'intervention avec ID:', interventionData.id);

        // Validation de l'ID pour la mise à jour
        const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        if (!uuidRegex.test(interventionData.id)) {
          throw new Error(`Format d'ID invalide: ${interventionData.id}`);
        }

        // Retirer l'ID du payload pour éviter les conflits
        const { id, ...updatePayload } = payload;

        // UTILISER UPDATE AU LIEU D'UPSERT pour éviter la duplication
        const { data, error } = await supabase
          .from('interventions')
          .update(updatePayload)
          .eq('id', interventionData.id)
          .select()
          .single();

        if (error) {
          console.error('Détails de l\'erreur de mise à jour:', {
            message: error.message,
            details: error.details,
            hint: error.hint,
            code: error.code
          });
          throw error;
        }

        console.log('Intervention mise à jour avec succès:', data);
      }

      // Rafraîchir les données
      await fetchInterventions();
      setShowForm(false);
      setSelectedIntervention(null);

    } catch (err) {
      console.error("Erreur complète:", err);
      setError(`Erreur lors de l'enregistrement: ${err.message}`);

      if (err.message.includes('JWT') ||
          err.message.includes('Invalid Refresh Token') ||
          err.message.includes('Auth')) {
        console.error('Erreur d\'authentification détectée');
        await logout();
      }
    }
  };

  const handlePhotoUpload = (urls: string[]) => {
    console.log("Photos uploadées avec succès :", urls);
    if (selectedIntervention) {
      setPhotos(prev => ({
        ...prev,
        [selectedIntervention.id]: urls.map((url, index) => ({
          id: `${selectedIntervention.id}-${index}`,
          url,
          name: url.split('/').pop() || 'Unknown',
        }))
      }));
    }
  };

  const filteredInterventions = interventions.filter(intervention => {
    const matchesSearchQuery =
      intervention.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      intervention.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      intervention.client_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      intervention.location.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatusFilter = statusFilter === 'all' || intervention.status === statusFilter;
    return matchesSearchQuery && matchesStatusFilter;
  });

  const filteredArchivedInterventions = archivedInterventions.filter(intervention => {
    const matchesSearchQuery =
      intervention.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      intervention.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      intervention.client_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      intervention.location.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesSearchQuery;
  });

  const formatDate = (dateString: string) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const InterventionCard = ({ intervention, isArchived = false }: {
    intervention: Intervention,
    isArchived?: boolean
  }) => {
    const statusInfo = statusConfig[intervention.status] || statusConfig.default;
    const isExpanded = expandedCard === intervention.id;

    const handleEdit = async () => {
      if (await checkAuth()) {
        setSelectedIntervention(intervention);
        setShowForm(true);
      }
    };

    return (
      <Card className={`group hover:shadow-lg transition-all duration-200 border-l-4 ${statusInfo.color} ${isArchived ? 'opacity-75' : ''}`}>
        <CardContent className="p-6">
          <div className="flex items-start justify-between mb-4">
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-2">
                <CardTitle className="text-lg font-semibold text-gray-900 dark:text-white">
                  {intervention.title}
                </CardTitle>
                <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${statusInfo.badge}`}>
                  <span>{statusInfo.icon}</span>
                  {intervention.status === 'sans statut' ? 'En attente' : intervention.status}
                </span>
              </div>
              <p className="text-gray-600 dark:text-gray-300 text-sm leading-relaxed">
                {intervention.description}
              </p>
            </div>

            <div className="flex items-center gap-2 ml-4">
              <button
                onClick={() => setExpandedCard(isExpanded ? null : intervention.id)}
                className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
              >
                <MoreHorizontal size={16} className="text-gray-500" />
              </button>
            </div>
          </div>

         <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
              <User size={16} className="text-blue-500" />
              <span className="font-medium">Client:</span>
              <span>{intervention.client_name}</span>
            </div>

            <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
              <Phone size={16} className="text-green-500" />
              <span className="font-medium">Téléphone:</span>
              <span>{intervention.client_phone || 'Non renseigné'}</span>
            </div>

            <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
              <MapPin size={16} className="text-red-500" />
              <span className="font-medium">Lieu:</span>
              <span>{intervention.location}</span>
            </div>

            {/* AJOUT: Date d'intervention programmée */}
            {intervention.started_at && (
              <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
                <Calendar size={16} className="text-indigo-500" />
                <span className="font-medium">Date prévue:</span>
                <span className="text-indigo-600 font-medium">{formatDate(intervention.started_at)}</span>
              </div>
            )}

            <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
              <Calendar size={16} className="text-purple-500" />
              <span className="font-medium">Créée le:</span>
              <span>{formatDate(intervention.created_at)}</span>
            </div>

            {isInterventionClosed(intervention.status) && intervention.closed_at && (
              <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
                <Check size={16} className="text-green-500" />
                <span className="font-medium">Clôturée le:</span>
                <span className="text-green-600 font-medium">{formatDate(intervention.closed_at)}</span>
              </div>
            )}
          </div>

          {adminImages[intervention.id]?.length > 0 && (
            <div className="mt-4 p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
              <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3 flex items-center gap-2">
                <Eye size={16} />
                Images ajoutées par le manager/admin
              </p>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {adminImages[intervention.id].map((doc) => (
                  <div key={doc.id} className="relative group">
                    <img
                      src={`https://uemwlwiwhxqvjwibevbi.supabase.co/storage/v1/object/public/intervention-assets/${doc.storage_path || doc.name}`}
                      alt="admin image"
                      className="rounded-lg shadow-sm cursor-pointer w-full h-24 object-cover hover:shadow-md transition-shadow"
                      onClick={() => {
                        setLightboxImages(
                          adminImages[intervention.id].map((img) => ({
                            src: `https://uemwlwiwhxqvjwibevbi.supabase.co/storage/v1/object/public/intervention-assets/${img.storage_path || img.name}`,
                          }))
                        );
                        setIsLightboxOpen(true);
                      }}
                    />
                    {(user.role === UserRole.MANAGER || user.role === UserRole.ADMIN) && (
                      <button
                        onClick={() => handleDelete(doc.id)}
                        className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600"
                      >
                        <Trash2 size={12} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-2 mt-6 pt-4 border-t border-gray-200 dark:border-gray-700">
            {user && (user.role === UserRole.MANAGER || user.role === UserRole.ADMIN) && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  className="flex items-center gap-2 hover:bg-blue-50 hover:border-blue-200 hover:text-blue-700"
                  onClick={handleEdit}
                >
                  <FileSignature size={16} />
                  Modifier
                </Button>

                {!isArchived ? (
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex items-center gap-2 hover:bg-amber-50 hover:border-amber-200 hover:text-amber-700"
                    onClick={() => handleArchiveIntervention(intervention.id)}
                  >
                    <Archive size={16} />
                    Archiver
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex items-center gap-2 hover:bg-green-50 hover:border-green-200 hover:text-green-700"
                    onClick={() => handleUnarchiveIntervention(intervention.id)}
                  >
                    <Archive size={16} />
                    Désarchiver
                  </Button>
                )}

                <Button
                  variant="outline"
                  size="sm"
                  className="flex items-center gap-2 hover:bg-red-50 hover:border-red-200 hover:text-red-700"
                  onClick={() => handleDeleteIntervention(intervention.id)}
                >
                  <Trash2 size={16} />
                  Supprimer
                </Button>
              </>
            )}

            {user && user.role === UserRole.TECHNICIAN && intervention.status !== 'Clôturé par technicien' && !isArchived && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  className="flex items-center gap-2 hover:bg-purple-50 hover:border-purple-200 hover:text-purple-700"
                  onClick={() => {
                    setSelectedIntervention(intervention);
                    setShowPhotoUpload(true);
                  }}
                >
                  <Camera size={16} />
                  Photos
                </Button>

                <Button
                  variant="outline"
                  size="sm"
                  className="flex items-center gap-2 hover:bg-indigo-50 hover:border-indigo-200 hover:text-indigo-700"
                  onClick={() => {
                    setSelectedIntervention(intervention);
                    setShowBonForm(true);
                  }}
                >
                  <FileSignature size={16} />
                  Bon d'Intervention
                </Button>

                <Button
                  variant={intervention.status === 'en cours' ? 'secondary' : 'outline'}
                  size="sm"
                  className="flex items-center gap-2"
                  onClick={() => handleStart(intervention.id)}
                  disabled={intervention.status === 'en cours'}
                >
                  <Check size={16} />
                  {intervention.status === 'en cours' ? 'En cours' : 'Démarrer'}
                </Button>

                <Button
                  variant={intervention.status === 'en cours' ? 'primary' : 'outline'}
                  size="sm"
                  className="flex items-center gap-2"
                  onClick={() => handleClose(intervention.id)}
                  disabled={intervention.status !== 'en cours'}
                >
                  <Check size={16} />
                  Clôturer
                </Button>
              </>
            )}
          </div>
        </CardContent>
      </Card>
    );
  };

  // Dans votre useEffect principal
  useEffect(() => {
    if (!user) return;

    const initialize = async () => {
      await checkAuth();
      fetchInterventions();
    };

    initialize();

    const channel = supabase
      .channel('realtime-interventions-page')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'interventions'
      }, () => fetchInterventions())
      .subscribe();

    return () => supabase.removeChannel(channel);
  }, [user]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-20 md:pb-0">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-white">
            Interventions
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Gérez vos interventions techniques
          </p>
        </div>

        <div className="flex gap-4">
          {user && (user.role === UserRole.MANAGER || user.role === UserRole.ADMIN) && (
            <Button
              variant="primary"
              className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 px-6 py-3 rounded-xl font-medium shadow-lg hover:shadow-xl transition-all"
              onClick={async () => {
                if (await checkAuth()) {
                  setSelectedIntervention(null);
                  setShowForm(true);
                }
              }}
            >
              <Plus size={18} />
              Nouvelle intervention
            </Button>
          )}
        </div>
      </div>

      <div className="flex border-b border-gray-200 dark:border-gray-700">
        <button
          className={`px-6 py-3 font-medium text-sm transition-colors ${
            activeTab === 'active'
              ? 'border-b-2 border-blue-500 text-blue-600'
              : 'text-gray-500 hover:text-gray-700'
          }`}
          onClick={() => setActiveTab('active')}
        >
          Interventions actives
          <span className="ml-2 bg-blue-100 text-blue-600 px-2 py-1 rounded-full text-xs">
            {filteredInterventions.length}
          </span>
        </button>

        {user && (user.role === UserRole.MANAGER || user.role === UserRole.ADMIN) && (
          <button
            className={`px-6 py-3 font-medium text-sm transition-colors ${
              activeTab === 'archived'
                ? 'border-b-2 border-blue-500 text-blue-600'
                : 'text-gray-500 hover:text-gray-700'
            }`}
            onClick={() => setActiveTab('archived')}
          >
            Archivées
            <span className="ml-2 bg-gray-100 text-gray-600 px-2 py-1 rounded-full text-xs">
              {filteredArchivedInterventions.length}
            </span>
          </button>
        )}
      </div>

      <div className="flex flex-col md:flex-row gap-4">
        <div className="relative flex-1">
          <input
            type="text"
            placeholder="Rechercher par titre, description, client ou lieu..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full p-4 pl-12 border border-gray-300 dark:border-gray-600 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
          />
          <Search className="absolute left-4 top-4 text-gray-400" size={20} />
        </div>

        {activeTab === 'active' && (
          <div className="relative md:w-64">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full p-4 pl-12 border border-gray-300 dark:border-gray-600 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-800 text-gray-900 dark:text-white appearance-none"
            >
              <option value="all">Tous les statuts</option>
              <option value="Clos">Clos</option>
              <option value="sans suite">Sans suite</option>
              <option value="DIAG">DIAG</option>
              <option value="Stand BY">Stand BY</option>
              <option value="Clos/Refus">Clos/Refus</option>
              <option value="en cours">En cours</option>
              <option value="Clôturé par technicien">Clôturé par technicien</option>
            </select>
            <Filter className="absolute left-4 top-4 text-gray-400" size={20} />
          </div>
        )}
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-xl flex items-center gap-2">
          <div className="w-5 h-5 bg-red-500 rounded-full flex-shrink-0"></div>
          {error}
        </div>
      )}

      <div className="space-y-4">
        {activeTab === 'active' && (
          <>
            {filteredInterventions.length === 0 ? (
              <div className="text-center py-12">
                <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Search className="w-8 h-8 text-gray-400" />
                </div>
                <p className="text-gray-600 dark:text-gray-400">
                  {searchQuery || statusFilter !== 'all'
                    ? 'Aucune intervention trouvée pour ces critères.'
                    : 'Aucune intervention active.'
                  }
                </p>
              </div>
            ) : (
              filteredInterventions.map((intervention) => (
                <InterventionCard key={intervention.id} intervention={intervention} />
              ))
            )}
          </>
        )}

        {activeTab === 'archived' && (
          <>
            {filteredArchivedInterventions.length === 0 ? (
              <div className="text-center py-12">
                <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Archive className="w-8 h-8 text-gray-400" />
                </div>
                <p className="text-gray-600 dark:text-gray-400">
                  {searchQuery
                    ? 'Aucune intervention archivée trouvée pour cette recherche.'
                    : 'Aucune intervention archivée.'
                  }
                </p>
              </div>
            ) : (
              filteredArchivedInterventions.map((intervention) => (
                <InterventionCard key={intervention.id} intervention={intervention} isArchived={true} />
              ))
            )}
          </>
        )}
      </div>

      {isLightboxOpen && (
        <Lightbox
          open={isLightboxOpen}
          close={() => setIsLightboxOpen(false)}
          slides={lightboxImages}
        />
      )}

      {showForm && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <InterventionForm
              intervention={selectedIntervention || undefined}
              onClose={() => {
                setShowForm(false);
                setSelectedIntervention(null);
              }}
              onSubmit={handleFormSubmit}
            />
          </div>
        </div>
      )}

      {showPhotoUpload && selectedIntervention && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <PhotoUpload
            interventionId={selectedIntervention.id}
            onClose={() => {
              setShowPhotoUpload(false);
              setSelectedIntervention(null);
            }}
            onUpload={handlePhotoUpload}
          />
        </div>
      )}

      {showSignature && selectedIntervention && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <SignatureCapture
            interventionId={selectedIntervention.id}
            onClose={() => {
              setShowSignature(false);
              setSelectedIntervention(null);
            }}
            onComplete={handleSignatureComplete}
          />
        </div>
      )}

      {showBonForm && selectedIntervention && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <BonInterventionForm
            interventionId={selectedIntervention.id}
            onClose={() => {
              setShowBonForm(false);
              setSelectedIntervention(null);
            }}
          />
        </div>
      )}
    </div>
  );
};

export default Interventions;
