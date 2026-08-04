# Sector Omega — Architecture Documentation

## System Overview

Sector Omega is a 2D top-down sci-fi action roguelike web application built with a monorepo architecture using `npm workspaces`. It consists of a React 19 + Canvas 2D frontend engine, an Express + Node.js REST API backend with WASM SQLite persistence, and shared TypeScript contracts.

```
                  +-----------------------------------+
                  |         React 19 UI Layer         |
                  | (Screens, HUD, Dialogs, Auth UI)  |
                  +-----------------+-----------------+
                                    |
                                    v
                  +-----------------+-----------------+
                  |       Game Engine (Canvas 2D)     |
                  | GameLoop, Player, Enemies, MapGen |
                  +-----------------+-----------------+
                                    |
            HTTP REST API           v           Shared Types
     (Bearer JWT Auth) +------------+------------+ (@sector-omega/shared)
                       |                         |
                       v                         v
        +--------------+---------------+  +------+--------------------+
        |   Node.js / Express Backend  |  | Shared Models & DTOs      |
        |  Routes: auth, games, scores |  | Entity, Replay, Weapon    |
        |          replays             |  | Upgrades, User, SaveState |
        +--------------+---------------+  +---------------------------+
                       |
                       v
        +--------------+---------------+
        |  SQLite DB (sql.js WASM)     |
        |  Persistence on disk (.db)   |
        +------------------------------+
```

---

## Workspace Structure

- `shared/`: Shared TypeScript data transfer objects, entity definitions, and API interfaces.
- `backend/`: Express.js REST API with `sql.js` WASM database layer and JWT middleware.
- `frontend/`: React 19 single-page application, custom Canvas 2D engine, AI state machine, pathfinding, and audio synthesizer.

---

## Game Engine Core Architecture

1. **`GameLoop.ts`**: Fixed-timestep game loop targeting 60 FPS using `requestAnimationFrame`. Manages frame delta smoothing and pause state.
2. **`SeededRandom.ts`**: Mulberry32 Pseudo-Random Number Generator (PRNG) guaranteeing 100% deterministic seed generation across procedurally generated maps and replays.
3. **`MapGenerator.ts`**: Binary Space Partitioning (BSP) algorithm generating rooms, corridors, chests, obstacles, and enemy spawn locations. Validates 100% room connectivity using flood-fill.
4. **`BaseEnemy.ts` & State Machine (`EnemyStates.ts`)**:
   - `PatrolState`: Wanders around room until player is detected.
   - `ChaseState`: Calculates A* path to player and chases.
   - `SearchState`: Independent state navigating to last-known player coordinates when player breaks line of sight.
   - `AttackState`: Executes melee or ranged attacks based on cooldown and enemy type.
   - `FleeState`: Retreats when enemy health drops below 40%.
5. **`EnemySeparation.ts`**: Steering-based physics separation algorithm preventing enemy overlap without clipping through walls.
6. **`ReplaySystem.ts`**: Captures per-frame player inputs (WASD vector, aim angle, shoot, reload, upgrades) for frame-perfect playback.

---

## Backend & Persistence Architecture

1. **REST Endpoints**:
   - `/api/auth/register`, `/api/auth/login`: User registration and authentication returning signed JWTs.
   - `/api/games/save`, `/api/games/load`, `/api/games/save` (DELETE): Game state upsert, load, and clear operations scoped to authenticated user.
   - `/api/scores`, `/api/scores/leaderboard`, `/api/scores/history`: Leaderboard recording and player performance history.
   - `/api/replays`, `/api/replays/:id`, `/api/replays/user/mine`: Replay submission, secure owner-restricted retrieval, and user replay listing.
2. **Persistence Engine**: Uses `sql.js` WASM SQLite with auto-export on writes and graceful process shutdown handlers (`SIGINT`/`SIGTERM`).
