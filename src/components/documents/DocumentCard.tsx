import { File as FileIcon } from 'lucide-react';
import React from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { Document } from '../../types';
import { Card, CardContent } from '../ui/Card';
import { FileText, Image, FileSpreadsheet, File, Trash2 } from 'lucide-react';
import { getUser } from '../../data/mockData';

interface DocumentCardProps {
  document: Document;
  onDeleted?: (id: string) => void;
}

const DocumentCard: React.FC<DocumentCardProps> = ({ document, onDeleted }) => {
  const { user } = useAuth();
  const uploader = getUser(document.uploaded_by); // corrige ici si ton champ s'appelle uploaded_by

  const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString('fr-FR', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const getDocumentIcon = () => {
    switch (document.type) {
      case 'photo':
        return <Image className="h-10 w-10 text-blue-600 dark:text-blue-400" />;
      case 'report':
        return <FileText className="h-10 w-10 text-green-600 dark:text-green-400" />;
      case 'invoice':
        return <FileSpreadsheet className="h-10 w-10 text-amber-600 dark:text-amber-400" />;
      default:
        return <File className="h-10 w-10 text-gray-600 dark:text-gray-400" />;
    }
  };

  const handleDelete = async () => {
    const confirm = window.confirm('Supprimer ce document ?');
    if (!confirm) return;

    try {
      const { error: storageError } = await supabase.storage
        .from('documents')
        .remove([document.storage_path]);
      if (storageError) throw storageError;

      const { error: dbError } = await supabase
        .from('documents')
        .delete()
        .eq('id', document.id);
      if (dbError) throw dbError;

      if (onDeleted) onDeleted(document.id);
    } catch (err) {
      console.error('Erreur suppression document :', err);
      alert('Erreur lors de la suppression');
    }
  };

  return (
    <Card className="h-full hover:shadow-lg overflow-hidden">
      {document.type === 'photo' && document.url ? (
        <div className="relative h-40 w-full overflow-hidden bg-gray-100 dark:bg-gray-800">
          <img
            src={`https://uemwlwiwhxqvjwibevbi.supabase.co/storage/v1/object/public/documents/${document.storage_path || document.name}`}
            alt={document.name}
            className="w-full h-full object-cover"
          />
          <div className="absolute top-2 right-2 bg-black bg-opacity-50 text-white px-2 py-1 rounded-md text-xs capitalize">
            {document.type}
          </div>
        </div>
      ) : (
        <div className="h-40 w-full flex items-center justify-center bg-gray-100 dark:bg-gray-800">
          {getDocumentIcon()}
        </div>
      )}

      <CardContent className="p-4">
        <h3 className="text-lg font-medium mb-1 line-clamp-1">{document.name}</h3>

        {document.description && (
          <p className="text-sm text-gray-600 dark:text-gray-400 mb-2 line-clamp-2">
            {document.description}
          </p>
        )}

        <div className="flex justify-between items-center text-sm text-gray-500 dark:text-gray-400 mt-2">
          <div>{uploader ? `Par ${uploader.name}` : 'Uploader inconnu'}</div>
          <div>{formatDate(document.uploaded_at)}</div>
        </div>

        {(user?.role === 'admin' || user?.role === 'manager') && (
          <button
            onClick={handleDelete}
            className="mt-3 text-sm text-red-600 dark:text-red-400 hover:underline flex items-center gap-1"
          >
            <Trash2 size={14} /> Supprimer
          </button>
        )}
      </CardContent>
    </Card>
  );
};

export default DocumentCard;
