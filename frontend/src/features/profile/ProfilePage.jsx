import { ShieldCheck, UserRound } from 'lucide-react';
import Avatar from '../../components/Avatar';
import { EmptyState } from '../../components/States';
import { useAuthStore } from '../../store/authStore';
import { shortId } from '../../lib/format';

export default function ProfilePage() { const { user } = useAuthStore(); return <div className="page profile-page"><header className="page-header"><div><h1>Your profile</h1><p className="page-subtitle">Your username and account ID.</p></div></header><section className="profile-hero surface"><div className="profile-orbit"><Avatar name={user?.username || user?.id} size="xl" /></div><div><p className="eyebrow">Current identity</p><h2>{user?.username ? `@${user.username}` : 'Member'}</h2><p className="muted">Member ID: {shortId(user?.id)}</p></div><span className="profile-badge"><ShieldCheck size={15} /> Session active</span></section><EmptyState icon={UserRound} eyebrow="Available profile data" title="More profile fields are not available.">The identity service returns only your username and ID. Biography, avatars, follower counts, and editing are not available in this version.</EmptyState></div>; }
