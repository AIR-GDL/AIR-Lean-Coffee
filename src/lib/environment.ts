/**
 * Shared environment rules for the app and the database scripts.
 * This module has no imports so Turbopack and Bun run it unchanged.
 */

/** Accepted APP_ENV values. Matching is case-sensitive. */
export const APP_ENVIRONMENTS = ["develop", "staging", "production"] as const;

export type AppEnvironment = (typeof APP_ENVIRONMENTS)[number];

/** The one database each environment may use. */
export const ENVIRONMENT_DATABASE_NAMES: Readonly<Record<AppEnvironment, string>> = {
  develop: "lean-coffee-develop",
  staging: "lean-coffee-staging",
  production: "lean-coffee",
};

/** Legacy database. It is a read-only copy source and is never an application target. */
export const LEGACY_DATABASE_NAME = "air-lean-coffee";

export function isAppEnvironment(value: string): value is AppEnvironment {
  return (APP_ENVIRONMENTS as readonly string[]).includes(value);
}

/**
 * Checks APP_ENV and MONGODB_DB_NAME before any MongoDB client is created.
 * Returns the validated environment. Error messages never include a connection string.
 */
export function validateEnvironmentConfig(
  appEnv: string | undefined,
  databaseName: string | undefined,
): AppEnvironment {
  if (!appEnv) {
    throw new Error(`APP_ENV is not set. Set it to one of: ${APP_ENVIRONMENTS.join(", ")}.`);
  }

  if (!isAppEnvironment(appEnv)) {
    throw new Error(`APP_ENV has an unknown value. Accepted values: ${APP_ENVIRONMENTS.join(", ")}.`);
  }

  const expectedDatabaseName = ENVIRONMENT_DATABASE_NAMES[appEnv];

  if (!databaseName) {
    throw new Error(`MONGODB_DB_NAME is not set. APP_ENV=${appEnv} requires ${expectedDatabaseName}.`);
  }

  if (databaseName === LEGACY_DATABASE_NAME) {
    throw new Error(
      `MONGODB_DB_NAME must not be ${LEGACY_DATABASE_NAME}. It is the legacy database and is never an application target. APP_ENV=${appEnv} requires ${expectedDatabaseName}.`,
    );
  }

  if (databaseName !== expectedDatabaseName) {
    throw new Error(`MONGODB_DB_NAME does not match APP_ENV=${appEnv}. Expected ${expectedDatabaseName}.`);
  }

  return appEnv;
}
