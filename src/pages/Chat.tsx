import { useState, useEffect, useRef } from 'react';
import { 
  Search, 
  MoreVertical, 
  Paperclip, 
  Smile, 
  Send, 
  Mic,
  Phone,
  Video,
  CheckCheck,
  MessageSquare,
  SlidersHorizontal,
  Eye,
  EyeOff
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import './Chat.css';

/* ── Types ── */
interface Contact {
  id: string;
  name: string;
  phone: string;
  last_message: string | null;
  last_message_time: string | null;
  unread_count: number;
  is_online: boolean;
}

interface Message {
  id: string;
  contact_id: string;
  user_id: string;
  text: string;
  sender: 'in' | 'out';
  created_at: string;
}

export default function Chat() {
  const { user } = useAuth();
  const [message, setMessage] = useState('');
  const [activeContact, setActiveContact] = useState<string | null>(null);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [activeTab, setActiveTab] = useState<'new' | 'mine'>('mine');
  const [searchQuery, setSearchQuery] = useState('');
  const [loadingContacts, setLoadingContacts] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const [maskPii, setMaskPii] = useState(() => {
    return localStorage.getItem('flow_mask_pii') === 'true';
  });
  const [localMaskOverride, setLocalMaskOverride] = useState<boolean | null>(null);

  useEffect(() => {
    const handleSettingsChange = () => {
      setMaskPii(localStorage.getItem('flow_mask_pii') === 'true');
    };
    window.addEventListener('flow_security_settings_changed', handleSettingsChange);
    return () => {
      window.removeEventListener('flow_security_settings_changed', handleSettingsChange);
    };
  }, []);

  useEffect(() => {
    setLocalMaskOverride(null);
  }, [activeContact]);

  const shouldMask = localMaskOverride !== null ? localMaskOverride : maskPii;

  // ── Fetch Contacts ──
  useEffect(() => {
    if (!user) return;

    const fetchContacts = async () => {
      setLoadingContacts(true);
      const { data, error } = await supabase
        .from('contacts')
        .select('*')
        .eq('user_id', user.id)
        .order('last_message_time', { ascending: false, nullsFirst: false });

      if (!error && data) {
        setContacts(data);
        // Auto-select first contact if none selected
        if (!activeContact && data.length > 0) {
          setActiveContact(data[0].id);
        }
      }
      setLoadingContacts(false);
    };

    fetchContacts();

    // Subscribe to contacts changes (realtime)
    const contactsChannel = supabase
      .channel('contacts-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'contacts',
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          // Re-fetch contacts on any change
          fetchContacts();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(contactsChannel);
    };
  }, [user]);

  // ── Fetch Messages for active contact ──
  useEffect(() => {
    if (!activeContact || !user) return;

    const fetchMessages = async () => {
      setLoadingMessages(true);
      const { data, error } = await supabase
        .from('messages')
        .select('*')
        .eq('contact_id', activeContact)
        .eq('user_id', user.id)
        .order('created_at', { ascending: true });

      if (!error && data) {
        setMessages(data);
      }
      setLoadingMessages(false);
    };

    fetchMessages();

    // Subscribe to new messages in realtime
    const messagesChannel = supabase
      .channel(`messages-${activeContact}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `contact_id=eq.${activeContact}`,
        },
        (payload) => {
          const newMsg = payload.new as Message;
          if (newMsg.user_id === user.id) {
            setMessages(prev => {
              // Avoid duplicates
              if (prev.some(m => m.id === newMsg.id)) return prev;
              return [...prev, newMsg];
            });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(messagesChannel);
    };
  }, [activeContact, user]);

  // ── Auto-scroll to bottom ──
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const formatMaskedPhone = (phone: string, shouldMask: boolean) => {
    if (!shouldMask) return phone;
    const isPhone = /^[\d\s+\-()]+$/.test(phone);
    if (!isPhone) return phone;
    
    return phone.replace(/(\+\d{2}\s\(\d{2}\)\s\d{1}?)(\d{3})-(\d{2})(\d{2})/, "$1***-**$4")
                .replace(/(\+\d{2}\s\(\d{2}\)\s)(\d{4})-(\d{2})(\d{2})/, "$1****-**$4");
  };

  const formatTime = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const formatRelativeTime = (dateStr: string | null) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    
    if (diffHours < 1) return 'agora';
    if (diffHours < 24) return `há ${diffHours}h`;
    if (diffDays === 1) return 'há 1 dia';
    return `há ${diffDays} dias`;
  };

  const formatDateSeparator = (dateStr: string) => {
    const date = new Date(dateStr);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (date.toDateString() === today.toDateString()) return 'Hoje';
    if (date.toDateString() === yesterday.toDateString()) return 'Ontem';
    return date.toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  };

  const handleSend = async () => {
    if (!message.trim() || !activeContact || !user) return;

    const newMessage = {
      contact_id: activeContact,
      user_id: user.id,
      text: message.trim(),
      sender: 'out' as const,
    };

    // Optimistic UI update
    const tempId = crypto.randomUUID();
    const optimisticMsg: Message = {
      ...newMessage,
      id: tempId,
      created_at: new Date().toISOString(),
    };
    setMessages(prev => [...prev, optimisticMsg]);
    setMessage('');

    // Insert into Supabase
    const { error } = await supabase
      .from('messages')
      .insert(newMessage);

    if (error) {
      // Remove optimistic message on error
      setMessages(prev => prev.filter(m => m.id !== tempId));
      setMessage(newMessage.text); // Restore input
    }

    // Update contact's last message
    await supabase
      .from('contacts')
      .update({
        last_message: newMessage.text,
        last_message_time: new Date().toISOString(),
      })
      .eq('id', activeContact)
      .eq('user_id', user.id);
  };

  const selectedContact = contacts.find(c => c.id === activeContact);

  const filteredContacts = contacts.filter(c => 
    c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.phone.includes(searchQuery)
  );

  // Group messages by date
  const getMessageGroups = () => {
    const groups: { date: string; messages: Message[] }[] = [];
    let currentDate = '';
    
    messages.forEach(msg => {
      const msgDate = new Date(msg.created_at).toDateString();
      if (msgDate !== currentDate) {
        currentDate = msgDate;
        groups.push({ date: msg.created_at, messages: [msg] });
      } else {
        groups[groups.length - 1].messages.push(msg);
      }
    });

    return groups;
  };

  return (
    <div className="chat-container">
      {/* ── Left Panel: Contact List ── */}
      <div className="chat-sidebar">
        <div className="chat-sidebar-header">
          <div className="chat-tab-group">
            <button 
              className={`chat-tab ${activeTab === 'new' ? 'active' : ''}`}
              onClick={() => setActiveTab('new')}
            >
              Novos
            </button>
            <button 
              className={`chat-tab ${activeTab === 'mine' ? 'active' : ''}`}
              onClick={() => setActiveTab('mine')}
            >
              Meus ({contacts.length})
            </button>
          </div>
          <div className="chat-sidebar-actions">
            <button className="btn-icon" title="Filtros">
              <SlidersHorizontal size={18} />
            </button>
          </div>
        </div>
        
        <div className="chat-search">
          <div className="search-wrapper">
            <Search size={16} className="search-icon" />
            <input 
              type="text" 
              placeholder="Buscar conversa..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        <div className="contact-list">
          {loadingContacts ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--gray-400)', fontSize: '0.875rem' }}>
              Carregando contatos...
            </div>
          ) : filteredContacts.length === 0 ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--gray-400)', fontSize: '0.875rem' }}>
              {searchQuery ? 'Nenhum contato encontrado' : 'Nenhum contato cadastrado'}
            </div>
          ) : (
            filteredContacts.map(contact => (
              <div 
                key={contact.id} 
                className={`contact-item ${activeContact === contact.id ? 'active' : ''}`}
                onClick={() => setActiveContact(contact.id)}
              >
                <div className={`contact-avatar ${contact.is_online ? 'online' : ''}`}>
                  {contact.name.charAt(0).toUpperCase()}
                </div>
                <div className="contact-info">
                  <div className="contact-top-row">
                    <span className="contact-name">{formatMaskedPhone(contact.name, maskPii)}</span>
                    <span className="contact-time">{formatRelativeTime(contact.last_message_time)}</span>
                  </div>
                  <div className="contact-last-msg">
                    {contact.last_message || 'Sem mensagens'}
                  </div>
                </div>
                {contact.unread_count > 0 && (
                  <div className="unread-badge">{contact.unread_count}</div>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* ── Right Panel: Chat Area ── */}
      <div className="chat-main">
        {selectedContact ? (
          <>
            <div className="chat-main-header">
              <div className="chat-header-left">
                <div className={`contact-avatar ${selectedContact.is_online ? 'online' : ''}`} style={{width: 40, height: 40, fontSize: '0.875rem'}}>
                  {selectedContact.name.charAt(0).toUpperCase()}
                </div>
                <div className="chat-header-info">
                  <h3>{formatMaskedPhone(selectedContact.name, shouldMask)}</h3>
                  <span className="chat-header-status" style={{display: 'flex', alignItems: 'center', gap: '0.375rem'}}>
                    {selectedContact.phone && selectedContact.name !== selectedContact.phone && (
                      <span>{formatMaskedPhone(selectedContact.phone, shouldMask)} • </span>
                    )}
                    <span>{messages.length} Mensagens</span>
                    {maskPii && (
                      <button 
                        onClick={() => setLocalMaskOverride(shouldMask ? false : true)}
                        style={{
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                          color: 'var(--green-600)',
                          padding: '2px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          marginLeft: '4px'
                        }}
                        title={shouldMask ? "Revelar número" : "Ocultar número"}
                      >
                        {shouldMask ? <Eye size={13} /> : <EyeOff size={13} />}
                      </button>
                    )}
                  </span>
                </div>
              </div>
              <div className="chat-header-actions">
                <button className="btn-icon" title="Ligar"><Phone size={18} /></button>
                <button className="btn-icon" title="Vídeo"><Video size={18} /></button>
                <button className="btn-icon" title="Mais opções"><MoreVertical size={18} /></button>
              </div>
            </div>

            <div className="chat-messages">
              {loadingMessages ? (
                <div style={{ display: 'flex', justifyContent: 'center', padding: '2rem', color: 'var(--gray-400)' }}>
                  Carregando mensagens...
                </div>
              ) : messages.length === 0 ? (
                <div style={{ display: 'flex', justifyContent: 'center', padding: '2rem', color: 'var(--gray-400)', fontSize: '0.875rem' }}>
                  Nenhuma mensagem ainda. Envie a primeira!
                </div>
              ) : (
                getMessageGroups().map((group, gi) => (
                  <div key={gi}>
                    <div className="message-date-separator">
                      <span>{formatDateSeparator(group.date)}</span>
                    </div>
                    {group.messages.map(msg => (
                      <div key={msg.id} className={`message ${msg.sender === 'in' ? 'message-in' : 'message-out'}`}>
                        <div className="message-body">{msg.text}</div>
                        <div className="message-footer">
                          <span className="message-time">{formatTime(msg.created_at)}</span>
                          {msg.sender === 'out' && (
                            <span className="message-status">
                              <CheckCheck size={14} />
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ))
              )}
              <div ref={messagesEndRef} />
            </div>

            <div className="chat-input-area">
              <div className="input-actions">
                <button className="btn-icon"><Smile size={22} /></button>
                <button className="btn-icon"><Paperclip size={22} /></button>
              </div>
              <input 
                type="text" 
                placeholder="Digite uma mensagem..." 
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') handleSend(); }}
              />
              {message.trim() ? (
                <button className="btn-send" onClick={handleSend}><Send size={18} /></button>
              ) : (
                <button className="btn-icon"><Mic size={22} /></button>
              )}
            </div>
          </>
        ) : (
          <div className="chat-empty-state">
            <div className="chat-empty-icon">
              <MessageSquare size={36} style={{color: 'var(--green-400)'}} />
            </div>
            <h3>Selecione uma conversa</h3>
            <p>Escolha um contato para iniciar a conversa</p>
          </div>
        )}
      </div>
    </div>
  );
}
