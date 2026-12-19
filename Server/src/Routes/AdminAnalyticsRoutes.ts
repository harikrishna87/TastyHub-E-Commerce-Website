import express, { Router } from 'express';
import { getAdminAnalytics } from '../Controller/AdminAnalyticsController';
import { protect, authorizeRoles } from '../Middleware/AuthMiddleWare';

const router: Router = express.Router();

router.get(
  '/',
  protect as express.RequestHandler,
  authorizeRoles('admin') as express.RequestHandler,
  getAdminAnalytics as express.RequestHandler
);

export default router;
