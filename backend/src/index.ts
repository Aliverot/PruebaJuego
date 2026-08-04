import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import authRoutes from './routes/auth';
import gamesRoutes from './routes/games';
import scoresRoutes from './routes/scores';
import replaysRoutes from './routes/replays';
import { errorHandler } from './middleware/errorHandler';
import { wrapResponse } from './middleware/wrapResponse';
import { initDb, saveDb } from './db/database';

if (process.env.NODE_ENV === 'production') {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret === 'sector-omega-dev-secret' || secret.length < 32) {
    console.error("FATAL ERROR: JWT_SECRET must be defined in production, cannot be the dev secret, and must be at least 32 characters long.");
    process.exit(1);
  }
}

const app = express();

app.use(helmet());

const isProd = process.env.NODE_ENV === 'production';
const allowedOrigin = isProd
  ? (process.env.CORS_ORIGIN || 'https://production-domain.com')
  : '*';

app.use(cors({
  origin: (origin, callback) => {
    if (!origin) {
      if (isProd) {
        return callback(new Error('Not allowed by CORS'));
      }
      return callback(null, true);
    }
    if (allowedOrigin === '*' || origin === allowedOrigin) {
      return callback(null, true);
    }
    return callback(new Error('Not allowed by CORS'));
  }
}));
app.use(express.json({ limit: '1mb' }));
app.use(wrapResponse);

app.use('/api/auth', authRoutes);
app.use('/api/games', gamesRoutes);
app.use('/api/scores', scoresRoutes);
app.use('/api/replays', replaysRoutes);

app.use((req, res) => {
  res.status(404).json({ error: 'Not Found' });
});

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
