import { Request, Response } from 'express';
import Coupon from '../Models/Coupon';
import Discount from '../Models/Discount';
import ComboDeal from '../Models/ComboDeal';
import GiftCard from '../Models/GiftCard';
import User from '../Models/Users';
import Order from '../Models/Orders';
import Product from '../Models/Products';
import Transaction from '../Models/Transaction';
import EmailService from '../Utils/EmailService';
import { Types } from 'mongoose';
import crypto from 'crypto';
import Razorpay from 'razorpay';
import { getPublicErrorMessage, isNonEmptyString, isValidEmail, logSecurityEvent } from '../Utils/security';

const razorpayInstance = new Razorpay({
  key_id: process.env.RAZORPAY_API_KEY!,
  key_secret: process.env.RAZORPAY_SECRET_KEY!,
});

export const adminCreateCoupon = async (req: Request, res: Response): Promise<void> => {
  try {
    if (req.user?.role !== 'admin') {
      res.status(403).json({ success: false, message: 'Access denied. Admin only.' });
      return;
    }

    const { code, discountType, discountValue, minOrderAmount, isAnnouncement, expiryDate } = req.body;

    if (!isNonEmptyString(code) || !['percentage', 'fixed'].includes(discountType) || typeof discountValue !== 'number' || !Number.isFinite(discountValue) || discountValue <= 0 || !expiryDate) {
      res.status(400).json({ success: false, message: 'Please provide all required valid fields' });
      return;
    }
    if (discountType === 'percentage' && discountValue > 100) {
      res.status(400).json({ success: false, message: 'Percentage discount cannot exceed 100%' });
      return;
    }

    const existingCoupon = await Coupon.findOne({ code: code.toUpperCase() });
    if (existingCoupon) {
      res.status(400).json({ success: false, message: 'Coupon code already exists' });
      return;
    }

    const parsedMinOrder = minOrderAmount !== undefined ? Number(minOrderAmount) : 0;
    if (!Number.isFinite(parsedMinOrder) || parsedMinOrder < 0) {
      res.status(400).json({ success: false, message: 'Minimum order amount must be a non-negative number' });
      return;
    }

    const coupon = await Coupon.create({
      code: code.toUpperCase(),
      discountType,
      discountValue,
      minOrderAmount: parsedMinOrder,
      isAnnouncement: isAnnouncement !== undefined ? Boolean(isAnnouncement) : true,
      expiryDate: new Date(expiryDate),
      isActive: true
    });

    res.status(201).json({ success: true, message: 'Coupon created successfully!', coupon });
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Promo operation failed') });
  }
};

export const getAnnouncements = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.user?._id;
    if (!userId) {
      res.status(401).json({ success: false, message: 'User not authenticated' });
      return;
    }

    const user = await User.findById(userId);
    if (!user) {
      res.status(404).json({ success: false, message: 'User not found' });
      return;
    }

    const activeCoupons = await Coupon.find({
      isActive: true,
      isAnnouncement: true,
      expiryDate: { $gt: new Date() },
      _id: { $nin: user.accessedCoupons || [] } 
    });

    res.status(200).json({
      success: true,
      announcements: activeCoupons
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Promo operation failed') });
  }
};

export const accessAnnouncement = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const userId = req.user?._id;

    if (!userId) {
      res.status(401).json({ success: false, message: 'User not authenticated' });
      return;
    }

    if (!Types.ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: 'Invalid coupon ID' });
      return;
    }

    const coupon = await Coupon.findById(id);
    if (!coupon) {
      res.status(404).json({ success: false, message: 'Coupon not found' });
      return;
    }

    await User.findByIdAndUpdate(userId, {
      $addToSet: { accessedCoupons: coupon._id }
    });

    res.status(200).json({
      success: true,
      message: 'Announcement marked as closed/accessed'
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Promo operation failed') });
  }
};

export const adminCreateDiscount = async (req: Request, res: Response): Promise<void> => {
  try {
    if (req.user?.role !== 'admin') {
      res.status(403).json({ success: false, message: 'Access denied. Admin only.' });
      return;
    }

    const { name, targetType, targetValue, discountPercentage } = req.body;

    if (!isNonEmptyString(name) || !['product', 'category'].includes(targetType) || !isNonEmptyString(targetValue) || discountPercentage === undefined) {
      res.status(400).json({ success: false, message: 'Please provide all required valid fields' });
      return;
    }

    const parsedDiscount = Number(discountPercentage);
    if (!Number.isFinite(parsedDiscount) || parsedDiscount <= 0 || parsedDiscount > 100) {
      res.status(400).json({ success: false, message: 'Discount percentage must be between 0 and 100' });
      return;
    }

    const discount = await Discount.create({
      name: name.trim(),
      targetType,
      targetValue: targetValue.trim(),
      discountPercentage: parsedDiscount,
      isActive: true
    });

    res.status(201).json({
      success: true,
      message: 'Discount rule created successfully! It is now directly applied to matching products.',
      discount
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Promo operation failed') });
  }
};

export const adminCreateComboDeal = async (req: Request, res: Response): Promise<void> => {
  try {
    if (req.user?.role !== 'admin') {
      res.status(403).json({ success: false, message: 'Access denied. Admin only.' });
      return;
    }

    const { name, products, comboPrice, totalLimit, endTime } = req.body;

    const parsedComboPrice = Number(comboPrice);
    const parsedTotalLimit = Math.floor(Number(totalLimit));
    if (
      !isNonEmptyString(name) ||
      !Array.isArray(products) ||
      products.length === 0 ||
      !Number.isFinite(parsedComboPrice) || parsedComboPrice < 0 ||
      !Number.isFinite(parsedTotalLimit) || parsedTotalLimit < 1 ||
      !endTime
    ) {
      res.status(400).json({ success: false, message: 'Please provide all required valid fields' });
      return;
    }

    for (const prodId of products) {
      if (!Types.ObjectId.isValid(prodId)) {
        res.status(400).json({ success: false, message: `Invalid Product ID: ${prodId}` });
        return;
      }
      const prodExists = await Product.findById(prodId);
      if (!prodExists) {
        res.status(404).json({ success: false, message: `Product not found: ${prodId}` });
        return;
      }
    }

    const comboDeal = await ComboDeal.create({
      name: name.trim(),
      products,
      comboPrice: parsedComboPrice,
      totalLimit: parsedTotalLimit,
      endTime: new Date(endTime),
      isActive: true
    });

    res.status(201).json({ success: true, message: 'Combo deal created successfully!', comboDeal });
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Promo operation failed') });
  }
};

export const getComboDeals = async (req: Request, res: Response): Promise<void> => {
  try {
    const combos = await ComboDeal.find({
      isActive: true,
      endTime: { $gt: new Date() }
    }).populate('products');

    res.status(200).json({
      success: true,
      combos
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Promo operation failed') });
  }
};

export const accessComboDeal = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const userId = req.user?._id;

    if (!userId) {
      res.status(401).json({ success: false, message: 'User not authenticated' });
      return;
    }

    if (!Types.ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: 'Invalid Combo Deal ID' });
      return;
    }

    const comboDeal = await ComboDeal.findById(id);
    if (!comboDeal || !comboDeal.isActive) {
      res.status(404).json({ success: false, message: 'Combo Deal not found or inactive' });
      return;
    }

    if (new Date() > comboDeal.endTime) {
      res.status(400).json({ success: false, message: 'Combo Deal has expired' });
      return;
    }

    if (comboDeal.timesAccessed >= comboDeal.totalLimit) {
      res.status(400).json({ success: false, message: 'Combo Deal access limit reached' });
      return;
    }

    const alreadyAccessed = comboDeal.accessedUsers.includes(userId as Types.ObjectId);
    if (alreadyAccessed) {
      res.status(400).json({ success: false, message: 'You have already accessed/claimed this Combo Deal' });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Combo deal validated successfully!',
      comboDeal
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Promo operation failed') });
  }
};

export const purchaseGiftCard = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.user?._id;
    const { amount, recipientEmail, paymentId } = req.body;

    if (!userId) {
      res.status(401).json({ success: false, message: 'User not authenticated' });
      return;
    }

    const value = Number(amount);
    if (!Number.isFinite(value) || value < 1 || value > 100000) {
      res.status(400).json({ success: false, message: 'Please provide a valid gift card purchase amount between ₹1 and ₹1,00,000' });
      return;
    }

    if (recipientEmail !== undefined && recipientEmail !== '' && !isValidEmail(recipientEmail)) {
      res.status(400).json({ success: false, message: 'Please provide a valid recipient email address' });
      return;
    }

    let cleanPaymentId: string | undefined;
    if (req.user?.role !== 'admin') {
      if (!isNonEmptyString(paymentId)) {
        res.status(400).json({ success: false, message: 'Payment verification ID is required to purchase a gift card' });
        return;
      }

      cleanPaymentId = paymentId.trim();
      const [existingGiftCard, existingOrder] = await Promise.all([
        GiftCard.findOne({ paymentId: cleanPaymentId }),
        Order.findOne({ paymentId: cleanPaymentId }),
      ]);
      if (existingGiftCard || existingOrder) {
        logSecurityEvent('PAYMENT_REPLAY_ATTEMPT', { userId: String(userId), endpoint: 'purchaseGiftCard' });
        res.status(400).json({ success: false, message: 'This payment ID has already been used' });
        return;
      }

      try {
        const paymentDetails = await razorpayInstance.payments.fetch(cleanPaymentId);
        if (paymentDetails.status !== 'captured' && paymentDetails.status !== 'authorized') {
          res.status(400).json({ success: false, message: `Payment verification failed. Status: ${paymentDetails.status}` });
          return;
        }
        if (paymentDetails.currency && paymentDetails.currency !== 'INR') {
          res.status(400).json({ success: false, message: 'Payment currency mismatch. Only INR is accepted.' });
          return;
        }
        const expectedPaise = Math.round(value * 100);
        if (Math.abs(Number(paymentDetails.amount) - expectedPaise) > 1) {
          logSecurityEvent('PAYMENT_AMOUNT_MISMATCH', { userId: String(userId), expectedPaise, paidPaise: Number(paymentDetails.amount) });
          res.status(400).json({ success: false, message: 'Payment amount does not match gift card value' });
          return;
        }
      } catch {
        res.status(400).json({ success: false, message: 'Payment verification failed: Invalid payment ID' });
        return;
      }
    }

    const part1 = crypto.randomBytes(2).toString('hex').toUpperCase();
    const part2 = crypto.randomBytes(2).toString('hex').toUpperCase();
    const code = `GIFT-${part1}-${part2}`;

    const expiryDate = new Date();
    expiryDate.setFullYear(expiryDate.getFullYear() + 1); 

    const giftCard = await GiftCard.create({
      code,
      originalValue: value,
      balance: value,
      owner: userId,
      recipientEmail: recipientEmail ? recipientEmail.trim().toLowerCase() : undefined,
      expiryDate,
      isActive: true,
      paymentId: cleanPaymentId
    });

    const user = await User.findById(userId);

    if (user) {
      await EmailService.sendGiftCardPurchase(user, giftCard);
    }

    res.status(201).json({
      success: true,
      message: 'Gift Card purchased successfully! Code details sent to email.',
      giftCard
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Promo operation failed') });
  }
};

export const redeemGiftCard = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.user?._id;
    const { code } = req.body;

    if (!userId) {
      res.status(401).json({ success: false, message: 'User not authenticated' });
      return;
    }

    if (!isNonEmptyString(code)) {
      res.status(400).json({ success: false, message: 'Please enter a valid Gift Card code' });
      return;
    }

    const cleanCode = code.trim().toUpperCase();
    const now = new Date();
    const giftCard = await GiftCard.findOneAndUpdate(
      {
        code: cleanCode,
        isActive: true,
        balance: { $gt: 0 },
        $or: [{ expiryDate: { $exists: false } }, { expiryDate: null }, { expiryDate: { $gt: now } }],
      },
      {
        $set: {
          balance: 0,
          isActive: false,
          owner: new Types.ObjectId(userId.toString()),
          redeemedToWallet: true,
        },
      },
      { new: false }
    );

    if (!giftCard) {
      const existing = await GiftCard.findOne({ code: cleanCode });
      if (!existing) {
        res.status(404).json({ success: false, message: 'Gift Card not found' });
        return;
      }
      if (existing.expiryDate && now > existing.expiryDate) {
        res.status(400).json({ success: false, message: 'This Gift Card has expired' });
        return;
      }
      res.status(400).json({ success: false, message: 'This Gift Card is inactive or has zero balance' });
      return;
    }

    const giftAmount = giftCard.balance;
    const user = await User.findByIdAndUpdate(
      userId,
      { $inc: { walletBalance: giftAmount } },
      { new: true }
    );
    if (!user) {
      // Revert gift card claim if user missing
      await GiftCard.updateOne({ _id: giftCard._id }, { $set: { balance: giftAmount, isActive: true, redeemedToWallet: false, owner: giftCard.owner } });
      res.status(404).json({ success: false, message: 'User not found' });
      return;
    }

    await Transaction.create({
      user: userId,
      type: 'Credit',
      amount: giftAmount,
      description: `Redeemed Gift Card ${giftCard.code} to Wallet`
    });

    await EmailService.sendGiftCardRedeem(user, giftCard);

    res.status(200).json({
      success: true,
      message: `Gift card redeemed successfully! ₹${giftAmount.toFixed(2)} added to your wallet.`,
      walletBalance: user.walletBalance
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Promo operation failed') });
  }
};

export const getMyGiftCards = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.user?._id;

    if (!userId) {
      res.status(401).json({ success: false, message: 'User not authenticated' });
      return;
    }

    const cards = await GiftCard.find({ owner: userId }).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      giftCards: cards
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Promo operation failed') });
  }
};

export const getAllGiftCards = async (req: Request, res: Response): Promise<void> => {
  try {
    if (req.user?.role !== 'admin') {
      res.status(403).json({ success: false, message: 'Access denied. Admin only.' });
      return;
    }

    const cards = await GiftCard.find().populate('owner', 'name email').sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      giftCards: cards
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Promo operation failed') });
  }
};

export const adminRedeemGiftCard = async (req: Request, res: Response): Promise<void> => {
  try {
    if (req.user?.role !== 'admin') {
      res.status(403).json({ success: false, message: 'Access denied. Admin only.' });
      return;
    }

    const { code } = req.body;

    if (!isNonEmptyString(code)) {
      res.status(400).json({ success: false, message: 'Please enter a valid Gift Card code' });
      return;
    }

    const cleanCode = code.trim().toUpperCase();
    const giftCard = await GiftCard.findOne({ code: cleanCode });

    if (!giftCard) {
      res.status(404).json({ success: false, message: 'Gift Card not found' });
      return;
    }

    if (!giftCard.isActive || giftCard.balance <= 0) {
      res.status(400).json({ success: false, message: 'This Gift Card is inactive or has zero balance' });
      return;
    }

    const now = new Date();
    if (giftCard.expiryDate && now > giftCard.expiryDate) {
      res.status(400).json({ success: false, message: 'This Gift Card has expired' });
      return;
    }

    let recipientUser: any = null;

    if (giftCard.recipientEmail) {
      recipientUser = await User.findOne({ email: giftCard.recipientEmail.toLowerCase() });
      if (!recipientUser) {
        res.status(404).json({
          success: false,
          message: `Recipient user (${giftCard.recipientEmail}) is not registered yet. They must sign up first to receive this wallet credit.`
        });
        return;
      }
    } else {
      recipientUser = await User.findById(giftCard.owner);
      if (!recipientUser) {
        res.status(404).json({ success: false, message: 'Owner user not found' });
        return;
      }
    }

    const claimed = await GiftCard.findOneAndUpdate(
      { _id: giftCard._id, isActive: true, balance: { $gt: 0 } },
      {
        $set: {
          balance: 0,
          isActive: false,
          owner: recipientUser._id as Types.ObjectId,
          redeemedToWallet: true,
        },
      },
      { new: false }
    );
    if (!claimed) {
      res.status(400).json({ success: false, message: 'This Gift Card has already been redeemed' });
      return;
    }

    const giftAmount = claimed.balance;
    const updatedRecipient = await User.findByIdAndUpdate(
      recipientUser._id,
      { $inc: { walletBalance: giftAmount } },
      { new: true }
    );

    await Transaction.create({
      user: recipientUser._id,
      type: 'Credit',
      amount: giftAmount,
      description: `Redeemed Gift Card ${claimed.code} to Wallet (Processed by Admin)`
    });

    await EmailService.sendGiftCardRedeem(updatedRecipient || recipientUser, claimed);

    res.status(200).json({
      success: true,
      message: `Gift card redeemed successfully! ₹${giftAmount.toFixed(2)} added to ${recipientUser.name}'s wallet.`,
      walletBalance: updatedRecipient?.walletBalance ?? recipientUser.walletBalance
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Promo operation failed') });
  }
};

export const getGiftCardByCode = async (req: Request, res: Response): Promise<void> => {
  try {
    const { code } = req.params;
    if (!isNonEmptyString(code)) {
      res.status(400).json({ success: false, message: 'Please enter a valid Gift Card code' });
      return;
    }

    const giftCard = await GiftCard.findOne({ code: code.trim().toUpperCase() });
    if (!giftCard) {
      res.status(404).json({ success: false, message: 'Gift Card not found' });
      return;
    }

    const publicGiftCard = {
      code: giftCard.code,
      originalValue: giftCard.originalValue,
      balance: giftCard.balance,
      isActive: giftCard.isActive,
      expiryDate: giftCard.expiryDate,
    };

    if (!giftCard.isActive || giftCard.balance <= 0) {
      res.status(200).json({ success: false, message: 'Gift Card is inactive or has zero balance', giftCard: publicGiftCard });
      return;
    }

    if (giftCard.expiryDate && new Date() > giftCard.expiryDate) {
      res.status(200).json({ success: false, message: 'Gift Card has expired', giftCard: publicGiftCard });
      return;
    }

    res.status(200).json({
      success: true,
      giftCard: publicGiftCard
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Promo operation failed') });
  }
};

export const getCouponByCode = async (req: Request, res: Response): Promise<void> => {
  try {
    const { code } = req.params;
    if (!isNonEmptyString(code)) {
      res.status(400).json({ success: false, message: 'Please enter a valid coupon code' });
      return;
    }

    const coupon = await Coupon.findOne({ code: code.trim().toUpperCase(), isActive: true });
    if (!coupon) {
      res.status(404).json({ success: false, message: 'Coupon code not found' });
      return;
    }

    if (coupon.expiryDate && new Date() > coupon.expiryDate) {
      res.status(200).json({ success: false, message: 'Coupon code has expired', coupon });
      return;
    }

    res.status(200).json({
      success: true,
      coupon
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Promo operation failed') });
  }
};

export const getActiveCoupons = async (req: Request, res: Response): Promise<void> => {
  try {
    const activeCoupons = await Coupon.find({
      isActive: true,
      expiryDate: { $gt: new Date() }
    }).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      coupons: activeCoupons
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Promo operation failed') });
  }
};

export const adminGetCoupons = async (req: Request, res: Response): Promise<void> => {
  try {
    if (req.user?.role !== 'admin') {
      res.status(403).json({ success: false, message: 'Access denied. Admin only.' });
      return;
    }
    const coupons = await Coupon.find().sort({ createdAt: -1 });
    res.status(200).json({ success: true, coupons });
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Promo operation failed') });
  }
};

export const adminDeleteCoupon = async (req: Request, res: Response): Promise<void> => {
  try {
    if (req.user?.role !== 'admin') {
      res.status(403).json({ success: false, message: 'Access denied. Admin only.' });
      return;
    }
    const { id } = req.params;
    if (!Types.ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: 'Invalid coupon ID' });
      return;
    }
    const coupon = await Coupon.findByIdAndDelete(id);
    if (!coupon) {
      res.status(404).json({ success: false, message: 'Coupon not found' });
      return;
    }
    res.status(200).json({ success: true, message: 'Coupon deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Promo operation failed') });
  }
};

export const adminGetDiscounts = async (req: Request, res: Response): Promise<void> => {
  try {
    if (req.user?.role !== 'admin') {
      res.status(403).json({ success: false, message: 'Access denied. Admin only.' });
      return;
    }
    const discounts = await Discount.find().sort({ createdAt: -1 });
    res.status(200).json({ success: true, discounts });
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Promo operation failed') });
  }
};

export const adminDeleteDiscount = async (req: Request, res: Response): Promise<void> => {
  try {
    if (req.user?.role !== 'admin') {
      res.status(403).json({ success: false, message: 'Access denied. Admin only.' });
      return;
    }
    const { id } = req.params;
    if (!Types.ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: 'Invalid discount ID' });
      return;
    }
    const discount = await Discount.findByIdAndDelete(id);
    if (!discount) {
      res.status(404).json({ success: false, message: 'Discount not found' });
      return;
    }
    res.status(200).json({ success: true, message: 'Discount deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Promo operation failed') });
  }
};

export const getMyTransactions = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.user?._id;
    if (!userId) {
      res.status(401).json({ success: false, message: 'User not authenticated' });
      return;
    }

    const transactions = await Transaction.find({ user: userId }).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      transactions
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Promo operation failed') });
  }
};

