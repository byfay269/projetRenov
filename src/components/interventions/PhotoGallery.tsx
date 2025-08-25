// ✅ Nouveau composant PhotoGallery.tsx (avec zoom, navigation, par étape)
import { PhotoProvider, PhotoView } from 'react-photo-view';
import 'react-photo-view/dist/react-photo-view.css';

interface PhotoGalleryProps {
  documents: { stage: string; storage_path: string; filename: string }[];
  filterStage?: string;
}

export default function PhotoGallery({ documents, filterStage }: PhotoGalleryProps) {
  const filtered = filterStage ? documents.filter(doc => doc.stage === filterStage) : documents;

  return (
    <PhotoProvider>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        {filtered.map((doc, index) => (
          <PhotoView key={index} src={`https://YOUR_SUPABASE_URL/storage/v1/object/public/intervention-assets/${doc.storage_path}`}>
            <img
              src={`https://YOUR_SUPABASE_URL/storage/v1/object/public/intervention-assets/${doc.storage_path}`}
              alt={doc.filename}
              className="w-full h-32 object-cover rounded cursor-zoom-in"
            />
          </PhotoView>
        ))}
      </div>
    </PhotoProvider>
  );
}