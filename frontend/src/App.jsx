import { useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { API_BASE_URL } from './lib/api';
import { useAuthStore } from './store/authStore';
import ProtectedRoute from './layout/ProtectedRoute';
import AppShell from './layout/AppShell';
import AuthPage from './features/auth/AuthPage';
import FeedPage from './features/feed/FeedPage';
import ExplorePage from './features/explore/ExplorePage';
import MessagesPage from './features/chat/MessagesPage';
import ProfilePage from './features/profile/ProfilePage';
import SettingsPage from './features/settings/SettingsPage';
import { applyTheme, useThemeStore } from './store/themeStore';

export default function App() {
  const { accessToken, refreshToken, setSession, setBootstrapping, clearSession } = useAuthStore();
  const theme = useThemeStore((state) => state.theme);
  useEffect(() => { applyTheme(theme); }, [theme]);
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => { if (useThemeStore.getState().theme === 'system') applyTheme('system'); };
    media.addEventListener?.('change', onChange);
    return () => media.removeEventListener?.('change', onChange);
  }, []);
  useEffect(() => {
    if (accessToken || !refreshToken) { setBootstrapping(false); return undefined; }
    fetch(`${API_BASE_URL}/auth/refresh-token`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken }) })
      .then((response) => response.ok ? response.json() : Promise.reject(new Error('Session expired')))
      .then((data) => setSession({ accessToken: data.accessToken, refreshToken: data.refreshToken }))
      .catch(clearSession)
      .finally(() => setBootstrapping(false));
    return undefined;
  }, []);
  return <Routes>
    <Route path="/login" element={<AuthPage mode="login" />} />
    <Route path="/register" element={<AuthPage mode="register" />} />
    <Route element={<ProtectedRoute />}><Route element={<AppShell />}>
      <Route path="/home" element={<FeedPage />} />
      <Route path="/explore" element={<ExplorePage />} />
      <Route path="/messages" element={<MessagesPage />} />
      <Route path="/messages/:conversationId" element={<MessagesPage />} />
      <Route path="/profile/:username" element={<ProfilePage />} />
      <Route path="/settings" element={<SettingsPage />} />
    </Route></Route>
    <Route path="*" element={<Navigate to="/home" replace />} />
  </Routes>;
}
