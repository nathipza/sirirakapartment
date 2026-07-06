import { pgTable, text, serial, timestamp, integer, real, date } from "drizzle-orm/pg-core";

export const securityDepositsTable = pgTable("security_deposits", {
  id: serial("id").primaryKey(),
  building: text("building").notNull(),
  roomNumber: text("room_number").notNull(),
  tenantName: text("tenant_name").notNull(),
  depositAmount: real("deposit_amount").notNull().default(0),
  depositDate: date("deposit_date", { mode: "string" }).notNull(),
  contractStartDate: date("contract_start_date", { mode: "string" }).notNull(),
  contractEndDate: date("contract_end_date", { mode: "string" }).notNull(),
  status: text("status").notNull().default("residing"),
  returnAmount: real("return_amount"),
  returnDate: date("return_date", { mode: "string" }),
  returnRecipient: text("return_recipient"),
  forfeitAmount: real("forfeit_amount"),
  forfeitReason: text("forfeit_reason"),
  forfeitDate: date("forfeit_date", { mode: "string" }),
  deductionAmount: real("deduction_amount"),
  notes: text("notes"),
  recordedBy: text("recorded_by").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const securityDepositLogsTable = pgTable("security_deposit_logs", {
  id: serial("id").primaryKey(),
  depositId: integer("deposit_id"),
  action: text("action").notNull(),
  actor: text("actor").notNull(),
  ip: text("ip"),
  oldData: text("old_data"),
  newData: text("new_data"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type SecurityDeposit = typeof securityDepositsTable.$inferSelect;
export type SecurityDepositLog = typeof securityDepositLogsTable.$inferSelect;
