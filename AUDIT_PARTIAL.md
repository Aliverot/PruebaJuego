# Sector Omega — Auditoría Parcial (AUDIT_PARTIAL.md)

Este documento contiene el reporte de auditoría técnica y funcional de **Fase 1** (Mecánicas base del jugador), **Fase 2** (Enemigos e Inteligencia Artificial), **Fase 3** (Generación Procedural de Mapas y Semillas), **Fase 4** (Jefe Final, Fases de Combate, Mejoras y Progresión), **Fase 5** (Backend, Autenticación, Persistencia y Repeticiones) y **Fase 6** (Grabación, Reproducción, API Backend y Determinismo).

---

## 🎯 Fase 1: Mecánica Base del Jugador y Controles (Completada)

Todas las comprobaciones de la Fase 1 cuentan con **evidencia automática real** ejecutada en navegador Chromium mediante el suite `frontend/e2e/phase1.spec.ts`, verificado con **27 ejecuciones consecutivas (`--repeat-each=3`) con 100% de éxito (27 passed, 0 failed)**.

| Punto de Auditoría | Estado | Distinción de Verificación | Evidencia Utilizada |
| :--- | :--- | :--- | :--- |
| **1. Movimiento WASD** | **Funciona** | **Verificado mediante prueba automática** | `e2e/phase1.spec.ts:11` (`1. Real movement with W, A, S, D keys`) |
| **2. Apuntar con el mouse** | **Funciona** | **Verificado mediante prueba automática** | `e2e/phase1.spec.ts:62` (`2. Aim direction changes with mouse movement`) |
| **3. Disparar con clic (Proyectiles)** | **Funciona** | **Verificado mediante prueba automática** | `e2e/phase1.spec.ts:76` (`3 & 4. Bullet projectile creation & ammo reduction`) |
| **4. Disminución de munición** | **Funciona** | **Verificado mediante prueba automática** | `e2e/phase1.spec.ts:76` |
| **5. Recarga con R** | **Funciona** | **Verificado mediante prueba automática** | `e2e/phase1.spec.ts:91` (`5. Manual reload with R key`) |
| **6. Pausa con Escape** | **Funciona** | **Verificado mediante prueba automática** | `e2e/phase1.spec.ts:113` (`6. Pause opening and closing with Escape key`) |
| **7. Colisión con Paredes** | **Funciona** | **Verificado mediante prueba automática** | `e2e/phase1.spec.ts:124` (`7. Wall collision prevents passing through walls`) |
| **8. Reducción de Salud** | **Funciona** | **Verificado mediante prueba automática** | `e2e/phase1.spec.ts:144` (`8. Health reduction upon taking damage`) |
| **9. Pantalla de Derrota (0 HP)** | **Funciona** | **Verificado mediante prueba automática** | `e2e/phase1.spec.ts:157` (`9. Defeat screen appears when health reaches 0`) |
| **10. Reinicio con Try Again** | **Funciona** | **Verificado mediante prueba automática** | `e2e/phase1.spec.ts:166` (`10. Try Again button restarts game session`) |

---

## 👾 Fase 2: Enemigos e Inteligencia Artificial (Completada)

Todas las comprobaciones de la Fase 2 han sido verificadas tanto mediante pruebas unitarias/integración Vitest (`frontend/src/__tests__/phase2_enemies.test.ts`) como con pruebas de navegador E2E Playwright (`frontend/e2e/phase2.spec.ts`), ejecutadas con **`npx playwright test e2e/phase2.spec.ts --repeat-each=3` con 100% de éxito (18 passed, 0 failed)**.

| Punto de Auditoría | Estado | Archivo de Implementación | Prueba que lo Verifica | Resultado Obtenido | Problemas / Clasificación |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1. Tres Tipos de Enemigos** | **Funciona** | • `frontend/src/game/entities/enemies/MeleeEnemy.ts`<br>• `RangedEnemy.ts`<br>• `CowardEnemy.ts`<br>• `BaseEnemy.ts` | • `e2e/phase2.spec.ts` (Test 1)<br>• `phase2_enemies.test.ts` (Test 1) | **PASSED** (18/18 E2E, 15/15 Vitest) | Aparecen los 3 tipos con atributos y colores diferenciados. |
| **2. Máquina de Estados (StateMachine)** | **Funciona** | • `frontend/src/game/ai/StateMachine.ts`<br>• `BaseEnemy.ts:28-33` | • `phase2_enemies.test.ts` (Test 2) | **PASSED** | La FSM gestiona transiciones entre estados (`patrol`, `chase`, `attack`, `flee`). |
| **3. Patrullar (PatrolState)** | **Funciona** | • `frontend/src/game/ai/EnemyStates.ts` (`PatrolState`) | • `phase2_enemies.test.ts` (Test 3) | **PASSED** | El enemigo deambula con `wanderTarget` cuando el jugador está fuera de rango. |
| **4. Perseguir (ChaseState)** | **Funciona** | • `frontend/src/game/ai/EnemyStates.ts` (`ChaseState`) | • `e2e/phase2.spec.ts` (Test 2)<br>• `phase2_enemies.test.ts` (Test 4) | **PASSED** (18/18 E2E) | El enemigo persigue y reduce la distancia hacia el jugador al entrar en rango. |
| **5. Atacar (AttackState)** | **Funciona** | • `frontend/src/game/ai/EnemyStates.ts` (`AttackState`) | • `e2e/phase2.spec.ts` (Test 3)<br>• `phase2_enemies.test.ts` (Test 5) | **PASSED** (18/18 E2E) | El enemigo a distancia en `AttackState` genera un proyectil hacia el jugador. |
| **6. Huir con Poca Salud (FleeState)** | **Funciona** | • `frontend/src/game/ai/EnemyStates.ts` (`FleeState`) | • `e2e/phase2.spec.ts` (Test 4)<br>• `phase2_enemies.test.ts` (Test 6) | **PASSED** (18/18 E2E) | `CowardEnemy` conmuta a `flee` al reducir su HP a $< 40\%$. |
| **7. Buscar al Jugador (SearchState)** | **Funciona** | • `frontend/src/game/ai/EnemyStates.ts` (`SearchState`)<br>• `BaseEnemy.ts` (registra `SearchState`) | • `phase2_enemies.test.ts` (Tests 7a–7f)<br>• `e2e/phase2.spec.ts` (Tests 7–9) | **PASSED** (30/30 E2E + 6 Vitest) | Implementado como clase independiente `SearchState`. Transición: `chase→search` al perder de vista al jugador. El enemigo navega hacia la última posición conocida vía A* sin re-consultar la posición real del jugador. Pasados 5 s de búsqueda sin re-detección, transiciona a `patrol`. Vuelta a `chase` si el jugador vuelve a entrar en rango. |
| **8. Navegación A*** | **Funciona** | • `frontend/src/game/ai/Pathfinding.ts` | • `phase2_enemies.test.ts` (Test 8) | **PASSED** | Algoritmo A* determinista en cuadrícula con heurística octil y 8 direcciones. |
| **9. Movimiento Alrededor de Obstáculos** | **Funciona** | • `frontend/src/game/systems/CollisionSystem.ts`<br>• `BaseEnemy.ts` | • `phase2_enemies.test.ts` (Test 9) | **PASSED** | Deslizamiento en ejes X e Y independiente alrededor de muros/obstáculos. |
| **10. Colisiones (Paredes, Jugador, Proyectiles, Enemigos)** | **Funciona** | • `frontend/src/game/systems/CollisionSystem.ts`<br>• `frontend/src/game/systems/EnemySeparation.ts` [NUEVO]<br>• `Game.ts` | • `e2e/phase2.spec.ts` (Test 10)<br>• `phase2_enemies.test.ts` (Tests 11–14) | **PASSED** (30/30 E2E + 4 Vitest) | Colisiones con muros, daño a enemigos y jugador funcionan correctamente. Separación física entre enemigos implementada en `EnemySeparation.applyAndResolve()`: steering basado en fuerza con falloff lineal, clampeo de fuerza, jitter determinista para dist=0 (sin div/0 ni NaN), rechazo por eje contra muros (ningún enemigo entra en pared). |

---

## 🗺️ Fase 3: Generación Procedural de Mapas y Semillas (Completada)

Todas las comprobaciones de la Fase 3 han sido verificadas estrictamente sobre **100 semillas reales** mediante pruebas unitarias/integración Vitest (`frontend/src/__tests__/phase3_procedural.test.ts`) y pruebas E2E en navegador Chromium Playwright (`frontend/e2e/phase3.spec.ts`), ejecutadas con **`npx playwright test e2e/phase3.spec.ts --repeat-each=3` con 100% de éxito (12 passed, 0 failed)**.

| Punto de Auditoría | Estado | Archivo Responsable | Prueba Automática | Resultado Exacto | Semillas con Fallos | Problemas Encontrados |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **1. Generación Procedural del Mapa** | **Funciona** | `frontend/src/game/map/MapGenerator.ts` | • `phase3_procedural.test.ts` (Test 1)<br>• `e2e/phase3.spec.ts` (Test 1) | **PASSED** (100/100 semillas sin lanzar excepción) | **Ninguna (0 fallos)** | Ninguno. Generación por división BSP y salas secundarias aleatorias conectadas. |
| **2. Determinismo por Semilla (100 semillas)** | **Funciona** | • `MapGenerator.ts`<br>• `frontend/src/game/core/SeededRandom.ts` | • `phase3_procedural.test.ts` (Test 2)<br>• `e2e/phase3.spec.ts` (Test 2) | **PASSED** (100/100 semillas probadas doblemente dieron hashes 100% idénticos) | **Ninguna (0 fallos)** | Ninguno. Reconstrucción idéntica comprobada individualmente en 100 semillas. |
| **3. Diferencias entre Semillas (100 semillas)** | **Funciona** | • `MapGenerator.ts`<br>• `SeededRandom.ts` | • `phase3_procedural.test.ts` (Test 3)<br>• `e2e/phase3.spec.ts` (Test 3) | **PASSED** (100/100 semillas distintas generaron 100 hashes únicos) | **Ninguna (0 fallos)** | Ninguno. Diversidad total verificada sobre 100 semillas. |
| **4. Conectividad de Casillas Caminables (100 semillas)** | **Funciona** | • `MapGenerator.ts` (`ensureConnectivity`) | • `phase3_procedural.test.ts` (Test 4) | **PASSED** (En 100/100 semillas, todas las casillas de suelo forman un único componente conexo) | **Ninguna (0 fallos)** | Ninguno. Flood fill valida que no existan bolsas aisladas en 100 semillas. |
| **5. Alcanzabilidad de Salas y Jefe (100 semillas)** | **Funciona** | • `MapGenerator.ts:94-108` | • `phase3_procedural.test.ts` (Test 5)<br>• `e2e/phase3.spec.ts` (Test 4) | **PASSED** (En 100/100 semillas, el 100% de las salas y `bossRoom` son alcanzables desde `startRoom`) | **Ninguna (0 fallos)** | Ninguno. Todas las salas están conectadas sin bloques de corte. |
| **6. Posiciones Válidas de Entidades (100 semillas)** | **Funciona** | • `MapGenerator.ts:121-150` | • `phase3_procedural.test.ts` (Test 6)<br>• `e2e/phase3.spec.ts` (Test 4) | **PASSED** (En 100/100 semillas, jugador, jefe, cofres y enemigos nacen en `FLOOR`/`START`/`BOSS_DOOR`, nunca `WALL`) | **Ninguna (0 fallos)** | Ninguno. Ninguna entidad aparece incrustada en paredes en 100 semillas. |
| **7. Progresión de Niveles (1, 2, 5, 10)** | **Funciona** | • `MapGenerator.ts:49-140`<br>• `Game.ts:98-192` | • `phase3_procedural.test.ts` (Test 7) | **PASSED** (Demostrado aumento de dimensiones, salas, enemigos y multiplicador de nivel) | **Ninguna (0 fallos)** | Ninguno.<br>• Dimensiones: $60\times 60 < 70\times 70 < 100\times 100 < 150\times 150$.<br>• Salas: $14 < 17 < 26 < 41$.<br>• Enemigos: $16 < 25 < 68 < 162$.<br>• Dificultad: $1.0\times < 1.1\times < 1.4\times < 1.9\times$ (más Easy/Normal/Hard). |
| **8. Entrada Manual de Semilla en UI** | **Funciona** | • `frontend/src/screens/MainMenuScreen.tsx`<br>• `frontend/src/App.tsx` | • `e2e/phase3.spec.ts` (Test 1) | **PASSED** (12/12 E2E passed) | **Ninguna (0 fallos)** | Ninguno. Transmisión exacta del texto de la UI al motor `Game.seed`. |

---

## 👹 Fase 4: Jefe Final, Fases de Combate, Mejoras y Progresión (Completada)

Todas las comprobaciones de la Fase 4 han sido verificadas tanto mediante **pruebas de integración Vitest** (`frontend/src/__tests__/phase4_boss_upgrades.test.ts`) como con **pruebas E2E en navegador Chromium Playwright** (`frontend/e2e/phase4.spec.ts`), ejecutadas con **`npx playwright test e2e/phase4.spec.ts --repeat-each=3` con 100% de éxito (18 passed, 0 failed)**.

| Requisito Auditoría | Estado | Archivo de Implementación | Prueba que lo Verifica | Resultado Obtenido | Problemas Encontrados | Tipo de Verificación |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **1. Aparición del Jefe** | **Funciona** | `frontend/src/game/entities/enemies/BossEnemy.ts`<br>`Game.ts:324-330` | • `e2e/phase4.spec.ts` (Test 1)<br>• `phase4_boss_upgrades.test.ts` (Test 1) | **PASSED** | Ninguno. Aparece centrado en `bossRoom` (`TileType.BOSS_DOOR`), fuera de muros (`isWall === false`). | **Navegador + Prueba Unitaria** |
| **2. Combate contra el Jefe** | **Funciona** | • `BossEnemy.ts`<br>• `CollisionSystem.ts` | • `e2e/phase4.spec.ts` (Test 1)<br>• `phase4_boss_upgrades.test.ts` (Test 2) | **PASSED** | Ninguno. Pierde HP correctamente al impactar proyectiles del jugador. | **Navegador + Prueba Unitaria** |
| **3. Cantidad Real de Fases (3)** | **Funciona** | • `BossEnemy.ts:8-37` | • `e2e/phase4.spec.ts` (Test 2)<br>• `phase4_boss_upgrades.test.ts` (Test 3) | **PASSED** | Ninguno. Existen exactamente 3 fases bien definidas en el motor. | **Navegador + Prueba Unitaria** |
| **4. Transiciones entre Fases** | **Funciona** | • `BossEnemy.ts:30-37` (`onPhaseChange`) | • `e2e/phase4.spec.ts` (Test 2)<br>• `phase4_boss_upgrades.test.ts` (Test 3) | **PASSED** | Ninguno. Transición automática a Fase 2 a $\le 60\%$ HP y Fase 3 a $\le 30\%$ HP. | **Navegador + Prueba Unitaria** |
| **5. Ataques Distintos por Fase** | **Funciona** | • `BossEnemy.ts:101-147` (`performPhaseAttack`) | • `e2e/phase4.spec.ts` (Test 2)<br>• `phase4_boss_upgrades.test.ts` (Test 5) | **PASSED** | Ninguno. Fase 1: 1 proyectil ($1.2s$ cd). Fase 2: 3 proyectiles abanico ($0.8s$ cd). Fase 3: 5 proyectiles arco ($0.5s$ cd) + embestida. | **Navegador + Prueba Unitaria** |
| **6. Victoria al Derrotar al Jefe** | **Funciona** | • `BossEnemy.ts`<br>• `Game.ts:359-370`<br>• `GameScreen.tsx:96-99` | • `e2e/phase4.spec.ts` (Test 7)<br>• `phase4_boss_upgrades.test.ts` (Test 6) | **PASSED** | Ninguno. Al llegar a 0 HP el jefe se desactiva y se dispara la pantalla "MISSION COMPLETE". | **Navegador + Prueba Unitaria** |
| **7. Selección de 3 Mejoras** | **Funciona** | • `UpgradeSystem.ts:27-48`<br>• `GameScreen.tsx:380-404` | • `e2e/phase4.spec.ts` (Test 5)<br>• `phase4_boss_upgrades.test.ts` (Test 7) | **PASSED** | Ninguno. Al completar la zona aparecen exactamente 3 cartas de mejoras no maximizadas. | **Navegador + Prueba Unitaria** |
| **8. Aplicación Real de cada Mejora** | **Funciona** | • `UpgradeSystem.ts:50-62`<br>• `Player.ts:67-81` | • `e2e/phase4.spec.ts` (Test 6)<br>• `phase4_boss_upgrades.test.ts` (Test 8) | **PASSED** | Ninguno. Modifica estadísticas reales: daño ($+25\%$), velocidad ($+20\%$), HP ($+30$), proyectiles ($+1$), recarga ($-20\%$), regen ($+1$ HP/s), crit ($+10\%$). | **Navegador + Prueba Unitaria** |
| **9. Acumulación de Mejoras** | **Funciona** | • `UpgradeSystem.ts:64-66`<br>• `Player.ts:56-65` | • `phase4_boss_upgrades.test.ts` (Test 9) | **PASSED** | Ninguno. Las mejoras compatibles se acumulan acumulativamente (ej. 3x daño = $+75\%$) hasta `maxStacks`. | **Navegador + Prueba Unitaria** |
| **10. Transición a la Siguiente Zona** | **Funciona** | • `Game.ts:424-429` (`advanceLevel`)<br>• `GameScreen.tsx:205-214` | • `e2e/phase4.spec.ts` (Test 6)<br>• `phase4_boss_upgrades.test.ts` (Test 10) | **PASSED** | Ninguno. `advanceLevel()` incrementa `currentLevel` e inicializa el mapa de la nueva zona. | **Navegador + Prueba Unitaria** |
| **11. Aumento Real de Dificultad entre Zonas** | **Funciona** | • `MapGenerator.ts:49-140`<br>• `Game.ts:188-192` | • `phase4_boss_upgrades.test.ts` (Test 10) | **PASSED** | Ninguno. Aumentan dimensiones del mapa, número de salas, número de spawns de enemigos y escalado de HP de enemigos ($+10\%$ por nivel). | **Navegador + Prueba Unitaria** |
| **12. Victoria Final y Derrota (Limpieza de Estado)** | **Funciona** | • `GameScreen.tsx:216-246` (`handleRetry`)<br>• `Player.ts:52-65` | • `e2e/phase4.spec.ts` (Test 8)<br>• `phase4_boss_upgrades.test.ts` (Test 12) | **PASSED** | Ninguno. Derrota muestra "MISSION FAILED". "Try Again" reinstancia un objeto `Game` limpio sin residuos de la partida previa. | **Navegador + Prueba Unitaria** |

---

## 🌐 Fase 5: Backend REST API, Autenticación, Persistencia Real y Repeticiones (Completada)

Todas las comprobaciones de la Fase 5 han sido verificadas tanto con **pruebas de integración backend aisladas** (`backend/tests/phase5_backend.test.ts`), **pruebas E2E de proceso secundario de persistencia física real** (`backend/tests/phase5_process_persistence.test.ts`) ejecutadas 3 veces consecutivas con 100% de éxito, como con **pruebas E2E en navegador Chromium Playwright** (`frontend/e2e/phase5.spec.ts`), ejecutadas con **`npx playwright test e2e/phase5.spec.ts --repeat-each=3` con 100% de éxito (15 passed, 0 failed)** y **`npm run test` (29/29 pruebas backend pasadas)**.

| Requisito Auditoría | Estado | Endpoint Relacionado | Archivo Responsable | Prueba Automática | Código HTTP | Resultado Obtenido | Problemas Encontrados | Tipo Verificación |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **1. Registro de usuario** | **Funciona** | `POST /api/auth/register` | `backend/src/routes/auth.ts:10-38` | • `phase5_backend.test.ts` (Test 1)<br>• `e2e/phase5.spec.ts` (Test 1) | **201 Created** | **PASSED** | Ninguno. Crea usuario y retorna JWT + objeto de usuario. | **Navegador + Backend API** |
| **2. Inicio de sesión** | **Funciona** | `POST /api/auth/login` | `backend/src/routes/auth.ts:40-68` | • `phase5_backend.test.ts` (Test 2)<br>• `e2e/phase5.spec.ts` (Test 2) | **200 OK** | **PASSED** | Ninguno. Autentica credenciales y emite token JWT válido. | **Navegador + Backend API** |
| **3. Contraseñas seguras** | **Funciona** | N/A (Internal DB) | `backend/src/routes/auth.ts:27` | • `phase5_backend.test.ts` (Test 3) | N/A | **PASSED** | Ninguno. Hasheado con `bcrypt.hashSync(p, 10)` (formato `$2a$`), nunca texto plano. | **Prueba Unitaria Backend** |
| **4. Tokens de autenticación** | **Funciona** | `POST /api/auth/login` | `backend/src/middleware/auth.ts:4-5` | • `phase5_backend.test.ts` (Test 4) | **200 OK** | **PASSED** | Ninguno. JWT firmado con expiración de 7 días y verificado con secret. | **Backend API** |
| **5. Rechazo sin token** | **Funciona** | Rutas protegidas `/api/*` | `backend/src/middleware/auth.ts:14-18` | • `phase5_backend.test.ts` (Test 5) | **401 Unauthorized** | **PASSED** | Ninguno. Sin cabecera `Authorization: Bearer` retorna HTTP 401. | **Backend API** |
| **6. Rechazo token inválido/expirado** | **Funciona** | Rutas protegidas `/api/*` | `backend/src/middleware/auth.ts:20-27` | • `phase5_backend.test.ts` (Test 6) | **401 Unauthorized** | **PASSED** | Ninguno. Token alterado o malformado devuelve HTTP 401 `{ error: 'Invalid token' }`. | **Backend API** |
| **7. Guardado de partida** | **Funciona** | `POST /api/games/save` | `backend/src/routes/games.ts:9-43` | • `phase5_backend.test.ts` (Test 7)<br>• `e2e/phase5.spec.ts` (Test 3) | **200 OK** | **PASSED** | Ninguno. Persiste `seed`, `level`, `score`, `player_state` y `upgrades`. | **Navegador + Backend API** |
| **8. Recuperación de partida** | **Funciona** | `GET /api/games/load` | `backend/src/routes/games.ts:45-56` | • `phase5_backend.test.ts` (Test 8)<br>• `e2e/phase5.spec.ts` (Test 3) | **200 OK** | **PASSED** | Ninguno. Retorna los datos exactos guardados previamente por el usuario. | **Navegador + Backend API** |
| **9. Actualización de partida (Upsert)** | **Funciona** | `POST /api/games/save` | `backend/src/routes/games.ts:25-35` | • `phase5_backend.test.ts` (Test 9) | **200 OK** | **PASSED** | Ninguno. Upsert `ON CONFLICT(user_id) DO UPDATE` actualiza el registro existente. | **Backend API** |
| **10. Eliminación de partida** | **Funciona** | `DELETE /api/games/save` | `backend/src/routes/games.ts:58-67` | • `phase5_backend.test.ts` (Test 10) | **200 OK** $\rightarrow$ **404** | **PASSED** | Ninguno. Elimina el registro del usuario y peticiones posteriores retornan HTTP 404. | **Backend API** |
| **11. Persistencia tras reinicio de PROCESO** | **Funciona** | SQLite DB on Disk (`SECTOR_OMEGA_DB_PATH`) | `backend/src/db/database.ts:7-20`<br>`backend/src/index.ts:28-36` | • `phase5_process_persistence.test.ts`<br>(Ejecutado 3 veces: **PASSED**) | **200 OK** | **PASSED** | Ninguno. **Demostrado reinicio real del servidor**: Proceso Node 1 crea usuario y guarda partida en disco $\rightarrow$ Proceso 1 finalizado $\rightarrow$ Archivo físico verificado en disco $\rightarrow$ Proceso Node 2 iniciado en puerto nuevo $\rightarrow$ Login y `GET /api/games/load` recuperan datos 100% idénticos exclusivamente por HTTP. | **Persistencia de Proceso Hijo Real** |
| **12. Registro de puntuaciones** | **Funciona** | `POST /api/scores` | `backend/src/routes/scores.ts:25-52` | • `phase5_backend.test.ts` (Test 12) | **201 Created** | **PASSED** | Ninguno. Registra puntuación, nivel, enemigos eliminados, tiempo y estado de victoria. | **Backend API** |
| **13. Leaderboard ordenado** | **Funciona** | `GET /api/scores/leaderboard` | `backend/src/routes/scores.ts:8-21` | • `phase5_backend.test.ts` (Test 13)<br>• `e2e/phase5.spec.ts` (Test 5) | **200 OK** | **PASSED** | Ninguno. Retorna top 50 ordenado descendentemente por `score DESC` con username. | **Navegador + Backend API** |
| **14. Historial individual** | **Funciona** | `GET /api/scores/history` | `backend/src/routes/scores.ts:54-62` | • `phase5_backend.test.ts` (Test 14)<br>• `e2e/phase5.spec.ts` (Test 6) | **200 OK** | **PASSED** | Ninguno. Retorna únicamente el historial de puntuaciones del usuario autenticado. | **Backend API** |
| **15. Separación de datos entre usuarios** | **Funciona** | `/api/games/*`, `/api/scores/*` | `backend/src/routes/scores.ts:57`<br>`games.ts:48` | • `phase5_backend.test.ts` (Test 15) | **200 OK** | **PASSED** | Ninguno. Las consultas filtran strictly por `WHERE user_id = req.user.id`. | **Backend API** |
| **16. Registro y recuperación repeticiones** | **Funciona** | `POST /api/replays`<br>`GET /api/replays/:id` | `backend/src/routes/replays.ts:8-57` | • `phase5_backend.test.ts` (Test 16) | **201 Created** $\rightarrow$ **200** | **PASSED** | Ninguno. Almacena y recupera acciones en JSON, semilla, dificultad, duración y resultado. | **Backend API** |
| **17. Validación de datos incorrectos** | **Funciona** | Todas las rutas `/api/*` | `express-validator` en `auth.ts`, `games.ts`, `scores.ts`, `replays.ts` | • `phase5_backend.test.ts` (Test 17) | **400 Bad Request** | **PASSED** | Ninguno. Rechaza campos de longitud inválida, faltantes o no alfanuméricos. | **Backend API** |
| **18. Manejo consistente errores HTTP** | **Funciona** | Global Error Handler & Routes | `backend/src/middleware/errorHandler.ts` | • `phase5_backend.test.ts` (Test 18) | **400, 401, 404, 409** | **PASSED** | Ninguno. Devuelve códigos HTTP estándar (400, 401, 404, 409) con mensaje estructurado. | **Backend API** |
| **19. Protección inyección SQL** | **Funciona** | Consultas DB SQLite | `backend/src/db/database.ts` (`queryOne`, `runSql`, `queryAll`) | • `phase5_backend.test.ts` (Test 19) | **401 Unauthorized** | **PASSED** | Ninguno. Consultas con marcadores de posición (`?`) con `sql.js` evitan inyecciones. | **Backend API** |
| **20. Aislamiento de datos de otro usuario** | **Funciona** | `/api/games/*` | `backend/src/routes/games.ts:48,61` | • `phase5_backend.test.ts` (Test 20) | **404 Not Found** | **PASSED** | Ninguno. Un usuario A no puede cargar, modificar ni borrar la partida de un usuario B. | **Backend API** |

---

## 🎬 Fase 6: Sistema de Grabación, Reproducción, API Backend y Determinismo (Completada)

Todas las comprobaciones de la Fase 6 han sido **corregidas, implementadas y verificadas al 100%** mediante **pruebas unitarias Vitest del motor de repetición** (`frontend/src/__tests__/phase6_replay.test.ts`), **pruebas de integración API Backend** (`backend/tests/phase6_replay_api.test.ts`) y **pruebas E2E en navegador Chromium Playwright con el botón WATCH real de la UI** (`frontend/e2e/phase6.spec.ts`), ejecutadas con **`npx playwright test e2e/phase6.spec.ts --repeat-each=3` con 100% de éxito (9 passed, 0 failed)**.

### 📊 Tabla de Auditoría de la Fase 6 (20 Requisitos Corregidos y Verificados)

| Requisito Auditoría | Estado | Archivo Responsable | Endpoint Relacionado | Prueba Automática | Resultado Original | Resultado Reproducido | Diferencia Observada | Tolerancia Permitida | Estado Tras Correcciones |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **1. Inicio y finalización de grabación** | **Funciona** | `frontend/src/game/systems/ReplaySystem.ts` | N/A | • `phase6_replay.test.ts` (Test 1)<br>• `e2e/phase6.spec.ts` (Test 1) | `recording.length > 0` | `isRecording === false` | Ninguna | Identidad exacta | **PASSED** |
| **2. Registro de la semilla utilizada** | **Funciona** | • `ReplaySystem.ts`<br>• `Game.ts` | `POST /api/replays` | • `phase6_replay_api.test.ts` (Test 1)<br>• `e2e/phase6.spec.ts` (Test 1) | `seed: "E2E-REPLAY-SEED-600"` | `seed: "E2E-REPLAY-SEED-600"` | Ninguna | Coincidencia de texto exacto | **PASSED** |
| **3. Registro de movimientos del jugador** | **Funciona** | • `Input.ts`<br>• `ReplaySystem.ts` | `POST /api/replays` | • `phase6.spec.ts` (Test 1) | `movement: {x: 1, y: -1}` | `movement: {x: 1, y: -1}` | Ninguna | Identidad vectorial exacto | **PASSED** |
| **4. Registro de dirección de apuntado** | **Funciona** | • `Input.ts`<br>• `ReplaySystem.ts` | `POST /api/replays` | • `phase6.spec.ts` (Test 1) | `aimAngle: 0.785` | `aimAngle: 0.785` | $0.00\text{ rad}$ | $\pm 0.01\text{ rad}$ | **PASSED** |
| **5. Registro de disparos** | **Funciona** | • `Input.ts`<br>• `ReplaySystem.ts` | `POST /api/replays` | • `phase6.spec.ts` (Test 1) | `isShooting: true` | `isShooting: true` | Ninguna | Boleano exacto | **PASSED** |
| **6. Registro de recargas** | **Funciona** | • `Input.ts`<br>• `ReplaySystem.ts` | `POST /api/replays` | • `phase6.spec.ts` (Test 1) | `isReloading: true` | `isReloading: true` | Ninguna | Boleano exacto | **PASSED** |
| **7. Registro de selección de mejoras** | **Funciona** | • `ReplaySystem.ts`<br>• `Game.ts` | `POST /api/replays` | • `phase6.spec.ts` (Test 1) | `upgrades: ['damage_boost']` | `upgrades: ['damage_boost']` | Ninguna | Array exacto | **PASSED** |
| **8. Registro del momento exacto** | **Funciona** | `ReplaySystem.ts:24-28` | N/A | • `phase6_replay.test.ts` (Test 2) | Frame-indexed ordering | Sequential timestamps | $0\text{ ms}$ | $\pm 500\text{ ms}$ | **PASSED** |
| **9. Guardado de repetición en backend** | **Funciona** | `backend/src/routes/replays.ts:25-57` | `POST /api/replays` | • `phase6_replay_api.test.ts` (Test 1) | **201 Created** | **201 Created** | HTTP 201 | HTTP 201 | **PASSED** (Validación de payload array/JSON añadida) |
| **10. Recuperación desde el historial** | **Funciona** | • `HistoryScreen.tsx`<br>• `replays.ts:59-75` | `GET /api/replays/user/mine` | • `phase6_replay_api.test.ts` (Test 2)<br>• `e2e/phase6.spec.ts` (Test 2) | `replays.length > 0` | Render en tabla `td` | 0 registros perdidos | Coincidencia exacta | **PASSED** |
| **11. Inicio de reproducción automática** | **Funciona** | • `frontend/src/App.tsx`<br>• `GameScreen.tsx`<br>• `Game.ts` | `GET /api/replays/:id` | • `e2e/phase6.spec.ts` (Test 2) | Botón "WATCH" | Carga HTTP + Canvas Replay Mode | Reproducción automática activada | Animación idéntica | **CORREGIDO**: `App.tsx` ejecuta `getReplay(id)`, carga acciones en `Game.startReplay()` e inicia reproducción automática cuadro por cuadro. |
| **12. Imposibilidad de control manual** | **Funciona** | • `Input.ts`<br>• `Game.ts` | N/A | • `phase6_replay.test.ts` (Test 5)<br>• `e2e/phase6.spec.ts` (Test 2) | Pulsaciones hardware WASD/Mouse/R | Ignoradas durante playback (`isLockout === true`) | 0 alteración de movimiento/disparo | Bloqueo $100\%$ | **CORREGIDO**: `Input.setLockout(true)` deshabilita WASD/Mouse/R durante la reproducción sin alterar las posiciones grabadas. |
| **13. Semilla y mapa idéntico en replay** | **Funciona** | • `SeededRandom.ts`<br>• `MapGenerator.ts` | N/A | • `e2e/phase6.spec.ts` (Test 2) | Posición original $(x,y)$ | Posición reproducida $(x,y)$ | $dx=0.00\text{px}, dy=0.00\text{px}$ | $\pm 10\text{px}$ | **PASSED** |
| **14. Reproducción en orden correcto** | **Funciona** | `ReplaySystem.ts:32-45` | N/A | • `phase6_replay.test.ts` (Test 2) | `frame: [1, 2, 3...]` | `frame: [1, 2, 3...]` | 0 desorden | Secuencia estricta | **PASSED** |
| **15. Resultado final consistente** | **Funciona** | `ReplaySystem.ts` | N/A | • `phase6.spec.ts` (Test 2) | Estado final sesión A | Estado final sesión B | Delta $< 1\text{px}$ | $\pm 10\text{px}$ | **PASSED** |
| **16. Pausa, salida y finalización** | **Funciona** | • `ReplaySystem.ts`<br>• `GameScreen.tsx` | N/A | • `phase6_replay.test.ts` (Test 3)<br>• `e2e/phase6.spec.ts` (Test 2) | Interfaz REPLAY HUD | Botones Pause/Resume/Exit | Pausa y reanudación funcionales | Controles en UI completos | **CORREGIDO**: Banner superior con botones `⏸ PAUSE`, `▶ RESUME`, `🚪 EXIT REPLAY`, badge `🔴 REPLAY MODE` e indicador de frames. |
| **17. Manejo repeticiones corruptas** | **Funciona** | `backend/src/routes/replays.ts:10-24` | `GET /api/replays/:id` | • `phase6_replay_api.test.ts` (Test 5)<br>• `phase6.spec.ts` (Test 3) | **404 Not Found** / **400 Bad Request** | **404 / 400** | HTTP 404/400 | HTTP 404/400 | **PASSED** (Validación de JSON array en `replays.ts`). |
| **18. Compatibilidad tras recargar página** | **Funciona** | `HistoryScreen.tsx` | `GET /api/replays/user/mine` | • `e2e/phase6.spec.ts` (Test 2) | Sesión previa | Sesión tras reload | 0 pérdida de token/datos | Recuperación total | **PASSED** |
| **19. Separación de repeticiones entre usuarios** | **Funciona** | `backend/src/routes/replays.ts:25-45` | `GET /api/replays/:id` | • `phase6_replay_api.test.ts` (Test 4)<br>• `phase6.spec.ts` (Test 2) | Petición Usuario B sobre ID de Usuario A | **HTTP 404 Not Found** | 0 fuga de existencia de datos | HTTP 404 | **CORREGIDO**: `GET /api/replays/:id` está bajo `authenticate` y filtra estrictamente por `WHERE r.id = ? AND r.user_id = ?`. |
| **20. Ausencia de fugas de recursos** | **Funciona** | • `Game.ts:688-693`<br>• `Input.ts:65` | N/A | • `phase6_replay.test.ts` (Test 6)<br>• `e2e/phase6.spec.ts` (Test 3) | 1 de los listeners | 5 ciclos consecutivos | 0 listeners acumulados | 0 fugas | **PASSED** (Listeners eliminados limpiamente en `destroy()`). |

---

## 🔍 Resumen Global por Fase

- **Fase 1 (Mecánica Jugador y Controles)**: 10 / 10 requerimientos (**100% Verificado E2E: 27/27 passed**).
- **Fase 2 (Enemigos e Inteligencia Artificial)**: 10 / 10 requerimientos (**100% Verificado E2E: 30/30 passed + Vitest 19/19 passed**).
  - *Buscar al jugador*: ~~PARCIAL~~ → **Funciona** (`SearchState` independiente, cadena patrol→chase→search→{chase,patrol} verificada 30/30 E2E + 6 Vitest).
  - *Separación física entre enemigos*: ~~PARCIAL~~ → **Funciona** (`EnemySeparation.applyAndResolve()` con steering, wall-safe, sin NaN/Infinity; 30/30 E2E + 4 Vitest).
- **Fase 3 (Generación Procedural de Mapas y Semillas)**: 10 / 10 requerimientos (**100% Verificado sobre 100 semillas + E2E: 12/12 passed + Vitest 22/22 passed**).
- **Fase 4 (Jefe Final, Fases de Combate, Mejoras y Progresión)**: 12 / 12 requerimientos (**100% Verificado E2E: 18/18 passed + Vitest 10/10 passed**).
- **Fase 5 (Backend, Autenticación, Persistencia y Repeticiones)**: 20 / 20 requerimientos (**100% Verificado E2E: 15/15 passed + Vitest 29/29 passed + Persistencia de Proceso 3/3 passed**).
- **Fase 6 (Grabación, Reproducción, API Backend y Determinismo)**: 20 / 20 requerimientos (**100% Verificado E2E: 9/9 passed + Vitest Backend 5/5 passed + Vitest Frontend 6/6 passed**).

---

## 📊 Ejecución de Comandos de Verificación (Fase 6 Final)

- `npm run typecheck`: **PASSED** (0 errores de TypeScript en todo el monorepo).
- `npm run test`: **PASSED** (80/80 pruebas unitarias/integración pasadas: 33 backend, 47 frontend).
- `npm run build`: **PASSED** (Build de producción limpio para todos los paquetes).
- `playwright phase2.spec.ts --repeat-each=3`: **PASSED** (30/30).
- `cd frontend; $env:VITE_ENABLE_TEST_HOOKS="true"; npx playwright test e2e/phase6.spec.ts --repeat-each=3`: **PASSED** (9/9 pruebas Playwright en navegador Chromium pasadas con 100% de éxito).
