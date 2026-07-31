import type { GameSettings } from '../hooks/useGameSettings';

interface SettingsScreenProps {
  settings: GameSettings;
  onUpdateSettings: (s: Partial<GameSettings>) => void;
  onBack: () => void;
}

export function SettingsScreen({ settings, onUpdateSettings, onBack }: SettingsScreenProps) {
  return (
    <div className="screen screen-bg">
      <div className="panel animate-fade-in" style={{ width: '90%', maxWidth: '600px' }}>
        <h1 className="heading-display" style={{ marginBottom: '1.5rem' }}>SETTINGS</h1>

        <div className="setting-row">
          <label className="setting-label">VOLUME</label>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <input
              id="setting-volume"
              type="range"
              className="setting-control"
              min="0" max="1" step="0.1"
              value={settings.volume}
              onChange={(e) => onUpdateSettings({ volume: parseFloat(e.target.value) })}
            />
            <span className="text-mono text-dim">{Math.round(settings.volume * 100)}%</span>
          </div>
        </div>

        <div className="setting-row">
          <label className="setting-label">DIFFICULTY</label>
          <select
            id="setting-difficulty"
            className="setting-control"
            value={settings.difficulty}
            onChange={(e) => onUpdateSettings({ difficulty: e.target.value as 'easy' | 'normal' | 'hard' })}
          >
            <option value="easy">EASY</option>
            <option value="normal">NORMAL</option>
            <option value="hard">HARD</option>
          </select>
        </div>

        <div className="setting-row">
          <label className="setting-label">SOUND EFFECTS</label>
          <input
            id="setting-effects"
            type="checkbox"
            className="setting-control"
            checked={settings.showEffects}
            onChange={(e) => onUpdateSettings({ showEffects: e.target.checked })}
          />
        </div>

        <div style={{ marginTop: '1.5rem', paddingTop: '1rem', borderTop: '1px solid rgba(255,255,255,0.1)' }}>
          <h2 style={{ fontSize: '1rem', marginBottom: '0.75rem', color: 'var(--color-primary)' }}>CONTROLS</h2>
          <div className="text-mono text-dim" style={{ fontSize: '0.85rem', lineHeight: '1.8' }}>
            <div><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> — Movement</div>
            <div><kbd>Mouse</kbd> — Aim</div>
            <div><kbd>Left Click</kbd> — Shoot</div>
            <div><kbd>R</kbd> — Reload</div>
            <div><kbd>ESC</kbd> — Pause</div>
          </div>
        </div>

        <div className="menu-buttons" style={{ marginTop: '1.5rem' }}>
          <button id="btn-settings-back" className="btn btn-ghost" onClick={onBack}>BACK</button>
        </div>
      </div>
    </div>
  );
}
