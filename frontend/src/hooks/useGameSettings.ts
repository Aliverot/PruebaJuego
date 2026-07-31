import { useState, useEffect } from 'react';

export interface GameControls {
  up: string;
  down: string;
  left: string;
  right: string;
  reload: string;
  pause: string;
}

export interface GameSettings {
  volume: number;
  sensitivity: number;
  difficulty: 'easy' | 'normal' | 'hard';
  showEffects: boolean;
  controls: GameControls;
}

const DEFAULT_SETTINGS: GameSettings = {
  volume: 0.5,
  sensitivity: 1,
  difficulty: 'normal',
  showEffects: true,
  controls: {
    up: 'W',
    down: 'S',
    left: 'A',
    right: 'D',
    reload: 'R',
    pause: 'Escape'
  }
};

export function useGameSettings(): [GameSettings, (newSettings: Partial<GameSettings>) => void] {
  const [settings, setSettings] = useState<GameSettings>(() => {
    try {
      const stored = localStorage.getItem('sector_omega_settings');
      if (stored) {
        return { ...DEFAULT_SETTINGS, ...JSON.parse(stored) };
      }
    } catch (e) {
      console.error('Failed to load settings', e);
    }
    return DEFAULT_SETTINGS;
  });

  const updateSettings = (newSettings: Partial<GameSettings>) => {
    setSettings(prev => {
      const updated = { ...prev, ...newSettings };
      try {
        localStorage.setItem('sector_omega_settings', JSON.stringify(updated));
      } catch (e) {
        console.error('Failed to save settings', e);
      }
      return updated;
    });
  };

  return [settings, updateSettings];
}
