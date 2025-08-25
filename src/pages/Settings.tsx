import React from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import Button from '../components/ui/Button';
import { Bell, Moon, Globe, Lock, Palette, Shield, Languages } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useTranslation } from 'react-i18next';

const Settings: React.FC = () => {
  const { isDarkMode, toggleDarkMode } = useTheme();
  const { t, i18n } = useTranslation();

  const handleLanguageChange = (lang: string) => {
    i18n.changeLanguage(lang);
  };

  const ToggleSwitch = ({ checked, onChange, disabled = false }: { 
    checked: boolean; 
    onChange: () => void; 
    disabled?: boolean;
  }) => (
    <button
      onClick={onChange}
      disabled={disabled}
      className={`
        relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 dark:focus:ring-offset-gray-900
        ${checked 
          ? 'bg-blue-600 hover:bg-blue-700' 
          : 'bg-gray-200 hover:bg-gray-300 dark:bg-gray-700 dark:hover:bg-gray-600'
        }
        ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
      `}
    >
      <span
        className={`
          inline-block h-4 w-4 transform rounded-full bg-white transition-transform duration-200 ease-in-out shadow-sm
          ${checked ? 'translate-x-6' : 'translate-x-1'}
        `}
      />
    </button>
  );

  const SettingGroup = ({ 
    icon, 
    title, 
    children 
  }: { 
    icon: React.ReactNode; 
    title: string; 
    children: React.ReactNode;
  }) => (
    <Card className="overflow-hidden border-0 shadow-sm bg-white/50 dark:bg-gray-800/50 backdrop-blur-sm">
      <CardHeader className="pb-4 border-b border-gray-100 dark:border-gray-700">
        <CardTitle className="flex items-center gap-3 text-lg font-semibold text-gray-900 dark:text-gray-100">
          <div className="p-2 rounded-lg bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400">
            {icon}
          </div>
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-6">
        {children}
      </CardContent>
    </Card>
  );

  const SettingItem = ({ 
    label, 
    description, 
    children 
  }: { 
    label: string; 
    description: string; 
    children: React.ReactNode;
  }) => (
    <div className="flex items-center justify-between py-4 first:pt-0 last:pb-0">
      <div className="flex-1 pr-4">
        <h3 className="text-sm font-medium text-gray-900 dark:text-gray-100 mb-1">
          {label}
        </h3>
        <p className="text-sm text-gray-500 dark:text-gray-400 leading-relaxed">
          {description}
        </p>
      </div>
      <div className="flex-shrink-0">
        {children}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800 p-6">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100 mb-2">
            {t('common.settings')}
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            Personnalisez votre expérience et gérez vos préférences
          </p>
        </div>

        <div className="space-y-6">
          {/* Apparence */}
          <SettingGroup
            icon={<Palette size={20} />}
            title={t('settings.appearance')}
          >
            <SettingItem
              label={t('settings.dark_mode')}
              description={isDarkMode ? 'Désactiver le thème sombre' : 'Activer le thème sombre'}
            >
              <ToggleSwitch 
                checked={isDarkMode} 
                onChange={toggleDarkMode} 
              />
            </SettingItem>
          </SettingGroup>

          {/* Langue */}
          <SettingGroup
            icon={<Languages size={20} />}
            title={t('settings.language')}
          >
            <div className="py-4">
              <label className="block text-sm font-medium text-gray-900 dark:text-gray-100 mb-3">
                Langue de l'interface
              </label>
              <div className="relative">
                <Globe size={16} className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
                <select
                  className="w-full pl-10 pr-4 py-3 border border-gray-200 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                  value={i18n.language}
                  onChange={(e) => handleLanguageChange(e.target.value)}
                >
                  <option value="fr">Français</option>
                  <option value="en">English</option>
                </select>
              </div>
            </div>
          </SettingGroup>

          {/* Notifications */}
          <SettingGroup
            icon={<Bell size={20} />}
            title={t('settings.notifications')}
          >
            <div className="divide-y divide-gray-100 dark:divide-gray-700">
              <SettingItem
                label={t('settings.email_notifications')}
                description="Recevoir des notifications importantes par email"
              >
                <ToggleSwitch 
                  checked={true} 
                  onChange={() => {}} 
                />
              </SettingItem>
              
              <SettingItem
                label={t('settings.push_notifications')}
                description="Recevoir des notifications en temps réel dans le navigateur"
              >
                <ToggleSwitch 
                  checked={true} 
                  onChange={() => {}} 
                />
              </SettingItem>
            </div>
          </SettingGroup>

          {/* Sécurité */}
          <SettingGroup
            icon={<Shield size={20} />}
            title={t('settings.security')}
          >
            <SettingItem
              label={t('settings.sessions')}
              description="Visualisez et gérez vos sessions actives sur tous vos appareils"
            >
              <Button 
                variant="outline" 
                icon={<Lock size={16} />}
                className="bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 border-gray-200 dark:border-gray-600"
              >
                {t('settings.manage_sessions')}
              </Button>
            </SettingItem>
          </SettingGroup>
        </div>

        {/* Footer */}
        <div className="mt-12 pt-8 border-t border-gray-200 dark:border-gray-700">
          <p className="text-center text-sm text-gray-500 dark:text-gray-400">
            Vos paramètres sont automatiquement sauvegardés
          </p>
        </div>
      </div>
    </div>
  );
};

export default Settings;