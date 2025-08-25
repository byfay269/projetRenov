import React, { useState, useEffect, useCallback } from 'react';
import { 
  Plus, 
  Search, 
  Filter, 
  Shield, 
  MoreVertical, 
  Edit, 
  Trash2, 
  Users as UsersIcon,
  UserCheck,
  AlertTriangle,
  RefreshCw
} from 'lucide-react';

import Button from '../components/ui/Button';
import Avatar from '../components/ui/Avatar';
import { UserRole } from '../types';
import { supabase } from '../lib/supabase';
import EditUserModal from '../components/users/EditUserModal';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';

interface User {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  role: UserRole;
  avatar_url: string | null;
  created_at: string;
  phone?: string;
  address?: string;
}

interface UserStats {
  total: number;
  admins: number;
  managers: number;
  technicians: number;
}

const Users: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [openActionUserId, setOpenActionUserId] = useState<string | null>(null);
  const [selectedUserToEdit, setSelectedUserToEdit] = useState<User | null>(null);

  // Calcul des statistiques
  const userStats: UserStats = {
    total: users.length,
    admins: users.filter(u => u.role === UserRole.ADMIN).length,
    managers: users.filter(u => u.role === UserRole.MANAGER).length,
    technicians: users.filter(u => u.role === UserRole.TECHNICIAN).length,
  };

  const fetchUsers = useCallback(async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setUsers(data || []);
      setError('');
    } catch (err) {
      console.error('Error fetching users:', err);
      setError('Erreur lors du chargement des utilisateurs');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleDeleteUser = async (userId: string) => {
    const user = users.find(u => u.id === userId);
    if (!user) return;

    const confirmDelete = window.confirm(
      `Voulez-vous vraiment supprimer l'utilisateur ${user.first_name} ${user.last_name} ?`
    );
    if (!confirmDelete) return;

    const cleanedUserId = userId.trim();
    setDeleting(cleanedUserId);

    try {
      // Vérification de l'existence de l'utilisateur
      const { data: existingUser, error: userError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', cleanedUserId)
        .single();

      if (userError || !existingUser) {
        throw new Error('Utilisateur introuvable');
      }

      // Suppression de l'utilisateur
      const { error: deleteError } = await supabase
        .from('profiles')
        .delete()
        .eq('id', cleanedUserId);

      if (deleteError) {
        throw new Error('Erreur lors de la suppression');
      }

      // Mise à jour de l'état local
      setUsers(prev => prev.filter(u => u.id !== cleanedUserId));
      setOpenActionUserId(null);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erreur inconnue';
      console.error('Suppression échouée:', message);
      setError(`Erreur lors de la suppression: ${message}`);
    } finally {
      setDeleting(null);
    }
  };

  const filteredUsers = users.filter(user => {
    if (roleFilter !== 'all' && user.role !== roleFilter) return false;
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      return `${user.first_name} ${user.last_name}`.toLowerCase().includes(query) || 
             user.email.toLowerCase().includes(query);
    }
    return true;
  });

  const roleConfig = {
    [UserRole.ADMIN]: {
      label: 'Administrateur',
      color: 'bg-red-100 text-red-800 dark:bg-red-900/20 dark:text-red-400',
      icon: Shield
    },
    [UserRole.MANAGER]: {
      label: 'Gestionnaire',
      color: 'bg-blue-100 text-blue-800 dark:bg-blue-900/20 dark:text-blue-400',
      icon: UserCheck
    },
    [UserRole.TECHNICIAN]: {
      label: 'Technicien',
      color: 'bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-400',
      icon: UsersIcon
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center space-y-4">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500 mx-auto"></div>
          <p className="text-gray-600 dark:text-gray-400">Chargement des utilisateurs...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* En-tête avec actions */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
            Gestion des utilisateurs
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Gérez les comptes et permissions de votre équipe
          </p>
        </div>
        <div className="flex gap-3">
          <Button
            variant="outline"
            icon={<RefreshCw size={18} />}
            onClick={fetchUsers}
            disabled={loading}
          >
            Actualiser
          </Button>
          <Button 
            variant="primary" 
            icon={<Plus size={18} />}
            onClick={() => window.location.href = '/technicians/create'}
          >
            Ajouter un utilisateur
          </Button>
        </div>
      </div>

      {/* Message d'erreur */}
      {error && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 p-4 rounded-xl flex items-center gap-3">
          <AlertTriangle size={20} />
          <div>
            <p className="font-medium">Erreur</p>
            <p className="text-sm">{error}</p>
          </div>
        </div>
      )}

      {/* Statistiques */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card className="bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-900/20 dark:to-blue-800/20 border-blue-200 dark:border-blue-800">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-blue-600 dark:text-blue-400 text-sm font-medium">Total</p>
                <p className="text-2xl font-bold text-blue-900 dark:text-blue-100">{userStats.total}</p>
              </div>
              <UsersIcon className="h-8 w-8 text-blue-500" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-red-50 to-red-100 dark:from-red-900/20 dark:to-red-800/20 border-red-200 dark:border-red-800">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-red-600 dark:text-red-400 text-sm font-medium">Administrateurs</p>
                <p className="text-2xl font-bold text-red-900 dark:text-red-100">{userStats.admins}</p>
              </div>
              <Shield className="h-8 w-8 text-red-500" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-900/20 dark:to-blue-800/20 border-blue-200 dark:border-blue-800">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-blue-600 dark:text-blue-400 text-sm font-medium">Gestionnaires</p>
                <p className="text-2xl font-bold text-blue-900 dark:text-blue-100">{userStats.managers}</p>
              </div>
              <UserCheck className="h-8 w-8 text-blue-500" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-green-50 to-green-100 dark:from-green-900/20 dark:to-green-800/20 border-green-200 dark:border-green-800">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-green-600 dark:text-green-400 text-sm font-medium">Techniciens</p>
                <p className="text-2xl font-bold text-green-900 dark:text-green-100">{userStats.technicians}</p>
              </div>
              <UsersIcon className="h-8 w-8 text-green-500" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filtres et recherche */}
      <Card>
        <CardContent className="p-6">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
              <input
                type="text"
                placeholder="Rechercher par nom ou email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-3 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
              />
            </div>
            <div className="relative">
              <Filter className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="pl-10 pr-8 py-3 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all min-w-[180px]"
              >
                <option value="all">Tous les rôles</option>
                <option value={UserRole.ADMIN}>Administrateurs</option>
                <option value={UserRole.MANAGER}>Gestionnaires</option>
                <option value={UserRole.TECHNICIAN}>Techniciens</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Liste des utilisateurs */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UsersIcon size={24} />
            Utilisateurs ({filteredUsers.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200 dark:border-gray-700">
                  <th className="text-left py-4 px-6 font-semibold text-gray-900 dark:text-gray-100">
                    Utilisateur
                  </th>
                  <th className="text-left py-4 px-6 font-semibold text-gray-900 dark:text-gray-100">
                    Email
                  </th>
                  <th className="text-left py-4 px-6 font-semibold text-gray-900 dark:text-gray-100">
                    Rôle
                  </th>
                  <th className="text-left py-4 px-6 font-semibold text-gray-900 dark:text-gray-100">
                    Date d'inscription
                  </th>
                  <th className="text-right py-4 px-6 font-semibold text-gray-900 dark:text-gray-100">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.length > 0 ? (
                  filteredUsers.map((user) => {
                    const RoleIcon = roleConfig[user.role].icon;
                    return (
                      <tr 
                        key={user.id} 
                        className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors"
                      >
                        <td className="py-4 px-6">
                          <div className="flex items-center space-x-4">
                            <Avatar
                              src={user.avatar_url || undefined}
                              name={`${user.first_name} ${user.last_name}`}
                              size="sm"
                            />
                            <div>
                              <p className="font-medium text-gray-900 dark:text-gray-100">
                                {user.first_name} {user.last_name}
                              </p>
                              {user.phone && (
                                <p className="text-sm text-gray-500 dark:text-gray-400">
                                  {user.phone}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-4 px-6">
                          <span className="text-gray-600 dark:text-gray-400">{user.email}</span>
                        </td>
                        <td className="py-4 px-6">
                          <div className="flex items-center gap-2">
                            <RoleIcon size={16} className="text-gray-400" />
                            <span className={`px-3 py-1 rounded-full text-xs font-medium ${roleConfig[user.role].color}`}>
                              {roleConfig[user.role].label}
                            </span>
                          </div>
                        </td>
                        <td className="py-4 px-6">
                          <span className="text-gray-600 dark:text-gray-400">
                            {new Date(user.created_at).toLocaleDateString('fr-FR', {
                              day: 'numeric',
                              month: 'long',
                              year: 'numeric'
                            })}
                          </span>
                        </td>
                        <td className="py-4 px-6 text-right relative">
                          <Button
                            variant="outline"
                            size="sm"
                            icon={<MoreVertical size={16} />}
                            onClick={() => setOpenActionUserId(prev => prev === user.id ? null : user.id)}
                            disabled={deleting === user.id}
                          />
                          {openActionUserId === user.id && (
                            <div className="absolute right-0 mt-2 w-48 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-lg z-10 overflow-hidden">
                              <button
                                onClick={() => {
                                  setSelectedUserToEdit(user);
                                  setOpenActionUserId(null);
                                }}
                                className="w-full px-4 py-3 text-sm text-left hover:bg-gray-50 dark:hover:bg-gray-700 flex items-center gap-3 transition-colors"
                              >
                                <Edit size={16} />
                                Modifier
                              </button>
                              <button
                                onClick={() => handleDeleteUser(user.id)}
                                disabled={deleting === user.id}
                                className="w-full px-4 py-3 text-sm text-left text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 flex items-center gap-3 transition-colors disabled:opacity-50"
                              >
                                <Trash2 size={16} />
                                {deleting === user.id ? 'Suppression...' : 'Supprimer'}
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={5} className="py-12 text-center">
                      <div className="flex flex-col items-center space-y-4">
                        <UsersIcon size={48} className="text-gray-300 dark:text-gray-600" />
                        <div>
                          <p className="text-lg font-medium text-gray-900 dark:text-gray-100">
                            Aucun utilisateur trouvé
                          </p>
                          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                            {searchQuery || roleFilter !== 'all' 
                              ? 'Essayez de modifier vos critères de recherche' 
                              : 'Ajoutez votre premier utilisateur pour commencer'}
                          </p>
                        </div>
                        {!searchQuery && roleFilter === 'all' && (
                          <Button
                            variant="primary"
                            icon={<Plus size={18} />}
                            onClick={() => window.location.href = '/technicians/create'}
                          >
                            Ajouter un utilisateur
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Modal d'édition */}
      {selectedUserToEdit && (
        <EditUserModal
          user={selectedUserToEdit}
          onClose={() => setSelectedUserToEdit(null)}
          onUpdated={fetchUsers}
        />
      )}
    </div>
  );
};

export default Users;