import {
  pgTable,
  bigint,
  varchar,
  date,
  integer,
  numeric,
  boolean,
  text,
  timestamp,
  index,
  pgSchema 
} from 'drizzle-orm/pg-core'
import { relations } from 'drizzle-orm'


const jlyAgreementSchema = pgSchema('jly_agreement');

export const systemConfigs = jlyAgreementSchema.table(
  "system_configs",
  {
    Id: bigint("id", { mode: "bigint" }).primaryKey().generatedAlwaysAsIdentity(),
    
    // 閰嶇疆閿紙鍞竴鏍囪瘑锛?
    Key: varchar("key", { length: 200 }).notNull(),
    
    // 閰嶇疆鍊硷紙JSON鏍煎紡瀛樺偍锛?
    Value: text("value").notNull(),
    
    // 閰嶇疆绫诲瀷
    Type: varchar("type", { length: 20 }).notNull(),
    
    // 閰嶇疆鎻忚堪
    Description: varchar("description", { length: 500 }),
    
    // 閰嶇疆鍒嗙粍
    Group: varchar("group", { length: 50 }).notNull(),
    
    // 鍒涘缓鏃堕棿
    CreatedAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    
    // 鏇存柊鏃堕棿
    UpdatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("idx_key").on(table.Key),
    index("idx_group").on(table.Group),
    index("idx_type").on(table.Type),
  ]
);

export type SystemConfig = typeof systemConfigs.$inferSelect;
export type NewSystemConfig = typeof systemConfigs.$inferInsert;
