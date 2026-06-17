import { Router, type IRouter } from "express";
import healthRouter from "./health";
import storageRouter from "./storage";
import tenantsRouter from "./tenants";
import adminAuthRouter from "./admin-auth";
import { requireAdmin } from "../middleware/requireAdmin";

const router: IRouter = Router();

router.use(healthRouter);
router.use(adminAuthRouter);
router.use(storageRouter);
router.use(requireAdmin, tenantsRouter);

export default router;
