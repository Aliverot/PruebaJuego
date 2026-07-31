import { useState, useEffect } from 'react';
import { MainMenuScreen } from './screens/MainMenuScreen';
import { AuthScreen } from './screens/AuthScreen';
import { GameScreen } from './screens/GameScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { LeaderboardScreen } from './screens/LeaderboardScreen';
import { HistoryScreen } from './screens/HistoryScreen';
import { useGameSettings } from './hooks/useGameSettings';
import { useNotification } from './hooks/useNotification';
import { getStoredUser, logout } from './services/api';

type ScreenState = 'menu' | 'auth' | 'game' | 'settings' | 'leaderboard' | 'history';

interface GameConfig {
  seed: string;
  isNewGame: boolean;
  savedState?: Record<string, unknown>;
}

export function App() {
  const [currentScreen, setCurrentScreen] = useState<ScreenState>('menu');
  const [user, setUser] = useState<{ id: number; username: string } | null>(null);
  const [gameConfig, setGameConfig] = useState<GameConfig | null>(null);
  const [settings, updateSettings] = useGameSettings();
  const { notification, showNotification } = useNotification();

  useEffect(() => {
    const storedUser = getStoredUser();
    if (storedUser) {
      setUser(storedUser);
    }
  }, []);

  const handleStartGame = (seed: string, isNewGame: boolean, savedState?: Record<string, unknown>) => {
    setGameConfig({ seed, isNewGame, savedState });
    setCurrentScreen('game');
  };

  const renderScreen = () => {
    switch (currentScreen) {
      case 'menu':
        return (
          <MainMenuScreen
            user={user}
            onNavigate={setCurrentScreen}
            onStartGame={handleStartGame}
            onLogout={() => {
              setUser(null);
              logout();
            }}
          />
        );
      case 'auth':
        return (
          <AuthScreen
            onBack={() => setCurrentScreen('menu')}
            onLogin={(u) => {
              setUser(u);
              setCurrentScreen('menu');
            }}
          />
        );
      case 'game':
        return (
          <GameScreen
            seed={gameConfig?.seed || String(Date.now())}
            difficulty={settings.difficulty}
            isLoadedGame={!gameConfig?.isNewGame}
            savedState={gameConfig?.savedState}
            user={user}
            settings={settings}
            onBackToMenu={() => setCurrentScreen('menu')}
            showNotification={showNotification}
          />
        );
      case 'settings':
        return (
          <SettingsScreen
            settings={settings}
            onUpdateSettings={updateSettings}
            onBack={() => setCurrentScreen('menu')}
          />
        );
      case 'leaderboard':
        return (
          <LeaderboardScreen
            onBack={() => setCurrentScreen('menu')}
          />
        );
      case 'history':
        return (
          <HistoryScreen
            user={user}
            onBack={() => setCurrentScreen('menu')}
            onWatchReplay={(id) => {
              console.log('Watch replay', id);
            }}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      {currentScreen !== 'game' && <div className="star-bg" />}

      {notification && (
        <div className={`notification ${notification.type}`}>
          {notification.message}
        </div>
      )}

      {renderScreen()}
    </div>
  );
}
