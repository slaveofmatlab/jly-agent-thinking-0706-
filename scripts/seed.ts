/**
 * 种子数据导入脚本
 * 将 Mock 数据迁移到 PostgreSQL 数据库
 *
 * Run: pnpm db:seed
 */

import { Client } from "pg";

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}

async function seed() {
  const client = new Client({ connectionString: DATABASE_URL });
  await client.connect();

  // ── 角色 ────────────────────────────────────────────────────
  await client.query(`
    INSERT INTO jly_agreement.roles (name, description, permissions) VALUES
    ('ops', '运营', '["shortage:read","shortage:write","kpi:read","dashboard:read"]'),
    ('sales', '销售', '["shortage:read","hotel:read","defer:manage","kpi:read"]'),
    ('procurement', '采购', '["shortage:read","procurement:manage","oa:submit","supplier:manage","kpi:read"]'),
    ('admin', '管理员', '["*"]')
    ON CONFLICT (name) DO NOTHING;
  `);
  console.log("[seed] Roles inserted");

  // ── 供应商 ──────────────────────────────────────────────────
  await client.query(`
    INSERT INTO jly_agreement.suppliers (name, region, lead_time_days) VALUES
    ('益海嘉里华北供应链', '华北', 3),
    ('北京粮油批发中心', '华北', 5),
    ('华东粮油加急仓', '华东', 2),
    ('中粮贸易华东区', '华东', 4),
    ('上海益海物流', '华东', 3),
    ('广州粮油集散中心', '华南', 6)
    ON CONFLICT DO NOTHING;
  `);
  console.log("[seed] Suppliers inserted");

  // ── 测试用户 ───────────────────────────────────────────────
  await client.query(`
    INSERT INTO jly_agreement.users (username, password, name, department, region) VALUES
    ('ops_admin', '$2b$10$placeholder', '运营管理员', '运营部', '华北'),
    ('sales_admin', '$2b$10$placeholder', '销售管理员', '销售部', '华东'),
    ('procurement_admin', '$2b$10$placeholder', '采购管理员', '采购部', '华南')
    ON CONFLICT (username) DO NOTHING;
  `);
  console.log("[seed] Users inserted");

  await client.end();
  console.log("[seed] Done");
}

seed().catch((err) => {
  console.error("[seed] failed:", err);
  process.exit(1);
});
