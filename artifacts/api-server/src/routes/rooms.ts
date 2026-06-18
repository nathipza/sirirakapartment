import { Router, type IRouter } from "express";
import { eq, asc, count, inArray } from "drizzle-orm";
import { db, buildingsTable, roomsTable, roomImagesTable } from "@workspace/db";
import { z } from "zod";
import { logger } from "../lib/logger";

const CreateRoomBodySchema = z.object({
  buildingId: z.number().int().positive(),
  roomNumber: z.string().min(1).max(20),
  price: z.number().int().positive(),
  description: z.string().nullable().optional(),
  status: z.enum(["available", "unavailable", "maintenance"]).optional().default("available"),
});

const UpdateRoomBodySchema = z.object({
  buildingId: z.number().int().positive().optional(),
  roomNumber: z.string().min(1).max(20).optional(),
  price: z.number().int().positive().optional(),
  description: z.string().nullable().optional(),
  status: z.enum(["available", "unavailable", "maintenance"]).optional(),
});

const AddRoomImageBodySchema = z.object({
  imagePath: z.string().min(1),
  sortOrder: z.number().int().optional().default(0),
});

async function getRoomsWithImages(roomsList: (typeof roomsTable.$inferSelect)[]) {
  if (roomsList.length === 0) return [];
  const ids = roomsList.map((r) => r.id);
  const images = await db
    .select()
    .from(roomImagesTable)
    .where(ids.length === 1 ? eq(roomImagesTable.roomId, ids[0]!) : inArray(roomImagesTable.roomId, ids))
    .orderBy(asc(roomImagesTable.sortOrder));
  const imageMap: Record<number, typeof images> = {};
  for (const img of images) {
    if (!imageMap[img.roomId]) imageMap[img.roomId] = [];
    imageMap[img.roomId]!.push(img);
  }
  return roomsList.map((r) => ({ ...r, images: imageMap[r.id] ?? [] }));
}

/* ─── Public router ─── */
export const publicRoomsRouter: IRouter = Router();

publicRoomsRouter.get("/buildings", async (req, res): Promise<void> => {
  try {
    const buildings = await db.select().from(buildingsTable).orderBy(asc(buildingsTable.name));
    const roomCounts = await db
      .select({ buildingId: roomsTable.buildingId, cnt: count() })
      .from(roomsTable)
      .groupBy(roomsTable.buildingId);
    const countMap = Object.fromEntries(roomCounts.map((r) => [r.buildingId, Number(r.cnt)]));
    res.json(buildings.map((b) => ({ ...b, roomCount: countMap[b.id] ?? 0 })));
  } catch (err) {
    req.log.error({ err }, "Error listing buildings");
    res.status(500).json({ error: "Internal server error" });
  }
});

publicRoomsRouter.get("/buildings/:id/rooms", async (req, res): Promise<void> => {
  const buildingId = parseInt(req.params.id, 10);
  if (isNaN(buildingId)) { res.status(400).json({ error: "Invalid building id" }); return; }
  try {
    const [building] = await db.select().from(buildingsTable).where(eq(buildingsTable.id, buildingId)).limit(1);
    if (!building) { res.status(404).json({ error: "Building not found" }); return; }
    const rooms = await db.select().from(roomsTable).where(eq(roomsTable.buildingId, buildingId)).orderBy(asc(roomsTable.roomNumber));
    res.json(await getRoomsWithImages(rooms));
  } catch (err) {
    req.log.error({ err }, "Error listing rooms");
    res.status(500).json({ error: "Internal server error" });
  }
});

publicRoomsRouter.get("/rooms/:roomCode", async (req, res): Promise<void> => {
  try {
    const [room] = await db.select().from(roomsTable).where(eq(roomsTable.roomCode, req.params.roomCode)).limit(1);
    if (!room) { res.status(404).json({ error: "Room not found" }); return; }
    const [building] = await db.select().from(buildingsTable).where(eq(buildingsTable.id, room.buildingId)).limit(1);
    const images = await db.select().from(roomImagesTable).where(eq(roomImagesTable.roomId, room.id)).orderBy(asc(roomImagesTable.sortOrder));
    res.json({ ...room, images, building: building ?? null });
  } catch (err) {
    req.log.error({ err }, "Error fetching room");
    res.status(500).json({ error: "Internal server error" });
  }
});

/* ─── Admin router (registered behind requireAdmin in index.ts) ─── */
export const adminRoomsRouter: IRouter = Router();

adminRoomsRouter.post("/admin/rooms", async (req, res): Promise<void> => {
  const parsed = CreateRoomBodySchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const { buildingId, roomNumber, price, description, status } = parsed.data;
  try {
    const [building] = await db.select().from(buildingsTable).where(eq(buildingsTable.id, buildingId)).limit(1);
    if (!building) { res.status(400).json({ error: "Building not found" }); return; }
    const roomCode = `${building.name}-${roomNumber}`;
    const existing = await db.select({ id: roomsTable.id }).from(roomsTable).where(eq(roomsTable.roomCode, roomCode)).limit(1);
    if (existing.length > 0) { res.status(409).json({ error: `ห้อง ${roomCode} มีอยู่แล้ว` }); return; }
    const [room] = await db.insert(roomsTable).values({ buildingId, roomNumber, roomCode, price, description: description ?? null, status: status ?? "available" }).returning();
    res.status(201).json({ ...room, images: [] });
  } catch (err) {
    req.log.error({ err }, "Error creating room");
    res.status(500).json({ error: "Internal server error" });
  }
});

adminRoomsRouter.put("/admin/rooms/:id", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid room id" }); return; }
  const parsed = UpdateRoomBodySchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  try {
    const [existing] = await db.select().from(roomsTable).where(eq(roomsTable.id, id)).limit(1);
    if (!existing) { res.status(404).json({ error: "Room not found" }); return; }
    const updates = parsed.data;
    let roomCode = existing.roomCode;
    if (updates.buildingId !== undefined || updates.roomNumber !== undefined) {
      const buildingId = updates.buildingId ?? existing.buildingId;
      const roomNumber = updates.roomNumber ?? existing.roomNumber;
      const [building] = await db.select().from(buildingsTable).where(eq(buildingsTable.id, buildingId)).limit(1);
      if (!building) { res.status(400).json({ error: "Building not found" }); return; }
      roomCode = `${building.name}-${roomNumber}`;
    }
    const [updated] = await db
      .update(roomsTable)
      .set({ ...updates, roomCode, updatedAt: new Date() })
      .where(eq(roomsTable.id, id))
      .returning();
    const images = await db.select().from(roomImagesTable).where(eq(roomImagesTable.roomId, id)).orderBy(asc(roomImagesTable.sortOrder));
    res.json({ ...updated, images });
  } catch (err) {
    req.log.error({ err }, "Error updating room");
    res.status(500).json({ error: "Internal server error" });
  }
});

adminRoomsRouter.delete("/admin/rooms/:id", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid room id" }); return; }
  try {
    const [existing] = await db.select({ id: roomsTable.id }).from(roomsTable).where(eq(roomsTable.id, id)).limit(1);
    if (!existing) { res.status(404).json({ error: "Room not found" }); return; }
    await db.delete(roomsTable).where(eq(roomsTable.id, id));
    res.status(204).send();
  } catch (err) {
    req.log.error({ err }, "Error deleting room");
    res.status(500).json({ error: "Internal server error" });
  }
});

adminRoomsRouter.post("/admin/rooms/:id/images", async (req, res): Promise<void> => {
  const roomId = parseInt(req.params.id, 10);
  if (isNaN(roomId)) { res.status(400).json({ error: "Invalid room id" }); return; }
  const parsed = AddRoomImageBodySchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  try {
    const [room] = await db.select({ id: roomsTable.id }).from(roomsTable).where(eq(roomsTable.id, roomId)).limit(1);
    if (!room) { res.status(404).json({ error: "Room not found" }); return; }
    const existingImages = await db.select({ id: roomImagesTable.id }).from(roomImagesTable).where(eq(roomImagesTable.roomId, roomId));
    if (existingImages.length >= 6) { res.status(400).json({ error: "อัปโหลดรูปได้สูงสุด 6 รูปต่อห้อง" }); return; }
    const [img] = await db.insert(roomImagesTable).values({ roomId, imagePath: parsed.data.imagePath, sortOrder: parsed.data.sortOrder ?? 0 }).returning();
    res.status(201).json(img);
  } catch (err) {
    req.log.error({ err }, "Error adding room image");
    res.status(500).json({ error: "Internal server error" });
  }
});

adminRoomsRouter.delete("/admin/room-images/:imageId", async (req, res): Promise<void> => {
  const imageId = parseInt(req.params.imageId, 10);
  if (isNaN(imageId)) { res.status(400).json({ error: "Invalid image id" }); return; }
  try {
    const [existing] = await db.select({ id: roomImagesTable.id }).from(roomImagesTable).where(eq(roomImagesTable.id, imageId)).limit(1);
    if (!existing) { res.status(404).json({ error: "Image not found" }); return; }
    await db.delete(roomImagesTable).where(eq(roomImagesTable.id, imageId));
    res.status(204).send();
  } catch (err) {
    req.log.error({ err }, "Error deleting room image");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default publicRoomsRouter;
