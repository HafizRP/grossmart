import React from 'react';
import { useTheme } from '@/Contexts/ThemeContext';
import { sound } from '@/Utils/sound';
import { Moon, Sun } from 'lucide-react';

export interface ThemeToggleProps {
  compact?: boolean;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({ compact = false }) => {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  const handleToggle = () => {
    sound.playClick();
    toggleTheme();
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-700 dark:text-slate-200 hover:bg-gray-50 dark:hover:bg-slate-700 text-xs font-medium transition-colors cursor-pointer"
      title={isDark ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}
      aria-label="Ubah tema tampilan"
    >
      {isDark ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-gray-500" />}
      {!compact && <span>{isDark ? 'Terang' : 'Gelap'}</span>}
    </button>
  );
};

export default ThemeToggle;
