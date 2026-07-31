import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/index';
import { getDb, initDb } from '../src/db/database';

describe('Scores API', () => {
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

    const res = await request(app).post('/api/auth/register').send({ username: 'champ', password: 'password123' });
    token = res.body.data.token;
  });

  it('should submit a score', async () => {
    const res = await request(app)
      .post('/api/scores')
      .set('Authorization', `Bearer ${token}`)
      .send({ score: 1000, level: 5, enemies_killed: 50, time_played: 120.5, won: 1 });
    expect(res.status).toBe(201);
  });

  it('should fetch leaderboard', async () => {
    await request(app)
      .post('/api/scores')
      .set('Authorization', `Bearer ${token}`)
      .send({ score: 1000, level: 5, enemies_killed: 50, time_played: 120.5, won: 1 });

    const res = await request(app).get('/api/scores/leaderboard');
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(1);
    expect(res.body.data[0].username).toBe('champ');
    expect(res.body.data[0].score).toBe(1000);
  });

  it('should fetch history for user', async () => {
    await request(app)
      .post('/api/scores')
      .set('Authorization', `Bearer ${token}`)
      .send({ score: 500, level: 3, enemies_killed: 20, time_played: 60, won: 0 });

    const res = await request(app).get('/api/scores/history').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(1);
    expect(res.body.data[0].score).toBe(500);
  });
});
