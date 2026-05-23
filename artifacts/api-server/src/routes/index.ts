import { Router, type IRouter } from "express";
import healthRouter from "./health";
import patroRouter from "./patro";

const router: IRouter = Router();

router.use(healthRouter);
router.use(patroRouter);

export default router;
