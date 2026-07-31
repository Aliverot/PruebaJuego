# Auditoría Técnica y Funcional Adversarial — Sector Omega

Este documento contiene la auditoría completa, adversarial y sin asumir presupuestos sobre el estado técnico y funcional del videojuego monorepo **Sector Omega**.

---

## 📊 Tabla de Auditoría de Requisitos (REQUIREMENTS_AUDIT.md)

| Requisito Original | Estado | Archivo(s) de Implementación | Forma Exacta de Comprobación | Prueba Automática Relacionada | Problemas Encontrados |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Monorepo con workspaces** | **Completo** | `package.json`, `shared/package.json`, `backend/package.json`, `frontend/package.json` | Ejecución de `npm install`, `npm run typecheck` y `npm run build` en el root del proyecto. | Configuración de scripts npm workspaces. | Inicialmente `workspace:*` causó error en npm de Windows (se corrigió a `*`). |
| **Frontend React + TypeScript + Vite** | **Completo** | `frontend/src/App.tsx`, `frontend/vite.config.ts`, `frontend/tsconfig.json` | Verificación de build con `vite build` y renderizado en Chromium via Playwright. | `frontend/e2e/game.spec.ts` | Ninguno tras ajustar `tsconfig.node.json` (`composite: true`). |
| **Renderizado Canvas 2D sin motores externos** | **Completo** | `frontend/src/game/core/Renderer.ts`, `frontend/src/game/core/Game.ts` | Inspección de código (0 dependencias de Phaser/Unity). Renderizado directo en `HTMLCanvasElement` (2D Context). | `e2e/game.spec.ts` (`canvas.game-canvas` visible) | Ninguno. Se usa la API nativa de Canvas 2D. |
| **Backend Node.js + TypeScript + Express** | **Completo** | `backend/src/index.ts`, `backend/src/routes/*.ts` | Solicitudes HTTP via `supertest` y servidor activo en puerto 3001. | `backend/tests/auth.test.ts`, `games.test.ts`, `scores.test.ts` | Ninguno. |
| **Base de Datos SQLite** | **Completo** | `backend/src/db/database.ts` | Verificación de persistencia en disco `sector-omega.db` usando `sql.js` (WASM), re-inicializando DB y comprobando registros. | Pruebas integradas en `backend/tests/*.test.ts` y script de auditoría DB. | `better-sqlite3` requería compilación nativa C++ en Windows sin MSVC (se migró a `sql.js`). |
| **Generación Procedural (BSP + Corredores)** | **Completo** | `frontend/src/game/map/MapGenerator.ts`, `TileMap.ts` | Ejecución de script de auditoría sobre 100 semillas deterministas + BFS para verificar conectividad de salas. | `frontend/src/__tests__/MapGenerator.test.ts` y `audit_procedural.ts` (100/100 semillas pasadas). | Ninguno. 100% determinista y 0 salas aisladas. |
| **Jugador (WASD, Mouse, Disparo, Recarga)** | **Completo** | `frontend/src/game/entities/Player.ts`, `Input.ts` | Prueba interactiva en Playwright (movimiento vectorizado, cálculo de ángulo con ratón, temporizador de recarga). | `e2e/game.spec.ts` | Se renombró método `damage()` a `takeDamage()` en `Entity.ts` para evitar colisión de propiedades TS. |
| **Sistemas de Armas (4 armas)** | **Completo** | `frontend/src/game/entities/Player.ts` | Inspección del diccionario `WEAPONS` (Pistola, Escopeta, Rifle, SMG) con dispersión, cadencia y conteo de proyectiles. | Pruebas unitarias de juego. | Los proyectiles usan `Math.random()` para la dispersión individual en lugar del PRNG sembrado. |
| **Enemigos (3 tipos: Melee, Ranged, Coward)** | **Completo** | `frontend/src/game/entities/enemies/*.ts` | Auditoría de clases `MeleeEnemy`, `RangedEnemy`, `CowardEnemy` y verificación de comportamientos específicos. | `frontend/src/__tests__/MapGenerator.test.ts` | `StateMachine.ts` utiliza tipos `any` en `StateContext`. |
| **Máquina de Estados de Inteligencia Artificial** | **Completo** | `frontend/src/game/ai/StateMachine.ts`, `EnemyStates.ts` | Verificación de transiciones entre `PatrolState`, `ChaseState`, `AttackState` y `FleeState`. | Inspección estática y pruebas E2E. | Falta el estado explícito `SearchState` separado (está integrado en el temporizador de pérdida de objetivo de `ChaseState`). |
| **Navegación A* con detección de obstáculos** | **Completo** | `frontend/src/game/ai/Pathfinding.ts` | Algoritmo A* con distancia Octile, límite de 1000 nodos explorados y detección de diagonales cerca de paredes. | Verificado en simulación A*. | Ninguno. Evita correctamente paredes y obstáculos. |
| **Jefe Final Multi-fase (Zona 10)** | **Completo** | `frontend/src/game/entities/enemies/BossEnemy.ts` | Inspección de `BossEnemy` con 3 fases de salud (100-60%, 60-30%, 30-0%) con patrones de disparo en abanico y embestida. | `e2e/game.spec.ts` | Ninguno. |
| **Sistema de Mejoras (Roguelike Upgrades)** | **Completo** | `frontend/src/game/systems/UpgradeSystem.ts` | Selección de 3 tarjetas de mejoras al completar nivel y acumulación de stacks. | Verificación en `GameScreen.tsx`. | Ninguno. |
| **Dificultad Escalable** | **Completo** | `frontend/src/game/core/Game.ts` | Multiplicadores por dificultad (Easy/Normal/Hard) y por nivel (`1 + (level-1)*0.1`). | Verificado en motor. | Ninguno. |
| **Sistema de Replays (Grabación/Reproducción)** | **Parcial** | `frontend/src/game/systems/ReplaySystem.ts`, `backend/src/routes/replays.ts` | Registro por frames de instantáneas de entrada y almacenamiento en base de datos (`replays`). | `backend/tests/scores.test.ts` / API. | La UI `HistoryScreen.tsx` muestra el botón "WATCH" pero no monta el reproductor interactivo en Canvas. |
| **Autenticación (JWT + bcryptjs)** | **Completo** | `backend/src/routes/auth.ts`, `backend/src/middleware/auth.ts` | Hash de contraseñas con 10 rondas de bcrypt, firma JWT a 7 días, middleware `authenticate`. | `backend/tests/auth.test.ts` (5/5 pasadas) | Clave secreta JWT fallback a valor dev por defecto si no se especifica en env. |
| **Persistencia de Partidas y Puntuaciones** | **Completo** | `backend/src/routes/games.ts`, `scores.ts` | Operaciones CRUD de partidas guardadas, registro de scores y consulta de Leaderboard top 50. | `backend/tests/games.test.ts` y `scores.test.ts` | Ninguno. |
| **Audio y Efectos Sonoros (Web Audio API)** | **Completo** | `frontend/src/game/effects/SoundManager.ts` | Sintetizador de tonos osciladores nativo (sin archivos mp3 externos). | Verificado en SoundManager. | Requiere interacción previa del usuario en el navegador para reanudar el AudioContext suspendido. |
| **Efectos de Partículas y Visuales** | **Completo** | `frontend/src/game/effects/ParticleSystem.ts` | Partículas de explosión, impactos, estelas de balas y efectos al recoger items. | Verificado en Canvas loop. | Ninguno. |
| **Diseño UI / Estética Sci-Fi y Pantallas** | **Completo** | `frontend/src/index.css`, `frontend/src/screens/*.ts` | Tema espacial oscuro con tipografías Orbitron/Rajdhani, overlays de pausa, recarga, recuento y HUD responsivo. | `e2e/game.spec.ts` | Ninguno. |
| **Pruebas Unitarias y E2E** | **Parcial** | `backend/tests/*.ts`, `frontend/src/__tests__/*.ts`, `frontend/e2e/*.ts` | 17/17 unit tests pasadas y 5/5 E2E Playwright pasadas. | `npm run test` y `npx playwright test` | Al ejecutar `npm run test` en el root, Vitest en `frontend` intenta ejecutar `e2e/game.spec.ts` y falla por falta de configuración de exclusión en `vite.config.ts`. |

---

## 🚨 Lista de Errores y Hallazgos Ordenados por Severidad

### Severidad Alta 🔴

1. **Configuración de Vitest en Frontend intentando ejecutar archivos Playwright E2E**:
   - **Descripción**: Al ejecutar el comando unificado de monorepo `npm run test`, Vitest en la carpeta `frontend` incluye por defecto los archivos `*.spec.ts`, intentando ejecutar `frontend/e2e/game.spec.ts`. Esto lanza un error de ejecución porque `test.describe` de Playwright no es compatible con el runner de Vitest.
   - **Ubicación**: `frontend/vite.config.ts` o `frontend/package.json`.
   - **Impacto**: El comando raíz `npm run test` falla a pesar de que todas las unit tests (17/17) y todas las E2E tests (5/5) pasan de forma independiente.

2. **Falta de Reproducción Visual Interactiva del Sistema de Replays en UI**:
   - **Descripción**: El motor graba las instantáneas de entrada por cuadro (`ReplaySystem.ts`) y la API backend almacena y devuelve las repeticiones (`/api/replays`), pero la pantalla de historial de usuario (`HistoryScreen.tsx`) no instancía el bucle de reproducción en el Canvas al presionar el botón "WATCH".
   - **Ubicación**: `frontend/src/screens/HistoryScreen.tsx` y `frontend/src/App.tsx`.
   - **Impacto**: Requisito de reproducción visual de partidas parcialmente incompleto en la interfaz de usuario.

---

### Severidad Media 🟡

3. **Uso de tipos `any` en la Máquina de Estados de IA (`StateMachine.ts`)**:
   - **Descripción**: La interfaz `StateContext` declara `enemy: any; player: any; tileMap: any; enemies: any[]`.
   - **Ubicación**: `frontend/src/game/ai/StateMachine.ts`.
   - **Impacto**: Pérdida de verificación de tipos estáticos en el subsistema de IA.

4. **Uso de `Math.random()` directo en la dispersión de armas en lugar del PRNG sembrado**:
   - **Descripción**: En `Player.ts`, el cálculo del ángulo de dispersión de proyectiles y el cálculo de golpes críticos utiliza `Math.random()` en lugar de la instancia de `SeededRandom`.
   - **Ubicación**: `frontend/src/game/entities/Player.ts`.
   - **Impacto**: Puede introducir leves inconsistencias no deterministas durante la reproducción exacta de replays grabados.

5. **Clave secreta JWT fallback por defecto en entorno de producción**:
   - **Descripción**: `JWT_SECRET` utiliza `'sector-omega-dev-secret'` si `process.env.JWT_SECRET` no está definido.
   - **Ubicación**: `backend/src/middleware/auth.ts`.
   - **Impacto**: Riesgo de seguridad si se despliega sin configurar variables de entorno.

---

### Severidad Baja 🟢

6. **Requisito implícito del AudioContext de Web Audio API**:
   - **Descripción**: Los navegadores modernos bloquean la reproducción de audio sintético hasta que el usuario interactúa activamente (click o tecla) con la página.
   - **Ubicación**: `frontend/src/game/effects/SoundManager.ts`.
   - **Impacto**: Mensaje de advertencia benigno en la consola del navegador si se intenta reproducir sonido antes del primer click del usuario.

---

## ❓ Requisitos que No Pudieron Ser Verificados en esta Fase

1. **Despliegue a producción en plataforma Serverless/PaaS remota**:
   - *Razón*: Se verificó localmente la compilación de producción (`dist/`), el servidor en puerto 3001 y el servidor de vista previa de Vite en Windows, pero no se ha realizado un despliegue remoto a producción (p. ej. Vercel / Render / AWS).

---

## 🧪 Pruebas Adicionales Recomendadas

1. **Exclusión explícita de `e2e/**` en `frontend/vite.config.ts`**:
   - Configurar `test.exclude: ['**/node_modules/**', '**/dist/**', 'e2e/**']` en el archivo de configuración de Vite para que `npm run test` pase de forma impecable en todo el monorepo.
2. **Prueba unitaria para la Máquina de Estados de IA (`StateMachine.test.ts`)**:
   - Crear una prueba unitaria que valide las transiciones de estados (`patrol` -> `chase` -> `attack` -> `flee`) ante cambios de distancia y vida.
3. **Prueba unitaria para la resolución de colisiones AABB (`CollisionSystem.test.ts`)**:
   - Validar el empuje de entidades fuera de paredes al colisionar.

---

## ⏱️ Estimación de Prioridad de Correcciones

1. **Prioridad 1 (Inmediata)**: Excluir la carpeta `e2e/` en `frontend/vite.config.ts` para lograr un reporte de `npm run test` 100% limpio en la raíz del monorepo.
2. **Prioridad 2 (Funcionalidad)**: Implementar la vista del reproductor de replays en `HistoryScreen.tsx` vinculando `ReplaySystem.startPlayback()` con el canvas de juego.
3. **Prioridad 3 (Refactorización de Tipos)**: Sustituir `any` por tipos explícitos en `StateMachine.ts`.
4. **Prioridad 4 (Determinismo)**: Migrar las llamadas a `Math.random()` en `Player.ts` hacia la instancia de `SeededRandom`.
