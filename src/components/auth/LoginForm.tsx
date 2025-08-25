import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '../ui/Button';
import { LogIn } from 'lucide-react';
import { supabase } from '../../lib/supabase';

const LoginForm: React.FC = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    
    if (!email || !password) {
      setError('Veuillez entrer votre email et mot de passe');
      setLoading(false);
      return;
    }
    
    try {
      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password: password.trim()
      });

      if (authError) {
        if (authError.message === 'Invalid login credentials') {
          setError('Email ou mot de passe incorrect. Veuillez vérifier vos identifiants.');
        } else if (authError.message.includes('Email not confirmed')) {
          setError('Votre email n\'a pas été confirmé. Veuillez vérifier votre boîte de réception.');
        } else {
          setError('Une erreur est survenue lors de la connexion. Veuillez réessayer.');
        }
        console.error('Erreur d\'authentification:', authError.message);
        return;
      }

      if (data?.user) {
        // Verify user has a profile in the profiles table
        const { data: profileData, error: profileError } = await supabase
          .from('profiles')
          .select('id, role')
          .eq('id', data.user.id)
          .single();

        if (profileError) {
          setError('Erreur lors de la récupération du profil. Veuillez contacter un administrateur.');
          console.error('Erreur de profil:', profileError);
          // Sign out the user since their profile is invalid
          await supabase.auth.signOut();
          return;
        }

        if (!profileData) {
          setError('Profil utilisateur non trouvé. Veuillez contacter un administrateur.');
          await supabase.auth.signOut();
          return;
        }

        navigate('/');
      }
    } catch (err) {
      console.error('Erreur de connexion:', err);
      setError('Une erreur inattendue est survenue. Veuillez réessayer plus tard.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md p-8 space-y-8 bg-white dark:bg-gray-800 rounded-lg shadow-md">
      <div className="text-center">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Bienvenue</h1>
        <p className="mt-2 text-gray-600 dark:text-gray-400">Connectez-vous à votre compte</p>
      </div>
      
      <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
        {error && (
          <div className="bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 p-3 rounded-md text-sm">
            {error}
          </div>
        )}
        
        <div>
          <label htmlFor="email" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
            placeholder="vous@exemple.com"
          />
        </div>
        
        <div>
          <label htmlFor="password" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
            Mot de passe
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
            placeholder="••••••••"
          />
        </div>
        
        <div>
          <Button
            type="submit"
            variant="primary"
            size="lg"
            isLoading={loading}
            icon={<LogIn size={18} />}
            className="w-full"
          >
            Se connecter
          </Button>
        </div>

        <div className="text-sm text-center text-gray-600 dark:text-gray-400">
          <p></p>
        </div>
      </form>
    </div>
  );
};

export default LoginForm;