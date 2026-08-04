import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dbPath = path.resolve(__dirname, '../../backend/data/e2e-test.db');
const shmPath = `${dbPath}-shm`;
const walPath = `${dbPath}-wal`;

function removeIfExists(filePath) {
  if (fs.existsSync(filePath)) {
    try {
      fs.unlinkSync(filePath);
      console.log(`[E2E DB RESET] Deleted: ${filePath}`);
    } catch (err) {
      console.error(`[E2E DB RESET] Failed to delete: ${filePath}`, err);
      process.exit(1);
    }
  }
}

console.log(`[E2E DB RESET] Cleaning up database at: ${dbPath}`);
// Ensure we are not deleting the normal database by mistake
if (!dbPath.includes('e2e-test.db')) {
  console.error('[E2E DB RESET] Refusing to delete a non-E2E database:', dbPath);
  process.exit(1);
}

removeIfExists(dbPath);
removeIfExists(shmPath);
removeIfExists(walPath);

console.log('[E2E DB RESET] Cleanup complete.');
