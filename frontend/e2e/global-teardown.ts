import fs from 'fs';
import path from 'path';

async function globalTeardown() {
  const dbPath = path.resolve(process.cwd(), '../backend/data/e2e-test.db');
  if (fs.existsSync(dbPath)) {
    fs.unlinkSync(dbPath);
  }
}

export default globalTeardown;
