import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import Button from '../components/ui/Button';
import { ArrowLeft, Download, CheckCircle, Eye } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import InterventionModal from '../components/interventions/InterventionModal';

interface Intervention {
  id: string;
  title: string;
  description: string;
  status: string;
  client_name: string;
  client_phone: string | null;
  location: string;
  technician: {
    first_name: string;
    last_name: string;
  } | null;
  manager: {
    first_name: string;
    last_name: string;
  };
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
  photos: Array<{
    id: string;
    storage_path: string;
    caption: string | null;
    created_at: string;
  }>;
  technician_id?: string;
  notes?: string;
}

const InterventionDetails: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [intervention, setIntervention] = useState<Intervention | null>(null);
  const [documents, setDocuments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [downloading, setDownloading] = useState(false);
  const [note, setNote] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [closing, setClosing] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    fetchIntervention();
    fetchDocuments();
  }, [id]);

  const fetchIntervention = async () => {
    if (!id) return;

    try {
      const { data, error } = await supabase
        .from('interventions')
        .select(`
          *,
          technician:profiles!interventions_technician_id_fkey(first_name, last_name),
          manager:profiles!interventions_manager_id_fkey(first_name, last_name),
          photos(*)
        `)
        .eq('id', id)
        .single();

      if (error) throw error;
      setIntervention(data);
      setNote(data?.notes || '');
    } catch (err) {
   //   console.error('Error fetching intervention:', err);
      setError("Erreur lors du chargement de l'intervention");
    } finally {
      setLoading(false);
    }
  };

  const fetchDocuments = async () => {
    if (!id) return;

    try {
      const { data, error } = await supabase
        .from('documents')
        .select('id, name, storage_path, type')
        .eq('intervention_id', id);

      if (error) throw error;
      setDocuments(data);
    } catch (err) {
   //   console.error('Erreur chargement documents intervention :', err);
      setError("Erreur lors du chargement des documents");
    }
  };

  const handleDownload = async () => {
    if (!intervention) return;

    try {
      setDownloading(true);
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('Non authentifié');

      const functionUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/export-intervention`;
      const response = await fetch(functionUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ id: intervention.id }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Erreur lors du téléchargement');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `intervention-${intervention.id}.xlsx`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err) {
    //  console.error('Error downloading intervention:', err);
      setError(err instanceof Error ? err.message : 'Erreur lors du téléchargement du rapport');
    } finally {
      setDownloading(false);
    }
  };

  const handleNoteSave = async () => {
    if (!intervention) return;
    setSavingNote(true);
    try {
      const { error } = await supabase
        .from('interventions')
        .update({ notes: note })
        .eq('id', intervention.id);

      if (error) throw error;
      await fetchIntervention();
    } catch (err) {
    //  console.error('Error saving note:', err);
      setError("Erreur lors de la sauvegarde des notes");
    } finally {
      setSavingNote(false);
    }
  };

  const handleCloseIntervention = async () => {
    if (!intervention) return;
    setClosing(true);
    try {
      const { error } = await supabase
        .from('interventions')
        .update({ status: 'completed', completed_at: new Date().toISOString() })
        .eq('id', intervention.id);

      if (error) throw error;
      await fetchIntervention();
    } catch (err) {
     // console.error('Error closing intervention:', err);
      setError("Erreur lors de la clôture de l'intervention");
    } finally {
      setClosing(false);
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center min-h-[400px]">
      <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
    </div>;
  }

  if (error || !intervention) {
    return <div className="text-center py-12">
      <p className="text-red-600 dark:text-red-400">{error || 'Intervention non trouvée'}</p>
      <Button variant="outline" onClick={() => navigate('/interventions')} icon={<ArrowLeft size={18} />} className="mt-4">
        Retour aux interventions
      </Button>
    </div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex items-center gap-4">
          <Button variant="outline" onClick={() => navigate('/interventions')} icon={<ArrowLeft size={18} />}>
            Retour
          </Button>
          <h1 className="text-2xl font-bold">{intervention.title}</h1>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <Button variant="outline" onClick={handleDownload} icon={<Download size={18} />} isLoading={downloading}>
            Télécharger le rapport
          </Button>
          <Button variant="outline" onClick={() => setModalOpen(true)} icon={<Eye size={18} />}>
            Voir les photos du manager
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader><CardTitle>Informations</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <p className="text-gray-600 dark:text-gray-400">{intervention.description}</p>

              <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
                <h3 className="font-medium mb-2">Notes</h3>
                <textarea
                  className="w-full p-2 border border-gray-300 rounded-md dark:border-gray-700 dark:bg-gray-800"
                  rows={4}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  disabled={intervention.status === 'completed'}
                />
                <Button
                  variant="primary"
                  onClick={handleNoteSave}
                  isLoading={savingNote}
                  disabled={intervention.status === 'completed'}
                  className="mt-2"
                >
                  Sauvegarder les notes
                </Button>
              </div>

              {documents.length > 0 && (
                <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
                  <h3 className="font-medium mb-2">📎 Documents liés</h3>
                  <ul className="text-sm space-y-1">
                    {documents.map((doc) => (
                      <li key={doc.id}>
                        <a
                          href={`https://uemwlwiwhxqvjwibevbi.supabase.co/storage/v1/object/public/intervention-assets/${doc.storage_path}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-600 underline"
                        >
                          {doc.name}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {user?.id === intervention.technician_id && intervention.status !== 'completed' && (
                <div className="pt-4">
                  <Button
                    variant="outline"
                    icon={<CheckCircle size={18} />}
                    onClick={handleCloseIntervention}
                    isLoading={closing}
                  >
                    Clôturer l'intervention
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {intervention && (
        <InterventionModal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          interventionId={intervention.id}
        />
      )}
    </div>
  );
};

export default InterventionDetails;
