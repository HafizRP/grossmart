#!/bin/sh
set -e

# ponytail: auto-init env and symlink. Add migration runner when CD pipeline exists.
if [ ! -f .env ]; then
  cp .env.example .env
fi

if ! grep -q "^APP_KEY=base64:" .env 2>/dev/null; then
  php artisan key:generate --force
fi

php artisan storage:link --quiet 2>/dev/null || true

exec "$@"
