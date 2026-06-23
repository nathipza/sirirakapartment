import { pgTable, text, serial, timestamp } from "drizzle-orm/pg-core";

export const rentPaymentsTable = pgTable("rent_payments", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
  building: text("building").notNull(),
  roomNumber: text("room_number").notNull(),
  months: text("months").notNull(),
  transferTime: text("transfer_time").notNull(),
  slipPaths: text("slip_paths").notNull().default("[]"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
