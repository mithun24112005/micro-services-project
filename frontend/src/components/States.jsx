import { LoaderCircle, Sparkles } from 'lucide-react';

export function Spinner({ label = 'Loading' }) { return <span className="spinner-wrap"><LoaderCircle className="spinner" size={18} />{label}</span>; }

export function Skeleton({ className = '' }) { return <span className={`skeleton ${className}`} aria-hidden="true" />; }

export function PostSkeleton() {
  return <article className="post-skeleton" aria-hidden="true"><div className="post-skeleton-head"><Skeleton className="skeleton-avatar" /><div><Skeleton className="skeleton-line skeleton-line-name" /><Skeleton className="skeleton-line skeleton-line-meta" /></div></div><Skeleton className="skeleton-line skeleton-line-copy" /><Skeleton className="skeleton-line skeleton-line-copy skeleton-line-copy-short" /><Skeleton className="skeleton-media" /></article>;
}

export function ConversationSkeleton() {
  return <div className="conversation-skeleton" aria-hidden="true"><Skeleton className="skeleton-avatar" /><div><Skeleton className="skeleton-line skeleton-line-name" /><Skeleton className="skeleton-line skeleton-line-meta" /></div></div>;
}

export function MessageSkeleton({ own = false }) {
  return <div className={`message-skeleton ${own ? 'own' : ''}`} aria-hidden="true"><Skeleton className="skeleton-message" /></div>;
}

export function EmptyState({ icon: Icon = Sparkles, eyebrow = 'Nothing here yet', title, children, action }) {
  return <div className="empty-state"><span className="empty-icon"><Icon size={22} /></span><p className="eyebrow">{eyebrow}</p><h3>{title}</h3>{children && <p className="muted">{children}</p>}{action}</div>;
}
