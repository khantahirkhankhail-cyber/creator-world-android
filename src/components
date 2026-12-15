import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { ThemeMode } from '../types';

interface ThemeToggleProps {
  theme: ThemeMode;
  onToggle: () => void;
}

export default function ThemeToggle({ theme, onToggle }: ThemeToggleProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label="Toggle light and dark theme"
      className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-rose-200/80 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-slate-700 dark:text-amber-300 shadow-xs hover:scale-105 active:scale-95 transition"
    >
      {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
    </button>
  );
}
