import { type Request, type Response, type NextFunction } from "express";
import { verifyManagerToken } from "../lib/manager-token";

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const auth = req.headers["authorization"];
  if (auth?.startsWith("Bearer ")) {
    const token = auth.slice(7);
    const payload = verifyManagerToken(token);
    if (payload) {
      req.manager = {
        id: payload.managerId,
        email: payload.email,
        isSuperAdmin: payload.isSuperAdmin,
      };
      next();
      return;
    }
  }
  res.status(401).json({ error: "กรุณาเข้าสู่ระบบก่อน" });
}
