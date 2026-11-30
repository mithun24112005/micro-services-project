import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, ChevronDown, LoaderCircle, Send, UsersRound, Wifi } from 'lucide-react';
import { io } from 'socket.io-client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import Avatar from '../../components/Avatar';
import Notice from '../../components/Notice';
import { EmptyState, MessageSkeleton, Spinner } from '../../components/States';
import MessagesSidebar from './MessagesSidebar';
import { CHAT_SOCKET_URL, chatApi, encodeCursor } from '../../lib/api';
import { errorMessage, fullTime } from '../../lib/format';
import { useAuthStore } from '../../store/authStore';
import { useChatStore } from '../../store/chatStore';

const newId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);

export default function MessagesPage() {
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { accessToken, user } = useAuthStore();
  const {
    connection,
    socketError,
    setConnection,
    setSocketError,
    setHistory,
    mergeMessages,
    addPending,
    clearPending,
    markFailed,
    clearFailed,
    messagesByConversation,
    pendingByConversation,
    failedByConversation,
    cursorsByConversation,
    onlineUserIds,
    setOnlineUserIds,
    updateOnlineUser,
  } = useChatStore();
  const [compose, setCompose] = useState('');
  const [socket, setSocket] = useState(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [olderLoading, setOlderLoading] = useState(false);
  const conversations = useQuery({
    queryKey: ['conversations'],
    queryFn: chatApi.conversations,
    refetchInterval: 15_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });
  const list = conversations.data?.conversations || [];
  const active = list.find((item) => item.id === conversationId);
  const messages = messagesByConversation[conversationId] || [];
  const pending = pendingByConversation[conversationId] || [];
  const failed = failedByConversation[conversationId] || [];
  const peer = active?.participants?.find((participant) => String(participant.id) !== String(user?.id));
  const peerOnline = onlineUserIds.includes(String(peer?.id));
  const scrollRef = useRef(null);
  const stickToBottomRef = useRef(true);

  useEffect(() => {
    if (!accessToken) return undefined;
    const instance = io(CHAT_SOCKET_URL, {
      auth: { token: accessToken },
      transports: ['websocket'],
      reconnection: true,
      reconnectionAttempts: Infinity,
    });
    setSocket(instance);
    setConnection('connecting');
    instance.on('connect', async () => {
      setConnection('online');
      setSocketError(null);
      const state = useChatStore.getState();
      const known = Object.entries(state.lastSequenceByConversation)
        .filter(([, sequence]) => sequence > 0)
        .map(([id, sequence]) => ({ conversationId: id, cursor: encodeCursor(id, sequence) }));
      if (known.length) {
        try {
          const result = await chatApi.sync(known);
          result.conversations?.forEach((item) => mergeMessages(item.conversationId, item.messages || []));
        } catch (error) {
          setSocketError(errorMessage(error, 'Sync could not complete.'));
        }
      }
    });
    instance.on('presence:snapshot', (ids) => setOnlineUserIds(ids || []));
    instance.on('presence:update', (presence) => updateOnlineUser(presence.userId, presence.online));
    instance.on('disconnect', () => setConnection('reconnecting'));
    instance.on('connect_error', (error) => {
      setConnection('offline');
      setSocketError(error.message === 'AUTH_TOKEN_EXPIRED' ? 'Your session expired. Please sign in again.' : 'Live connection unavailable.');
    });
    instance.on('message:new', (message) => {
      mergeMessages(String(message.conversationId), [message]);
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
    });
    instance.on('error', (error) => setSocketError(error.message || 'The chat service returned an error.'));
    return () => {
      instance.disconnect();
      setSocket(null);
      setConnection('offline');
      setOnlineUserIds([]);
    };
  }, [accessToken]);

  useEffect(() => {
    if (!conversationId) return undefined;
    let cancelled = false;
    if (!messages.length) {
      setHistoryLoading(true);
      chatApi.messages(conversationId, { direction: 'older', limit: 50 })
        .then((result) => { if (!cancelled) setHistory(conversationId, result.messages || [], result.nextCursor); })
        .catch((error) => { if (!cancelled) setSocketError(errorMessage(error, 'Could not load conversation history.')); })
        .finally(() => { if (!cancelled) setHistoryLoading(false); });
    }
    socket?.emit('conversation:subscribe', { conversationId });
    return () => {
      cancelled = true;
      socket?.emit('conversation:unsubscribe', { conversationId });
    };
  }, [conversationId, socket]);

  useEffect(() => {
    const scrollContainer = scrollRef.current;
    if (scrollContainer && stickToBottomRef.current) scrollContainer.scrollTop = scrollContainer.scrollHeight;
  }, [messages.length, pending.length, failed.length]);

  const send = (nextBody = compose.trim(), clientMessageId = newId()) => {
    const body = nextBody.trim();
    if (!body || !conversationId || !socket || connection !== 'online') return;
    const optimistic = { id: `local-${clientMessageId}`, conversationId, senderId: user.id, clientMessageId, body, createdAt: new Date().toISOString(), pending: true };
    clearFailed(conversationId, clientMessageId);
    addPending(conversationId, optimistic);
    if (body === compose.trim()) setCompose('');
    socket.emit('message:send', { conversationId, clientMessageId, body }, (ack) => {
      clearPending(conversationId, clientMessageId);
      if (!ack?.success) {
        markFailed(conversationId, optimistic);
        setSocketError(ack?.error?.message || 'Message was not sent.');
        return;
      }
      if (ack.message) mergeMessages(conversationId, [ack.message]);
    });
  };

  const loadOlder = async () => {
    const cursor = cursorsByConversation[conversationId];
    const scrollContainer = scrollRef.current;
    if (!cursor || olderLoading || !scrollContainer) return;
    const previousOffset = scrollContainer.scrollHeight - scrollContainer.scrollTop;
    setOlderLoading(true);
    try {
      const result = await chatApi.messages(conversationId, { direction: 'older', cursor, limit: 50 });
      useChatStore.getState().prependMessages(conversationId, result.messages || [], result.nextCursor);
      requestAnimationFrame(() => {
        if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight - previousOffset;
      });
    } catch (error) {
      setSocketError(errorMessage(error, 'Could not load earlier messages.'));
    } finally {
      setOlderLoading(false);
    }
  };

  const handleScroll = () => {
    const scrollContainer = scrollRef.current;
    if (!scrollContainer) return;
    stickToBottomRef.current = scrollContainer.scrollHeight - scrollContainer.scrollTop - scrollContainer.clientHeight < 80;
  };

  const statusLabel = connection === 'online' ? 'Live' : connection === 'connecting' ? 'Connecting' : connection === 'reconnecting' ? 'Reconnecting' : 'Offline';

  return <div className={`messages-page ${conversationId ? 'has-active-conversation' : ''}`}>
    <div className="messages-mobile-inbox"><MessagesSidebar mobile /></div>
    <section className={`conversation-panel ${conversationId ? 'open' : ''}`}>
      {active ? <>
        <header className="conversation-header">
          <button className="mobile-back icon-button" onClick={() => navigate('/messages')} aria-label="Back to inbox"><ArrowLeft size={18} /></button>
          <Avatar name={peer?.username || peer?.id} size="md" online={peerOnline} />
          <div><strong>{peer?.username || 'Unknown member'}</strong><span>{peerOnline ? 'Online' : connection === 'online' ? 'Offline' : 'Waiting for connection'}</span></div>
          <span className="conversation-header-status"><Wifi size={15} /> {statusLabel}</span>
        </header>
        {socketError && <Notice>{socketError}</Notice>}
        <div ref={scrollRef} className="message-scroll" onScroll={handleScroll}>
          <button className="load-older" onClick={loadOlder} disabled={!cursorsByConversation[conversationId] || olderLoading}>{olderLoading ? <Spinner label="Loading earlier messages" /> : <><ChevronDown size={15} /> Load earlier</>}</button>
          {historyLoading ? <div className="message-skeletons" aria-busy="true" aria-label="Loading messages"><MessageSkeleton /><MessageSkeleton own /><MessageSkeleton /></div> : <>{messages.map((message) => <MessageBubble key={message.id || message.clientMessageId} message={message} own={String(message.senderId) === String(user.id)} />)}{pending.map((message) => <MessageBubble key={message.id} message={message} own pending />)}{failed.map((message) => <MessageBubble key={`failed-${message.clientMessageId}`} message={message} own failed onRetry={() => send(message.body, message.clientMessageId)} />)}</>}
        </div>
        <form className="message-composer" onSubmit={(event) => { event.preventDefault(); send(); }}>
          <textarea value={compose} onChange={(event) => setCompose(event.target.value)} maxLength={4000} placeholder={connection === 'online' ? 'Write a message…' : 'Reconnecting to chat…'} disabled={connection !== 'online'} aria-label="Message" onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); send(); } }} />
          <button className="send-button" disabled={!compose.trim() || connection !== 'online'} aria-label="Send message"><Send size={17} /></button>
          <small>Enter to send · Shift + Enter for a new line</small>
        </form>
      </> : <EmptyState icon={UsersRound} eyebrow="A quieter kind of social" title="Choose someone to start chatting.">Pick a member from the sidebar. A direct conversation is created only when you choose to start one.</EmptyState>}
    </section>
  </div>;
}

function MessageBubble({ message, own, pending = false, failed = false, onRetry }) {
  return <div className={`message-row ${own ? 'own' : ''}`}><div className={`message-bubble ${failed ? 'message-failed' : ''}`}><p>{message.body}</p><span>{failed ? <><span>Not sent</span><button type="button" className="message-retry" onClick={onRetry}>Retry</button></> : pending ? <><LoaderCircle size={12} className="spinner" /> sending</> : <><Check size={12} /> {fullTime(message.createdAt)}</>}</span></div></div>;
}

