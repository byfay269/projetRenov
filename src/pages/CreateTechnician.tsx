import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import Button from '../components/ui/Button';
import { 
  UserPlus, 
  Mail, 
  User, 
  Phone, 
  MapPin, 
  Key, 
  ArrowLeft, 
  Shield,
  Eye,
  EyeOff,
  Check,
  AlertCircle,
  Wrench,
  Users,
  Crown,
  ShieldCheck
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useSpecialties } from '../hooks/useSpecialties';
import { useAuth } from '../context/AuthContext';

interface FormData {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address: string;
  password: string;
  confirmPassword: string;
  role: 'technician' | 'manager' | 'admin';
  specialty: string;
}

const CreateTechnician: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { specialtiesSimple, loading: specialtiesLoading } = useSpecialties();
  
  // Vérifier les permissions d'accès
  const canCreateUsers = user?.role === 'admin' || user?.role === 'manager';
  
  // Définir les rôles que l'utilisateur connecté peut créer
  const getAvailableRoles = () => {
    if (user?.role === 'admin') {
      return ['admin', 'manager', 'technician'];
    } else if (user?.role === 'manager') {
      return ['technician'];
    }
    return [];
  };

  const availableRoles = getAvailableRoles();

  // Redirection si pas de permissions
  useEffect(() => {
    if (!canCreateUsers) {
      navigate('/dashboard');
    }
  }, [canCreateUsers, navigate]);

  // Si manager, forcer le rôle à 'technician'
  useEffect(() => {
    if (user?.role === 'manager' && formData.role !== 'technician') {
      setFormData(prev => ({ ...prev, role: 'technician' }));
    }
  }, [user?.role]);

  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordStrength, setPasswordStrength] = useState(0);
  const [formData, setFormData] = useState<FormData>({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    address: '',
    password: '',
    confirmPassword: '',
    role: 'technician',
    specialty: ''
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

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

  // Calcul de la force du mot de passe
  useEffect(() => {
    if (formData.password) {
      let strength = 0;
      if (formData.password.length >= 8) strength += 25;
      if (formData.password.match(/[a-z]/)) strength += 25;
      if (formData.password.match(/[A-Z]/)) strength += 25;
      if (formData.password.match(/[0-9]/) || formData.password.match(/[^a-zA-Z0-9]/)) strength += 25;
      setPasswordStrength(strength);
    } else {
      setPasswordStrength(0);
    }
  }, [formData.password]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
    setError('');
    setSuccess('');
  };

  const validateForm = (): string | null => {
    const { firstName, lastName, email, password, confirmPassword, role, specialty } = formData;

    if (!firstName || !lastName || !email || !password || !role) {
      return 'Veuillez remplir tous les champs obligatoires';
    }

    if (password.length < 8) {
      return 'Le mot de passe doit contenir au moins 8 caractères';
    }

    if (passwordStrength < 75) {
      return 'Le mot de passe n\'est pas assez fort';
    }

    if (password !== confirmPassword) {
      return 'Les mots de passe ne correspondent pas';
    }

    if (role === 'technician' && !specialty) {
      return 'Veuillez sélectionner une spécialité pour le technicien';
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return 'Veuillez saisir une adresse email valide';
    }

    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    setLoading(true);

    try {
      const { firstName, lastName, email, phone, address, password, role, specialty } = formData;

      // Vérifier si l'email existe déjà
      const { data: existingProfiles, error: profileError } = await supabase
        .from('profiles')
        .select('id')
        .eq('email', email);

      if (profileError) {
        throw new Error('Erreur lors de la vérification de l\'email');
      }

      if (existingProfiles && existingProfiles.length > 0) {
        throw new Error('Un utilisateur avec cet email existe déjà');
      }

      // Créer le compte utilisateur
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            first_name: firstName,
            last_name: lastName,
            role,
            phone,
            address,
            ...(role === 'technician' && specialty && { specialty })
          }
        }
      });

      if (authError) {
        if (authError.message === 'User already registered') {
          throw new Error('Un utilisateur avec cet email existe déjà');
        }
        throw new Error(authError.message);
      }

      if (!authData.user) {
        throw new Error('Erreur lors de la création du compte');
      }

      // Créer le profil
      const profileData: any = {
        id: authData.user.id,
        email,
        role,
        first_name: firstName,
        last_name: lastName,
        phone: phone || null,
        address: address || null
      };

      // Ajouter la spécialité seulement pour les techniciens
      if (role === 'technician' && specialty) {
        profileData.specialty = specialty;
      }

      const { error: profileInsertError } = await supabase
        .from('profiles')
        .insert(profileData);

      if (profileInsertError) {
        throw new Error("L'utilisateur a été créé, mais une erreur est survenue lors de l'enregistrement du profil.");
      }

      setSuccess('Utilisateur créé avec succès !');
      
      // Redirection après un court délai pour voir le message de succès
      setTimeout(() => {
        navigate('/users');
      }, 1500);

    } catch (err) {
      console.error('Error creating user:', err);
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const getPasswordStrengthColor = () => {
    if (passwordStrength < 25) return 'bg-red-500';
    if (passwordStrength < 50) return 'bg-orange-500';
    if (passwordStrength < 75) return 'bg-yellow-500';
    return 'bg-green-500';
  };

  const getPasswordStrengthText = () => {
    if (passwordStrength < 25) return 'Très faible';
    if (passwordStrength < 50) return 'Faible';
    if (passwordStrength < 75) return 'Moyen';
    return 'Fort';
  };

  const roleConfig = {
    'technician': {
      label: 'Technicien',
      icon: Wrench,
      color: 'text-blue-600 dark:text-blue-400',
      description: 'Effectue les interventions sur le terrain'
    },
    'manager': {
      label: 'Gestionnaire',
      icon: Users,
      color: 'text-purple-600 dark:text-purple-400',
      description: 'Gère les équipes et planifie les interventions'
    },
    'admin': {
      label: 'Administrateur',
      icon: Crown,
      color: 'text-red-600 dark:text-red-400',
      description: 'Accès complet à toutes les fonctionnalités'
    }
  };

  const selectedRoleConfig = roleConfig[formData.role];
  const RoleIcon = selectedRoleConfig.icon;

  // Vérification des permissions - Ne pas afficher la page si pas autorisé
  if (!canCreateUsers) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 py-8">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center py-12">
            <AlertCircle className="mx-auto h-12 w-12 text-red-500 mb-4" />
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
              Accès non autorisé
            </h3>
            <p className="text-gray-600 dark:text-gray-400 mb-6">
              Vous n'avez pas les permissions nécessaires pour créer des utilisateurs.
            </p>
            <Button
              variant="primary"
              onClick={() => navigate('/dashboard')}
            >
              Retour au tableau de bord
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 py-8">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* En-tête */}
        <div className="mb-8">
          <div className="flex items-center gap-4 mb-4">
            <Button
              variant="outline"
              onClick={() => navigate('/users')}
              icon={<ArrowLeft size={18} />}
            >
              Retour
            </Button>
            <div>
              <h1 className="text-3xl font-bold text-gray-900 dark:text-white flex items-center">
                <UserPlus className="mr-3 text-blue-600 dark:text-blue-400" size={32} />
                {user?.role === 'admin' ? 'Créer un nouvel utilisateur' : 'Ajouter un technicien'}
              </h1>
              <p className="text-gray-600 dark:text-gray-400 mt-1">
                {user?.role === 'admin' 
                  ? 'Ajoutez un nouveau membre à votre équipe' 
                  : 'Ajoutez un nouveau technicien à votre équipe'
                }
              </p>
            </div>
          </div>
        </div>

        {/* Notifications */}
        {error && (
          <div className="mb-6 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 p-4 rounded-xl flex items-center space-x-3 animate-in slide-in-from-top-5 duration-300">
            <AlertCircle size={20} className="flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="mb-6 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 text-green-700 dark:text-green-400 p-4 rounded-xl flex items-center space-x-3 animate-in slide-in-from-top-5 duration-300">
            <Check size={20} className="flex-shrink-0" />
            <span>{success}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Formulaire principal */}
          <div className="lg:col-span-2">
            <Card className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-lg">
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <User className="text-blue-500" size={24} />
                  <span>Informations de l'utilisateur</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSubmit} className="space-y-6">
                  {/* Sélection du rôle - Seulement si admin */}
                  {user?.role === 'admin' && (
                    <div className="space-y-3">
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                        Type d'utilisateur *
                      </label>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        {Object.entries(roleConfig)
                          .filter(([roleKey]) => availableRoles.includes(roleKey))
                          .map(([roleKey, config]) => {
                            const IconComponent = config.icon;
                            return (
                              <label
                                key={roleKey}
                                className={`relative cursor-pointer rounded-xl border-2 p-4 transition-all duration-200 ${
                                  formData.role === roleKey
                                    ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                                    : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
                                }`}
                              >
                                <input
                                  type="radio"
                                  name="role"
                                  value={roleKey}
                                  checked={formData.role === roleKey}
                                  onChange={handleChange}
                                  className="sr-only"
                                />
                                <div className="flex flex-col items-center text-center">
                                  <IconComponent size={32} className={config.color} />
                                  <h3 className="mt-2 text-sm font-medium text-gray-900 dark:text-white">
                                    {config.label}
                                  </h3>
                                  <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                                    {config.description}
                                  </p>
                                </div>
                              </label>
                            );
                          })}
                      </div>
                    </div>
                  )}

                  {/* Affichage du rôle fixe pour les managers */}
                  {user?.role === 'manager' && (
                    <div className="space-y-3">
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                        Type d'utilisateur
                      </label>
                      <div className="p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl">
                        <div className="flex items-center space-x-3">
                          <Wrench size={24} className="text-blue-600 dark:text-blue-400" />
                          <div>
                            <h3 className="text-sm font-medium text-blue-900 dark:text-blue-100">
                              Technicien
                            </h3>
                            <p className="text-xs text-blue-700 dark:text-blue-300">
                              En tant que gestionnaire, vous ne pouvez créer que des techniciens
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Informations personnelles */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                        Prénom *
                      </label>
                      <div className="relative group">
                        <User className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 group-focus-within:text-blue-500 transition-colors duration-200" size={18} />
                        <input
                          type="text"
                          name="firstName"
                          value={formData.firstName}
                          onChange={handleChange}
                          className="pl-10 w-full p-3 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-700 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 dark:focus:border-blue-400 transition-all duration-200"
                          placeholder="John"
                          required
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                        Nom *
                      </label>
                      <div className="relative group">
                        <User className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 group-focus-within:text-blue-500 transition-colors duration-200" size={18} />
                        <input
                          type="text"
                          name="lastName"
                          value={formData.lastName}
                          onChange={handleChange}
                          className="pl-10 w-full p-3 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-700 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 dark:focus:border-blue-400 transition-all duration-200"
                          placeholder="Doe"
                          required
                        />
                      </div>
                    </div>
                  </div>

                  {/* Email */}
                  <div className="space-y-2">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      Adresse email *
                    </label>
                    <div className="relative group">
                      <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 group-focus-within:text-blue-500 transition-colors duration-200" size={18} />
                      <input
                        type="email"
                        name="email"
                        value={formData.email}
                        onChange={handleChange}
                        className="pl-10 w-full p-3 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-700 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 dark:focus:border-blue-400 transition-all duration-200"
                        placeholder="john.doe@example.com"
                        required
                      />
                    </div>
                  </div>

                  {/* Spécialité pour les techniciens */}
                  {formData.role === 'technician' && (
                    <div className="space-y-2">
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                        Spécialité *
                      </label>
                      <div className="relative group">
                        <Wrench className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 group-focus-within:text-blue-500 transition-colors duration-200" size={18} />
                        <select
                          name="specialty"
                          value={formData.specialty}
                          onChange={handleChange}
                          disabled={specialtiesLoading}
                          className="pl-10 w-full p-3 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-700 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 dark:focus:border-blue-400 transition-all duration-200 disabled:bg-gray-50 dark:disabled:bg-gray-800 disabled:cursor-not-allowed"
                          required
                        >
                          <option value="">Sélectionner une spécialité</option>
                          {specialtiesLoading ? (
                            <option disabled>Chargement des spécialisations...</option>
                          ) : (
                            Object.entries(specialtiesSimple).map(([key, label]) => (
                              <option key={key} value={key}>
                                {label}
                              </option>
                            ))
                          )}
                        </select>
                      </div>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        Domaine d'expertise principal du technicien
                      </p>
                      {specialtiesLoading && (
                        <p className="text-xs text-blue-500 dark:text-blue-400">
                          Chargement des spécialisations disponibles...
                        </p>
                      )}
                    </div>
                  )}

                  {/* Informations de contact */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                        Téléphone
                      </label>
                      <div className="relative group">
                        <Phone className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 group-focus-within:text-blue-500 transition-colors duration-200" size={18} />
                        <input
                          type="tel"
                          name="phone"
                          value={formData.phone}
                          onChange={handleChange}
                          className="pl-10 w-full p-3 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-700 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 dark:focus:border-blue-400 transition-all duration-200"
                          placeholder="+33 6 12 34 56 78"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                        Adresse
                      </label>
                      <div className="relative group">
                        <MapPin className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 group-focus-within:text-blue-500 transition-colors duration-200" size={18} />
                        <input
                          type="text"
                          name="address"
                          value={formData.address}
                          onChange={handleChange}
                          className="pl-10 w-full p-3 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-700 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 dark:focus:border-blue-400 transition-all duration-200"
                          placeholder="123 rue Example, 75000 Paris"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Mots de passe */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                        Mot de passe *
                      </label>
                      <div className="relative">
                        <Key className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={18} />
                        <input
                          type={showPassword ? 'text' : 'password'}
                          name="password"
                          value={formData.password}
                          onChange={handleChange}
                          className="pl-10 pr-12 w-full p-3 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-700 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 dark:focus:border-blue-400 transition-all duration-200"
                          placeholder="••••••••"
                          required
                          minLength={8}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                        >
                          {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>
                      </div>

                      {formData.password && (
                        <div className="mt-3">
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-xs text-gray-600 dark:text-gray-400">
                              Force: {getPasswordStrengthText()}
                            </span>
                            <span className="text-xs text-gray-500">
                              {passwordStrength}%
                            </span>
                          </div>
                          <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                            <div
                              className={`h-2 rounded-full transition-all duration-300 ${getPasswordStrengthColor()}`}
                              style={{ width: `${passwordStrength}%` }}
                            />
                          </div>
                        </div>
                      )}

                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        Minimum 8 caractères avec majuscules, minuscules et chiffres
                      </p>
                    </div>

                    <div className="space-y-2">
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                        Confirmer le mot de passe *
                      </label>
                      <div className="relative">
                        <Key className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={18} />
                        <input
                          type={showConfirmPassword ? 'text' : 'password'}
                          name="confirmPassword"
                          value={formData.confirmPassword}
                          onChange={handleChange}
                          className="pl-10 pr-12 w-full p-3 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-700 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 dark:focus:border-blue-400 transition-all duration-200"
                          placeholder="••••••••"
                          required
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                          className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                        >
                          {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>
                      </div>

                      {formData.confirmPassword && formData.password && (
                        <div className="flex items-center mt-2">
                          {formData.password === formData.confirmPassword ? (
                            <div className="flex items-center text-green-600 dark:text-green-400 text-xs">
                              <Check size={14} className="mr-1" />
                              Les mots de passe correspondent
                            </div>
                          ) : (
                            <div className="flex items-center text-red-600 dark:text-red-400 text-xs">
                              <AlertCircle size={14} className="mr-1" />
                              Les mots de passe ne correspondent pas
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Boutons d'action */}
                  <div className="flex justify-end space-x-4 pt-6 border-t border-gray-200 dark:border-gray-700">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => navigate('/users')}
                    >
                      Annuler
                    </Button>
                    <Button
                      type="submit"
                      variant="primary"
                      isLoading={loading}
                      disabled={
                        !formData.firstName ||
                        !formData.lastName ||
                        !formData.email ||
                        !formData.password ||
                        !formData.confirmPassword ||
                        formData.password !== formData.confirmPassword ||
                        passwordStrength < 75 ||
                        (formData.role === 'technician' && !formData.specialty)
                      }
                      className="bg-blue-600 hover:bg-blue-700"
                    >
                      <UserPlus size={18} className="mr-2" />
                      Créer l'utilisateur
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          </div>

          {/* Panneau latéral d'information */}
          <div className="lg:col-span-1">
            <Card className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-lg sticky top-8">
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <RoleIcon className={selectedRoleConfig.color} size={24} />
                  <span>{selectedRoleConfig.label}</span>
                  {user?.role === 'manager' && (
                    <span className="text-xs bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300 px-2 py-1 rounded-full">
                      Permissions limitées
                    </span>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  {selectedRoleConfig.description}
                </p>

                <div className="space-y-3">
                  <h4 className="font-medium text-gray-900 dark:text-white">Permissions:</h4>
                  
                  {formData.role === 'admin' && (
                    <ul className="space-y-2 text-sm text-gray-600 dark:text-gray-400">
                      <li className="flex items-center">
                        <Check size={16} className="text-green-500 mr-2" />
                        Gestion complète des utilisateurs
                      </li>
                      <li className="flex items-center">
                        <Check size={16} className="text-green-500 mr-2" />
                        Configuration du système
                      </li>
                      <li className="flex items-center">
                        <Check size={16} className="text-green-500 mr-2" />
                        Gestion des spécialisations
                      </li>
                      <li className="flex items-center">
                        <Check size={16} className="text-green-500 mr-2" />
                        Accès à tous les rapports
                      </li>
                    </ul>
                  )}

                  {formData.role === 'manager' && (
                    <ul className="space-y-2 text-sm text-gray-600 dark:text-gray-400">
                      <li className="flex items-center">
                        <Check size={16} className="text-green-500 mr-2" />
                        Gestion des techniciens
                      </li>
                      <li className="flex items-center">
                        <Check size={16} className="text-green-500 mr-2" />
                        Planification des interventions
                      </li>
                      <li className="flex items-center">
                        <Check size={16} className="text-green-500 mr-2" />
                        Suivi des performances
                      </li>
                      <li className="flex items-center">
                        <Check size={16} className="text-green-500 mr-2" />
                        Rapports d'équipe
                      </li>
                    </ul>
                  )}

                  {formData.role === 'technician' && (
                    <ul className="space-y-2 text-sm text-gray-600 dark:text-gray-400">
                      <li className="flex items-center">
                        <Check size={16} className="text-green-500 mr-2" />
                        Gestion de son profil
                      </li>
                      <li className="flex items-center">
                        <Check size={16} className="text-green-500 mr-2" />
                        Interventions assignées
                      </li>
                      <li className="flex items-center">
                        <Check size={16} className="text-green-500 mr-2" />
                        Mise à jour des statuts
                      </li>
                      <li className="flex items-center">
                        <Check size={16} className="text-green-500 mr-2" />
                        Rapports d'intervention
                      </li>
                    </ul>
                  )}
                </div>

                {/* Avertissement pour les managers */}
                {user?.role === 'manager' && (
                  <div className="p-4 bg-yellow-50 dark:bg-yellow-900/20 rounded-xl border border-yellow-200 dark:border-yellow-800">
                    <h4 className="font-medium text-yellow-900 dark:text-yellow-100 mb-2 flex items-center">
                      <AlertCircle size={16} className="mr-2" />
                      Permissions de gestionnaire
                    </h4>
                    <p className="text-sm text-yellow-800 dark:text-yellow-200">
                      En tant que gestionnaire, vous ne pouvez créer que des techniciens. 
                      Seuls les administrateurs peuvent créer des gestionnaires ou d'autres administrateurs.
                    </p>
                  </div>
                )}

                {formData.role === 'technician' && formData.specialty && !specialtiesLoading && (
                  <div className="mt-6 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-xl border border-blue-200 dark:border-blue-800">
                    <h4 className="font-medium text-blue-900 dark:text-blue-100 mb-2">
                      Spécialité sélectionnée
                    </h4>
                    <div className="flex items-center space-x-2">
                      <Wrench size={16} className="text-blue-600 dark:text-blue-400" />
                      <span className="text-sm text-blue-800 dark:text-blue-200">
                        {specialtiesSimple[formData.specialty]}
                      </span>
                    </div>
                  </div>
                )}

                <div className="mt-6 p-4 bg-gray-50 dark:bg-gray-800 rounded-xl">
                  <h4 className="font-medium text-gray-900 dark:text-white mb-2">
                    Informations importantes
                  </h4>
                  <ul className="space-y-1 text-xs text-gray-600 dark:text-gray-400">
                    <li>• L'utilisateur recevra un email de confirmation</li>
                    <li>• Il devra valider son compte avant la première connexion</li>
                    <li>• Les permissions peuvent être modifiées ultérieurement</li>
                    <li>• Le mot de passe peut être réinitialisé si nécessaire</li>
                  </ul>
                </div>

                {/* Indicateur de chargement des spécialisations */}
                {specialtiesLoading && formData.role === 'technician' && (
                  <div className="p-4 bg-yellow-50 dark:bg-yellow-900/20 rounded-xl border border-yellow-200 dark:border-yellow-800">
                    <div className="flex items-center space-x-2">
                      <div className="animate-spin rounded-full h-4 w-4 border-2 border-yellow-600 border-t-transparent"></div>
                      <span className="text-sm text-yellow-800 dark:text-yellow-200">
                        Chargement des spécialisations...
                      </span>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CreateTechnician;