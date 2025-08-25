import React, { useEffect, useState } from 'react';

interface ViewerProps {
  document: {
    name: string;
    url: string;
  };
}

const Viewer: React.FC<ViewerProps> = ({ document }) => {
  const [mimeType, setMimeType] = useState<string | null>(null);

  useEffect(() => {
    const fetchMimeType = async () => {
      try {
        const response = await fetch(document.url, { method: 'HEAD' });
        const contentType = response.headers.get('Content-Type');
        setMimeType(contentType);
      } catch (error) {
        console.error('Erreur lors de la détection du type MIME:', error);
        setMimeType(null);
      }
    };

    fetchMimeType();
  }, [document.url]);

  if (!mimeType) {
    return <p>Chargement du document...</p>;
  }

  if (mimeType.startsWith('image/')) {
    return <img src={document.url} alt={document.name} className="w-full h-auto rounded-md" />;
  }

  if (mimeType === 'application/pdf') {
    return (
      <object
        data={document.url}
        type="application/pdf"
        width="100%"
        height="500px"
        className="rounded-md"
      >
        <p>Votre navigateur ne peut pas afficher ce PDF. <a href={document.url}>Télécharger</a>.</p>
      </object>
    );
  }

  if (mimeType.startsWith('video/')) {
    return (
      <video controls className="w-full rounded-md">
        <source src={document.url} type={mimeType} />
        Votre navigateur ne prend pas en charge la lecture vidéo.
      </video>
    );
  }

  if (
    mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    mimeType === 'application/msword'
  ) {
    return (
      <iframe
        src={`https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(document.url)}`}
        width="100%"
        height="500"
        frameBorder="0"
        title="Document Word"
      />
    );
  }

  if (
    mimeType === 'application/vnd.ms-excel' ||
    mimeType === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ) {
    return (
      <iframe
        src={`https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(document.url)}`}
        width="100%"
        height="500"
        frameBorder="0"
        title="Document Excel"
      />
    );
  }

  return (
    <div className="text-center text-sm text-gray-500">
      <p>Type de fichier non pris en charge pour l’affichage direct.</p>
      <a
        href={document.url}
        target="_blank"
        rel="noopener noreferrer"
        className="text-blue-600 underline"
      >
        Télécharger le document
      </a>
    </div>
  );
};

export default Viewer;
