import { useState, useEffect } from 'react';
import { MainMenuScreen } from './screens/MainMenuScreen';
import { AuthScreen } from './screens/AuthScreen';
import { GameScreen } from './screens/GameScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { LeaderboardScreen } from './screens/LeaderboardScreen';
import { HistoryScreen } from './screens/HistoryScreen';
import { useGameSettings } from './hooks/useGameSettings';
import { useNotification } from './hooks/useNotification';
import { getStoredUser, logout, getReplay } from './services/api';
import type { ReplayFrame } from './game/systems/ReplaySystem';
import type { UpgradeType } from './game/systems/UpgradeSystem';

type ScreenState = 'menu' | 'auth' | 'game' | 'settings' | 'leaderboard' | 'history';

interface GameConfig {
  seed: string;
  isNewGame: boolean;
  savedState?: Record<string, unknown>;
  isReplayMode?: boolean;
  replayFrames?: ReplayFrame[];
  replayUpgrades?: UpgradeType[];
  replayDifficulty?: 'easy' | 'normal' | 'hard';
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
    setGameConfig({ seed, isNewGame, savedState, isReplayMode: false });
    setCurrentScreen('game');
  };

  const handleWatchReplay = async (replayId: number) => {
    try {
      const replay = await getReplay(replayId);
      let frames: ReplayFrame[] = [];
      let upgrades: UpgradeType[] = [];
      try {
        frames = typeof replay.actions === 'string' ? JSON.parse(replay.actions) : (replay.actions || []);
      } catch {
        frames = [];
      }
      try {
        upgrades = typeof replay.upgrades === 'string' ? JSON.parse(replay.upgrades) : (replay.upgrades || []);
      } catch {
        upgrades = [];
      }

      setGameConfig({
        seed: (replay.seed as string) || 'REPLAY-SEED',
        isNewGame: false,
        isReplayMode: true,
        replayFrames: frames,
        replayUpgrades: upgrades,
        replayDifficulty: (replay.difficulty as any) || 'normal',
      });
      setCurrentScreen('game');
    } catch {
      showNotification('error', 'Failed to load replay');
    }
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
            difficulty={gameConfig?.replayDifficulty || settings.difficulty}
            isLoadedGame={!gameConfig?.isNewGame}
            savedState={gameConfig?.savedState}
            isReplayMode={!!gameConfig?.isReplayMode}
            replayFrames={gameConfig?.replayFrames}
            replayUpgrades={gameConfig?.replayUpgrades}
            user={user}
            settings={settings}
            onBackToMenu={() => setCurrentScreen(gameConfig?.isReplayMode ? 'history' : 'menu')}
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
            onWatchReplay={handleWatchReplay}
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
