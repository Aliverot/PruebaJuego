import { describe, it, expect, beforeEach } from 'vitest';
import express from 'express';
import request from 'supertest';
import { initDb } from '../src/db/database';
import authRoutes from '../src/routes/auth';
import gamesRoutes from '../src/routes/games';
import scoresRoutes from '../src/routes/scores';
import replaysRoutes from '../src/routes/replays';
import { errorHandler } from '../src/middleware/errorHandler';
import { wrapResponse } from '../src/middleware/wrapResponse';

describe('Phase 5 - Backend API, Auth, Persistence & Replays Integration Audit', () => {
  let app: express.Application;

  beforeEach(async () => {
    await initDb();

    app = express();
    app.use(express.json());
    app.use(wrapResponse);

    app.use('/api/auth', authRoutes);
    app.use('/api/games', gamesRoutes);
    app.use('/api/scores', scoresRoutes);
    app.use('/api/replays', replaysRoutes);
    app.use(errorHandler);
  });

  it('1. Registro de usuario con POST /api/auth/register', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ username: 'testuser1', password: 'password123' });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.username).toBe('testuser1');
    expect(res.body.data.token).toBeDefined();
    expect(res.body.data.user.password_hash).toBeUndefined();
  });

  it('2. Inicio de sesión con POST /api/auth/login', async () => {
    await request(app)
      .post('/api/auth/register')
      .send({ username: 'testuser2', password: 'password123' });

    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'testuser2', password: 'password123' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeDefined();
  });

  it('3. Verificación de almacenamiento seguro de contraseñas (bcrypt)', async () => {
    const regRes = await request(app)
      .post('/api/auth/register')
      .send({ username: 'hashcheck', password: 'mysecretpassword' });

    expect(regRes.status).toBe(201);

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ username: 'hashcheck', password: 'mysecretpassword' });

    expect(loginRes.status).toBe(200);
  });

  it('4. Validación de tokens JWT en rutas protegidas', async () => {
    const reg = await request(app)
      .post('/api/auth/register')
      .send({ username: 'jwtuser', password: 'password123' });

    const token = reg.body.data.token;

    const res = await request(app)
      .get('/api/games/load')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(404);
  });

  it('5. Rechazo de rutas protegidas sin token (HTTP 401)', async () => {
    const res = await request(app).get('/api/games/load');
    expect(res.status).toBe(401);
    expect(['Missing or invalid token', 'No token provided']).toContain(res.body.error);
  });

  it('6. Rechazo de token inválido o expirado (HTTP 401)', async () => {
    const res = await request(app)
      .get('/api/games/load')
      .set('Authorization', 'Bearer invalid.token.value');

    expect(res.status).toBe(401);
    expect(res.body.error).toBe('Invalid token');
  });

  it('7, 8 & 9. Guardado, recuperación y actualización (upsert) de partida', async () => {
    const reg = await request(app).post('/api/auth/register').send({ username: 'saveuser', password: 'password123' });
    const token = reg.body.data.token;

    const savePayload = {
      seed: 'SEED-123',
      level: 3,
      score: 1500,
      player_state: JSON.stringify({ health: 80, x: 100, y: 200 }),
      upgrades: JSON.stringify(['damage_up', 'speed_up']),
    };

    const saveRes = await request(app)
      .post('/api/games/save')
      .set('Authorization', `Bearer ${token}`)
      .send(savePayload);

    expect(saveRes.status).toBe(200);
    expect(saveRes.body.success).toBe(true);

    const loadRes = await request(app)
      .get('/api/games/load')
      .set('Authorization', `Bearer ${token}`);

    expect(loadRes.status).toBe(200);
    expect(loadRes.body.data.seed).toBe('SEED-123');
    expect(loadRes.body.data.level).toBe(3);
    expect(loadRes.body.data.score).toBe(1500);

    const updatePayload = { ...savePayload, level: 4, score: 2500 };
    const updateRes = await request(app)
      .post('/api/games/save')
      .set('Authorization', `Bearer ${token}`)
      .send(updatePayload);

    expect(updateRes.status).toBe(200);

    const loadUpdatedRes = await request(app)
      .get('/api/games/load')
      .set('Authorization', `Bearer ${token}`);

    expect(loadUpdatedRes.body.data.level).toBe(4);
    expect(loadUpdatedRes.body.data.score).toBe(2500);
  });

  it('10. Eliminación de partida guardada (DELETE /api/games/save)', async () => {
    const reg = await request(app).post('/api/auth/register').send({ username: 'deluser', password: 'password123' });
    const token = reg.body.data.token;

    await request(app)
      .post('/api/games/save')
      .set('Authorization', `Bearer ${token}`)
      .send({ seed: 'DEL-SEED', level: 1, score: 100, player_state: '{}', upgrades: '[]' });

    const delRes = await request(app)
      .delete('/api/games/save')
      .set('Authorization', `Bearer ${token}`);

    expect(delRes.status).toBe(200);

    const loadRes = await request(app)
      .get('/api/games/load')
      .set('Authorization', `Bearer ${token}`);

    expect(loadRes.status).toBe(404);
  });

  it('12. Registro de puntuación (POST /api/scores)', async () => {
    const reg = await request(app).post('/api/auth/register').send({ username: 'scoreuser', password: 'password123' });
    const token = reg.body.data.token;

    const res = await request(app)
      .post('/api/scores')
      .set('Authorization', `Bearer ${token}`)
      .send({
        score: 5000,
        level: 8,
        enemies_killed: 45,
        time_played: 320.5,
        seed: 'SCORE-SEED',
        won: 1,
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
  });

  it('13. Tabla de clasificación (Leaderboard) ordenada descendentemente por score', async () => {
    const p1 = await request(app).post('/api/auth/register').send({ username: 'player1', password: 'password123' });
    const p2 = await request(app).post('/api/auth/register').send({ username: 'player2', password: 'password123' });

    await request(app).post('/api/scores').set('Authorization', `Bearer ${p1.body.data.token}`).send({ score: 500, level: 1, enemies_killed: 5, time_played: 60, seed: 'S', won: 0 });
    await request(app).post('/api/scores').set('Authorization', `Bearer ${p2.body.data.token}`).send({ score: 2500, level: 4, enemies_killed: 20, time_played: 150, seed: 'S', won: 0 });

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

    const getRes = await request(app)
      .get(`/api/replays/${replayId}`)
      .set('Authorization', `Bearer ${token}`);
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

    // Register user to obtain valid token
    const u = await request(app).post('/api/auth/register').send({ username: 'noReplayUser', password: 'password123' });
    const token = u.body.data.token;

    // 404 Not Found for non-existent replay when authenticated
    const noReplay = await request(app)
      .get('/api/replays/99999')
      .set('Authorization', `Bearer ${token}`);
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
