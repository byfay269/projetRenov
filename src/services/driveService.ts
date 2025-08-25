// src/services/driveService.ts
import { supabase } from '../lib/supabase';

export interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  size?: number;
  webViewLink?: string;
  webContentLink?: string;
  thumbnailLink?: string;
  owners?: Array<{ emailAddress: string }>;
  sharedWithMe?: boolean;
}

export interface DriveAttachment {
  fileId: string;
  name: string;
  mimeType: string;
  webViewLink: string;
  thumbnailLink?: string;
  size?: number;
}

export class DriveService {
  private static readonly DISCOVERY_DOC = 'https://www.googleapis.com/discovery/v1/apis/drive/v3/rest';
  private static readonly SCOPES = 'https://www.googleapis.com/auth/drive.readonly';

  static async initializeGapi(): Promise<void> {
    return new Promise((resolve, reject) => {
      if (typeof window.gapi === 'undefined') {
        console.log('Chargement du script Google API...');
        const script = document.createElement('script');
        script.src = 'https://apis.google.com/js/api.js';
        script.async = true;
        script.defer = true;
        script.onload = () => {
          console.log('Script Google API chargé');
          window.gapi.load('client:auth2', async () => {
            try {
              console.log('Initialisation du client GAPI...');
              await window.gapi.client.init({
                apiKey: import.meta.env.VITE_GOOGLE_API_KEY,
                clientId: import.meta.env.VITE_GOOGLE_CLIENT_ID,
                discoveryDocs: [this.DISCOVERY_DOC],
                scope: this.SCOPES
              });
              console.log('Google API initialisée avec succès');
              resolve();
            } catch (error) {
              console.error('Erreur lors de l\'initialisation du client GAPI:', error);
              reject(error);
            }
          });
        };
        script.onerror = (error) => {
          console.error('Échec du chargement du script Google API:', error);
          reject(error);
        };
        document.body.appendChild(script);
      } else {
        console.log('Google API déjà disponible');
        resolve();
      }
    });
  }

  static async signIn(): Promise<boolean> {
    try {
      console.log('Tentative de connexion à Google Drive...');
      await this.initializeGapi();
      const authInstance = window.gapi.auth2.getAuthInstance();

      if (!authInstance.isSignedIn.get()) {
        console.log('Ouverture de la popup de connexion...');
        
        // Solution 1: Utiliser signIn avec des options pour éviter les problèmes de popup
        try {
          await authInstance.signIn({
            prompt: 'select_account'
          });
        } catch (popupError: any) {
          console.log('Popup bloquée, tentative avec redirect...');
          
          // Solution 2: Si la popup échoue, proposer une alternative
          if (popupError.error === 'popup_closed_by_user' || popupError.error === 'popup_blocked_by_browser') {
            // Utiliser Google Identity Services (nouvelle méthode recommandée)
            return this.signInWithGoogleIdentity();
          }
          throw popupError;
        }
      }

      const isSignedIn = authInstance.isSignedIn.get();
      console.log(isSignedIn ? 'Connexion réussie à Google Drive' : 'Échec de la connexion à Google Drive');
      return isSignedIn;
    } catch (error) {
      console.error('Erreur lors de la connexion Google Drive:', error);
      return false;
    }
  }

  // Nouvelle méthode utilisant Google Identity Services
  static async signInWithGoogleIdentity(): Promise<boolean> {
    return new Promise((resolve) => {
      try {
        // Charger Google Identity Services
        if (!window.google) {
          const script = document.createElement('script');
          script.src = 'https://accounts.google.com/gsi/client';
          script.onload = () => {
            this.initializeGoogleIdentity().then(resolve);
          };
          document.head.appendChild(script);
        } else {
          this.initializeGoogleIdentity().then(resolve);
        }
      } catch (error) {
        console.error('Erreur Google Identity:', error);
        resolve(false);
      }
    });
  }

  private static async initializeGoogleIdentity(): Promise<boolean> {
    return new Promise((resolve) => {
      try {
        window.google.accounts.id.initialize({
          client_id: import.meta.env.VITE_GOOGLE_CLIENT_ID,
          callback: async (response: any) => {
            try {
              // Utiliser le token pour authentifier avec gapi
              const authInstance = window.gapi.auth2.getAuthInstance();
              // Pour une intégration complète, vous pourriez avoir besoin de traiter le token JWT
              console.log('Token reçu:', response);
              
              // Alternative: Forcer une nouvelle tentative de connexion
              window.location.href = `https://accounts.google.com/oauth/v2/auth?client_id=${import.meta.env.VITE_GOOGLE_CLIENT_ID}&redirect_uri=${encodeURIComponent(window.location.origin)}&scope=${encodeURIComponent(this.SCOPES)}&response_type=code&access_type=offline`;
              
              resolve(true);
            } catch (error) {
              console.error('Erreur lors du traitement du token:', error);
              resolve(false);
            }
          }
        });

        window.google.accounts.id.prompt();
      } catch (error) {
        console.error('Erreur lors de l\'initialisation Google Identity:', error);
        resolve(false);
      }
    });
  }

  // Méthode alternative: connexion manuelle via redirect
  static redirectToGoogleAuth(): void {
    const authUrl = new URL('https://accounts.google.com/oauth/v2/auth');
    authUrl.searchParams.set('client_id', import.meta.env.VITE_GOOGLE_CLIENT_ID);
    authUrl.searchParams.set('redirect_uri', window.location.origin + '/auth/callback');
    authUrl.searchParams.set('scope', this.SCOPES);
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('access_type', 'offline');
    authUrl.searchParams.set('prompt', 'consent');
    
    console.log('Redirection vers:', authUrl.toString());
    window.location.href = authUrl.toString();
  }

  static async isSignedIn(): Promise<boolean> {
    try {
      await this.initializeGapi();
      const authInstance = window.gapi.auth2.getAuthInstance();
      const isSignedIn = authInstance.isSignedIn.get();
      console.log('Vérification de la connexion:', isSignedIn ? 'Connecté' : 'Non connecté');
      return isSignedIn;
    } catch (error) {
      console.error('Erreur lors de la vérification de connexion:', error);
      return false;
    }
  }

  static async signOut(): Promise<void> {
    try {
      const authInstance = window.gapi.auth2.getAuthInstance();
      await authInstance.signOut();
      console.log('Déconnexion de Google Drive réussie');
    } catch (error) {
      console.error('Erreur lors de la déconnexion:', error);
    }
  }

  static async searchFiles(query: string = ''): Promise<DriveFile[]> {
    try {
      if (!await this.isSignedIn()) {
        throw new Error('Non connecté à Google Drive');
      }

      let searchQuery = "trashed=false";
      if (query.trim()) {
        searchQuery += ` and name contains '${query.trim()}'`;
      }

      console.log('Recherche de fichiers avec la requête:', searchQuery);

      const response = await window.gapi.client.drive.files.list({
        q: searchQuery,
        pageSize: 50,
        fields: 'files(id,name,mimeType,size,webViewLink,webContentLink,thumbnailLink,owners,sharedWithMe)',
        orderBy: 'modifiedTime desc'
      });

      const files = response.result.files || [];
      console.log(`${files.length} fichier(s) trouvé(s)`);
      return files;
    } catch (error) {
      console.error('Erreur lors de la recherche de fichiers:', error);
      throw error;
    }
  }

  static async getFileMetadata(fileId: string): Promise<DriveFile | null> {
    try {
      // Essayer d'abord avec l'API authentifiée
      if (await this.isSignedIn()) {
        console.log('Récupération des métadonnées pour le fichier (authentifié):', fileId);

        const response = await window.gapi.client.drive.files.get({
          fileId: fileId,
          fields: 'id,name,mimeType,size,webViewLink,webContentLink,thumbnailLink,owners,sharedWithMe'
        });

        console.log('Métadonnées récupérées:', response.result.name);
        return response.result;
      } else {
        // Fallback: utiliser l'API publique sans authentification
        console.log('Récupération des métadonnées pour le fichier (API publique):', fileId);
        return await this.getPublicFileMetadata(fileId);
      }
    } catch (error) {
      console.error('Erreur lors de la récupération des métadonnées:', error);
      // En cas d'erreur, essayer le fallback public
      try {
        return await this.getPublicFileMetadata(fileId);
      } catch (fallbackError) {
        console.error('Erreur fallback:', fallbackError);
        return null;
      }
    }
  }

  // Nouvelle méthode pour récupérer les métadonnées de fichiers publics
  static async getPublicFileMetadata(fileId: string): Promise<DriveFile | null> {
    try {
      console.log('Tentative de récupération publique pour:', fileId);
      
      // Utiliser l'API publique Google Drive
      const apiKey = import.meta.env.VITE_GOOGLE_API_KEY;
      const url = `https://www.googleapis.com/drive/v3/files/${fileId}?key=${apiKey}&fields=id,name,mimeType,size,webViewLink,webContentLink,thumbnailLink`;
      
      const response = await fetch(url);
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      
      const fileData = await response.json();
      
      console.log('Métadonnées publiques récupérées:', fileData.name);
      
      // Convertir au format DriveFile
      return {
        id: fileData.id,
        name: fileData.name || 'Fichier sans nom',
        mimeType: fileData.mimeType || 'application/octet-stream',
        size: fileData.size ? parseInt(fileData.size) : undefined,
        webViewLink: fileData.webViewLink || `https://drive.google.com/file/d/${fileId}/view`,
        webContentLink: fileData.webContentLink,
        thumbnailLink: fileData.thumbnailLink,
        owners: undefined, // Non disponible pour l'API publique
        sharedWithMe: false
      };
    } catch (error) {
      console.error('Erreur lors de la récupération publique:', error);
      
      // Dernière tentative: créer un objet minimal avec les infos de base
      console.log('Création d\'un objet fichier minimal pour:', fileId);
      return {
        id: fileId,
        name: 'Fichier Google Drive',
        mimeType: 'application/octet-stream',
        webViewLink: `https://drive.google.com/file/d/${fileId}/view`,
        sharedWithMe: false
      };
    }
  }

  static async saveDriveFileMetadata(file: DriveFile, userId: string): Promise<void> {
    try {
      console.log('Sauvegarde des métadonnées du fichier:', file.name);
      const { error } = await supabase
        .from('drive_files')
        .upsert({
          drive_file_id: file.id,
          name: file.name,
          mime_type: file.mimeType,
          size: file.size ? parseInt(file.size.toString()) : null,
          web_view_link: file.webViewLink,
          web_content_link: file.webContentLink,
          thumbnail_link: file.thumbnailLink,
          owner_email: file.owners?.[0]?.emailAddress,
          shared_with_me: file.sharedWithMe || false,
          created_by: userId
        }, {
          onConflict: 'drive_file_id'
        });

      if (error) {
        console.error('Erreur lors de la sauvegarde des métadonnées:', error);
      } else {
        console.log('Métadonnées sauvegardées avec succès');
      }
    } catch (error) {
      console.error('Erreur lors de la sauvegarde:', error);
    }
  }

  static extractFileIdFromUrl(url: string): string | null {
    // Patterns pour différents types d'URLs Google Drive
    const patterns = [
      /\/file\/d\/([a-zA-Z0-9-_]+)/,
      /id=([a-zA-Z0-9-_]+)/,
      /\/folders\/([a-zA-Z0-9-_]+)/,
      /^([a-zA-Z0-9-_]+)$/
    ];

    for (const pattern of patterns) {
      const match = url.match(pattern);
      if (match) {
        console.log('ID extrait de l\'URL:', match[1]);
        return match[1];
      }
    }

    console.warn('Impossible d\'extraire l\'ID de l\'URL:', url);
    return null;
  }

  static getFileIcon(mimeType: string): string {
    const iconMap: { [key: string]: string } = {
      'application/vnd.google-apps.document': '📄',
      'application/vnd.google-apps.spreadsheet': '📊',
      'application/vnd.google-apps.presentation': '📽️',
      'application/vnd.google-apps.folder': '📁',
      'application/pdf': '📋',
      'image/': '🖼️',
      'video/': '🎥',
      'audio/': '🎵',
      'text/': '📝'
    };

    for (const [type, icon] of Object.entries(iconMap)) {
      if (mimeType.startsWith(type)) {
        return icon;
      }
    }

    return '📄';
  }

  static formatFileSize(bytes?: number): string {
    if (!bytes) return 'Taille inconnue';

    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));

    return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${sizes[i]}`;
  }
}