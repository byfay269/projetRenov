import React, { useEffect, useState } from 'react';
import { Dialog } from '@headlessui/react';
import { X } from 'lucide-react';
import { supabase } from '../../lib/supabase';

interface InterventionModalProps {
  intervention: {
    id: string;
    title: string;
  };
  isOpen: boolean;
  onClose: () => void;
}

interface AdminImage {
  id: string;
  storage_path: string;
  created_at: string;
}

const InterventionModal: React.FC<InterventionModalProps> = ({ intervention, isOpen, onClose }) => {
  const [images, setImages] = useState<AdminImage[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isOpen) fetchImages();
  }, [isOpen]);

  const fetchImages = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('documents')
      .select('*')
      .eq('intervention_id', intervention.id)
      .eq('file_type', 'admin_image');

    if (!error && data) {
      setImages(data);
    }
    setLoading(false);
  };

  return (
    <Dialog open={isOpen} onClose={onClose} className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <Dialog.Overlay className="fixed inset-0 bg-black bg-opacity-50" />
      <div className="relative bg-white dark:bg-gray-900 p-6 rounded-lg max-w-2xl w-full z-50 overflow-auto max-h-[90vh]">
        <div className="flex justify-between items-center mb-4">
          <Dialog.Title className="text-xl font-bold">Photos ajoutées par le manager</Dialog.Title>
          <button onClick={onClose} className="text-gray-500 hover:text-red-600">
            <X size={20} />
          </button>
        </div>

        {loading ? (
          <div className="text-center py-8 text-sm text-gray-500">Chargement...</div>
        ) : images.length === 0 ? (
          <div className="text-center py-8 text-sm text-gray-500">Aucune image disponible</div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {images.map((img) => (
              <div key={img.id} className="aspect-square overflow-hidden rounded-md border">
                <img
                  src={img.storage_path}
                  alt="admin image"
                  className="w-full h-full object-cover"
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </Dialog>
  );
};

export default InterventionModal;
