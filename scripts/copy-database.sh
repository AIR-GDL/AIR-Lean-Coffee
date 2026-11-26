#!/usr/bin/env bash
# copy-database.sh: copy one MongoDB database into an environment database.
#
# Usage: bash scripts/copy-database.sh <source-db> <target-db> [--dry-run]
#
# The connection string is read from MONGODB_URI in the environment only. It is
# never printed, never passed as an argument, and reaches mongodump and
# mongorestore through a private YAML config file that is removed on exit.
# Exit codes: 0 success, 1 refused or failed, 2 usage error.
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
WORK_DIR=""
DUMP_DIR=""
LOG_FILE=""
CONFIG_FILE=""
SOURCE_COUNTS=""
TARGET_COUNTS=""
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
Usage: bash scripts/copy-database.sh <source-db> <target-db> [--dry-run]

Copies one MongoDB database into an environment database on the cluster named
by MONGODB_URI. Writes only to a target that is empty.

Sources:  lean-coffee, air-lean-coffee (read only)
Targets:  lean-coffee-develop, lean-coffee-staging

Runbook invocations:
  bash scripts/copy-database.sh air-lean-coffee lean-coffee-staging --dry-run
  bash scripts/copy-database.sh air-lean-coffee lean-coffee-staging
  bash scripts/copy-database.sh lean-coffee lean-coffee-develop --dry-run
  bash scripts/copy-database.sh lean-coffee lean-coffee-develop

Options:
  --dry-run   Print the plan and source counts. Reads only, writes nothing.
  -h, --help  Print this usage text.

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
      -h|--help)
        print_usage
        exit 0
        ;;
      -*)
        echo "error: unknown option. Only --dry-run is accepted." >&2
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
  if [[ "$TARGET_DB" == "$PRODUCTION_DB" || "$TARGET_DB" == "$LEGACY_DB" ]]; then
    refuse "'$TARGET_DB' is a protected database and can never be a copy target."
  fi
  if ! is_member "$TARGET_DB" lean-coffee-develop lean-coffee-staging; then
    refuse "target must be lean-coffee-develop or lean-coffee-staging, got '$TARGET_DB'."
  fi
}

check_source() {
  if [[ "$SOURCE_DB" == "$TARGET_DB" ]]; then
    refuse "source and target are the same database."
  fi
  if ! is_member "$SOURCE_DB" lean-coffee air-lean-coffee; then
    refuse "source must be lean-coffee or air-lean-coffee, got '$SOURCE_DB'."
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

sorted_counts() {
  printf '%s\n' "$1" | sort
}

check_target_empty() {
  local populated
  populated="$(printf '%s\n' "$TARGET_COUNTS" | awk -F'\t' 'NF == 2 && $2 + 0 > 0 { n++ } END { print n + 0 }')"
  if [[ "$populated" -gt 0 ]]; then
    refuse "target '$TARGET_DB' already contains documents in $populated collection(s). Nothing was changed."
  fi
}

print_plan() {
  echo "Copy plan"
  echo "  Source: $SOURCE_DB (read only)"
  echo "  Target: $TARGET_DB (empty, verified)"
  echo "Source collections and document counts:"
  format_counts "$SOURCE_COUNTS"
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

run_copy() {
  DUMP_DIR="$(mktemp -d)"
  echo "Dumping $SOURCE_DB (read only)..."
  run_logged "mongodump" mongodump --config="$CONFIG_FILE" --db="$SOURCE_DB" --out="$DUMP_DIR" || exit 1

  echo "Restoring into $TARGET_DB..."
  # Restore from the dump root with --nsInclude so the namespace rename applies.
  # Pointing --dir at the database subfolder made the rename match nothing.
  run_logged "mongorestore" mongorestore --config="$CONFIG_FILE" \
    --nsInclude="${SOURCE_DB}.*" \
    --nsFrom="${SOURCE_DB}.*" --nsTo="${TARGET_DB}.*" --dir="$DUMP_DIR" || exit 1
  RESTORE_LOG_TAIL="$(tail -n 8 "$LOG_FILE" | redact_stream)"

  TARGET_COUNTS="$(count_collections "$TARGET_DB")"
  if [[ "$(sorted_counts "$TARGET_COUNTS")" != "$(sorted_counts "$SOURCE_COUNTS")" ]]; then
    echo "error: per-collection counts differ between $SOURCE_DB and $TARGET_DB." >&2
    echo "Last mongorestore output (redacted):" >&2
    printf '%s\n' "$RESTORE_LOG_TAIL" >&2
    echo "Source counts:" >&2
    format_counts "$SOURCE_COUNTS" >&2
    echo "Target counts:" >&2
    format_counts "$TARGET_COUNTS" >&2
    exit 1
  fi

  rm -rf "$DUMP_DIR"
  DUMP_DIR=""
  echo "Copy complete: $SOURCE_DB -> $TARGET_DB. Per-collection counts match."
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
    echo "Dry run: nothing was dumped or written."
    exit 0
  fi

  write_config
  run_copy
}

main "$@"
