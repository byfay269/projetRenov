import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { UserRole } from '../../types';
import { 
  Home, 
  Clipboard, 
  FileImage, 
  Users, 
  Settings, 
  BarChart, 
  PenTool as Tool, 
  User, 
  Wrench,
  ChevronRight,
  Tags, // Nouvelle icône pour les spécialisations
  Receipt, // Pour FIBMESCAN
  ExternalLink, // Pour indiquer le lien externe
  ScanLine // Alternative pour FIBMESCAN
} from 'lucide-react';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

interface NavItemProps {
  to: string;
  icon: React.ReactNode;
  label: string;
  end?: boolean;
  badge?: string;
  external?: boolean;
}

const NavItem: React.FC<NavItemProps> = ({ to, icon, label, end = false, badge, external = false }) => {
  // Si c'est un lien externe, on utilise un <a> au lieu de NavLink
  if (external) {
    return (
      <a
        href={to}
        target="_blank"
        rel="noopener noreferrer"
        className="group relative flex items-center px-3 py-2.5 text-sm font-medium rounded-lg transition-all duration-200 text-gray-700 hover:bg-gradient-to-r hover:from-emerald-500 hover:to-emerald-600 hover:text-white hover:shadow-lg hover:shadow-emerald-500/25 dark:text-gray-300 dark:hover:bg-gradient-to-r dark:hover:from-emerald-600 dark:hover:to-emerald-700"
      >
        <span className="mr-3 h-5 w-5 transition-transform duration-200 group-hover:scale-110">
          {icon}
        </span>
        <span className="flex-1">{label}</span>
        {badge && (
          <span className="ml-2 px-2 py-0.5 text-xs font-medium rounded-full bg-emerald-100 text-emerald-600 group-hover:bg-white/20 group-hover:text-white dark:bg-emerald-900/30 dark:text-emerald-400">
            {badge}
          </span>
        )}
        <ExternalLink className="ml-2 h-3 w-3 opacity-60 group-hover:opacity-100 transition-opacity duration-200" />
      </a>
    );
  }

  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        `group relative flex items-center px-3 py-2.5 text-sm font-medium rounded-lg transition-all duration-200 ${
          isActive
            ? 'bg-gradient-to-r from-blue-500 to-blue-600 text-white shadow-lg shadow-blue-500/25'
            : 'text-gray-700 hover:bg-gray-50 hover:text-gray-900 dark:text-gray-300 dark:hover:bg-gray-800/50 dark:hover:text-gray-100'
        }`
      }
    >
      {({ isActive }) => (
        <>
          <span className={`mr-3 h-5 w-5 transition-transform duration-200 ${isActive ? 'scale-110' : 'group-hover:scale-105'}`}>
            {icon}
          </span>
          <span className="flex-1">{label}</span>
          {badge && (
            <span className={`ml-2 px-2 py-0.5 text-xs font-medium rounded-full ${
              isActive 
                ? 'bg-white/20 text-white' 
                : 'bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400'
            }`}>
              {badge}
            </span>
          )}
          {!isActive && (
            <ChevronRight className="ml-2 h-4 w-4 opacity-0 group-hover:opacity-50 transition-opacity duration-200" />
          )}
        </>
      )}
    </NavLink>
  );
};

const SidebarSection: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => {
  return (
    <div className="space-y-1">
      <h3 className="px-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">
        {title}
      </h3>
      {children}
    </div>
  );
};

const Sidebar: React.FC<SidebarProps> = ({ isOpen, onClose }) => {
  const { user } = useAuth();

  if (!user) return null;

  const isManager = user.role === UserRole.MANAGER;
  const isAdmin = user.role === UserRole.ADMIN;
  const canManage = isManager || isAdmin;

  return (
    <>
      {/* Overlay pour mobile */}
      {isOpen && (
        <div 
          className="fixed inset-0 z-10 bg-gray-900/50 backdrop-blur-sm md:hidden"
          onClick={onClose}
        />
      )}
      
      <aside
        id="sidebar"
        className={`fixed inset-y-0 left-0 z-20 w-72 transform bg-white/95 dark:bg-gray-900/95 backdrop-blur-xl border-r border-gray-200/50 dark:border-gray-800/50 transition-all duration-300 ease-out ${
          isOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
        } md:translate-x-0 md:pt-16 md:shadow-none`}
      >
        <div className="h-full flex flex-col">
          {/* Header avec logo/titre */}
          <div className="p-4 border-b border-gray-200/50 dark:border-gray-800/50 md:hidden">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
                Menu Principal
              </h2>
              <button
                onClick={onClose}
                className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>

          {/* Navigation principale */}
          <div className="flex-1 overflow-y-auto py-4">
            <nav className="px-3 space-y-6">
              
              {/* Section principale */}
              <SidebarSection title="Principal">
                <NavItem to="/" icon={<Home />} label="Dashboard" end />
                <NavItem to="/documents" icon={<FileImage />} label="Documents" />
                <NavItem to="/interventions" icon={<Wrench />} label="Interventions" />
                <NavItem to="/messages" icon={<Clipboard />} label="Messages" />
              </SidebarSection>

              {/* Section gestion (Manager & Admin) */}
              {canManage && (
                <SidebarSection title="Gestion">
                  <NavItem to="/reports" icon={<BarChart />} label="Rapports" />
                  <NavItem to="/technicians" icon={<Tool />} label="Techniciens" />
                  <NavItem to="/specialties" icon={<Tags />} label="Spécialisations" />
                  <NavItem 
                    to="https://fibmescan.netlify.app" 
                    icon={<ScanLine />} 
                    label="FIBMESCAN" 
                    badge="Notes de frais"
                    external={true}
                  />
                </SidebarSection>
              )}

              {/* Section administration (Admin seulement) */}
              {isAdmin && (
                <SidebarSection title="Administration">
                  <NavItem to="/users" icon={<Users />} label="Utilisateurs" />
                  <NavItem to="/settings/system" icon={<Settings />} label="Système" />
                </SidebarSection>
              )}
            </nav>
          </div>

          {/* Section utilisateur (fixée en bas) */}
          <div className="border-t border-gray-200/50 dark:border-gray-800/50 p-3">
            <div className="space-y-1">
              <NavItem to="/profile" icon={<User />} label="Mon Profil" />
              <NavItem to="/settings" icon={<Settings />} label="Paramètres" />
            </div>
            
            {/* Info utilisateur */}
            <div className="mt-4 p-3 bg-gray-50 dark:bg-gray-800/50 rounded-lg">
              <div className="flex items-center">
                <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-blue-600 rounded-full flex items-center justify-center">
                  <span className="text-xs font-semibold text-white">
                    {user.firstName?.[0]}{user.lastName?.[0]}
                  </span>
                </div>
                <div className="ml-3 flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">
                    {user.firstName} {user.lastName}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 capitalize">
                    {user.role.toLowerCase()}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;