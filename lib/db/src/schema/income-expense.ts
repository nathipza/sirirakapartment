import { pgTable, text, serial, timestamp, integer, boolean, date } from "drizzle-orm/pg-core";

export const incomeExpenseRecordsTable = pgTable("income_expense_records", {
  id: serial("id").primaryKey(),
  building: text("building").notNull(),
  roomNumber: text("room_number").notNull(),
  month: text("month").notNull(),
  recordedDate: date("recorded_date", { mode: "string" }).notNull(),
  depositAmount: integer("deposit_amount").notNull().default(0),
  rentAmount: integer("rent_amount").notNull().default(0),
  waterAmount: integer("water_amount").notNull().default(0),
  electricityAmount: integer("electricity_amount").notNull().default(0),
  followupAmount: integer("followup_amount").notNull().default(0),
  outstandingAmount: integer("outstanding_amount").notNull().default(0),
  otherIncome: integer("other_income").notNull().default(0),
  otherExpense: integer("other_expense").notNull().default(0),
  totalNet: integer("total_net").notNull().default(0),
  status: text("status").notNull().default("unpaid"),
  notes: text("notes"),
  recordedBy: text("recorded_by").notNull(),
  isLocked: boolean("is_locked").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export type IncomeExpenseRecord = typeof incomeExpenseRecordsTable.$inferSelect;

export const incomeExpenseClosingsTable = pgTable("income_expense_closings", {
  id: serial("id").primaryKey(),
  building: text("building").notNull(),
  year: integer("year").notNull(),
  month: integer("month").notNull(),
  closedBy: text("closed_by").notNull(),
  closedAt: timestamp("closed_at", { withTimezone: true }).notNull().defaultNow(),
});

export type IncomeExpenseClosing = typeof incomeExpenseClosingsTable.$inferSelect;

export const incomeExpenseLogsTable = pgTable("income_expense_logs", {
  id: serial("id").primaryKey(),
  recordId: integer("record_id"),
  action: text("action").notNull(),
  actor: text("actor").notNull(),
  ip: text("ip"),
  oldData: text("old_data"),
  newData: text("new_data"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type IncomeExpenseLog = typeof incomeExpenseLogsTable.$inferSelect;
