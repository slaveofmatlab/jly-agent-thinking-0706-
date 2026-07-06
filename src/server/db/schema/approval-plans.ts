import {pgTable, serial, varchar, integer, timestamp, text, bigint, index, pgSchema} from "drizzle-orm/pg-core";

const jlyAgreementSchema = pgSchema('jly_agreement');

export const approvalPlans = jlyAgreementSchema.table("approval_plans", {
  Id: bigint("id", { mode: "bigint" }).primaryKey().generatedAlwaysAsIdentity(),
  OrderId: bigint("order_id" , { mode: "bigint" }),
  BillNo: varchar("bill_no", { length: 100 }).notNull().unique(),
  Status: varchar("status", { length: 20 }).notNull().default("pending"),
  SupplierId: bigint("supplier_id" , { mode: "bigint" }),
  SupplierName: varchar("supplier_name", { length: 200 }),
  BuyerId: bigint("buyer_id" , { mode: "bigint" }),
  BranchId: bigint("branch_id" , { mode: "bigint" }),
  DeliveryDate: varchar("delivery_date", { length: 30 }),
  Remark: text("remark"),
  Price: varchar("price", { length: 50 }),
  DoBillDate: varchar("do_bill_date", { length: 30 }),
  FirstArrivalDate: varchar("first_arrival_date", { length: 30 }),
  PoCount: integer("po_count"),
  TotalQuantity: varchar("total_quantity", { length: 50 }),
  DeliveryMethod: varchar("delivery_method", { length: 30 }),
  FulfillmentMode: varchar("fulfillment_mode", { length: 30 }),
  CreatedAt: timestamp("created_at").defaultNow(),
  UpdatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("idx_approval_status").on(table.Status),
  index("idx_approval_orderId").on(table.OrderId),
  index("idx_approval_billNo").on(table.BillNo),
  index("idx_approval_supplier").on(table.SupplierId),
  index("idx_approval_buyer").on(table.BuyerId),
  index("idx_approval_branch").on(table.BranchId),
]);

