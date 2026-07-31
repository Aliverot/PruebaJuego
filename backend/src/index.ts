import express from 'express';
import cors from 'cors';
import authRoutes from './routes/auth';
import gamesRoutes from './routes/games';
import scoresRoutes from './routes/scores';
import replaysRoutes from './routes/replays';
import { errorHandler } from './middleware/errorHandler';
import { wrapResponse } from './middleware/wrapResponse';
import { initDb } from './db/database';

const app = express();

app.use(cors({ origin: 'http://localhost:5173' }));
app.use(express.json({ limit: '10mb' }));
app.use(wrapResponse);

app.use('/api/auth', authRoutes);
app.use('/api/games', gamesRoutes);
app.use('/api/scores', scoresRoutes);
app.use('/api/replays', replaysRoutes);

app.use(errorHandler);

const PORT = process.env.PORT || 3001;

if (process.env.NODE_ENV !== 'test') {
  (async () => {
    try {
      await initDb();
      app.listen(PORT, () => {
        console.log(`Sector Omega backend running on port ${PORT}`);
      });
    } catch (err) {
      console.error('Failed to initialize database', err);
      process.exit(1);
    }
  })();
}

export default app;
