# Spec Delta

## Purpose

Defines how the Lean Coffee app and its database scripts determine their runtime environment from APP_ENV, which MongoDB database each environment may use, and the startup guard that refuses to run against a mismatched database.

## ADDED Requirements

### Requirement: APP_ENV selects the runtime environment
The system SHALL require the environment variable `APP_ENV` to be set to exactly one of `develop`, `staging`, or `production`. The value is case-sensitive and is read only on the server.

#### Scenario: APP_ENV is missing
- **WHEN** the app or a database script starts and `APP_ENV` is unset or empty
- **THEN** startup fails before any database connection is opened, and the error message names the `APP_ENV` variable

#### Scenario: APP_ENV has an unknown value
- **WHEN** `APP_ENV` is set to a value other than `develop`, `staging`, or `production`, such as `prod` or `Production`
- **THEN** startup fails before any database connection is opened, and the error message lists the three accepted values

#### Scenario: APP_ENV is exposed to the browser
- **WHEN** the client bundle is built
- **THEN** no `NEXT_PUBLIC_` variant of `APP_ENV` is defined or read by client code

### Requirement: Each environment maps to one database
The system SHALL map each environment to exactly one database name: `develop` to `lean-coffee-develop`, `staging` to `lean-coffee-staging`, and `production` to `lean-coffee`. The system SHALL define this mapping in one shared module that the app and every database script import.

#### Scenario: Matching APP_ENV and MONGODB_DB_NAME
- **WHEN** `APP_ENV` is `develop` and `MONGODB_DB_NAME` is `lean-coffee-develop`
- **THEN** the guard passes and the app or script continues to its normal startup

#### Scenario: Mismatched APP_ENV and MONGODB_DB_NAME
- **WHEN** `APP_ENV` is `develop` and `MONGODB_DB_NAME` is `lean-coffee`
- **THEN** startup fails before any database connection is opened, and the error message names both the `APP_ENV` value and the expected database name, without printing the connection string

#### Scenario: Missing database name
- **WHEN** `APP_ENV` is valid and `MONGODB_DB_NAME` is unset or empty
- **THEN** startup fails before any database connection is opened

### Requirement: The legacy database is never an application target
The system SHALL NOT accept `air-lean-coffee` as `MONGODB_DB_NAME` for any value of `APP_ENV`. The legacy database SHALL be used only as a read-only source when copying data.

#### Scenario: Legacy database configured for staging
- **WHEN** `APP_ENV` is `staging` and `MONGODB_DB_NAME` is `air-lean-coffee`
- **THEN** startup fails before any database connection is opened, because the expected database for `staging` is `lean-coffee-staging`

#### Scenario: Legacy database configured for production
- **WHEN** `APP_ENV` is `production` and `MONGODB_DB_NAME` is `air-lean-coffee`
- **THEN** startup fails before any database connection is opened, because the expected database for `production` is `lean-coffee`

### Requirement: The guard runs before any connection in the app and in scripts
The system SHALL run the environment guard in the database connection module and in each database script before the first MongoDB client is created or connected.

#### Scenario: App database connection with a mismatch
- **WHEN** the database connection module is imported with a mismatched `APP_ENV` and `MONGODB_DB_NAME`
- **THEN** the module throws during import and no connection to MongoDB is attempted

#### Scenario: Migration script with a mismatch
- **WHEN** the board migration script runs with a mismatched `APP_ENV` and `MONGODB_DB_NAME`
- **THEN** the script exits with a non-zero status and no MongoDB client is created

#### Scenario: Rollback script with a mismatch
- **WHEN** the board rollback script runs with a mismatched `APP_ENV` and `MONGODB_DB_NAME`
- **THEN** the script exits with a non-zero status and no MongoDB client is created

### Requirement: One shared mapping module
The system SHALL keep the environment names and the environment-to-database mapping in a single module with no runtime dependencies, so that the Next.js app and the Bun scripts use identical rules and the mapping is never duplicated.

#### Scenario: Script uses the shared mapping
- **WHEN** a database script validates its environment
- **THEN** it imports the validation function from the shared module rather than declaring its own copy of the mapping

#### Scenario: Mapping change
- **WHEN** a developer changes the expected database for an environment
- **THEN** the change is made in the shared module only and applies to the app and all scripts

### Requirement: Environment template documents APP_ENV
The system SHALL document `APP_ENV` and the expected database name for each environment in `.env.local.example`, using placeholder values only and no real connection strings, passwords, or API keys.

#### Scenario: New developer copies the template
- **WHEN** a developer copies `.env.local.example` to `.env.local`
- **THEN** the template lists `APP_ENV` with its three accepted values and the database name expected for each, and contains no real secret values
