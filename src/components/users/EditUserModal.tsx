import React, { useState } from 'react';
import { supabase } from '../../lib/supabase';
import { UserRole } from '../../types';
import { Card, CardHeader, CardTitle, CardContent } from '../ui/Card';
import Button from '../ui/Button';
import Avatar from '../ui/Avatar';


interface EditUserModalProps {
  user: {
    id: string;
    first_name: string;
    last_name: string;
    email: string;
    phone?: string;
    address?: string;
    role: UserRole;
  };
  onClose: () => void;
  onUpdated: () => void;
}

const EditUserModal: React.FC<EditUserModalProps> = ({ user, onClose, onUpdated }) => {
  const [formData, setFormData] = useState({
    first_name: user.first_name,
    last_name: user.last_name,
    email: user.email,
    phone: user.phone || '',
    address: user.address || '',
    role: user.role,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    const { error } = await supabase.from('profiles').update(formData).eq('id', user.id);

    if (error) {
      setError("Une erreur est survenue lors de la mise à jour.");
      console.error(error);
    } else {
      onUpdated();
      onClose();
    }
    setLoading(false);
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-lg">
        <CardHeader className="flex justify-between items-center">
          <CardTitle>Modifier l'utilisateur</CardTitle>
          <Button variant="outline" size="sm" onClick={onClose}>✕</Button>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && <div className="text-red-500 text-sm">{error}</div>}

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm">Prénom *</label>
                <input name="first_name" value={formData.first_name} onChange={handleChange} required className="w-full p-2 border rounded-md dark:bg-gray-800" />
              </div>
              <div>
                <label className="block text-sm">Nom *</label>
                <input name="last_name" value={formData.last_name} onChange={handleChange} required className="w-full p-2 border rounded-md dark:bg-gray-800" />
              </div>
            </div>

            <div>
              <label className="block text-sm">Email *</label>
              <input name="email" type="email" value={formData.email} onChange={handleChange} required className="w-full p-2 border rounded-md dark:bg-gray-800" />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm">Téléphone</label>
                <input name="phone" value={formData.phone} onChange={handleChange} className="w-full p-2 border rounded-md dark:bg-gray-800" />
              </div>
              <div>
                <label className="block text-sm">Adresse</label>
                <input name="address" value={formData.address} onChange={handleChange} className="w-full p-2 border rounded-md dark:bg-gray-800" />
              </div>
            </div>

            <div>
              <label className="block text-sm">Rôle *</label>
              <select name="role" value={formData.role} onChange={handleChange} required className="w-full p-2 border rounded-md dark:bg-gray-800">
                <option value="technician">Technicien</option>
                <option value="manager">Gestionnaire</option>
                <option value="admin">Administrateur</option>
              </select>
            </div>

            <div className="flex justify-end">
              <Button type="submit" variant="primary" isLoading={loading}>
                Enregistrer
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
};

export default EditUserModal;
