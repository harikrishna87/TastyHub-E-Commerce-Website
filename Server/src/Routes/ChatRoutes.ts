import { Router } from 'express';
import { handleChat, getChatHistory, clearChatHistory } from '../Controller/ChatController';
import { protect } from '../Middleware/AuthMiddleWare';
import { chatLimiter } from '../Middleware/RateLimitMiddleware';

const router = Router();

router.post('/', chatLimiter, handleChat);

router.get('/history', protect as any, getChatHistory);
router.delete('/history', protect as any, clearChatHistory);

export default router;
