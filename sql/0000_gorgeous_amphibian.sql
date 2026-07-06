CREATE TABLE "jly_agreement"."approval_plans" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "jly_agreement"."approval_plans_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"order_id" bigint,
	"bill_no" varchar(100) NOT NULL,
	"status" varchar(20) DEFAULT 'pending' NOT NULL,
	"supplier_id" bigint,
	"supplier_name" varchar(200),
	"buyer_id" bigint,
	"branch_id" bigint,
	"delivery_date" varchar(30),
	"remark" text,
	"price" varchar(50),
	"do_bill_date" varchar(30),
	"first_arrival_date" varchar(30),
	"po_count" integer,
	"total_quantity" varchar(50),
	"delivery_method" varchar(30),
	"fulfillment_mode" varchar(30),
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now(),
	CONSTRAINT "approval_plans_bill_no_unique" UNIQUE("bill_no")
);
--> statement-breakpoint
CREATE TABLE "jly_agreement"."shortage_order_items" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "jly_agreement"."shortage_order_items_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"approval_id" bigint,
	"sedo_id" bigint,
	"sedo_bill_no" varchar(100),
	"detail_id" bigint,
	"s_no" integer,
	"prod_id" bigint,
	"prod_name" varchar(200),
	"prod_code" varchar(100),
	"unit_id" bigint,
	"unit_name" varchar(50),
	"quantity" numeric(18, 4),
	"price" numeric(18, 4),
	"amount" numeric(18, 4),
	"customer_id" bigint,
	"customer_name" varchar(200),
	"arrival_date" varchar(30),
	"address" text,
	"state" varchar(30) DEFAULT 'new',
	"get_goods_date" varchar(30),
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "jly_agreement"."system_configs" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "jly_agreement"."system_configs_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"key" varchar(200) NOT NULL,
	"value" text NOT NULL,
	"type" varchar(20) NOT NULL,
	"description" varchar(500),
	"group" varchar(50) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "idx_approval_status" ON "jly_agreement"."approval_plans" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_approval_orderId" ON "jly_agreement"."approval_plans" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "idx_approval_billNo" ON "jly_agreement"."approval_plans" USING btree ("bill_no");--> statement-breakpoint
CREATE INDEX "idx_approval_supplier" ON "jly_agreement"."approval_plans" USING btree ("supplier_id");--> statement-breakpoint
CREATE INDEX "idx_approval_buyer" ON "jly_agreement"."approval_plans" USING btree ("buyer_id");--> statement-breakpoint
CREATE INDEX "idx_approval_branch" ON "jly_agreement"."approval_plans" USING btree ("branch_id");--> statement-breakpoint
CREATE INDEX "idx_shortage_approval" ON "jly_agreement"."shortage_order_items" USING btree ("approval_id");--> statement-breakpoint
CREATE INDEX "idx_shortage_sedo" ON "jly_agreement"."shortage_order_items" USING btree ("sedo_id");--> statement-breakpoint
CREATE INDEX "idx_shortage_state" ON "jly_agreement"."shortage_order_items" USING btree ("state");--> statement-breakpoint
CREATE INDEX "idx_shortage_customer" ON "jly_agreement"."shortage_order_items" USING btree ("customer_id");--> statement-breakpoint
CREATE INDEX "idx_shortage_sedo_bill_no" ON "jly_agreement"."shortage_order_items" USING btree ("sedo_bill_no");--> statement-breakpoint
CREATE INDEX "idx_key" ON "jly_agreement"."system_configs" USING btree ("key");--> statement-breakpoint
CREATE INDEX "idx_group" ON "jly_agreement"."system_configs" USING btree ("group");--> statement-breakpoint
CREATE INDEX "idx_type" ON "jly_agreement"."system_configs" USING btree ("type");