import { useEffect, useRef, useState, useCallback } from 'react';
import { Game } from '../game/core/Game';
import { registerTestHooks, unregisterTestHooks } from '../utils/testHooks';
import type { GameSettings } from '../hooks/useGameSettings';
import { saveGame, submitScore } from '../services/api';
import type { UpgradeType } from '../game/systems/UpgradeSystem';
import { UPGRADE_DEFS } from '../game/systems/UpgradeSystem';
import type { ReplayFrame } from '../game/systems/ReplaySystem';

interface GameScreenProps {
  seed: string;
  difficulty: 'easy' | 'normal' | 'hard';
  isLoadedGame: boolean;
  savedState?: Record<string, unknown>;
  isReplayMode?: boolean;
  replayFrames?: ReplayFrame[];
  replayUpgrades?: UpgradeType[];
  user: { id: number; username: string } | null;
  settings: GameSettings;
  onBackToMenu: () => void;
  showNotification: (type: 'success' | 'error', msg: string) => void;
}

interface GameStats {
  health: number;
  maxHealth: number;
  ammo: number;
  maxAmmo: number;
  isReloading: boolean;
  score: number;
  level: number;
  time: number;
  enemiesKilled: number;
  upgrades: UpgradeType[];
  currentFrame: number;
  maxFrame: number;
}

type ScreenState = 'playing' | 'paused' | 'upgradeSelection' | 'victory' | 'defeat';

export function GameScreen({
  seed, difficulty, isLoadedGame, savedState, isReplayMode = false, replayFrames = [], replayUpgrades = [], user, settings, onBackToMenu, showNotification
}: GameScreenProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<Game | null>(null);
  const [screenState, setScreenState] = useState<ScreenState>('playing');
  const [isReplayPaused, setIsReplayPaused] = useState(false);
  const [isReplayFinished, setIsReplayFinished] = useState(false);

  const [stats, setStats] = useState<GameStats>({
    health: 100, maxHealth: 100, ammo: 12, maxAmmo: 12,
    isReloading: false, score: 0, level: 1, time: 0,
    enemiesKilled: 0, upgrades: [], currentFrame: 0, maxFrame: 0
  });
  const [pendingUpgrades, setPendingUpgrades] = useState<UpgradeType[]>([]);

  // Handle resize
  useEffect(() => {
    const handleResize = () => {
      if (canvasRef.current) {
        canvasRef.current.width = window.innerWidth;
        canvasRef.current.height = window.innerHeight;
        if (gameRef.current) {
          gameRef.current.camera.width = window.innerWidth;
          gameRef.current.camera.height = window.innerHeight;
        }
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Initialize game
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const difficultyMap = { easy: 0, normal: 1, hard: 2 };
    const game = new Game(canvas, seed, difficultyMap[difficulty] ?? 1);
    gameRef.current = game;

    // Set sound volume
    game.soundManager.setVolume(settings.volume);
    game.soundManager.setEnabled(settings.showEffects);

    if (isReplayMode) {
      game.startReplay(replayFrames, replayUpgrades);
      game.onReplayFinished = () => {
        setIsReplayFinished(true);
      };
    } else {
      // Set callbacks for normal game mode
      game.onLevelComplete = (upgrades: UpgradeType[]) => {
        setPendingUpgrades(upgrades);
        setScreenState('upgradeSelection');
        game.loop.stop();
      };

      game.onPlayerDeath = () => {
        setScreenState('defeat');
        game.loop.stop();
      };

      game.onBossDefeated = () => {
        setScreenState('victory');
        game.loop.stop();
      };
    }

    game.init();

    registerTestHooks(game, setScreenState);

    // Poll stats
    let rafId: number;
    const pollStats = () => {
      const currentGame = gameRef.current;
      if (currentGame && currentGame.player) {
        setStats({
          health: Math.round(currentGame.player.health),
          maxHealth: Math.round(currentGame.player.maxHealth),
          ammo: currentGame.player.weapon.ammo,
          maxAmmo: currentGame.player.weapon.maxAmmo,
          isReloading: currentGame.player.isReloading,
          score: currentGame.score,
          level: currentGame.currentLevel,
          time: Math.floor((Date.now() - currentGame.startTime) / 1000),
          enemiesKilled: currentGame.enemiesKilled,
          upgrades: currentGame.appliedUpgrades,
          currentFrame: currentGame.loop.frameCount,
          maxFrame: currentGame.replaySystem.getMaxFrame(),
        });
      }
      rafId = requestAnimationFrame(pollStats);
    };
    rafId = requestAnimationFrame(pollStats);

    return () => {
      cancelAnimationFrame(rafId);
      unregisterTestHooks();
      game.destroy();
      gameRef.current = null;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seed, difficulty, isReplayMode]);

  // Handle pause key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        const game = gameRef.current;
        if (!game) return;

        if (isReplayMode) {
          if (game.replaySystem.isPlaybackPausedState()) {
            game.replaySystem.resumePlayback();
            setIsReplayPaused(false);
          } else {
            game.replaySystem.pausePlayback();
            setIsReplayPaused(true);
          }
        } else {
          if (screenState === 'playing') {
            game.loop.stop();
            setScreenState('paused');
          } else if (screenState === 'paused') {
            game.loop.start();
            setScreenState('playing');
          }
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [screenState, isReplayMode]);

  const handleResume = useCallback(() => {
    const game = gameRef.current;
    if (game) {
      game.loop.start();
      setScreenState('playing');
    }
  }, []);

  const handleReplayPause = useCallback(() => {
    const game = gameRef.current;
    if (game) {
      game.replaySystem.pausePlayback();
      setIsReplayPaused(true);
    }
  }, []);

  const handleReplayResume = useCallback(() => {
    const game = gameRef.current;
    if (game) {
      game.replaySystem.resumePlayback();
      setIsReplayPaused(false);
    }
  }, []);

  const handleSave = useCallback(async () => {
    if (!user || !gameRef.current || isReplayMode) return;
    try {
      const game = gameRef.current;
      await saveGame({
        seed: game.seed,
        level: game.currentLevel,
        score: game.score,
        playerState: JSON.stringify({
          x: game.player.x,
          y: game.player.y,
          health: game.player.health,
          upgrades: game.appliedUpgrades,
        }),
        upgrades: JSON.stringify(game.appliedUpgrades),
      });
      showNotification('success', 'Game saved!');
    } catch {
      showNotification('error', 'Failed to save game');
    }
  }, [user, showNotification, isReplayMode]);

  const handleSubmitScore = useCallback(async () => {
    if (!user || !gameRef.current || isReplayMode) return;
    try {
      const game = gameRef.current;
      await submitScore({
        score: game.score,
        level: game.currentLevel,
        enemiesKilled: game.enemiesKilled,
        timePlayed: Math.floor((Date.now() - game.startTime) / 1000),
        seed: game.seed,
        won: screenState === 'victory',
      });
      showNotification('success', 'Score submitted!');
    } catch {
      showNotification('error', 'Failed to submit score');
    }
  }, [user, showNotification, screenState, isReplayMode]);

  const handleApplyUpgrade = useCallback((type: UpgradeType) => {
    const game = gameRef.current;
    if (!game) return;
    game.applyUpgrade(type);
    setPendingUpgrades([]);
    setScreenState('playing');
    game.advanceLevel();
    game.loop.start();
  }, []);

  const handleRetry = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (gameRef.current) {
      gameRef.current.destroy();
    }
    const difficultyMap = { easy: 0, normal: 1, hard: 2 };
    const newSeed = `${seed}-${Date.now()}`;
    const game = new Game(canvas, newSeed, difficultyMap[difficulty] ?? 1);
    gameRef.current = game;

    registerTestHooks(game, setScreenState);

    game.onLevelComplete = (upgrades: UpgradeType[]) => {
      setPendingUpgrades(upgrades);
      setScreenState('upgradeSelection');
      game.loop.stop();
    };
    game.onPlayerDeath = () => {
      setScreenState('defeat');
      game.loop.stop();
    };
    game.onBossDefeated = () => {
      setScreenState('victory');
      game.loop.stop();
    };

    setScreenState('playing');
    setPendingUpgrades([]);
    game.init();
  }, [seed, difficulty]);

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const healthPercent = stats.maxHealth > 0 ? (stats.health / stats.maxHealth) * 100 : 0;
  const healthClass = healthPercent > 60 ? 'health-high' : healthPercent > 30 ? 'health-mid' : 'health-low';

  const upgradeStacks = new Map<UpgradeType, number>();
  for (const u of stats.upgrades) {
    upgradeStacks.set(u, (upgradeStacks.get(u) || 0) + 1);
  }

  return (
    <div className="game-screen">
      <canvas ref={canvasRef} className="game-canvas" />

      {/* Replay Controls Banner */}
      {isReplayMode && (
        <div
          id="replay-banner"
          style={{
            position: 'absolute',
            top: '16px',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 100,
            display: 'flex',
            alignItems: 'center',
            gap: '16px',
            backgroundColor: 'rgba(15, 23, 42, 0.9)',
            border: '1px solid var(--color-primary, #00f0ff)',
            borderRadius: '8px',
            padding: '8px 16px',
            boxShadow: '0 0 15px rgba(0, 240, 255, 0.3)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ color: '#ff4444', fontWeight: 'bold', fontSize: '1.1rem' }}>🔴 REPLAY MODE</span>
            <span className="text-dim text-mono" style={{ fontSize: '0.85rem' }}>
              FRAME: {stats.currentFrame} / {stats.maxFrame} ({formatTime(stats.time)})
            </span>
          </div>

          <div style={{ display: 'flex', gap: '8px' }}>
            {isReplayPaused ? (
              <button id="btn-replay-resume" className="btn btn-sm btn-primary" onClick={handleReplayResume}>
                ▶ RESUME
              </button>
            ) : (
              <button id="btn-replay-pause" className="btn btn-sm btn-accent" onClick={handleReplayPause}>
                ⏸ PAUSE
              </button>
            )}
            <button id="btn-replay-exit" className="btn btn-sm btn-ghost" onClick={onBackToMenu}>
              🚪 EXIT REPLAY
            </button>
          </div>
        </div>
      )}

      {/* Replay Finished Banner */}
      {isReplayMode && isReplayFinished && (
        <div
          id="replay-finished-overlay"
          style={{
            position: 'absolute',
            bottom: '80px',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 100,
            backgroundColor: 'rgba(10, 15, 30, 0.95)',
            border: '1px solid #00ff88',
            borderRadius: '8px',
            padding: '12px 24px',
            textAlign: 'center',
          }}
        >
          <div style={{ color: '#00ff88', fontWeight: 'bold', marginBottom: '8px' }}>
            REPLAY PLAYBACK FINISHED
          </div>
          <button id="btn-replay-finished-exit" className="btn btn-primary btn-sm" onClick={onBackToMenu}>
            RETURN TO HISTORY
          </button>
        </div>
      )}

      {/* HUD - only visible when playing */}
      {screenState === 'playing' && (
        <div className="hud">
          {/* Top Left: Health + Ammo */}
          <div className="hud-top">
            <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
              <div className="hud-panel">
                <div className="health-bar-container">
                  <div className="health-bar-label">
                    <span>HULL</span>
                    <span>{stats.health}/{stats.maxHealth}</span>
                  </div>
                  <div className="health-bar">
                    <div className={`health-fill ${healthClass}`} style={{ width: `${healthPercent}%` }} />
                  </div>
                </div>
              </div>

              <div className="hud-panel">
                <div className={`ammo-display ${stats.isReloading ? 'reloading' : ''}`}>
                  {stats.isReloading ? (
                    <span style={{ fontSize: '0.9rem' }}>RELOADING...</span>
                  ) : (
                    <>
                      <span className="ammo-current">{stats.ammo}</span>
                      <span className="ammo-max"> / {stats.maxAmmo}</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Top Right: Level + Score */}
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' }}>
              <div className="hud-panel">
                <div className="level-display">ZONE {stats.level}/10</div>
              </div>
              <div className="hud-panel">
                <div className="score-display">SCORE: {stats.score.toLocaleString()}</div>
              </div>
            </div>
          </div>

          {/* Bottom */}
          <div className="hud-bottom">
            {/* Bottom Left: Controls */}
            <div className="hud-panel">
              <div className="controls-hint">
                {isReplayMode ? (
                  <span>REPLAY PLAYBACK — MANUAL CONTROL DISABLED</span>
                ) : (
                  <>
                    <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> Move &nbsp;
                    <kbd>🖱️</kbd> Aim &nbsp;
                    <kbd>Click</kbd> Shoot &nbsp;
                    <kbd>R</kbd> Reload &nbsp;
                    <kbd>ESC</kbd> Pause
                  </>
                )}
              </div>
            </div>

            {/* Bottom Right: Seed + Upgrades */}
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' }}>
              {upgradeStacks.size > 0 && (
                <div className="hud-panel">
                  <div className="upgrades-display">
                    {Array.from(upgradeStacks.entries()).map(([type, count]) => (
                      <div key={type} className="upgrade-icon" title={UPGRADE_DEFS[type].name}>
                        {UPGRADE_DEFS[type].icon}
                        {count > 1 && <span className="stack-count">{count}</span>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <div className="hud-panel">
                <div className="seed-display">SEED: {seed}</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Pause Overlay (Normal game mode only) */}
      {!isReplayMode && screenState === 'paused' && (
        <div className="pause-overlay">
          <div className="pause-content">
            <h2>PAUSED</h2>
            <div className="pause-stats">
              <div className="pause-stat">
                <div className="stat-label">Score</div>
                <div className="stat-value">{stats.score.toLocaleString()}</div>
              </div>
              <div className="pause-stat">
                <div className="stat-label">Zone</div>
                <div className="stat-value">{stats.level}</div>
              </div>
              <div className="pause-stat">
                <div className="stat-label">Kills</div>
                <div className="stat-value">{stats.enemiesKilled}</div>
              </div>
              <div className="pause-stat">
                <div className="stat-label">Time</div>
                <div className="stat-value">{formatTime(stats.time)}</div>
              </div>
            </div>
            <div className="menu-buttons">
              <button id="btn-resume" className="btn btn-primary" onClick={handleResume}>RESUME</button>
              {user && (
                <button id="btn-save" className="btn btn-accent" onClick={handleSave}>SAVE GAME</button>
              )}
              <button id="btn-quit" className="btn btn-ghost" onClick={onBackToMenu}>QUIT TO MENU</button>
            </div>
          </div>
        </div>
      )}

      {/* Upgrade Selection Overlay (Normal game mode only) */}
      {!isReplayMode && screenState === 'upgradeSelection' && pendingUpgrades.length > 0 && (
        <div className="upgrade-overlay">
          <h2 className="heading-display heading-lg text-accent animate-fade-in-down">CHOOSE AN UPGRADE</h2>
          <div className="upgrade-cards">
            {pendingUpgrades.map((type) => {
              const def = UPGRADE_DEFS[type];
              return (
                <div
                  key={type}
                  className="upgrade-card"
                  onClick={() => handleApplyUpgrade(type)}
                  tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && handleApplyUpgrade(type)}
                  role="button"
                  aria-label={`Select upgrade: ${def.name}`}
                >
                  <div className="icon">{def.icon}</div>
                  <div className="name">{def.name}</div>
                  <div className="description">{def.description}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Victory Overlay (Normal game mode only) */}
      {!isReplayMode && screenState === 'victory' && (
        <div className="screen screen-overlay">
          <div className="result-screen victory">
            <h1 className="heading-display">MISSION COMPLETE</h1>
            <div className="result-stats">
              <div className="result-stat">
                <div className="stat-label">Score</div>
                <div className="stat-value">{stats.score.toLocaleString()}</div>
              </div>
              <div className="result-stat">
                <div className="stat-label">Zones</div>
                <div className="stat-value">{stats.level}</div>
              </div>
              <div className="result-stat">
                <div className="stat-label">Kills</div>
                <div className="stat-value">{stats.enemiesKilled}</div>
              </div>
              <div className="result-stat">
                <div className="stat-label">Time</div>
                <div className="stat-value">{formatTime(stats.time)}</div>
              </div>
            </div>
            <div className="menu-buttons">
              {user && (
                <button className="btn btn-primary" onClick={handleSubmitScore}>SUBMIT SCORE</button>
              )}
              <button className="btn btn-ghost" onClick={onBackToMenu}>BACK TO MENU</button>
            </div>
          </div>
        </div>
      )}

      {/* Defeat Overlay (Normal game mode only) */}
      {!isReplayMode && screenState === 'defeat' && (
        <div className="screen screen-overlay">
          <div className="result-screen defeat">
            <h1 className="heading-display">MISSION FAILED</h1>
            <div className="result-stats">
              <div className="result-stat">
                <div className="stat-label">Score</div>
                <div className="stat-value">{stats.score.toLocaleString()}</div>
              </div>
              <div className="result-stat">
                <div className="stat-label">Zone</div>
                <div className="stat-value">{stats.level}</div>
              </div>
              <div className="result-stat">
                <div className="stat-label">Kills</div>
                <div className="stat-value">{stats.enemiesKilled}</div>
              </div>
            </div>
            <div className="menu-buttons">
              {user && (
                <button className="btn btn-primary" onClick={handleSubmitScore}>SUBMIT SCORE</button>
              )}
              <button id="btn-try-again" className="btn btn-secondary" onClick={handleRetry}>TRY AGAIN</button>
              <button className="btn btn-ghost" onClick={onBackToMenu}>BACK TO MENU</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
