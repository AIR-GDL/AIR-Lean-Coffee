# Spec Delta

## Purpose

Defines the safety rules for copying MongoDB databases between environments and for running migration and rollback scripts, so that data is written only to an intended, empty target and production data is never changed by accident.

## ADDED Requirements

### Requirement: Copy script accepts only a source and a target
The copy script SHALL take a source database name and a target database name as its first two arguments, and an optional `--dry-run` flag. It SHALL reject any other argument. The target SHALL be one of `lean-coffee-develop` or `lean-coffee-staging`.

#### Scenario: Missing arguments
- **WHEN** the copy script is run with fewer than two database names
- **THEN** it prints a usage message and exits with a non-zero status without connecting to MongoDB

#### Scenario: Target is not an allowed environment database
- **WHEN** the target is `lean-coffee`, `air-lean-coffee`, or any name other than `lean-coffee-develop` or `lean-coffee-staging`
- **THEN** the script refuses and exits with a non-zero status before any dump or restore runs

#### Scenario: Target equals source
- **WHEN** the source and target names are identical
- **THEN** the script refuses and exits with a non-zero status before any dump or restore runs

### Requirement: Copy script refuses a non-empty target
The copy script SHALL check that the target database contains no collections with documents before it restores anything. If the target is not empty, the script SHALL refuse and make no change to it.

#### Scenario: Target already contains data
- **WHEN** the target database has at least one collection with documents
- **THEN** the script exits with a non-zero status, names the target database, and restores nothing

#### Scenario: Target does not exist yet
- **WHEN** the target database does not exist on the cluster
- **THEN** the script treats it as empty and continues to restore

### Requirement: Legacy source is read-only
The copy script SHALL only read from the source database, using dump operations. It SHALL NOT create, modify, drop, or index any collection in the source database.

#### Scenario: Copy from the legacy database
- **WHEN** the source is `air-lean-coffee` and the target is `lean-coffee-staging`
- **THEN** the script performs only read operations against `air-lean-coffee` and all writes go to `lean-coffee-staging`

#### Scenario: Source is never a write target
- **WHEN** any copy operation runs
- **THEN** no restore operation is directed at the source database name

### Requirement: Copy keeps the database name on restore
The copy script SHALL restore the dumped namespaces under the target database name using namespace rename options, so that the target database is created with the same collections, documents, and indexes as the source.

#### Scenario: Full copy of lean-coffee to develop
- **WHEN** the script copies `lean-coffee` to `lean-coffee-develop`
- **THEN** every collection in `lean-coffee` exists in `lean-coffee-develop` with the same document count and indexes

#### Scenario: Copy counts are reported
- **WHEN** a copy completes
- **THEN** the script prints the source and target database names and the document count per collection, and nothing else from the data

### Requirement: Credentials stay out of process arguments and output
The copy script SHALL read the connection string only from the `MONGODB_URI` environment variable. It SHALL NOT accept a connection string as an argument, SHALL NOT pass it on a command line, and SHALL NOT print it, including in error output.

#### Scenario: Connection string missing
- **WHEN** `MONGODB_URI` is unset or empty
- **THEN** the script exits with a non-zero status and prints the variable name only

#### Scenario: Connection fails
- **WHEN** the MongoDB tools report an error that contains connection details
- **THEN** the script prints a redacted error message and does not echo the tool output containing the connection string

#### Scenario: Temporary credential file
- **WHEN** the script needs the connection string for the MongoDB tools
- **THEN** it writes it to a temporary file readable only by the owner, and removes that file on normal exit, on error, and on interrupt

### Requirement: Dry run performs no writes
When `--dry-run` is given, the copy script SHALL report the planned source, target, and source collection counts, and SHALL NOT run a dump or restore or write to any database.

#### Scenario: Dry run to staging
- **WHEN** the script runs with `--dry-run` for `air-lean-coffee` to `lean-coffee-staging`
- **THEN** it prints the plan and counts, creates no dump directory, and the target database is unchanged

### Requirement: Migration and rollback require a matching confirmation flag
The board migration script and the board rollback script SHALL require a `--confirm=<dbName>` flag whose value equals `MONGODB_DB_NAME` before performing any write. Without a matching flag, each script SHALL exit with a non-zero status and change nothing.

#### Scenario: Confirmation flag missing
- **WHEN** either script runs without `--confirm`
- **THEN** it prints the database name it would target and the required flag, exits with a non-zero status, and performs no write

#### Scenario: Confirmation flag does not match
- **WHEN** `--confirm` names a different database than `MONGODB_DB_NAME`
- **THEN** the script exits with a non-zero status and performs no write

#### Scenario: Confirmation flag matches
- **WHEN** `--confirm` equals `MONGODB_DB_NAME` and the environment guard passes
- **THEN** the script continues to its existing steps

### Requirement: Production scripts require the production database name
When `APP_ENV` is `production`, the migration and rollback scripts SHALL run only if `MONGODB_DB_NAME` is `lean-coffee` and the `--confirm` value is also `lean-coffee`. In every other case they SHALL refuse.

#### Scenario: Production script with matching confirmation
- **WHEN** `APP_ENV` is `production`, `MONGODB_DB_NAME` is `lean-coffee`, and `--confirm=lean-coffee` is given
- **THEN** the script continues to its existing steps

#### Scenario: Production script without confirmation
- **WHEN** `APP_ENV` is `production` and no `--confirm` flag is given
- **THEN** the script exits with a non-zero status and performs no write

### Requirement: Migration remains idempotent on the copied database
The board migration script SHALL keep its existing check for a default board and SHALL exit without writing when that board already exists, so re-running it against a copied database does not duplicate data.

#### Scenario: Re-run against an already migrated database
- **WHEN** the migration script runs against a database that already has the default board
- **THEN** it reports that the board exists, skips creation, and writes nothing

### Requirement: Rollback keeps its interactive prompt
The board rollback script SHALL keep its interactive `y/N` confirmation prompt in addition to the `--confirm` flag. A `y` answer is required before any write.

#### Scenario: Operator declines the prompt
- **WHEN** the operator answers anything other than `y` or `yes` to the rollback prompt
- **THEN** the script prints that the operation was cancelled and performs no write

### Requirement: Staging is built from the legacy copy and then migrated
The staging database SHALL be created by copying `air-lean-coffee` to `lean-coffee-staging` and then running the board migration against `lean-coffee-staging` only. The migration SHALL NOT run against `air-lean-coffee`.

#### Scenario: Staging build order
- **WHEN** an operator builds `lean-coffee-staging`
- **THEN** the copy step completes and verifies first, and the migration step is run with `APP_ENV=staging`, `MONGODB_DB_NAME=lean-coffee-staging`, and a matching `--confirm` value

### Requirement: Runbook records the operating order
The system SHALL document in `docs/ENVIRONMENTS.md` the order of database operations: build staging from the legacy copy and migrate it, then copy production to develop, followed by the environment variable matrix, Pusher setup, rollback by dropping the copy database, and verification.

#### Scenario: Operator follows the runbook
- **WHEN** an operator reads `docs/ENVIRONMENTS.md`
- **THEN** each step names its database, its required environment variables, and the verification check that confirms it before the next step
