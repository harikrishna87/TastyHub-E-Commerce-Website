import express, { Router } from 'express';
import {
    register,
    login,
    logout,
    getMe,
    updateProfile,
    uploadImage,
    updatePassword,
    DeleteAccount,
    sendPasswordResetOTP,
    verifyPasswordResetOTP,
    resetPassword,
    resendPasswordResetOTP,
    verifyOTP,
    resendOTP,
    getUploadedImage,
    FcmToken,
    getAllCustomers,
    deleteCustomerById,
    googleAuth,
    getSettings,
    updateSettings,
    toggleUserActiveStatus,
    guestLogin,
    getLastLogin,
    continueLogin,
    refreshAccessToken,
} from '../Controller/AuthController';
import { protect, authorizeRoles } from '../Middleware/AuthMiddleWare';
import { authLimiter } from '../Middleware/RateLimitMiddleware';
import multer from 'multer';

const router: Router = express.Router();
const ALLOWED_IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 5 * 1024 * 1024,
    },
    fileFilter: (_req, file, cb) => {
        if (ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error('Only JPEG, PNG, WEBP, and GIF images are allowed'));
        }
    },
});

const handleImageUpload: express.RequestHandler = (req, res, next) => {
    upload.single('image')(req, res, (err: any) => {
        if (err) {
            res.status(400).json({ success: false, message: err.message || 'Invalid image upload' });
            return;
        }
        next();
    });
};

router.post('/register', authLimiter, register as express.RequestHandler);
router.post('/login', authLimiter, login as express.RequestHandler);
router.post('/guest-login', authLimiter, guestLogin as express.RequestHandler);
router.post('/logout', logout as express.RequestHandler);
router.post('/refresh', authLimiter, refreshAccessToken as express.RequestHandler);
router.post('/google', authLimiter, googleAuth as express.RequestHandler);
router.get('/last-login', authLimiter, getLastLogin as express.RequestHandler);
router.post('/continue-login', authLimiter, continueLogin as express.RequestHandler);
router.get('/getme', protect as express.RequestHandler, getMe as express.RequestHandler);
router.put('/updateprofile', protect as express.RequestHandler, updateProfile as express.RequestHandler);
router.post('/upload-image', protect as express.RequestHandler, handleImageUpload, uploadImage as express.RequestHandler);
router.get('/get-uploaded-image', protect as express.RequestHandler, getUploadedImage as express.RequestHandler);
router.put('/update-password', protect as express.RequestHandler, authLimiter, updatePassword as express.RequestHandler);
router.delete('/delete-account', protect as express.RequestHandler, authLimiter, DeleteAccount as express.RequestHandler);
router.post('/fcm-token', protect as express.RequestHandler, FcmToken as express.RequestHandler);
router.post('/forgot-password', authLimiter, sendPasswordResetOTP as express.RequestHandler);
router.post('/verify-reset-otp', authLimiter, verifyPasswordResetOTP as express.RequestHandler);
router.put('/reset-password', authLimiter, resetPassword as express.RequestHandler);
router.post('/resend-reset-otp', authLimiter, resendPasswordResetOTP as express.RequestHandler);
router.post('/verify-otp', authLimiter, verifyOTP as express.RequestHandler);
router.post('/resend-otp', authLimiter, resendOTP as express.RequestHandler);
router.get('/customers', protect as express.RequestHandler, authorizeRoles('admin') as express.RequestHandler, getAllCustomers as express.RequestHandler);
router.delete('/customer/:userId', protect as express.RequestHandler, authorizeRoles('admin') as express.RequestHandler, deleteCustomerById as express.RequestHandler);
router.patch('/users/:userId/toggle-status', protect as express.RequestHandler, authorizeRoles('admin') as express.RequestHandler, toggleUserActiveStatus as express.RequestHandler);
router.get('/settings', protect as express.RequestHandler, getSettings as express.RequestHandler);
router.put('/settings', protect as express.RequestHandler, authorizeRoles('admin') as express.RequestHandler, updateSettings as express.RequestHandler);

export default router;