import type {
  Difficulty,
  UpgradeType,
} from 'shared';

const API_BASE = '/api';

class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token = localStorage.getItem('token');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  const data = await response.json();

  if (!response.ok) {
    throw new ApiError(response.status, data.error || data.message || 'Unknown error');
  }

  // Handle wrapped { success, data } format
  if (data && typeof data === 'object' && 'success' in data) {
    if (!data.success) {
      throw new ApiError(response.status, data.error || 'Unknown error');
    }
    return data.data as T;
  }

  return data as T;
}

// ─── Auth ────────────────────────────────────────────────
export interface AuthResult {
  token: string;
  user: { id: number; username: string };
}

export async function register(body: { username: string; password: string }): Promise<AuthResult> {
  const result = await request<AuthResult>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(body),
  });
  localStorage.setItem('token', result.token);
  localStorage.setItem('user', JSON.stringify(result.user));
  return result;
}

export async function login(body: { username: string; password: string }): Promise<AuthResult> {
  const result = await request<AuthResult>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(body),
  });
  localStorage.setItem('token', result.token);
  localStorage.setItem('user', JSON.stringify(result.user));
  return result;
}

export function logout(): void {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
}

export function getStoredUser(): { id: number; username: string } | null {
  const userStr = localStorage.getItem('user');
  if (!userStr) return null;
  try {
    return JSON.parse(userStr);
  } catch {
    return null;
  }
}

export function isLoggedIn(): boolean {
  return !!localStorage.getItem('token');
}

// ─── Game Saves ──────────────────────────────────────────
export interface SaveGamePayload {
  seed: string;
  level: number;
  score: number;
  playerState: string; // JSON stringified
  upgrades: string; // JSON stringified
}

export async function saveGame(payload: SaveGamePayload): Promise<unknown> {
  return request('/games/save', {
    method: 'POST',
    body: JSON.stringify({
      seed: payload.seed,
      level: payload.level,
      score: payload.score,
      player_state: payload.playerState,
      upgrades: payload.upgrades,
    }),
  });
}

export async function loadGame(): Promise<Record<string, unknown> | null> {
  try {
    return await request<Record<string, unknown>>('/games/load');
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) {
      return null;
    }
    throw err;
  }
}

export async function deleteGame(): Promise<void> {
  await request<void>('/games/save', { method: 'DELETE' });
}

// ─── Scores ──────────────────────────────────────────────
export interface SubmitScorePayload {
  score: number;
  level: number;
  enemiesKilled: number;
  timePlayed: number;
  seed: string;
  won: boolean;
}

export async function submitScore(payload: SubmitScorePayload): Promise<unknown> {
  return request('/scores', {
    method: 'POST',
    body: JSON.stringify({
      score: payload.score,
      level: payload.level,
      enemies_killed: payload.enemiesKilled,
      time_played: payload.timePlayed,
      seed: payload.seed || '',
      won: payload.won ? 1 : 0,
    }),
  });
}

export interface LeaderboardEntry {
  id: number;
  user_id: number;
  username: string;
  score: number;
  level: number;
  enemies_killed: number;
  time_played: number;
  seed: string;
  won: number;
  created_at: string;
}

export async function getLeaderboard(): Promise<LeaderboardEntry[]> {
  return request<LeaderboardEntry[]>('/scores/leaderboard');
}

export async function getHistory(): Promise<LeaderboardEntry[]> {
  return request<LeaderboardEntry[]>('/scores/history');
}

// ─── Replays ─────────────────────────────────────────────
export interface SaveReplayPayload {
  seed: string;
  difficulty: Difficulty;
  actions: string;
  upgrades: string;
  finalScore: number;
  finalLevel: number;
  won: boolean;
  duration: number;
}

export async function saveReplay(payload: SaveReplayPayload): Promise<unknown> {
  return request('/replays', {
    method: 'POST',
    body: JSON.stringify({
      seed: payload.seed,
      difficulty: payload.difficulty,
      actions: payload.actions,
      upgrades: payload.upgrades,
      final_score: payload.finalScore,
      final_level: payload.finalLevel,
      won: payload.won ? 1 : 0,
      duration: payload.duration,
    }),
  });
}

export async function getReplay(id: number): Promise<Record<string, unknown>> {
  return request<Record<string, unknown>>(`/replays/${id}`);
}

export async function getUserReplays(): Promise<Record<string, unknown>[]> {
  return request<Record<string, unknown>[]>('/replays/user/mine');
}
