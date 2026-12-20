import { Request, Response } from 'express';
import User from '../Models/Users';
import Order from '../Models/Orders';
import sendToken from '../Utils/jwt';
import EmailService from '../Utils/EmailService';
import AdminNotification from '../Models/AdminNotification';
import { Types } from 'mongoose';
import WithdrawalRequest from '../Models/WithdrawalRequest';
import DeliveryReview from '../Models/DeliveryReview';
import { createUserSession, clearUserSession } from '../Utils/sessionHelper';
import { getPublicErrorMessage, isNonEmptyString, isValidEmail } from '../Utils/security';

export const deliveryRegister = async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, email, password } = req.body;

    if (!isNonEmptyString(name) || !isValidEmail(email) || !isNonEmptyString(password)) {
      res.status(400).json({ success: false, message: 'Please enter valid name, email, and password' });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ success: false, message: 'Password must be between 6 and 128 characters' });
      return;
    }

    const existingUser = await User.findOne({ email: email.trim().toLowerCase() });
    if (existingUser) {
      res.status(400).json({ success: false, message: 'Account with this email already exists' });
      return;
    }

    const user = await User.create({
      name,
      email,
      password,
      role: 'delivery_executive',
      deliveryStatus: 'Pending',
      isAvailable: true
    });

    await AdminNotification.create({
      type: 'new_user',
      title: 'New Delivery Partner Registered',
      message: `${name} has applied as a Delivery Executive and is waiting for approval!`,
      userId: user._id,
      userName: name,
      userEmail: email,
      isRead: false,
    });

    await EmailService.sendDERegistrationPending(user);

    res.status(201).json({
      success: true,
      message: 'Registration successful! Waiting for admin approval.',
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        deliveryStatus: user.deliveryStatus
      }
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Delivery operation failed') });
  }
};

export const deliveryLogin = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password, rememberMe } = req.body;

    if (!isValidEmail(email) || !isNonEmptyString(password)) {
      res.status(400).json({ success: false, message: 'Please enter valid email and password' });
      return;
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+password');
    if (!user || user.role !== 'delivery_executive') {
      res.status(401).json({ success: false, message: 'Invalid credentials or you are not a delivery partner' });
      return;
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      res.status(401).json({ success: false, message: 'Invalid credentials' });
      return;
    }

    if (user.deliveryStatus === 'Rejected') {
      res.status(403).json({
        success: false,
        message: 'Your application has been rejected by the administrator.'
      });
      return;
    }

    if (user.deliveryStatus === 'Pending') {
      const token = user.getJwtToken();
      await createUserSession(user._id as any, req, res, rememberMe);

      const isSecure = req.secure || req.headers['x-forwarded-proto'] === 'https';
      const secure = process.env.NODE_ENV === 'production' || !!isSecure;
      const cookieOptions: any = {
        httpOnly: true,
        secure,
        sameSite: secure ? 'none' : 'lax',
      };
      if (rememberMe) {
        const cookieExpireDays = Math.min(365, Math.max(1, Number(process.env.COOKIE_EXPIRE) || 7));
        cookieOptions.expires = new Date(Date.now() + cookieExpireDays * 24 * 60 * 60 * 1000);
      }

      res
        .status(200)
        .cookie('token', token, cookieOptions)
        .json({
          success: true,
          approved: false,
          message: 'Login successful, but waiting for admin approval to perform operations.',
          user: {
            _id: user._id,
            name: user.name,
            email: user.email,
            role: user.role,
            deliveryStatus: user.deliveryStatus,
          }
        });
      return;
    }

    await createUserSession(user._id as any, req, res, rememberMe);
    sendToken(user, 200, res, rememberMe);
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Delivery operation failed') });
  }
};

export const getAvailableOrders = async (req: Request, res: Response): Promise<void> => {
  try {
    if (req.user?.role !== 'delivery_executive' || req.user?.deliveryStatus !== 'Approved') {
      res.status(403).json({ success: false, message: 'Access denied. You must be an approved Delivery Partner.' });
      return;
    }

    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
    const expiredOrders = await Order.find({
      deliveryStatus: 'Pending',
      deliveryExecutive: null,
      createdAt: { $lt: oneHourAgo }
    }).populate('user', 'name email');

    for (const order of expiredOrders) {
      order.deliveryStatus = 'Cancelled';
      (order as any).cancellationReason = 'Order expired: No delivery partner accepted within 1 hour deadline';
      await order.save();

      await EmailService.sendOrderStatusUpdate(order, 'Cancelled').catch((err: any) => {
        console.error('Failed to send order cancellation email on timeout:', err);
      });
    }

    const orders = await Order.find({
      deliveryStatus: 'Pending',
      deliveryExecutive: null,
      createdAt: { $gte: oneHourAgo }
    }).populate('user', 'name email shippingAddress');

    res.status(200).json({
      success: true,
      orders
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Delivery operation failed') });
  }
};

export const getMyAcceptedOrders = async (req: Request, res: Response): Promise<void> => {
  try {
    if (req.user?.role !== 'delivery_executive' || req.user?.deliveryStatus !== 'Approved') {
      res.status(403).json({ success: false, message: 'Access denied. You must be an approved Delivery Partner.' });
      return;
    }

    const orders = await Order.find({
      deliveryExecutive: req.user._id
    }).populate('user', 'name email shippingAddress');

    res.status(200).json({
      success: true,
      orders
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Delivery operation failed') });
  }
};

export const acceptOrder = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    if (req.user?.role !== 'delivery_executive' || req.user?.deliveryStatus !== 'Approved') {
      res.status(403).json({ success: false, message: 'Access denied. You must be an approved Delivery Partner.' });
      return;
    }

    if (!Types.ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: 'Invalid order ID' });
      return;
    }

    const order = await Order.findOneAndUpdate(
      { _id: id, deliveryStatus: 'Pending', deliveryExecutive: null },
      { $set: { deliveryExecutive: req.user._id as Types.ObjectId, deliveryStatus: 'Accepted' } },
      { new: true }
    );
    if (!order) {
      const existing = await Order.findById(id);
      if (!existing) {
        res.status(404).json({ success: false, message: 'Order not found' });
        return;
      }
      res.status(400).json({ success: false, message: 'Order is already accepted or processed.' });
      return;
    }

    const populatedOrder = await Order.findById(order._id).populate('user', 'name email');

    await EmailService.sendOrderStatusUpdate(populatedOrder, 'Accepted').catch((err: any) => {
      console.error('Failed to send Accepted status update email:', err);
    });

    res.status(200).json({
      success: true,
      message: 'Order accepted successfully!',
      order: populatedOrder
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Delivery operation failed') });
  }
};

export const deliverOrder = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    if (req.user?.role !== 'delivery_executive' || req.user?.deliveryStatus !== 'Approved') {
      res.status(403).json({ success: false, message: 'Access denied. You must be an approved Delivery Partner.' });
      return;
    }

    if (!Types.ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: 'Invalid order ID' });
      return;
    }

    const order = await Order.findById(id);
    if (!order) {
      res.status(404).json({ success: false, message: 'Order not found' });
      return;
    }

    if (String(order.deliveryExecutive) !== String(req.user._id)) {
      res.status(403).json({ success: false, message: 'You are not authorized to deliver this order' });
      return;
    }

    if (order.deliveryStatus !== 'Shipped' && order.deliveryStatus !== 'Out for Delivery') {
      res.status(400).json({ success: false, message: 'Order is not in shipped or out-for-delivery status.' });
      return;
    }

    order.deliveryStatus = 'Delivered';
    await order.save();

    const populatedOrder = await Order.findById(order._id).populate('user', 'name email');

    await EmailService.sendOrderStatusUpdate(populatedOrder, 'Delivered').catch((err: any) => {
      console.error('Failed to send Delivered status update email:', err);
    });

    res.status(200).json({
      success: true,
      message: 'Order marked as Delivered successfully!',
      order: populatedOrder
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Delivery operation failed') });
  }
};

export const updateOrderStatus = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (req.user?.role !== 'delivery_executive' || req.user?.deliveryStatus !== 'Approved') {
      res.status(403).json({ success: false, message: 'Access denied. You must be an approved Delivery Partner.' });
      return;
    }

    if (!Types.ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: 'Invalid order ID' });
      return;
    }

    const order = await Order.findById(id);
    if (!order) {
      res.status(404).json({ success: false, message: 'Order not found' });
      return;
    }

    if (String(order.deliveryExecutive) !== String(req.user._id)) {
      res.status(403).json({ success: false, message: 'You are not authorized to manage this order' });
      return;
    }

    const validTransitions: Record<string, string[]> = {
      Accepted: ['Preparing', 'Pickup', 'Out for Delivery', 'Delivered'],
      Preparing: ['Pickup', 'Out for Delivery', 'Delivered'],
      Pickup: ['Out for Delivery', 'Delivered'],
      'Out for Delivery': ['Delivered'],
      Shipped: ['Out for Delivery', 'Delivered'],
    };
    const validStatuses = ['Accepted', 'Preparing', 'Pickup', 'Out for Delivery', 'Delivered'];
    if (!validStatuses.includes(status)) {
      res.status(400).json({ success: false, message: `Invalid status: ${status}. Must be one of ${validStatuses.join(', ')}` });
      return;
    }
    const allowedNext = validTransitions[order.deliveryStatus] || [];
    if (order.deliveryStatus !== status && !allowedNext.includes(status)) {
      res.status(400).json({ success: false, message: `Cannot transition order from ${order.deliveryStatus} to ${status}` });
      return;
    }

    if (status === 'Delivered' && order.paymentMethod === 'cod') {
      const { confirmCodCollected } = req.body;
      if (!confirmCodCollected) {
        res.status(400).json({
          success: false,
          codRequired: true,
          message: 'Cash collection confirmation is required to deliver Cash on Delivery orders.'
        });
        return;
      }
    }

    if (status === 'Delivered') {
    }

    order.deliveryStatus = status;
    await order.save();

    const populatedOrder = await Order.findById(order._id).populate('user', 'name email');

    await EmailService.sendOrderStatusUpdate(populatedOrder, status).catch((err: any) => {
      console.error(`Failed to send status update email for ${status}:`, err);
    });

    res.status(200).json({
      success: true,
      message: `Order status updated to ${status} successfully!`,
      order: populatedOrder
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Delivery operation failed') });
  }
};

export const adminGetDeliveryExecutives = async (req: Request, res: Response): Promise<void> => {
  try {
    if (req.user?.role !== 'admin') {
      res.status(403).json({ success: false, message: 'Access denied. Admin only.' });
      return;
    }

    const executives = await User.find({ role: 'delivery_executive' });

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);

    const executivesWithStats = [];
    for (const exec of executives) {
      const dailyOrderCount = await Order.countDocuments({
        deliveryExecutive: exec._id,
        deliveryStatus: 'Delivered',
        updatedAt: { $gte: startOfToday, $lte: endOfToday }
      });

      let performance = 'Low';
      if (dailyOrderCount >= 5) {
        performance = 'High';
      } else if (dailyOrderCount >= 2) {
        performance = 'Medium';
      }

      const allReviews = await DeliveryReview.find({ deliveryExecutive: exec._id });
      const allCount = allReviews.length;
      const allRateSum = allReviews.reduce((sum, item) => sum + item.rating, 0);
      const overallRate = allCount > 0 ? Number((allRateSum / allCount).toFixed(1)) : 0;

      const complaintCount = await DeliveryReview.countDocuments({ deliveryExecutive: exec._id, rating: { $lt: 3 } });

      if (!exec.rating || exec.rating.rate !== overallRate || exec.rating.count !== complaintCount) {
        exec.rating = {
          rate: overallRate,
          count: complaintCount
        };
        await exec.save();
      }

      executivesWithStats.push({
        ...exec.toObject(),
        rating: {
          rate: overallRate,
          count: complaintCount
        },
        dailyOrderCount,
        performance
      });
    }

    res.status(200).json({
      success: true,
      executives: executivesWithStats
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Delivery operation failed') });
  }
};

export const adminUpdateDEStatus = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { status } = req.body; 

    if (req.user?.role !== 'admin') {
      res.status(403).json({ success: false, message: 'Access denied. Admin only.' });
      return;
    }

    if (!['Approved', 'Rejected'].includes(status)) {
      res.status(400).json({ success: false, message: 'Invalid status. Must be Approved or Rejected' });
      return;
    }

    if (!Types.ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: 'Invalid delivery partner ID' });
      return;
    }

    const executive = await User.findById(id);
    if (!executive || executive.role !== 'delivery_executive') {
      res.status(404).json({ success: false, message: 'Delivery Partner not found' });
      return;
    }

    executive.deliveryStatus = status;
    await executive.save();

    await EmailService.sendDEStatusUpdate(executive, status);

    res.status(200).json({
      success: true,
      message: `Delivery Partner has been successfully ${status}!`,
      executive: {
        _id: executive._id,
        name: executive.name,
        email: executive.email,
        role: executive.role,
        deliveryStatus: executive.deliveryStatus,
      }
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Delivery operation failed') });
  }
};

export const requestWithdrawal = async (req: Request, res: Response): Promise<void> => {
  try {
    const { amount, paymentDetails } = req.body;

    if (req.user?.role !== 'delivery_executive' || req.user?.deliveryStatus !== 'Approved') {
      res.status(403).json({ success: false, message: 'Access denied. Only approved partners can request withdrawals.' });
      return;
    }

    const parsedAmount = Number(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount < 100 || !isNonEmptyString(paymentDetails)) {
      res.status(400).json({ success: false, message: 'Please provide withdrawal amount (minimum ₹100) and bank account details.' });
      return;
    }

    const executive = await User.findById(req.user._id);
    if (!executive) {
      res.status(404).json({ success: false, message: 'Delivery partner profile not found.' });
      return;
    }

    const completedOrdersCount = await Order.countDocuments({
      deliveryExecutive: req.user._id,
      deliveryStatus: 'Delivered'
    });
    const lifetimeEarnings = completedOrdersCount * 30;

    const activeWithdrawals = await WithdrawalRequest.find({
      deliveryExecutive: req.user._id,
      status: { $ne: 'Rejected' }
    });
    const totalWithdrawnOrPending = activeWithdrawals.reduce((sum, w) => sum + (w.amount || 0), 0);

    const withdrawableBalance = Math.max(0, lifetimeEarnings - totalWithdrawnOrPending);

    if (withdrawableBalance < parsedAmount) {
      res.status(400).json({ success: false, message: `Insufficient earnings balance. Available balance: ₹${withdrawableBalance.toFixed(2)}` });
      return;
    }

    const request = await WithdrawalRequest.create({
      deliveryExecutive: req.user._id as Types.ObjectId,
      amount: parsedAmount,
      paymentDetails: paymentDetails.trim().slice(0, 500),
      status: 'Pending',
    });

    res.status(201).json({
      success: true,
      message: 'Withdrawal request submitted successfully!',
      request,
      walletBalance: withdrawableBalance - parsedAmount
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Delivery operation failed') });
  }
};

export const getMyWithdrawals = async (req: Request, res: Response): Promise<void> => {
  try {
    if (req.user?.role !== 'delivery_executive' || req.user?.deliveryStatus !== 'Approved') {
      res.status(403).json({ success: false, message: 'Access denied.' });
      return;
    }

    const requests = await WithdrawalRequest.find({ deliveryExecutive: req.user._id }).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      requests
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Delivery operation failed') });
  }
};

export const adminGetWithdrawalRequests = async (req: Request, res: Response): Promise<void> => {
  try {
    if (req.user?.role !== 'admin') {
      res.status(403).json({ success: false, message: 'Access denied. Admin only.' });
      return;
    }

    const requests = await WithdrawalRequest.find({})
      .populate('deliveryExecutive', 'name email')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      requests
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Delivery operation failed') });
  }
};

export const adminUpdateWithdrawalStatus = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { status, adminNotes } = req.body; 

    if (req.user?.role !== 'admin') {
      res.status(403).json({ success: false, message: 'Access denied. Admin only.' });
      return;
    }

    if (!['Approved', 'Rejected'].includes(status)) {
      res.status(400).json({ success: false, message: 'Invalid status. Must be Approved or Rejected' });
      return;
    }

    if (!Types.ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: 'Invalid withdrawal request ID' });
      return;
    }

    const request = await WithdrawalRequest.findOneAndUpdate(
      { _id: id, status: 'Pending' },
      {
        $set: {
          status,
          adminNotes: typeof adminNotes === 'string' ? adminNotes.trim().slice(0, 500) : '',
          processedDate: new Date(),
        },
      },
      { new: true }
    );
    if (!request) {
      const existing = await WithdrawalRequest.findById(id);
      if (!existing) {
        res.status(404).json({ success: false, message: 'Withdrawal request not found' });
        return;
      }
      res.status(400).json({ success: false, message: `Request has already been processed and is currently: ${existing.status}` });
      return;
    }

    if (status === 'Rejected') {
      const executive = await User.findById(request.deliveryExecutive);
      if (executive && executive.role !== 'delivery_executive') {
        executive.walletBalance = (executive.walletBalance || 0) + request.amount;
        await executive.save();
      }
    }

    res.status(200).json({
      success: true,
      message: `Withdrawal request successfully ${status}!`,
      request
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Delivery operation failed') });
  }
};
