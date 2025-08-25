import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import Button from '../components/ui/Button';
import { Download, Search, FileText, Trash2, Filter, Calendar, User, Image, Package, Eye, ChevronDown, ChevronUp } from 'lucide-react';
import ExcelJS from 'exceljs';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import Lightbox from 'yet-another-react-lightbox';
import 'yet-another-react-lightbox/styles.css';
import * as sizeOf from 'browser-image-size';

interface Document {
  id: string;
  storage_path: string;
  name: string;
  type: string;
  created_at: string;
}

interface Intervention {
  id: string;
  title: string;
  description: string;
  status: string;
  client_name: string;
  client_phone: string;
  location: string;
  created_at: string;
  started_at: string;
  completed_at: string;
  notes: string;
  hidden: boolean;
  technician?: {
    id: string;
    first_name: string;
    last_name: string;
  };
  photos: Array<{
    id: string;
    storage_path: string;
    stage: string;
    caption: string;
    created_at: string;
  }>;
  documents: Document[];
}

interface Technician {
  id: string;
  first_name: string;
  last_name: string;
}

interface BonIntervention {
  id: string;
  intervention_id: string;
  capture_url: string;
  created_at: string;
}

const TechnicianReports: React.FC = () => {
  const { user } = useAuth();
  const [interventions, setInterventions] = useState<Intervention[]>([]);
  const [technicians, setTechnicians] = useState<Technician[]>([]);
  const [selectedTechnicianId, setSelectedTechnicianId] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [lightboxImages, setLightboxImages] = useState<{ src: string }[]>([]);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [expandedCards, setExpandedCards] = useState<Set<string>>(new Set());
  const [dateRange, setDateRange] = useState({ start: '', end: '' });

  useEffect(() => {
    fetchData();
    fetchTechnicians();
  }, []);

  const fetchTechnicians = async () => {
    const { data } = await supabase
      .from('profiles')
      .select('id, first_name, last_name')
      .eq('role', 'technician');
    if (data) setTechnicians(data);
  };

  const fetchData = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('interventions')
      .select(`
        id,
        title,
        description,
        status,
        client_name,
        client_phone,
        location,
        created_at,
        started_at,
        completed_at,
        notes,
        hidden,
        technician:profiles!interventions_technician_id_fkey(id, first_name, last_name),
        photos(id, storage_path, stage, caption, created_at),
        documents(id, storage_path, name, type, created_at)
      `)
      .not('hidden', 'is', true)
      .order('created_at', { ascending: false });

    if (!error && data) setInterventions(data);
    setLoading(false);
  };

  const fetchBonIntervention = async (interventionId: string) => {
    try {
      const { data, error } = await supabase
        .from('bon_intervention')
        .select('id, intervention_id, capture_url, created_at')
        .eq('intervention_id', interventionId)
        .order('created_at', { ascending: false })
        .limit(1);

      if (error) {
        console.error("Erreur de récupération du bon d'intervention :", error);
        return null;
      }

      return data?.[0] || null;
    } catch (err) {
      console.error("Exception dans fetchBonIntervention :", err);
      return null;
    }
  };

  const getCorrectPhotoUrl = (storagePath: string): string => {
    if (storagePath.startsWith('http')) {
      return storagePath;
    }

    const buckets = ['intervention-assets', 'photos', 'documents'];

    for (const bucket of buckets) {
      if (storagePath.includes(`/storage/v1/object/public/${bucket}/`)) {
        return storagePath;
      }
    }

    return `https://uemwlwiwhxqvjwibevbi.supabase.co/storage/v1/object/public/intervention-assets/${storagePath}`;
  };

  const loadTemplate = async () => {
    const response = await fetch('/templates/template.xlsx');
    if (!response.ok) {
      throw new Error('Failed to load template');
    }
    return await response.arrayBuffer();
  };

  const getImageDimensions = async (arrayBuffer) => {
    return new Promise((resolve, reject) => {
      try {
        const dimensions = sizeOf(Buffer.from(arrayBuffer));
        resolve({ width: dimensions.width, height: dimensions.height });
      } catch (error) {
        reject(error);
      }
    });
  };

  const fillExcelTemplate = async (intervention: Intervention, bonIntervention: BonIntervention | null) => {
    try {
    //  console.log('📥 Chargement du template Excel...');

      // Charger le template
      const templateBuffer = await loadTemplate();
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(templateBuffer);

    //  console.log('✅ Template Excel chargé avec succès');

      // FEUILLE 1 : Données principales
      const mainSheet = workbook.getWorksheet(1);
      if (!mainSheet) {
        throw new Error('Feuille principale non trouvée');
      }

      // FEUILLE 2 : Photos
      const photoSheet = workbook.getWorksheet(2);
      if (!photoSheet) {
        throw new Error('Feuille photos non trouvée');
      }

      const technicianName = intervention.technician
        ? `${intervention.technician.first_name} ${intervention.technician.last_name}`
        : 'Non assigné';

      //console.log('📝 Remplissage des données principales...');

      // REMPLIR LA FEUILLE 1 - Données principales
      mainSheet.getCell('B13').value = 'FIBME';
      mainSheet.getCell('C13').value = technicianName;
      mainSheet.getCell('D13').value = intervention.description || '';

      mainSheet.getCell('A24').value = intervention.id;
      mainSheet.getCell('B24').value = new Date(intervention.created_at).toLocaleDateString('fr-FR');
      mainSheet.getCell('C24').value = intervention.client_name;
      mainSheet.getCell('D24').value = 'Réclamation Traitée';
      mainSheet.getCell('E24').value = 'OK';

   //   console.log('📸 Ajout des photos dans la feuille 2...');

      // REMPLIR LA FEUILLE 2 - Photos
      const beforePhotos = intervention.photos.filter(p => p.stage === 'before');
      const afterPhotos = intervention.photos.filter(p => p.stage === 'after');

      // PHOTOS AVANT - Colonne B, lignes 2-11
      for (let i = 0; i < Math.min(beforePhotos.length, 5); i++) {
        const photo = beforePhotos[i];
        try {
    //      console.log(`Ajout photo avant ${i + 1}`);

          const photoUrl = getCorrectPhotoUrl(photo.storage_path);
          const response = await fetch(photoUrl);
          if (response.ok) {
            const arrayBuffer = await response.arrayBuffer();
            const imageId = workbook.addImage({
              buffer: arrayBuffer,
              extension: photo.storage_path.toLowerCase().includes('.png') ? 'png' : 'jpeg',
            });

            // Obtenir les dimensions de l'image
            const dimensions = await getImageDimensions(arrayBuffer);
      //      console.log(`Dimensions de la photo avant ${i + 1}: ${dimensions.width}x${dimensions.height}`);

            // Ajuster l'emplacement de l'image
            const col = i * 6 + 1; // Ajustement pour les colonnes A, G, M, R, S
            photoSheet.addImage(imageId, {
              tl: { col: col, row: 1 }, // Ligne 2
              ext: { width: dimensions.width / 10, height: dimensions.height / 10 }, // Ajustement des dimensions
            });

      //      console.log(`✅ Photo avant ${i + 1} ajoutée en colonne ${String.fromCharCode(65 + col)}`);
          } else {
      //      console.error(`Erreur lors de la récupération de la photo avant ${i + 1}: ${response.status}`);
          }
        } catch (error) {
        console.error(`Erreur photo avant ${i + 1}:`, error);
        }
      }

      // Etiquette "Avant" - Colonne B, ligne 12
      photoSheet.getCell('B12').value = 'Avant';

      // PHOTOS APRÈS - Colonne B, lignes 14-23
      for (let i = 0; i < Math.min(afterPhotos.length, 5); i++) {
        const photo = afterPhotos[i];
        try {
     //     console.log(`Ajout photo après ${i + 1}`);

          const photoUrl = getCorrectPhotoUrl(photo.storage_path);
          const response = await fetch(photoUrl);
          if (response.ok) {
            const arrayBuffer = await response.arrayBuffer();
            const imageId = workbook.addImage({
              buffer: arrayBuffer,
              extension: photo.storage_path.toLowerCase().includes('.png') ? 'png' : 'jpeg',
            });

            // Obtenir les dimensions de l'image
            const dimensions = await getImageDimensions(arrayBuffer);
     //       console.log(`Dimensions de la photo après ${i + 1}: ${dimensions.width}x${dimensions.height}`);

            // Ajuster l'emplacement de l'image
            const col = i * 6 + 1; // Ajustement pour les colonnes A, G, M, R, S
            photoSheet.addImage(imageId, {
              tl: { col: col, row: 13 }, // Ligne 14
              ext: { width: dimensions.width / 10, height: dimensions.height / 10 }, // Ajustement des dimensions
            });

       //     console.log(`✅ Photo après ${i + 1} ajoutée en colonne ${String.fromCharCode(65 + col)}`);
          } else {
            console.error(`Erreur lors de la récupération de la photo après ${i + 1}: ${response.status}`);
          }
        } catch (error) {
          console.error(`Erreur photo après ${i + 1}:`, error);
        }
      }

      // Etiquette "Après" - Colonne B, ligne 24
      photoSheet.getCell('B24').value = 'Après';

     // console.log('💾 Sauvegarde du fichier...');
      // Sauvegarder le fichier modifié
      const buffer = await workbook.xlsx.writeBuffer();
      saveAs(new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
        `CR_Intervention_${intervention.title.replace(/\s+/g, '_')}.xlsx`);

    //  console.log('✅ Template Excel rempli avec succès');

    } catch (error) {
      console.error('❌ Erreur lors du remplissage du template:', error);
    //  alert(`Erreur: ${error.message}`);
    }
  };

  const exportInterventionToPDF = async (intervention: Intervention, bonIntervention: BonIntervention | null) => {
    try {
      const pdfDoc = await PDFDocument.create();
      const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
      const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

      let page = pdfDoc.addPage([595, 842]);
      const { height, width } = page.getSize();
      let y = height - 50;

      page.drawText('RAPPORT D\'INTERVENTION – FIBME', {
        x: 50, y: y, size: 18, font: boldFont, color: rgb(0, 0.2, 0.8)
      });
      y -= 40;

      page.drawText('INFORMATIONS GÉNÉRALES', {
        x: 50, y: y, size: 14, font: boldFont, color: rgb(0, 0, 0)
      });
      y -= 25;

      const technicianName = intervention.technician ?
        `${intervention.technician.first_name} ${intervention.technician.last_name}` :
        'Non assigné';

      const infos = [
        `Titre: ${intervention.title}`,
        `Description: ${intervention.description}`,
        `Client: ${intervention.client_name}`,
        `Téléphone: ${intervention.client_phone || 'Non renseigné'}`,
        `Adresse: ${intervention.location}`,
        `Technicien: ${technicianName}`,
        `Statut: ${intervention.status || 'Non défini'}`,
        `Date création: ${new Date(intervention.created_at).toLocaleDateString('fr-FR')}`,
        `Référence: ${intervention.id}`
      ];

      infos.forEach(info => {
        page.drawText(info, { x: 50, y: y, size: 11, font });
        y -= 18;
      });

      y -= 20;

      if (intervention.notes) {
        page.drawText('NOTES:', { x: 50, y: y, size: 12, font: boldFont });
        y -= 20;

        const maxWidth = 500;
        const words = intervention.notes.split(' ');
        let currentLine = '';

        words.forEach(word => {
          const testLine = currentLine + (currentLine ? ' ' : '') + word;
          const textWidth = font.widthOfTextAtSize(testLine, 10);

          if (textWidth > maxWidth && currentLine) {
            page.drawText(currentLine, { x: 50, y: y, size: 10, font });
            y -= 15;
            currentLine = word;
          } else {
            currentLine = testLine;
          }
        });

        if (currentLine) {
          page.drawText(currentLine, { x: 50, y: y, size: 10, font });
          y -= 30;
        }
      }

      if (intervention.photos && intervention.photos.length > 0) {
        page.drawText('PHOTOS DE L\'INTERVENTION', {
          x: 50, y: y, size: 14, font: boldFont, color: rgb(0, 0, 0)
        });
        y -= 25;

        page.drawText(`${intervention.photos.length} photo(s) disponible(s):`, {
          x: 50, y: y, size: 11, font
        });
        y -= 40;

        for (const [index, photo] of intervention.photos.entries()) {
          if (index > 0 || y < 400) {
            page = pdfDoc.addPage([595, 842]);
            y = height - 50;

            page.drawText(`PHOTO ${index + 1}`, {
              x: 50, y: y, size: 16, font: boldFont, color: rgb(0, 0.2, 0.8)
            });
            y -= 40;
          }

          const stageText = photo.stage === 'before' ? 'Avant' :
                           photo.stage === 'after' ? 'Après' : 'Pendant';

          try {
            const imageUrl = getCorrectPhotoUrl(photo.storage_path);
            console.log(`Tentative de chargement de l'image ${index + 1}:`, imageUrl);

            const buckets = ['intervention-assets', 'photos'];
            let imageLoaded = false;

            for (const bucket of buckets) {
              if (imageLoaded) break;

              const testUrl = photo.storage_path.startsWith('http')
                ? photo.storage_path
                : `https://uemwlwiwhxqvjwibevbi.supabase.co/storage/v1/object/public/${bucket}/${photo.storage_path}`;

              try {
                const response = await fetch(testUrl);
                if (response.ok) {
                  const imageBytes = await response.arrayBuffer();

                  let image;
                  try {
                    if (photo.storage_path.toLowerCase().includes('.png')) {
                      image = await pdfDoc.embedPng(imageBytes);
                    } else {
                      image = await pdfDoc.embedJpg(imageBytes);
                    }

                    const maxImageWidth = 400;
                    const maxImageHeight = 500;
                    const imageAspectRatio = image.width / image.height;

                    let imageWidth = maxImageWidth;
                    let imageHeight = maxImageWidth / imageAspectRatio;

                    if (imageHeight > maxImageHeight) {
                      imageHeight = maxImageHeight;
                      imageWidth = maxImageHeight * imageAspectRatio;
                    }

                    const imageX = (width - imageWidth) / 2;

                    page.drawText(`${stageText} - ${photo.caption || 'Aucune description'}`, {
                      x: 50,
                      y: y,
                      size: 12,
                      font: boldFont
                    });

                    page.drawText(`Date: ${new Date(photo.created_at).toLocaleDateString('fr-FR')}`, {
                      x: 50,
                      y: y - 20,
                      size: 10,
                      font
                    });

                    y -= 50;

                    page.drawImage(image, {
                      x: imageX,
                      y: y - imageHeight,
                      width: imageWidth,
                      height: imageHeight
                    });

                    y -= imageHeight + 30;
                    imageLoaded = true;

                 //   console.log(`✅ Image ${index + 1} ajoutée en grand format (${imageWidth}x${imageHeight})`);

                  } catch (embedError) {
                    console.error(`Erreur lors de l'intégration de l'image ${index + 1}:`, embedError);
                  }
                }
              } catch (fetchError) {
                console.warn(`Image non trouvée dans ${bucket}:`, fetchError);
              }
            }

            if (!imageLoaded) {
              page.drawText(`${index + 1}. ${stageText} - Image non disponible`, {
                x: 50, y: y, size: 12, font: boldFont
              });
              if (photo.caption && photo.caption !== 'Aucune description') {
                page.drawText(`Description: ${photo.caption}`, {
                  x: 70, y: y - 20, size: 10, font
                });
                y -= 40;
              } else {
                y -= 25;
              }
            }

          } catch (error) {
            console.error(`Erreur lors du traitement de l'image ${index + 1}:`, error);
            page.drawText(`${index + 1}. ${stageText} - Erreur de chargement`, {
              x: 50, y: y, size: 12, font: boldFont
            });
            y -= 25;
          }
        }
      }

      if (bonIntervention && bonIntervention.capture_url) {
        try {
         // console.log('🔧 Intégration du bon d\'intervention dans le PDF...');

          page = pdfDoc.addPage([595, 842]);
          y = height - 50;

          page.drawText('BON D\'INTERVENTION', {
            x: 50, y: y, size: 16, font: boldFont, color: rgb(0, 0.2, 0.8)
          });
          y -= 40;

          const bonResponse = await fetch(bonIntervention.capture_url);
          if (bonResponse.ok) {
            const bonPdfBytes = await bonResponse.arrayBuffer();

            try {
              const bonPdfDoc = await PDFDocument.load(bonPdfBytes);
              const bonPages = bonPdfDoc.getPages();

              for (const bonPage of bonPages) {
                const [copiedPage] = await pdfDoc.copyPages(bonPdfDoc, [bonPages.indexOf(bonPage)]);
                pdfDoc.addPage(copiedPage);
              }

            //  console.log(`✅ Bon d'intervention intégré (${bonPages.length} page(s))`);

            } catch (bonPdfError) {
              console.error('Erreur lors de l\'intégration du bon PDF:', bonPdfError);
              page.drawText('Bon d\'intervention disponible séparément', {
                x: 50, y: y, size: 12, font
              });
              page.drawText(`Créé le: ${new Date(bonIntervention.created_at).toLocaleDateString('fr-FR')}`, {
                x: 50, y: y - 20, size: 11, font
              });
              page.drawText(`ID: ${bonIntervention.id}`, { x: 50, y: y - 40, size: 11, font });
            }
          } else {
            page.drawText('Bon d\'intervention non accessible', {
              x: 50, y: y, size: 12, font
            });
          }

        } catch (bonError) {
          console.error('Erreur lors du traitement du bon d\'intervention:', bonError);
        }
      }

      const pages = pdfDoc.getPages();
      pages.forEach((currentPage, pageIndex) => {
        currentPage.drawText(
          `Page ${pageIndex + 1}/${pages.length} - Rapport généré le ${new Date().toLocaleDateString('fr-FR')} à ${new Date().toLocaleTimeString('fr-FR')}`,
          {
            x: 50, y: 30, size: 8, font, color: rgb(0.5, 0.5, 0.5)
          }
        );
      });

      const pdfBytes = await pdfDoc.save();
      saveAs(new Blob([pdfBytes], { type: 'application/pdf' }),
        `rapport-complet-${intervention.title.replace(/\s+/g, '_')}.pdf`);

   //   console.log('✅ PDF complet généré avec images en grand format et bon d\'intervention intégré');

    } catch (error) {
      console.error('Erreur lors de l\'exportation PDF:', error);
    //  alert('Erreur lors de la création du fichier PDF. Veuillez réessayer.');
    }
  };

  const exportAllPDFZip = async (intervention, bonIntervention) => {
    try {
      const zip = new JSZip();
    //  console.log('🔧 Création du ZIP complet...');

      // Génération du fichier Excel
      const excelBlob = await generateExcelBlob(intervention, bonIntervention);
      zip.file('01-Donnees_Detaillees.xlsx', excelBlob);

      // Génération du fichier PDF
      const pdfBlob = await generatePDFBlob(intervention, bonIntervention);
      zip.file('00-Rapport_Resume.pdf', pdfBlob);

      // Ajout des photos Avant et Après
      if (intervention.photos && intervention.photos.length > 0) {
        const beforePhotosFolder = zip.folder('02-Photos_Avant');
        const afterPhotosFolder = zip.folder('03-Photos_Apres');

        let beforeCount = 1;
        let afterCount = 1;

        for (const [index, photo] of intervention.photos.entries()) {
          try {
    //        console.log(`📸 Traitement photo ${index + 1}/${intervention.photos.length}...`);

            const buckets = ['intervention-assets', 'photos'];
            let photoDownloaded = false;

            for (const bucket of buckets) {
              if (photoDownloaded) break;

              const photoUrl = photo.storage_path.startsWith('http')
                ? photo.storage_path
                : `https://uemwlwiwhxqvjwibevbi.supabase.co/storage/v1/object/public/${bucket}/${photo.storage_path}`;

              try {
                const response = await fetch(photoUrl);
                if (response.ok) {
                  const blob = await response.blob();
                  const fileExtension = photo.storage_path.split('.').pop() || 'jpg';

                  let fileName;
                  let targetFolder;

                  if (photo.stage === 'before') {
                    fileName = `${String(beforeCount).padStart(2, '0')}-Avant-${photo.caption ? photo.caption.substring(0, 20).replace(/[^a-zA-Z0-9]/g, '_') : 'sans_description'}.${fileExtension}`;
                    targetFolder = beforePhotosFolder;
                    beforeCount++;
                  } else if (photo.stage === 'after') {
                    fileName = `${String(afterCount).padStart(2, '0')}-Apres-${photo.caption ? photo.caption.substring(0, 20).replace(/[^a-zA-Z0-9]/g, '_') : 'sans_description'}.${fileExtension}`;
                    targetFolder = afterPhotosFolder;
                    afterCount++;
                  }

                  if (targetFolder) {
                    targetFolder.file(fileName, blob);
                    photoDownloaded = true;
        //            console.log(`✅ Photo ${index + 1} ajoutée: ${fileName}`);
                  }
                }
              } catch (bucketError) {
                console.warn(`❌ Photo non trouvée dans ${bucket}:`, bucketError);
              }
            }

            if (!photoDownloaded) {
              console.error(`❌ Impossible de télécharger la photo ${index + 1}`);

              const errorInfo = `Photo non disponible
ID: ${photo.id}
Étape: ${photo.stage}
Description: ${photo.caption || 'Aucune'}
Chemin: ${photo.storage_path}
Date: ${new Date(photo.created_at).toLocaleDateString('fr-FR')}`;

              if (photo.stage === 'before') {
                beforePhotosFolder?.file(`${String(beforeCount).padStart(2, '0')}-ERREUR.txt`, errorInfo);
                beforeCount++;
              } else if (photo.stage === 'after') {
                afterPhotosFolder?.file(`${String(afterCount).padStart(2, '0')}-ERREUR.txt`, errorInfo);
                afterCount++;
              }
            }

          } catch (photoError) {
            console.error(`Erreur lors du traitement de la photo ${photo.id}:`, photoError);
          }
        }
      }

      // Ajout du bon d'intervention
      if (bonIntervention && bonIntervention.capture_url) {
        try {
      //    console.log('📄 Ajout du bon d\'intervention...');
          const bonResponse = await fetch(bonIntervention.capture_url);
          if (bonResponse.ok) {
            const bonBlob = await bonResponse.blob();
            const bonFileName = `04-Bon_Intervention_${new Date(bonIntervention.created_at).toLocaleDateString('fr-FR').replace(/\//g, '-')}.pdf`;
            zip.file(bonFileName, bonBlob);
       //     console.log('✅ Bon d\'intervention ajouté');
          }
        } catch (bonError) {
          console.error('❌ Erreur lors du téléchargement du bon d\'intervention:', bonError);

          const bonInfo = `Bon d'intervention non accessible
ID: ${bonIntervention.id}
URL: ${bonIntervention.capture_url}
Date création: ${new Date(bonIntervention.created_at).toLocaleDateString('fr-FR')}
Erreur: ${bonError.message || 'Erreur inconnue'}`;

          zip.file('04-Bon_Intervention_ERREUR.txt', bonInfo);
        }
      }

      // Génération finale du ZIP
      const zipBlob = await zip.generateAsync({
        type: 'blob',
        compression: 'DEFLATE',
        compressionOptions: { level: 6 },
        comment: `Rapport complet d'intervention - ${intervention.title} - Généré le ${new Date().toLocaleDateString('fr-FR')}`
      });

      const zipFileName = `Intervention_Complete_${intervention.title.replace(/[^a-zA-Z0-9]/g, '_')}_${new Date().toISOString().split('T')[0]}.zip`;
      saveAs(zipBlob, zipFileName);

  //    console.log(`✅ ZIP complet généré: ${zipFileName}`);

    } catch (error) {
      console.error('❌ Erreur lors de la création du ZIP complet:', error);
    //  alert('Erreur lors de la création du ZIP des rapports. Veuillez réessayer.');
    }
  };

  const generateExcelBlob = async (intervention, bonIntervention) => {
    const workbook = new ExcelJS.Workbook();
    const technicianName = intervention.technician
      ? `${intervention.technician.first_name} ${intervention.technician.last_name}`
      : 'Non assigné';

    const detailsSheet = workbook.addWorksheet('Détails Intervention');

    const detailsData = [
      ['Titre', intervention.title],
      ['Description', intervention.description],
      ['Statut', intervention.status || 'Non défini'],
      ['Client', intervention.client_name],
      ['Téléphone', intervention.client_phone || 'Non renseigné'],
      ['Adresse', intervention.location],
      ['Technicien', technicianName],
      ['Date de création', new Date(intervention.created_at).toLocaleDateString('fr-FR')],
      ['Date de début', intervention.started_at ? new Date(intervention.started_at).toLocaleDateString('fr-FR') : 'Non commencée'],
      ['Date de fin', intervention.completed_at ? new Date(intervention.completed_at).toLocaleDateString('fr-FR') : 'Non terminée'],
      ['Notes', intervention.notes || 'Aucune note']
    ];

    detailsData.forEach((row, index) => {
      detailsSheet.getCell(`A${index + 1}`).value = row[0];
      detailsSheet.getCell(`A${index + 1}`).font = { bold: true };
      detailsSheet.getCell(`B${index + 1}`).value = row[1];
    });

    detailsSheet.columns = [
      { width: 20 },
      { width: 50 }
    ];

    const photosSheet = workbook.addWorksheet('Photos');

    photosSheet.columns = [
      { width: 15 },
      { width: 20 },
      { width: 30 },
      { width: 30 }
    ];

    const photoHeaders = ['Étape', 'Date', 'Description', 'Image'];
    photoHeaders.forEach((header, index) => {
      const cell = photosSheet.getCell(1, index + 1);
      cell.value = header;
      cell.font = { bold: true };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFE0E0E0' }
      };
    });

    if (intervention.photos && intervention.photos.length > 0) {
      let currentRow = 2;

      for (const [index, photo] of intervention.photos.entries()) {
        const stageText = photo.stage === 'before' ? 'Avant' :
                         photo.stage === 'after' ? 'Après' : 'Pendant';

        photosSheet.getCell(currentRow, 1).value = stageText;
        photosSheet.getCell(currentRow, 2).value = new Date(photo.created_at).toLocaleDateString('fr-FR');
        photosSheet.getCell(currentRow, 3).value = photo.caption || 'Aucune description';

        try {
          const photoUrl = getCorrectPhotoUrl(photo.storage_path);
   //       console.log(`Téléchargement de l'image ${index + 1}:`, photoUrl);

          const buckets = ['intervention-assets', 'photos'];
          let imageAdded = false;

          for (const bucket of buckets) {
            if (imageAdded) break;

            const testUrl = photo.storage_path.startsWith('http')
              ? photo.storage_path
              : `https://uemwlwiwhxqvjwibevbi.supabase.co/storage/v1/object/public/${bucket}/${photo.storage_path}`;

            try {
              const response = await fetch(testUrl);
              if (response.ok) {
                const arrayBuffer = await response.arrayBuffer();

                const isJpeg = photo.storage_path.toLowerCase().includes('.jpg') ||
                              photo.storage_path.toLowerCase().includes('.jpeg');
                const isPng = photo.storage_path.toLowerCase().includes('.png');

                if (isJpeg || isPng) {
                  const imageId = workbook.addImage({
                    buffer: arrayBuffer,
                    extension: isJpeg ? 'jpeg' : 'png',
                  });

                  photosSheet.getRow(currentRow).height = 120;

                  photosSheet.addImage(imageId, {
                    tl: { col: 3, row: currentRow - 1 },
                    ext: { width: 150, height: 120 },
                    editAs: 'oneCell'
                  });

                  imageAdded = true;
             //     console.log(`✅ Image ${index + 1} ajoutée dans Excel`);
                } else {
                  console.warn(`Type d'image non supporté: ${photo.storage_path}`);
                }
              }
            } catch (bucketError) {
              console.warn(`❌ Image non trouvée dans ${bucket}:`, bucketError);
            }
          }

          if (!imageAdded) {
            photosSheet.getCell(currentRow, 4).value = '❌ Image non disponible';
          }

        } catch (error) {
          console.error(`Erreur lors du traitement de l'image ${photo.id}:`, error);
          photosSheet.getCell(currentRow, 4).value = 'Erreur de chargement';
        }

        currentRow++;
      }
    }

    const bonSheet = workbook.addWorksheet('Bon Intervention');

    const bonHeaders = ['ID Bon', 'Date de création', 'URL PDF', 'Aperçu'];
    bonHeaders.forEach((header, index) => {
      const cell = bonSheet.getCell(1, index + 1);
      cell.value = header;
      cell.font = { bold: true };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFE0E0E0' }
      };
    });

    if (bonIntervention) {
      bonSheet.getCell('A2').value = bonIntervention.id;
      bonSheet.getCell('B2').value = new Date(bonIntervention.created_at).toLocaleDateString('fr-FR');
      bonSheet.getCell('C2').value = bonIntervention.capture_url;

      // Essayer d'intégrer le bon d'intervention comme image
      try {
        const bonResponse = await fetch(bonIntervention.capture_url);
        if (bonResponse.ok) {
          const bonArrayBuffer = await bonResponse.arrayBuffer();
          const contentType = bonResponse.headers.get('content-type');

          if (contentType && contentType.includes('application/pdf')) {
            // Pour les PDF, on ne peut pas les convertir facilement en image dans le navigateur
            // On indique simplement qu'il s'agit d'un PDF
            bonSheet.getCell('D2').value = '📄 PDF - Voir fichier séparé';
     //       console.log('PDF détecté - référence ajoutée');
          } else {
            // Si c'est déjà une image, l'intégrer directement
            const bonImageId = workbook.addImage({
              buffer: bonArrayBuffer,
              extension: 'png',
            });

            bonSheet.getRow(2).height = 150;

            bonSheet.addImage(bonImageId, {
              tl: { col: 3, row: 1 },
              ext: { width: 200, height: 150 },
              editAs: 'oneCell'
            });

    //        console.log('✅ Bon d\'intervention intégré comme image');
          }
        }
      } catch (error) {
        console.error('Erreur lors de l\'intégration du bon:', error);
        bonSheet.getCell('D2').value = '❌ Erreur de chargement';
      }
    }

    bonSheet.columns = [
      { width: 40 },
      { width: 20 },
      { width: 80 },
      { width: 30 }
    ];

    const buffer = await workbook.xlsx.writeBuffer();
    return new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  };

  const generatePDFBlob = async (intervention, bonIntervention) => {
    const pdfDoc = await PDFDocument.create();
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

    let page = pdfDoc.addPage([595, 842]);
    const { height, width } = page.getSize();
    let y = height - 50;

    page.drawText('RAPPORT D\'INTERVENTION – FIBME', {
      x: 50, y: y, size: 18, font: boldFont, color: rgb(0, 0.2, 0.8)
    });
    y -= 40;

    page.drawText('INFORMATIONS GÉNÉRALES', {
      x: 50, y: y, size: 14, font: boldFont, color: rgb(0, 0, 0)
    });
    y -= 25;

    const technicianName = intervention.technician ?
      `${intervention.technician.first_name} ${intervention.technician.last_name}` :
      'Non assigné';

    const infos = [
      `Titre: ${intervention.title}`,
      `Description: ${intervention.description}`,
      `Client: ${intervention.client_name}`,
      `Téléphone: ${intervention.client_phone || 'Non renseigné'}`,
      `Adresse: ${intervention.location}`,
      `Technicien: ${technicianName}`,
      `Statut: ${intervention.status || 'Non défini'}`,
      `Date création: ${new Date(intervention.created_at).toLocaleDateString('fr-FR')}`,
      `Référence: ${intervention.id}`
    ];

    infos.forEach(info => {
      page.drawText(info, { x: 50, y: y, size: 11, font });
      y -= 18;
    });

    y -= 20;

    if (intervention.notes) {
      page.drawText('NOTES:', { x: 50, y: y, size: 12, font: boldFont });
      y -= 20;

      const maxWidth = 500;
      const words = intervention.notes.split(' ');
      let currentLine = '';

      words.forEach(word => {
        const testLine = currentLine + (currentLine ? ' ' : '') + word;
        const textWidth = font.widthOfTextAtSize(testLine, 10);

        if (textWidth > maxWidth && currentLine) {
          page.drawText(currentLine, { x: 50, y: y, size: 10, font });
          y -= 15;
          currentLine = word;
        } else {
          currentLine = testLine;
        }
      });

      if (currentLine) {
        page.drawText(currentLine, { x: 50, y: y, size: 10, font });
        y -= 30;
      }
    }

    if (intervention.photos && intervention.photos.length > 0) {
      page.drawText('PHOTOS DE L\'INTERVENTION', {
        x: 50, y: y, size: 14, font: boldFont, color: rgb(0, 0, 0)
      });
      y -= 25;

      page.drawText(`${intervention.photos.length} photo(s) disponible(s):`, {
        x: 50, y: y, size: 11, font
      });
      y -= 40;

      for (const [index, photo] of intervention.photos.entries()) {
        if (index > 0 || y < 400) {
          page = pdfDoc.addPage([595, 842]);
          y = height - 50;

          page.drawText(`PHOTO ${index + 1}`, {
            x: 50, y: y, size: 16, font: boldFont, color: rgb(0, 0.2, 0.8)
          });
          y -= 40;
        }

        const stageText = photo.stage === 'before' ? 'Avant' :
                         photo.stage === 'after' ? 'Après' : 'Pendant';

        try {
          const imageUrl = getCorrectPhotoUrl(photo.storage_path);
    //      console.log(`Tentative de chargement de l'image ${index + 1}:`, imageUrl);

          const buckets = ['intervention-assets', 'photos'];
          let imageLoaded = false;

          for (const bucket of buckets) {
            if (imageLoaded) break;

            const testUrl = photo.storage_path.startsWith('http')
              ? photo.storage_path
              : `https://uemwlwiwhxqvjwibevbi.supabase.co/storage/v1/object/public/${bucket}/${photo.storage_path}`;

            try {
              const response = await fetch(testUrl);
              if (response.ok) {
                const imageBytes = await response.arrayBuffer();

                let image;
                try {
                  if (photo.storage_path.toLowerCase().includes('.png')) {
                    image = await pdfDoc.embedPng(imageBytes);
                  } else {
                    image = await pdfDoc.embedJpg(imageBytes);
                  }

                  const maxImageWidth = 400;
                  const maxImageHeight = 500;
                  const imageAspectRatio = image.width / image.height;

                  let imageWidth = maxImageWidth;
                  let imageHeight = maxImageWidth / imageAspectRatio;

                  if (imageHeight > maxImageHeight) {
                    imageHeight = maxImageHeight;
                    imageWidth = maxImageHeight * imageAspectRatio;
                  }

                  const imageX = (width - imageWidth) / 2;

                  page.drawText(`${stageText} - ${photo.caption || 'Aucune description'}`, {
                    x: 50,
                    y: y,
                    size: 12,
                    font: boldFont
                  });

                  page.drawText(`Date: ${new Date(photo.created_at).toLocaleDateString('fr-FR')}`, {
                    x: 50,
                    y: y - 20,
                    size: 10,
                    font
                  });

                  y -= 50;

                  page.drawImage(image, {
                    x: imageX,
                    y: y - imageHeight,
                    width: imageWidth,
                    height: imageHeight
                  });

                  y -= imageHeight + 30;
                  imageLoaded = true;

             //     console.log(`✅ Image ${index + 1} ajoutée en grand format (${imageWidth}x${imageHeight})`);

                } catch (embedError) {
                  console.error(`Erreur lors de l'intégration de l'image ${index + 1}:`, embedError);
                }
              }
            } catch (fetchError) {
              console.warn(`Image non trouvée dans ${bucket}:`, fetchError);
            }
          }

          if (!imageLoaded) {
            page.drawText(`${index + 1}. ${stageText} - Image non disponible`, {
              x: 50, y: y, size: 12, font: boldFont
            });
            if (photo.caption && photo.caption !== 'Aucune description') {
              page.drawText(`Description: ${photo.caption}`, {
                x: 70, y: y - 20, size: 10, font
              });
              y -= 40;
            } else {
              y -= 25;
            }
          }

        } catch (error) {
          console.error(`Erreur lors du traitement de l'image ${index + 1}:`, error);
          page.drawText(`${index + 1}. ${stageText} - Erreur de chargement`, {
            x: 50, y: y, size: 12, font: boldFont
          });
          y -= 25;
        }
      }
    }

    if (bonIntervention && bonIntervention.capture_url) {
      try {
      //  console.log('🔧 Intégration du bon d\'intervention dans le PDF...');

        page = pdfDoc.addPage([595, 842]);
        y = height - 50;

        page.drawText('BON D\'INTERVENTION', {
          x: 50, y: y, size: 16, font: boldFont, color: rgb(0, 0.2, 0.8)
        });
        y -= 40;

        const bonResponse = await fetch(bonIntervention.capture_url);
        if (bonResponse.ok) {
          const bonPdfBytes = await bonResponse.arrayBuffer();

          try {
            const bonPdfDoc = await PDFDocument.load(bonPdfBytes);
            const bonPages = bonPdfDoc.getPages();

            for (const bonPage of bonPages) {
              const [copiedPage] = await pdfDoc.copyPages(bonPdfDoc, [bonPages.indexOf(bonPage)]);
              pdfDoc.addPage(copiedPage);
            }

       //     console.log(`✅ Bon d'intervention intégré (${bonPages.length} page(s))`);

          } catch (bonPdfError) {
            console.error('Erreur lors de l\'intégration du bon PDF:', bonPdfError);
            page.drawText('Bon d\'intervention disponible séparément', {
              x: 50, y: y, size: 12, font
            });
            page.drawText(`Créé le: ${new Date(bonIntervention.created_at).toLocaleDateString('fr-FR')}`, {
              x: 50, y: y - 20, size: 11, font
            });
            page.drawText(`ID: ${bonIntervention.id}`, { x: 50, y: y - 40, size: 11, font });
          }
        } else {
          page.drawText('Bon d\'intervention non accessible', {
            x: 50, y: y, size: 12, font
          });
        }

      } catch (bonError) {
        console.error('Erreur lors du traitement du bon d\'intervention:', bonError);
      }
    }

    const pages = pdfDoc.getPages();
    pages.forEach((currentPage, pageIndex) => {
      currentPage.drawText(
        `Page ${pageIndex + 1}/${pages.length} - Rapport généré le ${new Date().toLocaleDateString('fr-FR')} à ${new Date().toLocaleTimeString('fr-FR')}`,
        {
          x: 50, y: 30, size: 8, font, color: rgb(0.5, 0.5, 0.5)
        }
      );
    });

    const pdfBytes = await pdfDoc.save();
    return new Blob([pdfBytes], { type: 'application/pdf' });
  };

  const handleDelete = async (interventionId: string) => {
    const confirmDelete = window.confirm("Êtes-vous sûr de vouloir supprimer cette intervention ?");
    if (!confirmDelete) return;

    try {
      const { error } = await supabase
        .from('interventions')
        .update({ hidden: true })
        .eq('id', interventionId);

      if (error) throw error;

      setInterventions(prev => prev.filter(i => i.id !== interventionId));
    //  alert('Intervention supprimée avec succès');
    } catch (error) {
      console.error('Erreur lors de la suppression:', error);
   //   alert('Erreur lors de la suppression de l\'intervention');
    }
  };

  const handleDownloadReport = async (intervention: Intervention, format: string) => {
    try {
      const bonIntervention = await fetchBonIntervention(intervention.id);

      if (format === 'excel') {
        await fillExcelTemplate(intervention, bonIntervention);
      } else if (format === 'pdf') {
        await exportInterventionToPDF(intervention, bonIntervention);
      } else if (format === 'zip') {
        await exportAllPDFZip(intervention, bonIntervention);
      }
    } catch (error) {
      console.error(`Erreur lors de l'exportation au format ${format}:`, error);
     // alert(`Erreur lors de l'exportation au format ${format}. Veuillez réessayer.`);
    }
  };

  const handleDownloadBonIntervention = async (intervention: Intervention) => {
    try {
      const bonIntervention = await fetchBonIntervention(intervention.id);

      if (!bonIntervention || !bonIntervention.capture_url) {
    //    alert("Aucun fichier PDF disponible pour ce bon d'intervention.");
        return;
      }

      const response = await fetch(bonIntervention.capture_url);
      if (!response.ok) {
        throw new Error("Échec du téléchargement du PDF");
      }

      const blob = await response.blob();
      saveAs(blob, `bon_intervention_${intervention.title.replace(/\s+/g, '_')}.pdf`);
    } catch (error) {
      console.error("Erreur lors du téléchargement du bon d'intervention :", error);
   //   alert("Une erreur est survenue. Veuillez réessayer.");
    }
  };

  const verifyPhotoPaths = async () => {
   // console.log('🔍 Vérification des chemins photos...');
    const { data: photos } = await supabase.from('photos').select('*').limit(5);

    if (photos) {
      for (const photo of photos) {
        const buckets = ['intervention-assets', 'photos'];
       // console.log(`Photo ${photo.id}:`);

        for (const bucket of buckets) {
          const url = `https://uemwlwiwhxqvjwibevbi.supabase.co/storage/v1/object/public/${bucket}/${photo.storage_path}`;
          try {
            const response = await fetch(url, { method: 'HEAD' });
        //    console.log(`  ${bucket}: ${response.ok ? '✅' : '❌'} (${response.status})`);
            if (response.ok) break;
          } catch (e) {
         //   console.log(`  ${bucket}: ❌ erreur`);
          }
        }
      }
    }
  };

  const toggleCardExpansion = (interventionId: string) => {
    setExpandedCards(prev => {
      const newSet = new Set(prev);
      if (newSet.has(interventionId)) {
        newSet.delete(interventionId);
      } else {
        newSet.add(interventionId);
      }
      return newSet;
    });
  };

  const openLightbox = (photos: Array<{id: string, storage_path: string, stage: string}>, startIndex: number = 0) => {
    const images = photos.map(p => ({
      src: getCorrectPhotoUrl(p.storage_path)
    }));
    setLightboxImages(images);
    setIsLightboxOpen(true);
  };

  const filtered = interventions.filter((i) => {
    const matchesTechnician = selectedTechnicianId === 'all' || i.technician?.id === selectedTechnicianId;
    const matchesSearch = i.title.toLowerCase().includes(searchTerm.toLowerCase());

    let matchesDate = true;
    if (dateRange.start && dateRange.end) {
      const interventionDate = new Date(i.created_at);
      const startDate = new Date(dateRange.start);
      const endDate = new Date(dateRange.end);
      matchesDate = interventionDate >= startDate && interventionDate <= endDate;
    }

    return matchesTechnician && matchesSearch && matchesDate;
  });

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getPhotoStats = (photos: Array<{stage: string}>) => {
    const beforeCount = photos.filter(p => p.stage === 'before').length;
    const afterCount = photos.filter(p => p.stage === 'after').length;
    return { beforeCount, afterCount, total: photos.length };
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-20 md:pb-0">
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 rounded-xl p-6">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-white">
              Rapports d'interventions
            </h1>
            <p className="text-gray-600 dark:text-gray-400 mt-2">
              Exportez et gérez les rapports détaillés de vos interventions techniques
            </p>
            <div className="flex items-center gap-4 mt-3 text-sm text-gray-500">
              <span className="flex items-center gap-1">
                <Package size={16} />
                {filtered.length} intervention{filtered.length > 1 ? 's' : ''}
              </span>
              <span className="flex items-center gap-1">
                <User size={16} />
                {technicians.length} technicien{technicians.length > 1 ? 's' : ''}
              </span>
            </div>
          </div>
        </div>
      </div>

      <Card className="p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center gap-2">
              <User size={16} />
              Technicien
            </label>
            <select
              value={selectedTechnicianId}
              onChange={(e) => setSelectedTechnicianId(e.target.value)}
              className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
            >
              <option value="all">Tous les techniciens</option>
              {technicians.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.first_name} {t.last_name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center gap-2">
              <Search size={16} />
              Recherche
            </label>
            <div className="relative">
              <input
                type="text"
                placeholder="Rechercher une intervention..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full p-3 pl-10 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              />
              <Search className="absolute left-3 top-3.5 text-gray-400" size={16} />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center gap-2">
              <Calendar size={16} />
              Date début
            </label>
            <input
              type="date"
              value={dateRange.start}
              onChange={(e) => setDateRange(prev => ({ ...prev, start: e.target.value }))}
              className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center gap-2">
              <Calendar size={16} />
              Date fin
            </label>
            <input
              type="date"
              value={dateRange.end}
              onChange={(e) => setDateRange(prev => ({ ...prev, end: e.target.value }))}
              className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
            />
          </div>
        </div>

        {(searchTerm || selectedTechnicianId !== 'all' || dateRange.start || dateRange.end) && (
          <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-700">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSearchTerm('');
                setSelectedTechnicianId('all');
                setDateRange({ start: '', end: '' });
              }}
              className="flex items-center gap-2"
            >
              <Filter size={16} />
              Réinitialiser les filtres
            </Button>
          </div>
        )}
      </Card>

      <div className="space-y-4">
        {filtered.length === 0 ? (
          <div className="text-center py-12">
            <div className="w-16 h-16 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center mx-auto mb-4">
              <Search className="w-8 h-8 text-gray-400" />
            </div>
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
              Aucune intervention trouvée
            </h3>
            <p className="text-gray-500 dark:text-gray-400">
              Essayez de modifier vos critères de recherche ou de supprimer les filtres.
            </p>
          </div>
        ) : (
          filtered.map((intervention) => {
            const isExpanded = expandedCards.has(intervention.id);
            const photoStats = getPhotoStats(intervention.photos);
            const technicianName = intervention.technician
              ? `${intervention.technician.first_name} ${intervention.technician.last_name}`
              : 'Non assigné';

            return (
              <Card key={intervention.id} className="hover:shadow-lg transition-all duration-200">
                <CardHeader className="pb-4">
                  <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <CardTitle className="text-lg font-semibold text-gray-900 dark:text-white">
                          {intervention.title}
                        </CardTitle>
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300">
                          <User size={12} />
                          {technicianName}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-4 text-sm text-gray-500 dark:text-gray-400">
                        <span className="flex items-center gap-1">
                          <Calendar size={14} />
                          {formatDate(intervention.created_at)}
                        </span>
                        <span className="flex items-center gap-1">
                          <Image size={14} />
                          {photoStats.total} photo{photoStats.total > 1 ? 's' : ''}
                          {photoStats.total > 0 && (
                            <span className="text-xs text-gray-400">
                              ({photoStats.beforeCount} avant, {photoStats.afterCount} après)
                            </span>
                          )}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        icon={<FileText size={16} />}
                        onClick={() => handleDownloadReport(intervention, 'pdf')}
                        className="bg-red-50 hover:bg-red-100 text-red-700 border-red-200"
                      >
                        📄 PDF
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        icon={<Download size={16} />}
                        onClick={() => handleDownloadReport(intervention, 'excel')}
                        className="bg-green-50 hover:bg-green-100 text-green-700 border-green-200"
                      >
                        📊 Excel
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        icon={<Download size={16} />}
                        onClick={() => handleDownloadReport(intervention, 'zip')}
                        className="bg-purple-50 hover:bg-purple-100 text-purple-700 border-purple-200"
                      >
                        📦 Dossier Client
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        icon={<Download size={16} />}
                        onClick={() => handleDownloadBonIntervention(intervention)}
                        className="bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-200"
                      >
                        📑 Bon
                      </Button>
                      {(user?.role === 'admin' || user?.role === 'manager') && (
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => handleDelete(intervention.id)}
                          icon={<Trash2 size={16} />}
                        >
                          
                        </Button>
                      )}
                    </div>
                  </div>
                </CardHeader>

                <CardContent>
                  <div className="flex justify-between items-center mb-4">
                    <h4 className="font-medium text-gray-900 dark:text-white"> Photos de l'intervention</h4>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => toggleCardExpansion(intervention.id)}
                      className="flex items-center gap-1 text-blue-600 dark:text-blue-400"
                    >
                      {isExpanded ? (
                        <>
                          <ChevronUp size={16} />
                          Masquer
                        </>
                      ) : (
                        <>
                          <ChevronDown size={16} />
                          Voir les photos
                        </>
                      )}
                    </Button>
                  </div>

                  {isExpanded && (
                    <>
                      {intervention.photos.length ? (
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                          {intervention.photos.map((p, index) => {
                            const imageUrl = getCorrectPhotoUrl(p.storage_path);
                            const stageEmoji = p.stage === 'before' ? '🔴' : p.stage === 'after' ? '🟢' : '🟡';

                            return (
                              <div key={p.id} className="relative group">
                                <img
                                  src={imageUrl}
                                  alt={`Photo ${p.stage === 'before' ? 'avant' : 'après'}`}
                                  className="w-full h-32 object-cover rounded border cursor-pointer hover:opacity-80 transition-opacity"
                                  onClick={() => openLightbox(intervention.photos, index)}
                                />
                                <div className="absolute top-2 left-2 bg-white bg-opacity-90 rounded px-2 py-1 text-xs font-medium">
                                  {stageEmoji}
                                </div>
                                {p.caption && (
                                  <div className="absolute bottom-0 left-0 right-0 bg-black bg-opacity-70 text-white text-xs p-2 rounded-b">
                                    {p.caption}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                          <Image size={48} className="mx-auto mb-2 opacity-50" />
                          <p>Aucune photo disponible</p>
                        </div>
                      )}
                    </>
                  )}
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      <Lightbox
        open={isLightboxOpen}
        close={() => setIsLightboxOpen(false)}
        slides={lightboxImages}
      />
    </div>
  );
};

export default TechnicianReports;
