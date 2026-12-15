import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { ThemeMode } from '../types';
import { storageService } from '../services/storageService';

export function useTheme() {
  const [theme, setTheme] = useState<ThemeMode>(() => storageService.getTheme());

  useEffect(() => {
    storageService.setTheme(theme);

    if (Capacitor.isNativePlatform()) {
      StatusBar.setStyle({
        style: theme === 'dark' ? Style.Dark : Style.Light,
      }).catch(() => {});
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  return { theme, toggleTheme };
}
