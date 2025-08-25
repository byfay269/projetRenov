// src/components/messages/DriveFilePicker.tsx
import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card';
import Button from '../ui/Button';
import Input from '../ui/Input';
import { DriveService, DriveFile, DriveAttachment } from '../../services/driveService';
import { 
  Search, 
  Link, 
  X, 
  FileText, 
  Image, 
  Video, 
  Music, 
  Folder, 
  Download, 
  ExternalLink,
  AlertCircle,
  RefreshCw 
} from 'lucide-react';

interface DriveFilePickerProps {
  onSelect: (attachments: DriveAttachment[]) => void;
  onClose: () => void;
  maxFiles?: number;
}

const DriveFilePicker: React.FC<DriveFilePickerProps> = ({ 
  onSelect, 
  onClose, 
  maxFiles = 5 
}) => {
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [files, setFiles] = useState<DriveFile[]>([]);
  const [selectedFiles, setSelectedFiles] = useState<DriveFile[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [driveUrl, setDriveUrl] = useState('');
  const [activeTab, setActiveTab] = useState<'browse' | 'url'>('browse');
  const [error, setError] = useState<string | null>(null);
  const [showPopupHelp, setShowPopupHelp] = useState(false);

  useEffect(() => {
    console.log('DriveFilePicker: Composant monté, vérification de la connexion...');
    checkConnection();
  }, []);

  const checkConnection = async () => {
    try {
      console.log('DriveFilePicker: Vérification de la connexion...');
      const connected = await DriveService.isSignedIn();
      console.log('DriveFilePicker: Statut de connexion:', connected);
      setIsConnected(connected);
      if (connected) {
        console.log('DriveFilePicker: Connecté, chargement des fichiers...');
        await searchFiles();
      } else {
        console.log('DriveFilePicker: Non connecté');
      }
    } catch (error) {
      console.error('DriveFilePicker: Erreur lors de la vérification de connexion:', error);
      setError('Erreur lors de la vérification de connexion');
    }
  };

  const handleConnect = async () => {
    console.log('DriveFilePicker: Tentative de connexion...');
    setIsConnecting(true);
    setError(null);
    setShowPopupHelp(false);
    
    try {
      const success = await DriveService.signIn();
      console.log('DriveFilePicker: Résultat de la connexion:', success);
      setIsConnected(success);
      
      if (success) {
        console.log('DriveFilePicker: Connexion réussie, chargement des fichiers...');
        await searchFiles();
      } else {
        setShowPopupHelp(true);
        setError('Échec de la connexion à Google Drive');
      }
    } catch (error: any) {
      console.error('DriveFilePicker: Erreur lors de la connexion:', error);
      
      if (error.error === 'popup_closed_by_user' || error.error === 'popup_blocked_by_browser') {
        setShowPopupHelp(true);
        setError('La popup de connexion a été bloquée ou fermée. Utilisez une méthode alternative ci-dessous.');
      } else {
        setError('Erreur lors de la connexion: ' + error.message);
      }
    } finally {
      setIsConnecting(false);
    }
  };

  const handleRedirectAuth = () => {
    // Sauvegarder l'état actuel avant la redirection
    localStorage.setItem('drive_picker_return', 'true');
    DriveService.redirectToGoogleAuth();
  };

  const searchFiles = async (query: string = '') => {
    console.log('DriveFilePicker: Recherche de fichiers avec query:', query);
    setLoading(true);
    setError(null);
    
    try {
      const results = await DriveService.searchFiles(query);
      console.log('DriveFilePicker: Fichiers trouvés:', results.length);
      setFiles(results);
      
      if (results.length === 0) {
        console.log('DriveFilePicker: Aucun fichier trouvé');
      }
    } catch (error) {
      console.error('DriveFilePicker: Erreur lors de la recherche:', error);
      setError('Erreur lors de la recherche: ' + (error as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = () => {
    console.log('DriveFilePicker: Recherche manuelle déclenchée');
    searchFiles(searchQuery);
  };

  const toggleFileSelection = (file: DriveFile) => {
    setSelectedFiles(prev => {
      const isSelected = prev.some(f => f.id === file.id);
      if (isSelected) {
        return prev.filter(f => f.id !== file.id);
      } else if (prev.length < maxFiles) {
        return [...prev, file];
      }
      return prev;
    });
  };

  const handleUrlSubmit = async () => {
    if (!driveUrl.trim()) return;

    const fileId = DriveService.extractFileIdFromUrl(driveUrl);
    if (!fileId) {
      setError('URL Google Drive invalide. Vérifiez que le lien est bien partagé.');
      return;
    }

    try {
      setError(null);
      setLoading(true);
      
      console.log('Tentative de récupération du fichier:', fileId);
      const fileMetadata = await DriveService.getFileMetadata(fileId);
      
      if (fileMetadata) {
        console.log('Fichier récupéré:', fileMetadata);
        setSelectedFiles(prev => {
          // Éviter les doublons
          const exists = prev.some(f => f.id === fileMetadata.id);
          if (exists) {
            setError('Ce fichier est déjà sélectionné');
            return prev;
          }
          if (prev.length >= maxFiles) {
            setError(`Maximum ${maxFiles} fichiers autorisés`);
            return prev;
          }
          return [...prev, fileMetadata];
        });
        setDriveUrl('');
      } else {
        setError('Impossible de récupérer les informations du fichier. Vérifiez que le fichier est partagé publiquement.');
      }
    } catch (error) {
      console.error('Erreur lors de la récupération du fichier:', error);
      setError(`Erreur: ${(error as Error).message}. Assurez-vous que le fichier est partagé.`);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = () => {
    const attachments: DriveAttachment[] = selectedFiles.map(file => ({
      fileId: file.id,
      name: file.name,
      mimeType: file.mimeType,
      webViewLink: file.webViewLink || '',
      thumbnailLink: file.thumbnailLink,
      size: file.size ? parseInt(file.size.toString()) : undefined
    }));

    onSelect(attachments);
  };

  const getFileIcon = (mimeType: string) => {
    if (mimeType.includes('document')) return <FileText size={20} className="text-blue-500" />;
    if (mimeType.includes('spreadsheet')) return <FileText size={20} className="text-green-500" />;
    if (mimeType.includes('presentation')) return <FileText size={20} className="text-orange-500" />;
    if (mimeType.includes('folder')) return <Folder size={20} className="text-yellow-500" />;
    if (mimeType.startsWith('image/')) return <Image size={20} className="text-purple-500" />;
    if (mimeType.startsWith('video/')) return <Video size={20} className="text-red-500" />;
    if (mimeType.startsWith('audio/')) return <Music size={20} className="text-indigo-500" />;
    return <FileText size={20} className="text-gray-500" />;
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <Card className="w-full max-w-4xl max-h-[80vh] overflow-hidden">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Sélectionner des fichiers Google Drive</CardTitle>
          <Button variant="outline" size="sm" onClick={onClose}>
            <X size={16} />
          </Button>
        </CardHeader>

        <CardContent className="overflow-y-auto">
          {/* Affichage des erreurs */}
          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700">
              <div className="flex items-start gap-2">
                <AlertCircle size={16} className="mt-0.5 flex-shrink-0" />
                <div className="flex-1">
                  {error}
                </div>
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => setError(null)}
                  className="ml-2"
                >
                  <X size={14} />
                </Button>
              </div>
            </div>
          )}

          {!isConnected ? (
            <div className="text-center py-8">
              <div className="mb-4">
                <Folder size={48} className="mx-auto text-gray-400" />
              </div>
              <h3 className="text-lg font-medium mb-2">Connecter Google Drive</h3>
              <p className="text-gray-600 dark:text-gray-400 mb-4">
                Connectez-vous à votre compte Google Drive pour parcourir et sélectionner des fichiers.
              </p>
              
              <div className="space-y-3">
                <Button 
                  onClick={handleConnect} 
                  isLoading={isConnecting}
                  className="bg-blue-600 hover:bg-blue-700 w-full sm:w-auto"
                >
                  {isConnecting ? 'Connexion en cours...' : 'Se connecter à Google Drive'}
                </Button>

                {/* Aide pour les popups bloquées */}
                {showPopupHelp && (
                  <div className="mt-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg text-left">
                    <div className="flex items-start gap-2">
                      <AlertCircle size={16} className="text-yellow-600 mt-0.5 flex-shrink-0" />
                      <div>
                        <h4 className="font-medium text-yellow-800 mb-2">Popup bloquée ?</h4>
                        <p className="text-sm text-yellow-700 mb-3">
                          Si la popup de connexion est bloquée, essayez ces alternatives :
                        </p>
                        <div className="space-y-2">
                          <Button 
                            onClick={handleRedirectAuth}
                            variant="outline" 
                            size="sm"
                            className="w-full"
                          >
                            Utiliser la redirection (recommandé)
                          </Button>
                          <div className="text-xs text-yellow-600">
                            • Autorisez les popups pour ce site dans votre navigateur<br/>
                            • Ou utilisez l'onglet "Depuis une URL" ci-dessous
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Onglet URL comme alternative */}
              <div className="mt-6 pt-6 border-t">
                <h4 className="font-medium mb-3">Alternative : Ajouter un fichier par URL</h4>
                <div className="bg-blue-50 p-3 rounded-lg mb-3 text-sm">
                  <p className="font-medium text-blue-800 mb-1">Comment obtenir l'URL d'un fichier :</p>
                  <ol className="text-blue-700 space-y-1 list-decimal list-inside">
                    <li>Ouvrez Google Drive dans un nouvel onglet</li>
                    <li>Cliquez droit sur le fichier → "Partager"</li>
                    <li>Définissez les permissions sur "Tous les utilisateurs ayant le lien"</li>
                    <li>Copiez le lien et collez-le ci-dessous</li>
                  </ol>
                </div>
                <div className="flex gap-2 max-w-md mx-auto">
                  <div className="flex-1 relative">
                    <Link className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={16} />
                    <Input
                      placeholder="https://drive.google.com/file/d/..."
                      value={driveUrl}
                      onChange={(e) => setDriveUrl(e.target.value)}
                      className="pl-10"
                    />
                  </div>
                  <Button onClick={handleUrlSubmit} disabled={!driveUrl.trim()} isLoading={loading}>
                    Ajouter
                  </Button>
                </div>
                <p className="text-xs text-gray-500 mt-2">
                  ⚠️ Le fichier doit être partagé publiquement pour être accessible
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Indicateur de connexion */}
              <div className="flex items-center gap-2 text-sm text-green-600 bg-green-50 p-2 rounded">
                <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                Connecté à Google Drive
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => searchFiles()}
                  className="ml-auto"
                >
                  <RefreshCw size={14} />
                </Button>
              </div>

              {/* Onglets */}
              <div className="flex border-b">
                <button
                  className={`px-4 py-2 font-medium ${activeTab === 'browse' ? 'border-b-2 border-blue-500 text-blue-600' : 'text-gray-500'}`}
                  onClick={() => setActiveTab('browse')}
                >
                  Parcourir les fichiers
                </button>
                <button
                  className={`px-4 py-2 font-medium ${activeTab === 'url' ? 'border-b-2 border-blue-500 text-blue-600' : 'text-gray-500'}`}
                  onClick={() => setActiveTab('url')}
                >
                  Depuis une URL
                </button>
              </div>

              {activeTab === 'browse' ? (
                <>
                  {/* Barre de recherche */}
                  <div className="flex gap-2">
                    <div className="flex-1 relative">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={16} />
                      <Input
                        placeholder="Rechercher des fichiers..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                        className="pl-10"
                      />
                    </div>
                    <Button onClick={handleSearch} isLoading={loading}>
                      Rechercher
                    </Button>
                  </div>

                  {/* Liste des fichiers */}
                  <div className="space-y-2 max-h-60 overflow-y-auto">
                    {loading ? (
                      <div className="text-center py-8">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-2"></div>
                        <p>Chargement des fichiers...</p>
                      </div>
                    ) : files.length === 0 ? (
                      <div className="text-center py-8 text-gray-500">
                        <FileText size={32} className="mx-auto mb-2 text-gray-300" />
                        <p>Aucun fichier trouvé</p>
                        <p className="text-sm mt-1">
                          Essayez de rechercher ou vérifiez vos permissions Google Drive
                        </p>
                      </div>
                    ) : (
                      files.map((file) => {
                        const isSelected = selectedFiles.some(f => f.id === file.id);
                        return (
                          <div
                            key={file.id}
                            className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                              isSelected 
                                ? 'bg-blue-50 border-blue-200 dark:bg-blue-900/20' 
                                : 'hover:bg-gray-50 dark:hover:bg-gray-800'
                            }`}
                            onClick={() => toggleFileSelection(file)}
                          >
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleFileSelection(file)}
                              className="rounded"
                            />
                            
                            {getFileIcon(file.mimeType)}
                            
                            <div className="flex-1 min-w-0">
                              <p className="font-medium truncate">{file.name}</p>
                              <p className="text-sm text-gray-500">
                                {DriveService.formatFileSize(file.size ? parseInt(file.size.toString()) : undefined)}
                                {file.owners?.[0]?.emailAddress && (
                                  <span> • {file.owners[0].emailAddress}</span>
                                )}
                              </p>
                            </div>

                            {file.webViewLink && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  window.open(file.webViewLink, '_blank');
                                }}
                              >
                                <ExternalLink size={14} />
                              </Button>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </>
              ) : (
                /* Onglet URL */
                <div className="space-y-4">
                  <div className="bg-blue-50 p-3 rounded-lg text-sm">
                    <p className="font-medium text-blue-800 mb-1">Comment partager un fichier Google Drive :</p>
                    <ol className="text-blue-700 space-y-1 list-decimal list-inside">
                      <li>Ouvrez Google Drive dans un nouvel onglet</li>
                      <li>Cliquez droit sur le fichier → "Partager"</li>
                      <li>Changez les permissions : "Tous les utilisateurs ayant le lien"</li>
                      <li>Copiez le lien et collez-le ci-dessous</li>
                    </ol>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium mb-2">
                      URL du fichier ou dossier Google Drive
                    </label>
                    <div className="flex gap-2">
                      <div className="flex-1 relative">
                        <Link className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={16} />
                        <Input
                          placeholder="https://drive.google.com/file/d/..."
                          value={driveUrl}
                          onChange={(e) => setDriveUrl(e.target.value)}
                          className="pl-10"
                        />
                      </div>
                      <Button onClick={handleUrlSubmit} isLoading={loading}>
                        Ajouter
                      </Button>
                    </div>
                    <p className="text-xs text-gray-500 mt-1">
                      ⚠️ Le fichier doit être partagé publiquement pour être accessible sans connexion
                    </p>
                  </div>
                </div>
              )}

              {/* Fichiers sélectionnés */}
              {selectedFiles.length > 0 && (
                <div className="border-t pt-4">
                  <h4 className="font-medium mb-2">
                    Fichiers sélectionnés ({selectedFiles.length}/{maxFiles})
                  </h4>
                  <div className="space-y-2">
                    {selectedFiles.map((file) => (
                      <div key={file.id} className="flex items-center gap-2 p-2 bg-gray-50 dark:bg-gray-800 rounded">
                        {getFileIcon(file.mimeType)}
                        <span className="flex-1 text-sm truncate">{file.name}</span>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setSelectedFiles(prev => prev.filter(f => f.id !== file.id))}
                        >
                          <X size={14} />
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Actions */}
              <div className="flex justify-end gap-2 pt-4 border-t">
                <Button variant="outline" onClick={onClose}>
                  Annuler
                </Button>
                <Button 
                  onClick={handleConfirm}
                  disabled={selectedFiles.length === 0}
                >
                  Ajouter {selectedFiles.length} fichier{selectedFiles.length > 1 ? 's' : ''}
                </Button>
              </div>
            </div>
          )}

          {/* Fichiers sélectionnés même quand non connecté */}
          {!isConnected && selectedFiles.length > 0 && (
            <div className="mt-6 pt-4 border-t">
              <h4 className="font-medium mb-2">
                Fichiers sélectionnés ({selectedFiles.length}/{maxFiles})
              </h4>
              <div className="space-y-2">
                {selectedFiles.map((file) => (
                  <div key={file.id} className="flex items-center gap-2 p-2 bg-gray-50 dark:bg-gray-800 rounded">
                    {getFileIcon(file.mimeType)}
                    <span className="flex-1 text-sm truncate">{file.name}</span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setSelectedFiles(prev => prev.filter(f => f.id !== file.id))}
                    >
                      <X size={14} />
                    </Button>
                  </div>
                ))}
              </div>
              
              <div className="flex justify-end gap-2 pt-4 border-t mt-4">
                <Button variant="outline" onClick={onClose}>
                  Annuler
                </Button>
                <Button 
                  onClick={handleConfirm}
                  disabled={selectedFiles.length === 0}
                >
                  Ajouter {selectedFiles.length} fichier{selectedFiles.length > 1 ? 's' : ''}
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default DriveFilePicker;