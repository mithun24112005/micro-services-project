import { useEffect, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import PostCard from '../feed/PostCard';
import Notice from '../../components/Notice';
import { EmptyState, Spinner } from '../../components/States';
import { searchApi } from '../../lib/api';
import { errorMessage } from '../../lib/format';

export default function ExplorePage() {
  const [value, setValue] = useState('');
  const [query, setQuery] = useState('');
  const inputRef = useRef(null);
  useEffect(() => { const timer = setTimeout(() => setQuery(value.trim()), 350); return () => clearTimeout(timer); }, [value]);
  useEffect(() => { const onKeyDown = (event) => { if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); inputRef.current?.focus(); } }; window.addEventListener('keydown', onKeyDown); return () => window.removeEventListener('keydown', onKeyDown); }, []);
  const results = useQuery({ queryKey: ['search', query], queryFn: () => searchApi.posts(query), enabled: query.length > 1 });
  const posts = results.data?.data || [];
  return <div className="page page-explore"><header className="page-header"><div><h1>Find a thread.</h1><p className="page-subtitle">Search the ideas already in motion.</p></div></header><div className="search-field"><Search size={19} /><input ref={inputRef} value={value} onChange={(event) => setValue(event.target.value)} placeholder="Search posts by phrase" aria-label="Search posts" /><span className="search-hint">⌘K / Ctrl K</span>{value && <button className="icon-button" onClick={() => { setValue(''); inputRef.current?.focus(); }} aria-label="Clear search"><X size={16} /></button>}</div>{query.length < 2 ? <EmptyState title="Start with a phrase." eyebrow="Search the archive">Try a word or two from a post you want to revisit.</EmptyState> : results.isLoading ? <div className="loading-block"><Spinner label="Searching the archive" /></div> : results.isError ? <Notice>{errorMessage(results.error, 'Search is unavailable right now.')}</Notice> : posts.length === 0 ? <EmptyState title="No notes match that yet." eyebrow="No results">Try a shorter phrase or a different spelling.</EmptyState> : <div className="feed-list search-results">{posts.map((post) => <PostCard key={post._id} post={{ ...post, content: post.content || 'Indexed post without content' }} />)}</div>}</div>;
}
