import React, { useRef, useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '../ui/Card';
import Button from '../ui/Button';
import { Camera, X, Upload, RotateCcw, Image, CheckCircle } from 'lucide-react';
import Webcam from 'react-webcam';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';

interface PhotoUploadProps {
  interventionId: string;
  onClose: () => void;
  onUpload: (urls: string[]) => void;
}

const MAX_PHOTOS_BEFORE = 5;
const MAX_PHOTOS_AFTER = 5;

const PhotoUpload: React.FC<PhotoUploadProps> = ({ interventionId, onClose, onUpload }) => {
  const { user } = useAuth();
  const webcamRef = useRef<Webcam>(null);
  const [photosBefore, setPhotosBefore] = useState<string[]>([]);
  const [photosAfter, setPhotosAfter] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [isFrontCamera, setIsFrontCamera] = useState(false); // Caméra arrière par défaut
  const [stage, setStage] = useState<'before' | 'after'>('before');
  const [captureAnimation, setCaptureAnimation] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const handleCapture = () => {
    if (webcamRef.current) {
      const photo = webcamRef.current.getScreenshot();
      if (photo) {
        // Animation de capture
        setCaptureAnimation(true);
        setTimeout(() => setCaptureAnimation(false), 300);

        if (stage === 'before' && photosBefore.length < MAX_PHOTOS_BEFORE) {
          setPhotosBefore([...photosBefore, photo]);
          setError('');
        } else if (stage === 'after' && photosAfter.length < MAX_PHOTOS_AFTER) {
          setPhotosAfter([...photosAfter, photo]);
          setError('');
        } else {
          setError(`Limite de ${stage === 'before' ? MAX_PHOTOS_BEFORE : MAX_PHOTOS_AFTER} photos atteinte pour cette étape`);
        }
      }
    }
  };

  const handleUpload = async () => {
    if ((!photosBefore.length && !photosAfter.length) || !user) return;
    setUploading(true);
    setError('');
    setUploadProgress(0);

    try {
      const uploadedUrls = [];
      const totalPhotos = photosBefore.length + photosAfter.length;
      let uploadedCount = 0;

      // Upload photos avant les travaux
      for (const [index, photo] of photosBefore.entries()) {
        const res = await fetch(photo);
        const blob = await res.blob();
        const filePath = `${user.id}/${interventionId}/before/${Date.now()}-${index}.jpg`;

        const { error: uploadError } = await supabase.storage
          .from('photos')
          .upload(filePath, blob);

        if (uploadError) throw uploadError;

        const { data: { publicUrl } } = supabase.storage
          .from('photos')
          .getPublicUrl(filePath);

        const { error: dbError } = await supabase
          .from('photos')
          .insert({
            intervention_id: interventionId,
            technician_id: user.id,
            storage_path: publicUrl,
            stage: 'before',
          });

        if (dbError) throw dbError;

        uploadedUrls.push(publicUrl);
        uploadedCount++;
        setUploadProgress((uploadedCount / totalPhotos) * 100);
      }

      // Upload photos après les travaux
      for (const [index, photo] of photosAfter.entries()) {
        const res = await fetch(photo);
        const blob = await res.blob();
        const filePath = `${user.id}/${interventionId}/after/${Date.now()}-${index}.jpg`;

        const { error: uploadError } = await supabase.storage
          .from('photos')
          .upload(filePath, blob);

        if (uploadError) throw uploadError;

        const { data: { publicUrl } } = supabase.storage
          .from('photos')
          .getPublicUrl(filePath);

        const { error: dbError } = await supabase
          .from('photos')
          .insert({
            intervention_id: interventionId,
            technician_id: user.id,
            storage_path: publicUrl,
            stage: 'after',
          });

        if (dbError) throw dbError;

        uploadedUrls.push(publicUrl);
        uploadedCount++;
        setUploadProgress((uploadedCount / totalPhotos) * 100);
      }

      onUpload(uploadedUrls);
      setTimeout(() => onClose(), 500); // Délai pour voir l'animation de succès
    } catch (err) {
      console.error('Error uploading photos:', err);
      setError(err instanceof Error ? err.message : 'Une erreur est survenue lors du téléchargement');
    } finally {
      setUploading(false);
    }
  };

  const toggleCamera = () => {
    setIsFrontCamera(prev => !prev);
  };

  const removePhoto = (index: number) => {
    if (stage === 'before') {
      setPhotosBefore(photosBefore.filter((_, i) => i !== index));
    } else {
      setPhotosAfter(photosAfter.filter((_, i) => i !== index));
    }
  };

  const currentPhotos = stage === 'before' ? photosBefore : photosAfter;
  const maxPhotos = stage === 'before' ? MAX_PHOTOS_BEFORE : MAX_PHOTOS_AFTER;
  const totalPhotos = photosBefore.length + photosAfter.length;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-end md:items-center justify-center p-0 md:p-4 z-50 animate-in fade-in duration-300">
      <Card className="w-full md:max-w-2xl rounded-b-none md:rounded-2xl shadow-2xl border-0 md:border animate-in slide-in-from-bottom duration-300 md:animate-none">
        <CardHeader className="flex flex-row items-center justify-between p-6 border-b">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-lg">
              <Camera className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <CardTitle className="text-xl">Ajouter des photos</CardTitle>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                {totalPhotos} photo{totalPhotos > 1 ? 's' : ''} prise{totalPhotos > 1 ? 's' : ''}
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="!p-2 rounded-full"
            onClick={onClose}
          >
            <X size={18} />
          </Button>
        </CardHeader>
        
        <CardContent className="p-6 space-y-6">
          {error && (
            <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 p-4 rounded-xl text-sm animate-in slide-in-from-top duration-200">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-red-500 rounded-full"></div>
                {error}
              </div>
            </div>
          )}

          {/* Sélecteur d'étape avec design moderne */}
          <div className="relative bg-gray-100 dark:bg-gray-800 p-1 rounded-xl">
            <div 
              className={`absolute top-1 bottom-1 w-1/2 bg-white dark:bg-gray-700 rounded-lg shadow-md transition-transform duration-300 ease-out ${
                stage === 'after' ? 'translate-x-full' : 'translate-x-0'
              }`}
            />
            <div className="relative flex">
              <button
                onClick={() => setStage('before')}
                className={`flex-1 px-4 py-3 text-sm font-medium rounded-lg transition-colors duration-200 ${
                  stage === 'before' 
                    ? 'text-gray-900 dark:text-white' 
                    : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
                }`}
              >
                <div className="flex items-center justify-center gap-2">
                  <Image size={16} />
                  Avant travaux
                  {photosBefore.length > 0 && (
                    <span className="bg-blue-500 text-white text-xs px-2 py-0.5 rounded-full">
                      {photosBefore.length}
                    </span>
                  )}
                </div>
              </button>
              <button
                onClick={() => setStage('after')}
                className={`flex-1 px-4 py-3 text-sm font-medium rounded-lg transition-colors duration-200 ${
                  stage === 'after' 
                    ? 'text-gray-900 dark:text-white' 
                    : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
                }`}
              >
                <div className="flex items-center justify-center gap-2">
                  <CheckCircle size={16} />
                  Après travaux
                  {photosAfter.length > 0 && (
                    <span className="bg-green-500 text-white text-xs px-2 py-0.5 rounded-full">
                      {photosAfter.length}
                    </span>
                  )}
                </div>
              </button>
            </div>
          </div>

          {/* Interface caméra avec overlay moderne */}
          <div className="relative">
            <div className={`relative aspect-[4/3] bg-gray-900 rounded-2xl overflow-hidden ${captureAnimation ? 'animate-pulse' : ''}`}>
              <Webcam
                ref={webcamRef}
                audio={false}
                screenshotFormat="image/jpeg"
                screenshotQuality={0.95}
                videoConstraints={{
                  width: { ideal: 1920, min: 1280 },
                  height: { ideal: 1080, min: 720 },
                  facingMode: isFrontCamera ? 'user' : 'environment',
                  frameRate: { ideal: 30 },
                  aspectRatio: 4/3
                }}
                className="absolute inset-0 w-full h-full object-cover"
              />
              
              {/* Overlay avec informations */}
              <div className="absolute inset-0 pointer-events-none">
                <div className="absolute top-4 left-4 right-4 flex justify-between items-start">
                  <div className="bg-black/50 backdrop-blur-sm text-white px-3 py-2 rounded-xl text-sm">
                    {stage === 'before' ? 'Avant' : 'Après'} • {currentPhotos.length}/{maxPhotos}
                  </div>
                  <div className="bg-black/50 backdrop-blur-sm text-white px-3 py-2 rounded-xl text-sm">
                    {isFrontCamera ? 'Avant' : 'Arrière'}
                  </div>
                </div>
              </div>

              {captureAnimation && (
                <div className="absolute inset-0 bg-white animate-ping opacity-70" />
              )}
            </div>

            {/* Contrôles de la caméra */}
            <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 flex items-center gap-4">
              <Button
                variant="outline"
                size="sm"
                onClick={toggleCamera}
                className="bg-black/50 backdrop-blur-sm border-white/20 text-white hover:bg-black/70 rounded-full"
              >
                <RotateCcw size={18} />
              </Button>
              
              <button
                onClick={handleCapture}
                disabled={currentPhotos.length >= maxPhotos}
                className={`w-16 h-16 rounded-full border-4 border-white shadow-xl transition-all duration-200 flex items-center justify-center ${
                  currentPhotos.length >= maxPhotos 
                    ? 'bg-gray-400 cursor-not-allowed' 
                    : 'bg-white hover:bg-gray-50 active:scale-95'
                }`}
              >
                <div className={`w-12 h-12 rounded-full flex items-center justify-center ${
                  currentPhotos.length >= maxPhotos 
                    ? 'bg-gray-300' 
                    : 'bg-blue-500 hover:bg-blue-600'
                }`}>
                  <Camera size={20} className="text-white" />
                </div>
              </button>
            </div>
          </div>

          {/* Galerie des photos avec design en grille moderne */}
          {currentPhotos.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Photos {stage === 'before' ? 'avant' : 'après'} travaux
                </h3>
                <span className="text-xs text-gray-500">
                  {currentPhotos.length}/{maxPhotos}
                </span>
              </div>
              
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                {currentPhotos.map((photo, index) => (
                  <div 
                    key={index} 
                    className="relative aspect-square group animate-in zoom-in duration-200"
                    style={{ animationDelay: `${index * 50}ms` }}
                  >
                    <img
                      src={photo}
                      alt={`Photo ${index + 1}`}
                      className="absolute inset-0 w-full h-full object-cover rounded-xl"
                    />
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors duration-200 rounded-xl" />
                    <button
                      onClick={() => removePhoto(index)}
                      className="absolute top-2 right-2 p-1 bg-red-500 text-white rounded-full hover:bg-red-600 transform scale-0 group-hover:scale-100 transition-transform duration-200 shadow-lg"
                    >
                      <X size={12} />
                    </button>
                    <div className="absolute bottom-2 left-2 bg-black/60 backdrop-blur-sm text-white text-xs px-2 py-1 rounded-md opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                      #{index + 1}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Boutons d'action avec design moderne */}
          <div className="flex gap-3 pt-4 border-t">
            <Button
              variant="outline"
              className="flex-1"
              onClick={onClose}
            >
              Annuler
            </Button>
            
            {totalPhotos > 0 && (
              <Button
                variant="primary"
                className="flex-1 bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-700 hover:to-blue-600"
                onClick={handleUpload}
                isLoading={uploading}
                icon={uploading ? undefined : <Upload size={18} />}
              >
                {uploading ? (
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    {Math.round(uploadProgress)}%
                  </div>
                ) : (
                  `Télécharger ${totalPhotos} photo${totalPhotos > 1 ? 's' : ''}`
                )}
              </Button>
            )}
          </div>

          {uploading && (
            <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2 overflow-hidden">
              <div 
                className="bg-gradient-to-r from-blue-600 to-blue-500 h-full transition-all duration-300 ease-out"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default PhotoUpload;