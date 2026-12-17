/**
 * Shared database settings loader for the operator scripts (migrate-boards,
 * rollback-boards, migrate-auth).
 *
 * Precedence: a variable already exported in the shell always wins. .env.local
 * only fills variables that are missing or empty. A missing .env.local is allowed
 * when the variables come from the shell.
 *
 * printDatabaseTarget() prints where each database variable came from and the
 * URI host only. It never prints the URI, its user, or its password.
 */

import { existsSync, readFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const SCRIPTS_DIR = dirname(fileURLToPath(import.meta.url));
const ENV_FILE_PATH = resolve(SCRIPTS_DIR, '..', '.env.local');

export const TRACKED_ENV_NAMES = ['MONGODB_URI', 'APP_ENV', 'MONGODB_DB_NAME'] as const;

export type EnvOrigin = 'shell' | '.env.local' | 'not set';
export type EnvOrigins = Record<(typeof TRACKED_ENV_NAMES)[number], EnvOrigin>;

/**
 * Fills process.env from .env.local for variables that are not already set,
 * and returns where each tracked variable came from.
 */
export function loadEnvFile(): EnvOrigins {
  const origins: EnvOrigins = {
    MONGODB_URI: process.env.MONGODB_URI ? 'shell' : 'not set',
    APP_ENV: process.env.APP_ENV ? 'shell' : 'not set',
    MONGODB_DB_NAME: process.env.MONGODB_DB_NAME ? 'shell' : 'not set',
  };

  if (!existsSync(ENV_FILE_PATH)) {
    return origins;
  }

  let content: string;
  try {
    content = readFileSync(ENV_FILE_PATH, 'utf-8');
  } catch {
    console.error('ERROR: .env.local exists but could not be read.');
    process.exit(1);
  }

  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const value = trimmed.slice(eqIndex + 1).trim();
    if (process.env[key]) continue;

    process.env[key] = value;
    if (key in origins && value) {
      origins[key as keyof EnvOrigins] = '.env.local';
    }
  }

  return origins;
}

/** Returns the host part of a MongoDB URI, without credentials. */
export function uriHost(uri: string | undefined): string {
  if (!uri) return '(not set)';
  // The last "@" before the first "/" or "?" ends the credentials, so a stray "@" in a password stays hidden.
  const match = /^mongodb(?:\+srv)?:\/\/(?:[^/?]*@)?([^/?@]+)/.exec(uri);
  return match ? match[1] : '(unrecognized URI format)';
}

/** Prints the database target and the origin of each variable. Never prints secrets. */
export function printDatabaseTarget(origins: EnvOrigins): void {
  const dbName = process.env.MONGODB_DB_NAME || '(not set)';
  const appEnv = process.env.APP_ENV || '(not set)';

  console.log('Database target');
  console.log(`  MONGODB_DB_NAME: ${dbName} (from ${origins.MONGODB_DB_NAME})`);
  console.log(`  APP_ENV: ${appEnv} (from ${origins.APP_ENV})`);
  console.log(`  MONGODB_URI host: ${uriHost(process.env.MONGODB_URI)} (from ${origins.MONGODB_URI})`);
}
