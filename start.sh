#!/usr/bin/env sh
set -eu

echo "[start] applying Prisma migrations"
npx prisma migrate deploy

echo "[start] initializing application data"
node build/prisma-seed.mjs

echo "[start] booting server on port ${PORT:-3000}"
exec node build/server-entry.mjs
