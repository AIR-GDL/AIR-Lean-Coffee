import { betterAuth } from 'better-auth';
import { APIError, createAuthMiddleware } from 'better-auth/api';
import { mongodbAdapter } from 'better-auth/adapters/mongodb';
import { nextCookies } from 'better-auth/next-js';
import { after } from 'next/server';
import { MongoClient, type Db } from 'mongodb';
import { validateEnvironmentConfig } from '@/lib/environment';
import connectDB from '@/lib/mongodb';
import { sendEmail } from '@/lib/server/email';
import { accountExistsNotice, resetPassword, verifyEmail } from '@/lib/server/emailTemplates';
import { getBrandColor, getSignupAllowedDomains } from '@/models/GlobalSettings';
import User from '@/models/User';

const MONGODB_URI = process.env.MONGODB_URI;
const MONGODB_DB_NAME = process.env.MONGODB_DB_NAME;

if (!MONGODB_URI) {
  throw new Error('Please define the MONGODB_URI environment variable inside .env.local');
}

if (!MONGODB_DB_NAME) {
  throw new Error('Please define the MONGODB_DB_NAME environment variable inside .env.local');
}

validateEnvironmentConfig(process.env.APP_ENV, MONGODB_DB_NAME);

const SESSION_EXPIRES_IN_SECONDS = 60 * 60 * 24 * 7;
const SESSION_UPDATE_AGE_SECONDS = 60 * 60 * 24;
const VERIFICATION_EXPIRES_IN_SECONDS = 60 * 60 * 24;
const RESET_PASSWORD_EXPIRES_IN_SECONDS = 60 * 60;
const MIN_PASSWORD_LENGTH = 8;
const EMAIL_SIGN_UP_PATH = '/sign-up/email';

// Dedicated client for Better Auth. Cached on globalThis so hot reloads reuse one connection pool.
const globalForAuth = globalThis as typeof globalThis & {
  leanCoffeeAuthMongoClient?: MongoClient;
};

// Drops a client that cannot serve requests. Closing is best effort.
function discardAuthMongoClient(client: MongoClient): void {
  if (globalForAuth.leanCoffeeAuthMongoClient === client) {
    globalForAuth.leanCoffeeAuthMongoClient = undefined;
  }

  void client.close().catch(() => undefined);
}

// The driver never reconnects a client whose first connect failed (its closed topology stays attached),
// so a failed connect discards the client and the next call builds a fresh one.
function getAuthMongoClient(): MongoClient {
  const cachedClient = globalForAuth.leanCoffeeAuthMongoClient;

  if (cachedClient) {
    return cachedClient;
  }

  const client = new MongoClient(MONGODB_URI!);
  globalForAuth.leanCoffeeAuthMongoClient = client;

  client.connect().catch((error: unknown) => {
    console.error('[auth] Could not connect the Better Auth MongoDB client. It will be rebuilt on the next call.', error);
    discardAuthMongoClient(client);
  });

  return client;
}

// Better Auth only calls db.collection(), once per operation. Resolving the collection through the current
// client means every operation uses a rebuilt client after a failed connect.
const authDb = {
  collection: (name: string) => getAuthMongoClient().db(MONGODB_DB_NAME).collection(name),
} as unknown as Db;

// Start connecting at load. A failure is logged and discarded, so it never stops the module from loading.
getAuthMongoClient();

function getAppBaseUrl(): string {
  const baseUrl = process.env.BETTER_AUTH_URL;

  if (!baseUrl) {
    throw new Error('BETTER_AUTH_URL is not set. Check .env.local.example.');
  }

  return baseUrl.replace(/\/+$/, '');
}

function getEmailDomain(email: string): string {
  const atIndex = email.lastIndexOf('@');

  return atIndex === -1 ? '' : email.slice(atIndex + 1);
}

// Rejects sign-ups outside the configured allowlist. An empty allowlist allows any domain.
async function assertSignupDomainAllowed(email: string): Promise<void> {
  await connectDB();

  const allowedDomains = await getSignupAllowedDomains();

  if (allowedDomains.length === 0) {
    return;
  }

  if (!allowedDomains.includes(getEmailDomain(email))) {
    throw new APIError('FORBIDDEN', {
      message: `Sign-up is limited to: ${allowedDomains.join(', ')}`,
    });
  }
}

// Emails follow the brand color from global settings; a lookup failure falls back to the default.
async function loadBrandColor(): Promise<string | undefined> {
  try {
    await connectDB();
    return await getBrandColor();
  } catch (error) {
    console.error('[auth] Could not read the brand color for emails.', error);
    return undefined;
  }
}

// Runs a task after the response is sent. On Vercel the function is frozen once the response
// is returned, so a bare promise can be cut off mid-send. `after` keeps the function alive
// until the task settles. Outside a request scope (scripts) `after` throws, and the task
// still runs because the promise has already started.
function runInBackground(task: Promise<unknown>): void {
  const guarded = task.catch((error: unknown) => {
    console.error('[auth] Background task failed.', error);
  });

  try {
    after(() => guarded);
  } catch {
    // No request scope: the guarded promise keeps running on its own.
  }
}

// Sends the "account already exists" notice without blocking the sign-up response
function queueAccountExistsNotice(user: { name: string; email: string }): void {
  const baseUrl = getAppBaseUrl();

  runInBackground(
    loadBrandColor().then((brandColor) =>
      sendEmail({
        to: user.email,
        ...accountExistsNotice({
          name: user.name,
          signInUrl: `${baseUrl}/sign-in`,
          resetUrl: `${baseUrl}/reset-password`,
          brandColor,
        }),
      }),
    ),
  );
}

// Keeps the app User document in step with the Better Auth user. Existing users keep their roles and boards.
async function linkAppUser(user: { name: string; email: string }): Promise<void> {
  await connectDB();

  const email = user.email.trim().toLowerCase();

  await User.updateOne(
    { email },
    { $setOnInsert: { name: user.name } },
    { upsert: true },
  );
}

export const auth = betterAuth({
  database: mongodbAdapter(authDb),
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL,
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    minPasswordLength: MIN_PASSWORD_LENGTH,
    resetPasswordTokenExpiresIn: RESET_PASSWORD_EXPIRES_IN_SECONDS,
    sendResetPassword: async ({ user, url }) => {
      const content = resetPassword({ name: user.name, url, brandColor: await loadBrandColor() });

      await sendEmail({ to: user.email, ...content });
    },
    // Only called when requireEmailVerification is true, so the existing account owner gets a notice
    onExistingUserSignUp: async ({ user }) => {
      queueAccountExistsNotice(user);
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    expiresIn: VERIFICATION_EXPIRES_IN_SECONDS,
    sendVerificationEmail: async ({ user, url }) => {
      const content = verifyEmail({ name: user.name, url, brandColor: await loadBrandColor() });

      await sendEmail({ to: user.email, ...content });
    },
  },
  session: {
    expiresIn: SESSION_EXPIRES_IN_SECONDS,
    updateAge: SESSION_UPDATE_AGE_SECONDS,
  },
  rateLimit: {
    enabled: true,
    storage: 'database',
  },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== EMAIL_SIGN_UP_PATH) {
        return;
      }

      const email = typeof ctx.body?.email === 'string' ? ctx.body.email.trim().toLowerCase() : '';

      if (!email) {
        return;
      }

      await assertSignupDomainAllowed(email);
    }),
  },
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          await linkAppUser(user);
        },
      },
    },
  },
  advanced: {
    // Email sends run in the background so response time does not reveal whether an account exists.
    backgroundTasks: {
      handler: (task) => {
        runInBackground(task);
      },
    },
  },
  plugins: [nextCookies()],
});

export type AuthSession = typeof auth.$Infer.Session;
export type AuthUser = typeof auth.$Infer.Session.user;
