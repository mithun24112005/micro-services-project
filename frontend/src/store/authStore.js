import { create } from 'zustand';

const accessKey = 'lattice.accessToken';
const refreshKey = 'lattice.refreshToken';
const userKey = 'lattice.user';

const readJson = (storage, key) => {
  try { return JSON.parse(storage.getItem(key) || 'null'); } catch { return null; }
};

const decodeTokenUser = (token) => {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return { id: payload.id, username: payload.username || null };
  } catch { return null; }
};

export const useAuthStore = create((set) => ({
  accessToken: sessionStorage.getItem(accessKey),
  refreshToken: localStorage.getItem(refreshKey),
  user: readJson(localStorage, userKey),
  isBootstrapping: true,
  setSession: ({ accessToken, refreshToken, user }) => {
    const resolvedUser = user || decodeTokenUser(accessToken);
    sessionStorage.setItem(accessKey, accessToken);
    localStorage.setItem(refreshKey, refreshToken);
    if (resolvedUser) localStorage.setItem(userKey, JSON.stringify(resolvedUser));
    set({ accessToken, refreshToken, user: resolvedUser });
  },
  setAccessToken: (accessToken) => {
    sessionStorage.setItem(accessKey, accessToken);
    set({ accessToken, user: decodeTokenUser(accessToken) || undefined });
  },
  setBootstrapping: (isBootstrapping) => set({ isBootstrapping }),
  clearSession: () => {
    sessionStorage.removeItem(accessKey);
    localStorage.removeItem(refreshKey);
    localStorage.removeItem(userKey);
    set({ accessToken: null, refreshToken: null, user: null });
  },
}));

export const tokenStorageKeys = { accessKey, refreshKey };
