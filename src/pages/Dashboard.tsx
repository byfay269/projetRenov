import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { UserRole } from '../types';
import { supabase } from '../lib/supabase';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import { Users, FileImage, Wrench, MessageSquare, CalendarDays, Filter, Plus, Clock, MapPin, User, Phone } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import frLocale from '@fullcalendar/core/locales/fr';
import { Dialog } from '../components/Dialog';
import Button from '../components/ui/Button';
import { EventInput, EventDropArg } from '@fullcalendar/core';
import logo from '../components/img/fibme.svg';
import { EventClickArg } from '@fullcalendar/core';
import { useSpecialties } from '../hooks/useSpecialties'; // Import du hook

const isClosedStatus = (status) => {
  return ['Clos', 'Clôturé par technicien', 'Clos/Refus'].includes(status);
};

const StatCard = ({ icon, title, value, color, link }) => (
  <Link to={link} className="block group">
    <Card className="hover:shadow-xl transition-all duration-300 border-0 bg-gradient-to-br from-white to-gray-50 dark:from-gray-800 dark:to-gray-900 group-hover:scale-105 transform">
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <div className={`p-4 rounded-xl ${color} shadow-lg group-hover:shadow-xl transition-shadow duration-300`}>
              {icon}
            </div>
            <div>
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400 uppercase tracking-wide">{title}</p>
              <h3 className="text-2xl font-bold mt-1 text-gray-800 dark:text-white">{value}</h3>
            </div>
          </div>
          <div className="w-1 h-12 bg-blue-500 rounded-full opacity-60 group-hover:opacity-100 transition-opacity duration-300"></div>
        </div>
      </CardContent>
    </Card>
  </Link>
);

const Dashboard = () => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { specialties, loading: specialtiesLoading } = useSpecialties(); // Utilisation du hook

  const [techniciansCount, setTechniciansCount] = useState(0);
  const [documentsCount, setDocumentsCount] = useState(0);
  const [interventionsCount, setInterventionsCount] = useState(0);
  const [unreadMessages, setUnreadMessages] = useState(0);

  const [events, setEvents] = useState<EventInput[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<{ id: string; [key: string]: any } | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedDate, setSelectedDate] = useState('');
  const [interventionName, setInterventionName] = useState('');
  const [description, setDescription] = useState('');
  const [clientName, setClientName] = useState('');
  const [location, setLocation] = useState('');
  const [technicians, setTechnicians] = useState<{ id: string; first_name: string; last_name: string; specialty?: string }[]>([]);
  const [selectedTechnician, setSelectedTechnician] = useState('');
  const [status, setStatus] = useState('DIAG');
  const [technicianFilter, setTechnicianFilter] = useState('all');
  const [startTime, setStartTime] = useState('');
  const [highlightedEventId, setHighlightedEventId] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [photos, setPhotos] = useState<File[]>([]);
  const [clientPhone, setClientPhone] = useState('');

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

      const interval = setInterval(() => {
        fetchInterventions();
      }, 5000);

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
        clearInterval(interval);
      };
    }
  }, [user, technicianFilter]);

  useEffect(() => {
    const fetchFreshIntervention = async () => {
      if (!selectedEvent?.id) return;
      const { data, error } = await supabase
        .from('interventions')
        .select('*, technician:profiles!interventions_technician_id_fkey(first_name, last_name, specialty)')
        .eq('id', selectedEvent.id)
        .single();

      if (!error && data) {
        setSelectedEvent({ ...selectedEvent, ...data });
        setSelectedTechnician(data.technician_id || '');
        setStatus(data.status || '');
      }
    };
    fetchFreshIntervention();
  }, [selectedEvent?.id]);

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
    const { data } = await supabase.from('profiles').select('id, first_name, last_name, specialty').eq('role', 'technician');
    setTechnicians(data || []);
  };

  const fetchInterventions = async () => {
    let query = supabase.from('interventions').select('*');

    if (user?.role === UserRole.TECHNICIAN) {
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
          'sans suite': '#6b7280',
          'DIAG': '#eab308',
          'Stand BY': '#3b82f6',
          'Clos/Refus': '#dc2626',
          'en cours': '#f59e0b',
          'Clôturé par technicien': '#16a34a'
        };

        return {
          id: intervention.id,
          title,
          start,
          backgroundColor: highlightedEventId === intervention.id
            ? '#fbbf24'
            : (colorMap[intervention.status as keyof typeof colorMap] || '#e5e7eb'),
          borderColor: highlightedEventId === intervention.id
            ? '#f59e0b'
            : (colorMap[intervention.status as keyof typeof colorMap] || '#d1d5db'),
          textColor: '#ffffff',
          extendedProps: intervention
        };
      });
      setEvents(mapped);
    }
  };

  const handleEventClick = (info) => {
    const extendedProps = info.event.extendedProps;
    if (extendedProps.id) {
      setSelectedEvent(extendedProps);
    } else {
      console.warn("Event extendedProps does not contain an 'id' field.");
    }
  };

  const handleDateClick = (info) => {
    if (!user || (user.role !== UserRole.ADMIN && user.role !== UserRole.MANAGER)) return;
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
        console.error("Erreur lors du déplacement :", error);
        info.revert();
      } else {
        fetchInterventions();
      }
    } catch (err) {
      console.error("Erreur :", err);
      info.revert();
    }
  };

  const createIntervention = async () => {
    if (!interventionName || !startTime || !description || !clientName || !location) {
      console.warn("Champs obligatoires manquants.");
      return;
    }

    let startedAt;
    try {
      if (!selectedDate || !startTime) {
        throw new Error("La date ou l'heure est manquante.");
      }

      const dateWithoutTimeZone = selectedDate.split('T')[0];
      const dateString = `${dateWithoutTimeZone}T${startTime}:00`;
      const date = new Date(dateString);

      if (isNaN(date.getTime())) {
        throw new Error("Date invalide.");
      }

      startedAt = date.toISOString();
    } catch (error) {
      if (error instanceof Error) {
        console.error("Erreur de date :", error.message);
      } else {
        console.error("Erreur de date :", error);
      }
      return;
    }

    const { data: newIntervention, error } = await supabase.from('interventions').insert({
      title: interventionName,
      description,
      client_name: clientName,
      client_phone: clientPhone,
      location,
      technician_id: selectedTechnician || null,
      started_at: startedAt,
      status: null,
    }).select();

    if (error) {
      console.error("Erreur lors de la création :", error.message);
      return;
    }

    const newInterventionId = newIntervention[0]?.id;

    const validateFiles = (files) => {
      const maxFileSize = 5 * 1024 * 1024;
      const allowedTypes = ['image/jpeg', 'image/png'];

      return files.every(file => file.size <= maxFileSize && allowedTypes.includes(file.type));
    };

    if (!validateFiles(photos)) {
      console.error("Validation des fichiers échouée.");
      return;
    }

    for (const file of photos) {
      const fileName = `${newInterventionId}/${Date.now()}-${file.name}`;
      const { error: uploadError } = await supabase.storage
        .from('intervention-assets')
        .upload(fileName, file);

      if (uploadError) {
        console.error(`Erreur lors de l'upload du fichier ${file.name} :`, uploadError.message);
        continue;
      }

      const { error: insertError } = await supabase.from('documents').insert({
        intervention_id: newInterventionId,
        name: file.name,
        storage_path: fileName,
        uploaded_by: user?.id,
        type: 'photo',
        uploaded_at: new Date().toISOString(),
      });

      if (insertError) {
        console.error(`Erreur lors de l'enregistrement des métadonnées pour ${file.name} :`, insertError.message);
      }
    }

    setShowCreateModal(false);
    setInterventionName('');
    setDescription('');
    setClientName('');
    setLocation('');
    setSelectedTechnician('');
    setStartTime('');
    setPhotos([]);
    fetchInterventions();
  };

  const updateSelectedIntervention = async () => {
    if (!selectedEvent) return;

    const newStatus = status && status.trim() !== '' ? status : null;

    const isNewStatusClosed = isClosedStatus(newStatus);
    const wasAlreadyClosed = isClosedStatus(selectedEvent.status);

    const updatePayload = {
      technician_id: selectedTechnician || null,
      status: newStatus
    };

    if (isNewStatusClosed && !wasAlreadyClosed) {
      updatePayload.closed_at = new Date().toISOString();
    }

    const { error } = await supabase
      .from('interventions')
      .update(updatePayload)
      .eq('id', selectedEvent.id);

    if (!error) {
      setSelectedEvent(null);
      fetchInterventions();
    } else {
      console.error("ERREUR lors de la mise à jour :", error);
    }
  };

  const deleteIntervention = async (id) => {
    if (!confirm("Êtes-vous sûr de vouloir supprimer cette intervention ?")) return;

    const { error } = await supabase.from('interventions').delete().eq('id', id);
    if (error) {
      console.error("Erreur lors de la suppression :", error.message);
    } else {
      setSelectedEvent(null);
      fetchInterventions();
    }
  };

  const formatTechnicianName = (tech) => {
    return tech.first_name + (tech.last_name ? ' ' + tech.last_name : '');
  };

  // Fonction pour afficher la spécialité avec fallback
  const getSpecialtyDisplay = (specialtyKey) => {
    if (!specialtyKey || specialtiesLoading) return '';
    const specialty = specialties[specialtyKey];
    return specialty ? ` • ${specialty.name}` : ' • Spécialité inconnue';
  };

  const isManagerOrAdmin = user && (user.role === UserRole.MANAGER || user.role === UserRole.ADMIN);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="container mx-auto px-4 py-8 space-y-8">
        <div className="text-center mb-12">
          <div className="relative inline-block">
            <img
              src={logo}
              alt="Fibme Manager Logo"
              className="h-20 mx-auto block mb-4 drop-shadow-lg"
            />
            <div className="absolute -bottom-2 left-1/2 transform -translate-x-1/2 w-16 h-1 bg-blue-500 rounded-full"></div>
          </div>
          <h1 className="text-2xl font-bold text-gray-800 dark:text-white mt-4">
            Tableau de bord
          </h1>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {isManagerOrAdmin && (
            <StatCard
              icon={<Users className="h-7 w-7 text-white" />}
              title="Techniciens"
              value={isLoading ? "..." : techniciansCount}
              color="bg-blue-500"
              link="/technicians"
            />
          )}
          <StatCard
            icon={<FileImage className="h-7 w-7 text-white" />}
            title="Documents"
            value={isLoading ? "..." : documentsCount}
            color="bg-orange-500"
            link="/documents"
          />
          <StatCard
            icon={<Wrench className="h-7 w-7 text-white" />}
            title="Interventions"
            value={isLoading ? "..." : interventionsCount}
            color="bg-green-500"
            link="/interventions"
          />
          <StatCard
            icon={<MessageSquare className="h-7 w-7 text-white" />}
            title="Messages non lus"
            value={isLoading ? "..." : unreadMessages}
            color="bg-purple-500"
            link="/messages"
          />
        </div>

        {isManagerOrAdmin && (
          <Card className="bg-white dark:bg-gray-800 shadow-lg border-0">
            <CardContent className="p-6">
              <div className="flex items-center space-x-4">
                <div className="p-3 bg-gray-100 dark:bg-gray-700 rounded-xl">
                  <Filter size={20} className="text-gray-600 dark:text-gray-300" />
                </div>
                <div className="flex-1">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Filtrer par technicien
                  </label>
                  <select
                    onChange={(e) => setTechnicianFilter(e.target.value)}
                    className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none transition-all duration-200"
                  >
                    <option value="all">Tous les techniciens</option>
                    {technicians.map((tech) => (
                      <option key={tech.id} value={tech.id}>{formatTechnicianName(tech)}</option>
                    ))}
                  </select>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Calendrier - reste identique sauf pour l'affichage des spécialisations */}
        {isManagerOrAdmin && (
          <Card className="bg-white dark:bg-gray-800 shadow-lg border-0 overflow-hidden">
            <CardHeader className="bg-blue-600 text-white p-6">
              <CardTitle className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-white/20 rounded-lg">
                    <CalendarDays size={24} />
                  </div>
                  <span className="font-bold text-xl">Calendrier des interventions</span>
                </div>
                <Button
                  onClick={() => setShowCreateModal(true)}
                  variant="secondary"
                  className="bg-white/20 hover:bg-white/30 text-white border-white/30 hidden sm:flex"
                >
                  <Plus size={16} className="mr-2" />
                  Nouvelle intervention
                </Button>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="bg-white dark:bg-gray-800">
                {/* Styles CSS identiques */}
                <style>{`
                  .fc {
                    font-family: inherit;
                  }
                  .fc-header-toolbar {
                    padding: 1rem;
                    background: #f8fafc;
                    border-bottom: 1px solid #e2e8f0;
                  }
                  .fc-button {
                    background: #4b5563 !important;
                    border: 1px solid #374151 !important;
                    border-radius: 0.5rem !important;
                    padding: 0.5rem 1rem !important;
                    font-weight: 500 !important;
                    transition: all 0.2s ease !important;
                  }
                  .fc-button:hover {
                    background: #374151 !important;
                    transform: translateY(-1px) !important;
                  }
                  .fc-button:focus {
                    box-shadow: 0 0 0 3px rgba(75, 85, 99, 0.3) !important;
                  }
                  .fc-button-active {
                    background: #1f2937 !important;
                    border-color: #111827 !important;
                  }
                  .fc-event {
                    border-radius: 0.375rem !important;
                    border: none !important;
                    padding: 0.25rem 0.5rem !important;
                    margin: 0.125rem 0 !important;
                    font-weight: 500 !important;
                    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1) !important;
                    transition: all 0.2s ease !important;
                  }
                  .fc-event:hover {
                    transform: translateY(-1px) !important;
                    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15) !important;
                  }
                  .fc-daygrid-event {
                    white-space: nowrap !important;
                    overflow: hidden !important;
                    text-overflow: ellipsis !important;
                  }
                  .fc-timegrid-slot {
                    height: 2.5rem !important;
                  }
                  .fc-col-header-cell {
                    background: #f1f5f9 !important;
                    font-weight: 600 !important;
                    color: #475569 !important;
                    border: none !important;
                    padding: 0.75rem 0.5rem !important;
                  }
                  .fc-daygrid-day, .fc-timegrid-col {
                    transition: background-color 0.2s ease !important;
                  }
                  .fc-daygrid-day:hover {
                    background-color: #f8fafc !important;
                  }
                  .fc-today {
                    background: #dbeafe !important;
                  }
                  .fc-now-indicator {
                    border-color: #ef4444 !important;
                  }
                  .fc-timegrid-now-indicator-line {
                    border-color: #ef4444 !important;
                  }
                  @media (max-width: 768px) {
                    .fc-header-toolbar {
                      flex-direction: column !important;
                      gap: 0.5rem !important;
                    }
                    .fc-toolbar-chunk {
                      display: flex !important;
                      justify-content: center !important;
                    }
                    .fc-button {
                      padding: 0.375rem 0.75rem !important;
                      font-size: 0.875rem !important;
                    }
                    .fc-event {
                      font-size: 0.75rem !important;
                    }
                  }
                `}</style>

                <FullCalendar
                  plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
                  initialView={window.innerWidth < 768 ? 'dayGridMonth' : 'timeGridWeek'}
                  locale={frLocale}
                  headerToolbar={{
                    left: 'prev,next today',
                    center: 'title',
                    right: window.innerWidth < 768 ? 'dayGridMonth,timeGridWeek' : 'dayGridMonth,timeGridWeek,timeGridDay'
                  }}
                  events={events}
                  eventClick={handleEventClick}
                  dateClick={handleDateClick}
                  eventDrop={handleEventDrop}
                  editable={true}
                  selectable={true}
                  selectMirror={true}
                  dayMaxEvents={true}
                  weekends={true}
                  slotMinTime="06:00:00"
                  slotMaxTime="20:00:00"
                  slotDuration="00:15:00"
                  nowIndicator={true}
                  height="auto"
                  contentHeight="600"
                  aspectRatio={window.innerWidth < 768 ? 1.2 : 1.8}
                  eventTimeFormat={{
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: false
                  }}
                  eventDisplay="block"
                  dayHeaderFormat={{ weekday: 'short', day: 'numeric' }}
                />
              </div>
            </CardContent>
          </Card>
        )}

        {/* Modal de détail d'intervention */}
        {selectedEvent && (
          <Dialog open={true} onOpenChange={() => setSelectedEvent(null)}>
            <div className="p-6 space-y-6 max-w-lg mx-auto bg-white dark:bg-gray-800 rounded-xl">
              <div className="border-b border-gray-200 dark:border-gray-700 pb-4">
                <h2 className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                  {selectedEvent.title}
                </h2>
                <div className="flex items-center mt-3 text-sm text-gray-600 dark:text-gray-400">
                  <Clock size={16} className="mr-2" />
                  {new Date(selectedEvent.started_at).toLocaleString('fr-FR', {
                    dateStyle: 'full',
                    timeStyle: 'short'
                  })}
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                    Statut de l'intervention
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white dark:bg-gray-700 transition-all duration-200"
                  >
                    <option value="sans statut">🕓 Sans statut</option>
                    <option value="Clos">✅ Clos</option>
                    <option value="sans suite">⏸️ Sans suite</option>
                    <option value="DIAG">🔍 DIAG</option>
                    <option value="Stand BY">⏳ Stand BY</option>
                    <option value="Clos/Refus">❌ Clos/Refus</option>
                    <option value="en cours">🔄 En cours</option>
                    <option value="Clôturé par technicien">🔧 Clôturé par technicien</option>
                  </select>
                </div>

                <div>
                  <label className="flex items-center text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                    <User size={16} className="mr-2" />
                    Technicien assigné
                  </label>
                  <select
                    value={selectedTechnician}
                    onChange={(e) => setSelectedTechnician(e.target.value)}
                    className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white dark:bg-gray-700 transition-all duration-200"
                  >
                    <option value="">Aucun technicien assigné</option>
                    {technicians.map((tech) => (
                      <option key={tech.id} value={tech.id}>
                        {formatTechnicianName(tech)}
                        {getSpecialtyDisplay(tech.specialty)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 pt-6 border-t border-gray-200 dark:border-gray-700">
                <Button
                  onClick={() => setSelectedEvent(null)}
                  variant="secondary"
                  className="flex-1 py-3"
                >
                  Annuler
                </Button>
                <Button
                  onClick={() => deleteIntervention(selectedEvent.id)}
                  variant="destructive"
                  className="flex-1 py-3"
                >
                  Supprimer
                </Button>
                <Button
                  onClick={updateSelectedIntervention}
                  variant="primary"
                  className="flex-1 py-3 bg-blue-500 hover:bg-blue-600 text-white"
                >
                  Enregistrer
                </Button>
              </div>
            </div>
          </Dialog>
        )}

        {/* Modal de création d'intervention */}
        {showCreateModal && (
          <Dialog open={true} onOpenChange={() => setShowCreateModal(false)}>
            <div className="p-6 space-y-6 max-w-2xl mx-auto bg-white dark:bg-gray-800 rounded-xl max-h-[90vh] overflow-y-auto">
              <div className="border-b border-gray-200 dark:border-gray-700 pb-4">
                <h2 className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                  Créer une nouvelle intervention
                </h2>
                <div className="flex items-center mt-2 text-sm text-gray-600 dark:text-gray-400">
                  <CalendarDays size={16} className="mr-2" />
                  {new Date(selectedDate).toLocaleDateString('fr-FR', {dateStyle: 'full'})}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                      Nom de l'intervention *
                    </label>
                    <input
                      type="text"
                      placeholder="Ex: Installation fibre optique"
                      value={interventionName}
                      onChange={(e) => setInterventionName(e.target.value)}
                      className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white dark:bg-gray-700 transition-all duration-200"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                      Description *
                    </label>
                    <textarea
                      placeholder="Détails de l'intervention..."
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      rows={4}
                      className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white dark:bg-gray-700 transition-all duration-200 resize-none"
                    />
                  </div>

                  <div>
                    <label className="flex items-center text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                      <User size={16} className="mr-2" />
                      Client *
                    </label>
                    <input
                      type="text"
                      placeholder="Nom du client"
                      value={clientName}
                      onChange={(e) => setClientName(e.target.value)}
                      className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white dark:bg-gray-700 transition-all duration-200"
                    />
                  </div>

                  <div>
                    <label className="flex items-center text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                      <Phone size={16} className="mr-2" />
                      Téléphone du client
                    </label>
                    <input
                      type="tel"
                      placeholder="06 12 34 56 78"
                      value={clientPhone}
                      onChange={(e) => setClientPhone(e.target.value)}
                      className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white dark:bg-gray-700 transition-all duration-200"
                    />
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="flex items-center text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                      <MapPin size={16} className="mr-2" />
                      Adresse *
                    </label>
                    <input
                      type="text"
                      placeholder="Adresse complète"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white dark:bg-gray-700 transition-all duration-200"
                    />
                  </div>

                  <div>
                    <label className="flex items-center text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                      <Clock size={16} className="mr-2" />
                      Heure de début *
                    </label>
                    <input
                      type="time"
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white dark:bg-gray-700 transition-all duration-200"
                    />
                  </div>

                  <div>
                    <label className="flex items-center text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                      <User size={16} className="mr-2" />
                      Technicien assigné
                    </label>
                    <select
                      value={selectedTechnician}
                      onChange={(e) => setSelectedTechnician(e.target.value)}
                      className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white dark:bg-gray-700 transition-all duration-200"
                    >
                      <option value="">Aucun technicien</option>
                      {technicians.map((tech) => (
                        <option key={tech.id} value={tech.id}>
                          {formatTechnicianName(tech)}
                          {getSpecialtyDisplay(tech.specialty)}
                        </option>
                      ))}
                    </select>
                  </div>

                  {user?.role !== UserRole.TECHNICIAN && (
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                        Photos pour le technicien
                      </label>
                      <div className="relative">
                        <input
                          type="file"
                          multiple
                          accept="image/*"
                          onChange={(e) => setPhotos(Array.from(e.target.files || []))}
                          className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white dark:bg-gray-700 transition-all duration-200 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                        />
                      </div>
                      {photos.length > 0 && (
                        <div className="mt-3 p-3 bg-gray-50 dark:bg-gray-700 rounded-lg">
                          <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                            {photos.length} fichier(s) sélectionné(s):
                          </p>
                          <ul className="text-sm space-y-1 text-gray-600 dark:text-gray-400">
                            {photos.map((file, index) => (
                              <li key={index} className="flex items-center">
                                <FileImage size={14} className="mr-2 text-blue-500" />
                                {file.name}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 pt-6 border-t border-gray-200 dark:border-gray-700">
                <Button
                  onClick={() => setShowCreateModal(false)}
                  variant="secondary"
                  className="flex-1 py-3"
                >
                  Annuler
                </Button>
                <Button
                  onClick={createIntervention}
                  variant="primary"
                  className="flex-1 py-3 bg-green-500 hover:bg-green-600 text-white"
                >
                  <Plus size={16} className="mr-2" />
                  Créer l'intervention
                </Button>
              </div>
            </div>
          </Dialog>
        )}
      </div>
    </div>
  );
};

export default Dashboard;