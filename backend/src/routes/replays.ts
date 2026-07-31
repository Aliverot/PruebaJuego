import { Router, Request, Response } from 'express';
import { body, validationResult } from 'express-validator';
import { queryOne, queryAll, runSql, saveDb } from '../db/database';
import { authenticate } from '../middleware/auth';

const router = Router();

router.get('/:id', (req: Request, res: Response) => {
  try {
    const replay = queryOne(`
      SELECT r.*, u.username 
      FROM replays r 
      JOIN users u ON r.user_id = u.id 
      WHERE r.id = ?
    `, [req.params.id]);
    
    if (!replay) {
      return res.status(404).json({ error: 'Replay not found' });
    }
    res.status(200).json(replay);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch replay' });
  }
});

router.use(authenticate);

router.post('/',
  body('seed').optional().isString(),
  body('difficulty').isString(),
  body('actions').isString(),
  body('upgrades').isString(),
  body('final_score').isInt(),
  body('final_level').isInt(),
  body('won').isInt(),
  body('duration').isFloat(),
  (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { seed, difficulty, actions, upgrades, final_score, final_level, won, duration } = req.body;
    const userId = req.user!.id;

    try {
      runSql(`
        INSERT INTO replays (user_id, seed, difficulty, actions, upgrades, final_score, final_level, won, duration)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [userId, seed ?? null, difficulty, actions, upgrades, final_score, final_level, won, duration]);
      saveDb();
      res.status(201).json({ message: 'Replay saved successfully' });
    } catch (err) {
      res.status(500).json({ error: 'Failed to save replay' });
    }
  }
);

router.get('/user/mine', (req: Request, res: Response) => {
  const userId = req.user!.id;
  try {
    // Select everything except the heavy actions string
    const replays = queryAll(`
      SELECT id, user_id, seed, difficulty, upgrades, final_score, final_level, won, duration, created_at 
      FROM replays 
      WHERE user_id = ? 
      ORDER BY created_at DESC
    `, [userId]);
    res.status(200).json(replays);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch user replays' });
  }
});

export default router;
