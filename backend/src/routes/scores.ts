import { Router, Request, Response } from 'express';
import { body, validationResult } from 'express-validator';
import { queryAll, runSql, saveDb } from '../db/database';
import { authenticate } from '../middleware/auth';

const router = Router();

router.get('/leaderboard', (req: Request, res: Response) => {
  try {
    const scores = queryAll(`
      SELECT s.*, u.username 
      FROM scores s 
      JOIN users u ON s.user_id = u.id 
      ORDER BY s.score DESC 
      LIMIT 50
    `, []);
    res.status(200).json(scores);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch leaderboard' });
  }
});

router.use(authenticate);

router.post('/',
  body('score').isInt(),
  body('level').isInt(),
  body('enemies_killed').isInt(),
  body('time_played').isFloat(),
  body('seed').optional().isString(),
  body('won').isInt(),
  (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { score, level, enemies_killed, time_played, seed, won } = req.body;
    const userId = req.user!.id;

    try {
      runSql(`
        INSERT INTO scores (user_id, score, level, enemies_killed, time_played, seed, won)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `, [userId, score, level, enemies_killed, time_played, seed ?? null, won]);
      saveDb();
      res.status(201).json({ message: 'Score submitted successfully' });
    } catch (err) {
      res.status(500).json({ error: 'Failed to submit score' });
    }
  }
);

router.get('/history', (req: Request, res: Response) => {
  const userId = req.user!.id;
  try {
    const scores = queryAll('SELECT * FROM scores WHERE user_id = ? ORDER BY created_at DESC', [userId]);
    res.status(200).json(scores);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch history' });
  }
});

export default router;
