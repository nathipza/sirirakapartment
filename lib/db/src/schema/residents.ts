import { pgTable, text, serial, integer, timestamp, date } from "drizzle-orm/pg-core";

export const residentsTable = pgTable("residents", {
  id: serial("id").primaryKey(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  phone: text("phone").notNull(),
  email: text("email"),
  building: text("building").notNull(),
  roomNumber: text("room_number").notNull(),
  moveInDate: date("move_in_date", { mode: "string" }).notNull(),
  contractEndDate: date("contract_end_date", { mode: "string" }),
  notes: text("notes"),
  roommates: text("roommates"),
  // Address
  addressHouseNumber: text("address_house_number"),
  addressMoo: text("address_moo"),
  addressSoi: text("address_soi"),
  addressRoad: text("address_road"),
  addressSubdistrict: text("address_subdistrict"),
  addressDistrict: text("address_district"),
  addressProvince: text("address_province"),
  addressPostalCode: text("address_postal_code"),
  // Documents
  idCardImagePath: text("id_card_image_path"),
  houseRegistrationImagePath: text("house_registration_image_path"),
  documentPaths: text("document_paths"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const residentVehiclesTable = pgTable("resident_vehicles", {
  id: serial("id").primaryKey(),
  residentId: integer("resident_id").notNull().references(() => residentsTable.id, { onDelete: "cascade" }),
  vehicleType: text("vehicle_type").notNull(),
  brand: text("brand").notNull(),
  model: text("model").notNull(),
  color: text("color").notNull(),
  licensePlate: text("license_plate").notNull(),
  licenseProvince: text("license_province").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const residentEmergencyContactsTable = pgTable("resident_emergency_contacts", {
  id: serial("id").primaryKey(),
  residentId: integer("resident_id").notNull().references(() => residentsTable.id, { onDelete: "cascade" }),
  contactName: text("contact_name").notNull(),
  phone: text("phone").notNull(),
  phoneAlt: text("phone_alt"),
  relation: text("relation").notNull(),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const siteSettingsTable = pgTable("site_settings", {
  id: serial("id").primaryKey(),
  key: text("key").notNull().unique(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export type Resident = typeof residentsTable.$inferSelect;
export type ResidentVehicle = typeof residentVehiclesTable.$inferSelect;
export type ResidentEmergencyContact = typeof residentEmergencyContactsTable.$inferSelect;
export type SiteSetting = typeof siteSettingsTable.$inferSelect;
