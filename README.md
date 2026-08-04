# Sector Omega — Space Station Roguelike

Sector Omega is a complete, full-featured 2D top-down sci-fi action roguelike web application built with React 19, TypeScript, Canvas 2D API, Node.js/Express, and SQLite.

---

## 📋 Requirements

- **Node.js**: v18.0.0 or higher
- **npm**: v9.0.0 or higher
- **Browser**: Modern evergreen browser (Chrome, Edge, Firefox, Safari) with Canvas 2D support

---

## 📦 Installation

Clone the repository and install dependencies using `npm`:

```bash
# Open the project directory
cd sector-omega

# Install monorepo dependencies
npm install
```

---

## ⚙️ Environment Variables

Copy `.env.example` to `.env` or set environment variables in your environment:

```bash
cp .env.example .env
```

| Variable | Default Value | Description |
| :--- | :--- | :--- |
| `PORT` | `3001` | Backend HTTP server port |
| `NODE_ENV` | `development` | Server execution environment (`development` / `production`) |
| `JWT_SECRET` | `your-32-character-development-secret-here` | Secret key for signing JWT tokens (Change in production!) |
| `CORS_ORIGIN` | `http://localhost:5173` | Allowed CORS origin for frontend requests |
| `RATE_LIMIT_MAX` | `100` | Maximum requests per IP window on auth routes |
| `SECTOR_OMEGA_DB_PATH` | `data/sector-omega.db` | Path to SQLite database file |
| `VITE_ENABLE_TEST_HOOKS` | `false` | Enable Playwright E2E test hooks (`window.__GAME__`) |

---

## 🚀 Running in Development

Start both the backend API (`http://localhost:3001`) and Vite frontend dev server (`http://localhost:5173`) concurrently:

```bash
npm run dev
```

---

## 🏭 Production Build & Execution

### 1. Build Monorepo
```bash
npm run build
```

### 2. Run Backend Server in Production
```bash
cd backend
NODE_ENV=production PORT=3001 node dist/index.js
```

### 3. Preview Frontend Build (Local Testing Only)
```bash
cd frontend
npx vite preview --port 5173
```

---

## 🧪 Running Tests

### Unit & Integration Tests (Vitest)
```bash
npm run test
```

### Typecheck Monorepo
```bash
npm run typecheck
```

### Playwright End-to-End (E2E) Tests
```bash
cd frontend
$env:VITE_ENABLE_TEST_HOOKS="true"
npx playwright test e2e/phase1.spec.ts e2e/phase2.spec.ts e2e/phase3.spec.ts e2e/phase4.spec.ts e2e/phase5.spec.ts e2e/phase6.spec.ts
```

---

## 🏗️ Architecture

The project follows a monorepo structure managed by `npm workspaces`:

- `shared/`: Shared TypeScript data models, API DTOs, entity types, and weapon/upgrade contracts.
- `backend/`: Express.js REST API with WASM SQLite persistence (`sql.js`), JWT authentication middleware, global error handling, and replay management.
- `frontend/`: React 19 single-page application with custom Canvas 2D game engine (`GameLoop`, `MapGenerator`, `BaseEnemy`, `EnemyStates`, `Pathfinding`, `EnemySeparation`, `SoundManager`).

For detailed architectural diagrams, see [ARCHITECTURE.md](file:///c:/Users/mcali/OneDrive/Documentos/ProyectoPrueba/ARCHITECTURE.md).

---

## 🌐 Endpoints

### Authentication
- `POST /api/auth/register` — Register a new user (`username`, `password`).
- `POST /api/auth/login` — Authenticate and receive JWT token.

### Game State Persistence (Auth Required)
- `POST /api/games/save` — Save current game progress (`seed`, `level`, `score`, `player`, `upgrades`).
- `GET /api/games/load` — Retrieve user's latest saved game.
- `DELETE /api/games/save` — Delete saved game.

### Leaderboard & Scores
- `POST /api/scores` — Submit game score upon victory/defeat (Auth Required).
- `GET /api/scores/leaderboard` — Fetch top 50 global scores.
- `GET /api/scores/history` — Fetch authenticated user's score history.

### Replays
- `POST /api/replays` — Save recorded match inputs (Auth Required).
- `GET /api/replays/:id` — Retrieve replay details & input frames (Auth Required & Owner-Restricted).
- `GET /api/replays/user/mine` — List authenticated user's replays.

---

## 🎮 Game Controls

| Action | Key / Control |
| :--- | :--- |
| **Movement** | `W`, `A`, `S`, `D` (or Arrow Keys) |
| **Aiming** | Mouse Cursor |
| **Shoot** | Left Mouse Click |
| **Reload** | `R` Key |
| **Pause Game** | `Escape` Key |
| **Replay Controls** | Pause / Resume / Exit buttons on top HUD |

---

## 🎲 Seeds, Saves & Replays

- **Procedural Generation & Seeds**: Enter any string as a seed on the main menu to generate a unique, 100% deterministic space station map. Re-using the same seed recreates the exact same layout.
- **Game Saves**: Progress can be saved from the pause menu (`Escape`). Returning to the main menu allows loading the saved game via the **Continue** button.
- **Replay System**: Every session records frame-by-frame player inputs. Saved replays can be watched from the **History** screen with automated playback, input lockout, and replay controls.

---

## ⚠️ Known Limitations

1. **Dependencias de Desarrollo (`npm audit`)**: `npm audit` reporta 4 vulnerabilidades en dependencias de desarrollo relacionadas con Vite, Vitest, vite-node y esbuild. Sin embargo, `npm audit --omit=dev` reporta 0 vulnerabilidades de producción. `npm audit fix --force` no fue aplicado porque requiere una actualización mayor de Vitest y puede introducir incompatibilidades. No afirmamos estar libres de vulnerabilidades, pero estas corresponden al entorno de desarrollo.
2. **Audio Autoplay Policy**: Web Audio API sounds require a user interaction (click) on the page before playing sound effects.
