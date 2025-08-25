import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { UserRole } from '../types';
import { supabase } from '../lib/supabase';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import { Users, FileImage, Wrench, MessageSquare, CalendarDays, Filter } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import frLocale from '@fullcalendar/core/locales/fr';
import { Dialog } from '../components/Dialog';
import Button from '../components/ui/Button';

// ✅ Import du logo avec chemin relatif correct
import logo from '../components/img/fibme.svg';

const StatCard = ({ icon, title, value, color, link }) => (
  <Link to={link} className="block">
    <Card className="hover:shadow-md transition-shadow duration-200 border-l-4 border-l-blue-500">
      <CardContent className="p-6">
        <div className="flex items-start">
          <div className={`p-3 rounded-full ${color} mr-4`}>{icon}</div>
          <div>
            <p className="text-sm font-medium text-gray-500 dark:text-gray-400">{title}</p>
            <h3 className="text-2xl font-bold mt-1">{value}</h3>
          </div>
        </div>
      </CardContent>
    </Card>
  </Link>
);

const Dashboard = () => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [techniciansCount, setTechniciansCount] = useState(0);
  const [documentsCount, setDocumentsCount] = useState(0);
  const [interventionsCount, setInterventionsCount] = useState(0);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [events, setEvents] = useState([]);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedDate, setSelectedDate] = useState('');
  const [interventionName, setInterventionName] = useState('');
  const [description, setDescription] = useState('');
  const [clientName, setClientName] = useState('');
  const [location, setLocation] = useState('');
  const [technicians, setTechnicians] = useState([]);
  const [selectedTechnician, setSelectedTechnician] = useState('');
  const [status, setStatus] = useState('DIAG');
  const [technicianFilter, setTechnicianFilter] = useState('all');
  const [startTime, setStartTime] = useState('');
  const [highlightedEventId, setHighlightedEventId] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (user) {
      setIsLoading(true);
      Promise.all([
        fetchDashboardStats(),
        fetchInterventions(),
        fetchTechnicians()
      ]).finally(() => {
        setIsLoading(false);
      });

      const channel = supabase
        .channel('realtime-interventions')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'interventions' }, (payload) => {
          fetchInterventions();
          if (payload.eventType === 'INSERT') {
            setHighlightedEventId(payload.new.id);
            setTimeout(() => setHighlightedEventId(null), 3000);
          }
        })
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    }
  }, [user, technicianFilter]);

  const fetchDashboardStats = async () => {
    const [{ count: techCount }, { count: docCount }, { count: intervCount }] = await Promise.all([
      supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('role', 'technician'),
      supabase.from('documents').select('*', { count: 'exact', head: true }),
      supabase.from('interventions').select('*', { count: 'exact', head: true })
    ]);

    setTechniciansCount(techCount || 0);
    setDocumentsCount(docCount || 0);
    setInterventionsCount(intervCount || 0);

    const { data: messages } = await supabase.from('messages').select('*').eq('recipient_id', user.id).eq('read', false);
    setUnreadMessages(messages?.length || 0);
  };

  const fetchTechnicians = async () => {
    const { data } = await supabase.from('profiles').select('id, first_name, last_name').eq('role', 'technician');
    setTechnicians(data || []);
  };

  const fetchInterventions = async () => {
    let query = supabase.from('interventions').select('*');

    if (user.role === UserRole.TECHNICIAN) {
      query = query.eq('technician_id', user.id);
    } else if (technicianFilter !== 'all') {
      query = query.eq('technician_id', technicianFilter);
    }

    const { data, error } = await query;

    if (!error && data) {
      const mapped = data.map((intervention) => {
        const title = intervention.title || 'Sans titre';
        const start = intervention.started_at || intervention.created_at || null;
        const colorMap = {
          'Clos': '#16a34a',
          'sans suite': '#9ca3af',
          'DIAG': '#f59e0b',
          'Stand BY': '#0ea5e9',
          'Clos/Refus': '#dc2626'
        };

        return {
          id: intervention.id,
          title,
          start,
          backgroundColor: highlightedEventId === intervention.id
            ? '#facc15'
            : (colorMap[intervention.status] || '#d1d5db'),
          borderColor: highlightedEventId === intervention.id
            ? '#eab308'
            : (colorMap[intervention.status] ? colorMap[intervention.status].replace('#', '#') : '#c0c4c9'),
          textColor: '#ffffff',
          extendedProps: intervention
        };
      });
      setEvents(mapped);
    }
  };

  const handleEventClick = (info) => setSelectedEvent(info.event.extendedProps);

  const handleDateClick = (info) => {
    if (user.role !== UserRole.ADMIN && user.role !== UserRole.MANAGER) return;
    setSelectedDate(info.dateStr);
    setShowCreateModal(true);
  };

  const handleEventDrop = async (info) => {
    const interventionId = info.event.id;
    const newDate = info.event.start;

    if (!interventionId || !newDate) return;

    try {
      const { error } = await supabase
        .from('interventions')
        .update({ started_at: newDate.toISOString() })
        .eq('id', interventionId);

      if (error) {
        console.error("❌ Erreur lors du déplacement :", error);
        info.revert();
      } else {
        fetchInterventions();
      }
    } catch (err) {
      console.error("❌ Erreur :", err);
      info.revert();
    }
  };

  const createIntervention = async () => {
    if (!interventionName || !startTime || !description || !clientName || !location) {
      console.warn("Champs obligatoires manquants.");
      return;
    }

    let startedAt: string;
    try {
      const date = new Date(`${selectedDate}T${startTime}`);
      startedAt = date.toISOString();
    } catch (error) {
      console.error("❌ Erreur de date :", error);
      return;
    }

    const { error } = await supabase.from('interventions').insert({
      title: interventionName,
      description,
      client_name: clientName,
      client_phone: '',
      location,
      technician_id: selectedTechnician || null,
      started_at: startedAt,
      status: null
    });

    if (error) {
      console.error("❌ Erreur lors de la création :", error.message);
    } else {
      setShowCreateModal(false);
      setInterventionName('');
      setDescription('');
      setClientName('');
      setLocation('');
      setSelectedTechnician('');
      setStartTime('');
      fetchInterventions();
    }
  };

  const updateSelectedIntervention = async () => {
    if (!selectedEvent) return;

    const { error } = await supabase
      .from('interventions')
      .update({
        technician_id: selectedTechnician || null,
        status
      })
      .eq('id', selectedEvent.id);

    if (!error) {
      setSelectedEvent(null);
      fetchInterventions();
    } else {
      console.error("Erreur mise à jour :", error);
    }
  };

  const deleteIntervention = async (id: string) => {
    if (!confirm("Êtes-vous sûr de vouloir supprimer cette intervention ?")) return;

    const { error } = await supabase.from('interventions').delete().eq('id', id);
    if (error) {
      console.error("❌ Erreur lors de la suppression :", error.message);
    } else {
      setSelectedEvent(null);
      fetchInterventions();
    }
  };

  const formatTechnicianName = (tech) => {
    return tech.first_name + (tech.last_name ? ' ' + tech.last_name : '');
  };

  return (
    <div className="space-y-6">
      {/* Logo et Titre */}
      <div className="mb-8 text-center">
        <img 
          src={logo}  
          alt="Fibme Manager Logo" 
          className="h-16 mx-auto block mb-2" 
        />
      </div>

      {/* Statistiques */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {(user.role === UserRole.MANAGER || user.role === UserRole.ADMIN) && (
          <StatCard 
            icon={<Users className="h-6 w-6 text-blue-700" />} 
            title="Techniciens" 
            value={isLoading ? "..." : techniciansCount} 
            color="bg-blue-100" 
            link="/technicians" 
          />
        )}
        <StatCard 
          icon={<FileImage className="h-6 w-6 text-amber-700" />} 
          title="Documents" 
          value={isLoading ? "..." : documentsCount} 
          color="bg-amber-100" 
          link="/documents" 
        />
        <StatCard 
          icon={<Wrench className="h-6 w-6 text-green-700" />} 
          title="Interventions" 
          value={isLoading ? "..." : interventionsCount} 
          color="bg-green-100" 
          link="/interventions" 
        />
        <StatCard 
          icon={<MessageSquare className="h-6 w-6 text-purple-700" />} 
          title="Messages non lus" 
          value={isLoading ? "..." : unreadMessages} 
          color="bg-purple-100" 
          link="/messages" 
        />
      </div>

      {/* Filtre par technicien */}
      {(user.role === UserRole.ADMIN || user.role === UserRole.MANAGER) && (
        <Card className="bg-white dark:bg-gray-800 shadow mb-6">
          <CardContent className="p-4 flex items-center">
            <Filter size={18} className="mr-2 text-gray-500" />
            <select 
              onChange={(e) => setTechnicianFilter(e.target.value)} 
              className="flex-grow p-2 border rounded-md bg-white dark:bg-gray-700 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all duration-200"
            >
              <option value="all">Tous les techniciens</option>
              {technicians.map((tech) => (
                <option key={tech.id} value={tech.id}>{formatTechnicianName(tech)}</option>
              ))}
            </select>
          </CardContent>
        </Card>
      )}

      {/* Calendrier */}
      <Card className="shadow-lg border-t-4 border-t-blue-500">
        <CardHeader className="bg-gradient-to-r from-blue-50 to-white dark:from-gray-800 dark:to-gray-700 border-b">
          <CardTitle className="flex items-center gap-2 text-blue-700 dark:text-blue-400">
            <CalendarDays size={22} />
            <span className="font-bold">Calendrier des interventions</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-4">
          <div className="bg-white dark:bg-gray-800 rounded shadow-inner">
            {/* Vérifie si l'utilisateur est admin ou manager, les techniciens ne verront pas ce calendrier */}
            {user.role === UserRole.ADMIN || user.role === UserRole.MANAGER ? (
              <FullCalendar
                plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
                initialView="timeGridWeek"
                locale={frLocale}
                headerToolbar={{ 
                  left: 'prev,next today', 
                  center: 'title', 
                  right: 'dayGridMonth,timeGridWeek,timeGridDay' 
                }}
                events={events}
                eventClick={handleEventClick}
                dateClick={handleDateClick}
                eventDrop={handleEventDrop}
                editable={user.role === UserRole.ADMIN || user.role === UserRole.MANAGER}
                slotMinTime="06:00:00"
                slotMaxTime="20:00:00"
                slotDuration="00:15:00"
                nowIndicator
                height="auto"
                eventTimeFormat={{
                  hour: '2-digit',
                  minute: '2-digit',
                  hour12: false
                }}
              />
            ) : (
              <p className="text-center text-gray-500 dark:text-gray-400">Vous n'êtes pas autorisé à accéder au calendrier.</p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Modal de détail d'intervention */}
      {selectedEvent && (
        <Dialog open={true} onOpenChange={() => setSelectedEvent(null)}>
          <div className="p-6 space-y-4 max-w-md mx-auto">
            <div className="border-b pb-4">
              <h2 className="text-xl font-bold text-blue-700 dark:text-blue-400">{selectedEvent.title}</h2>
              <p className="text-sm text-gray-500 mt-1">
                <strong>Date:</strong> {new Date(selectedEvent.started_at).toLocaleString('fr-FR', {
                  dateStyle: 'full',
                  timeStyle: 'short'
                })}
              </p>
            </div>
            
            <div className="space-y-4 pt-2">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Statut</label>
                <select 
                  value={status} 
                  onChange={(e) => setStatus(e.target.value)} 
                  className="w-full p-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white dark:bg-gray-700"
                >
                  <option value="sans statut">🕓 Sans statut</option> 
                  <option value="Clos">Clos</option>
                  <option value="sans suite">Sans suite</option>
                  <option value="DIAG">DIAG</option>
                  <option value="Stand BY">Stand BY</option>
                  <option value="Clos/Refus">Clos/Refus</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Technicien assigné</label>
                <select 
                  value={selectedTechnician} 
                  onChange={(e) => setSelectedTechnician(e.target.value)} 
                  className="w-full p-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white dark:bg-gray-700"
                >
                  <option value="">Aucun technicien</option>
                  {technicians.map((tech) => (
                    <option key={tech.id} value={tech.id}>{formatTechnicianName(tech)}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex justify-between gap-2 pt-4 border-t mt-4">
              <Button onClick={() => setSelectedEvent(null)} variant="secondary" className="flex-1">Annuler</Button>
              <Button onClick={() => deleteIntervention(selectedEvent.id)} variant="destructive" className="flex-1">Supprimer</Button>
              <Button onClick={updateSelectedIntervention} variant="primary" className="flex-1">Enregistrer</Button>
            </div>
          </div>
        </Dialog>
      )}

      {/* Modal de création d'intervention */}
      {showCreateModal && (
        <Dialog open={true} onOpenChange={() => setShowCreateModal(false)}>
          <div className="p-6 space-y-4 max-w-md mx-auto">
            <div className="border-b pb-4 mb-2">
              <h2 className="text-xl font-bold text-blue-700 dark:text-blue-400">Créer une intervention</h2>
              <p className="text-sm text-gray-500">Date sélectionnée: {new Date(selectedDate).toLocaleDateString('fr-FR', {dateStyle: 'full'})}</p>
            </div>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Nom de l'intervention</label>
                <input 
                  type="text" 
                  placeholder="Nom de l'intervention" 
                  value={interventionName} 
                  onChange={(e) => setInterventionName(e.target.value)} 
                  className="w-full p-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Description</label>
                <textarea
                  placeholder="Description" 
                  value={description} 
                  onChange={(e) => setDescription(e.target.value)} 
                  className="w-full p-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 min-h-20"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Client</label>
                <input 
                  type="text" 
                  placeholder="Client" 
                  value={clientName} 
                  onChange={(e) => setClientName(e.target.value)} 
                  className="w-full p-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Adresse</label>
                <input 
                  type="text" 
                  placeholder="Adresse" 
                  value={location} 
                  onChange={(e) => setLocation(e.target.value)} 
                  className="w-full p-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Heure</label>
                <input 
                  type="time" 
                  value={startTime} 
                  onChange={(e) => setStartTime(e.target.value)} 
                  className="w-full p-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Technicien</label>
                <select 
                  value={selectedTechnician} 
                  onChange={(e) => setSelectedTechnician(e.target.value)} 
                  className="w-full p-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="">Aucun technicien</option>
                  {technicians.map((tech) => (
                    <option key={tech.id} value={tech.id}>{formatTechnicianName(tech)}</option>
                  ))}
                </select>
              </div>
            </div>
            
            <div className="flex justify-end gap-2 pt-4 border-t mt-4">
              <Button onClick={() => setShowCreateModal(false)} variant="secondary">Annuler</Button>
              <Button onClick={createIntervention} variant="primary">Créer</Button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
};

export default Dashboard;