import { Router } from 'express';
import { createInquiry, getInquiries, replyToInquiry } from '../Controller/InquiryController';
import { protect, authorizeRoles } from '../Middleware/AuthMiddleWare';
import { inquiryLimiter } from '../Middleware/RateLimitMiddleware';

const router = Router();

router.post('/', inquiryLimiter, createInquiry);

router.get('/', protect as any, authorizeRoles('admin') as any, getInquiries);

router.post('/:id/reply', protect as any, authorizeRoles('admin') as any, replyToInquiry);

export default router;
