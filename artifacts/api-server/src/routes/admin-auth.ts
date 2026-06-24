import { Router, type IRouter } from "express";
import { requireAdmin } from "../middleware/requireAdmin";
import { generateManagerToken, verifyManagerToken, SUPER_ADMIN_EMAIL } from "../lib/manager-token";
import { db, employeesTable } from "@workspace/db";
import { and, eq } from "drizzle-orm";
import bcrypt from "bcryptjs";

const router: IRouter = Router();

router.get("/admin/me", (req, res) => {
  const auth = req.headers["authorization"];
  if (auth?.startsWith("Bearer ")) {
    const token = auth.slice(7);
    const payload = verifyManagerToken(token);
    if (payload) {
      res.json({
        isAdmin: true,
        manager: {
          id: payload.managerId,
          email: payload.email,
          isSuperAdmin: payload.isSuperAdmin,
        },
      });
      return;
    }
  }
  res.status(401).json({ isAdmin: false, manager: null });
});

router.post("/admin/login", async (req, res) => {
  const { email, password } = req.body as { email?: string; password?: string };

  if (!email?.trim() || !password) {
    res.status(400).json({ error: "กรุณากรอกอีเมลและรหัสผ่าน" });
    return;
  }

  try {
    const [manager] = await db
      .select()
      .from(employeesTable)
      .where(
        and(
          eq(employeesTable.email, email.toLowerCase().trim()),
          eq(employeesTable.isManager, true),
        ),
      );

    if (!manager || !manager.loginPassword) {
      res.status(401).json({ error: "อีเมลหรือรหัสผ่านไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง" });
      return;
    }

    let isValid: boolean;
    const stored = manager.loginPassword;

    if (stored.startsWith("$2b$") || stored.startsWith("$2a$")) {
      isValid = await bcrypt.compare(password, stored);
    } else {
      isValid = password === stored;
      if (isValid) {
        const hash = await bcrypt.hash(password, 10);
        await db
          .update(employeesTable)
          .set({ loginPassword: hash })
          .where(eq(employeesTable.id, manager.id));
      }
    }

    if (!isValid) {
      res.status(401).json({ error: "อีเมลหรือรหัสผ่านไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง" });
      return;
    }

    const isSuperAdmin = manager.email?.toLowerCase().trim() === SUPER_ADMIN_EMAIL;
    const token = generateManagerToken({
      managerId: manager.id,
      email: manager.email!,
      isSuperAdmin,
    });

    res.json({ ok: true, token });
  } catch (err) {
    req.log.error({ err }, "Login error");
    res.status(500).json({ error: "เกิดข้อผิดพลาด กรุณาลองอีกครั้ง" });
  }
});

router.post("/admin/logout", requireAdmin, (req, res) => {
  req.session.destroy(() => {
    res.json({ ok: true });
  });
});

export default router;
