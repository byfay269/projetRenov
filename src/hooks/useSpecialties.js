// hooks/useSpecialties.js
import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';

// Fallback pour la compatibilité (au cas où la base ne serait pas accessible)
const FALLBACK_SPECIALTIES = {
  'plombier': { name: 'Plombier', color: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900/30 dark:text-cyan-300' },
  'electricien': { name: 'Électricien', color: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300' },
  'chauffagiste': { name: 'Chauffagiste', color: 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300' },
  'menuisier': { name: 'Menuisier', color: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300' },
  'macon': { name: 'Maçon', color: 'bg-stone-100 text-stone-800 dark:bg-stone-900/30 dark:text-stone-300' },
  'peintre': { name: 'Peintre', color: 'bg-rose-100 text-rose-800 dark:bg-rose-900/30 dark:text-rose-300' },
  'carreleur': { name: 'Carreleur', color: 'bg-slate-100 text-slate-800 dark:bg-slate-900/30 dark:text-slate-300' },
  'couvreur': { name: 'Couvreur', color: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300' },
  'serrurier': { name: 'Serrurier', color: 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-300' },
  'vitrier': { name: 'Vitrier', color: 'bg-sky-100 text-sky-800 dark:bg-sky-900/30 dark:text-sky-300' },
  'general': { name: 'Technicien général', color: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-300' }
};

export const useSpecialties = () => {
  const [specialties, setSpecialties] = useState({});
  const [specialtiesList, setSpecialtiesList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchSpecialties();
  }, []);

  const fetchSpecialties = async () => {
    try {
      setLoading(true);
      setError(null);

      const { data, error: fetchError } = await supabase
        .from('specialties')
        .select('key, label, color, description')
        .order('label');

      if (fetchError) throw fetchError;

      if (data && data.length > 0) {
        // Format pour compatibilité avec l'ancien format objet
        const specialtiesObj = {};
        data.forEach(spec => {
          specialtiesObj[spec.key] = {
            name: spec.label,
            color: spec.color
          };
        });

        setSpecialties(specialtiesObj);
        setSpecialtiesList(data);
      } else {
        // Aucune donnée en base, utiliser le fallback
        setSpecialties(FALLBACK_SPECIALTIES);
        setSpecialtiesList(Object.entries(FALLBACK_SPECIALTIES).map(([key, value]) => ({
          key,
          label: value.name,
          color: value.color
        })));
      }
    } catch (err) {
      console.error('Error fetching specialties:', err);
      setError(err.message);
      
      // En cas d'erreur, utiliser le fallback
      setSpecialties(FALLBACK_SPECIALTIES);
      setSpecialtiesList(Object.entries(FALLBACK_SPECIALTIES).map(([key, value]) => ({
        key,
        label: value.name,
        color: value.color
      })));
    } finally {
      setLoading(false);
    }
  };

  // Fonction utilitaire pour obtenir une spécialité par clé
  const getSpecialty = (key) => {
    return specialties[key] || { name: 'Spécialité inconnue', color: 'bg-gray-100 text-gray-800' };
  };

  // Fonction utilitaire pour obtenir le format simple (pour Profile.tsx)
  const getSpecialtiesSimple = () => {
    const simple = {};
    Object.entries(specialties).forEach(([key, value]) => {
      simple[key] = value.name;
    });
    return simple;
  };

  return {
    specialties,           // Format: { plombier: { name: 'Plombier', color: '...' } }
    specialtiesList,       // Format: [{ key: 'plombier', label: 'Plombier', color: '...' }]
    specialtiesSimple: getSpecialtiesSimple(), // Format: { plombier: 'Plombier' }
    loading,
    error,
    getSpecialty,
    refetch: fetchSpecialties
  };
};