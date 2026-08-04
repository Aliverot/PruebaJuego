import { Router, Request, Response } from 'express';
import { body, validationResult } from 'express-validator';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import { queryOne, runSql, saveDb } from '../db/database';
import { JWT_SECRET } from '../middleware/auth';

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.RATE_LIMIT_MAX ? parseInt(process.env.RATE_LIMIT_MAX, 10) : (process.env.NODE_ENV === 'development' ? 1000 : 5),
  validate: { xForwardedForHeader: false, trustProxy: false, default: false },
  message: { error: 'Too many attempts, please try again later.' },
  keyGenerator: (req) => {
    if (process.env.NODE_ENV === 'test' || process.env.NODE_ENV === 'e2e') {
      return (req.headers['x-test-id'] as string) || Math.random().toString();
    }
    return req.ip || 'unknown';
  }
});

router.post('/register', 
  authLimiter,
  body('username').isString().isLength({ min: 3, max: 20 }).isAlphanumeric(),
  body('password').isString().isLength({ min: 6 }),
  (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { username, password } = req.body;

    try {
      const existingUser = queryOne('SELECT * FROM users WHERE username = ?', [username]);
      if (existingUser) {
        return res.status(409).json({ error: 'Username already exists' });
      }

      const hash = bcrypt.hashSync(password, 10);
      const info = runSql('INSERT INTO users (username, password_hash) VALUES (?, ?)', [username, hash]);
      saveDb();
      const user = { id: info.lastInsertRowid as number, username };
      
      const token = jwt.sign(user, JWT_SECRET, { expiresIn: '7d' });
      res.status(201).json({ token, user });
    } catch (err) {
      res.status(500).json({ error: 'Failed to register' });
    }
  }
);

router.post('/login',
  authLimiter,
  body('username').isString().notEmpty(),
  body('password').isString().notEmpty(),
  (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { username, password } = req.body;
    try {
      const user = queryOne('SELECT * FROM users WHERE username = ?', [username]) as any;
      if (!user) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      const match = bcrypt.compareSync(password, user.password_hash);
      if (!match) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      const payload = { id: user.id, username: user.username };
      const token = jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });
      res.status(200).json({ token, user: payload });
    } catch (err) {
      res.status(500).json({ error: 'Failed to login' });
    }
  }
);

export default router;
