import { pgTable, text, serial, timestamp, boolean, date } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const tenantsTable = pgTable("tenants", {
  id: serial("id").primaryKey(),
  prefix: text("prefix").notNull(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  idCardNumber: text("id_card_number").notNull().unique(),
  birthDate: date("birth_date", { mode: "string" }).notNull(),
  nationality: text("nationality").notNull(),
  phone: text("phone").notNull(),
  email: text("email").notNull(),
  lineId: text("line_id"),
  whatsapp: text("whatsapp"),
  addressHouseNumber: text("address_house_number").notNull(),
  addressMoo: text("address_moo"),
  addressSoi: text("address_soi"),
  addressRoad: text("address_road"),
  addressSubdistrict: text("address_subdistrict"),
  addressDistrict: text("address_district").notNull(),
  addressProvince: text("address_province").notNull(),
  addressPostalCode: text("address_postal_code"),
  addressCountry: text("address_country").notNull().default("ไทย"),
  emergencyContactName: text("emergency_contact_name").notNull(),
  emergencyContactRelation: text("emergency_contact_relation").notNull(),
  emergencyContactPhone: text("emergency_contact_phone").notNull(),
  building: text("building").notNull(),
  roomNumber: text("room_number").notNull(),
  moveInDate: date("move_in_date", { mode: "string" }).notNull(),
  rentalDuration: text("rental_duration").notNull(),
  smoking: boolean("smoking").notNull().default(false),
  paymentStatus: text("payment_status").notNull().default("pending"),
  idCardImagePath: text("id_card_image_path"),
  houseRegistrationImagePath: text("house_registration_image_path"),
  passportImagePath: text("passport_image_path"),
  carRegistrationImagePath: text("car_registration_image_path"),
  motorcycleRegistrationImagePath: text("motorcycle_registration_image_path"),
  depositSlipPath: text("deposit_slip_path"),
  rentSlipPath: text("rent_slip_path"),
  coResidentFirstName: text("co_resident_first_name"),
  coResidentLastName: text("co_resident_last_name"),
  consentPrivacy: boolean("consent_privacy").notNull().default(false),
  consentRentalAgreement: boolean("consent_rental_agreement").notNull().default(false),
  consentRefundPolicy: boolean("consent_refund_policy").notNull().default(false),
  consentRules: boolean("consent_rules").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertTenantSchema = createInsertSchema(tenantsTable).omit({ id: true, createdAt: true, updatedAt: true, paymentStatus: true });
export type InsertTenant = z.infer<typeof insertTenantSchema>;
export type Tenant = typeof tenantsTable.$inferSelect;
