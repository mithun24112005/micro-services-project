import { useState } from 'react';
import { ArrowDown, RefreshCw } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import Composer from './Composer';
import PostCard from './PostCard';
import Notice from '../../components/Notice';
import { EmptyState, PostSkeleton, Spinner } from '../../components/States';
import { mediaApi, postsApi } from '../../lib/api';
import { errorMessage, todayLabel } from '../../lib/format';

export default function FeedPage() {
  const [page, setPage] = useState(1);
  const feed = useQuery({ queryKey: ['posts', page], queryFn: () => postsApi.list(page, 10) });
  const media = useQuery({ queryKey: ['media'], queryFn: mediaApi.list });
  const result = feed.data?.posts;
  const posts = result?.posts || [];
  const mediaMap = Object.fromEntries((media.data?.media || []).map((item) => [String(item._id), item]));
  return <div className="page page-feed"><header className="page-header"><div><h1>Your field notes</h1><p className="page-subtitle">{todayLabel()} · Small signals from the people you follow.</p></div><button className={`icon-button refresh-button ${feed.isFetching ? 'is-loading' : ''}`} onClick={() => { feed.refetch(); media.refetch(); }} disabled={feed.isFetching || media.isFetching} aria-label="Refresh feed"><RefreshCw size={18} /></button></header><Composer />{feed.isLoading ? <div className="feed-skeletons" aria-busy="true" aria-label="Loading feed"><PostSkeleton /><PostSkeleton /><PostSkeleton /></div> : feed.isError ? <Notice>{errorMessage(feed.error, 'The feed is unavailable right now.')}</Notice> : posts.length === 0 ? <EmptyState title="The first note is yours." action={<button className="button button-secondary" onClick={() => document.querySelector('.composer textarea')?.focus()}>Write something</button>}>There are no posts on this page yet. Start a thread or come back when the network has something new.</EmptyState> : <><div className="feed-list">{posts.map((post) => <PostCard key={post._id} post={post} mediaMap={mediaMap} />)}</div><div className="pagination"><button className="button button-ghost" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button><span>Page {result.currentPage} of {result.totalPages || 1}</span><button className="button button-ghost" disabled={page >= result.totalPages} onClick={() => setPage((value) => value + 1)}>Next <ArrowDown size={15} className="rotate-270" /></button></div></>}</div>;
}
