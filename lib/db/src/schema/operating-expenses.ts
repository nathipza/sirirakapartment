import { pgTable, text, serial, timestamp, integer, real, date } from "drizzle-orm/pg-core";

export const operatingExpensesTable = pgTable("operating_expenses", {
  id: serial("id").primaryKey(),
  building: text("building").notNull(),
  expenseDate: date("expense_date", { mode: "string" }).notNull(),
  month: integer("month").notNull(),
  year: integer("year").notNull(),
  category: text("category").notNull(),
  description: text("description").notNull(),
  recipient: text("recipient").notNull().default(""),
  amount: real("amount").notNull().default(0),
  notes: text("notes"),
  payers: text("payers"),
  recordedBy: text("recorded_by").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const operatingExpenseLogsTable = pgTable("operating_expense_logs", {
  id: serial("id").primaryKey(),
  expenseId: integer("expense_id"),
  action: text("action").notNull(),
  actor: text("actor").notNull(),
  ip: text("ip"),
  oldData: text("old_data"),
  newData: text("new_data"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type OperatingExpense = typeof operatingExpensesTable.$inferSelect;
export type OperatingExpenseLog = typeof operatingExpenseLogsTable.$inferSelect;
