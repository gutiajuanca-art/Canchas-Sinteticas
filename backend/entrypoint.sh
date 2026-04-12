#!/bin/sh
set -e

echo "Running Prisma migrations..."
npx prisma migrate deploy

echo "Seeding database..."
node dist/seed.js || echo "Seed already done or failed, continuing..."

echo "Starting server..."
exec node dist/main.js
