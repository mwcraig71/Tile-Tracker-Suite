// The API of ../artifacts/api-server/src/routes, minus the shared-key login
// (/auth): the Gateway signs people in now.
import { Router, type IRouter } from "../lib/router";
import healthRouter from "./health";
import { tilesRouter } from "./tiles";
import { equipmentRouter } from "./equipment";
import { dashboardRouter } from "./dashboard";
import { scanRouter, equipmentScansRouter } from "./scan";
import { equipmentLogsRouter } from "./logs";
import { equipmentComponentsRouter } from "./components";
import { qrLookupRouter } from "./qr-lookup";
import { settingsRouter } from "./settings";
import { seedRouter } from "./seed";
import { maintenanceRouter, allMaintenanceRouter } from "./maintenance";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/tiles", tilesRouter);
router.use("/equipment/:id/scans", equipmentScansRouter);
router.use("/equipment/:id/logs", equipmentLogsRouter);
router.use("/equipment/:id/components", equipmentComponentsRouter);
router.use("/equipment/:id/maintenance", maintenanceRouter);
router.use("/equipment", equipmentRouter);
router.use("/dashboard", dashboardRouter);
router.use("/qr/lookup", qrLookupRouter);
router.use("/settings", settingsRouter);
router.use("/admin", seedRouter);
router.use("/maintenance", allMaintenanceRouter);

export default router;

/** The public part: what anyone scanning a printed label reaches, without signing in. */
export const publicRouter: IRouter = Router();
publicRouter.use("/scan", scanRouter);
