import { Request, Response } from 'express';
import { Types } from 'mongoose';
import ProductReview from '../Models/ProductReview';
import DeliveryReview from '../Models/DeliveryReview';
import Product from '../Models/Products';
import User from '../Models/Users';
import Order from '../Models/Orders';
import { getPublicErrorMessage, isNonEmptyString } from '../Utils/security';

export const createProductReview = async (req: Request, res: Response): Promise<void> => {
  try {
    const { productId } = req.params;
    const { rating, review, orderId } = req.body;
    const userId = req.user?._id;

    if (!userId) {
      res.status(401).json({ success: false, message: 'User not authenticated' });
      return;
    }

    const parsedRating = Number(rating);
    if (!Number.isInteger(parsedRating) || parsedRating < 1 || parsedRating > 5 || !isNonEmptyString(review) || review.trim().length > 2000 || !isNonEmptyString(orderId)) {
      res.status(400).json({ success: false, message: 'Please provide rating (1-5 integer), feedback text (max 2000 chars), and order reference ID' });
      return;
    }

    if (!Types.ObjectId.isValid(productId) || !Types.ObjectId.isValid(orderId)) {
      res.status(400).json({ success: false, message: 'Invalid product or order ID format' });
      return;
    }

    const productExists = await Product.findById(productId);
    if (!productExists) {
      res.status(404).json({ success: false, message: 'Product not found' });
      return;
    }

    const orderExists = await Order.findById(orderId);
    if (!orderExists) {
      res.status(404).json({ success: false, message: 'Order reference not found' });
      return;
    }

    if (orderExists.user.toString() !== userId.toString()) {
      res.status(403).json({ success: false, message: 'You are not authorized to review this order' });
      return;
    }

    const updatedReview = await ProductReview.findOneAndUpdate(
      { order: orderId, product: productId },
      { user: userId, rating: parsedRating, review: review.trim() },
      { new: true, upsert: true }
    );

    const reviews = await ProductReview.find({ product: productId });
    const count = reviews.length;
    const rateSum = reviews.reduce((sum, item) => sum + item.rating, 0);
    const averageRate = count > 0 ? Number((rateSum / count).toFixed(1)) : 0;

    productExists.rating = {
      rate: averageRate,
      count: count,
    };
    await productExists.save();

    await Order.findByIdAndUpdate(orderId, { isProductRated: true });

    res.status(200).json({
      success: true,
      message: 'Product review submitted successfully!',
      review: updatedReview,
      productRating: productExists.rating
    });
  } catch (error: any) {
    if (error.code === 11000) {
      res.status(400).json({ success: false, message: 'You have already submitted a rating for this product in this order.' });
      return;
    }
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Review operation failed') });
  }
};

export const getProductReviews = async (req: Request, res: Response): Promise<void> => {
  try {
    const { productId } = req.params;

    if (!Types.ObjectId.isValid(productId)) {
      res.status(400).json({ success: false, message: 'Invalid product ID format' });
      return;
    }

    const reviews = await ProductReview.find({ product: productId })
      .populate('user', 'name image')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      reviews,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Review operation failed') });
  }
};

export const createDeliveryReview = async (req: Request, res: Response): Promise<void> => {
  try {
    const { deliveryExecutiveId } = req.params;
    const { rating, feedback, orderId } = req.body;
    const userId = req.user?._id;

    if (!userId) {
      res.status(401).json({ success: false, message: 'User not authenticated' });
      return;
    }

    const parsedRating = Number(rating);
    if (!Number.isInteger(parsedRating) || parsedRating < 1 || parsedRating > 5 || !isNonEmptyString(orderId)) {
      res.status(400).json({ success: false, message: 'Please provide a valid rating (1-5 integer) and order reference ID' });
      return;
    }
    if (feedback !== undefined && feedback !== null && (typeof feedback !== 'string' || feedback.length > 2000)) {
      res.status(400).json({ success: false, message: 'Feedback must be a string under 2000 characters' });
      return;
    }

    if (!Types.ObjectId.isValid(deliveryExecutiveId) || !Types.ObjectId.isValid(orderId)) {
      res.status(400).json({ success: false, message: 'Invalid executive or order ID format' });
      return;
    }

    const executive = await User.findOne({ _id: deliveryExecutiveId, role: 'delivery_executive' });
    if (!executive) {
      res.status(404).json({ success: false, message: 'Delivery partner not found' });
      return;
    }

    const order = await Order.findById(orderId);
    if (!order) {
      res.status(404).json({ success: false, message: 'Order reference not found' });
      return;
    }

    if (order.user.toString() !== userId.toString()) {
      res.status(403).json({ success: false, message: 'You are not authorized to review this order' });
      return;
    }

    if (order.deliveryExecutive && String(order.deliveryExecutive) !== String(deliveryExecutiveId)) {
      res.status(400).json({ success: false, message: 'Delivery partner does not match this order' });
      return;
    }

    const isComplaint = parsedRating < 3;

    let finalFeedback = typeof feedback === 'string' ? feedback.trim() : '';
    if (!finalFeedback) {
      switch (parsedRating) {
        case 5:
          finalFeedback = "Excellent service! Timely, professional, and very friendly delivery partner.";
          break;
        case 4:
          finalFeedback = "Good delivery service. Timely and polite.";
          break;
        case 3:
          finalFeedback = "Average delivery service. Delivery partner was alright.";
          break;
        case 2:
          finalFeedback = "Below average service. Delivery was delayed.";
          break;
        case 1:
          finalFeedback = "Very poor delivery experience. Package handled poorly or severe delays.";
          break;
        default:
          finalFeedback = "No feedback text provided.";
          break;
      }
    }

    const updatedReview = await DeliveryReview.findOneAndUpdate(
      { order: orderId },
      { deliveryExecutive: deliveryExecutiveId, user: userId, rating: parsedRating, feedback: finalFeedback, isComplaint },
      { new: true, upsert: true }
    );

    const allReviews = await DeliveryReview.find({ deliveryExecutive: deliveryExecutiveId });
    const allCount = allReviews.length;
    const allRateSum = allReviews.reduce((sum, item) => sum + item.rating, 0);
    const overallRate = allCount > 0 ? Number((allRateSum / allCount).toFixed(1)) : 0;

    const complaintCount = await DeliveryReview.countDocuments({ deliveryExecutive: deliveryExecutiveId, rating: { $lt: 3 } });

    executive.rating = {
      rate: overallRate,
      count: complaintCount,
    };
    await executive.save();

    await Order.findByIdAndUpdate(orderId, { isDeliveryRated: true });

    res.status(200).json({
      success: true,
      message: isComplaint 
        ? 'Feedback logged. Sorry for the inconvenience, your complaint has been forwarded to the administrator.'
        : 'Thank you! Your feedback has been shared with the delivery partner.',
      review: updatedReview,
      executiveRating: executive.rating
    });
  } catch (error: any) {
    if (error.code === 11000) {
      res.status(400).json({ success: false, message: 'You have already submitted feedback for this delivery.' });
      return;
    }
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Review operation failed') });
  }
};

export const adminGetDeliveryReviews = async (req: Request, res: Response): Promise<void> => {
  try {
    if (req.user?.role !== 'admin') {
      res.status(403).json({ success: false, message: 'Access denied. Administrator only.' });
      return;
    }

    const reviews = await DeliveryReview.find()
      .populate('deliveryExecutive', 'name email image rating')
      .populate('user', 'name email image')
      .populate({
        path: 'order',
        select: '_id totalAmount deliveryStatus items createdAt'
      })
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      reviews,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Review operation failed') });
  }
};
