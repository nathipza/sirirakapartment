import { type Request, type Response, type NextFunction } from "express";
import { verifyAdminToken } from "../lib/admin-token";

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (req.session.isAdmin === true) {
    next();
    return;
  }
  const auth = req.headers["authorization"];
  if (auth?.startsWith("Bearer ")) {
    const token = auth.slice(7);
    if (verifyAdminToken(token)) {
      next();
      return;
    }
  }
  res.status(401).json({ error: "กรุณาเข้าสู่ระบบก่อน" });
}
