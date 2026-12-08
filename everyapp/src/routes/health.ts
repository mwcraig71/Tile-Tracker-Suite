import { Router, type IRouter } from "../lib/router";

const router: IRouter = Router();

router.get("/healthz", (_req, res) => {
  res.json({ status: "ok" });
});

export default router;
