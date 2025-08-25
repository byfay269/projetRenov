import React, { useState, useEffect, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import Linkify from 'react-linkify';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import Avatar from '../components/ui/Avatar';
import DriveFilePicker from '../components/messages/DriveFilePicker';
import DriveAttachment from '../components/messages/DriveAttachment';
import { DriveAttachment as DriveAttachmentType } from '../services/driveService';
import {
  Paperclip,
  Send,
  AlertCircle,
  ArrowLeft,
  MessageCircle,
  X,
  Settings,
  User,
  LogOut,
  Moon,
  Sun,
  MoreVertical,
  Search,
  Smile,
  Image,
  FileText,
  Clock,
  Check,
  CheckCheck
} from 'lucide-react';

// Interfaces
interface Message {
  id: string;
  sender_id: string;
  recipient_id: string;
  content: string;
  created_at: string;
  is_read: boolean;
  is_deleted: boolean;
  drive_attachments?: DriveAttachmentType[];
}

interface Profile {
  id: string;
  first_name: string;
  last_name: string;
  avatar_url?: string;
  role: string;
}

// Composant pour le contenu du message avec liens cliquables
const MessageContent = ({ content }: { content: string }) => {
  return (
    <div>
      <Linkify>
        {content}
      </Linkify>
    </div>
  );
};

const Messages = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [messages, setMessages] = useState<Message[]>([]);
  const [content, setContent] = useState('');
  const [recipientId, setRecipientId] = useState('');
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [selectedMessageId, setSelectedMessageId] = useState<string | null>(null);
  const [currentView, setCurrentView] = useState<'conversations' | 'chat'>('conversations');
  const [showDrivePicker, setShowDrivePicker] = useState(false);
  const [pendingAttachments, setPendingAttachments] = useState<DriveAttachmentType[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [onlineUsers, setOnlineUsers] = useState<string[]>([]);
  const [typingUsers, setTypingUsers] = useState<{ [key: string]: boolean }>({});
  const [isDarkMode, setIsDarkMode] = useState(() => {
    return localStorage.getItem('darkMode') === 'true' ||
      (!localStorage.getItem('darkMode') && window.matchMedia('(prefers-color-scheme: dark)').matches);
  });
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const presenceChannelRef = useRef<any>(null);

  const toggleDarkMode = () => {
    const newDarkMode = !isDarkMode;
    setIsDarkMode(newDarkMode);
    localStorage.setItem('darkMode', newDarkMode.toString());

    document.documentElement.style.setProperty('--theme-transition', 'all 0.3s ease');

    if (newDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }

    setTimeout(() => {
      document.documentElement.style.removeProperty('--theme-transition');
    }, 300);
  };

  const autoResizeTextarea = () => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 120) + 'px';
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newValue = e.target.value;
    if (newValue.length <= 1000) {
      setContent(newValue);
      autoResizeTextarea();

      if (recipientId && user) {
        broadcastTyping(true);

        if (typingTimeoutRef.current) {
          clearTimeout(typingTimeoutRef.current);
        }

        typingTimeoutRef.current = setTimeout(() => {
          broadcastTyping(false);
        }, 2000);
      }
    }
  };

  useEffect(() => {
    if (!user) return;

    const presenceChannel = supabase.channel('online-presence', {
      config: {
        presence: {
          key: user.id,
        },
      },
    });

    presenceChannelRef.current = presenceChannel;

    presenceChannel
      .on('presence', { event: 'sync' }, () => {
        const presenceState = presenceChannel.presenceState();
        const onlineUserIds = Object.keys(presenceState).filter(id => id !== user.id);
        setOnlineUsers(onlineUserIds);
      })
      .on('presence', { event: 'join' }, ({ key, newPresences }) => {
        console.log('Utilisateur connecté:', key);
      })
      .on('presence', { event: 'leave' }, ({ key, leftPresences }) => {
        console.log('Utilisateur déconnecté:', key);
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await presenceChannel.track({
            user_id: user.id,
            online_at: new Date().toISOString(),
            user_info: {
              name: `${user.first_name} ${user.last_name}`,
              avatar: user.avatar_url
            }
          });
        }
      });

    return () => {
      if (presenceChannel) {
        presenceChannel.unsubscribe();
      }
    };
  }, [user]);

  useEffect(() => {
    if (!user || !recipientId) return;

    const typingChannel = supabase.channel(`typing-${recipientId}-${user.id}`, {
      config: {
        broadcast: { self: false }
      }
    });

    typingChannel
      .on('broadcast', { event: 'typing' }, (payload) => {
        const { userId, isTyping } = payload.payload;
        if (userId && userId !== user.id) {
          setTypingUsers(prev => ({
            ...prev,
            [userId]: isTyping
          }));

          if (isTyping) {
            setTimeout(() => {
              setTypingUsers(prev => ({
                ...prev,
                [userId]: false
              }));
            }, 3000);
          }
        }
      })
      .subscribe();

    return () => {
      typingChannel.unsubscribe();
    };
  }, [user, recipientId]);

  const broadcastTyping = async (isTyping: boolean) => {
    if (!user || !recipientId) return;

    try {
      const typingChannel = supabase.channel(`typing-${user.id}-${recipientId}`);
      await typingChannel.send({
        type: 'broadcast',
        event: 'typing',
        payload: {
          userId: user.id,
          isTyping: isTyping,
          timestamp: new Date().toISOString()
        }
      });
    } catch (error) {
      console.error('Erreur lors de l\'envoi de l\'indicateur de frappe:', error);
    }
  };

  const isUserOnline = (userId: string): boolean => {
    return onlineUsers.includes(userId);
  };

  const isUserTyping = (userId: string): boolean => {
    return typingUsers[userId] || false;
  };

  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    fetchProfiles();
    const channel = supabase
      .channel('messages-feed')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, fetchMessages)
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  useEffect(() => {
    if (recipientId) {
      fetchMessages();
      markMessagesAsRead(recipientId);
    }
  }, [recipientId]);

  const fetchProfiles = async () => {
    try {
      const { data, error } = await supabase.from('profiles').select('*');
      if (error) {
        console.error('Erreur lors de la récupération des profils:', error);
        setError('Impossible de charger les profils');
        return;
      }

      if (data && user) {
        let filtered: Profile[] = [];
        if (user.role === 'technician') {
          filtered = data.filter(p => p.id !== user.id && (p.role === 'manager' || p.role === 'admin'));
        } else {
          filtered = data.filter(p => p.id !== user.id);
        }
        setProfiles(filtered);
      }
    } catch (error) {
      console.error('Erreur lors de la récupération des profils:', error);
      setError('Erreur de connexion');
    }
  };

  const fetchMessages = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from('messages')
        .select('*')
        .or(`sender_id.eq.${user.id},recipient_id.eq.${user.id}`)
        .order('created_at');

      if (error) {
        console.error('Erreur lors de la récupération des messages:', error);
        setError('Impossible de charger les messages');
        return;
      }

      if (data) {
        const messagesWithAttachments = data.map(msg => {
          let driveAttachments: DriveAttachmentType[] = [];

          if (msg.drive_attachments) {
            try {
              if (typeof msg.drive_attachments === 'object') {
                driveAttachments = Array.isArray(msg.drive_attachments)
                  ? msg.drive_attachments
                  : [msg.drive_attachments];
              } else {
                driveAttachments = JSON.parse(msg.drive_attachments);
              }
            } catch (parseError) {
              console.warn('Erreur lors du parsing des pièces jointes pour le message', msg.id, parseError);
              driveAttachments = [];
            }
          }

          return {
            ...msg,
            drive_attachments: driveAttachments
          };
        });

        setMessages(messagesWithAttachments);
      }
    } catch (error) {
      console.error('Erreur lors de la récupération des messages:', error);
      setError('Erreur de connexion');
    }
  };

  const handleSend = async () => {
    if (!user || !recipientId) return;

    const hasContent = content.trim().length > 0;
    const hasAttachments = pendingAttachments.length > 0;

    if (!hasContent && !hasAttachments) {
      setError('Vous devez saisir un message ou ajouter une pièce jointe');
      return;
    }

    setSending(true);
    setError(null);

    try {
      const messageData = {
        sender_id: user.id,
        recipient_id: recipientId,
        content: content.trim() || null,
        is_read: false,
        is_deleted: false,
        drive_attachments: pendingAttachments.length > 0 ? pendingAttachments : null
      };

      const { data, error } = await supabase
        .from('messages')
        .insert(messageData)
        .select()
        .single();

      if (error) {
        console.error('Erreur Supabase:', error);

        if (error.code === '23503') {
          setError('Erreur: Utilisateur destinataire invalide');
        } else if (error.code === '42703') {
          setError('Erreur: Structure de base de données incorrecte. Contactez l\'administrateur.');
        } else {
          setError(`Erreur lors de l'envoi: ${error.message}`);
        }
        return;
      }

      if (data) {
        setContent('');
        setPendingAttachments([]);
        if (textareaRef.current) {
          textareaRef.current.style.height = 'auto';
        }
      }
    } catch (error: any) {
      console.error('Erreur lors de l\'envoi du message:', error);
      setError('Erreur technique lors de l\'envoi du message');
    } finally {
      setSending(false);
    }
  };

  const markMessagesAsRead = async (contactId: string) => {
    if (!user) return;

    try {
      const { error } = await supabase
        .from('messages')
        .update({ is_read: true, read_at: new Date().toISOString() })
        .eq('sender_id', contactId)
        .eq('recipient_id', user.id)
        .eq('is_read', false);

      if (error) {
        console.error('Erreur lors du marquage des messages comme lus:', error);
      }
    } catch (error) {
      console.error('Erreur lors du marquage des messages comme lus:', error);
    }
  };

  const getUnreadCount = (contactId: string) => {
    if (!user) return 0;
    return messages.filter(
      m => m.sender_id === contactId && m.recipient_id === user.id && !m.is_read
    ).length;
  };

  const getLastMessage = (contactId: string) => {
    const conversationMessages = messages.filter(
      m => (m.sender_id === contactId && m.recipient_id === user?.id) ||
        (m.sender_id === user?.id && m.recipient_id === contactId)
    );
    return conversationMessages[conversationMessages.length - 1];
  };

  const getConversations = (): Profile[] => {
    const filtered = profiles.filter(p =>
      searchQuery === '' ||
      `${p.first_name} ${p.last_name}`.toLowerCase().includes(searchQuery.toLowerCase())
    );

    return filtered.sort((a, b) => {
      const lastMessageA = getLastMessage(a.id);
      const lastMessageB = getLastMessage(b.id);

      if (!lastMessageA && !lastMessageB) return 0;
      if (!lastMessageA) return 1;
      if (!lastMessageB) return -1;

      return new Date(lastMessageB.created_at).getTime() - new Date(lastMessageA.created_at).getTime();
    });
  };

  const selectedProfile = profiles.find(p => p.id === recipientId);

  const handleDeleteMessage = async (messageId: string) => {
    if (!user) return;

    try {
      const { error } = await supabase
        .from('messages')
        .update({ is_deleted: true })
        .eq('id', messageId);

      if (error) {
        console.error('Erreur lors de la suppression:', error);
        setError('Impossible de supprimer le message');
      }
    } catch (error) {
      console.error('Erreur lors de la suppression:', error);
      setError('Erreur technique lors de la suppression');
    }

    setSelectedMessageId(null);
  };

  const handleDriveAttachments = (attachments: DriveAttachmentType[]) => {
    setPendingAttachments(prev => [...prev, ...attachments]);
    setShowDrivePicker(false);
  };

  const removePendingAttachment = (fileId: string) => {
    setPendingAttachments(prev => prev.filter(att => att.fileId !== fileId));
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleKeyPress = (event: React.KeyboardEvent) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      handleSend();
    }
  };

  const openConversation = (profileId: string) => {
    setRecipientId(profileId);
    setCurrentView('chat');
    setError(null);
  };

  const backToConversations = () => {
    setCurrentView('conversations');
    setRecipientId('');
  };

  const goToDashboard = () => {
    navigate('/');
  };

  const formatMessageTime = (timestamp: string) => {
    const messageDate = new Date(timestamp);
    const now = new Date();
    const diffInHours = (now.getTime() - messageDate.getTime()) / (1000 * 60 * 60);

    if (diffInHours < 24) {
      return messageDate.toLocaleTimeString('fr-FR', {
        hour: '2-digit',
        minute: '2-digit'
      });
    } else if (diffInHours < 168) {
      return messageDate.toLocaleDateString('fr-FR', {
        weekday: 'short',
        hour: '2-digit',
        minute: '2-digit'
      });
    } else {
      return messageDate.toLocaleDateString('fr-FR', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
      });
    }
  };

  const MessageHeader = () => (
    <header className={`bg-white/80 dark:bg-gray-900/80 backdrop-blur-xl border-b border-gray-200/50 dark:border-gray-800/50 sticky top-0 z-50 transition-all duration-300 ${
      currentView === 'chat' ? 'hidden md:block' : ''
    }`}>
      <div className="flex items-center justify-between px-4 lg:px-6 py-4">
        <div className="flex items-center space-x-4">
          <button
            onClick={goToDashboard}
            className="group p-2.5 hover:bg-gray-100/80 dark:hover:bg-gray-800/80 rounded-xl transition-all duration-200 hover:scale-105"
            title="Retour au dashboard"
          >
            <ArrowLeft size={20} className="text-gray-600 dark:text-gray-400 group-hover:text-gray-900 dark:group-hover:text-white transition-colors" />
          </button>

          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-gradient-to-br from-blue-500 to-purple-600 rounded-xl shadow-lg">
              <MessageCircle size={22} className="text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold bg-gradient-to-r from-gray-900 to-gray-600 dark:from-white dark:to-gray-300 bg-clip-text text-transparent">
                Messages
              </h1>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                {profiles.length} conversation{profiles.length > 1 ? 's' : ''}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={toggleDarkMode}
            className="group p-2.5 hover:bg-gray-100/80 dark:hover:bg-gray-800/80 rounded-xl transition-all duration-200 hover:scale-105"
            title={isDarkMode ? 'Mode clair' : 'Mode sombre'}
          >
            {isDarkMode ? (
              <Sun size={18} className="text-amber-500 group-hover:text-amber-400 transition-colors" />
            ) : (
              <Moon size={18} className="text-slate-600 group-hover:text-slate-800 transition-colors" />
            )}
          </button>

          <div className="relative">
            <button
              onClick={() => setShowProfileMenu(!showProfileMenu)}
              className="flex items-center space-x-2 p-1.5 hover:bg-gray-100/80 dark:hover:bg-gray-800/80 rounded-xl transition-all duration-200 hover:scale-105"
            >
              <Avatar
                src={user?.avatar || ''}
                name={user?.name || ''}
                size="sm"
              />
              <MoreVertical size={16} className="text-gray-600 dark:text-gray-400" />
            </button>

            {showProfileMenu && (
              <>
                <div
                  className="fixed inset-0 z-10"
                  onClick={() => setShowProfileMenu(false)}
                />
                <div className="absolute right-0 mt-2 w-56 bg-white/95 dark:bg-gray-800/95 backdrop-blur-xl rounded-2xl shadow-2xl border border-gray-200/50 dark:border-gray-700/50 z-20 overflow-hidden">
                  <div className="py-2">
                    <button
                      onClick={() => {
                        navigate('/profile');
                        setShowProfileMenu(false);
                      }}
                      className="flex items-center w-full px-4 py-3 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100/80 dark:hover:bg-gray-700/80 transition-all duration-200"
                    >
                      <User size={16} className="mr-3 text-blue-500" />
                      Profil
                    </button>
                    <button
                      onClick={() => {
                        navigate('/settings');
                        setShowProfileMenu(false);
                      }}
                      className="flex items-center w-full px-4 py-3 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100/80 dark:hover:bg-gray-700/80 transition-all duration-200"
                    >
                      <Settings size={16} className="mr-3 text-gray-500" />
                      Paramètres
                    </button>
                    <hr className="my-2 border-gray-200/50 dark:border-gray-700/50" />
                    <button
                      onClick={() => {
                        logout();
                        setShowProfileMenu(false);
                      }}
                      className="flex items-center w-full px-4 py-3 text-sm text-red-600 dark:text-red-400 hover:bg-red-50/80 dark:hover:bg-red-900/20 transition-all duration-200"
                    >
                      <LogOut size={16} className="mr-3" />
                      Déconnexion
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );

  return (
    <div className="fixed inset-0 bg-gradient-to-br from-gray-50 via-white to-gray-100 dark:from-gray-950 dark:via-gray-900 dark:to-gray-800 flex flex-col">
      <MessageHeader />

      {error && (
        <div className="absolute top-24 left-1/2 transform -translate-x-1/2 z-50 max-w-md animate-in slide-in-from-top-4 duration-300">
          <div className="bg-red-50/95 dark:bg-red-900/20 backdrop-blur-xl border border-red-200/50 dark:border-red-800/50 rounded-2xl p-4 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="p-1 bg-red-100 dark:bg-red-900/30 rounded-lg">
                <AlertCircle size={16} className="text-red-500" />
              </div>
              <div className="flex-1">
                <p className="text-sm text-red-700 dark:text-red-200 font-medium">{error}</p>
              </div>
              <button
                onClick={() => setError(null)}
                className="text-red-400 hover:text-red-600 dark:hover:text-red-300 transition-colors p-1 rounded-lg hover:bg-red-100/50 dark:hover:bg-red-800/50"
              >
                <X size={16} />
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex-1 flex flex-col bg-white/50 dark:bg-gray-900/50 backdrop-blur-sm shadow-2xl overflow-hidden rounded-t-3xl border-t border-gray-200/50 dark:border-gray-800/50">

        <div className="hidden md:flex flex-row h-full">
          <div className="w-80 border-r border-gray-200/50 dark:border-gray-700/50 bg-white/70 dark:bg-gray-800/70 backdrop-blur-xl flex flex-col">
            <div className="p-6 border-b border-gray-200/50 dark:border-gray-700/50 flex-shrink-0">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={18} />
                <input
                  type="text"
                  placeholder="Rechercher une conversation..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 bg-gray-50/80 dark:bg-gray-700/50 border border-gray-200/50 dark:border-gray-600/50 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500/50 transition-all duration-200"
                />
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-hidden">
              <div className="h-full overflow-y-auto p-3 space-y-2 scrollbar-thin scrollbar-thumb-gray-300 dark:scrollbar-thumb-gray-600 scrollbar-track-transparent hover:scrollbar-thumb-gray-400 dark:hover:scrollbar-thumb-gray-500">
                {getConversations().map(p => {
                  const unread = getUnreadCount(p.id);
                  const lastMessage = getLastMessage(p.id);
                  const isSelected = recipientId === p.id;

                  return (
                    <button
                      key={p.id}
                      onClick={() => {
                        setRecipientId(p.id);
                        setError(null);
                      }}
                      className={`group relative flex items-center gap-4 w-full text-left p-4 rounded-2xl transition-all duration-300 transform hover:scale-[1.02] ${
                        isSelected
                          ? "bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-900/20 dark:to-purple-900/20 border border-blue-200/50 dark:border-blue-700/50 shadow-lg shadow-blue-500/10"
                          : "hover:bg-white/80 dark:hover:bg-gray-700/50 border border-transparent hover:shadow-lg hover:shadow-gray-500/10"
                      }`}
                    >
                      <div className="relative flex-shrink-0">
                        <Avatar
                          src={p.avatar_url || ''}
                          name={`${p.first_name} ${p.last_name}`}
                          size="md"
                        />
                        {unread > 0 && (
                          <div className="absolute -top-1 -right-1 w-6 h-6 bg-gradient-to-r from-red-500 to-pink-500 rounded-full flex items-center justify-center shadow-lg animate-pulse">
                            <span className="text-white text-xs font-bold">
                              {unread > 9 ? '9+' : unread}
                            </span>
                          </div>
                        )}
                        <div className={`absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full border-2 border-white dark:border-gray-800 ${
                          isUserOnline(p.id) ? 'bg-green-500' : 'bg-gray-400'
                        }`}></div>
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-1">
                          <h3 className={`font-semibold truncate text-sm ${
                            isSelected
                              ? 'text-blue-900 dark:text-blue-100'
                              : 'text-gray-900 dark:text-white'
                          }`}>
                            {p.first_name} {p.last_name}
                          </h3>
                          {lastMessage && (
                            <span className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1 flex-shrink-0">
                              <Clock size={12} />
                              {formatMessageTime(lastMessage.created_at)}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center justify-between">
                          <p className={`text-xs capitalize truncate ${
                            isSelected
                              ? 'text-blue-600 dark:text-blue-300'
                              : 'text-gray-500 dark:text-gray-400'
                          }`}>
                            {p.role}
                          </p>

                          {lastMessage && lastMessage.sender_id === user?.id && (
                            <div className="flex items-center flex-shrink-0">
                              {lastMessage.is_read ? (
                                <CheckCheck size={14} className="text-blue-500" />
                              ) : (
                                <Check size={14} className="text-gray-400" />
                              )}
                            </div>
                          )}
                        </div>

                        {lastMessage && (
                          <p className="text-xs text-gray-600 dark:text-gray-400 truncate mt-1 max-w-48">
                            {lastMessage.is_deleted ? (
                              <span className="italic">Message supprimé</span>
                            ) : lastMessage.content ? (
                              lastMessage.content
                            ) : lastMessage.drive_attachments?.length ? (
                              <span className="flex items-center gap-1">
                                <FileText size={12} />
                                Fichier joint
                              </span>
                            ) : (
                              <span className="italic">Message vide</span>
                            )}
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })}

                {getConversations().length === 0 && (
                  <div className="text-center py-12">
                    <div className="w-12 h-12 bg-gray-200 dark:bg-gray-700 rounded-full flex items-center justify-center mx-auto mb-3">
                      <Search className="w-6 h-6 text-gray-400" />
                    </div>
                    <p className="text-gray-500 dark:text-gray-400 text-sm">
                      {searchQuery ? 'Aucune conversation trouvée' : 'Aucune conversation'}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="flex-1 flex flex-col bg-white/30 dark:bg-gray-900/30 backdrop-blur-sm">
            {selectedProfile ? (
              <>
                <div className="flex items-center gap-4 px-6 py-5 border-b border-gray-200/50 dark:border-gray-700/50 bg-white/70 dark:bg-gray-900/70 backdrop-blur-xl flex-shrink-0">
                  <div className="relative">
                    <Avatar
                      src={selectedProfile.avatar_url || ''}
                      name={`${selectedProfile.first_name} ${selectedProfile.last_name}`}
                      size="md"
                    />
                    <div className={`absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full border-2 border-white dark:border-gray-900 transition-all duration-300 ${
                      isUserOnline(selectedProfile.id)
                        ? 'bg-green-500 shadow-lg shadow-green-500/30'
                        : 'bg-gray-400'
                    }`}>
                      {isUserOnline(selectedProfile.id) && (
                        <div className="absolute inset-0 bg-green-500 rounded-full animate-ping opacity-75"></div>
                      )}
                    </div>
                  </div>

                  <div className="flex-1">
                    <h3 className="font-bold text-gray-900 dark:text-white text-lg">
                      {selectedProfile.first_name} {selectedProfile.last_name}
                    </h3>
                    <p className="text-sm text-green-600 dark:text-green-400 capitalize flex items-center gap-2 font-medium">
                      <span className={`inline-block w-2 h-2 rounded-full transition-all duration-300 ${
                        isUserOnline(selectedProfile.id)
                          ? 'bg-green-400 animate-pulse shadow-lg shadow-green-400/50'
                          : 'bg-gray-400'
                      }`}></span>
                      {isUserOnline(selectedProfile.id) ? 'En ligne' : 'Hors ligne'} • {selectedProfile.role}
                    </p>
                  </div>

                  {isUserTyping(selectedProfile.id) && (
                    <div className="flex items-center gap-2 text-sm text-blue-600 dark:text-blue-400 font-medium">
                      <div className="flex gap-1">
                        <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                        <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                        <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                      </div>
                      En train d'écrire...
                    </div>
                  )}
                </div>

                <div className="flex-1 min-h-0 bg-gradient-to-b from-gray-50/30 to-white/30 dark:from-gray-800/30 dark:to-gray-900/30">
                  <div className="h-full overflow-y-auto p-6 space-y-6 scrollbar-thin scrollbar-thumb-gray-300 dark:scrollbar-thumb-gray-600 scrollbar-track-transparent hover:scrollbar-thumb-gray-400 dark:hover:scrollbar-thumb-gray-500">
                    {isUserTyping(selectedProfile?.id || '') && (
                      <div className="flex justify-start">
                        <div className="bg-gray-100 dark:bg-gray-700 px-5 py-4 rounded-3xl rounded-bl-lg shadow-lg backdrop-blur-sm">
                          <div className="flex items-center gap-3 text-sm text-gray-600 dark:text-gray-400">
                            <div className="flex gap-1">
                              <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                              <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                              <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                            </div>
                            <span className="font-medium">
                              {selectedProfile?.first_name} est en train d'écrire...
                            </span>
                          </div>
                        </div>
                      </div>
                    )}

                    {messages
                      .filter(m =>
                        (m.sender_id === user?.id && m.recipient_id === recipientId) ||
                        (m.sender_id === recipientId && m.recipient_id === user?.id)
                      )
                      .map(m => {
                        const isOwn = m.sender_id === user?.id;

                        return (
                          <div
                            key={m.id}
                            className={`flex ${isOwn ? 'justify-end' : 'justify-start'} group`}
                          >
                            <div
                              className={`relative max-w-[75%] md:max-w-[60%] px-5 py-4 rounded-3xl shadow-lg transition-all duration-300 hover:shadow-xl ${
                                isOwn
                                  ? "bg-gradient-to-br from-blue-600 to-blue-700 text-white rounded-br-lg transform hover:scale-[1.02]"
                                  : "bg-white/90 dark:bg-gray-700/90 text-gray-900 dark:text-white rounded-bl-lg border border-gray-200/50 dark:border-gray-600/50 backdrop-blur-sm transform hover:scale-[1.02]"
                              }`}
                              style={{ wordBreak: 'break-word' }}
                            >
                              {m.is_deleted ? (
                                <div className="flex items-center gap-2 italic text-gray-400 text-sm">
                                  <X size={14} />
                                  Message supprimé
                                </div>
                              ) : (
                                <>
                                  {m.content && m.content.trim() && (
                                    <div className="text-sm leading-relaxed mb-2 font-medium">
                                      <MessageContent content={m.content} />
                                    </div>
                                  )}

                                  {m.drive_attachments && m.drive_attachments.length > 0 && (
                                    <div className="space-y-3 mt-3">
                                      {m.drive_attachments.map((attachment, index) => (
                                        <div key={`${attachment.fileId}-${index}`} className="transform transition-all duration-200 hover:scale-105">
                                          <DriveAttachment
                                            attachment={attachment}
                                          />
                                        </div>
                                      ))}
                                    </div>
                                  )}

                                  {(!m.content || !m.content.trim()) && (!m.drive_attachments || m.drive_attachments.length === 0) && (
                                    <p className="text-sm italic opacity-75 flex items-center gap-2">
                                      <AlertCircle size={14} />
                                      Message vide
                                    </p>
                                  )}
                                </>
                              )}

                              <div className={`flex items-center justify-between mt-3 gap-3 ${
                                isOwn ? 'text-blue-100' : 'text-gray-400 dark:text-gray-500'
                              }`}>
                                <span className="text-xs font-medium flex items-center gap-1">
                                  <Clock size={12} />
                                  {formatMessageTime(m.created_at)}
                                </span>

                                {isOwn && !m.is_deleted && (
                                  <div className="flex items-center gap-2">
                                    <div className="flex items-center">
                                      {m.is_read ? (
                                        <CheckCheck size={14} className="text-blue-200" />
                                      ) : (
                                        <Check size={14} className="text-blue-300" />
                                      )}
                                    </div>

                                    <button
                                      onClick={() => setSelectedMessageId(m.id === selectedMessageId ? null : m.id)}
                                      className="opacity-0 group-hover:opacity-100 transition-all duration-200 p-1.5 hover:bg-black/10 rounded-lg"
                                    >
                                      <MoreVertical className="w-3 h-3" />
                                    </button>

                                    {m.id === selectedMessageId && (
                                      <button
                                        onClick={() => handleDeleteMessage(m.id)}
                                        className="text-xs bg-red-500 hover:bg-red-600 text-white px-3 py-1.5 rounded-lg transition-all duration-200 font-medium shadow-lg"
                                      >
                                        Supprimer
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    <div ref={messagesEndRef} />
                  </div>
                </div>

                <div className="p-6 border-t border-gray-200/50 dark:border-gray-700/50 bg-white/80 dark:bg-gray-900/80 backdrop-blur-xl flex-shrink-0">
                  {pendingAttachments.length > 0 && (
                    <div className="mb-4 space-y-3">
                      <div className="flex items-center gap-2">
                        <FileText size={16} className="text-blue-600 dark:text-blue-400" />
                        <p className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                          Pièces jointes ({pendingAttachments.length})
                        </p>
                      </div>
                      <div className="grid gap-3">
                        {pendingAttachments.map((attachment) => (
                          <div key={attachment.fileId} className="relative group">
                            <div className="transform transition-all duration-200 hover:scale-[1.02]">
                              <DriveAttachment
                                attachment={attachment}
                                isPreviewMode={true}
                              />
                            </div>
                            <button
                              onClick={() => removePendingAttachment(attachment.fileId)}
                              className="absolute -top-2 -right-2 w-7 h-7 bg-red-500 hover:bg-red-600 text-white rounded-full flex items-center justify-center text-sm font-bold transition-all duration-200 shadow-lg transform hover:scale-110 opacity-0 group-hover:opacity-100"
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex gap-3 items-end">
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        onClick={() => setShowDrivePicker(true)}
                        className="p-3 rounded-2xl border-2 border-gray-200 dark:border-gray-600 hover:border-blue-500 dark:hover:border-blue-400 transition-all duration-200 hover:scale-105 bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm"
                        title="Ajouter des fichiers Google Drive"
                      >
                        <Paperclip size={18} className="text-gray-600 dark:text-gray-400" />
                      </Button>

                      <Button
                        variant="outline"
                        onClick={() => { /* Fonction émoji à implémenter */ }}
                        className="p-3 rounded-2xl border-2 border-gray-200 dark:border-gray-600 hover:border-yellow-500 dark:hover:border-yellow-400 transition-all duration-200 hover:scale-105 bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm"
                        title="Ajouter un émoji"
                      >
                        <Smile size={18} className="text-gray-600 dark:text-gray-400" />
                      </Button>
                    </div>

                    <div className="flex-1 relative">
                      <textarea
                        ref={textareaRef}
                        placeholder="Écrire un message..."
                        value={content}
                        onChange={handleInputChange}
                        onKeyPress={handleKeyPress}
                        className="w-full px-5 py-4 border-2 border-gray-200 dark:border-gray-600 rounded-2xl focus:outline-none focus:ring-4 focus:ring-blue-500/20 focus:border-blue-500 dark:focus:border-blue-400 dark:bg-gray-800/80 dark:text-white resize-none min-h-[56px] max-h-32 transition-all duration-200 bg-white/80 backdrop-blur-sm font-medium placeholder:text-gray-400"
                        rows={1}
                        disabled={sending}
                      />
                      {content.trim() && (
                        <div className="absolute bottom-2 right-3 text-xs text-gray-400">
                          {content.trim().length}/1000
                        </div>
                      )}
                    </div>

                    <Button
                      onClick={handleSend}
                      disabled={(!content.trim() && pendingAttachments.length === 0) || sending}
                      isLoading={sending}
                      className="px-6 py-4 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 disabled:from-gray-300 disabled:to-gray-400 disabled:cursor-not-allowed rounded-2xl font-semibold transition-all duration-200 transform hover:scale-105 shadow-lg hover:shadow-xl text-white"
                    >
                      {sending ? (
                        <div className="flex items-center gap-2">
                          <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                          Envoi...
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <Send size={16} />
                          Envoyer
                        </div>
                      )}
                    </Button>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center bg-gradient-to-b from-gray-50/30 to-white/30 dark:from-gray-800/30 dark:to-gray-900/30">
                <div className="text-center max-w-md mx-auto p-8">
                  <div className="w-20 h-20 bg-gradient-to-br from-blue-100 to-purple-100 dark:from-blue-900/30 dark:to-purple-900/30 rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-lg">
                    <MessageCircle className="w-10 h-10 text-blue-600 dark:text-blue-400" />
                  </div>
                  <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-3">
                    Sélectionnez une conversation
                  </h3>
                  <p className="text-gray-500 dark:text-gray-400 leading-relaxed">
                    Choisissez un contact dans la liste pour commencer à échanger des messages
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="md:hidden flex flex-col h-full">
          {currentView === 'conversations' ? (
            <div className="flex-1 flex flex-col">
              <div className="p-5 border-b border-gray-200/50 dark:border-gray-700/50 flex-shrink-0 bg-white/70 dark:bg-gray-800/70 backdrop-blur-xl">
                <div className="relative mb-4">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={18} />
                  <input
                    type="text"
                    placeholder="Rechercher..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 bg-gray-50/80 dark:bg-gray-700/50 border border-gray-200/50 dark:border-gray-600/50 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all duration-200"
                  />
                </div>
                <div>
                  <h2 className="font-bold text-xl text-gray-800 dark:text-white">Conversations</h2>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                    {getConversations().length} contact{getConversations().length > 1 ? 's' : ''}
                  </p>
                </div>
              </div>

              <div className="mobile-conversations-container mobile-scroll bg-white/70 dark:bg-gray-800/70 backdrop-blur-xl">
                <div className="p-4 space-y-3">
                  {getConversations().map(p => {
                    const unread = getUnreadCount(p.id);
                    const lastMessage = getLastMessage(p.id);

                    return (
                      <button
                        key={p.id}
                        onClick={() => openConversation(p.id)}
                        className="relative flex items-center gap-4 w-full text-left p-4 rounded-2xl transition-all duration-300 bg-white/90 dark:bg-gray-700/90 border border-gray-200/50 dark:border-gray-600/50 hover:shadow-xl active:scale-[0.98] transform backdrop-blur-sm"
                      >
                        <div className="relative flex-shrink-0">
                          <Avatar
                            src={p.avatar_url || ''}
                            name={`${p.first_name} ${p.last_name}`}
                            size="md"
                          />
                          {unread > 0 && (
                            <div className="absolute -top-1 -right-1 w-6 h-6 bg-gradient-to-r from-red-500 to-pink-500 rounded-full flex items-center justify-center shadow-lg animate-pulse">
                              <span className="text-white text-xs font-bold">
                                {unread > 9 ? '9+' : unread}
                              </span>
                            </div>
                          )}
                          <div className={`absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full border-2 border-white dark:border-gray-700 transition-all duration-300 ${
                            isUserOnline(p.id)
                              ? 'bg-green-500 shadow-lg shadow-green-500/30'
                              : 'bg-gray-400'
                          }`}>
                            {isUserOnline(p.id) && (
                              <div className="absolute inset-0 bg-green-500 rounded-full animate-ping opacity-75"></div>
                            )}
                          </div>
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between mb-1">
                            <h3 className="font-semibold truncate text-gray-900 dark:text-white">
                              {p.first_name} {p.last_name}
                            </h3>
                            <div className="flex items-center gap-2">
                              {lastMessage && (
                                <span className="text-xs text-gray-500 dark:text-gray-400">
                                  {formatMessageTime(lastMessage.created_at)}
                                </span>
                              )}
                              <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                              </svg>
                            </div>
                          </div>

                          <p className="text-sm capitalize truncate text-gray-500 dark:text-gray-400 mb-1">
                            {p.role}
                          </p>

                          {lastMessage && (
                            <div className="flex items-center justify-between">
                              <p className="text-xs text-gray-600 dark:text-gray-400 truncate max-w-48">
                                {lastMessage.is_deleted ? (
                                  <span className="italic">Message supprimé</span>
                                ) : lastMessage.content ? (
                                  lastMessage.content
                                ) : lastMessage.drive_attachments?.length ? (
                                  <span className="flex items-center gap-1">
                                    <FileText size={12} />
                                    Fichier joint
                                  </span>
                                ) : (
                                  <span className="italic">Message vide</span>
                                )}
                              </p>

                              {lastMessage.sender_id === user?.id && (
                                <div className="flex items-center ml-2">
                                  {lastMessage.is_read ? (
                                    <CheckCheck size={14} className="text-blue-500" />
                                  ) : (
                                    <Check size={14} className="text-gray-400" />
                                  )}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}

                  {getConversations().length === 0 && (
                    <div className="text-center py-16">
                      <div className="w-16 h-16 bg-gray-200 dark:bg-gray-700 rounded-full flex items-center justify-center mx-auto mb-4">
                        <Search className="w-8 h-8 text-gray-400" />
                      </div>
                      <p className="text-gray-500 dark:text-gray-400">
                        {searchQuery ? 'Aucune conversation trouvée' : 'Aucune conversation'}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col">
              <div className="flex items-center gap-3 px-4 py-4 border-b border-gray-200/50 dark:border-gray-700/50 bg-white/90 dark:bg-gray-900/90 backdrop-blur-xl flex-shrink-0">
                <button
                  onClick={backToConversations}
                  className="p-2.5 hover:bg-gray-100/80 dark:hover:bg-gray-800/80 rounded-xl transition-all duration-200 -ml-1"
                >
                  <ArrowLeft className="w-5 h-5 text-gray-600 dark:text-gray-400" />
                </button>

                {selectedProfile && (
                  <>
                    <div className="relative">
                      <Avatar
                        src={selectedProfile.avatar_url || ''}
                        name={`${selectedProfile.first_name} ${selectedProfile.last_name}`}
                        size="sm"
                      />
                      <div className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white dark:border-gray-900 transition-all duration-300 ${
                        isUserOnline(selectedProfile.id)
                          ? 'bg-green-500 shadow-lg shadow-green-500/30'
                          : 'bg-gray-400'
                      }`}>
                        {isUserOnline(selectedProfile.id) && (
                          <div className="absolute inset-0 bg-green-500 rounded-full animate-ping opacity-75"></div>
                        )}
                      </div>
                    </div>

                    <div className="flex-1">
                      <h3 className="font-bold text-gray-900 dark:text-white text-sm">
                        {selectedProfile.first_name} {selectedProfile.last_name}
                      </h3>
                      <p className="text-xs text-green-600 dark:text-green-400 capitalize font-medium flex items-center gap-1">
                        <span className={`inline-block w-1.5 h-1.5 rounded-full transition-all duration-300 ${
                          isUserOnline(selectedProfile.id)
                            ? 'bg-green-400 animate-pulse shadow-lg shadow-green-400/50'
                            : 'bg-gray-400'
                        }`}></span>
                        {isUserOnline(selectedProfile.id) ? 'En ligne' : 'Hors ligne'} • {selectedProfile.role}
                      </p>
                    </div>
                  </>
                )}
              </div>

              <div className="mobile-messages-container mobile-scroll bg-gradient-to-b from-gray-50/30 to-white/30 dark:from-gray-800/30 dark:to-gray-900/30">
                <div className="p-4 space-y-4">
                  {isUserTyping(selectedProfile?.id || '') && (
                    <div className="flex justify-start">
                      <div className="bg-gray-100 dark:bg-gray-700 px-4 py-3 rounded-2xl rounded-bl-lg shadow-sm">
                        <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
                          <div className="flex gap-1">
                            <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                            <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                            <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                          </div>
                          <span className="font-medium">En train d'écrire...</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {messages
                    .filter(m =>
                      (m.sender_id === user?.id && m.recipient_id === recipientId) ||
                      (m.sender_id === recipientId && m.recipient_id === user?.id)
                    )
                    .map(m => {
                      const isOwn = m.sender_id === user?.id;

                      return (
                        <div
                          key={m.id}
                          className={`flex ${isOwn ? 'justify-end' : 'justify-start'} group`}
                        >
                          <div
                            className={`relative max-w-[85%] px-4 py-3 rounded-3xl shadow-lg transition-all duration-300 ${
                              isOwn
                                ? "bg-gradient-to-br from-blue-600 to-blue-700 text-white rounded-br-lg"
                                : "bg-white/95 dark:bg-gray-700/95 text-gray-900 dark:text-white rounded-bl-lg border border-gray-200/50 dark:border-gray-600/50 backdrop-blur-sm"
                            }`}
                            style={{ wordBreak: 'break-word' }}
                          >
                            {m.is_deleted ? (
                              <div className="flex items-center gap-2 italic text-gray-400 text-sm">
                                <X size={14} />
                                Message supprimé
                              </div>
                            ) : (
                              <>
                                {m.content && m.content.trim() && (
                                  <div className="text-sm leading-relaxed mb-2 font-medium">
                                    <MessageContent content={m.content} />
                                  </div>
                                )}

                                {m.drive_attachments && m.drive_attachments.length > 0 && (
                                  <div className="space-y-2 mt-2">
                                    {m.drive_attachments.map((attachment, index) => (
                                      <DriveAttachment
                                        key={`${attachment.fileId}-${index}`}
                                        attachment={attachment}
                                      />
                                    ))}
                                  </div>
                                )}

                                {(!m.content || !m.content.trim()) && (!m.drive_attachments || m.drive_attachments.length === 0) && (
                                  <p className="text-sm italic opacity-75 flex items-center gap-2">
                                    <AlertCircle size={14} />
                                    Message vide
                                  </p>
                                )}
                              </>
                            )}

                            <div className={`flex items-center justify-between mt-2 gap-2 ${
                              isOwn ? 'text-blue-100' : 'text-gray-400 dark:text-gray-500'
                            }`}>
                              <span className="text-xs font-medium flex items-center gap-1">
                                <Clock size={10} />
                                {formatMessageTime(m.created_at)}
                              </span>

                              {isOwn && !m.is_deleted && (
                                <div className="flex items-center gap-2">
                                  <div className="flex items-center">
                                    {m.is_read ? (
                                      <CheckCheck size={12} className="text-blue-200" />
                                    ) : (
                                      <Check size={12} className="text-blue-300" />
                                    )}
                                  </div>

                                  <button
                                    onClick={() => setSelectedMessageId(m.id === selectedMessageId ? null : m.id)}
                                    className="opacity-0 group-hover:opacity-100 transition-opacity p-1 hover:bg-black/10 rounded"
                                  >
                                    <MoreVertical className="w-3 h-3" />
                                  </button>

                                  {m.id === selectedMessageId && (
                                    <button
                                      onClick={() => handleDeleteMessage(m.id)}
                                      className="text-xs bg-red-500 hover:bg-red-600 text-white px-2 py-1 rounded-lg transition-colors font-medium"
                                    >
                                      Supprimer
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  <div ref={messagesEndRef} />
                </div>
              </div>

              <div className="p-4 border-t border-gray-200/50 dark:border-gray-700/50 bg-white/90 dark:bg-gray-900/90 backdrop-blur-xl flex-shrink-0">
                {pendingAttachments.length > 0 && (
                  <div className="mb-3 space-y-2">
                    <div className="flex items-center gap-2">
                      <FileText size={14} className="text-blue-600 dark:text-blue-400" />
                      <p className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                        Pièces jointes ({pendingAttachments.length})
                      </p>
                    </div>
                    {pendingAttachments.map((attachment) => (
                      <div key={attachment.fileId} className="relative group">
                        <DriveAttachment
                          attachment={attachment}
                          isPreviewMode={true}
                        />
                        <button
                          onClick={() => removePendingAttachment(attachment.fileId)}
                          className="absolute -top-1 -right-1 w-6 h-6 bg-red-500 text-white rounded-full flex items-center justify-center text-xs font-bold transition-all duration-200 shadow-lg opacity-0 group-hover:opacity-100"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex gap-2 items-end">
                  <Button
                    variant="outline"
                    onClick={() => setShowDrivePicker(true)}
                    className="p-3 rounded-2xl border-2 border-gray-200 dark:border-gray-600 hover:border-blue-500 transition-all duration-200 bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm"
                    title="Ajouter des fichiers"
                  >
                    <Paperclip size={18} className="text-gray-600 dark:text-gray-400" />
                  </Button>

                  <div className="flex-1">
                    <textarea
                      ref={textareaRef}
                      placeholder="Écrire un message..."
                      value={content}
                      onChange={handleInputChange}
                      onKeyPress={handleKeyPress}
                      className="w-full px-4 py-3 border-2 border-gray-200 dark:border-gray-600 rounded-2xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 dark:bg-gray-800/80 dark:text-white resize-none min-h-[48px] max-h-32 text-sm transition-all duration-200 bg-white/80 backdrop-blur-sm font-medium"
                      rows={1}
                      disabled={sending}
                    />
                  </div>

                  <Button
                    onClick={handleSend}
                    disabled={(!content.trim() && pendingAttachments.length === 0) || sending}
                    isLoading={sending}
                    className="px-4 py-3 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 disabled:from-gray-300 disabled:to-gray-400 rounded-2xl font-semibold transition-all duration-200 shadow-lg text-white"
                  >
                    {sending ? (
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                    ) : (
                      <Send size={16} />
                    )}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {showDrivePicker && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm animate-in fade-in duration-300"></div>
          <div className="relative bg-white/95 dark:bg-gray-800/95 backdrop-blur-xl rounded-3xl shadow-2xl border border-gray-200/50 dark:border-gray-700/50 max-w-4xl w-full max-h-[80vh] animate-in zoom-in-95 duration-300">
            <DriveFilePicker
              onSelect={handleDriveAttachments}
              onClose={() => setShowDrivePicker(false)}
              maxFiles={3}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default Messages;
