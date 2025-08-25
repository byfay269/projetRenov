import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { UserRole } from '../types';
import { supabase } from '../lib/supabase';
import { Card, CardContent } from '../components/ui/Card';
import Button from '../components/ui/Button';
import DocumentCard from '../components/documents/DocumentCard';
import DocumentUpload from '../components/documents/DocumentUpload';
import { Plus, Search, Filter, FileText, Image, Receipt, FolderOpen, RotateCcw, Download, Eye, Trash2, X, ArrowLeft } from 'lucide-react';
import { Dialog } from '../components/Dialog';
import Viewer from '../components/documents/Viewer';

interface Document {
  id: string;
  name: string;
  type: 'photo' | 'report' | 'invoice' | 'other';
  description?: string;
  url: string;
  uploaded_by: string;
  assigned_to?: string;
  uploaded_at: string;
  taskId: string;
  uploadedBy: string;
  uploadedAt?: string;
  storage_path?: string;
}

const getPublicUrl = (storagePath: string): string => {
  if (!storagePath) return '';
  return `https://uemwlwiwhxqvjwibevbi.supabase.co/storage/v1/object/public/intervention-assets/${encodeURIComponent(storagePath)}`;
};

const Documents: React.FC = () => {
  const { user } = useAuth();
  const [documents, setDocuments] = useState<Document[]>([]);
  const [filtered, setFiltered] = useState<Document[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [showUpload, setShowUpload] = useState(false);
  const [loading, setLoading] = useState(true);
  const [selectedDocument, setSelectedDocument] = useState<Document | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Fonction pour obtenir l'icône du type de document
  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'photo': return <Image size={20} className="text-blue-600" />;
      case 'report': return <FileText size={20} className="text-green-600" />;
      case 'invoice': return <Receipt size={20} className="text-purple-600" />;
      default: return <FolderOpen size={20} className="text-gray-600" />;
    }
  };

  // Fonction pour obtenir le badge de type
  const getTypeBadge = (type: string) => {
    const typeConfig = {
      photo: { label: 'Photo', color: 'bg-blue-500 text-white' },
      report: { label: 'Rapport', color: 'bg-green-500 text-white' },
      invoice: { label: 'Facture', color: 'bg-purple-500 text-white' },
      other: { label: 'Autre', color: 'bg-gray-500 text-white' }
    };

    const config = typeConfig[type as keyof typeof typeConfig] || typeConfig.other;

    return (
      <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-semibold ${config.color} shadow-sm`}>
        {getTypeIcon(type)}
        {config.label}
      </span>
    );
  };

  // Fonction pour récupérer les documents depuis Supabase
  const fetchDocuments = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('documents')
        .select('*')
        .order('uploaded_at', { ascending: false });

      if (error) throw error;

      if (data) {
        const updatedDocs = data.map((doc) => {
          if (!doc.storage_path) {
            console.warn(`Document ${doc.id} (${doc.name}) n'a pas de storage_path. Assigned_to: ${doc.assigned_to}`);
          }

          return {
            id: doc.id,
            name: doc.name,
            type: doc.type,
            description: doc.description || '',
            url: doc.storage_path ? getPublicUrl(doc.storage_path) : '',
            uploadedBy: doc.uploaded_by,
            uploadedAt: doc.uploaded_at || '',
            storage_path: doc.storage_path || '',
            taskId: doc.taskId || '',
            uploaded_by: doc.uploaded_by,
            uploaded_at: doc.uploaded_at,
            assigned_to: doc.assigned_to || '',
          };
        });

        setDocuments(updatedDocs);
      }
    } catch (err) {
      console.error("Erreur lors de la récupération des documents:", err);
    } finally {
      setLoading(false);
    }
  };

  // Chargement initial des documents
  useEffect(() => {
    fetchDocuments();
  }, []);

  // Filtrage des documents
  useEffect(() => {
    let docs = [...documents];

    if (user?.role === UserRole.TECHNICIAN) {
      docs = docs.filter(doc => doc.assigned_to === user.id);
    }

    if (typeFilter !== 'all') {
      docs = docs.filter(doc => doc.type === typeFilter);
    }

    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      docs = docs.filter(doc =>
        doc.name.toLowerCase().includes(q) ||
        (doc.description && doc.description.toLowerCase().includes(q))
      );
    }

    setFiltered(docs);
  }, [documents, searchQuery, typeFilter, user]);

  // Suppression d'un document
  const handleDelete = async (id: string, storagePath: string) => {
    if (!window.confirm('Êtes-vous sûr de vouloir supprimer ce document ?')) return;

    try {
      setLoading(true);

      const [storageError, dbError] = await Promise.all([
        supabase.storage.from('intervention-assets').remove([storagePath]),
        supabase.from('documents').delete().eq('id', id),
      ]);

      if (storageError?.error || dbError?.error) {
        console.error('Erreur lors de la suppression du document:', storageError?.error || dbError?.error);
        alert('Erreur lors de la suppression du document.');
        return;
      }

      setDocuments((prev) => prev.filter((doc) => doc.id !== id));
    } catch (err) {
      console.error('Erreur lors de la suppression du document:', err);
      alert('Une erreur est survenue lors de la suppression.');
    } finally {
      setLoading(false);
    }
  };

  // Visualisation d'un document
  const handleViewDocument = (doc: Document) => {
    if (!doc.url) {
      alert("Ce document n'a pas de fichier associé et ne peut pas être ouvert");
      return;
    }
    setSelectedDocument(doc);
    setIsModalOpen(true);
  };

  // Réinitialisation des filtres
  const resetFilters = () => {
    setSearchQuery('');
    setTypeFilter('all');
  };

  // Statistiques des documents
  const getDocumentStats = () => {
    const stats = {
      total: documents.length,
      photos: documents.filter(d => d.type === 'photo').length,
      reports: documents.filter(d => d.type === 'report').length,
      invoices: documents.filter(d => d.type === 'invoice').length,
      other: documents.filter(d => d.type === 'other').length,
    };
    return stats;
  };

  const stats = getDocumentStats();

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6">
        {/* Header avec statistiques */}
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">Documents</h1>
              <p className="text-gray-600 dark:text-gray-300 mt-1 text-sm sm:text-base">
                Gérez tous vos documents d'interventions
              </p>
            </div>
            <Button
              variant="primary"
              onClick={() => setShowUpload(true)}
              className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg shadow-lg font-semibold"
            >
              <Plus size={20} className="mr-2" />
              Ajouter
            </Button>
          </div>

          {/* Stats Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
            {/* Cartes statistiques */}
            {/* ... (les cartes statistiques restent inchangées) */}
          </div>
        </div>

        {/* Filtres et recherche */}
        <Card className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-sm">
          <CardContent className="p-4 sm:p-6">
            <div className="space-y-4">
              {/* Barre de recherche */}
              <div className="relative">
                <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
                <input
                  type="text"
                  placeholder="Rechercher un document..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-12 w-full p-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-base"
                />
              </div>

              {/* Filtres */}
              <div className="flex flex-col sm:flex-row gap-3">
                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                  className="flex-1 p-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-base"
                >
                  <option value="all">Tous les types</option>
                  <option value="photo">📸 Photos</option>
                  <option value="report">📄 Rapports</option>
                  <option value="invoice">🧾 Factures</option>
                  <option value="other">📁 Autres</option>
                </select>

                <Button
                  variant="outline"
                  onClick={resetFilters}
                  className="px-4 py-3 rounded-lg border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300"
                >
                  <RotateCcw size={18} className="mr-2" />
                  Réinitialiser
                </Button>
              </div>

              {/* Résultats de recherche */}
              {(searchQuery || typeFilter !== 'all') && (
                <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
                  <p className="text-sm text-blue-800 dark:text-blue-200 font-medium">
                    <strong>{filtered.length}</strong> document(s) trouvé(s)
                    {searchQuery && <span> pour "{searchQuery}"</span>}
                    {typeFilter !== 'all' && <span> dans la catégorie "{typeFilter}"</span>}
                  </p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Grille des documents */}
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-600 border-t-transparent"></div>
          </div>
        ) : filtered.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6">
            {filtered.map(doc => (
              <Card key={doc.id} className="group bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-sm hover:shadow-lg transition-all duration-200 overflow-hidden">
                <CardContent className="p-0">
                  {/* Aperçu du document */}
                  <div className="aspect-video bg-gray-100 dark:bg-gray-700 flex items-center justify-center relative overflow-hidden">
                    {doc.type === 'photo' && doc.url ? (
                      <img
                        src={doc.url}
                        alt={doc.name}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          (e.target as HTMLImageElement).style.display = 'none';
                        }}
                      />
                    ) : (
                      <div className="text-4xl text-gray-400">
                        {getTypeIcon(doc.type)}
                      </div>
                    )}
                    {/* Overlay d'actions */}
                    <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-40 sm:group-hover:bg-opacity-40 transition-all duration-200 flex items-center justify-center gap-2 opacity-100 sm:opacity-0 sm:group-hover:opacity-100">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => doc.url ? handleViewDocument(doc) : null}
                        className={`bg-gray-800 hover:bg-gray-900 text-white rounded-lg shadow-lg border-2 border-gray-800 p-2 sm:p-2 ${!doc.url ? 'opacity-50 cursor-not-allowed' : ''}`}
                        title={!doc.url ? "Document non disponible" : "Voir le document"}
                        disabled={!doc.url}
                      >
                        <Eye size={18} />
                      </Button>
                      {doc.url && (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => window.open(doc.url, '_blank')}
                          className="bg-blue-600 hover:bg-blue-700 text-white rounded-lg shadow-lg border-2 border-blue-600 p-2 sm:p-2"
                          title="Télécharger"
                        >
                          <Download size={18} />
                        </Button>
                      )}
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => handleDelete(doc.id, doc.storage_path ?? '')}
                        className="bg-red-600 hover:bg-red-700 text-white rounded-lg shadow-lg border-2 border-red-600 p-2 sm:p-2"
                        title="Supprimer"
                      >
                        <Trash2 size={18} />
                      </Button>
                    </div>
                  </div>

                  {/* Détails du document */}
                  <div className="p-4 space-y-3">
                    <div className="space-y-2">
                      <h3 className="font-semibold text-gray-900 dark:text-white text-sm sm:text-base line-clamp-2" title={doc.name}>
                        {doc.name}
                      </h3>
                      {getTypeBadge(doc.type)}
                    </div>

                    {doc.description && (
                      <p className="text-sm text-gray-600 dark:text-gray-400 line-clamp-2">
                        {doc.description}
                      </p>
                    )}

                    <div className="text-xs text-gray-500 dark:text-gray-400">
                      {doc.uploaded_at ? new Date(doc.uploaded_at).toLocaleDateString('fr-FR', {
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      }) : 'Date inconnue'}
                    </div>

                    {doc.assigned_to && (
                      <div className="text-xs text-gray-500 dark:text-gray-400">
                        Assigné à: {doc.assigned_to}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <Card className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-sm">
            <CardContent className="p-8 sm:p-12 text-center">
              <div className="p-4 bg-gray-100 dark:bg-gray-700 rounded-full w-16 h-16 mx-auto mb-4 flex items-center justify-center">
                <FolderOpen size={32} className="text-gray-400" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                Aucun document trouvé
              </h3>
              <p className="text-gray-500 dark:text-gray-400 mb-4">
                {searchQuery || typeFilter !== 'all'
                  ? "Essayez de modifier vos critères de recherche"
                  : "Commencez par ajouter votre premier document"
                }
              </p>
              {(!searchQuery && typeFilter === 'all') && (
                <Button
                  variant="primary"
                  onClick={() => setShowUpload(true)}
                  className="bg-blue-600 hover:bg-blue-700 text-white rounded-lg px-6 py-3"
                >
                  <Plus size={18} className="mr-2" />
                  Ajouter un document
                </Button>
              )}
            </CardContent>
          </Card>
        )}

        {/* Modal d'upload de document */}
        {showUpload && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white dark:bg-gray-800 rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
              <div className="p-6 border-b border-gray-200 dark:border-gray-600 flex items-center justify-between">
                <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Ajouter un document</h2>
                <Button
                  variant="outline"
                  onClick={() => setShowUpload(false)}
                  className="p-2 rounded-lg border-gray-300 dark:border-gray-600"
                >
                  <X size={20} />
                </Button>
              </div>
              <DocumentUpload
                interventionId="manual-doc-upload"
                onClose={() => setShowUpload(false)}
                onUpload={(files: File[]) => {
                  console.log('Uploaded Files:', files);
                  fetchDocuments();
                }}
              />
            </div>
          </div>
        )}

        {/* Modal de visualisation de document */}
        {selectedDocument && isModalOpen && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white dark:bg-gray-800 w-full h-full sm:w-auto sm:h-auto sm:max-w-4xl sm:max-h-[90vh] sm:rounded-xl overflow-hidden flex flex-col">
              {/* Header avec bouton retour */}
              <div className="p-4 sm:p-6 border-b border-gray-200 dark:border-gray-600 flex items-center justify-between bg-white dark:bg-gray-800 sticky top-0 z-10">
                <div className="flex items-center gap-3">
                  <Button
                    variant="outline"
                    onClick={() => setIsModalOpen(false)}
                    className="p-2 rounded-lg border-gray-300 dark:border-gray-600"
                  >
                    <ArrowLeft size={20} />
                  </Button>
                  <div>
                    <h2 className="text-lg sm:text-xl font-semibold text-gray-900 dark:text-white truncate max-w-[200px] sm:max-w-none">
                      {selectedDocument.name}
                    </h2>
                    <div className="flex items-center gap-2 mt-1">
                      {getTypeBadge(selectedDocument.type)}
                    </div>
                  </div>
                </div>
                {selectedDocument.url && (
                  <Button
                    variant="outline"
                    onClick={() => window.open(selectedDocument.url, '_blank')}
                    className="rounded-lg hidden sm:flex items-center gap-2"
                  >
                    <Download size={16} />
                    Télécharger
                  </Button>
                )}
              </div>

              {/* Contenu du document */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-6">
                {selectedDocument.url ? (
                  <Viewer document={selectedDocument} />
                ) : (
                  <div className="flex flex-col items-center justify-center h-full">
                    <FolderOpen className="w-16 h-16 text-gray-400 mb-4" />
                    <p className="text-gray-600 dark:text-gray-400">
                      Ce document n'est pas disponible pour la visualisation
                    </p>
                  </div>
                )}
              </div>

              {/* Actions mobiles */}
              <div className="sm:hidden p-4 bg-gray-50 dark:bg-gray-700 border-t border-gray-200 dark:border-gray-600">
                <div className="flex gap-3">
                  {selectedDocument.url && (
                    <Button
                      onClick={() => window.open(selectedDocument.url, '_blank')}
                      className="flex-1 bg-blue-600 hover:bg-blue-700 text-white rounded-lg py-3 flex items-center justify-center gap-2"
                    >
                      <Download size={18} />
                      Télécharger
                    </Button>
                  )}
                  <Button
                    onClick={() => setIsModalOpen(false)}
                    variant="secondary"
                    className="px-6 py-3 rounded-lg border-gray-300 dark:border-gray-600"
                  >
                    Fermer
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Documents;
