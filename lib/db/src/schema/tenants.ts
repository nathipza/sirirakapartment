import { pgTable, text, serial, timestamp, boolean, date, integer } from "drizzle-orm/pg-core";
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
  paymentDepositAmount: text("payment_deposit_amount"),
  paymentAdvanceAmount: text("payment_advance_amount"),
  paymentRentAmount: text("payment_rent_amount"),
  paymentOtherAmount: text("payment_other_amount"),
  depositSlipPaths: text("deposit_slip_paths"),
  consentPrivacy: boolean("consent_privacy").notNull().default(false),
  consentRentalAgreement: boolean("consent_rental_agreement").notNull().default(false),
  consentRefundPolicy: boolean("consent_refund_policy").notNull().default(false),
  consentRules: boolean("consent_rules").notNull().default(false),
  selfEditedAt: timestamp("self_edited_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertTenantSchema = createInsertSchema(tenantsTable).omit({ id: true, createdAt: true, updatedAt: true, paymentStatus: true });
export type InsertTenant = z.infer<typeof insertTenantSchema>;
export type Tenant = typeof tenantsTable.$inferSelect;

export const tenantEditHistoryTable = pgTable("tenant_edit_history", {
  id: serial("id").primaryKey(),
  tenantId: integer("tenant_id").notNull(),
  editedBy: text("edited_by").notNull(),
  changes: text("changes").notNull(),
  editedAt: timestamp("edited_at", { withTimezone: true }).notNull().defaultNow(),
});

export type TenantEditHistory = typeof tenantEditHistoryTable.$inferSelect;

export const employeesTable = pgTable("employees", {
  id: serial("id").primaryKey(),
  fullName: text("full_name").notNull(),
  nickname: text("nickname").notNull(),
  idCardNumber: text("id_card_number"),
  position: text("position").notNull(),
  startDate: date("start_date", { mode: "string" }),
  endDate: date("end_date", { mode: "string" }),
  phone: text("phone").notNull(),
  lineId: text("line_id"),
  email: text("email"),
  buildingA: boolean("building_a").notNull().default(false),
  buildingB: boolean("building_b").notNull().default(false),
  salaryA: integer("salary_a"),
  salaryB: integer("salary_b"),
  payDayA: integer("pay_day_a"),
  payDayB: integer("pay_day_b"),
  idCardImagePath: text("id_card_image_path"),
  houseRegistrationImagePath: text("house_registration_image_path"),
  paymentChannel: text("payment_channel"),
  bankName: text("bank_name"),
  bankAccount: text("bank_account"),
  trueMoneyNumber: text("true_money_number"),
  isManager: boolean("is_manager").notNull().default(false),
  loginPassword: text("login_password"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export type Employee = typeof employeesTable.$inferSelect;
