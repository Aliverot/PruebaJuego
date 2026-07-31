import { Router, Request, Response } from 'express';
import { body, validationResult } from 'express-validator';
import { queryOne, runSql, saveDb } from '../db/database';
import { authenticate } from '../middleware/auth';

const router = Router();
router.use(authenticate);

router.post('/save',
  body('seed').optional().isString(),
  body('level').isInt(),
  body('score').isInt(),
  body('player_state').isString(),
  body('upgrades').isString(),
  (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { seed, level, score, player_state, upgrades } = req.body;
    const userId = req.user!.id;

    try {
      runSql(`
        INSERT INTO game_saves (user_id, seed, level, score, player_state, upgrades, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
        ON CONFLICT(user_id) DO UPDATE SET
          seed=excluded.seed,
          level=excluded.level,
          score=excluded.score,
          player_state=excluded.player_state,
          upgrades=excluded.upgrades,
          updated_at=CURRENT_TIMESTAMP
      `, [userId, seed ?? null, level, score, player_state, upgrades]);
      saveDb();

      res.status(200).json({ message: 'Game saved successfully' });
    } catch (err) {
      res.status(500).json({ error: 'Failed to save game' });
    }
  }
);

router.get('/load', (req: Request, res: Response) => {
  const userId = req.user!.id;
  try {
    const save = queryOne('SELECT * FROM game_saves WHERE user_id = ?', [userId]);
    if (!save) {
      return res.status(404).json({ error: 'No save found' });
    }
    res.status(200).json(save);
  } catch (err) {
    res.status(500).json({ error: 'Failed to load game' });
  }
});

router.delete('/save', (req: Request, res: Response) => {
  const userId = req.user!.id;
  try {
    runSql('DELETE FROM game_saves WHERE user_id = ?', [userId]);
    saveDb();
    res.status(200).json({ message: 'Save deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete save' });
  }
});

export default router;
