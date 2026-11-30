import { create } from 'zustand';

const storageKey = 'lattice.theme';
const getInitialTheme = () => localStorage.getItem(storageKey) || 'system';

export const applyTheme = (theme) => {
  const resolved = theme === 'system'
    ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
    : theme;
  document.documentElement.dataset.theme = resolved;
  document.documentElement.dataset.themePreference = theme;
};

export const useThemeStore = create((set) => ({
  theme: getInitialTheme(),
  setTheme: (theme) => {
    localStorage.setItem(storageKey, theme);
    applyTheme(theme);
    set({ theme });
  },
}));
