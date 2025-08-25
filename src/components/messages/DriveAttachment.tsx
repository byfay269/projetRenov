// src/components/messages/DriveAttachment.tsx
import React, { useState } from 'react';
import { Card, CardContent } from '../ui/Card';
import Button from '../ui/Button';
import { DriveAttachment as DriveAttachmentType, DriveService } from '../../services/driveService';
import { 
  ExternalLink, 
  Download, 
  FileText, 
  Image, 
  Video, 
  Music, 
  Folder, 
  Eye,
  ChevronDown,
  ChevronRight,
  FolderOpen,
  ExternalLinkIcon
} from 'lucide-react';

interface DriveAttachmentProps {
  attachment: DriveAttachmentType;
  isPreviewMode?: boolean;
}

const DriveAttachment: React.FC<DriveAttachmentProps> = ({ 
  attachment, 
  isPreviewMode = false 
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [folderContents, setFolderContents] = useState<any[]>([]);
  const [loadingContents, setLoadingContents] = useState(false);

  const getFileIcon = (mimeType: string, size: number = 20) => {
    const iconClass = "flex-shrink-0";
    
    if (mimeType.includes('document')) 
      return <FileText size={size} className={`${iconClass} text-blue-500`} />;
    if (mimeType.includes('spreadsheet')) 
      return <FileText size={size} className={`${iconClass} text-green-500`} />;
    if (mimeType.includes('presentation')) 
      return <FileText size={size} className={`${iconClass} text-orange-500`} />;
    if (mimeType.includes('folder')) 
      return <Folder size={size} className={`${iconClass} text-yellow-500`} />;
    if (mimeType.startsWith('image/')) 
      return <Image size={size} className={`${iconClass} text-purple-500`} />;
    if (mimeType.startsWith('video/')) 
      return <Video size={size} className={`${iconClass} text-red-500`} />;
    if (mimeType.startsWith('audio/')) 
      return <Music size={size} className={`${iconClass} text-indigo-500`} />;
    
    return <FileText size={size} className={`${iconClass} text-gray-500`} />;
  };

  const loadFolderContents = async () => {
    if (loadingContents || !attachment.mimeType.includes('folder')) return;
    
    setLoadingContents(true);
    try {
      // Rechercher les fichiers dans le dossier
      const files = await DriveService.searchFiles(`'${attachment.fileId}' in parents`);
      setFolderContents(files);
      setIsExpanded(true);
    } catch (error) {
      console.error('Erreur lors du chargement du contenu du dossier:', error);
    } finally {
      setLoadingContents(false);
    }
  };

  const handleFolderToggle = () => {
    if (!isExpanded && attachment.mimeType.includes('folder')) {
      loadFolderContents();
    } else {
      setIsExpanded(!isExpanded);
    }
  };

  const openInDrive = () => {
    if (attachment.webViewLink) {
      window.open(attachment.webViewLink, '_blank');
    }
  };

  const downloadFile = () => {
    // Pour les fichiers Google Workspace, on ouvre le lien de visualisation
    // Pour les autres fichiers, on essaie de télécharger
    if (attachment.mimeType.includes('google-apps')) {
      openInDrive();
    } else {
      // Tentative de téléchargement direct
      window.open(attachment.webViewLink, '_blank');
    }
  };

  return (
    <Card className={`${isPreviewMode ? 'bg-blue-50 dark:bg-blue-900/20 border-blue-200' : 'bg-gray-50 dark:bg-gray-800'} transition-all duration-200 hover:shadow-md`}>
      <CardContent className="p-3">
        <div className="flex flex-col gap-3">
          {/* Première ligne : Icône + Nom du fichier */}
          <div className="flex items-start gap-3">
            <div className="mt-1 flex-shrink-0">
              {getFileIcon(attachment.mimeType, 24)}
            </div>
            
            <div className="flex-1 min-w-0">
              <h4 className="font-medium text-sm truncate" title={attachment.name}>
                {attachment.name}
              </h4>
              
              <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400 mt-1">
                <span>{DriveService.getFileIcon(attachment.mimeType)}</span>
                
                {attachment.size && (
                  <span>{DriveService.formatFileSize(attachment.size)}</span>
                )}
                
                {attachment.mimeType.includes('google-apps') && (
                  <span className="bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full text-xs">
                    Google
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Deuxième ligne : Actions (mobile friendly) */}
          <div className="flex items-center justify-center gap-2">
            {attachment.mimeType.includes('folder') && (
              <Button
                variant="secondary"
                size="sm"
                onClick={handleFolderToggle}
                className="flex-1 sm:flex-initial sm:h-9 sm:w-9 h-10 bg-orange-500 text-white hover:bg-orange-600 border-orange-500 rounded-lg shadow-sm text-xs sm:text-base"
                isLoading={loadingContents}
                title={isExpanded ? "Fermer le dossier" : "Ouvrir le dossier"}
              >
                <span className="sm:hidden mr-2">
                  {isExpanded ? "Fermer" : ""}
                </span>
                {isExpanded ? 
                  <FolderOpen size={18} /> : 
                  <Folder size={18} />
                }
              </Button>
            )}
            
            <Button
              variant="secondary"
              size="sm"
              onClick={openInDrive}
              className="flex-1 sm:flex-initial sm:h-9 sm:w-9 h-10 bg-blue-600 text-white hover:bg-blue-700 border-blue-600 rounded-lg shadow-sm text-xs sm:text-base"
              title="👁️ Voir dans Google Drive"
            >
              <span className="sm:hidden mr-2"></span>
              <ExternalLink size={18} />
            </Button>
            
            <Button
              variant="secondary"
              size="sm"
              onClick={downloadFile}
              className="flex-1 sm:flex-initial sm:h-9 sm:w-9 h-10 bg-green-600 text-white hover:bg-green-700 border-green-600 rounded-lg shadow-sm text-xs sm:text-base"
              title="⬇️ Télécharger le fichier"
            >
              <span className="sm:hidden mr-2"></span>
              <Download size={18} />
            </Button>
          </div>

          {/* Aperçu d'image si disponible */}
          {attachment.thumbnailLink && attachment.mimeType.startsWith('image/') && (
            <div className="mt-2">
              <img
                src={attachment.thumbnailLink}
                alt={attachment.name}
                className="max-w-32 max-h-24 object-cover rounded border cursor-pointer hover:opacity-80"
                onClick={openInDrive}
              />
            </div>
          )}
        </div>

        {/* Contenu du dossier si étendu */}
        {isExpanded && attachment.mimeType.includes('folder') && (
          <div className="mt-3 pl-6 border-l-2 border-gray-200 dark:border-gray-700">
            <div className="space-y-2">
              {loadingContents ? (
                <div className="text-sm text-gray-500 py-2">
                  Chargement du contenu...
                </div>
              ) : folderContents.length === 0 ? (
                <div className="text-sm text-gray-500 py-2">
                  Dossier vide
                </div>
              ) : (
                folderContents.slice(0, 5).map((file) => (
                  <div key={file.id} className="flex items-center gap-2 text-sm py-1">
                    {getFileIcon(file.mimeType, 16)}
                    <span className="flex-1 truncate">{file.name}</span>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => window.open(file.webViewLink, '_blank')}
                      className="p-1 h-7 w-7 bg-blue-600 text-white hover:bg-blue-700 border-blue-600 rounded"
                      title="Voir le fichier"
                    >
                      <ExternalLink size={14} />
                    </Button>
                  </div>
                ))
              )}
              
              {folderContents.length > 5 && (
                <div className="text-xs text-gray-500 pt-1">
                  et {folderContents.length - 5} autres fichiers...
                </div>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default DriveAttachment;