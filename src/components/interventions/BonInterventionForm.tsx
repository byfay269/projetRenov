import React, { useState, useEffect, useRef } from 'react';
import SignatureCanvas from 'react-signature-canvas';
import { supabase } from '../../lib/supabase';
import Button from '../../components/ui/Button';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';

const BonInterventionForm = ({ interventionId, onClose }) => {
  const captureRef = useRef<HTMLDivElement>(null);
  
  // États essentiels
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientAddress, setClientAddress] = useState('');
  const [refDossier, setRefDossier] = useState('');
  const [interventionDescription, setInterventionDescription] = useState('');
  const [interventionDecision, setInterventionDecision] = useState('accepte');
  const [installationStatus, setInstallationStatus] = useState('conforme');
  const [technicianDate, setTechnicianDate] = useState(new Date().toISOString().split('T')[0]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Références des signatures
  const signatureClientRef = useRef<SignatureCanvas | null>(null);
  const signatureTechnicianRef = useRef<SignatureCanvas | null>(null);

  useEffect(() => {
    const fetchIntervention = async () => {
      if (!interventionId) return;
      const { data, error } = await supabase
        .from('interventions')
        .select('*')
        .eq('id', interventionId)
        .single();

      if (error) {
        console.error(error);
        setError("Erreur lors du chargement de l'intervention");
      } else if (data) {
        setClientName(data.client_name || '');
        setClientPhone(data.client_phone || '');
        setClientAddress(data.client_address || '');
        setRefDossier(data.reference || '');
      }
    };
    fetchIntervention();
  }, [interventionId]);

  const handleClearSignature = (type) => {
    if (type === 'client') signatureClientRef.current?.clear();
    else if (type === 'technician') signatureTechnicianRef.current?.clear();
  };

  const captureCompleteDocument = async () => {
    const element = captureRef.current;
    if (!element) throw new Error('Element de capture non trouvé');

    const canvas = await html2canvas(element, {
      scale: 2,
      useCORS: true,
      allowTaint: false,
      backgroundColor: '#ffffff',
      logging: false,
    });

    return canvas;
  };

  const handleSave = async () => {
    try {
      setLoading(true);
      setError('');

      const canvas = await captureCompleteDocument();
      const imgData = canvas.toDataURL('image/png', 0.98);
      const pdf = new jsPDF('p', 'mm', 'a4');

      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      const imgWidth = canvas.width;
      const imgHeight = canvas.height;

      const ratio = Math.min(pdfWidth / (imgWidth * 0.264583), pdfHeight / (imgHeight * 0.264583));
      const width = (imgWidth * 0.264583) * ratio;
      const height = (imgHeight * 0.264583) * ratio;

      const x = (pdfWidth - width) / 2;
      const y = (pdfHeight - height) / 2;

      pdf.addImage(imgData, 'PNG', x, y, width, height, undefined, 'FAST');

      const blob = pdf.output('blob');
      const fileName = `bon_intervention_${interventionId}_${Date.now()}.pdf`;

      const { error: uploadError } = await supabase.storage
        .from('bon-intervention-captures')
        .upload(fileName, blob, {
          contentType: 'application/pdf',
        });

      if (uploadError) throw uploadError;

      const { data } = supabase.storage
        .from('bon-intervention-captures')
        .getPublicUrl(fileName);

      const publicURL = data?.publicUrl;

      const interventionData = {
        intervention_id: interventionId,
        reference_dossier: refDossier,
        client_name: clientName,
        client_phone: clientPhone,
        client_address: clientAddress,
        intervention_description: interventionDescription,
        intervention_decision: interventionDecision,
        installation_status: installationStatus,
        technician_date: technicianDate,
        capture_url: publicURL,
      };

      const { error: insertError } = await supabase
        .from('bon_intervention')
        .insert([interventionData]);

      if (insertError) throw insertError;

      alert("Bon d'intervention enregistré avec succès");
      if (onClose) onClose();
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : "Erreur lors de l'enregistrement");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Document de capture (invisible) */}
      <div
        ref={captureRef}
        className="fixed -top-[9999px] left-0"
        style={{
          width: '210mm',
          minHeight: '297mm',
          padding: '20mm',
          fontSize: '12px',
          lineHeight: '1.4',
          color: '#000',
          backgroundColor: '#fff'
        }}
      >
        <div className="flex justify-between items-center border-b-2 border-blue-500 pb-2 mb-4">
          <div className="flex items-center space-x-3">
            <h1 className="text-xl font-bold text-blue-800">BON D'INTERVENTION</h1>
          </div>
          <div className="text-sm">Réf: {refDossier}</div>
        </div>

        <div className="mb-4">
          <h2 className="text-sm font-bold mb-2 bg-gray-200 p-2">INFORMATIONS CLIENT</h2>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div><strong>Nom:</strong> {clientName}</div>
            <div><strong>Téléphone:</strong> {clientPhone}</div>
            <div className="col-span-2"><strong>Adresse:</strong> {clientAddress}</div>
          </div>
        </div>

        <div className="mb-4">
          <h2 className="text-sm font-bold mb-2 bg-gray-200 p-2">INTERVENTION</h2>
          <div className="text-xs mb-2">
            <strong>Description:</strong> {interventionDescription}
          </div>
          <div className="text-xs mb-2">
            <strong>Décision client:</strong> {interventionDecision === 'accepte' ? 'Acceptée' : 'Refusée'}
          </div>
          <div className="text-xs">
            <strong>Statut:</strong> {installationStatus === 'conforme' ? 'Conforme' : 'Non conforme'}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <h3 className="text-sm font-bold mb-2 bg-blue-100 p-2">SIGNATURE CLIENT</h3>
            <div className="border border-gray-300" style={{ height: '60px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {signatureClientRef.current && !signatureClientRef.current.isEmpty() && (
                <img
                  src={signatureClientRef.current.toDataURL()}
                  alt="Signature client"
                  style={{ maxWidth: '100%', maxHeight: '100%' }}
                />
              )}
            </div>
          </div>
          
          <div>
            <h3 className="text-sm font-bold mb-2 bg-blue-100 p-2">SIGNATURE TECHNICIEN</h3>
            <div className="text-xs mb-1">Date: {technicianDate}</div>
            <div className="border border-gray-300" style={{ height: '60px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {signatureTechnicianRef.current && !signatureTechnicianRef.current.isEmpty() && (
                <img
                  src={signatureTechnicianRef.current.toDataURL()}
                  alt="Signature technicien"
                  style={{ maxWidth: '100%', maxHeight: '100%' }}
                />
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Interface utilisateur */}
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
        <div className="bg-white w-full max-w-3xl max-h-[90vh] overflow-hidden rounded-lg shadow-xl">
          
          {/* En-tête */}
          <div className="flex justify-between items-center p-4 border-b bg-blue-600 text-white">
            <h2 className="text-xl font-bold">Bon d'Intervention</h2>
            {onClose && (
              <button onClick={onClose} className="text-white hover:text-red-300">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>

          {/* Contenu principal */}
          <div className="overflow-y-auto p-6 space-y-6" style={{ maxHeight: 'calc(90vh - 140px)' }}>
            
            {/* Informations de base */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-2">Référence Dossier *</label>
                <input
                  type="text"
                  className="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500"
                  value={refDossier}
                  onChange={(e) => setRefDossier(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Nom du Client *</label>
                <input
                  type="text"
                  className="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Téléphone</label>
                <input
                  type="tel"
                  className="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500"
                  value={clientPhone}
                  onChange={(e) => setClientPhone(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Date Intervention</label>
                <input
                  type="date"
                  className="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500"
                  value={technicianDate}
                  onChange={(e) => setTechnicianDate(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Adresse</label>
              <textarea
                className="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500"
                rows={2}
                value={clientAddress}
                onChange={(e) => setClientAddress(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Description de l'intervention *</label>
              <textarea
                className="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500"
                rows={3}
                value={interventionDescription}
                onChange={(e) => setInterventionDescription(e.target.value)}
                required
              />
            </div>

            {/* Décisions */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium mb-3">Décision Client</label>
                <div className="space-y-2">
                  <label className="flex items-center">
                    <input
                      type="radio"
                      name="decision"
                      value="accepte"
                      checked={interventionDecision === 'accepte'}
                      onChange={() => setInterventionDecision('accepte')}
                      className="mr-2"
                    />
                    Intervention acceptée
                  </label>
                  <label className="flex items-center">
                    <input
                      type="radio"
                      name="decision"
                      value="refuse"
                      checked={interventionDecision === 'refuse'}
                      onChange={() => setInterventionDecision('refuse')}
                      className="mr-2"
                    />
                    Intervention refusée
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-3">Statut Installation</label>
                <div className="space-y-2">
                  <label className="flex items-center">
                    <input
                      type="radio"
                      name="status"
                      value="conforme"
                      checked={installationStatus === 'conforme'}
                      onChange={() => setInstallationStatus('conforme')}
                      className="mr-2"
                    />
                    Installation conforme
                  </label>
                  <label className="flex items-center">
                    <input
                      type="radio"
                      name="status"
                      value="nonConforme"
                      checked={installationStatus === 'nonConforme'}
                      onChange={() => setInstallationStatus('nonConforme')}
                      className="mr-2"
                    />
                    Installation non conforme
                  </label>
                </div>
              </div>
            </div>

            {/* Signatures */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="border rounded-lg p-4">
                <h3 className="font-medium mb-3 text-center bg-blue-50 p-2 rounded">Signature Client</h3>
                <div className="border border-gray-300 rounded bg-white mb-2">
                  <SignatureCanvas
                    ref={signatureClientRef}
                    penColor="black"
                    canvasProps={{
                      width: 300,
                      height: 120,
                      className: 'w-full'
                    }}
                  />
                </div>
                <button
                  type="button"
                  className="text-sm text-red-600 hover:text-red-800"
                  onClick={() => handleClearSignature('client')}
                >
                  Effacer
                </button>
              </div>

              <div className="border rounded-lg p-4">
                <h3 className="font-medium mb-3 text-center bg-green-50 p-2 rounded">Signature Technicien</h3>
                <div className="border border-gray-300 rounded bg-white mb-2">
                  <SignatureCanvas
                    ref={signatureTechnicianRef}
                    penColor="black"
                    canvasProps={{
                      width: 300,
                      height: 120,
                      className: 'w-full'
                    }}
                  />
                </div>
                <button
                  type="button"
                  className="text-sm text-red-600 hover:text-red-800"
                  onClick={() => handleClearSignature('technician')}
                >
                  Effacer
                </button>
              </div>
            </div>

          </div>

          {/* Footer avec boutons */}
          <div className="flex justify-between items-center p-4 border-t bg-gray-50">
            <div className="text-sm text-gray-600">
              * Champs obligatoires
            </div>
            <div className="flex space-x-3">
              {onClose && (
                <Button
                  variant="outline"
                  onClick={onClose}
                >
                  Annuler
                </Button>
              )}
              <Button
                onClick={handleSave}
                isLoading={loading}
                variant="primary"
                className="bg-green-600 hover:bg-green-700"
                disabled={!refDossier || !clientName || !interventionDescription || !technicianDate}
              >
                {loading ? 'Enregistrement...' : 'Enregistrer le bon'}
              </Button>
            </div>
          </div>

          {/* Messages d'erreur */}
          {error && (
            <div className="absolute bottom-20 left-4 right-4 bg-red-100 border-l-4 border-red-500 text-red-700 p-3 rounded">
              <div className="flex">
                <svg className="w-5 h-5 mr-2 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
                <span>{error}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
};

export default BonInterventionForm;