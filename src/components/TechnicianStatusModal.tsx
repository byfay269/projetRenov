// components/TechnicianStatusModal.tsx
import React, { useState } from 'react';
import { X, CheckCircle2, Clock, AlertCircle, Save } from 'lucide-react';
import Button from './ui/Button';

interface StatusUpdateModalProps {
  isOpen: boolean;
  onClose: () => void;
  technician: {
    id: string;
    first_name: string;
    last_name: string;
    status: 'available' | 'busy' | 'offline';
    current_task?: string;
  };
  onUpdateStatus: (technicianId: string, status: 'available' | 'busy' | 'offline', task?: string) => Promise<{ success: boolean; error?: string }>;
}

const TechnicianStatusModal: React.FC<StatusUpdateModalProps> = ({
  isOpen,
  onClose,
  technician,
  onUpdateStatus
}) => {
  const [selectedStatus, setSelectedStatus] = useState(technician.status);
  const [taskDescription, setTaskDescription] = useState(technician.current_task || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const statusOptions = [
    {
      value: 'available',
      label: 'Disponible',
      icon: CheckCircle2,
      color: 'text-green-600',
      bgColor: 'bg-green-100 border-green-300',
      description: 'Prêt à recevoir de nouvelles missions'
    },
    {
      value: 'busy',
      label: 'En intervention',
      icon: Clock,
      color: 'text-orange-600',
      bgColor: 'bg-orange-100 border-orange-300',
      description: 'Actuellement sur une mission'
    },
    {
      value: 'offline',
      label: 'Hors ligne',
      icon: AlertCircle,
      color: 'text-gray-600',
      bgColor: 'bg-gray-100 border-gray-300',
      description: 'Indisponible ou hors service'
    }
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const result = await onUpdateStatus(
        technician.id, 
        selectedStatus as 'available' | 'busy' | 'offline',
        selectedStatus === 'busy' ? taskDescription : undefined
      );

      if (result.success) {
        onClose();
      } else {
        setError(result.error || 'Erreur lors de la mise à jour');
      }
    } catch (err) {
      setError('Erreur inattendue');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl max-w-md w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-700">
          <div>
            <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
              Changer le statut
            </h2>
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
              {technician.first_name} {technician.last_name}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors duration-200"
          >
            <X size={20} />
          </button>
        </div>

        {/* Content */}
        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {error && (
            <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 p-3 rounded-lg">
              {error}
            </div>
          )}

          {/* Status Options */}
          <div className="space-y-3">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
              Nouveau statut
            </label>
            {statusOptions.map((option) => {
              const Icon = option.icon;
              const isSelected = selectedStatus === option.value;
              
              return (
                <label
                  key={option.value}
                  className={`flex items-center p-4 border-2 rounded-xl cursor-pointer transition-all duration-200 ${
                    isSelected 
                      ? `${option.bgColor} border-current` 
                      : 'border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700'
                  }`}
                >
                  <input
                    type="radio"
                    name="status"
                    value={option.value}
                    checked={isSelected}
                    onChange={(e) => setSelectedStatus(e.target.value)}
                    className="sr-only"
                  />
                  <Icon 
                    size={20} 
                    className={`mr-3 ${isSelected ? option.color : 'text-gray-400'}`} 
                  />
                  <div className="flex-1">
                    <div className={`font-medium ${isSelected ? option.color : 'text-gray-900 dark:text-white'}`}>
                      {option.label}
                    </div>
                    <div className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                      {option.description}
                    </div>
                  </div>
                </label>
              );
            })}
          </div>

          {/* Task Description (only for 'busy' status) */}
          {selectedStatus === 'busy' && (
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                Description de la mission (optionnel)
              </label>
              <textarea
                value={taskDescription}
                onChange={(e) => setTaskDescription(e.target.value)}
                placeholder="Ex: Intervention chez client ABC, réparation fibre optique..."
                className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-700 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 dark:focus:border-blue-400 transition-all duration-200 resize-none"
                rows={3}
                maxLength={200}
              />
              <div className="text-xs text-gray-500 dark:text-gray-400 text-right">
                {taskDescription.length}/200
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex justify-end space-x-3 pt-4 border-t border-gray-200 dark:border-gray-700">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={loading}
            >
              Annuler
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={loading}
              className="bg-blue-600 hover:bg-blue-700"
            >
              <Save size={16} className="mr-2" />
              Mettre à jour
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default TechnicianStatusModal;