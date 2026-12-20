import mongoose, { Schema } from 'mongoose';
import { IOrder, IOrderItem, IShippingAddress } from '../Types';

const OrderItemSchema: Schema = new Schema<IOrderItem>({
  name: { type: String, required: true },
  image: { type: String, required: true },
  original_price: { type: Number, required: true },
  discount_price: { type: Number, required: true },
  quantity: { type: Number, required: true },
  category: { type: String, required: true },
}, { _id: false });

const ShippingAddressSchema: Schema = new Schema<IShippingAddress>({
  fullName: { type: String },
  phone: { type: String },
  addressLine1: { type: String },
  addressLine2: { type: String },
  city: { type: String },
  state: { type: String },
  postalCode: { type: String },
  country: { type: String },
}, { _id: false });

const OrderSchema: Schema = new Schema<IOrder>({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  items: {
    type: [OrderItemSchema],
    required: true,
  },
  totalAmount: {
    type: Number,
    required: true,
    min: [0, 'Total amount cannot be negative'],
  },
  deliveryStatus: {
    type: String,
    enum: ['Pending', 'Accepted', 'Preparing', 'Pickup', 'Out for Delivery', 'Delivered', 'Shipped', 'Cancelled', 'Refunded'],
    default: 'Pending',
  },
  cancellationReason: {
    type: String,
    required: false,
  },
  deliveryExecutive: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: false,
  },
  shippingAddress: {
    type: ShippingAddressSchema,
    required: false,
  },
  paymentMethod: {
    type: String,
    default: 'cod',
  },
  paymentId: {
    type: String,
    unique: true,
    sparse: true,
    trim: true,
  },
  isProductRated: {
    type: Boolean,
    default: false,
  },
  isDeliveryRated: {
    type: Boolean,
    default: false,
  },
  walletDeduction: {
    type: Number,
    default: 0,
    min: [0, 'Wallet deduction cannot be negative'],
  },
  giftCardDeduction: {
    type: Number,
    default: 0,
    min: [0, 'Gift card deduction cannot be negative'],
  },
  giftCardCode: {
    type: String,
  },
  isRefunded: {
    type: Boolean,
    default: false,
  },
  refundDetails: {
    type: String,
  },
}, { timestamps: true });

const Order = mongoose.model<IOrder>('Order', OrderSchema);
export default Order;