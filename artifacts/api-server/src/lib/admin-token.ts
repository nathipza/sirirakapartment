import { createHmac } from "crypto";

const TOKEN_SEED = "sirirak-admin-v1";

export function generateAdminToken(): string {
  const secret = process.env["SESSION_SECRET"];
  if (!secret) throw new Error("SESSION_SECRET not set");
  return createHmac("sha256", secret).update(TOKEN_SEED).digest("hex");
}

export function verifyAdminToken(token: string): boolean {
  try {
    const expected = generateAdminToken();
    return token === expected;
  } catch {
    return false;
  }
}
