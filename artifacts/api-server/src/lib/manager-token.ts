import { createHmac } from "crypto";

export const SUPER_ADMIN_EMAIL = "nathipza@gmail.com";

export type ManagerPayload = {
  managerId: number;
  email: string;
  isSuperAdmin: boolean;
  iat: number;
  exp: number;
};

function b64Encode(str: string): string {
  return Buffer.from(str).toString("base64url");
}

function b64Decode(str: string): string {
  return Buffer.from(str, "base64url").toString("utf8");
}

function sign(data: string): string {
  const secret = process.env["SESSION_SECRET"];
  if (!secret) throw new Error("SESSION_SECRET not set");
  return createHmac("sha256", secret).update(data).digest("hex");
}

export function generateManagerToken(
  payload: Omit<ManagerPayload, "iat" | "exp">,
): string {
  const now = Math.floor(Date.now() / 1000);
  const full: ManagerPayload = {
    ...payload,
    iat: now,
    exp: now + 30 * 24 * 60 * 60,
  };
  const encoded = b64Encode(JSON.stringify(full));
  return `${encoded}.${sign(encoded)}`;
}

export function verifyManagerToken(token: string): ManagerPayload | null {
  try {
    const dot = token.lastIndexOf(".");
    if (dot === -1) return null;
    const encoded = token.slice(0, dot);
    const sig = token.slice(dot + 1);
    if (sig !== sign(encoded)) return null;
    const payload = JSON.parse(b64Decode(encoded)) as ManagerPayload;
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}
