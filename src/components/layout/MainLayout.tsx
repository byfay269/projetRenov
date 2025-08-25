import React, { useState, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Navbar from './Navbar';
import Sidebar from './Sidebar';
import { useAuth } from '../../context/AuthContext';
import { Camera, Wrench } from 'lucide-react';

const MainLayout: React.FC = () => {
  const { isAuthenticated, user } = useAuth();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(() => {
    const savedMode = localStorage.getItem('darkMode');
    return savedMode === 'true' || (savedMode === null && window.matchMedia('(prefers-color-scheme: dark)').matches);
  });
  const [isMobileDevice, setIsMobileDevice] = useState(false);

  const location = useLocation();

  const toggleSidebar = () => {
    setIsSidebarOpen(!isSidebarOpen);
  };

  const toggleDarkMode = () => {
    setIsDarkMode(!isDarkMode);
  };

  useEffect(() => {
    const checkMobileDevice = () => {
      const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
      const isSmallScreen = window.innerWidth <= 1024;
      const isMobile = isTouchDevice && (isSmallScreen || window.innerWidth <= 1366);
      setIsMobileDevice(isMobile);

      if (isMobile) {
        document.body.classList.add('force-mobile');
      } else {
        document.body.classList.remove('force-mobile');
      }
    };

    checkMobileDevice();
    window.addEventListener('resize', checkMobileDevice);

    return () => window.removeEventListener('resize', checkMobileDevice);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const sidebar = document.getElementById('sidebar');
      const navbarToggle = document.getElementById('navbar-toggle');
      if (
        sidebar &&
        navbarToggle &&
        !sidebar.contains(event.target as Node) &&
        !navbarToggle.contains(event.target as Node) &&
        window.innerWidth < 768
      ) {
        setIsSidebarOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (window.innerWidth < 768) {
      setIsSidebarOpen(false);
    }
  }, [location.pathname]);

  useEffect(() => {
    localStorage.setItem('darkMode', isDarkMode.toString());
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  const showMobileNav = isAuthenticated && user?.role === 'technician';

  return (
    <div className="min-h-screen flex flex-col bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100">
      <Navbar
        toggleSidebar={toggleSidebar}
        isSidebarOpen={isSidebarOpen}
        toggleDarkMode={toggleDarkMode}
        isDarkMode={isDarkMode}
      />

      {isAuthenticated && (
        <Sidebar
          isOpen={isSidebarOpen}
          onClose={() => setIsSidebarOpen(false)}
        />
      )}

      <main
        className={`flex-1 transition-all duration-300 pt-16 ${
          isAuthenticated ? (isSidebarOpen ? 'md:ml-64' : 'ml-0') : ''
        } ${showMobileNav ? 'pb-16' : ''}`}
      >
        <div className="container mx-auto px-2 sm:px-4 py-4 sm:py-6 max-w-7xl">
          <Outlet />
        </div>
      </main>

      {/* Mobile Bottom Navigation for Technicians */}
      {showMobileNav && (
        <nav className="fixed bottom-0 left-0 right-0 bg-white dark:bg-gray-900 border-t border-gray-200 dark:border-gray-800 md:hidden safe-area-bottom">
          <div className="grid grid-cols-2 h-16">
            <button
              onClick={() => location.pathname !== '/interventions' && (window.location.href = '/interventions')}
              className={`flex flex-col items-center justify-center ${
                location.pathname === '/interventions'
                  ? 'text-blue-600 dark:text-blue-400'
                  : 'text-gray-600 dark:text-gray-400'
              }`}
            >
              <Wrench size={20} />
              <span className="text-xs mt-1">Interventions</span>
            </button>

            <button
              onClick={() => location.pathname !== '/documents' && (window.location.href = '/documents')}
              className={`flex flex-col items-center justify-center ${
                location.pathname === '/documents'
                  ? 'text-blue-600 dark:text-blue-400'
                  : 'text-gray-600 dark:text-gray-400'
              }`}
            >
              <Camera size={20} />
              <span className="text-xs mt-1">Photos</span>
            </button>
          </div>
        </nav>
      )}
    </div>
  );
};

export default MainLayout;
