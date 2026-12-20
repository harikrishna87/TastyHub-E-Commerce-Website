import { Request, Response, NextFunction } from 'express';
import admin from "../Utils/firebaseAdmin";
import Notification from '../Models/Notification';
import Order from '../Models/Orders';
import Cart from '../Models/Cart_Items';
import User from '../Models/Users';
import Coupon from '../Models/Coupon';
import GiftCard from '../Models/GiftCard';
import Transaction from '../Models/Transaction';
import ComboDeal from '../Models/ComboDeal';
import ProductReview from '../Models/ProductReview';
import DeliveryReview from '../Models/DeliveryReview';
import { OrderDeliveryStatus, IOrderPopulated, IOrder } from '../Types';
import mongoose, { Types } from 'mongoose';
import Razorpay from 'razorpay';
import EmailService from '../Utils/EmailService';
import AdminNotification from '../Models/AdminNotification';
import SystemSettings from '../Models/SystemSettings';
import Product from '../Models/Products';
import Discount from '../Models/Discount';
import { getPublicErrorMessage, isNonEmptyString, logSecurityEvent, sanitizeShippingAddress } from '../Utils/security';

const razorpayInstance = new Razorpay({
  key_id: process.env.RAZORPAY_API_KEY!,
  key_secret: process.env.RAZORPAY_SECRET_KEY!,
});

const createOrder = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user?._id;
    if (!userId) {
      return res.status(401).json({ success: false, message: 'User not authenticated' });
    }

    const { couponCode, giftCardCode, useWallet = false, paymentMethod = 'cod', paymentId, comboId } = req.body;

    if (couponCode !== undefined && couponCode !== null && typeof couponCode !== 'string') {
      return res.status(400).json({ success: false, message: 'Invalid coupon code format' });
    }
    if (giftCardCode !== undefined && giftCardCode !== null && typeof giftCardCode !== 'string') {
      return res.status(400).json({ success: false, message: 'Invalid gift card code format' });
    }
    if (!['cod', 'online', 'wallet', 'gift_card'].includes(paymentMethod)) {
      return res.status(400).json({ success: false, message: 'Invalid payment method' });
    }

    const shippingAddress = sanitizeShippingAddress(req.body.shippingAddress);
    if (!shippingAddress || !isNonEmptyString(shippingAddress.fullName) || !isNonEmptyString(shippingAddress.phone) || !isNonEmptyString(shippingAddress.addressLine1)) {
      return res.status(400).json({
        success: false,
        message: 'Shipping address is required to create an order'
      });
    }


    const cart = await Cart.findOne({ user: userId });
    if (!cart || cart.items.length === 0) {
      return res.status(400).json({ success: false, message: 'Cart is empty. Cannot create order.' });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const [catalogProducts, activeDiscounts] = await Promise.all([
      Product.find({}).lean(),
      Discount.find({ isActive: true }).lean(),
    ]);
    const productByTitle = new Map<string, any>();
    for (const p of catalogProducts) {
      if (p.title) productByTitle.set(String(p.title).toLowerCase().trim(), p);
    }
    const getServerPrice = (product: any): number => {
      let maxDiscount = 0;
      const prodTitle = String(product.title || '').toLowerCase();
      const prodCategory = String(product.category || '').toLowerCase();
      for (const discount of activeDiscounts) {
        const targetVal = String(discount?.targetValue || '').toLowerCase();
        if (discount?.targetType === 'product' && targetVal && targetVal === prodTitle) {
          maxDiscount = Math.max(maxDiscount, discount.discountPercentage || 0);
        } else if (discount?.targetType === 'category' && targetVal && targetVal === prodCategory) {
          maxDiscount = Math.max(maxDiscount, discount.discountPercentage || 0);
        }
      }
      return maxDiscount > 0 ? Number((product.price * (1 - maxDiscount / 100)).toFixed(2)) : Number(product.price);
    };
    let verifiedItemsUpdated = false;
    for (const item of cart.items) {
      const qty = Math.floor(Number(item.quantity));
      if (!Number.isFinite(qty) || qty < 1 || qty > 50) {
        return res.status(400).json({ success: false, message: `Invalid quantity for item ${item.name}` });
      }
      const catalogMatch = productByTitle.get(String(item.name || '').toLowerCase().trim());
      if (catalogMatch) {
        const authPrice = getServerPrice(catalogMatch);
        if (item.discount_price !== authPrice || item.original_price !== catalogMatch.price) {
          item.original_price = catalogMatch.price;
          item.discount_price = authPrice;
          verifiedItemsUpdated = true;
        }
      } else {
        return res.status(400).json({ success: false, message: `Product "${item.name}" is no longer available in the catalog` });
      }
    }
    if (verifiedItemsUpdated) {
      await cart.save();
    }

    let baseTotal = cart.items.reduce((sum, item) => sum + item.discount_price * item.quantity, 0);
    let comboDealObj = null;

    if (comboId) {
      if (!Types.ObjectId.isValid(comboId)) {
        return res.status(400).json({ success: false, message: 'Invalid Combo Deal ID' });
      }
      comboDealObj = await ComboDeal.findById(comboId);
      if (!comboDealObj || !comboDealObj.isActive) {
        return res.status(404).json({ success: false, message: 'Combo Deal not found or inactive' });
      }
      if (new Date() > comboDealObj.endTime) {
        return res.status(400).json({ success: false, message: 'Combo Deal has expired' });
      }
      if (comboDealObj.timesAccessed >= comboDealObj.totalLimit) {
        return res.status(400).json({ success: false, message: 'Combo Deal access limit reached' });
      }
      const alreadyClaimed = comboDealObj.accessedUsers.includes(userId as any);
      if (alreadyClaimed) {
        return res.status(400).json({ success: false, message: 'You have already claimed this Combo Deal' });
      }

      baseTotal = comboDealObj.comboPrice;
    }


    let deliveryFee = 0;
    if (!comboId) {
      let settings = await SystemSettings.findOne();
      if (!settings) {
        settings = await SystemSettings.create({});
      }
      const minAmountForFreeDelivery = settings.freeDeliveryMinAmount ?? 500;
      const flatFee = settings.flatDeliveryFee ?? 40;

      if (baseTotal < minAmountForFreeDelivery) {
        deliveryFee = flatFee;
      }
    }

    let finalAmount = baseTotal + deliveryFee;
    let appliedCouponDiscount = 0;
    let appliedGiftCardDeduction = 0;
    let reminderMessage = '';


    let couponObj = null;
    if (couponCode) {
      couponObj = await Coupon.findOne({ code: couponCode.toUpperCase(), isActive: true, expiryDate: { $gt: new Date() } });
      if (couponObj) {
        if (baseTotal >= couponObj.minOrderAmount) {
          if (couponObj.discountType === 'percentage') {
            const safePct = Math.min(100, Math.max(0, Number(couponObj.discountValue) || 0));
            appliedCouponDiscount = Number(((baseTotal * safePct) / 100).toFixed(2));
          } else {
            appliedCouponDiscount = Math.max(0, Number(couponObj.discountValue) || 0);
          }
          finalAmount = Math.max(0, finalAmount - appliedCouponDiscount);
        }
      }
    }


    let giftCardObj = null;
    if (giftCardCode) {
      giftCardObj = await GiftCard.findOne({ code: giftCardCode.toUpperCase(), isActive: true, expiryDate: { $gt: new Date() } });
      if (giftCardObj && giftCardObj.balance > 0) {
        if (giftCardObj.balance > finalAmount) {
          appliedGiftCardDeduction = finalAmount;
          finalAmount = 0;
        } else if (giftCardObj.balance === finalAmount) {
          appliedGiftCardDeduction = finalAmount;
          finalAmount = 0;
          reminderMessage = 'Your Gift Card has been fully consumed!';
        } else {
          appliedGiftCardDeduction = giftCardObj.balance;
          finalAmount = Number((finalAmount - giftCardObj.balance).toFixed(2));
        }
      }
    }


    let appliedWalletDeduction = 0;
    if (useWallet && finalAmount > 0) {
      const walletBal = user.walletBalance || 0;
      if (walletBal > 0) {
        if (walletBal >= finalAmount) {
          appliedWalletDeduction = finalAmount;
          finalAmount = 0;
        } else {
          appliedWalletDeduction = walletBal;
          finalAmount = Number((finalAmount - walletBal).toFixed(2));
        }
      }
    }


    if (paymentMethod === 'online' && finalAmount > 0) {
      if (!isNonEmptyString(paymentId)) {
        return res.status(400).json({ success: false, message: 'Payment ID is required for online payments' });
      }
      const cleanPaymentId = paymentId.trim();
      const [existingOrderWithPayment, existingGiftCardWithPayment] = await Promise.all([
        Order.findOne({ paymentId: cleanPaymentId }),
        GiftCard.findOne({ paymentId: cleanPaymentId }),
      ]);
      if (existingOrderWithPayment || existingGiftCardWithPayment) {
        logSecurityEvent('PAYMENT_REPLAY_ATTEMPT', { userId: String(userId), endpoint: 'createOrder' });
        return res.status(400).json({ success: false, message: 'This payment ID has already been used' });
      }
      try {
        const paymentDetails = await razorpayInstance.payments.fetch(cleanPaymentId);
        if (paymentDetails.status !== 'captured' && paymentDetails.status !== 'authorized') {
          return res.status(400).json({
            success: false,
            message: `Payment verification failed. Razorpay status: ${paymentDetails.status}`
          });
        }
        if (paymentDetails.currency && paymentDetails.currency !== 'INR') {
          return res.status(400).json({
            success: false,
            message: 'Payment currency mismatch. Only INR is accepted.'
          });
        }
        const expectedPaise = Math.round(finalAmount * 100);
        if (Math.abs(Number(paymentDetails.amount) - expectedPaise) > 1) {
          logSecurityEvent('PAYMENT_AMOUNT_MISMATCH', { userId: String(userId), expectedPaise, paidPaise: Number(paymentDetails.amount) });
          return res.status(400).json({
            success: false,
            message: `Payment verification failed. Paid amount: ₹${Number(paymentDetails.amount) / 100}, Expected: ₹${finalAmount}`
          });
        }
      } catch (rzpErr: any) {
        console.error('Razorpay payment fetch error:', rzpErr);
        return res.status(400).json({
          success: false,
          message: 'Razorpay payment verification failed: Invalid Payment ID'
        });
      }
    }


    let resolvedPaymentMethod = paymentMethod;
    if (finalAmount === 0) {
      if (appliedWalletDeduction > 0) {
        resolvedPaymentMethod = 'wallet';
      } else if (appliedGiftCardDeduction > 0) {
        resolvedPaymentMethod = 'gift_card';
      }
    }


    const performCheckoutMutations = async (session?: mongoose.ClientSession) => {

      const dbUser = session ? await User.findById(userId).session(session) : await User.findById(userId);
      if (!dbUser) throw new Error('User not found during transaction');

      const dbCart = session ? await Cart.findOne({ user: userId }).session(session) : await Cart.findOne({ user: userId });
      if (!dbCart || dbCart.items.length === 0) throw new Error('Cart is empty during transaction');


      if (giftCardCode && appliedGiftCardDeduction > 0) {
        const updatedGiftCard = await GiftCard.findOneAndUpdate(
          {
            code: giftCardCode.toUpperCase(),
            isActive: true,
            balance: { $gte: appliedGiftCardDeduction },
          },
          { $inc: { balance: -appliedGiftCardDeduction } },
          { new: true, session }
        );
        if (!updatedGiftCard) {
          throw new Error('Gift card balance is no longer sufficient. Please retry checkout.');
        }
        if (updatedGiftCard.balance <= 0.009) {
          updatedGiftCard.balance = 0;
          updatedGiftCard.isActive = false;
          await updatedGiftCard.save({ session });
        }
      }


      if (useWallet && appliedWalletDeduction > 0) {
        const updatedUser = await User.findOneAndUpdate(
          { _id: userId, walletBalance: { $gte: appliedWalletDeduction } },
          { $inc: { walletBalance: -appliedWalletDeduction } },
          { new: true, session }
        );
        if (!updatedUser) {
          throw new Error('Insufficient wallet balance. Please retry checkout.');
        }
        dbUser.walletBalance = Number((updatedUser.walletBalance || 0).toFixed(2));

        const transactionRecord = new Transaction({
          user: userId,
          type: 'Debit',
          amount: appliedWalletDeduction,
          description: `Paid for Order using Wallet Balance`
        });
        await transactionRecord.save({ session });
      }


      if (comboId && comboDealObj) {
        const updatedCombo = await ComboDeal.findOneAndUpdate(
          {
            _id: comboId,
            isActive: true,
            timesAccessed: { $lt: comboDealObj.totalLimit },
            accessedUsers: { $ne: userId },
          },
          {
            $inc: { timesAccessed: 1 },
            $addToSet: { accessedUsers: userId },
          },
          { new: true, session }
        );
        if (!updatedCombo) {
          throw new Error('Combo deal is no longer available or already claimed.');
        }
      }


      const newOrder = new Order({
        user: userId,
        items: dbCart.items,
        totalAmount: finalAmount,
        deliveryStatus: 'Pending',
        shippingAddress: shippingAddress,
        paymentMethod: resolvedPaymentMethod,
        paymentId: paymentId || (resolvedPaymentMethod === 'gift_card' ? `GIFT-${Date.now()}` : (resolvedPaymentMethod === 'wallet' ? `WAL-${Date.now()}` : undefined)),
        walletDeduction: appliedWalletDeduction,
        giftCardDeduction: appliedGiftCardDeduction,
        giftCardCode: giftCardCode || undefined,
        isRefunded: false,
      });
      await newOrder.save({ session });


      const adminNotify = new AdminNotification({
        type: 'new_order',
        title: 'New Order Placed',
        message: `${dbUser.name} Placed an Order Worth ₹${finalAmount.toFixed(2)} (Coupon: -₹${appliedCouponDiscount.toFixed(2)}, GiftCard: -₹${appliedGiftCardDeduction.toFixed(2)}, Wallet: -₹${appliedWalletDeduction.toFixed(2)})`,
        userId: dbUser._id,
        orderId: newOrder._id,
        userName: dbUser.name,
        userEmail: dbUser.email,
        orderAmount: finalAmount,
        isRead: false,
      });
      await adminNotify.save({ session });


      dbCart.items = [];
      await dbCart.save({ session });

      return { newOrder, dbUser };
    };


    const checkoutWrapper = async () => {
      const session = await mongoose.startSession();
      try {
        session.startTransaction();
        const result = await performCheckoutMutations(session);
        await session.commitTransaction();
        return result;
      } catch (error: any) {
        if (session.inTransaction()) {
          await session.abortTransaction();
        }
        const isReplicaSetError = error.message && (
          error.message.includes('Transaction numbers are only allowed on a replica set') ||
          error.message.includes('sessions are not supported') ||
          error.code === 20
        );
        if (isReplicaSetError) {
          console.warn("⚠️ Standalone MongoDB detected. Retrying checkout operations without transaction session.");
          return await performCheckoutMutations();
        }
        throw error;
      } finally {
        session.endSession();
      }
    };

    const { newOrder, dbUser } = await checkoutWrapper();


    if (comboId && comboDealObj) {
      await EmailService.sendComboDealPurchase(dbUser, comboDealObj).catch((err: any) => {
        console.error('Failed to send combo deal purchase email:', err);
      });
    }

    const orderWithUser = {
      ...newOrder.toObject(),
      user: {
        _id: dbUser._id,
        name: dbUser.name,
        email: dbUser.email
      }
    };

    EmailService.sendOrderConfirmation(orderWithUser)
      .catch((error: any) => {
        console.error('Failed to send order confirmation email via Brevo:', error);
      });

    if (dbUser && dbUser.fcmTokens?.length) {
      const notification = {
        title: '🎉 Order Confirmed!',
        body: 'Restaurant is preparing your food with love.'
      };
      for (const token of dbUser.fcmTokens) {
        const message = {
          token,
          notification: { title: notification.title, body: notification.body },
          android: { priority: "high" as const, notification: { sound: "default", channelId: "tastyhub_channel" } },
          apns: { headers: { "apns-priority": "10" }, payload: { aps: { sound: "default" } } },
          webpush: { headers: { Urgency: "high" } },
          data: { type: "order_status", orderId: String(newOrder._id), status: "Pending" }
        };
        try {
          await admin.messaging().send(message);
          await Notification.create({
            user: dbUser._id,
            title: notification.title,
            body: notification.body,
            type: "order_status"
          });
        } catch (e) {
          const err = e as any;
          if (err?.errorInfo?.code === 'messaging/registration-token-not-registered') {
            await User.updateOne({ _id: dbUser._id }, { $pull: { fcmTokens: token } });
          }
        }
      }
    }

    res.status(201).json({
      success: true,
      message: reminderMessage || 'Order placed successfully!',
      appliedCouponDiscount,
      appliedGiftCardDeduction,
      appliedWalletDeduction,
      walletBalance: dbUser.walletBalance,
      order: newOrder,
    });

  } catch (error: any) {
    console.error('Error creating order:', error);
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Failed to process order request') });
  }
};

const getAllOrders = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const safeLimit = Math.min(1000, Math.max(1, Number(req.query.limit) || 500));
    const safeSkip = Math.max(0, Number(req.query.skip) || 0);
    const orders = await Order.find()
      .populate('user', 'name email image')
      .populate('deliveryExecutive', 'name email image rating')
      .sort({ createdAt: -1 })
      .limit(safeLimit)
      .skip(safeSkip);

    res.status(200).json({
      success: true,
      orders,
    });
  } catch (error: any) {
    console.error('Error fetching all orders:', error);
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Failed to process order request') });
  }
};

const getUserOrders = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user?._id;

    if (!userId) {
      return res.status(401).json({ success: false, message: 'User not authenticated' });
    }

    const orders = await Order.find({ user: userId })
      .populate('user', 'name email image')
      .populate('deliveryExecutive', 'name email image rating')
      .sort({ createdAt: -1 });


    const productReviews = await ProductReview.find({ user: userId });
    const deliveryReviews = await DeliveryReview.find({ user: userId });


    const productReviewsMap = new Map<string, number[]>();
    productReviews.forEach((r) => {
      if (r.order) {
        const orderIdStr = r.order.toString();
        if (!productReviewsMap.has(orderIdStr)) {
          productReviewsMap.set(orderIdStr, []);
        }
        productReviewsMap.get(orderIdStr)!.push(r.rating);
      }
    });


    const deliveryReviewsMap = new Map<string, number>();
    deliveryReviews.forEach((r) => {
      if (r.order) {
        deliveryReviewsMap.set(r.order.toString(), r.rating);
      }
    });

    const enrichedOrders = orders.map((order) => {
      const orderObj = order.toObject();
      const orderIdStr = (orderObj._id as any).toString();


      const productRatings = productReviewsMap.get(orderIdStr) || [];
      const avgProductRating = productRatings.length > 0
        ? Math.round(productRatings.reduce((sum, val) => sum + val, 0) / productRatings.length)
        : (orderObj.isProductRated ? 5 : 0); 


      const deliveryRating = deliveryReviewsMap.get(orderIdStr) || (orderObj.isDeliveryRated ? 5 : 0);

      return {
        ...orderObj,
        productRating: avgProductRating,
        deliveryRating: deliveryRating,
      };
    });

    res.status(200).json({
      success: true,
      orders: enrichedOrders,
    });
  } catch (error: any) {
    console.error('Error fetching user orders:', error);
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Failed to process order request') });
  }
};

const getOrderById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user?._id;
    const { id } = req.params;

    if (!userId) {
      return res.status(401).json({ success: false, message: 'User not authenticated' });
    }

    if (!Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid order ID format'
      });
    }

    const order = await Order.findById(id)
      .populate('user', 'name email image')
      .populate('deliveryExecutive', 'name email image rating') as IOrderPopulated | null;

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    const orderUserId = typeof order.user === 'object' && order.user._id
      ? order.user._id.toString()
      : order.user.toString();

    if (orderUserId !== userId.toString() && req.user?.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to view this order'
      });
    }

    res.status(200).json({
      success: true,
      order,
    });
  } catch (error: any) {
    console.error('Error fetching order by ID:', error);
    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: 'Invalid order ID format'
      });
    }

    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Failed to process order request') });
  }
};

const updateOrderStatus = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    console.log(`📦 Order status update request - OrderID: ${id}, New Status: ${status}`);

    if (!Types.ObjectId.isValid(id)) {
      console.log('❌ Invalid order ID format');
      return res.status(400).json({
        success: false,
        message: 'Invalid order ID format'
      });
    }

    if (!['Pending', 'Accepted', 'Preparing', 'Pickup', 'Out for Delivery', 'Shipped', 'Delivered', 'Cancelled'].includes(status)) {
      console.log('❌ Invalid delivery status');
      return res.status(400).json({ success: false, message: 'Invalid delivery status' });
    }

    const order = await Order.findById(id);
    if (!order) {
      console.log('❌ Order not found');
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    order.deliveryStatus = status as OrderDeliveryStatus;
    await order.save();
    console.log(`✅ Order ${id} status updated to: ${status}`);

    const user = await User.findById(order.user);

    if (user) {
      console.log(`👤 User found: ${user.email}`);


      const orderForEmail = {
        _id: order._id,
        user: {
          _id: user._id,
          name: user.name,
          email: user.email
        },
        items: order.items,
        totalAmount: order.totalAmount,
        deliveryStatus: order.deliveryStatus,
        shippingAddress: order.shippingAddress,
        paymentMethod: order.paymentMethod,
        paymentId: order.paymentId,
        createdAt: order.createdAt,
        updatedAt: order.updatedAt,
      };


      EmailService.sendOrderStatusUpdate(orderForEmail, status)
        .catch((error: any) => {
          console.error('❌ Failed to send order status update email via Brevo:', error);
        });

      if (user && user.fcmTokens?.length) {
        console.log(`📱 Sending notification to ${user.fcmTokens.length} device(s)`);

        const getOrderNotification = (status: string) => {
          const notifications: Record<string, { title: string; body: string }> = {
            'Pending': {
              title: '🎉 Order Confirmed!',
              body: 'Restaurant is preparing your food with love.'
            },
            'Shipped': {
              title: '🛵 Your food is on the way!',
              body: 'Delivery partner is heading towards you. Hang tight!'
            },
            'Delivered': {
              title: '✅ Order Delivered!',
              body: 'Enjoy your meal! Don\'t forget to rate us.'
            }
          };

          return notifications[status] || {
            title: '📦 Order Update',
            body: 'Your order status has been updated.'
          };
        };

        const notification = getOrderNotification(status);

        for (const token of user.fcmTokens) {
          const message = {
            token,
            notification: { title: notification.title, body: notification.body },
            android: { priority: "high" as const, notification: { sound: "default", channelId: "tastyhub_channel" } },
            apns: { headers: { "apns-priority": "10" }, payload: { aps: { sound: "default" } } },
            webpush: { headers: { Urgency: "high" } },
            data: { type: "order_status", orderId: String(order._id), status }
          };

          try {
            const response = await admin.messaging().send(message);
            console.log(`✅ Notification sent successfully - Response: ${response}`);
            await Notification.create({ user: user._id, title: notification.title, body: notification.body, type: "order_status" });
          } catch (e) {
            const err = e as any;
            console.error(`❌ Failed to send notification - Error: ${err.message}`);
            if (err?.errorInfo?.code === 'messaging/registration-token-not-registered') {
              console.log(`🗑️ Removing invalid token: ${token.substring(0, 20)}...`);
              await User.updateOne({ _id: user._id }, { $pull: { fcmTokens: token } });
            }
          }
        }
      } else {
        console.log('⚠️ No FCM tokens found for user');
      }
    } else {
      console.log('⚠️ User not found for order');
    }

    await order.populate([
      { path: 'user', select: 'name email image' },
      { path: 'deliveryExecutive', select: 'name email image rating' }
    ]);

    res.status(200).json({
      success: true,
      message: 'Order status updated successfully',
      order,
    });

  } catch (error: any) {
    console.error('❌ Error updating order status:', error);
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Failed to process order request') });
  }
};

const deleteOrder = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const userId = req.user?._id;

    if (!userId) {
      return res.status(401).json({ success: false, message: 'User not authenticated' });
    }

    if (!Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid order ID format'
      });
    }

    const order = await Order.findById(id);

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    const orderUserId = order.user.toString();
    if (orderUserId !== userId.toString() && req.user?.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to delete this order'
      });
    }

    await Order.findByIdAndDelete(id);

    res.status(200).json({
      success: true,
      message: 'Order deleted successfully'
    });
  } catch (error: any) {
    console.error('Error deleting order:', error);
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Failed to process order request') });
  }
};

const cancelOrder = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;
    const userId = req.user?._id;

    if (!userId) {
      return res.status(401).json({ success: false, message: 'User not authenticated' });
    }

    if (!Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid order ID format' });
    }

    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }


    if (order.user.toString() !== userId.toString() && req.user?.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'You are not authorized to cancel this order' });
    }


    const orderAgeMs = Date.now() - new Date(order.createdAt).getTime();
    const tenMinutesMs = 10 * 60 * 1000;
    if (orderAgeMs > tenMinutesMs && req.user?.role !== 'admin') {
      return res.status(400).json({
        success: false,
        message: 'Cancellation window (10 minutes) has expired. You can no longer cancel this order.'
      });
    }

    if (order.deliveryStatus === 'Delivered') {
      return res.status(400).json({ success: false, message: 'Delivered orders cannot be cancelled.' });
    }

    if (order.deliveryStatus === 'Cancelled') {
      return res.status(400).json({ success: false, message: 'Order is already cancelled.' });
    }


    order.deliveryStatus = 'Cancelled';
    order.cancellationReason = reason || 'Cancelled by customer';
    await order.save();


    const populatedOrder = await Order.findById(order._id).populate('user', 'name email');
    if (populatedOrder) {
      await EmailService.sendOrderStatusUpdate(populatedOrder, 'Cancelled').catch((err: any) => {
        console.error('Failed to send cancellation email:', err);
      });
    }

    res.status(200).json({
      success: true,
      message: 'Order cancelled successfully',
      order
    });
  } catch (error: any) {
    console.error('Error cancelling order:', error);
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Failed to process order request') });
  }
};

const initiateRefund = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    if (!Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid order ID format' });
    }

    const order: any = await Order.findOneAndUpdate(
      { _id: id, deliveryStatus: 'Cancelled', isRefunded: false },
      { $set: { isRefunded: true, deliveryStatus: 'Refunded' } },
      { new: true }
    );
    if (!order) {
      const existing = await Order.findById(id);
      if (!existing) {
        return res.status(404).json({ success: false, message: 'Order not found' });
      }
      if (existing.deliveryStatus !== 'Cancelled') {
        return res.status(400).json({ success: false, message: 'Refunds can only be initiated for Cancelled orders.' });
      }
      return res.status(400).json({ success: false, message: 'Refund has already been completed for this order.' });
    }

    const user = await User.findById(order.user);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User associated with order not found' });
    }

    let refundedToWallet = 0;
    let refundedToGiftCard = 0;


    if (order.walletDeduction && order.walletDeduction > 0) {
      user.walletBalance = Number(((user.walletBalance || 0) + order.walletDeduction).toFixed(2));
      refundedToWallet += order.walletDeduction;


      const transactionRecord = new Transaction({
        user: user._id,
        type: 'Credit',
        amount: order.walletDeduction,
        description: `Wallet Refund for Cancelled Order #${order._id.toString().substring(0, 10)}`
      });
      await transactionRecord.save();
    }


    if (order.giftCardCode && order.giftCardDeduction && order.giftCardDeduction > 0) {
      const giftCard = await GiftCard.findOne({ code: order.giftCardCode.toUpperCase() });
      if (giftCard) {
        giftCard.balance = Number(((giftCard.balance || 0) + order.giftCardDeduction).toFixed(2));
        giftCard.isActive = true;
        await giftCard.save();
        refundedToGiftCard += order.giftCardDeduction;
      } else {

        user.walletBalance = Number(((user.walletBalance || 0) + order.giftCardDeduction).toFixed(2));
        refundedToWallet += order.giftCardDeduction;

        const transactionRecord = new Transaction({
          user: user._id,
          type: 'Credit',
          amount: order.giftCardDeduction,
          description: `Gift Card Fallback Wallet Refund for Cancelled Order #${order._id.toString().substring(0, 10)}`
        });
        await transactionRecord.save();
      }
    }


    await user.save();


    order.isRefunded = true;
    order.deliveryStatus = 'Refunded';
    order.refundDetails = `Refunded ₹${refundedToWallet.toFixed(2)} to Wallet and ₹${refundedToGiftCard.toFixed(2)} to Gift Card.`;
    await order.save();


    const adminNotify = new AdminNotification({
      type: 'refund_initiated',
      title: 'Order Refund Completed',
      message: `Refunded ₹${refundedToWallet.toFixed(2)} (Wallet) & ₹${refundedToGiftCard.toFixed(2)} (GiftCard) for Cancelled Order #${order._id.toString().substring(0, 10)} to ${user.name}`,
      userId: user._id,
      orderId: order._id,
      userName: user.name,
      userEmail: user.email,
      orderAmount: order.totalAmount,
      isRead: false,
    });
    await adminNotify.save();


    const populatedOrder = await Order.findById(order._id).populate('user', 'name email');
    if (populatedOrder) {
      EmailService.sendOrderStatusUpdate(populatedOrder, 'Refunded' as any).catch((err: any) => {
        console.error('Failed to send refund email:', err);
      });
    }

    res.status(200).json({
      success: true,
      message: 'Refund initiated and completed successfully',
      refundDetails: order.refundDetails,
      order
    });
  } catch (error: any) {
    console.error('Error initiating refund:', error);
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Failed to process order request') });
  }
};

const retryOrder = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user?._id;

    if (!userId) {
      return res.status(401).json({ success: false, message: 'User not authenticated' });
    }

    if (!Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid order ID format' });
    }

    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    if (order.user.toString() !== userId.toString() && req.user?.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'You are not authorized to update this order' });
    }

    if (order.deliveryStatus !== 'Pending') {
      return res.status(400).json({ success: false, message: 'Only pending orders that have not been accepted can be retried.' });
    }


    order.createdAt = new Date();
    await order.save();

    res.status(200).json({
      success: true,
      message: 'Searching for a new delivery partner. Resetting window.',
      order
    });
  } catch (error: any) {
    console.error('Error retrying order:', error);
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Failed to process order request') });
  }
};

export { createOrder, getAllOrders, getUserOrders, updateOrderStatus, getOrderById, deleteOrder, cancelOrder, initiateRefund, retryOrder };
