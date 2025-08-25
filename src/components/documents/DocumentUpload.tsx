import React, { useState, useEffect } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '../ui/Card';
import Button from '../ui/Button';
import { Upload, X, File } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';

interface DocumentUploadProps {
  interventionId?: string;
  onClose: () => void;
  onUpload: (urls: string[]) => void;
}

interface Technician {
  id: string;
  first_name: string;
  last_name: string;
}

const DocumentUpload: React.FC<DocumentUploadProps> = ({ interventionId, onClose, onUpload }) => {
  const { user } = useAuth();
  const [files, setFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [technicians, setTechnicians] = useState<Technician[]>([]);
  const [assignedTo, setAssignedTo] = useState<string>('');

  useEffect(() => {
    const fetchTechnicians = async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, first_name, last_name')
        .eq('role', 'technician');
      if (!error && data) setTechnicians(data);
    };
    fetchTechnicians();
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) setFiles(Array.from(e.target.files));
  };

  const handleUpload = async () => {
    if (!files.length || !user) return;
    setUploading(true);
    setError('');

    try {
      const uploadedUrls: string[] = [];

      for (const file of files) {
        const filePath = `${user.id}/${interventionId || 'manual'}/${Date.now()}-${file.name}`;

        // CORRECTION: Utiliser le bon bucket 'intervention-assets'
        const { error: uploadError } = await supabase.storage
          .from('intervention-assets')
          .upload(filePath, file);

        if (uploadError) throw uploadError;

        // CORRECTION: Utiliser le même bucket pour générer l'URL
        const { data: { publicUrl } } = supabase.storage
          .from('intervention-assets')
          .getPublicUrl(filePath);

        const insertData = {
          type: 'photo',
          name: file.name,
          storage_path: filePath,
          file_type: file.type,
          file_size: file.size,
          intervention_id: !interventionId || interventionId === 'manual-doc-upload' ? null : interventionId,
          uploaded_by: user.id,
          assigned_to: assignedTo || null
        };

        const { error: dbError } = await supabase.from('documents').insert([insertData]);
        if (dbError) throw dbError;

        uploadedUrls.push(publicUrl);
      }

      onUpload(uploadedUrls);
      onClose();
    } catch (err) {
      console.error('Error uploading documents:', err);
      setError(err instanceof Error ? err.message : "Erreur lors de l'upload");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <Card className="w-full max-w-lg">
        <CardHeader className="flex justify-between items-center">
          <CardTitle>Ajouter des documents</CardTitle>
          <Button variant="outline" size="sm" className="!p-2" onClick={onClose}>
            <X size={16} />
          </Button>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {error && <div className="text-red-500 text-sm">{error}</div>}

            <div>
              <label className="block text-sm mb-1">Assigner à un technicien</label>
              <select
                value={assignedTo}
                onChange={(e) => setAssignedTo(e.target.value)}
                className="w-full p-2 border rounded-md dark:bg-gray-800"
              >
                <option value="">Aucun</option>
                {technicians.map((t) => (
                  <option key={t.id} value={t.id}>{t.first_name} {t.last_name}</option>
                ))}
              </select>
            </div>

            <div className="border-2 border-dashed p-6 text-center rounded-md">
              <input
                type="file"
                multiple
                onChange={handleFileChange}
                className="hidden"
                id="file-upload"
              />
              <label htmlFor="file-upload" className="cursor-pointer text-sm text-blue-500">
                Cliquez pour ajouter des fichiers
              </label>
            </div>

            {files.length > 0 && (
              <div className="space-y-1">
                <h3 className="text-sm font-medium">Fichiers :</h3>
                {files.map((file, i) => (
                  <div key={i} className="text-sm">{file.name}</div>
                ))}
              </div>
            )}

            <div className="flex gap-2 pt-4">
              <Button variant="outline" onClick={onClose}>Annuler</Button>
              <Button
                variant="primary"
                onClick={handleUpload}
                isLoading={uploading}
                disabled={files.length === 0}
                icon={<Upload size={16} />}
              >
                Télécharger
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default DocumentUpload;