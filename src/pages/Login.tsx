import React from 'react';
import LoginForm from '../components/auth/LoginForm';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import logo from '../components/img/logo3.jpeg';

const Login: React.FC = () => {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800">
        <div className="flex flex-col items-center space-y-4">
          <div className="relative">
            <div className="animate-spin rounded-full h-12 w-12 border-4 border-slate-200 dark:border-slate-700"></div>
            <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-500 border-t-transparent absolute top-0 left-0"></div>
          </div>
          <p className="text-slate-600 dark:text-slate-400 text-sm animate-pulse">
            Chargement...
          </p>
        </div>
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100 dark:from-slate-900 dark:via-slate-800 dark:to-indigo-900 px-4 py-8">
      {/* Éléments décoratifs en arrière-plan */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-blue-400/20 rounded-full blur-3xl"></div>
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-indigo-400/20 rounded-full blur-3xl"></div>
      </div>

      {/* Container principal */}
      <div className="relative w-full max-w-md">
        {/* Card principale */}
        <div className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-xl rounded-2xl shadow-2xl border border-white/20 dark:border-slate-700/50 overflow-hidden">
          {/* Header avec logo */}
          <div className="px-8 pt-8 pb-6 text-center bg-gradient-to-b from-transparent to-slate-50/50 dark:to-slate-700/20">
            <div className="mb-6">
              <div className="mb-4">
                <img 
                  src={logo}  
                  alt="Fibme Manager Logo" 
                  className="h-12 mx-auto block" 
                />
              </div>
              
            </div>
          </div>

          {/* Formulaire de connexion */}
          <div className="px-8 pb-8">
            <LoginForm />
          </div>
        </div>

        {/* Footer optionnel */}
        <div className="mt-6 text-center">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Fibme Manager © 2025 - Tous droits réservés
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;