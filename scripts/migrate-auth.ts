#!/usr/bin/env bun

/**
 * Auth Migration Script
 *
 * Prepares the database for Better Auth email and password sign-in:
 * 1. Reports how many app users exist and how many already have a Better Auth account
 *    (same lowercased email).
 * 2. Stops without writing when two app users share a lowercased email.
 * 3. Lowercases and trims app user emails. Conflicts are reported, never merged.
 * 4. Creates the indexes Better Auth needs, only when they are missing.
 * 5. Sets the global sign-up domain list, only when --signup-domains is passed.
 *
 * Nothing is deleted. Linking to app users happens on sign-up and on verified sign-in.
 *
 * Usage:
 *   bun run migrate:auth --dry-run
 *   APP_ENV=develop MONGODB_DB_NAME=lean-coffee-develop \
 *     bun run migrate:auth --confirm=lean-coffee-develop [--signup-domains=improving.com]
 *
 * Requires APP_ENV, MONGODB_URI and MONGODB_DB_NAME. APP_ENV must match MONGODB_DB_NAME
 * (see src/lib/environment.ts). Inline variables take precedence over .env.local.
 *
 * --dry-run reads the database and prints the plan. It needs no --confirm and writes nothing.
 * Without --dry-run, --confirm=<dbName> is required and must equal MONGODB_DB_NAME.
 * Staging and production runs require explicit confirmation of the target from the operator.
 */

import { MongoClient, type Db, type Document, type Collection } from 'mongodb';
import { readFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { validateEnvironmentConfig } from '../src/lib/environment';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// ── Load .env.local ────────────────────────────────────────
// Missing file is allowed when the variables are set inline. The required checks below report what is missing.
function loadEnv(): void {
  let content: string;

  try {
    content = readFileSync(resolve(__dirname, '..', '.env.local'), 'utf-8');
  } catch {
    return;
  }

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

// ── Environment guard, flags and --confirm ─────────────────
function runEnvironmentGuard(databaseName: string): void {
  try {
    validateEnvironmentConfig(process.env.APP_ENV, databaseName);
  } catch (error) {
    console.error(`ERROR: ${(error as Error).message}`);
    process.exit(1);
  }
}

runEnvironmentGuard(MONGODB_DB_NAME);

const args = process.argv.slice(2);
const isDryRun = args.includes('--dry-run');

const CONFIRM_PREFIX = '--confirm=';
const SIGNUP_DOMAINS_PREFIX = '--signup-domains=';
const confirmValue = args.find((arg) => arg.startsWith(CONFIRM_PREFIX))?.slice(CONFIRM_PREFIX.length);

if (!isDryRun && confirmValue !== MONGODB_DB_NAME) {
  console.error(`ERROR: This script writes to "${MONGODB_DB_NAME}". Re-run with --confirm=${MONGODB_DB_NAME}, or use --dry-run.`);
  process.exit(1);
}

// ── Sign-up domains ────────────────────────────────────────
const DOMAIN_PATTERN = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/;

function parseSignupDomains(value: string): string[] {
  const domains = value
    .split(',')
    .map((entry) => entry.trim().toLowerCase().replace(/^@/, ''))
    .filter((entry) => entry.length > 0);

  const uniqueDomains = [...new Set(domains)];
  const invalidDomain = uniqueDomains.find((domain) => !DOMAIN_PATTERN.test(domain));

  if (invalidDomain) {
    console.error(`ERROR: "${invalidDomain}" is not a valid domain. Use plain domains such as improving.com.`);
    process.exit(1);
  }

  return uniqueDomains;
}

const signupDomainsArg = args.find((arg) => arg.startsWith(SIGNUP_DOMAINS_PREFIX));
const signupDomains = signupDomainsArg
  ? parseSignupDomains(signupDomainsArg.slice(SIGNUP_DOMAINS_PREFIX.length))
  : null;

// ── Collections ────────────────────────────────────────────
const APP_USERS_COLLECTION = 'users';
const AUTH_USERS_COLLECTION = 'user';
const GLOBAL_SETTINGS_COLLECTION = 'globalsettings';
const GLOBAL_SETTINGS_KEY = 'global';

interface IndexPlan {
  collection: string;
  key: Record<string, 1>;
  unique: boolean;
  name: string;
}

// Indexes Better Auth relies on. Each is created only when no index with the same key exists.
const INDEX_PLAN: IndexPlan[] = [
  { collection: AUTH_USERS_COLLECTION, key: { email: 1 }, unique: true, name: 'user_email_unique' },
  { collection: 'session', key: { token: 1 }, unique: true, name: 'session_token_unique' },
  { collection: 'session', key: { userId: 1 }, unique: false, name: 'session_user_id' },
  { collection: 'account', key: { userId: 1 }, unique: false, name: 'account_user_id' },
  { collection: 'verification', key: { identifier: 1 }, unique: false, name: 'verification_identifier' },
];

// ── Helpers ────────────────────────────────────────────────
function normalizeEmail(value: unknown): string {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

async function collectionExists(db: Db, name: string): Promise<boolean> {
  const found = await db.listCollections({ name }, { nameOnly: true }).toArray();
  return found.length > 0;
}

async function existingKeyIndexNames(db: Db, plan: IndexPlan): Promise<string[]> {
  if (!(await collectionExists(db, plan.collection))) {
    return [];
  }

  const indexes = await db.collection(plan.collection).listIndexes().toArray();
  const wantedKey = JSON.stringify(plan.key);

  return indexes
    .filter((index) => JSON.stringify(index.key) === wantedKey)
    .map((index) => String(index.name));
}

// ── Migration ──────────────────────────────────────────────
async function migrate(): Promise<void> {
  const client = new MongoClient(MONGODB_URI!);

  try {
    await client.connect();
    console.log('Connected to MongoDB');
    console.log(`Mode: ${isDryRun ? 'DRY RUN (no writes)' : 'WRITE'}`);

    const db: Db = client.db(MONGODB_DB_NAME);
    const appUsers: Collection<Document> = db.collection(APP_USERS_COLLECTION);

    // ── Step 1: App users and duplicates ───────────────────
    console.log('\nStep 1: Checking app users...');

    const appUserCount = await appUsers.countDocuments({});
    const appUserDocs = await appUsers.find({}, { projection: { email: 1 } }).toArray();

    const duplicateGroups = await appUsers
      .aggregate([
        { $project: { normalized: { $toLower: { $trim: { input: { $ifNull: ['$email', ''] } } } } } },
        { $match: { normalized: { $ne: '' } } },
        { $group: { _id: '$normalized', count: { $sum: 1 }, ids: { $push: '$_id' } } },
        { $match: { count: { $gt: 1 } } },
      ])
      .toArray();

    console.log(`   App users: ${appUserCount}`);
    console.log(`   Duplicate lowercased emails: ${duplicateGroups.length}`);

    if (duplicateGroups.length > 0) {
      for (const group of duplicateGroups) {
        const ids = (group.ids as unknown[]).map((id) => String(id)).join(', ');
        console.error(`   CONFLICT: "${group._id}" is used by ${group.count} app users (ids: ${ids})`);
      }
      console.error('\nSTOP: Duplicate emails found in the app users collection. Nothing was written.');
      console.error('Resolve the duplicates by hand, then run this script again.');
      process.exitCode = 1;
      return;
    }

    // ── Step 2: Better Auth accounts and duplicates ────────
    console.log('\nStep 2: Checking Better Auth accounts...');

    const authUsers: Collection<Document> = db.collection(AUTH_USERS_COLLECTION);
    const hasAuthUsersCollection = await collectionExists(db, AUTH_USERS_COLLECTION);

    const authEmails = new Set<string>();
    let authUserCount = 0;

    if (hasAuthUsersCollection) {
      authUserCount = await authUsers.countDocuments({});
      const authDocs = await authUsers.find({}, { projection: { email: 1 } }).toArray();
      for (const doc of authDocs) {
        const email = normalizeEmail(doc.email);
        if (email) authEmails.add(email);
      }

      const authDuplicates = await authUsers
        .aggregate([
          { $project: { normalized: { $toLower: { $trim: { input: { $ifNull: ['$email', ''] } } } } } },
          { $match: { normalized: { $ne: '' } } },
          { $group: { _id: '$normalized', count: { $sum: 1 } } },
          { $match: { count: { $gt: 1 } } },
        ])
        .toArray();

      if (authDuplicates.length > 0) {
        console.error(`   CONFLICT: ${authDuplicates.length} lowercased email(s) appear more than once in Better Auth users.`);
        console.error('\nSTOP: Duplicate Better Auth accounts found. Nothing was written.');
        process.exitCode = 1;
        return;
      }
    }

    const linkedCount = appUserDocs.filter((doc) => authEmails.has(normalizeEmail(doc.email))).length;
    const unlinkedCount = appUserDocs.length - linkedCount;

    console.log(`   Better Auth users: ${authUserCount}`);
    console.log(`   App users with a Better Auth account (same lowercased email): ${linkedCount}`);
    console.log(`   App users without one yet (they link on first sign-up): ${unlinkedCount}`);

    // ── Step 3: Email normalization ────────────────────────
    console.log('\nStep 3: Normalizing app user emails...');

    const emailUpdates = appUserDocs
      .map((doc) => ({ id: doc._id, current: doc.email, normalized: normalizeEmail(doc.email) }))
      .filter((update) => update.normalized !== '' && update.current !== update.normalized);

    const missingEmailCount = appUserDocs.filter((doc) => normalizeEmail(doc.email) === '').length;

    console.log(`   Emails to lowercase or trim: ${emailUpdates.length}`);
    if (missingEmailCount > 0) {
      console.log(`   App users without an email (reported, not changed): ${missingEmailCount}`);
    }

    // ── Step 4: Indexes ────────────────────────────────────
    console.log('\nStep 4: Checking indexes...');

    const indexesToCreate: IndexPlan[] = [];

    for (const plan of INDEX_PLAN) {
      const existingNames = await existingKeyIndexNames(db, plan);
      const label = `${plan.collection}.${Object.keys(plan.key)[0]}${plan.unique ? ' (unique)' : ''}`;

      if (existingNames.length > 0) {
        console.log(`   Present: ${label} as "${existingNames[0]}"`);
        continue;
      }

      console.log(`   Missing: ${label}`);
      indexesToCreate.push(plan);
    }

    // ── Step 5: Sign-up domains ────────────────────────────
    console.log('\nStep 5: Sign-up domains...');

    const settingsCollection: Collection<Document> = db.collection(GLOBAL_SETTINGS_COLLECTION);

    if (signupDomains === null) {
      console.log('   Not requested. Pass --signup-domains=<domain> to set the list.');
    } else {
      const current = await settingsCollection.findOne({ key: GLOBAL_SETTINGS_KEY }, { projection: { signupAllowedDomains: 1 } });
      const storedDomains: unknown = current?.signupAllowedDomains;
      const currentDomains = Array.isArray(storedDomains) ? storedDomains : [];
      console.log(`   Current: ${currentDomains.length > 0 ? currentDomains.join(', ') : '(empty, anyone may sign up)'}`);
      console.log(`   Planned: ${signupDomains.join(', ')}`);
    }

    // ── Dry run stops here ─────────────────────────────────
    if (isDryRun) {
      console.log('\nDry run complete. Nothing was written.');
      console.log(`Planned writes: ${emailUpdates.length} email update(s), ${indexesToCreate.length} index(es)${signupDomains === null ? '' : ', 1 settings update'}.`);
      return;
    }

    // ── Write phase ────────────────────────────────────────
    console.log('\nApplying changes...');

    let updatedEmails = 0;
    for (const update of emailUpdates) {
      const result = await appUsers.updateOne({ _id: update.id }, { $set: { email: update.normalized } });
      updatedEmails += result.modifiedCount;
    }
    console.log(`   App user emails updated: ${updatedEmails}`);

    let createdIndexes = 0;
    for (const plan of indexesToCreate) {
      await db.collection(plan.collection).createIndex(plan.key, { name: plan.name, unique: plan.unique });
      createdIndexes += 1;
    }
    console.log(`   Indexes created: ${createdIndexes}`);

    if (signupDomains !== null) {
      await settingsCollection.updateOne(
        { key: GLOBAL_SETTINGS_KEY },
        { $set: { signupAllowedDomains: signupDomains } },
        { upsert: true },
      );
      console.log(`   Sign-up domains set: ${signupDomains.join(', ')}`);
    }

    console.log('\nMigration complete. No documents were deleted.');
  } catch (error) {
    console.error('ERROR: Auth migration failed.', error instanceof Error ? error.message : 'unknown error');
    process.exitCode = 1;
  } finally {
    await client.close();
  }
}

migrate();
