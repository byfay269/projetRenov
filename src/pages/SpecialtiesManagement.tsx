import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import Button from '../components/ui/Button';
import { 
  Tags, 
  Plus, 
  Edit3, 
  Trash2, 
  Save, 
  X, 
  AlertCircle, 
  Check,
  Users,
  Search
} from 'lucide-react';
import { supabase } from '../lib/supabase';

// Interface pour une spécialisation
interface Specialty {
  id: string;
  key: string;
  label: string;
  color: string;
  description?: string;
  created_at: string;
  technician_count?: number;
}

const SpecialtiesManagement = () => {
  const { user } = useAuth();
  const [specialties, setSpecialties] = useState<Specialty[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [formData, setFormData] = useState({
    key: '',
    label: '',
    color: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
    description: ''
  });

  // Couleurs prédéfinies
  const availableColors = [
    { value: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300', label: 'Bleu', color: 'bg-blue-500' },
    { value: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900/30 dark:text-cyan-300', label: 'Cyan', color: 'bg-cyan-500' },
    { value: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300', label: 'Jaune', color: 'bg-yellow-500' },
    { value: 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300', label: 'Orange', color: 'bg-orange-500' },
    { value: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300', label: 'Rouge', color: 'bg-red-500' },
    { value: 'bg-pink-100 text-pink-800 dark:bg-pink-900/30 dark:text-pink-300', label: 'Rose', color: 'bg-pink-500' },
    { value: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300', label: 'Violet', color: 'bg-purple-500' },
    { value: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-300', label: 'Indigo', color: 'bg-indigo-500' },
    { value: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300', label: 'Vert', color: 'bg-green-500' },
    { value: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300', label: 'Émeraude', color: 'bg-emerald-500' },
    { value: 'bg-teal-100 text-teal-800 dark:bg-teal-900/30 dark:text-teal-300', label: 'Sarcelle', color: 'bg-teal-500' },
    { value: 'bg-slate-100 text-slate-800 dark:bg-slate-900/30 dark:text-slate-300', label: 'Ardoise', color: 'bg-slate-500' },
    { value: 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-300', label: 'Gris', color: 'bg-gray-500' },
    { value: 'bg-stone-100 text-stone-800 dark:bg-stone-900/30 dark:text-stone-300', label: 'Pierre', color: 'bg-stone-500' },
    { value: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300', label: 'Ambre', color: 'bg-amber-500' },
    { value: 'bg-lime-100 text-lime-800 dark:bg-lime-900/30 dark:text-lime-300', label: 'Citron vert', color: 'bg-lime-500' }
  ];

  // Vérifier les permissions
  const canManage = user?.role === 'admin' || user?.role === 'manager';

  useEffect(() => {
    if (canManage) {
      fetchSpecialties();
    }
  }, [canManage]);

  // Auto-dismiss notifications
  useEffect(() => {
    if (success || error) {
      const timer = setTimeout(() => {
        setSuccess('');
        setError('');
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [success, error]);

  const fetchSpecialties = async () => {
    try {
      setLoading(true);
      
      // Récupérer les spécialisations depuis la base
      const { data: specialtiesData, error: specialtiesError } = await supabase
        .from('specialties')
        .select('*')
        .order('label');

      if (specialtiesError) throw specialtiesError;

      // Compter les techniciens par spécialisation
      const specialtiesWithCount = await Promise.all(
        (specialtiesData || []).map(async (specialty) => {
          const { count } = await supabase
            .from('profiles')
            .select('*', { count: 'exact', head: true })
            .eq('role', 'technician')
            .eq('specialty', specialty.key);
          
          return {
            ...specialty,
            technician_count: count || 0
          };
        })
      );

      setSpecialties(specialtiesWithCount);
    } catch (err) {
      console.error('Error fetching specialties:', err);
      setError('Erreur lors du chargement des spécialisations');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.key || !formData.label) return;

    setSaving(true);
    setError('');
    setSuccess('');

    try {
      if (editingId) {
        // Modification
        const { error } = await supabase
          .from('specialties')
          .update({
            key: formData.key.toLowerCase().replace(/\s+/g, '_'),
            label: formData.label,
            color: formData.color,
            description: formData.description
          })
          .eq('id', editingId);

        if (error) throw error;
        setSuccess('Spécialisation modifiée avec succès');
      } else {
        // Création
        const { error } = await supabase
          .from('specialties')
          .insert({
            key: formData.key.toLowerCase().replace(/\s+/g, '_'),
            label: formData.label,
            color: formData.color,
            description: formData.description
          });

        if (error) throw error;
        setSuccess('Spécialisation créée avec succès');
      }

      // Reset form
      setFormData({ key: '', label: '', color: availableColors[0].value, description: '' });
      setEditingId(null);
      setShowAddForm(false);
      fetchSpecialties();
    } catch (err) {
      console.error('Error saving specialty:', err);
      setError('Erreur lors de la sauvegarde');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (specialty: Specialty) => {
    setFormData({
      key: specialty.key,
      label: specialty.label,
      color: specialty.color,
      description: specialty.description || ''
    });
    setEditingId(specialty.id);
    setShowAddForm(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Êtes-vous sûr de vouloir supprimer cette spécialisation ?')) return;

    try {
      const { error } = await supabase
        .from('specialties')
        .delete()
        .eq('id', id);

      if (error) throw error;
      
      setSuccess('Spécialisation supprimée avec succès');
      fetchSpecialties();
    } catch (err) {
      console.error('Error deleting specialty:', err);
      setError('Erreur lors de la suppression');
    }
  };

  const cancelEdit = () => {
    setFormData({ key: '', label: '', color: availableColors[0].value, description: '' });
    setEditingId(null);
    setShowAddForm(false);
  };

  const filteredSpecialties = specialties.filter(specialty =>
    specialty.label.toLowerCase().includes(searchTerm.toLowerCase()) ||
    specialty.key.toLowerCase().includes(searchTerm.toLowerCase()) ||
    specialty.description?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Vérifier les permissions
  if (!canManage) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 py-8">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center py-12">
            <AlertCircle className="mx-auto h-12 w-12 text-red-500 mb-4" />
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
              Accès non autorisé
            </h3>
            <p className="text-gray-600 dark:text-gray-400">
              Vous n'avez pas les permissions nécessaires pour accéder à cette page.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 py-8">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 dark:text-white flex items-center">
                <Tags className="mr-3 text-blue-500" size={32} />
                Gestion des Spécialisations
              </h1>
              <p className="text-gray-600 dark:text-gray-400 mt-2">
                Créez, modifiez et gérez les spécialisations des techniciens
              </p>
            </div>
            <Button
              variant="primary"
              onClick={() => setShowAddForm(true)}
              className="bg-blue-600 hover:bg-blue-700"
            >
              <Plus size={18} className="mr-2" />
              Ajouter une spécialisation
            </Button>
          </div>
        </div>

        {/* Notifications */}
        {error && (
          <div className="mb-6 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800/50 text-red-700 dark:text-red-400 p-4 rounded-xl flex items-center space-x-3">
            <AlertCircle size={20} className="flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="mb-6 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800/50 text-green-700 dark:text-green-400 p-4 rounded-xl flex items-center space-x-3">
            <Check size={20} className="flex-shrink-0" />
            <span>{success}</span>
          </div>
        )}

        {/* Formulaire d'ajout/modification */}
        {showAddForm && (
          <Card className="mb-8 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-lg">
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>{editingId ? 'Modifier la spécialisation' : 'Ajouter une spécialisation'}</span>
                <Button variant="outline" size="sm" onClick={cancelEdit}>
                  <X size={16} />
                </Button>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      Clé technique *
                    </label>
                    <input
                      type="text"
                      value={formData.key}
                      onChange={(e) => setFormData({ ...formData, key: e.target.value })}
                      className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-700 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 dark:focus:border-blue-400 transition-all duration-200"
                      placeholder="plombier, electricien..."
                      required
                    />
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      Identifiant unique (sera automatiquement formaté)
                    </p>
                  </div>

                  <div className="space-y-2">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      Libellé affiché *
                    </label>
                    <input
                      type="text"
                      value={formData.label}
                      onChange={(e) => setFormData({ ...formData, label: e.target.value })}
                      className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-700 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 dark:focus:border-blue-400 transition-all duration-200"
                      placeholder="Plombier, Électricien..."
                      required
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    Couleur du badge
                  </label>
                  <div className="grid grid-cols-4 md:grid-cols-8 gap-3">
                    {availableColors.map((colorOption) => (
                      <label
                        key={colorOption.value}
                        className="relative cursor-pointer"
                      >
                        <input
                          type="radio"
                          name="color"
                          value={colorOption.value}
                          checked={formData.color === colorOption.value}
                          onChange={(e) => setFormData({ ...formData, color: e.target.value })}
                          className="sr-only"
                        />
                        <div className={`w-full h-12 rounded-lg ${colorOption.color} border-2 transition-all duration-200 ${
                          formData.color === colorOption.value 
                            ? 'border-gray-900 dark:border-white scale-110' 
                            : 'border-gray-300 dark:border-gray-600 hover:scale-105'
                        }`}>
                        </div>
                        <span className="absolute -bottom-6 left-1/2 transform -translate-x-1/2 text-xs text-gray-600 dark:text-gray-400">
                          {colorOption.label}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    Description (optionnel)
                  </label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-700 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 dark:focus:border-blue-400 transition-all duration-200"
                    rows={3}
                    placeholder="Description de la spécialisation..."
                  />
                </div>

                <div className="flex justify-end space-x-3 pt-4 border-t border-gray-200 dark:border-gray-700">
                  <Button type="button" variant="outline" onClick={cancelEdit}>
                    Annuler
                  </Button>
                  <Button type="submit" variant="primary" isLoading={saving}>
                    <Save size={18} className="mr-2" />
                    {editingId ? 'Modifier' : 'Créer'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        {/* Barre de recherche */}
        <Card className="mb-6 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700">
          <CardContent className="p-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={18} />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 w-full p-3 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-700 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 dark:focus:border-blue-400 transition-all duration-200"
                placeholder="Rechercher une spécialisation..."
              />
            </div>
          </CardContent>
        </Card>

        {/* Liste des spécialisations */}
        <Card className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-lg">
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>Spécialisations ({filteredSpecialties.length})</span>
              <span className="text-sm font-normal text-gray-500 dark:text-gray-400">
                {specialties.reduce((sum, s) => sum + (s.technician_count || 0), 0)} techniciens au total
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto"></div>
                <p className="text-gray-500 dark:text-gray-400 mt-2">Chargement...</p>
              </div>
            ) : filteredSpecialties.length === 0 ? (
              <div className="text-center py-8">
                <Tags className="mx-auto h-12 w-12 text-gray-400 mb-4" />
                <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
                  Aucune spécialisation trouvée
                </h3>
                <p className="text-gray-600 dark:text-gray-400">
                  {searchTerm ? 'Aucun résultat pour votre recherche.' : 'Commencez par créer votre première spécialisation.'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredSpecialties.map((specialty) => (
                  <div
                    key={specialty.id}
                    className="p-4 border border-gray-200 dark:border-gray-700 rounded-lg hover:shadow-md transition-shadow duration-200"
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1">
                        <div className={`inline-flex items-center px-3 py-1 rounded-full font-medium mb-2 ${specialty.color}`}>
                          <Tags size={14} className="mr-1" />
                          {specialty.label}
                        </div>
                        <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">
                          Clé: <code className="bg-gray-100 dark:bg-gray-700 px-1 rounded">{specialty.key}</code>
                        </p>
                        {specialty.description && (
                          <p className="text-sm text-gray-500 dark:text-gray-400 mb-2">
                            {specialty.description}
                          </p>
                        )}
                        <div className="flex items-center text-sm text-gray-500 dark:text-gray-400">
                          <Users size={14} className="mr-1" />
                          {specialty.technician_count || 0} technicien{(specialty.technician_count || 0) !== 1 ? 's' : ''}
                        </div>
                      </div>
                      <div className="flex space-x-2 ml-3">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleEdit(specialty)}
                          className="p-2"
                        >
                          <Edit3 size={14} />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleDelete(specialty.id)}
                          className="p-2 text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20"
                          disabled={(specialty.technician_count || 0) > 0}
                        >
                          <Trash2 size={14} />
                        </Button>
                      </div>
                    </div>
                    {(specialty.technician_count || 0) > 0 && (
                      <div className="text-xs text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 p-2 rounded">
                        ⚠️ Impossible de supprimer: {specialty.technician_count} technicien{specialty.technician_count !== 1 ? 's' : ''} assigné{specialty.technician_count !== 1 ? 's' : ''}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Statistiques */}
        {specialties.length > 0 && (
          <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700">
              <CardContent className="p-6 text-center">
                <div className="text-3xl font-bold text-blue-600 dark:text-blue-400 mb-2">
                  {specialties.length}
                </div>
                <div className="text-sm text-gray-600 dark:text-gray-400">
                  Spécialisations créées
                </div>
              </CardContent>
            </Card>

            <Card className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700">
              <CardContent className="p-6 text-center">
                <div className="text-3xl font-bold text-green-600 dark:text-green-400 mb-2">
                  {specialties.reduce((sum, s) => sum + (s.technician_count || 0), 0)}
                </div>
                <div className="text-sm text-gray-600 dark:text-gray-400">
                  Techniciens spécialisés
                </div>
              </CardContent>
            </Card>

            <Card className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700">
              <CardContent className="p-6 text-center">
                <div className="text-3xl font-bold text-purple-600 dark:text-purple-400 mb-2">
                  {specialties.filter(s => (s.technician_count || 0) > 0).length}
                </div>
                <div className="text-sm text-gray-600 dark:text-gray-400">
                  Spécialisations actives
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
};

export default SpecialtiesManagement;