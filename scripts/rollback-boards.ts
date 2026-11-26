#!/usr/bin/env bun

/**
 * Board Migration Rollback Script
 *
 * Reverses the board migration:
 * 1. Removes boardId from topics
 * 2. Removes boardId from appsettings
 * 3. Removes boards array from users
 * 4. Drops the boards collection
 *
 * Usage:
 *   APP_ENV=develop MONGODB_DB_NAME=lean-coffee-develop \
 *     bun run scripts/rollback-boards.ts --confirm=lean-coffee-develop
 *
 * Requires APP_ENV (develop, staging, or production), MONGODB_URI and MONGODB_DB_NAME.
 * APP_ENV must match MONGODB_DB_NAME (see src/lib/environment.ts). Inline variables
 * take precedence over .env.local.
 *
 * --confirm=<dbName> is required and must equal MONGODB_DB_NAME. When APP_ENV is
 * production, the flag must be --confirm=lean-coffee. The y/N prompt still runs
 * after the flag check.
 */

import { MongoClient, type Db, type Collection, type Document } from 'mongodb';
import { readFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { createInterface } from 'readline';
import { validateEnvironmentConfig } from '../src/lib/environment';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// ── Load .env.local ────────────────────────────────────────
function loadEnv(): void {
  try {
    const envPath = resolve(__dirname, '..', '.env.local');
    const content = readFileSync(envPath, 'utf-8');
    for (const line of content.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIndex = trimmed.indexOf('=');
      if (eqIndex === -1) continue;
      const key = trimmed.slice(0, eqIndex).trim();
      const value = trimmed.slice(eqIndex + 1).trim();
      if (!process.env[key]) {
        process.env[key] = value;
      }
    }
  } catch {
    console.error('Could not load .env.local — make sure it exists');
    process.exit(1);
  }
}

loadEnv();

const MONGODB_URI = process.env.MONGODB_URI;
const MONGODB_DB_NAME = process.env.MONGODB_DB_NAME;

if (!MONGODB_URI) {
  console.error('ERROR: MONGODB_URI is not defined in .env.local');
  process.exit(1);
}

if (!MONGODB_DB_NAME) {
  console.error('ERROR: MONGODB_DB_NAME is not defined in .env.local');
  process.exit(1);
}

// ── Environment guard and --confirm flag ───────────────────
function runEnvironmentGuard(databaseName: string): void {
  try {
    validateEnvironmentConfig(process.env.APP_ENV, databaseName);
  } catch (error) {
    console.error(`ERROR: ${(error as Error).message}`);
    process.exit(1);
  }

  const confirmPrefix = '--confirm=';
  const confirmArg = process.argv.slice(2).find((arg) => arg.startsWith(confirmPrefix));
  const confirmValue = confirmArg?.slice(confirmPrefix.length);

  if (confirmValue !== databaseName) {
    console.error(`ERROR: This script writes to "${databaseName}". Re-run with --confirm=${databaseName}.`);
    process.exit(1);
  }
}

runEnvironmentGuard(MONGODB_DB_NAME);

// ── Confirmation prompt ────────────────────────────────────
function confirm(question: string): Promise<boolean> {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((res) => {
    rl.question(question, (answer) => {
      rl.close();
      res(answer.toLowerCase() === 'y' || answer.toLowerCase() === 'yes');
    });
  });
}

// ── Rollback ───────────────────────────────────────────────
async function rollback(): Promise<void> {
  console.log('⚠️  BOARD MIGRATION ROLLBACK');
  console.log(`   Database: ${MONGODB_DB_NAME}`);
  console.log('');

  const proceed = await confirm('This will remove all board data. Are you sure? (y/N): ');
  if (!proceed) {
    console.log('Cancelled.');
    process.exit(0);
  }

  const client = new MongoClient(MONGODB_URI!);

  try {
    await client.connect();
    console.log('\n✅ Connected to MongoDB');

    const db: Db = client.db(MONGODB_DB_NAME);

    const usersCol: Collection<Document> = db.collection('users');
    const topicsCol: Collection<Document> = db.collection('topics');
    const settingsCol: Collection<Document> = db.collection('appsettings');
    const boardsCol: Collection<Document> = db.collection('boards');

    // Step 1: Remove boardId from topics
    console.log('\n📋 Step 1: Removing boardId from topics...');
    const topicResult = await topicsCol.updateMany({}, { $unset: { boardId: '' } });
    console.log(`   ✅ Updated ${topicResult.modifiedCount} topics`);

    // Step 2: Remove boardId from appsettings
    console.log('\n📋 Step 2: Removing boardId from appsettings...');
    const settingsResult = await settingsCol.updateMany({}, { $unset: { boardId: '' } });
    console.log(`   ✅ Updated ${settingsResult.modifiedCount} settings`);

    // Step 3: Remove boards from users
    console.log('\n📋 Step 3: Removing boards array from users...');
    const userResult = await usersCol.updateMany({}, { $unset: { boards: '' } });
    console.log(`   ✅ Updated ${userResult.modifiedCount} users`);

    // Step 4: Drop boards collection
    console.log('\n📋 Step 4: Dropping boards collection...');
    try {
      await boardsCol.drop();
      console.log('   ✅ boards collection dropped');
    } catch (e: any) {
      if (e.codeName === 'NamespaceNotFound') {
        console.log('   ℹ️  boards collection does not exist');
      } else {
        throw e;
      }
    }

    console.log('\n🎉 Rollback complete!');

  } catch (error) {
    console.error('\n❌ Rollback failed:', error);
    process.exit(1);
  } finally {
    await client.close();
    console.log('\n🔌 Disconnected from MongoDB');
  }
}

rollback();
