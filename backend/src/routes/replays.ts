import { Router, Request, Response } from 'express';
import { body, validationResult } from 'express-validator';
import { queryOne, queryAll, runSql, saveDb } from '../db/database';
import { authenticate } from '../middleware/auth';

const router = Router();

// All replay endpoints require authentication
router.use(authenticate);

router.get('/user/mine', (req: Request, res: Response) => {
  const userId = req.user!.id;
  try {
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

router.get('/:id', (req: Request, res: Response) => {
  try {
    const userId = req.user!.id;
    const replay = queryOne(`
      SELECT r.*, u.username 
      FROM replays r 
      JOIN users u ON r.user_id = u.id 
      WHERE r.id = ? AND r.user_id = ?
    `, [req.params.id, userId]);
    
    if (!replay) {
      return res.status(404).json({ error: 'Replay not found' });
    }
    res.status(200).json(replay);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch replay' });
  }
});

router.post('/',
  body('seed').optional().isString(),
  body('difficulty').isString(),
  body('actions').isString().custom((value: string) => {
    if (value.length > 10 * 1024 * 1024) {
      throw new Error('Actions payload size exceeds limit');
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(value);
    } catch {
      throw new Error('Actions must be valid JSON string');
    }
    if (!Array.isArray(parsed)) {
      throw new Error('Actions must represent an array');
    }
    if (parsed.length > 50000) {
      throw new Error('Actions event count exceeds limit');
    }
    for (const item of parsed) {
      if (!item || typeof item !== 'object') {
        throw new Error('Invalid action entry');
      }
      if (typeof (item as any).frame !== 'number' || (item as any).frame < 0) {
        throw new Error('Invalid action frame');
      }
      if (!(item as any).input) {
        throw new Error('Invalid action input');
      }
    }
    return true;
  }),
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

export default router;
