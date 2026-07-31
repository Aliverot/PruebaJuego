import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/index';
import { getDb, initDb } from '../src/db/database';

describe('Games API', () => {
  let token: string;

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

    const res = await request(app).post('/api/auth/register').send({ username: 'player1', password: 'password123' });
    token = res.body.data.token;
  });

  it('should save game state', async () => {
    const res = await request(app)
      .post('/api/games/save')
      .set('Authorization', `Bearer ${token}`)
      .send({ seed: 'abc', level: 1, score: 100, player_state: '{}', upgrades: '[]' });
    expect(res.status).toBe(200);
  });

  it('should load game state', async () => {
    await request(app)
      .post('/api/games/save')
      .set('Authorization', `Bearer ${token}`)
      .send({ seed: 'abc', level: 1, score: 100, player_state: '{}', upgrades: '[]' });

    const res = await request(app)
      .get('/api/games/load')
      .set('Authorization', `Bearer ${token}`);
    
    expect(res.status).toBe(200);
    expect(res.body.data.score).toBe(100);
  });

  it('should overwrite old save on new save', async () => {
    await request(app).post('/api/games/save').set('Authorization', `Bearer ${token}`)
      .send({ seed: 'abc', level: 1, score: 100, player_state: '{}', upgrades: '[]' });
    await request(app).post('/api/games/save').set('Authorization', `Bearer ${token}`)
      .send({ seed: 'def', level: 2, score: 200, player_state: '{}', upgrades: '[]' });

    const res = await request(app).get('/api/games/load').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.score).toBe(200);
  });

  it('should delete save', async () => {
    await request(app).post('/api/games/save').set('Authorization', `Bearer ${token}`)
      .send({ seed: 'abc', level: 1, score: 100, player_state: '{}', upgrades: '[]' });
    const delRes = await request(app).delete('/api/games/save').set('Authorization', `Bearer ${token}`);
    expect(delRes.status).toBe(200);

    const loadRes = await request(app).get('/api/games/load').set('Authorization', `Bearer ${token}`);
    expect(loadRes.status).toBe(404);
  });
});
