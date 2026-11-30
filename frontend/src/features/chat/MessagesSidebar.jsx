import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Circle, Plus, Search } from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import Avatar from '../../components/Avatar';
import Modal from '../../components/Modal';
import Notice from '../../components/Notice';
import { ConversationSkeleton } from '../../components/States';
import { chatApi } from '../../lib/api';
import { errorMessage, relativeTime } from '../../lib/format';
import { useAuthStore } from '../../store/authStore';
import { useChatStore } from '../../store/chatStore';

export default function MessagesSidebar({ mobile = false }) {
  const navigate = useNavigate();
  const { conversationId } = useParams();
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  const { connection, onlineUserIds } = useChatStore();
  const [search, setSearch] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newUsers, setNewUsers] = useState([]);
  const [newError, setNewError] = useState('');
  const [newSearchError, setNewSearchError] = useState('');
  const [startingUserId, setStartingUserId] = useState('');

  const conversations = useQuery({
    queryKey: ['conversations'],
    queryFn: chatApi.conversations,
    refetchInterval: 15_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });
  const users = useQuery({
    queryKey: ['chat-users'],
    queryFn: chatApi.users,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });

  const list = conversations.data?.conversations || [];
  const contacts = users.data?.users || [];
  const conversationByPeer = useMemo(() => {
    const byPeer = new Map();
    list.forEach((conversation) => {
      const participant = conversation.participants?.find((item) => String(item.id) !== String(user?.id));
      if (participant) byPeer.set(String(participant.id), conversation);
    });
    return byPeer;
  }, [list, user?.id]);
  const filteredContacts = contacts.filter((contact) => !search || contact.username?.toLowerCase().includes(search.toLowerCase()));
  const statusLabel = connection === 'online' ? 'Live' : connection === 'connecting' ? 'Connecting' : connection === 'reconnecting' ? 'Reconnecting' : 'Offline';

  useEffect(() => {
    if (newUsername.trim().length < 2) {
      setNewUsers([]);
      setNewSearchError('');
      return undefined;
    }
    let cancelled = false;
    setNewSearchError('');
    const timer = setTimeout(() => chatApi.searchUsers(newUsername.trim())
      .then((data) => { if (!cancelled) setNewUsers(data.users || []); })
      .catch((error) => {
        if (!cancelled) {
          setNewUsers([]);
          setNewSearchError(errorMessage(error, 'Member search is unavailable right now.'));
        }
      }), 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [newUsername]);

  const closeNewConversation = () => {
    setShowNew(false);
    setNewUsername('');
    setNewUsers([]);
    setNewError('');
    setNewSearchError('');
  };

  const openConversation = async (participantId) => {
    const normalizedId = String(participantId);
    const existing = conversationByPeer.get(normalizedId);
    if (existing) {
      closeNewConversation();
      navigate(`/messages/${existing.id}`);
      return;
    }
    setStartingUserId(normalizedId);
    try {
      const result = await chatApi.createConversation(normalizedId);
      await queryClient.invalidateQueries({ queryKey: ['conversations'] });
      closeNewConversation();
      navigate(`/messages/${result.conversation.id}`);
    } catch (error) {
      setNewError(errorMessage(error, 'Could not start this conversation.'));
    } finally {
      setStartingUserId('');
    }
  };

  return <section className={`messages-context ${mobile ? 'messages-context-mobile' : ''}`} aria-label="Messages navigation">
    <div className="messages-context-heading">
      <div>
        <h2>Messages</h2>
      </div>
      <button className="icon-button icon-button-accent" onClick={() => setShowNew(true)} aria-label="New conversation"><Plus size={18} /></button>
    </div>
    <label className="context-search">
      <Search size={16} aria-hidden="true" />
      <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search contacts" aria-label="Search contacts" />
    </label>
    <div className="chat-section-heading"><span>People <span className={`context-live ${connection}`}><Circle size={7} fill="currentColor" />{statusLabel}</span></span><span>{contacts.length || '—'}</span></div>
    <div className="conversation-list contact-list">
      {users.isLoading && [1, 2, 3, 4].map((item) => <ConversationSkeleton key={item} />)}
      {users.isError && <div className="chat-list-error"><Notice>{errorMessage(users.error, 'Could not load members.')}</Notice><button className="button button-ghost" onClick={() => users.refetch()}>Retry</button></div>}
      {!users.isLoading && !users.isError && filteredContacts.map((contact) => {
        const conversation = conversationByPeer.get(String(contact.id));
        const preview = conversation ? (conversation.lastMessageAt ? `Active ${relativeTime(conversation.lastMessageAt)}` : 'No messages yet') : 'Start a conversation';
        const isOnline = onlineUserIds.includes(String(contact.id));
        return <button type="button" key={contact.id} className={`conversation-item contact-item ${conversation?.id === conversationId ? 'active' : ''}`} disabled={startingUserId === String(contact.id)} onClick={() => openConversation(contact.id)}>
          <Avatar name={contact.username} size="md" online={isOnline} />
          <span className="conversation-copy"><strong>@{contact.username}</strong><span>{preview}</span></span>
          <ArrowUpRight size={15} className="contact-arrow" />
        </button>;
      })}
      {!users.isLoading && !users.isError && !filteredContacts.length && <p className="contact-empty">No other members found.</p>}
    </div>
    {showNew && <NewConversation username={newUsername} setUsername={setNewUsername} users={newUsers} onChoose={openConversation} error={newError} searchError={newSearchError} onClose={closeNewConversation} />}
  </section>;
}

function NewConversation({ username, setUsername, users, onChoose, error, searchError, onClose }) {
  const query = username.trim();
  const emptyCopy = query.length < 2 ? 'Type at least two characters to search for another member.' : searchError ? 'Check that the API gateway and chat service are running, then try again.' : 'No matching members found.';
  return <Modal title="Who’s on your mind?" eyebrow="Start a thread" onClose={onClose}>
    <div className="search-field compact"><Search size={17} /><input autoFocus value={username} onChange={(event) => setUsername(event.target.value)} placeholder="Search username" aria-label="Search username" /></div>
    {error && <Notice>{error}</Notice>}
    {searchError && <Notice>{searchError}</Notice>}
    <div className="user-results">{users.map((result) => <button type="button" key={result.id} className="user-result" onClick={() => onChoose(result.id)}><Avatar name={result.username} size="sm" /><span>@{result.username}</span><ArrowUpRight size={15} /></button>)}{!users.length && <p className="modal-empty">{emptyCopy}</p>}</div>
  </Modal>;
}
