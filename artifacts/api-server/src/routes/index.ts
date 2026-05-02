import { Router, type IRouter } from "express";
import healthRouter from "./health";
import apiKeysRouter from "./apiKeys";
import emailsRouter from "./emails";
import formsRouter from "./forms";
import smtpRouter from "./smtp";
import dashboardRouter from "./dashboard";
import webhooksRouter from "./webhooks";

const router: IRouter = Router();

router.use(healthRouter);
router.use(apiKeysRouter);
router.use(emailsRouter);
router.use(formsRouter);
router.use(smtpRouter);
router.use(dashboardRouter);
router.use(webhooksRouter);

export default router;
