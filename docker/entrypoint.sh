#!/bin/sh
# Container start (plan 8.3): refuse destructive migrations, migrate under an advisory lock, start.
set -e

if [ -n "$MIGRATOR_DATABASE_URL" ]; then
  node scripts/check-migrations.mjs drizzle
  node scripts/migrate.mjs
else
  echo "MIGRATOR_DATABASE_URL not set: skipping migrations"
fi

exec node server.js
