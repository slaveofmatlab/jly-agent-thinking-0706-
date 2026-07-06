import {pgTable, bigint, integer, varchar, timestamp, numeric, text, index, pgSchema} from "drizzle-orm/pg-core";

const jlyAgreementSchema = pgSchema('jly_agreement');

export const shortageOrderItems = jlyAgreementSchema.table("shortage_order_items", {
  Id: bigint("id", { mode: "bigint" }).primaryKey().generatedAlwaysAsIdentity(),
  ApprovalId: bigint("approval_id", { mode: "bigint" }),
  SedoId: bigint("sedo_id", { mode: "bigint" }),
  SedoBillNo: varchar("sedo_bill_no", { length: 100 }),
  DetailID: bigint("detail_id", { mode: "bigint" }),
  SNo: integer("s_no"),
  ProdId: bigint("prod_id", { mode: "bigint" }),
  ProdName: varchar("prod_name", { length: 200 }),
  ProdCode: varchar("prod_code", { length: 100 }),
  UnitId: bigint("unit_id", { mode: "bigint" }),
  UnitName: varchar("unit_name", { length: 50 }),
  Quantity: numeric("quantity", { precision: 18, scale: 4 }),
  Price: numeric("price", { precision: 18, scale: 4 }),
  Amount: numeric("amount", { precision: 18, scale: 4 }),
  CustomerId: bigint("customer_id", { mode: "bigint" }),
  CustomerName: varchar("customer_name", { length: 200 }),
  ArrivalDate: varchar("arrival_date", { length: 30 }),
  Address: text("address"),
  State: varchar("state", { length: 30 }).default("new"),
  GetGoodsDate: varchar("get_goods_date", { length: 30 }),
  CreatedAt: timestamp("created_at").defaultNow(),
  UpdatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("idx_shortage_approval").on(table.ApprovalId),
  index("idx_shortage_sedo").on(table.SedoId),
  index("idx_shortage_state").on(table.State),
  index("idx_shortage_customer").on(table.CustomerId),
  index("idx_shortage_sedo_bill_no").on(table.SedoBillNo),
]);

