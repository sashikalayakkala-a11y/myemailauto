import { Router, type IRouter } from "express";
import healthRouter from "./health";
import apiKeysRouter from "./apiKeys";
import emailsRouter from "./emails";
import formsRouter from "./forms";
import smtpRouter from "./smtp";
import dashboardRouter from "./dashboard";
import webhooksRouter from "./webhooks";
import trackingRouter from "./tracking";
import templatesRouter from "./templates";
import suppressionsRouter from "./suppressions";
import dnsCheckRouter from "./dnsCheck";
import inboundRouter from "./inbound";

const router: IRouter = Router();

router.use(healthRouter);
router.use(apiKeysRouter);
router.use(emailsRouter);
router.use(formsRouter);
router.use(smtpRouter);
router.use(dashboardRouter);
router.use(webhooksRouter);
router.use(trackingRouter);
router.use(templatesRouter);
router.use(suppressionsRouter);
router.use(dnsCheckRouter);
router.use(inboundRouter);

export default router;
