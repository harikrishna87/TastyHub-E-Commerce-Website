import express, { Router } from 'express';
import {
  adminCreateCoupon,
  getAnnouncements,
  accessAnnouncement,
  adminCreateDiscount,
  adminCreateComboDeal,
  getComboDeals,
  accessComboDeal,
  purchaseGiftCard,
  redeemGiftCard,
  adminRedeemGiftCard,
  getMyGiftCards,
  getAllGiftCards,
  getGiftCardByCode,
  getCouponByCode,
  adminGetCoupons,
  adminDeleteCoupon,
  adminGetDiscounts,
  adminDeleteDiscount,
  getMyTransactions,
  getActiveCoupons
} from '../Controller/PromoController';
import { protect, authorizeRoles } from '../Middleware/AuthMiddleWare';
import { authLimiter } from '../Middleware/RateLimitMiddleware';

const promoRouter: Router = express.Router();

promoRouter.get('/transactions/my', protect as express.RequestHandler, getMyTransactions as express.RequestHandler);

promoRouter.get('/coupons', protect as express.RequestHandler, authorizeRoles('admin') as express.RequestHandler, adminGetCoupons as express.RequestHandler);

promoRouter.delete('/coupons/:id', protect as express.RequestHandler, authorizeRoles('admin') as express.RequestHandler, adminDeleteCoupon as express.RequestHandler);

promoRouter.post('/coupons', protect as express.RequestHandler, authorizeRoles('admin') as express.RequestHandler, adminCreateCoupon as express.RequestHandler);

promoRouter.get('/coupons/announcements', protect as express.RequestHandler, getAnnouncements as express.RequestHandler);

promoRouter.post('/coupons/:id/access', protect as express.RequestHandler, accessAnnouncement as express.RequestHandler);

promoRouter.get('/coupons/active', getActiveCoupons as express.RequestHandler);

promoRouter.get('/discounts', protect as express.RequestHandler, authorizeRoles('admin') as express.RequestHandler, adminGetDiscounts as express.RequestHandler);

promoRouter.delete('/discounts/:id', protect as express.RequestHandler, authorizeRoles('admin') as express.RequestHandler, adminDeleteDiscount as express.RequestHandler);

promoRouter.post('/discounts', protect as express.RequestHandler, authorizeRoles('admin') as express.RequestHandler, adminCreateDiscount as express.RequestHandler);

promoRouter.post('/combos', protect as express.RequestHandler, authorizeRoles('admin') as express.RequestHandler, adminCreateComboDeal as express.RequestHandler);

promoRouter.get('/combos', getComboDeals as express.RequestHandler);

promoRouter.post('/combos/:id/access', protect as express.RequestHandler, accessComboDeal as express.RequestHandler);

promoRouter.post('/giftcards', protect as express.RequestHandler, purchaseGiftCard as express.RequestHandler);

promoRouter.post('/giftcards/redeem', protect as express.RequestHandler, authLimiter, redeemGiftCard as express.RequestHandler);

promoRouter.get('/giftcards/my', protect as express.RequestHandler, getMyGiftCards as express.RequestHandler);

promoRouter.get('/giftcards/all', protect as express.RequestHandler, authorizeRoles('admin') as express.RequestHandler, getAllGiftCards as express.RequestHandler);

promoRouter.post('/giftcards/admin-redeem', protect as express.RequestHandler, authorizeRoles('admin') as express.RequestHandler, adminRedeemGiftCard as express.RequestHandler);

promoRouter.get('/giftcards/check/:code', protect as express.RequestHandler, authLimiter, getGiftCardByCode as express.RequestHandler);

promoRouter.get('/coupons/check/:code', protect as express.RequestHandler, authLimiter, getCouponByCode as express.RequestHandler);

export default promoRouter;
