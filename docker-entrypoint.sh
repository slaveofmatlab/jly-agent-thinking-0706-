#!/usr/bin/env sh
set -e

echo "=== jly-agreement container startup ==="

# 1. 等待 PostgreSQL 就绪
echo "[1/4] Waiting for PostgreSQL..."
for i in $(seq 1 30); do
  if pg_isready -d "$DATABASE_URL" -q 2>/dev/null; then
    echo "  PostgreSQL is ready."
    break
  fi
  echo "  attempt $i/30, retrying..."
  sleep 2
done

# 2. 创建 schema（幂等）
echo "[2/4] Ensuring schema exists..."
node -e "
    const { Client } = require('pg');
    (async () => {
        const client = new Client({ connectionString: process.env.DATABASE_URL });
        await client.connect();
        await client.query('CREATE SCHEMA IF NOT EXISTS jly_agreement');
        await client.end();
        console.log('  Schema jly_agreement ready.');
    })().catch((e) => { console.error('Schema check failed:', e.message); process.exit(1); });
"

# 3. 运行数据库迁移（非致命，表可能已存在）
echo "[3/4] Running database migration..."
drizzle-kit migrate || echo "  Migration skipped (tables may already exist)"

# 4. 启动 Next.js
echo "[4/4] Starting Next.js server on port $PORT..."
node server.js
