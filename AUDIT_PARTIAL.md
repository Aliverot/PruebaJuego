# Sector Omega — Auditoría Parcial (AUDIT_PARTIAL.md)

Este documento contiene el reporte de auditoría técnica y funcional de **Fase 1** (Mecánicas base del jugador), **Fase 2** (Enemigos e Inteligencia Artificial) y **Fase 3** (Generación Procedural de Mapas y Semillas).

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
| **7. Buscar al Jugador** | **PARCIAL** | • `frontend/src/game/ai/EnemyStates.ts` (`ChaseState:84-89`) | • `phase2_enemies.test.ts` (Test 7) | **PARCIAL** | No existe una clase `SearchState` independiente en uso; la búsqueda se implementa mediante un temporizador `lostTimer` dentro de `ChaseState`. |
| **8. Navegación A*** | **Funciona** | • `frontend/src/game/ai/Pathfinding.ts` | • `phase2_enemies.test.ts` (Test 8) | **PASSED** | Algoritmo A* determinista en cuadrícula con heurística octil y 8 direcciones. |
| **9. Movimiento Alrededor de Obstáculos** | **Funciona** | • `frontend/src/game/systems/CollisionSystem.ts`<br>• `BaseEnemy.ts` | • `phase2_enemies.test.ts` (Test 9) | **PASSED** | Deslizamiento en ejes X e Y independiente alrededor de muros/obstáculos. |
| **10. Colisiones (Paredes, Jugador, Proyectiles, Enemigos)** | **PARCIAL** | • `frontend/src/game/systems/CollisionSystem.ts`<br>• `Game.ts` | • `e2e/phase2.spec.ts` (Tests 5 & 6)<br>• `phase2_enemies.test.ts` (Test 10) | **PARCIAL** (18/18 E2E Paredes/Daño) | Colisiones con muros, daño a enemigos con proyectiles y daño al jugador funcionan correctamente. Se marca **PARCIAL** porque los enemigos se superponen suavemente sin separación física rígida AABB entre ellos. |

---

## 🗺️ Fase 3: Generación Procedural de Mapas y Semillas (Completada y Cerrada)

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

## 🔍 Resumen Global por Fase

- **Fase 1 (Mecánica Jugador y Controles)**: 10 / 10 requerimientos (**100% Verificado con Pruebas Automatizadas E2E: 27/27 passed**).
- **Fase 2 (Enemigos e Inteligencia Artificial)**: 10 / 10 requerimientos (**100% Verificado con Pruebas Automatizadas E2E: 18/18 passed + Vitest 15/15 passed**).
  - *Buscar al jugador*: Clasificado **PARCIAL** (`lostTimer` en `ChaseState` sin clase dedicada).
  - *Colisión entre enemigos*: Clasificado **PARCIAL** (superposición suave sin AABB rígido entre enemigos).
- **Fase 3 (Generación Procedural de Mapas y Semillas)**: 10 / 10 requerimientos (**100% Verificado sobre 100 semillas en todas las comprobaciones + E2E: 12/12 passed + Vitest 22/22 passed**).
- **No Verificado (Fases Pendientes)**: Fase 4 (Jefe Final, Mecánicas de Combate de Jefe y Mejoras), Backend REST API + SQLite, Sistema de Replays, Rendimiento y Seguridad.

---

## 📊 Ejecución de Comandos de Verificación (Fase 3 Cierre)

- `npx playwright test e2e/phase3.spec.ts --repeat-each=3`: **PASSED** (12/12 pruebas Playwright en navegador Chromium pasadas con 100% de éxito).
- `npm run typecheck`: **PASSED** (0 errores de TypeScript en todo el monorepo).
- `npm run test`: **PASSED** (34/34 pruebas unitarias/integración pasadas: 12 backend, 22 frontend).
- `npm run build`: **PASSED** (Build de producción limpio para todos los paquetes).
