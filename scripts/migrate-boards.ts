#!/usr/bin/env bun

/**
 * Board Migration Script
 *
 * Migrates existing data to the multi-board system:
 * 1. Creates a default "Lean Coffee" board
 * 2. Sets Carlos Diaz as creator, both Carlos + Raul as admins
 * 3. Adds all existing users as members
 * 4. Links all existing topics and settings to the board
 * 5. Updates all users with the board reference
 *
 * Usage:
 *   APP_ENV=develop MONGODB_DB_NAME=lean-coffee-develop \
 *     bun run scripts/migrate-boards.ts --confirm=lean-coffee-develop
 *
 * Requires APP_ENV (develop, staging, or production), MONGODB_URI and MONGODB_DB_NAME.
 * APP_ENV must match MONGODB_DB_NAME (see src/lib/environment.ts). Inline variables
 * take precedence over .env.local.
 *
 * --confirm=<dbName> is required and must equal MONGODB_DB_NAME. When APP_ENV is
 * production, the flag must be --confirm=lean-coffee.
 */

import { MongoClient, ObjectId, type Db, type Collection, type Document } from 'mongodb';
import { readFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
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

// ── Config ─────────────────────────────────────────────────
const ADMIN_EMAILS = [
  'carlos.diaz@improving.com',
  'raul.delgado@improving.com',
];
const BOARD_CREATOR_EMAIL = 'carlos.diaz@improving.com';
const DEFAULT_BOARD_NAME = 'Lean Coffee';
const DEFAULT_BOARD_SLUG = 'default';

// ── Types ──────────────────────────────────────────────────
interface UserDoc extends Document {
  _id: ObjectId;
  name: string;
  email: string;
  boards?: ObjectId[];
}

interface BoardDoc extends Document {
  _id: ObjectId;
  slug: string;
  name: string;
  admins: ObjectId[];
  members: ObjectId[];
}

// ── Migration ──────────────────────────────────────────────
async function migrate(): Promise<void> {
  const client = new MongoClient(MONGODB_URI!);

  try {
    await client.connect();
    console.log('✅ Connected to MongoDB');

    const db: Db = client.db(MONGODB_DB_NAME);

    const usersCol: Collection<UserDoc> = db.collection('users');
    const topicsCol: Collection<Document> = db.collection('topics');
    const settingsCol: Collection<Document> = db.collection('appsettings');
    const boardsCol: Collection<BoardDoc> = db.collection('boards');

    // ── Pre-flight checks ──────────────────────────────────
    const existingBoard = await boardsCol.findOne({ slug: DEFAULT_BOARD_SLUG });
    if (existingBoard) {
      console.log(`⚠️  Board with slug "${DEFAULT_BOARD_SLUG}" already exists (id: ${existingBoard._id}). Skipping creation.`);
      console.log('   If you want to re-run, drop the board first:');
      console.log(`   db.boards.deleteOne({ slug: "${DEFAULT_BOARD_SLUG}" })`);
      await client.close();
      return;
    }

    // ── Step 1: Find admin users ───────────────────────────
    console.log('\n📋 Step 1: Finding admin users...');

    const creator = await usersCol.findOne({ email: BOARD_CREATOR_EMAIL });
    if (!creator) {
      console.error(`ERROR: Creator user "${BOARD_CREATOR_EMAIL}" not found in users collection`);
      process.exit(1);
    }
    console.log(`   Creator: ${creator.name} (${creator.email}) — ${creator._id}`);

    const adminUsers: UserDoc[] = [];
    for (const email of ADMIN_EMAILS) {
      const user = await usersCol.findOne({ email });
      if (!user) {
        console.error(`ERROR: Admin user "${email}" not found in users collection`);
        process.exit(1);
      }
      adminUsers.push(user);
      console.log(`   Admin: ${user.name} (${user.email}) — ${user._id}`);
    }

    // ── Step 2: Get all users ──────────────────────────────
    console.log('\n📋 Step 2: Fetching all users...');
    const allUsers = await usersCol.find({}).toArray();
    const allUserIds = allUsers.map((u) => u._id);
    console.log(`   Found ${allUsers.length} users`);

    // ── Step 3: Create default board ───────────────────────
    console.log('\n📋 Step 3: Creating default board...');
    const now = new Date();

    const boardResult = await boardsCol.insertOne({
      slug: DEFAULT_BOARD_SLUG,
      name: DEFAULT_BOARD_NAME,
      createdBy: creator._id,
      admins: adminUsers.map((u) => u._id),
      members: allUserIds,
      createdAt: now,
      updatedAt: now,
    } as any);

    const boardId = boardResult.insertedId;
    console.log(`   ✅ Board created: "${DEFAULT_BOARD_NAME}" (slug: ${DEFAULT_BOARD_SLUG}, id: ${boardId})`);

    // ── Step 4: Update topics ──────────────────────────────
    console.log('\n📋 Step 4: Adding boardId to topics...');
    const topicsWithout = await topicsCol.countDocuments({ boardId: { $exists: false } });
    console.log(`   Topics without boardId: ${topicsWithout}`);

    if (topicsWithout > 0) {
      const topicResult = await topicsCol.updateMany(
        { boardId: { $exists: false } },
        { $set: { boardId } }
      );
      console.log(`   ✅ Updated ${topicResult.modifiedCount} topics`);
    } else {
      console.log('   ℹ️  All topics already have boardId');
    }

    // ── Step 5: Update appsettings ─────────────────────────
    console.log('\n📋 Step 5: Adding boardId to appsettings...');
    const settingsWithout = await settingsCol.countDocuments({ boardId: { $exists: false } });
    console.log(`   Settings without boardId: ${settingsWithout}`);

    if (settingsWithout > 0) {
      const settingsResult = await settingsCol.updateMany(
        { boardId: { $exists: false } },
        { $set: { boardId } }
      );
      console.log(`   ✅ Updated ${settingsResult.modifiedCount} settings documents`);
    } else {
      const existingSettings = await settingsCol.findOne({ boardId });
      if (!existingSettings) {
        console.log('   Creating default settings for board...');
        await settingsCol.insertOne({
          boardId,
          votesPerUser: 3,
          minDiscussionMinutes: 1,
          maxDiscussionMinutes: 10,
          hideArchivedTopics: false,
          createdAt: now,
          updatedAt: now,
        });
        console.log('   ✅ Default settings created');
      } else {
        console.log('   ℹ️  Settings already exist for this board');
      }
    }

    // ── Step 6: Update users ───────────────────────────────
    console.log('\n📋 Step 6: Adding board to users...');
    const usersWithout = await usersCol.countDocuments({
      $or: [
        { boards: { $exists: false } },
        { boards: { $size: 0 } },
      ],
    });
    console.log(`   Users without boards: ${usersWithout}`);

    const userResult = await usersCol.updateMany(
      {},
      { $addToSet: { boards: boardId } as any }
    );
    console.log(`   ✅ Updated ${userResult.modifiedCount} users`);

    // ── Step 7: Create indexes ─────────────────────────────
    console.log('\n📋 Step 7: Creating indexes...');
    await boardsCol.createIndex({ slug: 1 }, { unique: true });
    console.log('   ✅ boards.slug unique index');
    await topicsCol.createIndex({ boardId: 1 });
    console.log('   ✅ topics.boardId index');

    // ── Verification ───────────────────────────────────────
    console.log('\n📋 Verification...');
    const topicsNoBoardId = await topicsCol.countDocuments({ boardId: { $exists: false } });
    const usersNoBoards = await usersCol.countDocuments({ boards: { $exists: false } });
    const settingsNoBoardId = await settingsCol.countDocuments({ boardId: { $exists: false } });
    const board = await boardsCol.findOne({ slug: DEFAULT_BOARD_SLUG });
    const boardMembers = board?.members?.length || 0;
    const boardAdmins = board?.admins?.length || 0;

    console.log(`   Topics without boardId: ${topicsNoBoardId} ${topicsNoBoardId === 0 ? '✅' : '❌'}`);
    console.log(`   Users without boards: ${usersNoBoards} ${usersNoBoards === 0 ? '✅' : '❌'}`);
    console.log(`   Settings without boardId: ${settingsNoBoardId} ${settingsNoBoardId === 0 ? '✅' : '❌'}`);
    console.log(`   Board members: ${boardMembers}`);
    console.log(`   Board admins: ${boardAdmins}`);

    console.log('\n🎉 Migration complete!');
    console.log(`   Board URL: http://localhost:3000/${DEFAULT_BOARD_SLUG}`);

  } catch (error) {
    console.error('\n❌ Migration failed:', error);
    process.exit(1);
  } finally {
    await client.close();
    console.log('\n🔌 Disconnected from MongoDB');
  }
}

migrate();
