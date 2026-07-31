import { useState } from 'react';
import { logout, loadGame } from '../services/api';

interface MainMenuScreenProps {
  user: { id: number; username: string } | null;
  onNavigate: (screen: 'auth' | 'settings' | 'leaderboard' | 'history') => void;
  onStartGame: (seed: string, isNewGame: boolean, savedState?: Record<string, unknown>) => void;
  onLogout: () => void;
}

export function MainMenuScreen({ user, onNavigate, onStartGame, onLogout }: MainMenuScreenProps) {
  const [seed, setSeed] = useState(() => Math.random().toString(36).substring(2, 10));

  const handleRandomize = () => {
    setSeed(Math.random().toString(36).substring(2, 10));
  };

  const handleContinue = async () => {
    if (!user) return;
    try {
      const save = await loadGame();
      if (save) {
        onStartGame(
          (save.seed as string) || seed,
          false,
          save
        );
      }
    } catch (e) {
      console.error('Failed to load save:', e);
    }
  };

  return (
    <div className="screen screen-bg">
      <div className="menu-container animate-fade-in">
        <div className="menu-title">
          <h1>SECTOR OMEGA</h1>
          <div className="subtitle">SPACE STATION ROGUELIKE</div>
        </div>

        {user && (
          <div className="text-dim text-mono" style={{ fontSize: '0.8rem' }}>
            Operative: <span className="text-primary">{user.username}</span>
          </div>
        )}

        <div className="seed-section">
          <label className="input-label">SECTOR SEED</label>
          <div className="seed-row">
            <input
              id="seed-input"
              type="text"
              className="input-field"
              value={seed}
              onChange={(e) => setSeed(e.target.value)}
              placeholder="Enter seed..."
            />
            <button className="btn btn-sm" onClick={handleRandomize}>🎲</button>
          </div>
        </div>

        <div className="menu-buttons">
          <button id="btn-new-game" className="btn btn-primary btn-lg" onClick={() => onStartGame(seed, true)}>
            NEW MISSION
          </button>
          {user && (
            <button id="btn-continue" className="btn btn-accent" onClick={handleContinue}>
              CONTINUE
            </button>
          )}
          <button id="btn-leaderboard" className="btn btn-ghost" onClick={() => onNavigate('leaderboard')}>
            LEADERBOARD
          </button>
          <button id="btn-settings" className="btn btn-ghost" onClick={() => onNavigate('settings')}>
            SETTINGS
          </button>
          {user ? (
            <>
              <button id="btn-history" className="btn btn-ghost" onClick={() => onNavigate('history')}>
                HISTORY
              </button>
              <button id="btn-logout" className="btn btn-ghost" onClick={() => { logout(); onLogout(); }}>
                LOGOUT
              </button>
            </>
          ) : (
            <button id="btn-login" className="btn btn-secondary" onClick={() => onNavigate('auth')}>
              LOGIN / REGISTER
            </button>
          )}
        </div>

        <div className="menu-footer">
          SECTOR OMEGA v1.0.0
        </div>
      </div>
    </div>
  );
}
