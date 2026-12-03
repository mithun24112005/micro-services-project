import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Compass, Home, LogOut, MessageCircle, PanelLeftClose, PanelLeftOpen, Settings, UserRound } from 'lucide-react';
import Brand from '../components/Brand';
import Avatar from '../components/Avatar';
import { authApi } from '../lib/api';
import { useAuthStore } from '../store/authStore';
import MessagesSidebar from '../features/chat/MessagesSidebar';

const links = [
  { to: '/home', label: 'Home', icon: Home },
  { to: '/explore', label: 'Explore', icon: Compass },
  { to: '/messages', label: 'Messages', icon: MessageCircle },
];

export default function AppShell() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, refreshToken, clearSession } = useAuthStore();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => localStorage.getItem('lattice.sidebar') === 'collapsed');
  const isMessagesRoute = location.pathname.startsWith('/messages');
  useEffect(() => { localStorage.setItem('lattice.sidebar', sidebarCollapsed ? 'collapsed' : 'open'); }, [sidebarCollapsed]);
  const signOut = async () => { try { await authApi.logout(refreshToken); } catch { /* local session still clears */ } clearSession(); navigate('/login'); };
  return <div className={`app-shell ${sidebarCollapsed ? 'sidebar-collapsed' : ''} ${isMessagesRoute ? 'messages-shell' : ''}`}>
    <aside className="sidebar"><div className="sidebar-top"><div className="sidebar-brand-row"><Brand /><button className="icon-button sidebar-toggle" onClick={() => setSidebarCollapsed(true)} aria-label="Hide sidebar" aria-expanded="true"><PanelLeftClose size={18} /></button></div><span className="workspace-label">Share notes and message directly.</span></div><nav className="primary-nav" aria-label="Primary navigation">
      {links.map(({ to, label, icon: Icon }) => <NavLink key={to} to={to} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}><Icon size={18} /><span>{label}</span>{label === 'Messages' && <span className="nav-pulse" />}</NavLink>)}
    </nav><div className="sidebar-rule" />{isMessagesRoute && <MessagesSidebar />}<div className="sidebar-rule sidebar-account-rule" /><nav className="secondary-nav"><NavLink to={`/profile/${user?.username || user?.id || 'me'}`} className="nav-link"><UserRound size={18} /><span>Your profile</span></NavLink><NavLink to="/settings" className="nav-link"><Settings size={18} /><span>Settings</span></NavLink></nav><div className="sidebar-bottom"><div className="user-chip"><Avatar name={user?.username || user?.id} size="sm" /><div><strong>{user?.username || 'Member'}</strong><span>{user?.id ? `${String(user.id).slice(0, 8)}...` : 'Signed in'}</span></div></div><button className="icon-button" onClick={signOut} aria-label="Log out"><LogOut size={17} /></button></div></aside>
    {sidebarCollapsed && <button className="icon-button sidebar-reopen" onClick={() => setSidebarCollapsed(false)} aria-label="Show sidebar" aria-expanded="false"><PanelLeftOpen size={18} /></button>}
    <main className="main-column"><Outlet /></main>
    <nav className="mobile-nav" aria-label="Mobile navigation">{links.map(({ to, label, icon: Icon }) => <NavLink key={to} to={to} className={({ isActive }) => `mobile-nav-link ${isActive ? 'active' : ''}`}><Icon size={19} /><span>{label}</span></NavLink>)}</nav>
  </div>;
}
