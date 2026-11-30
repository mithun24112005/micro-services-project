import { ShieldCheck, UserRound } from 'lucide-react';
import Avatar from '../../components/Avatar';
import { EmptyState } from '../../components/States';
import { useAuthStore } from '../../store/authStore';
import { shortId } from '../../lib/format';

export default function ProfilePage() { const { user } = useAuthStore(); return <div className="page profile-page"><header className="page-header"><div><h1>Your profile</h1><p className="page-subtitle">A small, honest surface for who you are here.</p></div></header><section className="profile-hero surface"><div className="profile-orbit"><Avatar name={user?.username || user?.id} size="xl" /></div><div><p className="eyebrow">Current identity</p><h2>{user?.username ? `@${user.username}` : 'Member'}</h2><p className="muted">Member ID · {shortId(user?.id)}</p></div><span className="profile-badge"><ShieldCheck size={15} /> verified session</span></section><EmptyState icon={UserRound} eyebrow="Profile data boundary" title="Your profile is intentionally simple for now." >The identity service currently exposes only your username and ID. Biography, avatars, follower counts, and profile editing are documented as future backend work.</EmptyState></div>; }
