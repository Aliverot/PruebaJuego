# Sector Omega — Space Station Roguelike

Sector Omega is a full-featured 2D top-down sci-fi action roguelike web application.

## Tech Stack
- **Frontend**: React 19, TypeScript, Vite, Canvas 2D API (no external game engines)
- **Backend**: Node.js, Express, TypeScript, SQLite (`sql.js` WASM)
- **Architecture**: Monorepo using `npm workspaces` (`shared`, `backend`, `frontend`)
- **Testing**: Vitest for unit tests, Playwright for E2E tests

## Quick Start

1. Install dependencies:
   ```bash
   npm install
   ```

2. Run development servers (Backend on `:3001`, Frontend on `:5173`):
   ```bash
   npm run dev
   ```

3. Typecheck monorepo:
   ```bash
   npm run typecheck
   ```

4. Build production bundle:
   ```bash
   npm run build
   ```

5. Run unit tests:
   ```bash
   npm run test
   ```
