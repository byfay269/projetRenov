import React, { useRef } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '../ui/Card';
import Button from '../ui/Button';
import { X, Check } from 'lucide-react';
import SignatureCanvas from 'react-signature-canvas';
import { supabase } from '../../lib/supabase';

interface SignatureCaptureProps {
  interventionId: string;
  onClose: () => void;
  onComplete: () => void;
}

const SignatureCapture: React.FC<SignatureCaptureProps> = ({ interventionId, onClose, onComplete }) => {
  const signatureRef = useRef<SignatureCanvas>(null);
  const [saving, setSaving] = useState(false);

  const handleClear = () => {
    if (signatureRef.current) {
      signatureRef.current.clear();
    }
  };

  const handleSave = async () => {
    if (!signatureRef.current?.isEmpty()) {
      setSaving(true);

      try {
        // Convertir la signature en base64
        const signatureData = signatureRef.current.toDataURL();
        const res = await fetch(signatureData);
        const blob = await res.blob();

        // Upload vers Supabase Storage
        const fileName = `${interventionId}/signature.png`;
        const { data, error } = await supabase.storage
          .from('signatures')
          .upload(fileName, blob);

        if (error) throw error;

        // Récupérer l'URL publique
        const { data: { publicUrl } } = supabase.storage
          .from('signatures')
          .getPublicUrl(fileName);

        // Mettre à jour l'intervention
        const { error: updateError } = await supabase
          .from('interventions')
          .update({
            status: 'completed',
            completed_at: new Date().toISOString(),
            signature_url: publicUrl
          })
          .eq('id', interventionId);

        if (updateError) throw updateError;

        onComplete();
      } catch (err) {
        console.error('Erreur lors de la sauvegarde:', err);
      } finally {
        setSaving(false);
      }
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-end md:items-center justify-center p-0 md:p-4 z-50">
      <Card className="w-full md:max-w-lg rounded-b-none md:rounded-lg">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Signature du client</CardTitle>
          <Button
            variant="outline"
            size="sm"
            className="!p-2"
            onClick={onClose}
          >
            <X size={16} />
          </Button>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="border-2 border-gray-300 dark:border-gray-700 rounded-lg">
              <SignatureCanvas
                ref={signatureRef}
                canvasProps={{
                  className: 'w-full h-64 rounded-lg',
                }}
                backgroundColor="transparent"
              />
            </div>

            <div className="flex space-x-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={handleClear}
              >
                Effacer
              </Button>
              <Button
                variant="primary"
                className="flex-1"
                onClick={handleSave}
                isLoading={saving}
                icon={<Check size={18} />}
              >
                Valider
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default SignatureCapture;