import { Router, type IRouter } from "express";
import { eq, ilike, or, and, asc, inArray } from "drizzle-orm";
import {
  db,
  residentsTable,
  residentVehiclesTable,
  residentEmergencyContactsTable,
} from "@workspace/db";
import {
  CreateResidentBody,
  UpdateResidentBody,
  UpdateResidentParams,
  GetResidentParams,
  DeleteResidentParams,
  ListResidentsQueryParams,
} from "@workspace/api-zod";

export const residentsRouter: IRouter = Router();

type ResidentRow = typeof residentsTable.$inferSelect;
type VehicleRow = typeof residentVehiclesTable.$inferSelect;
type ContactRow = typeof residentEmergencyContactsTable.$inferSelect;

function formatResident(
  resident: ResidentRow,
  vehicles: VehicleRow[],
  contacts: ContactRow[],
) {
  let roommates: { name: string; phone: string; notes: string | null }[] = [];
  if (resident.roommates) {
    try { roommates = JSON.parse(resident.roommates); } catch { roommates = []; }
  }
  let documentPaths: string[] = [];
  if (resident.documentPaths) {
    try { documentPaths = JSON.parse(resident.documentPaths); } catch { documentPaths = []; }
  }
  return {
    ...resident,
    moveInDate: resident.moveInDate ?? "",
    contractEndDate: resident.contractEndDate ?? null,
    createdAt:
      resident.createdAt instanceof Date
        ? resident.createdAt.toISOString()
        : String(resident.createdAt),
    vehicles: vehicles.map((v) => ({
      id: v.id,
      vehicleType: v.vehicleType,
      brand: v.brand,
      model: v.model,
      color: v.color,
      licensePlate: v.licensePlate,
      licenseProvince: v.licenseProvince,
    })),
    emergencyContacts: contacts.map((c) => ({
      id: c.id,
      contactName: c.contactName,
      phone: c.phone,
      phoneAlt: c.phoneAlt,
      relation: c.relation,
      notes: c.notes,
    })),
    roommates,
    documentPaths,
  };
}

async function loadResidentRelations(residentIds: number[]) {
  if (residentIds.length === 0) {
    return {
      vehicleMap: {} as Record<number, VehicleRow[]>,
      contactMap: {} as Record<number, ContactRow[]>,
    };
  }
  const cond =
    residentIds.length === 1
      ? eq(residentVehiclesTable.residentId, residentIds[0]!)
      : inArray(residentVehiclesTable.residentId, residentIds);
  const condC =
    residentIds.length === 1
      ? eq(residentEmergencyContactsTable.residentId, residentIds[0]!)
      : inArray(residentEmergencyContactsTable.residentId, residentIds);

  const [vehicles, contacts] = await Promise.all([
    db.select().from(residentVehiclesTable).where(cond),
    db.select().from(residentEmergencyContactsTable).where(condC),
  ]);

  const vehicleMap: Record<number, VehicleRow[]> = {};
  for (const v of vehicles) {
    (vehicleMap[v.residentId] ??= []).push(v);
  }
  const contactMap: Record<number, ContactRow[]> = {};
  for (const c of contacts) {
    (contactMap[c.residentId] ??= []).push(c);
  }
  return { vehicleMap, contactMap };
}

residentsRouter.get("/admin/residents", async (req, res): Promise<void> => {
  const parsed = ListResidentsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { search, building } = parsed.data;
  try {
    const conditions = [];
    if (search) {
      conditions.push(
        or(
          ilike(residentsTable.firstName, `%${search}%`),
          ilike(residentsTable.lastName, `%${search}%`),
          ilike(residentsTable.phone, `%${search}%`),
          ilike(residentsTable.email, `%${search}%`),
          ilike(residentsTable.roomNumber, `%${search}%`),
        ),
      );
    }
    if (building) {
      conditions.push(eq(residentsTable.building, building));
    }
    const where = conditions.length > 0 ? and(...conditions) : undefined;

    const residents = await db
      .select()
      .from(residentsTable)
      .where(where)
      .orderBy(asc(residentsTable.building), asc(residentsTable.roomNumber));

    let filtered = residents;
    if (search) {
      const term = search.toLowerCase();
      const plateMatches = await db
        .select({ residentId: residentVehiclesTable.residentId })
        .from(residentVehiclesTable)
        .where(ilike(residentVehiclesTable.licensePlate, `%${search}%`));
      const plateIds = new Set(plateMatches.map((m) => m.residentId));
      const baseIds = new Set(residents.map((r) => r.id));
      const extraIds = [...plateIds].filter((id) => !baseIds.has(id));
      if (extraIds.length > 0) {
        const extraConditions = [inArray(residentsTable.id, extraIds)];
        if (building) extraConditions.push(eq(residentsTable.building, building));
        const extras = await db
          .select()
          .from(residentsTable)
          .where(and(...extraConditions));
        filtered = [...residents, ...extras];
      }
      void term;
    }

    const { vehicleMap, contactMap } = await loadResidentRelations(
      filtered.map((r) => r.id),
    );
    res.json(
      filtered.map((r) =>
        formatResident(r, vehicleMap[r.id] ?? [], contactMap[r.id] ?? []),
      ),
    );
  } catch (err) {
    req.log.error({ err }, "Error listing residents");
    res.status(500).json({ error: "Internal server error" });
  }
});

residentsRouter.get("/admin/residents/:id", async (req, res): Promise<void> => {
  const params = GetResidentParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  try {
    const [resident] = await db
      .select()
      .from(residentsTable)
      .where(eq(residentsTable.id, params.data.id));
    if (!resident) {
      res.status(404).json({ error: "ไม่พบข้อมูลผู้พักอาศัย" });
      return;
    }
    const { vehicleMap, contactMap } = await loadResidentRelations([resident.id]);
    res.json(
      formatResident(
        resident,
        vehicleMap[resident.id] ?? [],
        contactMap[resident.id] ?? [],
      ),
    );
  } catch (err) {
    req.log.error({ err }, "Error fetching resident");
    res.status(500).json({ error: "Internal server error" });
  }
});

residentsRouter.post("/admin/residents", async (req, res): Promise<void> => {
  const parsed = CreateResidentBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const data = parsed.data;
  try {
    const resident = await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(residentsTable)
        .values({
          firstName: data.firstName,
          lastName: data.lastName,
          phone: data.phone,
          email: data.email ?? null,
          building: data.building,
          roomNumber: data.roomNumber,
          moveInDate: data.moveInDate,
          contractEndDate: data.contractEndDate ?? null,
          notes: data.notes ?? null,
          roommates: data.roommates && data.roommates.length > 0 ? JSON.stringify(data.roommates) : null,
          addressHouseNumber: data.addressHouseNumber ?? null,
          addressMoo: data.addressMoo ?? null,
          addressSoi: data.addressSoi ?? null,
          addressRoad: data.addressRoad ?? null,
          addressSubdistrict: data.addressSubdistrict ?? null,
          addressDistrict: data.addressDistrict ?? null,
          addressProvince: data.addressProvince ?? null,
          addressPostalCode: data.addressPostalCode ?? null,
          idCardImagePath: data.idCardImagePath ?? null,
          houseRegistrationImagePath: data.houseRegistrationImagePath ?? null,
          documentPaths: data.documentPaths && data.documentPaths.length > 0 ? JSON.stringify(data.documentPaths) : null,
        })
        .returning();
      if (!created) {
        throw new Error("Failed to create resident");
      }
      await insertRelations(tx, created.id, data.vehicles, data.emergencyContacts);
      return created;
    });
    const { vehicleMap, contactMap } = await loadResidentRelations([resident.id]);
    res
      .status(201)
      .json(
        formatResident(
          resident,
          vehicleMap[resident.id] ?? [],
          contactMap[resident.id] ?? [],
        ),
      );
  } catch (err) {
    req.log.error({ err }, "Error creating resident");
    res.status(500).json({ error: "Internal server error" });
  }
});

residentsRouter.put("/admin/residents/:id", async (req, res): Promise<void> => {
  const params = UpdateResidentParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdateResidentBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const id = params.data.id;
  const data = parsed.data;
  try {
    const [existing] = await db
      .select({ id: residentsTable.id })
      .from(residentsTable)
      .where(eq(residentsTable.id, id));
    if (!existing) {
      res.status(404).json({ error: "ไม่พบข้อมูลผู้พักอาศัย" });
      return;
    }
    const resident = await db.transaction(async (tx) => {
      const [updated] = await tx
        .update(residentsTable)
        .set({
          firstName: data.firstName,
          lastName: data.lastName,
          phone: data.phone,
          email: data.email ?? null,
          building: data.building,
          roomNumber: data.roomNumber,
          moveInDate: data.moveInDate,
          contractEndDate: data.contractEndDate ?? null,
          notes: data.notes ?? null,
          roommates: data.roommates && data.roommates.length > 0 ? JSON.stringify(data.roommates) : null,
          addressHouseNumber: data.addressHouseNumber ?? null,
          addressMoo: data.addressMoo ?? null,
          addressSoi: data.addressSoi ?? null,
          addressRoad: data.addressRoad ?? null,
          addressSubdistrict: data.addressSubdistrict ?? null,
          addressDistrict: data.addressDistrict ?? null,
          addressProvince: data.addressProvince ?? null,
          addressPostalCode: data.addressPostalCode ?? null,
          idCardImagePath: data.idCardImagePath ?? null,
          houseRegistrationImagePath: data.houseRegistrationImagePath ?? null,
          documentPaths: data.documentPaths && data.documentPaths.length > 0 ? JSON.stringify(data.documentPaths) : null,
          updatedAt: new Date(),
        })
        .where(eq(residentsTable.id, id))
        .returning();
      if (!updated) {
        throw new Error("Failed to update resident");
      }
      await tx
        .delete(residentVehiclesTable)
        .where(eq(residentVehiclesTable.residentId, id));
      await tx
        .delete(residentEmergencyContactsTable)
        .where(eq(residentEmergencyContactsTable.residentId, id));
      await insertRelations(tx, id, data.vehicles, data.emergencyContacts);
      return updated;
    });
    const { vehicleMap, contactMap } = await loadResidentRelations([id]);
    res.json(
      formatResident(resident, vehicleMap[id] ?? [], contactMap[id] ?? []),
    );
  } catch (err) {
    req.log.error({ err }, "Error updating resident");
    res.status(500).json({ error: "Internal server error" });
  }
});

residentsRouter.delete(
  "/admin/residents/:id",
  async (req, res): Promise<void> => {
    const params = DeleteResidentParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    try {
      const [existing] = await db
        .select({ id: residentsTable.id })
        .from(residentsTable)
        .where(eq(residentsTable.id, params.data.id));
      if (!existing) {
        res.status(404).json({ error: "ไม่พบข้อมูลผู้พักอาศัย" });
        return;
      }
      await db.delete(residentsTable).where(eq(residentsTable.id, params.data.id));
      res.status(204).send();
    } catch (err) {
      req.log.error({ err }, "Error deleting resident");
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

type DbClient = typeof db;
type TxClient = Parameters<Parameters<DbClient["transaction"]>[0]>[0];

async function insertRelations(
  tx: TxClient,
  residentId: number,
  vehicles?: { vehicleType: string; brand: string; model: string; color: string; licensePlate: string; licenseProvince: string }[],
  contacts?: { contactName: string; phone: string; phoneAlt?: string | null; relation: string; notes?: string | null }[],
) {
  if (vehicles && vehicles.length > 0) {
    await tx.insert(residentVehiclesTable).values(
      vehicles.map((v) => ({
        residentId,
        vehicleType: v.vehicleType,
        brand: v.brand,
        model: v.model,
        color: v.color,
        licensePlate: v.licensePlate,
        licenseProvince: v.licenseProvince,
      })),
    );
  }
  if (contacts && contacts.length > 0) {
    await tx.insert(residentEmergencyContactsTable).values(
      contacts.map((c) => ({
        residentId,
        contactName: c.contactName,
        phone: c.phone,
        phoneAlt: c.phoneAlt ?? null,
        relation: c.relation,
        notes: c.notes ?? null,
      })),
    );
  }
}

export default residentsRouter;
