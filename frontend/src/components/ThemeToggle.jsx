import { Monitor, Moon, Sun } from 'lucide-react';
import { useThemeStore } from '../store/themeStore';

const options = [
  { value: 'light', label: 'Light appearance', Icon: Sun },
  { value: 'dark', label: 'Dark appearance', Icon: Moon },
  { value: 'system', label: 'Use system appearance', Icon: Monitor },
];

export default function ThemeToggle() {
  const { theme, setTheme } = useThemeStore();
  return <div className="theme-toggle" role="group" aria-label="Appearance">
    {options.map(({ value, label, Icon }) => <button key={value} className={`theme-choice ${theme === value ? 'selected' : ''}`} onClick={() => setTheme(value)} aria-label={label} aria-pressed={theme === value}><Icon size={15} /></button>)}
  </div>;
}
