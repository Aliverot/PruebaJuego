import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/index';
import { getDb, initDb, queryOne } from '../src/db/database';
import jwt from 'jsonwebtoken';
import { JWT_SECRET } from '../src/middleware/auth';
import initSqlJs from 'sql.js';

describe('Phase 5 - Backend API, Auth, Persistence & Replays Integration Audit', () => {
  beforeEach(async () => {
    await initDb();
    const db = getDb();
    db.run(`
      DROP TABLE IF EXISTS replays;
      DROP TABLE IF EXISTS scores;
      DROP TABLE IF EXISTS game_saves;
      DROP TABLE IF EXISTS users;
    `);
    await initDb();
  });

  it('1. Registro de usuario: Crea cuenta y retorna token JWT y objeto de usuario (201)', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ username: 'useralpha', password: 'password123' });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeDefined();
    expect(res.body.data.user.username).toBe('useralpha');
  });

  it('2. Inicio de sesión: Autentica credenciales válidas y retorna token (200)', async () => {
    await request(app)
      .post('/api/auth/register')
      .send({ username: 'userbeta', password: 'password123' });

    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'userbeta', password: 'password123' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeDefined();
    expect(res.body.data.user.username).toBe('userbeta');
  });

  it('3. Contraseñas seguras: Almacena contraseña hasheada con bcrypt y nunca en texto plano', async () => {
    const plainPassword = 'mySecretPassword123';
    await request(app)
      .post('/api/auth/register')
      .send({ username: 'secureuser', password: plainPassword });

    const dbUser = queryOne('SELECT * FROM users WHERE username = ?', ['secureuser']) as any;
    expect(dbUser).toBeDefined();
    expect(dbUser.password_hash).not.toBe(plainPassword);
    expect(dbUser.password_hash).toMatch(/^\$2[ab]\$/); // bcrypt hash format
  });

  it('4. Tokens de autenticación: Emite tokens JWT válidos decodificables con la clave secreta', async () => {
    const regRes = await request(app)
      .post('/api/auth/register')
      .send({ username: 'jwttestuser', password: 'password123' });

    const token = regRes.body.data.token;
    const decoded = jwt.verify(token, JWT_SECRET) as any;
    expect(decoded.username).toBe('jwttestuser');
    expect(decoded.id).toBeDefined();
  });

  it('5. Rechazo de rutas protegidas sin token (401 Unauthorized)', async () => {
    const res = await request(app).get('/api/games/load');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toBeDefined();
  });

  it('6. Rechazo de token inválido o malformado (401 Unauthorized)', async () => {
    const res = await request(app)
      .get('/api/games/load')
      .set('Authorization', 'Bearer invalid.token.value');

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toBe('Invalid token');
  });

  it('7 & 8. Guardado y recuperación exacta de partida (200 OK)', async () => {
    const reg = await request(app)
      .post('/api/auth/register')
      .send({ username: 'saveuser', password: 'password123' });
    const token = reg.body.data.token;

    const saveData = {
      seed: 'TEST-SEED-999',
      level: 3,
      score: 1500,
      player_state: JSON.stringify({ health: 80, x: 200, y: 300 }),
      upgrades: JSON.stringify(['damage_up', 'speed_up']),
    };

    const saveRes = await request(app)
      .post('/api/games/save')
      .set('Authorization', `Bearer ${token}`)
      .send(saveData);

    expect(saveRes.status).toBe(200);

    const loadRes = await request(app)
      .get('/api/games/load')
      .set('Authorization', `Bearer ${token}`);

    expect(loadRes.status).toBe(200);
    expect(loadRes.body.data.seed).toBe(saveData.seed);
    expect(loadRes.body.data.level).toBe(saveData.level);
    expect(loadRes.body.data.score).toBe(saveData.score);
    expect(loadRes.body.data.player_state).toBe(saveData.player_state);
    expect(loadRes.body.data.upgrades).toBe(saveData.upgrades);
  });

  it('9. Actualización de partida guardada (Upsert sobre ON CONFLICT user_id)', async () => {
    const reg = await request(app)
      .post('/api/auth/register')
      .send({ username: 'upsertuser', password: 'password123' });
    const token = reg.body.data.token;

    await request(app)
      .post('/api/games/save')
      .set('Authorization', `Bearer ${token}`)
      .send({
        seed: 'SEED-1', level: 1, score: 100,
        player_state: '{}', upgrades: '[]'
      });

    // Update save
    await request(app)
      .post('/api/games/save')
      .set('Authorization', `Bearer ${token}`)
      .send({
        seed: 'SEED-2', level: 5, score: 5000,
        player_state: '{"health":100}', upgrades: '["damage_up"]'
      });

    const loadRes = await request(app)
      .get('/api/games/load')
      .set('Authorization', `Bearer ${token}`);

    expect(loadRes.status).toBe(200);
    expect(loadRes.body.data.level).toBe(5);
    expect(loadRes.body.data.score).toBe(5000);
  });

  it('10. Eliminación de partida (DELETE /api/games/save -> 200 y posterior 404)', async () => {
    const reg = await request(app)
      .post('/api/auth/register')
      .send({ username: 'deleteuser', password: 'password123' });
    const token = reg.body.data.token;

    await request(app)
      .post('/api/games/save')
      .set('Authorization', `Bearer ${token}`)
      .send({ seed: 'S', level: 1, score: 0, player_state: '{}', upgrades: '[]' });

    const delRes = await request(app)
      .delete('/api/games/save')
      .set('Authorization', `Bearer ${token}`);
    expect(delRes.status).toBe(200);

    const loadRes = await request(app)
      .get('/api/games/load')
      .set('Authorization', `Bearer ${token}`);
    expect(loadRes.status).toBe(404);
  });

  it('11. Persistencia tras reinicio de base de datos / servidor', async () => {
    const reg = await request(app)
      .post('/api/auth/register')
      .send({ username: 'persistuser', password: 'password123' });
    const token = reg.body.data.token;

    await request(app)
      .post('/api/games/save')
      .set('Authorization', `Bearer ${token}`)
      .send({ seed: 'PERSIST-SEED', level: 4, score: 2500, player_state: '{"hp":90}', upgrades: '["health_up"]' });

    // Export current DB binary buffer and restore into a new SQL instance
    const SQL = await initSqlJs();
    const dataBuffer = getDb().export();
    const restoredDb = new SQL.Database(dataBuffer);

    const stmt = restoredDb.prepare('SELECT * FROM game_saves WHERE seed = ?');
    stmt.bind(['PERSIST-SEED']);
    expect(stmt.step()).toBe(true);
    const row = stmt.getAsObject();
    expect(row.score).toBe(2500);
    expect(row.level).toBe(4);
    stmt.free();
  });

  it('12 & 13. Registro de puntuaciones y Leaderboard ordenado descendentemente', async () => {
    const u1 = await request(app).post('/api/auth/register').send({ username: 'player1', password: 'password123' });
    const u2 = await request(app).post('/api/auth/register').send({ username: 'player2', password: 'password123' });

    // Submit scores
    await request(app)
      .post('/api/scores')
      .set('Authorization', `Bearer ${u1.body.data.token}`)
      .send({ score: 500, level: 2, enemies_killed: 10, time_played: 120.5, seed: 'S1', won: 0 });

    await request(app)
      .post('/api/scores')
      .set('Authorization', `Bearer ${u2.body.data.token}`)
      .send({ score: 2500, level: 6, enemies_killed: 45, time_played: 350.0, seed: 'S2', won: 1 });

    const lbRes = await request(app).get('/api/scores/leaderboard');
    expect(lbRes.status).toBe(200);
    expect(lbRes.body.data.length).toBe(2);
    expect(lbRes.body.data[0].score).toBe(2500);
    expect(lbRes.body.data[0].username).toBe('player2');
    expect(lbRes.body.data[1].score).toBe(500);
    expect(lbRes.body.data[1].username).toBe('player1');
  });

  it('14 & 15. Historial individual y separación estricta de datos entre usuarios', async () => {
    const u1 = await request(app).post('/api/auth/register').send({ username: 'userone', password: 'password123' });
    const u2 = await request(app).post('/api/auth/register').send({ username: 'usertwo', password: 'password123' });

    await request(app)
      .post('/api/scores')
      .set('Authorization', `Bearer ${u1.body.data.token}`)
      .send({ score: 800, level: 3, enemies_killed: 15, time_played: 180, seed: 'S', won: 0 });

    const h1 = await request(app).get('/api/scores/history').set('Authorization', `Bearer ${u1.body.data.token}`);
    const h2 = await request(app).get('/api/scores/history').set('Authorization', `Bearer ${u2.body.data.token}`);

    expect(h1.status).toBe(200);
    expect(h1.body.data.length).toBe(1);
    expect(h1.body.data[0].score).toBe(800);

    expect(h2.status).toBe(200);
    expect(h2.body.data.length).toBe(0);
  });

  it('16. Registro y recuperación exacta de repeticiones (Replays)', async () => {
    const reg = await request(app).post('/api/auth/register').send({ username: 'replayuser', password: 'password123' });
    const token = reg.body.data.token;

    const replayPayload = {
      seed: 'REPLAY-SEED-777',
      difficulty: 'normal',
      actions: JSON.stringify([{ frame: 1, input: 'W' }, { frame: 2, input: 'SPACE' }]),
      upgrades: JSON.stringify(['damage_up']),
      final_score: 3000,
      final_level: 5,
      won: 1,
      duration: 240.5,
    };

    const postRes = await request(app)
      .post('/api/replays')
      .set('Authorization', `Bearer ${token}`)
      .send(replayPayload);
    expect(postRes.status).toBe(201);

    const mineRes = await request(app)
      .get('/api/replays/user/mine')
      .set('Authorization', `Bearer ${token}`);

    expect(mineRes.status).toBe(200);
    expect(mineRes.body.data.length).toBe(1);
    const replayId = mineRes.body.data[0].id;

    const getRes = await request(app).get(`/api/replays/${replayId}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.data.seed).toBe(replayPayload.seed);
    expect(getRes.body.data.actions).toBe(replayPayload.actions);
    expect(getRes.body.data.username).toBe('replayuser');
  });

  it('17 & 18. Validación de entradas incorrectas y manejo consistente de errores HTTP (400, 401, 404, 409)', async () => {
    // 400 Bad Request for short username
    const badReg = await request(app).post('/api/auth/register').send({ username: 'ab', password: '123' });
    expect(badReg.status).toBe(400);

    // 409 Conflict for duplicate username
    await request(app).post('/api/auth/register').send({ username: 'duptest', password: 'password123' });
    const dupRes = await request(app).post('/api/auth/register').send({ username: 'duptest', password: 'password123' });
    expect(dupRes.status).toBe(409);

    // 401 Unauthorized for invalid password
    const badLogin = await request(app).post('/api/auth/login').send({ username: 'duptest', password: 'wrong' });
    expect(badLogin.status).toBe(401);

    // 404 Not Found for non-existent replay
    const noReplay = await request(app).get('/api/replays/99999');
    expect(noReplay.status).toBe(404);
  });

  it('19. Protección contra inyección SQL', async () => {
    const sqlInjectionPayload = "' OR '1'='1";
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: sqlInjectionPayload, password: sqlInjectionPayload });

    expect(res.status).toBe(401);
    expect(res.body.error).toBe('Invalid credentials');
  });

  it('20. Imposibilidad de acceder o modificar datos de otro usuario', async () => {
    const u1 = await request(app).post('/api/auth/register').send({ username: 'victim', password: 'password123' });
    const u2 = await request(app).post('/api/auth/register').send({ username: 'attacker', password: 'password123' });

    // Victim saves game
    await request(app)
      .post('/api/games/save')
      .set('Authorization', `Bearer ${u1.body.data.token}`)
      .send({ seed: 'VICTIM-SEED', level: 10, score: 9999, player_state: '{}', upgrades: '[]' });

    // Attacker tries to load save using Attacker token
    const attackerLoad = await request(app)
      .get('/api/games/load')
      .set('Authorization', `Bearer ${u2.body.data.token}`);

    // Attacker gets 404 because attacker has no save
    expect(attackerLoad.status).toBe(404);

    // Attacker tries to delete save using Attacker token
    await request(app)
      .delete('/api/games/save')
      .set('Authorization', `Bearer ${u2.body.data.token}`);

    // Victim's save is still intact!
    const victimLoad = await request(app)
      .get('/api/games/load')
      .set('Authorization', `Bearer ${u1.body.data.token}`);

    expect(victimLoad.status).toBe(200);
    expect(victimLoad.body.data.seed).toBe('VICTIM-SEED');
  });
});
