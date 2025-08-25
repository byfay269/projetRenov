import React, { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { Link } from 'react-router-dom';
import { UserRole } from '../../types';
import { useTranslation } from 'react-i18next';
import { supabase } from '../../lib/supabase';
import {
  Bell,
  Menu,
  X,
  User,
  LogOut,
  Settings,
  Moon,
  Sun,
  ChevronLeft
} from 'lucide-react';
import Avatar from '../ui/Avatar';

interface NavbarProps {
  toggleSidebar: () => void;
  isSidebarOpen: boolean;
  toggleDarkMode: () => void;
  isDarkMode: boolean;
}

const Navbar: React.FC<NavbarProps> = ({
  toggleSidebar,
  isSidebarOpen,
  toggleDarkMode,
  isDarkMode
}) => {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);

  useEffect(() => {
    if (!user) return;

    const fetchNotifications = async () => {
      const { data, error } = await supabase
        .from('messages')
        .select('id, content, created_at, sender_id, recipient_id, is_read')
        .eq('recipient_id', user.id)
        .order('created_at', { ascending: false });

      if (data) {
        setNotifications(data);
      } else {
        console.error("Erreur chargement notifications :", error);
      }
    };

    fetchNotifications();

    const channel = supabase
      .channel('notif-messages')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, () => {
        fetchNotifications();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);

  // Fermer les dropdowns quand on clique ailleurs
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Element;
      if (!target.closest('[data-dropdown]')) {
        setIsProfileOpen(false);
        setIsNotificationsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const unreadCount = notifications.filter(n => !n.is_read).length;

  const roleToText = {
    [UserRole.TECHNICIAN]: t("roles.technician"),
    [UserRole.MANAGER]: t("roles.manager"),
    [UserRole.ADMIN]: t("roles.admin")
  };

  return (
    <header className="bg-white/80 dark:bg-gray-900/80 backdrop-blur-md border-b border-gray-200/50 dark:border-gray-800/50 fixed w-full top-0 z-50 transition-all duration-300">
      <nav className="mx-auto px-4 sm:px-6 lg:px-8 w-full">
        <div className="flex justify-between h-16">
          {/* Section gauche */}
          <div className="flex items-center space-x-4">
            <button
              onClick={toggleSidebar}
              className="group p-2.5 rounded-xl text-gray-500 hover:text-gray-700 hover:bg-gray-100/80 dark:text-gray-400 dark:hover:text-gray-200 dark:hover:bg-gray-800/80 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:bg-blue-50 dark:focus:bg-blue-900/20 transition-all duration-200 md:hidden"
            >
              <div className="relative">
                <Menu 
                  size={20} 
                  className={`transform transition-all duration-300 ${isSidebarOpen ? 'opacity-0 rotate-90 scale-0' : 'opacity-100 rotate-0 scale-100'}`} 
                />
                <X 
                  size={20} 
                  className={`absolute inset-0 transform transition-all duration-300 ${isSidebarOpen ? 'opacity-100 rotate-0 scale-100' : 'opacity-0 -rotate-90 scale-0'}`} 
                />
              </div>
            </button>
            
            <Link to="/" className="group flex items-center space-x-2 hover:scale-105 transition-transform duration-200">
              <div className="relative">
                <span className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 dark:from-blue-400 dark:to-purple-400 bg-clip-text text-transparent">
                  Fibme
                </span>
                <div className="absolute -inset-1 bg-gradient-to-r from-blue-600/20 to-purple-600/20 rounded-lg blur opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
              </div>
              <span className="text-xl font-medium text-gray-700 dark:text-gray-300 hidden sm:inline opacity-80 group-hover:opacity-100 transition-opacity duration-200">
                Manager
              </span>
            </Link>
          </div>

          {user && (
            <div className="flex items-center space-x-2">
              {/* Dark mode toggle */}
              <button
                onClick={toggleDarkMode}
                className="group relative p-2.5 rounded-xl text-gray-500 hover:text-gray-700 hover:bg-gray-100/80 dark:text-gray-400 dark:hover:text-gray-200 dark:hover:bg-gray-800/80 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:bg-blue-50 dark:focus:bg-blue-900/20 transition-all duration-200"
              >
                <div className="relative">
                  <Sun 
                    size={20} 
                    className={`transform transition-all duration-500 ${isDarkMode ? 'opacity-0 rotate-90 scale-0' : 'opacity-100 rotate-0 scale-100'}`} 
                  />
                  <Moon 
                    size={20} 
                    className={`absolute inset-0 transform transition-all duration-500 ${isDarkMode ? 'opacity-100 rotate-0 scale-100' : 'opacity-0 -rotate-90 scale-0'}`} 
                  />
                </div>
              </button>

              {/* Notifications */}
              <div className="relative" data-dropdown>
                <button
                  onClick={() => setIsNotificationsOpen(!isNotificationsOpen)}
                  className="group relative p-2.5 rounded-xl text-gray-500 hover:text-gray-700 hover:bg-gray-100/80 dark:text-gray-400 dark:hover:text-gray-200 dark:hover:bg-gray-800/80 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:bg-blue-50 dark:focus:bg-blue-900/20 transition-all duration-200"
                >
                  <Bell size={20} className={`transform transition-all duration-200 ${isNotificationsOpen ? 'scale-110' : 'scale-100'}`} />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 flex items-center justify-center w-5 h-5 bg-gradient-to-r from-red-500 to-pink-500 text-white text-xs font-bold rounded-full animate-pulse border-2 border-white dark:border-gray-900">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </button>

                {/* Dropdown notifications */}
                {isNotificationsOpen && (
                  <>
                    <div className="fixed inset-0 bg-black/20 dark:bg-black/40 backdrop-blur-sm z-40 md:hidden" />
                    <div className="absolute right-0 mt-3 w-80 max-w-[calc(100vw-2rem)] sm:w-96 origin-top-right transform transition-all duration-200 ease-out scale-100 opacity-100 z-50 mr-0 sm:mr-0">
                      <div className="rounded-2xl shadow-xl bg-white/95 dark:bg-gray-800/95 backdrop-blur-md ring-1 ring-black/5 dark:ring-white/10 border border-gray-200/50 dark:border-gray-700/50 mx-4 sm:mx-0">
                        {/* Header */}
                        <div className="px-6 py-4 border-b border-gray-200/50 dark:border-gray-700/50 bg-gradient-to-r from-blue-50/50 to-purple-50/50 dark:from-blue-900/20 dark:to-purple-900/20 rounded-t-2xl">
                          <div className="flex items-center justify-between">
                            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                              Notifications
                            </h3>
                            {unreadCount > 0 && (
                              <span className="px-2.5 py-1 bg-blue-100 dark:bg-blue-900/50 text-blue-800 dark:text-blue-200 text-xs font-medium rounded-full">
                                {unreadCount} nouvelles
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Liste des notifications */}
                        <div className="max-h-96 overflow-y-auto scrollbar-thin scrollbar-thumb-gray-300 dark:scrollbar-thumb-gray-600">
                          {notifications.length > 0 ? (
                            notifications.map((n, index) => (
                              <div
                                key={n.id}
                                className={`px-6 py-4 transition-colors duration-200 hover:bg-gray-50/80 dark:hover:bg-gray-700/50 ${
                                  index !== notifications.length - 1 ? 'border-b border-gray-100 dark:border-gray-700/50' : ''
                                } ${
                                  !n.is_read ? 'bg-gradient-to-r from-blue-50/50 to-transparent dark:from-blue-900/20 dark:to-transparent border-l-2 border-blue-500' : ''
                                }`}
                              >
                                <div className="flex items-start space-x-3">
                                  {!n.is_read && (
                                    <div className="flex-shrink-0 w-2 h-2 bg-blue-500 rounded-full mt-2"></div>
                                  )}
                                  <div className="flex-1 min-w-0">
                                    <p className="text-sm text-gray-900 dark:text-gray-100 leading-relaxed">
                                      {n.content}
                                    </p>
                                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-2 flex items-center">
                                      <span className="w-1 h-1 bg-gray-400 rounded-full mr-2"></span>
                                      {new Date(n.created_at).toLocaleString('fr-FR')}
                                    </p>
                                  </div>
                                </div>
                              </div>
                            ))
                          ) : (
                            <div className="px-6 py-8 text-center">
                              <Bell size={24} className="mx-auto text-gray-400 dark:text-gray-500 mb-3" />
                              <p className="text-sm text-gray-500 dark:text-gray-400">
                                Aucune notification
                              </p>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Profile dropdown */}
              <div className="relative" data-dropdown>
                <button
                  onClick={() => setIsProfileOpen(!isProfileOpen)}
                  className="group flex items-center space-x-3 max-w-xs p-1.5 bg-gray-50/80 dark:bg-gray-800/80 rounded-xl hover:bg-gray-100/80 dark:hover:bg-gray-700/80 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:bg-blue-50 dark:focus:bg-blue-900/20 transition-all duration-200"
                >
                  <div className="relative">
                    <Avatar src={user.avatar} name={user.name} size="sm" />
                    <div className="absolute -inset-0.5 bg-gradient-to-r from-blue-500 to-purple-500 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-300 -z-10"></div>
                  </div>
                  <div className="hidden sm:block text-left">
                    <p className="text-sm font-medium text-gray-900 dark:text-white truncate max-w-24">
                      {user.name}
                    </p>
                    <p className="text-xs text-blue-600 dark:text-blue-400 font-medium">
                      {roleToText[user.role]}
                    </p>
                  </div>
                </button>

                {/* Dropdown profile */}
                {isProfileOpen && (
                  <>
                    <div className="fixed inset-0 bg-black/20 dark:bg-black/40 backdrop-blur-sm z-40 md:hidden" />
                    <div className="absolute right-0 mt-3 w-64 max-w-[calc(100vw-2rem)] origin-top-right transform transition-all duration-200 ease-out scale-100 opacity-100 z-50 mr-0 sm:mr-0">
                      <div className="rounded-2xl shadow-xl bg-white/95 dark:bg-gray-800/95 backdrop-blur-md ring-1 ring-black/5 dark:ring-white/10 border border-gray-200/50 dark:border-gray-700/50 mx-4 sm:mx-0 overflow-hidden">
                        {/* Header profil */}
                        <div className="px-6 py-4 bg-gradient-to-r from-blue-50/50 to-purple-50/50 dark:from-blue-900/20 dark:to-purple-900/20 border-b border-gray-200/50 dark:border-gray-700/50">
                          <div className="flex items-center space-x-3">
                            <div className="relative">
                              <Avatar src={user.avatar} name={user.name} size="md" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-semibold text-gray-900 dark:text-white truncate">
                                {user.name}
                              </p>
                              <p className="text-xs text-gray-600 dark:text-gray-400 truncate">
                                {user.email}
                              </p>
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 dark:bg-blue-900/50 text-blue-800 dark:text-blue-200 mt-1">
                                {roleToText[user.role]}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Menu items */}
                        <div className="py-2">
                          <Link
                            to="/profile"
                            onClick={() => setIsProfileOpen(false)}
                            className="group flex items-center px-6 py-3 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50/80 dark:hover:bg-gray-700/50 hover:text-gray-900 dark:hover:text-white transition-all duration-200"
                          >
                            <User size={16} className="mr-3 text-gray-400 group-hover:text-blue-500 transition-colors duration-200" />
                            <span>{t("common.profile")}</span>
                          </Link>
                          <Link
                            to="/settings"
                            onClick={() => setIsProfileOpen(false)}
                            className="group flex items-center px-6 py-3 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50/80 dark:hover:bg-gray-700/50 hover:text-gray-900 dark:hover:text-white transition-all duration-200"
                          >
                            <Settings size={16} className="mr-3 text-gray-400 group-hover:text-blue-500 transition-colors duration-200" />
                            <span>{t("common.settings")}</span>
                          </Link>
                          <hr className="my-2 border-gray-200/50 dark:border-gray-700/50" />
                          <button
                            onClick={() => {
                              logout();
                              setIsProfileOpen(false);
                            }}
                            className="group flex items-center w-full px-6 py-3 text-sm text-gray-700 dark:text-gray-300 hover:bg-red-50/80 dark:hover:bg-red-900/20 hover:text-red-600 dark:hover:text-red-400 transition-all duration-200"
                          >
                            <LogOut size={16} className="mr-3 text-gray-400 group-hover:text-red-500 transition-colors duration-200" />
                            <span>{t("common.logout")}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </nav>
      
      {/* Custom scrollbar styles */}
      <style jsx>{`
        .scrollbar-thin::-webkit-scrollbar {
          width: 4px;
        }
        .scrollbar-thin::-webkit-scrollbar-track {
          background: transparent;
        }
        .scrollbar-thumb-gray-300::-webkit-scrollbar-thumb {
          background-color: rgb(209 213 219);
          border-radius: 2px;
        }
        .scrollbar-thumb-gray-600::-webkit-scrollbar-thumb {
          background-color: rgb(75 85 99);
          border-radius: 2px;
        }
        .scrollbar-thin::-webkit-scrollbar-thumb:hover {
          background-color: rgb(156 163 175);
        }
        .dark .scrollbar-thin::-webkit-scrollbar-thumb:hover {
          background-color: rgb(107 114 128);
        }
      `}</style>
    </header>
  );
};

export default Navbar;