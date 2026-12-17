#!/usr/bin/env bash
# copy-database.sh: copy one MongoDB database into an environment database.
#
# Usage: bash scripts/copy-database.sh <source-db> <target-db> [--dry-run] [--allow-production] [--replace]
#
# The connection string is read from MONGODB_URI in the environment only. It is
# never printed, never passed as an argument, and reaches mongodump and
# mongorestore through a private YAML config file that is removed on exit.
# Exit codes: 0 success, 1 refused or failed, 2 usage error.
#
# Production is a target only for air-lean-coffee -> lean-coffee, and only with
# --allow-production plus a typed confirmation of the target name at an
# interactive prompt. --dry-run never prompts and never writes.
#
# develop and staging targets must hold no documents unless --replace is passed.
# A replace backs up the target first (when it holds documents), then drops every
# target collection one by one, then restores the source. Collections the source
# does not have never survive a copy: the run fails if any are left afterwards.
#
# Check order (design D4): arguments, target, source, tools, MONGODB_URI, then
# any network call. Bash 3.2 compatible (macOS system bash).

set -euo pipefail
umask 077

readonly PRODUCTION_DB="lean-coffee"
readonly LEGACY_DB="air-lean-coffee"

REPO_ROOT=""
SOURCE_DB=""
TARGET_DB=""
DRY_RUN=0
ALLOW_PRODUCTION=0
REPLACE=0
BACKUP_DIR=""
TARGET_POPULATED=0
TARGET_HAS_COLLECTIONS=0
WORK_DIR=""
DUMP_DIR=""
LOG_FILE=""
CONFIG_FILE=""
SOURCE_COUNTS=""
TARGET_COUNTS=""
COMPARE_REPORT=""
RESTORE_LOG_TAIL=""

cleanup() {
  if [[ -n "$WORK_DIR" && -d "$WORK_DIR" ]]; then
    rm -rf "$WORK_DIR"
  fi
  if [[ -n "$DUMP_DIR" && -d "$DUMP_DIR" ]]; then
    echo "Dump kept at $DUMP_DIR for inspection. Delete it when it is no longer needed." >&2
  fi
}

trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

print_usage() {
  cat <<'EOF'
Usage: bash scripts/copy-database.sh <source-db> <target-db> [--dry-run] [--allow-production] [--replace]

Copies one MongoDB database into an environment database on the cluster named
by MONGODB_URI. A non-empty develop or staging target is refused unless --replace
is passed; with --replace it is backed up first and then replaced. The production
target (lean-coffee) may already hold data: it is backed up first and then replaced.
A replace clears every target collection after the backup and before the restore.

Sources:  lean-coffee, air-lean-coffee (read only)
Targets:  lean-coffee-develop, lean-coffee-staging
          lean-coffee (production) only from air-lean-coffee, with --allow-production

Runbook invocations:
  bash scripts/copy-database.sh air-lean-coffee lean-coffee-staging --dry-run
  bash scripts/copy-database.sh air-lean-coffee lean-coffee-staging
  bash scripts/copy-database.sh air-lean-coffee lean-coffee-staging --replace --dry-run
  bash scripts/copy-database.sh air-lean-coffee lean-coffee-staging --replace
  bash scripts/copy-database.sh lean-coffee lean-coffee-develop --dry-run
  bash scripts/copy-database.sh lean-coffee lean-coffee-develop
  bash scripts/copy-database.sh air-lean-coffee lean-coffee --dry-run --allow-production
  bash scripts/copy-database.sh air-lean-coffee lean-coffee --allow-production

Options:
  --dry-run          Print the plan and source counts. Reads only, writes nothing, never prompts.
                     Says whether a backup and replace would happen.
  --allow-production Required to use lean-coffee as the target. Production runs then ask you to
                     type "lean-coffee" at an interactive prompt. Before the restore, the current
                     lean-coffee is dumped to ./backups/lean-coffee-<UTC timestamp>/ and that path
                     is printed. The copy aborts if the backup fails. Then every lean-coffee
                     collection is dropped before the restore.
  --replace          develop and staging only. When the target holds documents, dump it to
                     ./backups/<target>-<UTC timestamp>/ (the copy aborts if the dump fails). Then
                     drop every target collection and restore. Without it a target that holds
                     documents is refused. Production always backs up and replaces, so this flag
                     is not needed for it.
  -h, --help         Print this usage text.

Environment:
  MONGODB_URI   Required. Read from the environment only. Never pass it as an argument.
  Tools:        mongodump and mongorestore, bun. Install the MongoDB tools with:
                brew tap mongodb/brew && brew trust --formula mongodb/brew/mongodb-database-tools && brew install mongodb-database-tools

Exit codes: 0 success, 1 refused or failed, 2 usage error.
EOF
}

refuse() {
  echo "refused: $1" >&2
  exit 1
}

is_member() {
  local needle="$1"
  shift
  local item
  for item in "$@"; do
    if [[ "$item" == "$needle" ]]; then
      return 0
    fi
  done
  return 1
}

parse_arguments() {
  local arg
  for arg in "$@"; do
    case "$arg" in
      --dry-run)
        DRY_RUN=1
        ;;
      --allow-production)
        ALLOW_PRODUCTION=1
        ;;
      --replace)
        REPLACE=1
        ;;
      -h|--help)
        print_usage
        exit 0
        ;;
      -*)
        echo "error: unknown option. Only --dry-run, --allow-production and --replace are accepted." >&2
        print_usage >&2
        exit 2
        ;;
      "")
        echo "error: empty database name." >&2
        print_usage >&2
        exit 2
        ;;
      *)
        if [[ -z "$SOURCE_DB" ]]; then
          SOURCE_DB="$arg"
        elif [[ -z "$TARGET_DB" ]]; then
          TARGET_DB="$arg"
        else
          echo "error: too many arguments." >&2
          print_usage >&2
          exit 2
        fi
        ;;
    esac
  done

  if [[ -z "$SOURCE_DB" || -z "$TARGET_DB" ]]; then
    print_usage >&2
    exit 2
  fi
}

check_target() {
  if [[ "$TARGET_DB" == "$LEGACY_DB" ]]; then
    refuse "'$LEGACY_DB' is the legacy database and can never be a copy target."
  fi
  if [[ "$TARGET_DB" == "$PRODUCTION_DB" ]]; then
    if [[ "$ALLOW_PRODUCTION" -ne 1 ]]; then
      refuse "'$PRODUCTION_DB' is the production database. Pass --allow-production to use it as a target."
    fi
    return 0
  fi
  if ! is_member "$TARGET_DB" lean-coffee-develop lean-coffee-staging; then
    refuse "target must be lean-coffee-develop, lean-coffee-staging or lean-coffee (with --allow-production), got '$TARGET_DB'."
  fi
}

check_source() {
  if [[ "$SOURCE_DB" == "$TARGET_DB" ]]; then
    refuse "source and target are the same database."
  fi
  if ! is_member "$SOURCE_DB" lean-coffee air-lean-coffee; then
    refuse "source must be lean-coffee or air-lean-coffee, got '$SOURCE_DB'."
  fi
  if [[ "$TARGET_DB" == "$PRODUCTION_DB" && "$SOURCE_DB" != "$LEGACY_DB" ]]; then
    refuse "the production target only accepts '$LEGACY_DB' as the source, got '$SOURCE_DB'."
  fi
}

check_tools() {
  local tool
  local tool_help
  for tool in bun mongodump mongorestore; do
    if ! command -v "$tool" >/dev/null 2>&1; then
      refuse "'$tool' was not found on PATH. Install the MongoDB tools with:
  brew tap mongodb/brew && brew trust --formula mongodb/brew/mongodb-database-tools && brew install mongodb-database-tools"
    fi
  done

  tool_help="$(mongodump --help 2>&1 || true)"
  if [[ "$tool_help" != *"--config"* ]]; then
    refuse "mongodump does not accept --config. Upgrade mongodb-database-tools. The script does not fall back to --uri."
  fi

  tool_help="$(mongorestore --help 2>&1 || true)"
  if [[ "$tool_help" != *"--config"* ]]; then
    refuse "mongorestore does not accept --config. Upgrade mongodb-database-tools. The script does not fall back to --uri."
  fi
  if [[ "$tool_help" != *"--nsFrom"* || "$tool_help" != *"--nsTo"* ]]; then
    refuse "mongorestore does not accept --nsFrom and --nsTo. Upgrade mongodb-database-tools."
  fi
}

check_uri() {
  if [[ -z "${MONGODB_URI:-}" ]]; then
    refuse "MONGODB_URI is not set in the environment."
  fi
}

count_script() {
  cat <<'JS'
(async () => {
  const { MongoClient } = (await import("mongoose")).default.mongo;
  const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 15000 });
  try {
    await client.connect();
    const db = client.db(process.env.COPY_DB_NAME);
    const collections = await db.listCollections({ type: "collection" }, { nameOnly: true }).toArray();
    for (const info of collections) {
      if (info.name.startsWith("system.")) {
        continue;
      }
      const count = await db.collection(info.name).countDocuments();
      console.log(`${info.name}\t${count}`);
    }
  } finally {
    await client.close().catch(() => undefined);
  }
})().catch(() => {
  console.error("count failed: connection or query error. Details withheld.");
  process.exit(1);
});
JS
}

# Drops every non-system collection in COPY_DB_NAME, one at a time. The copy users
# have readWrite, which allows dropCollection but not dropDatabase. Prints
# "dropped<TAB>name" per collection. Error output names the collection only.
drop_script() {
  cat <<'JS'
(async () => {
  const { MongoClient } = (await import("mongoose")).default.mongo;
  const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 15000 });
  let current = "";
  try {
    await client.connect();
    const db = client.db(process.env.COPY_DB_NAME);
    const collections = await db.listCollections({ type: "collection" }, { nameOnly: true }).toArray();
    for (const info of collections) {
      if (info.name.startsWith("system.")) {
        continue;
      }
      current = info.name;
      await db.collection(info.name).drop();
      console.log(`dropped\t${info.name}`);
    }
  } catch (err) {
    const where = current ? `collection "${current}"` : "connection or listing";
    console.error(`drop failed at ${where}: ${err && err.codeName ? err.codeName : "error"}. Details withheld.`);
    process.exitCode = 1;
  } finally {
    await client.close().catch(() => undefined);
  }
})();
JS
}

redact_stream() {
  local line
  local redacted
  while IFS= read -r line || [[ -n "$line" ]]; do
    line="${line//"$MONGODB_URI"/<redacted>}"
    redacted="$(printf '%s' "$line" | sed -E 's#mongodb(\+srv)?://[^[:space:]]*#mongodb://<redacted>#g')"
    printf '%s\n' "$redacted"
  done
}

# Runs a command with its output written to the private log. On failure it prints
# the last lines of the log with the connection string redacted.
run_logged() {
  local label="$1"
  shift
  local status=0
  "$@" >"$LOG_FILE" 2>&1 || status=$?
  if [[ "$status" -eq 0 ]]; then
    return 0
  fi
  echo "error: $label failed with exit code $status. Redacted tool output follows." >&2
  tail -n 20 "$LOG_FILE" | redact_stream >&2
  return "$status"
}

# Prints one "collection<TAB>count" line per collection in the named database.
count_collections() {
  local database="$1"
  local counts=""
  local status=0
  counts="$(cd "$REPO_ROOT" && COPY_DB_NAME="$database" MONGODB_URI="$MONGODB_URI" bun -e "$(count_script)" 2>"$LOG_FILE")" || status=$?
  if [[ "$status" -ne 0 ]]; then
    echo "error: could not count collections in '$database' (exit $status). Redacted output follows." >&2
    tail -n 20 "$LOG_FILE" | redact_stream >&2
    exit 1
  fi
  printf '%s\n' "$counts"
}

format_counts() {
  if [[ -z "$1" ]]; then
    echo "  (no collections)"
    return 0
  fi
  printf '%s\n' "$1" | awk -F'\t' 'NF == 2 { printf "  %s: %s\n", $1, $2 }'
}

# Compares each source collection with the same-named target collection.
# Writes one line per finding to COMPARE_REPORT. Both "mismatch: ..." (a source
# collection is missing from the target or its count differs) and "extra: ..."
# (the target holds a collection the source does not have) fail the check.
# Returns 1 when any finding exists.
compare_counts() {
  local status=0
  COMPARE_REPORT="$(printf '%s\n' "$SOURCE_COUNTS" | TGT_COUNTS="$TARGET_COUNTS" awk -F'\t' '
    BEGIN {
      n = split(ENVIRON["TGT_COUNTS"], lines, "\n")
      for (i = 1; i <= n; i++) {
        if (split(lines[i], f, "\t") == 2) { tgt[f[1]] = f[2] + 0 }
      }
      bad = 0
    }
    NF == 2 {
      seen[$1] = 1
      if (!($1 in tgt)) {
        print "mismatch: " $1 " is missing in the target"
        bad++
      } else if (tgt[$1] != $2 + 0) {
        print "mismatch: " $1 " source=" $2 " target=" tgt[$1]
        bad++
      }
    }
    END {
      for (name in tgt) {
        if (!(name in seen)) {
          print "extra: " name " exists only in the target"
          bad++
        }
      }
      exit (bad > 0 ? 1 : 0)
    }')" || status=$?
  return "$status"
}

check_target_empty() {
  local populated
  local with_collections
  populated="$(printf '%s\n' "$TARGET_COUNTS" | awk -F'\t' 'NF == 2 && $2 + 0 > 0 { n++ } END { print n + 0 }')"
  with_collections="$(printf '%s\n' "$TARGET_COUNTS" | awk -F'\t' 'NF == 2 { n++ } END { print n + 0 }')"
  if [[ "$with_collections" -gt 0 ]]; then
    # Every collection is dropped before the restore, whether or not it holds documents.
    TARGET_HAS_COLLECTIONS=1
  fi

  if [[ "$TARGET_DB" == "$PRODUCTION_DB" ]]; then
    # Production may already hold data. It is backed up and replaced, never merged.
    if [[ "$with_collections" -gt 0 ]]; then
      TARGET_POPULATED=1
    fi
    return 0
  fi

  # Empty collections (no documents) are dropped without a backup and need no --replace.
  if [[ "$populated" -eq 0 ]]; then
    return 0
  fi
  if [[ "$REPLACE" -ne 1 ]]; then
    refuse "target '$TARGET_DB' already contains documents in $populated collection(s). Nothing was changed. To back it up and replace it, re-run with --replace."
  fi
  # --replace: the existing target is backed up, then restored with --drop.
  TARGET_POPULATED=1
}

print_plan() {
  echo "Copy plan"
  echo "  Source: $SOURCE_DB (read only)"
  if [[ "$TARGET_DB" == "$PRODUCTION_DB" ]]; then
    echo "  Target: $TARGET_DB (PRODUCTION; existing data is backed up, then replaced)"
  elif [[ "$TARGET_POPULATED" -eq 1 ]]; then
    echo "  Target: $TARGET_DB (--replace: existing data is backed up, then replaced)"
  elif [[ "$TARGET_HAS_COLLECTIONS" -eq 1 ]]; then
    echo "  Target: $TARGET_DB (only empty collections; they are dropped, no backup needed)"
  else
    echo "  Target: $TARGET_DB (empty, verified)"
  fi
  if [[ "$TARGET_HAS_COLLECTIONS" -eq 1 ]]; then
    echo "Target collections that will be dropped before the restore (name and document count):"
    format_counts "$TARGET_COUNTS"
  fi
  echo "Source collections and document counts:"
  format_counts "$SOURCE_COUNTS"
}

# Production needs --allow-production (checked earlier) and the operator typing the
# target name. An interactive terminal is required so the answer cannot come from a pipe.
confirm_production() {
  local answer=""
  if [[ "$TARGET_DB" != "$PRODUCTION_DB" ]]; then
    return 0
  fi
  if [[ ! -t 0 ]]; then
    refuse "production copy needs an interactive terminal to type the confirmation. Nothing was changed."
  fi
  read -r -p "Type $PRODUCTION_DB to replace production with $SOURCE_DB: " answer || true
  if [[ "$answer" != "$PRODUCTION_DB" ]]; then
    refuse "confirmation did not match '$PRODUCTION_DB'. Nothing was changed."
  fi
}

# Dumps the current target before any restore. Aborts when the dump fails.
backup_target() {
  local timestamp
  timestamp="$(date -u +%Y%m%dT%H%M%SZ)"
  BACKUP_DIR="$REPO_ROOT/backups/${TARGET_DB}-${timestamp}"
  if ! mkdir -p "$BACKUP_DIR"; then
    refuse "could not create the backup folder. Nothing was changed."
  fi

  echo "Backing up current $TARGET_DB before the restore..."
  if ! run_logged "mongodump backup" mongodump --config="$CONFIG_FILE" --db="$TARGET_DB" --out="$BACKUP_DIR"; then
    echo "error: backup of $TARGET_DB failed. Nothing was restored." >&2
    exit 1
  fi
  if [[ ! -d "$BACKUP_DIR/$TARGET_DB" ]]; then
    echo "error: backup of $TARGET_DB failed: no dump folder was written. Nothing was restored." >&2
    exit 1
  fi
  echo "Backup complete: $BACKUP_DIR"
}

# Drops every collection in the target after the backup and before the restore, so
# no collection the source does not have can survive the copy. Aborts when a drop
# fails, and prints the backup path again in that case.
drop_target_collections() {
  local dropped=""
  local dropped_count=0
  local status=0
  if [[ "$TARGET_HAS_COLLECTIONS" -ne 1 ]]; then
    return 0
  fi

  echo "Dropping every collection in $TARGET_DB before the restore..."
  dropped="$(cd "$REPO_ROOT" && COPY_DB_NAME="$TARGET_DB" MONGODB_URI="$MONGODB_URI" bun -e "$(drop_script)" 2>"$LOG_FILE")" || status=$?
  if [[ "$status" -ne 0 ]]; then
    echo "error: dropping collections in $TARGET_DB failed (exit $status). Nothing was restored." >&2
    tail -n 20 "$LOG_FILE" | redact_stream >&2
    if [[ -n "$BACKUP_DIR" ]]; then
      echo "The previous $TARGET_DB is backed up at $BACKUP_DIR" >&2
    fi
    exit 1
  fi
  dropped_count="$(printf '%s\n' "$dropped" | awk -F'\t' '$1 == "dropped" { n++ } END { print n + 0 }')"
  echo "Dropped $dropped_count collection(s) from $TARGET_DB."
}

# Writes the connection string into a YAML file that holds only the uri key.
# Single-quoted YAML scalars take backslashes literally, so only quotes are escaped.
write_config() {
  local sq="'"
  local escaped="${MONGODB_URI//$sq/$sq$sq}"
  CONFIG_FILE="$WORK_DIR/mongo-tools.yaml"
  printf "uri: '%s'\n" "$escaped" >"$CONFIG_FILE"
  chmod 600 "$CONFIG_FILE"
}

# Dumps the source before the target is touched, so a failed source dump leaves the
# target exactly as it was (after the backup, if one was made).
dump_source() {
  DUMP_DIR="$(mktemp -d)"
  echo "Dumping $SOURCE_DB (read only)..."
  run_logged "mongodump" mongodump --config="$CONFIG_FILE" --db="$SOURCE_DB" --out="$DUMP_DIR" || exit 1
}

restore_source() {
  echo "Restoring into $TARGET_DB..."
  # Restore from the dump root with --nsInclude so the namespace rename applies.
  # Pointing --dir at the database subfolder made the rename match nothing.
  # drop_target_collections already removed every target collection, so --drop is
  # a no-op here; it is kept so the restore never merges into an existing collection.
  run_logged "mongorestore" mongorestore --config="$CONFIG_FILE" --drop \
    --nsInclude="${SOURCE_DB}.*" \
    --nsFrom="${SOURCE_DB}.*" --nsTo="${TARGET_DB}.*" --dir="$DUMP_DIR" || exit 1
  RESTORE_LOG_TAIL="$(tail -n 8 "$LOG_FILE" | redact_stream)"

  TARGET_COUNTS="$(count_collections "$TARGET_DB")"
  if ! compare_counts; then
    echo "error: $TARGET_DB does not match $SOURCE_DB after the restore. A source collection is missing or has a different count, or the target holds a collection the source does not have." >&2
    printf '%s\n' "$COMPARE_REPORT" >&2
    echo "Last mongorestore output (redacted):" >&2
    printf '%s\n' "$RESTORE_LOG_TAIL" >&2
    echo "Source counts:" >&2
    format_counts "$SOURCE_COUNTS" >&2
    echo "Target counts:" >&2
    format_counts "$TARGET_COUNTS" >&2
    if [[ -n "$BACKUP_DIR" ]]; then
      echo "The previous $TARGET_DB is backed up at $BACKUP_DIR" >&2
    fi
    exit 1
  fi

  rm -rf "$DUMP_DIR"
  DUMP_DIR=""
  echo "Copy complete: $SOURCE_DB -> $TARGET_DB. Every source collection matches by count, and the target has no other collections."
  format_counts "$TARGET_COUNTS"
}

main() {
  parse_arguments "$@"
  check_target
  check_source
  check_tools
  check_uri

  REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
  WORK_DIR="$(mktemp -d)"
  LOG_FILE="$WORK_DIR/tool.log"

  SOURCE_COUNTS="$(count_collections "$SOURCE_DB")"
  TARGET_COUNTS="$(count_collections "$TARGET_DB")"
  check_target_empty

  print_plan
  if [[ "$DRY_RUN" -eq 1 ]]; then
    if [[ "$TARGET_POPULATED" -eq 1 ]]; then
      echo "Dry run: a real run would back up $TARGET_DB to ./backups/${TARGET_DB}-<UTC timestamp>/, drop the collections listed above, then restore from $SOURCE_DB."
    elif [[ "$TARGET_HAS_COLLECTIONS" -eq 1 ]]; then
      echo "Dry run: a real run would drop the empty collections listed above, then restore from $SOURCE_DB. No backup, because they hold no documents."
    else
      echo "Dry run: no backup and no drop would happen, because $TARGET_DB has no collections."
    fi
    echo "Dry run: nothing was dumped, dropped or written."
    exit 0
  fi

  confirm_production
  write_config
  if [[ "$TARGET_POPULATED" -eq 1 ]]; then
    backup_target
  fi
  dump_source
  drop_target_collections
  restore_source
  if [[ -n "$BACKUP_DIR" ]]; then
    echo "Backup of the previous $TARGET_DB is kept at $BACKUP_DIR"
  fi
}

main "$@"
