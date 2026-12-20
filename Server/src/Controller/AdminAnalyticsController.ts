import { Request, Response } from 'express';
import Order from '../Models/Orders';
import User from '../Models/Users';
import Product from '../Models/Products';
import Restaurant from '../Models/Restaurant';
import Coupon from '../Models/Coupon';
import ComboDeal from '../Models/ComboDeal';
import GiftCard from '../Models/GiftCard';
import Discount from '../Models/Discount';
import OfferBanner from '../Models/OfferBanner';
import ProductReview from '../Models/ProductReview';
import DeliveryReview from '../Models/DeliveryReview';
import Inquiry from '../Models/Inquiry';
import Transaction from '../Models/Transaction';
import WithdrawalRequest from '../Models/WithdrawalRequest';
import FAQ from '../Models/FAQ';
import Favorites from '../Models/Favorites';
import Cart from '../Models/Cart_Items';
import { getPublicErrorMessage } from '../Utils/security';

const normalizePaymentMethod = (method?: string): string => {
  const m = (method || 'cod').toLowerCase().trim();
  if (m.includes('razorpay')) return 'Razorpay';
  if (m.includes('stripe')) return 'Stripe';
  if (m.includes('wallet')) return 'Wallet';
  if (m.includes('gift')) return 'Gift Card';
  if (m.includes('upi')) return 'UPI';
  if (m.includes('card')) return 'Card';
  if (m.includes('online')) return 'Online';
  if (m === 'cod' || m.includes('cash')) return 'Cash on Delivery';
  return method ? method.charAt(0).toUpperCase() + method.slice(1) : 'Cash on Delivery';
};

export const getAdminAnalytics = async (req: Request, res: Response): Promise<void> => {
  try {
    const [
      orders,
      users,
      products,
      restaurants,
      coupons,
      comboDeals,
      giftCards,
      discounts,
      offerBanners,
      productReviews,
      deliveryReviews,
      inquiries,
      transactions,
      withdrawals,
      faqCount,
      favoritesCount,
      cartCount,
    ] = await Promise.all([
      Order.find().populate('user', 'name email image phone walletBalance createdAt isActive').sort({ createdAt: -1 }).lean(),
      User.find().select('-password -fcmTokens').lean(),
      Product.find().lean(),
      Restaurant.find().lean(),
      Coupon.find().lean(),
      ComboDeal.find().lean(),
      GiftCard.find().lean(),
      Discount.find().lean(),
      OfferBanner.find().lean(),
      ProductReview.find().lean(),
      DeliveryReview.find().lean(),
      Inquiry.find().lean(),
      Transaction.find().sort({ createdAt: -1 }).lean(),
      WithdrawalRequest.find().lean(),
      FAQ.countDocuments(),
      Favorites.countDocuments(),
      Cart.countDocuments(),
    ]);

    const now = new Date();
    const sevenDaysAgo = new Date(now);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const thirtyDaysAgo = new Date(now);
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const totalOrders = orders.length;
    const totalRevenue = orders.reduce((sum, o: any) => sum + (Number(o.totalAmount) || 0), 0);
    const deliveredOrders = orders.filter((o: any) => o.deliveryStatus === 'Delivered');
    const deliveredRevenue = deliveredOrders.reduce((sum, o: any) => sum + (Number(o.totalAmount) || 0), 0);
    const cancelledOrders = orders.filter((o: any) => o.deliveryStatus === 'Cancelled');
    const refundedOrders = orders.filter((o: any) => o.deliveryStatus === 'Refunded' || o.isRefunded);
    const refundedAmount = refundedOrders.reduce((sum, o: any) => sum + (Number(o.totalAmount) || 0), 0);

    const statusCounts: Record<string, number> = {
      Pending: 0,
      Accepted: 0,
      Preparing: 0,
      Pickup: 0,
      'Out for Delivery': 0,
      Shipped: 0,
      Delivered: 0,
      Cancelled: 0,
      Refunded: 0,
    };

    const paymentMap: Record<string, { method: string; count: number; revenue: number }> = {};
    const orderValueBuckets = [
      { label: '< ₹250', min: 0, max: 250, count: 0, revenue: 0 },
      { label: '₹250–499', min: 250, max: 500, count: 0, revenue: 0 },
      { label: '₹500–999', min: 500, max: 1000, count: 0, revenue: 0 },
      { label: '₹1,000–1,999', min: 1000, max: 2000, count: 0, revenue: 0 },
      { label: '₹2,000+', min: 2000, max: Infinity, count: 0, revenue: 0 },
    ];
    const categorySalesMap: Record<string, { category: string; units: number; revenue: number; orderIds: Set<string> }> = Object.create(null);
    const topProductMap: Record<string, { name: string; category: string; units: number; revenue: number; image: string }> = Object.create(null);
    const cityMap: Record<string, { city: string; orders: number; revenue: number }> = Object.create(null);
    const customerOrderMap: Record<string, { _id: string; name: string; email: string; image?: string; orderCount: number; totalSpent: number; lastOrderDate: string }> = Object.create(null);
    const dayLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const dayOfWeekActivity = dayLabels.map((day) => ({ day, orders: 0, revenue: 0 }));
    const hourlyActivity = Array.from({ length: 24 }, (_, hour) => ({
      hour,
      label: `${hour.toString().padStart(2, '0')}:00`,
      orders: 0,
      revenue: 0,
    }));

    let recent7DayRevenue = 0;
    let totalWalletDeduction = 0;
    let totalGiftCardDeduction = 0;
    const uniqueBuyerIds = new Set<string>();

    for (const order of orders as any[]) {
      const amount = Number(order.totalAmount) || 0;
      const status = order.deliveryStatus || 'Pending';
      if (statusCounts[status] !== undefined) {
        statusCounts[status] += 1;
      } else {
        statusCounts[status] = 1;
      }

      const orderDate = order.createdAt ? new Date(order.createdAt) : null;
      if (orderDate && !isNaN(orderDate.getTime())) {
        if (orderDate >= sevenDaysAgo) {
          recent7DayRevenue += amount;
        }

        const dayIdx = (orderDate.getDay() + 6) % 7;
        dayOfWeekActivity[dayIdx].orders += 1;
        dayOfWeekActivity[dayIdx].revenue += amount;

        const hr = orderDate.getHours();
        hourlyActivity[hr].orders += 1;
        hourlyActivity[hr].revenue += amount;
      }

      const pmLabel = normalizePaymentMethod(order.paymentMethod);
      if (!paymentMap[pmLabel]) {
        paymentMap[pmLabel] = { method: pmLabel, count: 0, revenue: 0 };
      }
      paymentMap[pmLabel].count += 1;
      paymentMap[pmLabel].revenue += amount;

      totalWalletDeduction += Number(order.walletDeduction) || 0;
      totalGiftCardDeduction += Number(order.giftCardDeduction) || 0;

      for (const bucket of orderValueBuckets) {
        if (amount >= bucket.min && amount < bucket.max) {
          bucket.count += 1;
          bucket.revenue += amount;
          break;
        }
      }

      const items = Array.isArray(order.items) ? order.items : [];
      for (const item of items) {
        const qty = Number(item.quantity) || 1;
        const unitPrice = Number(item.discount_price ?? item.original_price) || 0;
        const itemRev = unitPrice * qty;
        const cat = (item.category || 'Uncategorized').trim();
        const name = (item.name || 'Unnamed Dish').trim();

        if (!categorySalesMap[cat]) {
          categorySalesMap[cat] = { category: cat, units: 0, revenue: 0, orderIds: new Set() };
        }
        categorySalesMap[cat].units += qty;
        categorySalesMap[cat].revenue += itemRev;
        categorySalesMap[cat].orderIds.add(String(order._id));

        if (!topProductMap[name]) {
          topProductMap[name] = { name, category: cat, units: 0, revenue: 0, image: item.image || '' };
        }
        topProductMap[name].units += qty;
        topProductMap[name].revenue += itemRev;
      }

      const rawCity = order.shippingAddress?.city?.trim();
      if (rawCity) {
        const cityKey = rawCity.toLowerCase();
        const displayCity = rawCity.charAt(0).toUpperCase() + rawCity.slice(1);
        if (!cityMap[cityKey]) {
          cityMap[cityKey] = { city: displayCity, orders: 0, revenue: 0 };
        }
        cityMap[cityKey].orders += 1;
        cityMap[cityKey].revenue += amount;
      }

      const u = order.user;
      if (u && typeof u === 'object') {
        const idStr = String(u._id || '');
        if (idStr) uniqueBuyerIds.add(idStr);
        const email = u.email || idStr || 'unknown';
        if (!customerOrderMap[email]) {
          customerOrderMap[email] = {
            _id: idStr,
            name: u.name || 'Unknown',
            email: u.email || 'N/A',
            image: u.image || '',
            orderCount: 0,
            totalSpent: 0,
            lastOrderDate: order.createdAt ? new Date(order.createdAt).toISOString() : '',
          };
        }
        customerOrderMap[email].orderCount += 1;
        customerOrderMap[email].totalSpent += amount;
      } else if (u) {
        uniqueBuyerIds.add(String(u));
      }
    }

    const customerUsers = (users as any[]).filter((u) => u.role === 'user' || !u.role);
    const deliveryUsers = (users as any[]).filter((u) => u.role === 'delivery_executive');
    const approvedExecutives = deliveryUsers.filter((u) => u.deliveryStatus === 'Approved').length;
    const availableExecutives = deliveryUsers.filter((u) => u.deliveryStatus === 'Approved' && u.isAvailable).length;
    const totalWalletLiability = (users as any[]).reduce((sum, u) => sum + (Number(u.walletBalance) || 0), 0);
    const newUsersLast30Days = customerUsers.filter((u) => u.createdAt && new Date(u.createdAt) >= thirtyDaysAgo).length;

    const isSameDay = (a: Date, b: Date) =>
      a.getDate() === b.getDate() && a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear();

    const weeklyDates: Date[] = [];
    const weeklyLabels: string[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      weeklyDates.push(d);
      weeklyLabels.push(d.toLocaleDateString('en-US', { day: '2-digit', month: 'short' }));
    }
    const weeklyRevenue = Array(7).fill(0);
    const weeklyOrders = Array(7).fill(0);
    const weeklyCustomers = Array(7).fill(0);

    const d30Dates: Date[] = [];
    const d30Labels: string[] = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      d30Dates.push(d);
      d30Labels.push(d.toLocaleDateString('en-US', { day: '2-digit', month: 'short' }));
    }
    const d30Revenue = Array(30).fill(0);
    const d30Orders = Array(30).fill(0);
    const d30Customers = Array(30).fill(0);

    const monthDates: Date[] = [];
    const monthLabels: string[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      monthDates.push(d);
      monthLabels.push(d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }));
    }
    const monthlyRevenue = Array(6).fill(0);
    const monthlyOrders = Array(6).fill(0);
    const monthlyCustomers = Array(6).fill(0);
    const walletCreditsMonthly = Array(6).fill(0);
    const walletDebitsMonthly = Array(6).fill(0);

    const yearsSet = new Set<number>();
    (orders as any[]).forEach((o) => {
      if (o.createdAt) yearsSet.add(new Date(o.createdAt).getFullYear());
    });
    customerUsers.forEach((u) => {
      if (u.createdAt) yearsSet.add(new Date(u.createdAt).getFullYear());
    });
    const sortedYears = Array.from(yearsSet).sort((a, b) => a - b);
    if (sortedYears.length === 0) sortedYears.push(now.getFullYear());
    const yearlyRevenue = sortedYears.map(() => 0);
    const yearlyOrders = sortedYears.map(() => 0);
    const yearlyCustomers = sortedYears.map(() => 0);

    for (const o of orders as any[]) {
      if (!o.createdAt) continue;
      const dt = new Date(o.createdAt);
      const amt = Number(o.totalAmount) || 0;

      for (let i = 0; i < 7; i++) {
        if (isSameDay(dt, weeklyDates[i])) {
          weeklyRevenue[i] += amt;
          weeklyOrders[i] += 1;
          break;
        }
      }
      for (let i = 0; i < 30; i++) {
        if (isSameDay(dt, d30Dates[i])) {
          d30Revenue[i] += amt;
          d30Orders[i] += 1;
          break;
        }
      }
      for (let i = 0; i < 6; i++) {
        if (dt.getFullYear() === monthDates[i].getFullYear() && dt.getMonth() === monthDates[i].getMonth()) {
          monthlyRevenue[i] += amt;
          monthlyOrders[i] += 1;
          break;
        }
      }
      const yIdx = sortedYears.indexOf(dt.getFullYear());
      if (yIdx !== -1) {
        yearlyRevenue[yIdx] += amt;
        yearlyOrders[yIdx] += 1;
      }
    }

    for (const u of customerUsers) {
      if (!u.createdAt) continue;
      const dt = new Date(u.createdAt);
      for (let i = 0; i < 7; i++) {
        if (isSameDay(dt, weeklyDates[i])) {
          weeklyCustomers[i] += 1;
          break;
        }
      }
      for (let i = 0; i < 30; i++) {
        if (isSameDay(dt, d30Dates[i])) {
          d30Customers[i] += 1;
          break;
        }
      }
      for (let i = 0; i < 6; i++) {
        if (dt.getFullYear() === monthDates[i].getFullYear() && dt.getMonth() === monthDates[i].getMonth()) {
          monthlyCustomers[i] += 1;
          break;
        }
      }
      const yIdx = sortedYears.indexOf(dt.getFullYear());
      if (yIdx !== -1) yearlyCustomers[yIdx] += 1;
    }

    let totalWalletCredits = 0;
    let totalWalletDebits = 0;
    for (const tx of transactions as any[]) {
      const amt = Number(tx.amount) || 0;
      if (tx.type === 'Credit') totalWalletCredits += amt;
      else if (tx.type === 'Debit') totalWalletDebits += amt;

      if (tx.createdAt) {
        const dt = new Date(tx.createdAt);
        for (let i = 0; i < 6; i++) {
          if (dt.getFullYear() === monthDates[i].getFullYear() && dt.getMonth() === monthDates[i].getMonth()) {
            if (tx.type === 'Credit') walletCreditsMonthly[i] += amt;
            else if (tx.type === 'Debit') walletDebitsMonthly[i] += amt;
            break;
          }
        }
      }
    }

    const pendingWithdrawals = (withdrawals as any[]).filter((w) => w.status === 'Pending');
    const approvedWithdrawals = (withdrawals as any[]).filter((w) => w.status === 'Approved');
    const pendingWithdrawalsAmount = pendingWithdrawals.reduce((s, w) => s + (Number(w.amount) || 0), 0);
    const approvedWithdrawalsAmount = approvedWithdrawals.reduce((s, w) => s + (Number(w.amount) || 0), 0);

    const totalProducts = products.length;
    const avgProductPrice = totalProducts > 0
      ? (products as any[]).reduce((s, p) => s + (Number(p.price) || 0), 0) / totalProducts
      : 0;
    const avgProductRating = totalProducts > 0
      ? (products as any[]).reduce((s, p) => s + (Number(p.rating?.rate) || 0), 0) / totalProducts
      : 0;

    const catalogCatMap: Record<string, { category: string; productCount: number; totalPrice: number; totalRating: number }> = {};
    for (const p of products as any[]) {
      const cat = (p.category || 'Uncategorized').trim();
      if (!catalogCatMap[cat]) {
        catalogCatMap[cat] = { category: cat, productCount: 0, totalPrice: 0, totalRating: 0 };
      }
      catalogCatMap[cat].productCount += 1;
      catalogCatMap[cat].totalPrice += Number(p.price) || 0;
      catalogCatMap[cat].totalRating += Number(p.rating?.rate) || 0;
    }
    const catalogByCategory = Object.values(catalogCatMap)
      .map((c) => ({
        category: c.category,
        productCount: c.productCount,
        avgPrice: c.productCount > 0 ? Math.round(c.totalPrice / c.productCount) : 0,
        avgRating: c.productCount > 0 ? Number((c.totalRating / c.productCount).toFixed(2)) : 0,
      }))
      .sort((a, b) => b.productCount - a.productCount);

    const totalRestaurants = restaurants.length;
    const vegRestaurants = (restaurants as any[]).filter((r) => r.isVeg).length;
    const nonVegRestaurants = totalRestaurants - vegRestaurants;
    const avgRestaurantRating = totalRestaurants > 0
      ? (restaurants as any[]).reduce((s, r) => s + (Number(r.rating) || 0), 0) / totalRestaurants
      : 0;
    const restCatMap: Record<string, { category: string; count: number; totalRating: number }> = {};
    const cuisineMap: Record<string, number> = {};
    for (const r of restaurants as any[]) {
      const cat = (r.category || 'Other').trim();
      if (!restCatMap[cat]) restCatMap[cat] = { category: cat, count: 0, totalRating: 0 };
      restCatMap[cat].count += 1;
      restCatMap[cat].totalRating += Number(r.rating) || 0;
      const cuisines = Array.isArray(r.cuisines) ? r.cuisines : [];
      for (const c of cuisines) {
        const key = String(c).trim();
        if (key) cuisineMap[key] = (cuisineMap[key] || 0) + 1;
      }
    }

    const productRatingDist = [0, 0, 0, 0, 0];
    let prodReviewSum = 0;
    for (const r of productReviews as any[]) {
      const rt = Math.min(5, Math.max(1, Math.round(Number(r.rating) || 0)));
      productRatingDist[rt - 1] += 1;
      prodReviewSum += Number(r.rating) || 0;
    }
    const deliveryRatingDist = [0, 0, 0, 0, 0];
    let delivReviewSum = 0;
    let deliveryComplaints = 0;
    for (const r of deliveryReviews as any[]) {
      const rt = Math.min(5, Math.max(1, Math.round(Number(r.rating) || 0)));
      deliveryRatingDist[rt - 1] += 1;
      delivReviewSum += Number(r.rating) || 0;
      if (r.isComplaint) deliveryComplaints += 1;
    }

    const pendingInquiries = (inquiries as any[]).filter((i) => i.status === 'Pending').length;
    const repliedInquiries = (inquiries as any[]).filter((i) => i.status === 'Replied').length;
    const orderTypeMap: Record<string, number> = Object.create(null);
    const dietaryMap: Record<string, number> = Object.create(null);
    let totalInquiryGuests = 0;
    for (const inq of inquiries as any[]) {
      const ot = (inq.orderType || 'General').trim();
      orderTypeMap[ot] = (orderTypeMap[ot] || 0) + 1;
      const diet = (inq.dietaryRestrictions || 'None').trim();
      dietaryMap[diet] = (dietaryMap[diet] || 0) + 1;
      totalInquiryGuests += Number(inq.guestCount) || 0;
    }

    const couponsActive = (coupons as any[]).filter((c) => c.isActive && (!c.expiryDate || new Date(c.expiryDate) >= now)).length;
    const couponsExpired = coupons.length - couponsActive;
    const couponsPercent = (coupons as any[]).filter((c) => c.discountType === 'percentage').length;
    const couponsFixed = (coupons as any[]).filter((c) => c.discountType === 'fixed').length;
    const discountsActive = (discounts as any[]).filter((d) => d.isActive).length;
    const bannersActive = (offerBanners as any[]).filter((b) => b.isActive).length;
    const combosActive = (comboDeals as any[]).filter((c) => c.isActive).length;

    const totalGiftCardValue = (giftCards as any[]).reduce((s, g) => s + (Number(g.originalValue) || 0), 0);
    const remainingGiftCardBalance = (giftCards as any[]).reduce((s, g) => s + (Number(g.balance) || 0), 0);
    const activeGiftCards = (giftCards as any[]).filter((g) => g.isActive).length;
    const redeemedGiftCards = (giftCards as any[]).filter((g) => g.redeemedToWallet).length;

    res.status(200).json({
      success: true,
      generatedAt: now.toISOString(),
      overview: {
        totalOrders,
        totalRevenue,
        deliveredRevenue,
        avgOrderValue: totalOrders > 0 ? totalRevenue / totalOrders : 0,
        dailyAvgEarning: recent7DayRevenue / 7,
        recent7DayRevenue,
        deliveryRate: totalOrders > 0 ? Math.round((deliveredOrders.length / totalOrders) * 100) : 0,
        cancellationRate: totalOrders > 0 ? Math.round((cancelledOrders.length / totalOrders) * 100) : 0,
        refundedOrdersCount: refundedOrders.length,
        refundedAmount,
        totalRegisteredUsers: customerUsers.length,
        activeBuyers: uniqueBuyerIds.size,
        buyerConversionRate: customerUsers.length > 0 ? Math.round((uniqueBuyerIds.size / customerUsers.length) * 100) : 0,
        newUsersLast30Days,
        deliveryExecutives: deliveryUsers.length,
        approvedExecutives,
        availableExecutives,
        totalProducts,
        avgProductPrice,
        avgProductRating: Number(avgProductRating.toFixed(2)),
        totalRestaurants,
        vegRestaurants,
        nonVegRestaurants,
        avgRestaurantRating: Number(avgRestaurantRating.toFixed(2)),
        totalInquiries: inquiries.length,
        pendingInquiries,
        repliedInquiries,
        inquiryResponseRate: inquiries.length > 0 ? Math.round((repliedInquiries / inquiries.length) * 100) : 100,
        totalProductReviews: productReviews.length,
        avgProductReviewRating: productReviews.length > 0 ? Number((prodReviewSum / productReviews.length).toFixed(2)) : 0,
        totalDeliveryReviews: deliveryReviews.length,
        avgDeliveryReviewRating: deliveryReviews.length > 0 ? Number((delivReviewSum / deliveryReviews.length).toFixed(2)) : 0,
        deliveryComplaints,
        totalWalletLiability,
        totalWalletCredits,
        totalWalletDebits,
        totalWalletDeduction,
        totalGiftCardDeduction,
        pendingWithdrawalsCount: pendingWithdrawals.length,
        pendingWithdrawalsAmount,
        approvedWithdrawalsAmount,
        activeCouponsCount: couponsActive,
        activeDiscountsCount: discountsActive,
        activeCombosCount: combosActive,
        activeBannersCount: bannersActive,
        totalGiftCardValue,
        remainingGiftCardBalance,
        totalFaqsCount: faqCount,
        totalFavoritesCount: favoritesCount,
        totalCartDocs: cartCount,
      },
      statusCounts,
      timeSeries: {
        weekly: { labels: weeklyLabels, revenue: weeklyRevenue, orders: weeklyOrders, customers: weeklyCustomers },
        last30Days: { labels: d30Labels, revenue: d30Revenue, orders: d30Orders, customers: d30Customers },
        monthly: { labels: monthLabels, revenue: monthlyRevenue, orders: monthlyOrders, customers: monthlyCustomers },
        yearly: { labels: sortedYears.map(String), revenue: yearlyRevenue, orders: yearlyOrders, customers: yearlyCustomers },
        walletTrend: { labels: monthLabels, credits: walletCreditsMonthly, debits: walletDebitsMonthly },
      },
      paymentMethods: Object.values(paymentMap).sort((a, b) => b.revenue - a.revenue),
      orderValueBuckets: orderValueBuckets.map(({ label, count, revenue }) => ({ label, count, revenue })),
      categorySales: Object.values(categorySalesMap)
        .map((c) => ({ category: c.category, units: c.units, revenue: c.revenue, orderCount: c.orderIds.size }))
        .sort((a, b) => b.revenue - a.revenue),
      catalogByCategory,
      topProducts: Object.values(topProductMap).sort((a, b) => b.revenue - a.revenue).slice(0, 10),
      dayOfWeekActivity,
      hourlyActivity,
      reviews: {
        productRatingDist,
        deliveryRatingDist,
        deliveryComplaints,
        totalProductReviews: productReviews.length,
        totalDeliveryReviews: deliveryReviews.length,
      },
      restaurantStats: {
        vegCount: vegRestaurants,
        nonVegCount: nonVegRestaurants,
        byCategory: Object.values(restCatMap)
          .map((c) => ({ category: c.category, count: c.count, avgRating: c.count > 0 ? Number((c.totalRating / c.count).toFixed(2)) : 0 }))
          .sort((a, b) => b.count - a.count),
        topCuisines: Object.entries(cuisineMap)
          .map(([cuisine, count]) => ({ cuisine, count }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 8),
      },
      inquiryStats: {
        pending: pendingInquiries,
        replied: repliedInquiries,
        totalGuests: totalInquiryGuests,
        byOrderType: Object.entries(orderTypeMap).map(([type, count]) => ({ type, count })).sort((a, b) => b.count - a.count),
        byDietary: Object.entries(dietaryMap).map(([diet, count]) => ({ diet, count })).sort((a, b) => b.count - a.count),
      },
      promoStats: {
        couponsTotal: coupons.length,
        couponsActive,
        couponsExpired,
        couponsPercent,
        couponsFixed,
        discountsTotal: discounts.length,
        discountsActive,
        bannersTotal: offerBanners.length,
        bannersActive,
        combos: (comboDeals as any[]).map((c) => ({
          _id: c._id,
          name: c.name,
          comboPrice: c.comboPrice,
          totalLimit: c.totalLimit,
          timesAccessed: c.timesAccessed || 0,
          isActive: c.isActive,
          endTime: c.endTime,
        })),
        giftCards: {
          total: giftCards.length,
          active: activeGiftCards,
          redeemedToWallet: redeemedGiftCards,
          originalValue: totalGiftCardValue,
          remainingBalance: remainingGiftCardBalance,
        },
      },
      topCities: Object.values(cityMap).sort((a, b) => b.orders - a.orders).slice(0, 8),
      topCustomers: Object.values(customerOrderMap).sort((a, b) => b.totalSpent - a.totalSpent),
      latestTransactions: (orders as any[]).slice(0, 50),
      customersList: customerUsers,
      dbCollectionCounts: {
        orders: orders.length,
        users: users.length,
        products: products.length,
        restaurants: restaurants.length,
        coupons: coupons.length,
        comboDeals: comboDeals.length,
        giftCards: giftCards.length,
        discounts: discounts.length,
        offerBanners: offerBanners.length,
        productReviews: productReviews.length,
        deliveryReviews: deliveryReviews.length,
        inquiries: inquiries.length,
        transactions: transactions.length,
        withdrawals: withdrawals.length,
        faqs: faqCount,
        favorites: favoritesCount,
        carts: cartCount,
      },
    });
  } catch (err: any) {
    console.error('Error generating admin analytics:', err);
    res.status(500).json({
      success: false,
      message: getPublicErrorMessage(err, 'Failed to generate admin analytics'),
    });
  }
};
