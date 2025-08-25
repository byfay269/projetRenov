import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardHeader, CardTitle, CardContent } from '../ui/Card';
import Button from '../ui/Button';
import { Save, X, UploadCloud } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { UserRole } from '../../types';

interface Technician {
  id: string;
  first_name: string;
  last_name: string;
}

interface InterventionFormProps {
  onClose: () => void;
  onSubmit: (data: any) => void;
  intervention?: {
    id: string;
    title: string;
    description: string;
    client_name: string;
    client_phone: string;
    location: string;
    technician_id: string;
    started_at?: string; // ← CHANGER 'date' en 'started_at'
    status?: string;
  };
}
const InterventionForm: React.FC<InterventionFormProps> = ({ onClose, onSubmit, intervention }) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [technicians, setTechnicians] = useState<Technician[]>([]);
  const [photos, setPhotos] = useState<File[]>([]);
const [formData, setFormData] = useState({
  title: intervention?.title || '',
  description: intervention?.description || '',
  client_name: intervention?.client_name || '',
  client_phone: intervention?.client_phone || '',
  location: intervention?.location || '',
  technician_id: intervention?.technician_id || '',
  status: intervention?.status || 'DIAG',
  started_at: intervention?.started_at ? new Date(intervention.started_at).toISOString().slice(0, 16) : '', // ← CHANGER
});
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchTechnicians = async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, first_name, last_name')
        .eq('role', 'technician');
      if (!error && data) setTechnicians(data);
    };

    if (user?.role !== UserRole.TECHNICIAN) fetchTechnicians();
  }, [user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (!user || (user.role !== UserRole.MANAGER && user.role !== UserRole.ADMIN)) {
        throw new Error("Seuls les managers ou admins peuvent créer/modifier une intervention");
      }

     const { title, description, client_name, client_phone, location, started_at, status, technician_id } = formData;
if (!title || !description || !client_name || !location || !started_at || !technician_id) {
  throw new Error("Veuillez remplir tous les champs obligatoires");
}

      // Si c'est une modification, utiliser onSubmit
 if (intervention?.id) {
  const interventionData = {
    id: intervention.id,
    title,
    description,
    client_name,
    client_phone,
    location,
    technician_id,
    status,
    started_at: new Date(started_at).toISOString(), // ← CHANGER
  };
        
        onSubmit(interventionData);
        return;
      }

      // Si c'est une création, procéder comme avant
     const { data: inserted, error: insertError } = await supabase.from('interventions').insert([{
  title,
  description,
  client_name,
  client_phone,
  location,
  technician_id,
  manager_id: user.id,
  started_at: new Date(started_at).toISOString(), // ← CHANGER
  status: status || 'DIAG'
}]).select();

      if (insertError) throw insertError;
      const newId = inserted?.[0]?.id;
      if (!newId) throw new Error("Échec de création");

      // Upload des photos visibles par les techniciens (mais non incluses dans les rapports)
      for (const file of photos) {
        const filename = `${newId}/${Date.now()}-${file.name}`;
        const { error: uploadError } = await supabase.storage.from('intervention-assets').upload(filename, file);
        if (uploadError) throw uploadError;

        await supabase.from('documents').insert({
          intervention_id: newId,
          name: filename,
          storage_path: filename,
          uploaded_by: user.id,
          type: 'admin_image',
          uploaded_at: new Date().toISOString()
        });

        console.log('📤 Insertion document :', {
          intervention_id: newId,
          filename,
          type: 'admin_image',
          uploaded_by: user?.id,
        });
      }

      navigate('/interventions');
      onClose();
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Erreur inconnue');
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setPhotos(Array.from(e.target.files));
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>{intervention ? 'Modifier l\'intervention' : 'Nouvelle intervention'}</CardTitle>
        <Button variant="outline" size="sm" className="!p-2" onClick={onClose}><X size={16} /></Button>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <div className="bg-red-100 text-red-700 p-2 rounded">{error}</div>}
          
          <input 
            type="text" 
            placeholder="Titre *" 
            value={formData.title} 
            onChange={(e) => setFormData({ ...formData, title: e.target.value })} 
            required 
            className="w-full p-2 border rounded" 
          />
          
          <textarea 
            placeholder="Description *" 
            value={formData.description} 
            onChange={(e) => setFormData({ ...formData, description: e.target.value })} 
            required 
            className="w-full p-2 border rounded" 
          />
          
          <input 
            type="text" 
            placeholder="Client *" 
            value={formData.client_name} 
            onChange={(e) => setFormData({ ...formData, client_name: e.target.value })} 
            required 
            className="w-full p-2 border rounded" 
          />
          
          <input 
            type="tel" 
            placeholder="Téléphone" 
            value={formData.client_phone} 
            onChange={(e) => setFormData({ ...formData, client_phone: e.target.value })} 
            className="w-full p-2 border rounded" 
          />
          
          <input 
            type="text" 
            placeholder="Adresse *" 
            value={formData.location} 
            onChange={(e) => setFormData({ ...formData, location: e.target.value })} 
            required 
            className="w-full p-2 border rounded" 
          />

   <div>
  <label className="block font-medium mb-1">Date et heure d'intervention *</label>
  <input 
    type="datetime-local" 
    value={formData.started_at} // ← CHANGER
    onChange={(e) => setFormData({ ...formData, started_at: e.target.value })} // ← CHANGER
    required 
    className="w-full p-2 border rounded" 
  />
</div>
          <div>
            <label className="block font-medium mb-1">Statut</label>
            <select 
              value={formData.status} 
              onChange={(e) => setFormData({ ...formData, status: e.target.value })} 
              className="w-full p-2 border rounded"
            >
              <option value="DIAG">DIAG</option>
              <option value="Stand BY">Stand BY</option>
              <option value="en cours">En cours</option>
              <option value="Clos">Clos</option>
              <option value="sans suite">Sans suite</option>
              <option value="Clos/Refus">Clos/Refus</option>
            </select>
          </div>

          <select 
            value={formData.technician_id} 
            onChange={(e) => setFormData({ ...formData, technician_id: e.target.value })} 
            required 
            className="w-full p-2 border rounded"
          >
            <option value="">Sélectionner un technicien</option>
            {technicians.map((tech) => (
              <option key={tech.id} value={tech.id}>
                {tech.first_name} {tech.last_name}
              </option>
            ))}
          </select>

          {/* Champ d'upload photo réservé aux managers/admins */}
          {user?.role !== UserRole.TECHNICIAN && !intervention?.id && (
            <div>
              <label className="block font-medium mb-1">Photos pour technicien (non incluses dans les rapports)</label>
              <input type="file" multiple accept="image/*" onChange={handleFileChange} className="block w-full border p-2 rounded" />
              {photos.length > 0 && (
                <ul className="text-sm mt-2 space-y-1 text-gray-600 dark:text-gray-300">
                  {photos.map((file, index) => (
                    <li key={index}><UploadCloud size={14} className="inline mr-1" />{file.name}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>Annuler</Button>
            <Button type="submit" variant="primary" isLoading={loading} icon={<Save size={18} />}>
              {intervention ? 'Mettre à jour' : 'Créer'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
};

export default InterventionForm;