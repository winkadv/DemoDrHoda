#!/bin/sh
# Container start (plan 8.3): refuse destructive migrations, migrate under an advisory lock, start.
set -e

if [ -n "$MIGRATOR_DATABASE_URL" ]; then
  node scripts/check-migrations.mjs drizzle
  node scripts/migrate.mjs
  # First start only: an empty database gets the site content. A failure is logged and does not stop the site.
  node scripts/load-content.mjs || true
else
  echo "MIGRATOR_DATABASE_URL not set: skipping migrations"
fi

exec node server.js
