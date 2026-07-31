import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/index';
import { getDb, initDb } from '../src/db/database';

describe('Auth API', () => {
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

  it('should register a user successfully', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ username: 'testuser', password: 'password123' });
    expect(res.status).toBe(201);
    expect(res.body.data.token).toBeDefined();
    expect(res.body.data.user.username).toBe('testuser');
  });

  it('should prevent duplicate usernames', async () => {
    await request(app).post('/api/auth/register').send({ username: 'testuser', password: 'password123' });
    const res = await request(app).post('/api/auth/register').send({ username: 'testuser', password: 'password123' });
    expect(res.status).toBe(409);
  });

  it('should require valid fields', async () => {
    const res = await request(app).post('/api/auth/register').send({ username: 'ab', password: '123' });
    expect(res.status).toBe(400);
  });

  it('should login successfully', async () => {
    await request(app).post('/api/auth/register').send({ username: 'testuser', password: 'password123' });
    const res = await request(app).post('/api/auth/login').send({ username: 'testuser', password: 'password123' });
    expect(res.status).toBe(200);
    expect(res.body.data.token).toBeDefined();
  });

  it('should reject invalid credentials', async () => {
    await request(app).post('/api/auth/register').send({ username: 'testuser', password: 'password123' });
    const res = await request(app).post('/api/auth/login').send({ username: 'testuser', password: 'wrongpassword' });
    expect(res.status).toBe(401);
  });
});
