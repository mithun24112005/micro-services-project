import { useEffect, useRef, useState } from 'react';
import { MoreHorizontal, Trash2 } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Avatar from '../../components/Avatar';
import Notice from '../../components/Notice';
import { postsApi } from '../../lib/api';
import { errorMessage, fullTime, shortId } from '../../lib/format';
import { useAuthStore } from '../../store/authStore';

export default function PostCard({ post, mediaMap = {} }) {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const [error, setError] = useState('');
  const menuRef = useRef(null);
  const postId = post._id || post.postId;
  const ownerId = post.user?._id || post.user || post.userId;
  const owned = ownerId && user?.id && String(ownerId) === String(user.id);
  const remove = useMutation({ mutationFn: () => postsApi.remove(postId), onSuccess: () => queryClient.invalidateQueries({ queryKey: ['posts'] }), onError: (err) => setError(errorMessage(err, 'Could not remove this post.')) });
  useEffect(() => { if (!menuOpen) return undefined; const close = (event) => { if (!menuRef.current?.contains(event.target)) setMenuOpen(false); }; const onKeyDown = (event) => { if (event.key === 'Escape') setMenuOpen(false); }; document.addEventListener('pointerdown', close); document.addEventListener('keydown', onKeyDown); return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', onKeyDown); }; }, [menuOpen]);
  const media = (post.mediaIds || []).map((id) => mediaMap[String(id)]).filter(Boolean);
  return <article className="post-card surface"><header className="post-header"><Avatar name={post.username || ownerId} /><div className="post-meta"><strong>{post.username || shortId(ownerId)}</strong><span title={fullTime(post.createdAt)}>{fullTime(post.createdAt)}</span></div>{owned && <div ref={menuRef} className="post-menu"><button className="icon-button" onClick={() => setMenuOpen((value) => !value)} aria-label="Post options" aria-haspopup="menu" aria-expanded={menuOpen}><MoreHorizontal size={19} /></button>{menuOpen && <div className="menu-popover" role="menu"><button role="menuitem" onClick={() => { setMenuOpen(false); remove.mutate(); }} disabled={remove.isPending}><Trash2 size={15} /> {remove.isPending ? 'Removing...' : 'Remove post'}</button></div>}</div>}</header><p className="post-content">{post.content}</p>{error && <Notice onDismiss={() => setError('')}>{error}</Notice>}{media.length > 0 ? <div className={`post-media-grid media-count-${Math.min(media.length, 2)}`}>{media.map((item) => <img key={item._id} src={item.url} alt={item.originalName || 'Post media'} loading="lazy" decoding="async" />)}</div> : post.mediaIds?.length > 0 && <div className="media-placeholder"><span>Media unavailable</span><small>Media record {shortId(post.mediaIds[0])} is not available in the media index.</small></div>}<footer className="post-footer"><span className="post-label">Original post</span><span className="post-sequence">{String(postId).slice(-6)}</span></footer></article>;
}
