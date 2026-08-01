import express from 'express';
import cors from 'cors';
import authRoutes from './routes/auth';
import gamesRoutes from './routes/games';
import scoresRoutes from './routes/scores';
import replaysRoutes from './routes/replays';
import { errorHandler } from './middleware/errorHandler';
import { wrapResponse } from './middleware/wrapResponse';
import { initDb, saveDb } from './db/database';

const app = express();

app.use(cors({ origin: '*' }));
app.use(express.json({ limit: '10mb' }));
app.use(wrapResponse);

app.use('/api/auth', authRoutes);
app.use('/api/games', gamesRoutes);
app.use('/api/scores', scoresRoutes);
app.use('/api/replays', replaysRoutes);

app.use(errorHandler);

const PORT = process.env.PORT || 3001;

if (process.env.NODE_ENV !== 'test' || process.env.SECTOR_OMEGA_PROCESS_TEST === 'true') {
  (async () => {
    try {
      await initDb();
      const server = app.listen(PORT, () => {
        console.log(`Sector Omega backend running on port ${PORT}`);
      });

      const handleShutdown = () => {
        saveDb();
        server.close(() => {
          process.exit(0);
        });
      };

      process.on('SIGTERM', handleShutdown);
      process.on('SIGINT', handleShutdown);
    } catch (err) {
      console.error('Failed to initialize database', err);
      process.exit(1);
    }
  })();
}

export default app;
