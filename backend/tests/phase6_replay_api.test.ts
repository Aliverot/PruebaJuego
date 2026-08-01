import { describe, it, expect, beforeEach } from 'vitest';
import express from 'express';
import request from 'supertest';
import { initDb } from '../src/db/database';
import authRoutes from '../src/routes/auth';
import replaysRoutes from '../src/routes/replays';
import { errorHandler } from '../src/middleware/errorHandler';
import { wrapResponse } from '../src/middleware/wrapResponse';

describe('Phase 6 Backend API - Replay System Audit', () => {
  let app: express.Application;
  let userAToken: string;
  let userAId: number;
  let userBToken: string;
  let userBId: number;

  const getUsername = (prefix: string) => prefix + Math.random().toString(36).substring(2, 7) + Date.now().toString().slice(-4);

  const sampleAction = {
    frame: 1,
    input: {
      keys: { KeyW: true },
      mouseX: 100,
      mouseY: 100,
      mouseDown: false,
      aimAngle: 0.5,
      isShooting: false,
      isReloading: false,
      movement: { x: 0, y: -1 },
    },
  };

  beforeEach(async () => {
    await initDb();

    app = express();
    app.use(express.json());
    app.use(wrapResponse);
    app.use('/api/auth', authRoutes);
    app.use('/api/replays', replaysRoutes);
    app.use(errorHandler);

    // Register User A
    const resA = await request(app)
      .post('/api/auth/register')
      .send({ username: getUsername('usera'), password: 'Password123!' });

    expect(resA.status).toBe(201);
    expect(resA.body.success).toBe(true);
    userAToken = resA.body.data.token;
    userAId = resA.body.data.user.id;

    // Register User B
    const resB = await request(app)
      .post('/api/auth/register')
      .send({ username: getUsername('userb'), password: 'Password123!' });

    expect(resB.status).toBe(201);
    expect(resB.body.success).toBe(true);
    userBToken = resB.body.data.token;
    userBId = resB.body.data.user.id;
  });

  it('1 & 9. Guarda una repetición correctamente con POST /api/replays', async () => {
    const replayPayload = {
      seed: 'TEST-SEED-PHASE6',
      difficulty: 'normal',
      actions: JSON.stringify([sampleAction]),
      upgrades: JSON.stringify(['damage_up']),
      final_score: 1250,
      final_level: 2,
      won: 0,
      duration: 45.5,
    };

    const res = await request(app)
      .post('/api/replays')
      .set('Authorization', `Bearer ${userAToken}`)
      .send(replayPayload);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
  });

  it('10. Recupera la lista de repeticiones del usuario autenticado con GET /api/replays/user/mine', async () => {
    // Save replay for User A
    await request(app)
      .post('/api/replays')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        seed: 'SEED-USER-A',
        difficulty: 'normal',
        actions: JSON.stringify([sampleAction]),
        upgrades: JSON.stringify([]),
        final_score: 800,
        final_level: 1,
        won: 0,
        duration: 20,
      });

    const res = await request(app)
      .get('/api/replays/user/mine')
      .set('Authorization', `Bearer ${userAToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBe(1);
    expect(res.body.data[0].seed).toBe('SEED-USER-A');
  });

  it('17. Rechaza peticiones con datos incompletos o tipos inválidos', async () => {
    const res = await request(app)
      .post('/api/replays')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        difficulty: 123, // Should be string
        final_score: 'not-an-int',
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('19. Bloquea el acceso a repeticiones de otros usuarios con HTTP 404 (Problema 1)', async () => {
    // Save replay as User A
    const saveRes = await request(app)
      .post('/api/replays')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        seed: 'PRIVATE-SEED-A',
        difficulty: 'hard',
        actions: JSON.stringify([sampleAction]),
        upgrades: JSON.stringify([]),
        final_score: 9999,
        final_level: 5,
        won: 1,
        duration: 120,
      });

    expect(saveRes.status).toBe(201);

    // User B lists their own replays -> 0 replays
    const resBList = await request(app)
      .get('/api/replays/user/mine')
      .set('Authorization', `Bearer ${userBToken}`);

    expect(resBList.status).toBe(200);
    expect(resBList.body.data.length).toBe(0);

    // Unauthenticated GET /api/replays/1 -> 401 Unauthorized
    const resNoToken = await request(app).get('/api/replays/1');
    expect(resNoToken.status).toBe(401);

    // User B attempts to access User A's replay ID=1 -> 404 Not Found
    const resBGet = await request(app)
      .get('/api/replays/1')
      .set('Authorization', `Bearer ${userBToken}`);

    expect(resBGet.status).toBe(404);
    expect(resBGet.body.success).toBe(false);

    // User A accesses their own replay ID=1 -> 200 OK
    const resAGet = await request(app)
      .get('/api/replays/1')
      .set('Authorization', `Bearer ${userAToken}`);

    expect(resAGet.status).toBe(200);
    expect(resAGet.body.success).toBe(true);
    expect(resAGet.body.data.seed).toBe('PRIVATE-SEED-A');
  });

  it('17. Valida la estructura y formato de la cadena de acciones JSON', async () => {
    const malformedPayload = {
      seed: 'MALFORMED-SEED',
      difficulty: 'normal',
      actions: '{ invalid_json: ',
      upgrades: '[]',
      final_score: 100,
      final_level: 1,
      won: 0,
      duration: 10,
    };

    const res = await request(app)
      .post('/api/replays')
      .set('Authorization', `Bearer ${userAToken}`)
      .send(malformedPayload);

    // Rejects malformed JSON with HTTP 400 Bad Request
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });
});
