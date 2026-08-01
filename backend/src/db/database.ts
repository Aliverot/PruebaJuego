import initSqlJs, { Database as SqlJsDb } from 'sql.js';
import path from 'path';
import fs from 'fs';

let db: SqlJsDb;

const isTest = process.env.NODE_ENV === 'test';

export function getDbPath(): string {
  if (process.env.SECTOR_OMEGA_DB_PATH) {
    return path.resolve(process.env.SECTOR_OMEGA_DB_PATH);
  }
  return path.join(__dirname, '../../data/sector-omega.db');
}

function initSchema(database: SqlJsDb): void {
  database.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );
  `);

  database.run(`
    CREATE TABLE IF NOT EXISTS game_saves (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id),
      seed TEXT,
      level INTEGER,
      score INTEGER,
      player_state TEXT,
      upgrades TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      UNIQUE(user_id)
    );
  `);

  database.run(`
    CREATE TABLE IF NOT EXISTS scores (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id),
      score INTEGER,
      level INTEGER,
      enemies_killed INTEGER,
      time_played REAL,
      seed TEXT,
      won INTEGER,
      created_at TEXT DEFAULT (datetime('now'))
    );
  `);

  database.run(`
    CREATE TABLE IF NOT EXISTS replays (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id),
      seed TEXT,
      difficulty TEXT,
      actions TEXT,
      upgrades TEXT,
      final_score INTEGER,
      final_level INTEGER,
      won INTEGER,
      duration REAL,
      created_at TEXT DEFAULT (datetime('now'))
    );
  `);
}

/**
 * Initialize the database. Must be called before using getDb().
 */
export async function initDb(): Promise<SqlJsDb> {
  const SQL = await initSqlJs();

  if (isTest && !process.env.SECTOR_OMEGA_DB_PATH) {
    db = new SQL.Database();
  } else {
    const targetDbPath = getDbPath();
    const targetDbDir = path.dirname(targetDbPath);

    if (!fs.existsSync(targetDbDir)) {
      fs.mkdirSync(targetDbDir, { recursive: true });
    }

    if (fs.existsSync(targetDbPath)) {
      const buffer = fs.readFileSync(targetDbPath);
      db = new SQL.Database(buffer);
    } else {
      db = new SQL.Database();
    }
  }

  initSchema(db);
  return db;
}

/**
 * Create an in-memory database for testing.
 */
export async function createTestDb(): Promise<SqlJsDb> {
  const SQL = await initSqlJs();
  const testDb = new SQL.Database();
  initSchema(testDb);
  return testDb;
}

/**
 * Save the database to disk (call periodically or on changes).
 */
export function saveDb(): void {
  if ((isTest && !process.env.SECTOR_OMEGA_DB_PATH) || !db) return;
  const targetDbPath = getDbPath();
  const targetDbDir = path.dirname(targetDbPath);
  if (!fs.existsSync(targetDbDir)) {
    fs.mkdirSync(targetDbDir, { recursive: true });
  }
  const data = db.export();
  const buffer = Buffer.from(data);
  fs.writeFileSync(targetDbPath, buffer);
}

/**
 * Get the current database instance.
 */
export function getDb(): SqlJsDb {
  if (!db) {
    throw new Error('Database not initialized. Call initDb() first.');
  }
  return db;
}

// Helper to run a query and get first result as object
export function queryOne(sql: string, params: any[] = []): Record<string, unknown> | undefined {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  if (stmt.step()) {
    const cols = stmt.getColumnNames();
    const vals = stmt.get();
    const result: Record<string, unknown> = {};
    for (let i = 0; i < cols.length; i++) {
      result[cols[i]] = vals[i];
    }
    stmt.free();
    return result;
  }
  stmt.free();
  return undefined;
}

// Helper to run a query and get all results as array of objects
export function queryAll(sql: string, params: any[] = []): Record<string, unknown>[] {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const results: Record<string, unknown>[] = [];
  while (stmt.step()) {
    const cols = stmt.getColumnNames();
    const vals = stmt.get();
    const row: Record<string, unknown> = {};
    for (let i = 0; i < cols.length; i++) {
      row[cols[i]] = vals[i];
    }
    results.push(row);
  }
  stmt.free();
  return results;
}

// Helper to run an INSERT/UPDATE/DELETE and return lastInsertRowid
export function runSql(sql: string, params: any[] = []): { lastInsertRowid: number; changes: number } {
  db.run(sql, params);
  const idResult = queryOne('SELECT last_insert_rowid() as id');
  const changesResult = queryOne('SELECT changes() as c');
  return {
    lastInsertRowid: (idResult?.id as number) || 0,
    changes: (changesResult?.c as number) || 0,
  };
}
