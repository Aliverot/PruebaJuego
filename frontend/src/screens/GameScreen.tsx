import { useEffect, useRef, useState, useCallback } from 'react';
import { Game } from '../game/core/Game';
import { MeleeEnemy } from '../game/entities/enemies/MeleeEnemy';
import { RangedEnemy } from '../game/entities/enemies/RangedEnemy';
import { CowardEnemy } from '../game/entities/enemies/CowardEnemy';
import { Projectile } from '../game/entities/Projectile';
import type { GameSettings } from '../hooks/useGameSettings';
import { saveGame, submitScore } from '../services/api';
import type { UpgradeType } from '../game/systems/UpgradeSystem';
import { UPGRADE_DEFS } from '../game/systems/UpgradeSystem';

interface GameScreenProps {
  seed: string;
  difficulty: 'easy' | 'normal' | 'hard';
  isLoadedGame: boolean;
  savedState?: Record<string, unknown>;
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
}

type ScreenState = 'playing' | 'paused' | 'upgradeSelection' | 'victory' | 'defeat';

export function GameScreen({
  seed, difficulty, isLoadedGame, savedState, user, settings, onBackToMenu, showNotification
}: GameScreenProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<Game | null>(null);
  const [screenState, setScreenState] = useState<ScreenState>('playing');
  const [stats, setStats] = useState<GameStats>({
    health: 100, maxHealth: 100, ammo: 12, maxAmmo: 12,
    isReloading: false, score: 0, level: 1, time: 0,
    enemiesKilled: 0, upgrades: []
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

    // Set callbacks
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

    game.init();

    if (typeof window !== 'undefined') {
      (window as any).__GAME__ = game;
      (window as any).__TEST_DAMAGE__ = (amount: number) => {
        if (game.player) {
          game.player.invincibilityTimer = 0;
          game.player.applyDamage(amount);
          if (!game.player.active || game.player.health <= 0) {
            setScreenState('defeat');
            game.loop.stop();
          }
        }
      };
      (window as any).__TEST_SPAWN_ENEMY__ = (type: 'melee' | 'ranged' | 'coward', x?: number, y?: number) => {
        const spawnX = x ?? (game.player.x + 100);
        const spawnY = y ?? (game.player.y + 100);
        let enemy: any;
        if (type === 'melee') enemy = new MeleeEnemy(spawnX, spawnY);
        else if (type === 'ranged') enemy = new RangedEnemy(spawnX, spawnY);
        else enemy = new CowardEnemy(spawnX, spawnY);
        game.enemies.push(enemy);
        return enemy;
      };
      (window as any).__TEST_DAMAGE_ENEMY__ = (enemyIndex: number, amount: number) => {
        const enemy = game.enemies[enemyIndex];
        if (enemy) {
          enemy.takeDamage(amount);
        }
      };
      (window as any).__TEST_SHOOT_AT__ = (targetX: number, targetY: number) => {
        const angle = Math.atan2(targetY - game.player.y, targetX - game.player.x);
        const proj = new Projectile(game.player.x, game.player.y, Math.cos(angle) * 400, Math.sin(angle) * 400, 25, 'player');
        game.projectiles.push(proj);
      };
    }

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
        });
      }
      rafId = requestAnimationFrame(pollStats);
    };
    rafId = requestAnimationFrame(pollStats);

    return () => {
      cancelAnimationFrame(rafId);
      if (typeof window !== 'undefined') {
        delete (window as any).__GAME__;
        delete (window as any).__TEST_DAMAGE__;
        delete (window as any).__TEST_SPAWN_ENEMY__;
        delete (window as any).__TEST_DAMAGE_ENEMY__;
        delete (window as any).__TEST_SHOOT_AT__;
      }
      game.destroy();
      gameRef.current = null;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seed, difficulty]);

  // Handle pause key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        const game = gameRef.current;
        if (!game) return;

        if (screenState === 'playing') {
          game.loop.stop();
          setScreenState('paused');
        } else if (screenState === 'paused') {
          game.loop.start();
          setScreenState('playing');
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [screenState]);

  const handleResume = useCallback(() => {
    const game = gameRef.current;
    if (game) {
      game.loop.start();
      setScreenState('playing');
    }
  }, []);

  const handleSave = useCallback(async () => {
    if (!user || !gameRef.current) return;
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
  }, [user, showNotification]);

  const handleSubmitScore = useCallback(async () => {
    if (!user || !gameRef.current) return;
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
  }, [user, showNotification, screenState]);

  const handleApplyUpgrade = useCallback((type: UpgradeType) => {
    const game = gameRef.current;
    if (!game) return;
    game.applyUpgrade(type);
    setPendingUpgrades([]);
    setScreenState('playing');
    // Advance to next level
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

    if (typeof window !== 'undefined') {
      (window as any).__GAME__ = game;
      (window as any).__TEST_DAMAGE__ = (amount: number) => {
        if (game.player) {
          game.player.invincibilityTimer = 0;
          game.player.applyDamage(amount);
          if (!game.player.active || game.player.health <= 0) {
            setScreenState('defeat');
            game.loop.stop();
          }
        }
      };
    }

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

  // Count upgrade stacks for display
  const upgradeStacks = new Map<UpgradeType, number>();
  for (const u of stats.upgrades) {
    upgradeStacks.set(u, (upgradeStacks.get(u) || 0) + 1);
  }

  return (
    <div className="game-screen">
      <canvas ref={canvasRef} className="game-canvas" />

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
                <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> Move &nbsp;
                <kbd>🖱️</kbd> Aim &nbsp;
                <kbd>Click</kbd> Shoot &nbsp;
                <kbd>R</kbd> Reload &nbsp;
                <kbd>ESC</kbd> Pause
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

      {/* Pause Overlay */}
      {screenState === 'paused' && (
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

      {/* Upgrade Selection Overlay */}
      {screenState === 'upgradeSelection' && pendingUpgrades.length > 0 && (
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

      {/* Victory Overlay */}
      {screenState === 'victory' && (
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
              <div className="result-stat">
                <div className="stat-label">Health</div>
                <div className="stat-value">{stats.health}</div>
              </div>
              <div className="result-stat">
                <div className="stat-label">Upgrades</div>
                <div className="stat-value">{stats.upgrades.length}</div>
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

      {/* Defeat Overlay */}
      {screenState === 'defeat' && (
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
