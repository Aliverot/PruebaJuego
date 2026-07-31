# Sector Omega — Project Status

## Overview
Sector Omega is a complete 2D top-down sci-fi action roguelike built from scratch using React, TypeScript, Vite, Canvas 2D API, Node.js/Express, and SQLite (sql.js).

---

## 🟢 Completed Features & Technical Stack

### 1. Monorepo Architecture
- Set up with `npm workspaces` containing `shared/`, `backend/`, and `frontend/`.
- Shared TypeScript interfaces for entities, API requests/responses, weapons, upgrades, and replays.

### 2. Backend API (`backend/`)
- **Express + TypeScript** REST API running on port 3001 with CORS support.
- **SQLite Database**: Powered by `sql.js` (WASM), requiring zero C++ build tools.
- **Database Schema**:
  - `users`: User authentication with hashed passwords (`bcryptjs`).
  - `game_saves`: Game state persistence (upsert on user save).
  - `scores`: Leaderboard and player history recording.
  - `replays`: Recorded input frames and match metrics.
- **Authentication**: JWT token verification (`jsonwebtoken`) with 7-day expiration.
- **Global Middleware**: Error handling and `{ success, data }` response wrapper.

### 3. Game Engine (`frontend/src/game/`)
- **Engine Core**:
  - `GameLoop`: Fixed timestep loop (60 FPS target) with requestAnimationFrame.
  - `SeededRandom`: Mulberry32 PRNG for deterministic procedural generation and replays.
  - `Input`: Mouse aim, keyboard movement, shooting, reload, and frame snapshot recording.
  - `Camera`: Smooth lerp following player centered on screen with map boundary clamping.
- **Procedural Generation**:
  - `MapGenerator`: Binary Space Partitioning (BSP) algorithm for room generation.
  - Corridor carving, flood-fill connectivity verification, start room, chest rooms, obstacles, and boss room placement.
  - Tile grid system (`TileMap`) with wall depth rendering and minimap visualization.
- **Entities & AI**:
  - `Player`: 4 weapons (Pistol, Shotgun, Rifle, SMG), ammo/reload timers, health regen, upgrade stats.
  - `BaseEnemy` & State Machine (`PatrolState`, `ChaseState`, `AttackState`, `FleeState`).
  - Enemy types: `MeleeEnemy` (charger), `RangedEnemy` (kiter), `CowardEnemy` (flees at low health), `BossEnemy` (3 multi-phase boss fight on Zone 10).
  - `Projectile`: Speed, spread, crit calculation, particle trails, wall collision.
  - `Item`: Floating pickups for health, ammo, weapons, and upgrades.
- **Systems**:
  - `CollisionSystem`: AABB entity-entity, entity-wall, projectile-hit, and item pickup resolution.
  - `UpgradeSystem`: 7 upgrade types (Power Surge, Velocity Boost, Reinforced Hull, Spread Fire, Quick Hands, Bio Repair, Precision Module) with stack tracking.
  - `ReplaySystem`: Deterministic input frame recording and playback logic.
  - `ParticleSystem`: Screen effects for explosions, hits, bullet trails, and item pickups.
  - `SoundManager`: Web Audio API synthesizer for retro sound effects (shooting, hits, explosions, pickups, boss phase alerts, game over).

### 4. React UI (`frontend/src/screens/`)
- **Styling**: Sci-fi dark glassmorphism design system (`index.css`) with Orbitron and Rajdhani typography, CSS animations, and starfield background.
- **Screens**:
  - `MainMenuScreen`: Seed input + randomizer, New Mission, Continue save, Leaderboard, History, Settings, Login/Register.
  - `AuthScreen`: Tabbed login/register form with instant feedback.
  - `GameScreen`: Canvas 2D integration, real-time HUD (Hull HP bar, ammo, zone level, score, seed, upgrade icons), pause overlay, upgrade selection cards, victory & defeat result screens.
  - `SettingsScreen`: Sound volume, difficulty selector (Easy/Normal/Hard), sound effects toggle, controls reference.
  - `LeaderboardScreen`: Global top 50 scores with gold/silver/bronze highlights.
  - `HistoryScreen`: Personal score history and saved replays list.

### 5. Automated Tests & CI
- **Backend Tests**: Vitest suite (`auth.test.ts`, `games.test.ts`, `scores.test.ts`) — 12/12 passing.
- **Frontend Tests**: Vitest suite (`SeededRandom.test.ts`, `MapGenerator.test.ts`) — 5/5 passing.
- **Playwright E2E**: End-to-end tests covering navigation, gameplay, pause menu, settings, and auth.

---

## 🟡 Pending & Future Improvements
- Add animated sprite rendering to replace colored shapes for entities.
- Add replay viewer playback playback controls in History screen.

---

## 🛠️ Commands

```bash
# Install dependencies
npm install

# Typecheck monorepo
npm run typecheck

# Build monorepo
npm run build

# Run unit tests
npm run test

# Run dev environment (backend + frontend)
npm run dev
```
