// Storage for the auth service. SQLite through node:sqlite, no external deps.
import { DatabaseSync } from 'node:sqlite';

export function openStore(file = ':memory:') {
    const db = new DatabaseSync(file);
    db.exec(`
        PRAGMA journal_mode = WAL;
        PRAGMA foreign_keys = ON;
        CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            email TEXT NOT NULL UNIQUE COLLATE NOCASE,
            email_verified INTEGER NOT NULL DEFAULT 0,
            password_hash TEXT NOT NULL,
            password_salt TEXT NOT NULL,
            display_name TEXT NOT NULL,
            avatar TEXT,
            interface_language TEXT NOT NULL DEFAULT 'ar',
            learning_goals TEXT NOT NULL DEFAULT '[]',
            daily_target_minutes INTEGER NOT NULL DEFAULT 10,
            onboarding_completed INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS tokens (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            kind TEXT NOT NULL,
            hash TEXT NOT NULL,
            family TEXT,
            expires_at INTEGER NOT NULL,
            used_at INTEGER,
            created_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS tokens_hash ON tokens(hash);
        CREATE INDEX IF NOT EXISTS tokens_user ON tokens(user_id, kind);
        CREATE TABLE IF NOT EXISTS attempts (
            key TEXT PRIMARY KEY,
            count INTEGER NOT NULL,
            first_at INTEGER NOT NULL
        );
    `);
    return db;
}
