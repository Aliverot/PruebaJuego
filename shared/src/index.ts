// ─── User & Auth ────────────────────────────────────────────
export interface User {
  id: number;
  username: string;
  createdAt: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface RegisterRequest {
  username: string;
  password: string;
}

// ─── Game Save ──────────────────────────────────────────────
export interface GameSave {
  id: number;
  userId: number;
  seed: string;
  level: number;
  score: number;
  playerState: PlayerSaveState;
  upgrades: UpgradeType[];
  createdAt: string;
  updatedAt: string;
}

export interface PlayerSaveState {
  x: number;
  y: number;
  health: number;
  maxHealth: number;
  ammo: number;
  maxAmmo: number;
  weaponType: WeaponType;
}

export interface SaveGameRequest {
  seed: string;
  level: number;
  score: number;
  playerState: PlayerSaveState;
  upgrades: UpgradeType[];
}

// ─── Scores & Leaderboard ───────────────────────────────────
export interface ScoreEntry {
  id: number;
  userId: number;
  username: string;
  score: number;
  level: number;
  enemiesKilled: number;
  timePlayed: number;
  seed: string;
  won: boolean;
  createdAt: string;
}

export interface SubmitScoreRequest {
  score: number;
  level: number;
  enemiesKilled: number;
  timePlayed: number;
  seed: string;
  won: boolean;
}

// ─── Replays ────────────────────────────────────────────────
export interface ReplayData {
  id: number;
  userId: number;
  seed: string;
  difficulty: Difficulty;
  actions: ReplayAction[];
  upgrades: UpgradeChoice[];
  finalScore: number;
  finalLevel: number;
  won: boolean;
  duration: number;
  createdAt: string;
}

export interface ReplayAction {
  frame: number;
  type: ReplayActionType;
  data: Record<string, number | string | boolean>;
}

export type ReplayActionType =
  | 'move'
  | 'shoot'
  | 'reload'
  | 'pickup'
  | 'pause'
  | 'unpause';

export interface UpgradeChoice {
  level: number;
  chosen: UpgradeType;
  options: UpgradeType[];
}

export interface SaveReplayRequest {
  seed: string;
  difficulty: Difficulty;
  actions: ReplayAction[];
  upgrades: UpgradeChoice[];
  finalScore: number;
  finalLevel: number;
  won: boolean;
  duration: number;
}

// ─── Game Types ─────────────────────────────────────────────
export type Difficulty = 'easy' | 'normal' | 'hard';

export type WeaponType = 'pistol' | 'shotgun' | 'rifle' | 'smg';

export type UpgradeType =
  | 'damage_up'
  | 'speed_up'
  | 'health_up'
  | 'multi_shot'
  | 'fast_reload'
  | 'regeneration'
  | 'critical_chance';

export interface UpgradeDefinition {
  type: UpgradeType;
  name: string;
  description: string;
  icon: string;
  maxStacks: number;
  effect: Record<string, number>;
}

export const UPGRADE_DEFINITIONS: Record<UpgradeType, UpgradeDefinition> = {
  damage_up: {
    type: 'damage_up',
    name: 'Power Surge',
    description: '+25% damage',
    icon: '⚔️',
    maxStacks: 5,
    effect: { damageMultiplier: 0.25 },
  },
  speed_up: {
    type: 'speed_up',
    name: 'Velocity Boost',
    description: '+20% movement speed',
    icon: '🏃',
    maxStacks: 4,
    effect: { speedMultiplier: 0.20 },
  },
  health_up: {
    type: 'health_up',
    name: 'Reinforced Hull',
    description: '+30 max health',
    icon: '💚',
    maxStacks: 5,
    effect: { healthBonus: 30 },
  },
  multi_shot: {
    type: 'multi_shot',
    name: 'Spread Fire',
    description: '+1 projectile per shot',
    icon: '🔥',
    maxStacks: 3,
    effect: { extraProjectiles: 1 },
  },
  fast_reload: {
    type: 'fast_reload',
    name: 'Quick Hands',
    description: '-20% reload time',
    icon: '⚡',
    maxStacks: 4,
    effect: { reloadMultiplier: -0.20 },
  },
  regeneration: {
    type: 'regeneration',
    name: 'Bio Repair',
    description: 'Regenerate 1 HP/sec',
    icon: '💗',
    maxStacks: 3,
    effect: { regenPerSecond: 1 },
  },
  critical_chance: {
    type: 'critical_chance',
    name: 'Precision Module',
    description: '+10% critical hit chance',
    icon: '🎯',
    maxStacks: 5,
    effect: { critChance: 0.10 },
  },
};

// ─── API Response Types ─────────────────────────────────────
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  total: number;
  page: number;
  limit: number;
}
