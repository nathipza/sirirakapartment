import { Router, type IRouter } from "express";
import { requireAdmin } from "../middleware/requireAdmin";

const router: IRouter = Router();

router.get("/admin/me", (req, res) => {
  if (req.session.isAdmin === true) {
    res.json({ isAdmin: true });
  } else {
    res.status(401).json({ isAdmin: false });
  }
});

router.post("/admin/login", (req, res) => {
  const { password } = req.body as { password?: string };

  const adminPassword = process.env["ADMIN_PASSWORD"];

  if (!adminPassword) {
    res.status(500).json({ error: "ยังไม่ได้ตั้งค่ารหัสผ่านของระบบ กรุณาติดต่อผู้ดูแล" });
    return;
  }

  if (!password || password !== adminPassword) {
    res.status(401).json({ error: "รหัสผ่านไม่ถูกต้อง" });
    return;
  }

  req.session.isAdmin = true;
  req.session.save((err) => {
    if (err) {
      res.status(500).json({ error: "เกิดข้อผิดพลาดในการบันทึก session" });
      return;
    }
    res.json({ ok: true });
  });
});

router.post("/admin/logout", requireAdmin, (req, res) => {
  req.session.destroy(() => {
    res.json({ ok: true });
  });
});

export default router;
