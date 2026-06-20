import { Router, type IRouter } from "express";
import { inArray } from "drizzle-orm";
import { db, siteSettingsTable } from "@workspace/db";
import { UpdateSettingsBody } from "@workspace/api-zod";

const SETTING_KEYS = [
  "contactPersons",
  "contactPhones",
  "contactEmail",
  "taxiUrl",
  "taxiLabel",
] as const;

type SettingKey = (typeof SETTING_KEYS)[number];

const DEFAULTS: Record<SettingKey, string> = {
  contactPersons: "คุณเบส, คุณนพ",
  contactPhones: "093-7363396 (คุณเบส) | 082-8253916 (คุณนพ)",
  contactEmail: "sirirakapartment.songkhla@gmail.com",
  taxiUrl: "https://line.me/ti/p/@893uerhx#~",
  taxiLabel: "เรียกแท็กซี่บริการผู้พักอาศัย",
};

async function loadSettings(): Promise<Record<SettingKey, string>> {
  const rows = await db
    .select()
    .from(siteSettingsTable)
    .where(inArray(siteSettingsTable.key, [...SETTING_KEYS]));
  const result = { ...DEFAULTS };
  for (const row of rows) {
    if ((SETTING_KEYS as readonly string[]).includes(row.key)) {
      result[row.key as SettingKey] = row.value.trim() || DEFAULTS[row.key as SettingKey];
    }
  }
  return result;
}

export const publicSettingsRouter: IRouter = Router();

publicSettingsRouter.get("/settings", async (req, res): Promise<void> => {
  try {
    res.json(await loadSettings());
  } catch (err) {
    req.log.error({ err }, "Error fetching settings");
    res.status(500).json({ error: "Internal server error" });
  }
});

export const adminSettingsRouter: IRouter = Router();

adminSettingsRouter.put("/admin/settings", async (req, res): Promise<void> => {
  const parsed = UpdateSettingsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const data = parsed.data;
  try {
    for (const key of SETTING_KEYS) {
      const value = data[key];
      if (value === undefined) continue;
      await db
        .insert(siteSettingsTable)
        .values({ key, value })
        .onConflictDoUpdate({
          target: siteSettingsTable.key,
          set: { value, updatedAt: new Date() },
        });
    }
    res.json(await loadSettings());
  } catch (err) {
    req.log.error({ err }, "Error updating settings");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default publicSettingsRouter;
