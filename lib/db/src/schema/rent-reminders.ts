import { pgTable, text, serial, timestamp, integer } from "drizzle-orm/pg-core";

export const rentReminderSettingsTable = pgTable("rent_reminder_settings", {
  id: serial("id").primaryKey(),
  tenantId: integer("tenant_id").notNull().unique(),
  emailOverride: text("email_override"),
  excludedAt: timestamp("excluded_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export type RentReminderSettings = typeof rentReminderSettingsTable.$inferSelect;

export const rentReminderSchedulesTable = pgTable("rent_reminder_schedules", {
  id: serial("id").primaryKey(),
  tenantId: integer("tenant_id").notNull(),
  scheduledAt: timestamp("scheduled_at", { withTimezone: true }).notNull(),
  status: text("status").notNull().default("pending"),
  sentAt: timestamp("sent_at", { withTimezone: true }),
  errorMessage: text("error_message"),
  emailUsed: text("email_used"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export type RentReminderSchedule = typeof rentReminderSchedulesTable.$inferSelect;
