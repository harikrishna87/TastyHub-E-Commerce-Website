import React, { useState, useEffect, useContext, useCallback, useMemo, useRef } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import { Chart } from 'primereact/chart';
import { Tag } from 'primereact/tag';
import { Button } from 'primereact/button';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { AuthContext } from '../../context/AuthContext';
import { AdminAnalyticsSkeleton } from '../../Components/Skeletons/PageSkeletons';
import { formatDate } from '../../utils/dateFormatter';
import { animateCardsFromTopLeft } from '../../utils/adminCardAnimations';

const THEME_PALETTE = [
  '#15803d', '#22c55e', '#3b82f6', '#f97316', '#0ea5e9',
  '#16a34a', '#ef4444', '#64748b', '#14b8a6', '#f59e0b',
];

const formatCurrency = (val: number, maxFrac = 0) =>
  '₹' + (Number(val) || 0).toLocaleString('en-IN', { maximumFractionDigits: maxFrac });

const EmptyChart: React.FC<{ message?: string; icon?: string }> = ({
  message = 'No data recorded yet',
  icon = 'pi pi-chart-bar',
}) => (
  <div style={{
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.5rem',
    color: '#94a3b8',
    fontSize: '0.85rem',
  }}>
    <i className={icon} style={{ fontSize: '2rem', color: '#cbd5e1' }} />
    <span>{message}</span>
  </div>
);

interface AnalyticsPayload {
  generatedAt: string;
  overview: Record<string, number>;
  statusCounts: Record<string, number>;
  timeSeries: {
    weekly: { labels: string[]; revenue: number[]; orders: number[]; customers: number[] };
    last30Days: { labels: string[]; revenue: number[]; orders: number[]; customers: number[] };
    monthly: { labels: string[]; revenue: number[]; orders: number[]; customers: number[] };
    yearly: { labels: string[]; revenue: number[]; orders: number[]; customers: number[] };
    walletTrend: { labels: string[]; credits: number[]; debits: number[] };
  };
  paymentMethods: Array<{ method: string; count: number; revenue: number }>;
  orderValueBuckets: Array<{ label: string; count: number; revenue: number }>;
  categorySales: Array<{ category: string; units: number; revenue: number; orderCount: number }>;
  catalogByCategory: Array<{ category: string; productCount: number; avgPrice: number; avgRating: number }>;
  topProducts: Array<{ name: string; category: string; units: number; revenue: number; image: string }>;
  dayOfWeekActivity: Array<{ day: string; orders: number; revenue: number }>;
  hourlyActivity: Array<{ hour: number; label: string; orders: number; revenue: number }>;
  reviews: {
    productRatingDist: number[];
    deliveryRatingDist: number[];
    deliveryComplaints: number;
    totalProductReviews: number;
    totalDeliveryReviews: number;
  };
  restaurantStats: {
    vegCount: number;
    nonVegCount: number;
    byCategory: Array<{ category: string; count: number; avgRating: number }>;
    topCuisines: Array<{ cuisine: string; count: number }>;
  };
  inquiryStats: {
    pending: number;
    replied: number;
    totalGuests: number;
    byOrderType: Array<{ type: string; count: number }>;
    byDietary: Array<{ diet: string; count: number }>;
  };
  promoStats: {
    couponsTotal: number;
    couponsActive: number;
    couponsExpired: number;
    couponsPercent: number;
    couponsFixed: number;
    discountsTotal: number;
    discountsActive: number;
    bannersTotal: number;
    bannersActive: number;
    combos: Array<{ _id: string; name: string; comboPrice: number; totalLimit: number; timesAccessed: number; isActive: boolean; endTime: string }>;
    giftCards: { total: number; active: number; redeemedToWallet: number; originalValue: number; remainingBalance: number };
  };
  topCities: Array<{ city: string; orders: number; revenue: number }>;
  dbCollectionCounts: Record<string, number>;
}

const CHART_FONT = { family: 'Inter, system-ui, sans-serif' };

const OrderAnalytics: React.FC = () => {
  const auth = useContext(AuthContext);
  const navigate = useNavigate();
  const backendUrl = import.meta.env.VITE_BACKEND_URL;
  const containerRef = useRef<HTMLDivElement>(null);

  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(null);
  const [snapshotCount, setSnapshotCount] = useState<number>(0);

  const [chartTimeframe, setChartTimeframe] = useState<'weekly' | 'last30Days' | 'monthly' | 'yearly'>('weekly');
  const [activeTab, setActiveTab] = useState<'all' | 'sales' | 'catalog' | 'activity' | 'promos'>('all');

  const [animatedRevenue, setAnimatedRevenue] = useState<number>(0);
  const [animatedOrders, setAnimatedOrders] = useState<number>(0);
  const [animatedBuyers, setAnimatedBuyers] = useState<number>(0);
  const [animatedRate, setAnimatedRate] = useState<number>(0);

  const hasFetchedRef = useRef(false);
  const prevCountsRef = useRef({ revenue: 0, orders: 0, buyers: 0, rate: 0 });

  const fetchAnalytics = useCallback(async (silent = false) => {
    if (!auth?.token) {
      setLoading(false);
      return;
    }
    try {
      if (!silent) setLoading(true);
      else setRefreshing(true);

      const config = {
        headers: { Authorization: `Bearer ${auth.token}` },
        withCredentials: true,
      };
      const [analyticsRes, backupRes] = await Promise.allSettled([
        axios.get(`${backendUrl}/api/admin/analytics`, config),
        axios.get(`${backendUrl}/api/admin/backup/status`, config),
      ]);

      if (analyticsRes.status === 'fulfilled' && analyticsRes.value.data?.success) {
        setData(analyticsRes.value.data);
      }
      if (backupRes.status === 'fulfilled' && backupRes.value.data?.success) {
        setLastBackupAt(backupRes.value.data.lastBackupAt || null);
        setSnapshotCount((backupRes.value.data.snapshots || []).length);
      }
    } catch (err) {
      console.error('Error fetching admin analytics:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [auth?.token, backendUrl]);

  useEffect(() => {
    if (auth?.token) {
      if (!hasFetchedRef.current) {
        hasFetchedRef.current = true;
        fetchAnalytics(false);
      }
      const interval = setInterval(() => fetchAnalytics(true), 45000);
      return () => clearInterval(interval);
    }
  }, [auth?.token, fetchAnalytics]);

  const ov = data?.overview || {};

  useEffect(() => {
    if (!data || !containerRef.current) return;

    const rootEl = containerRef.current;
    let kpiTweens: gsap.core.Tween[] = [];
    let backupTweens: gsap.core.Tween[] = [];
    let kpiElements: HTMLElement[] = [];
    let backupElements: HTMLElement[] = [];

    const ctx = gsap.context(() => {
      gsap.from('.analytics-header-anim', {
        y: -14,
        opacity: 0,
        duration: 0.45,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });

      gsap.from('.analytics-tabs-anim', {
        y: 10,
        opacity: 0,
        duration: 0.4,
        delay: 0.1,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
      });

      kpiElements = Array.from(rootEl.querySelectorAll<HTMLElement>('.analytics-kpi-anim'));
      kpiTweens = animateCardsFromTopLeft(kpiElements, {
        originContainer: rootEl.closest('main'),
        duration: 0.52,
        maxStaggerSpread: 0.18,
        staggerStep: 0.045,
        startScale: 0.4,
      });

      backupElements = Array.from(rootEl.querySelectorAll<HTMLElement>('.analytics-backup-anim'));
      backupTweens = animateCardsFromTopLeft(backupElements, {
        originContainer: rootEl.closest('main'),
        duration: 0.56,
        startScale: 0.45,
        delay: 0.16,
      });
    }, containerRef);

    return () => {
      [...kpiTweens, ...backupTweens].forEach((t) => t.kill());
      [...kpiElements, ...backupElements].forEach((el) => {
        gsap.set(el, { clearProps: 'transform,opacity,transformOrigin,willChange,zIndex' });
      });
      ctx.revert();
    };
  }, [Boolean(data)]);

  useEffect(() => {
    if (!data || !containerRef.current) return;

    const ctx = gsap.context(() => {
      const counterTarget = { ...prevCountsRef.current };
      const targetValues = {
        revenue: Number(ov.totalRevenue) || 0,
        orders: Number(ov.totalOrders) || 0,
        buyers: Number(ov.activeBuyers) || 0,
        rate: Number(ov.deliveryRate) || 0,
      };
      gsap.to(counterTarget, {
        ...targetValues,
        duration: 0.75,
        ease: 'power2.out',
        onUpdate: () => {
          setAnimatedRevenue(Math.round(counterTarget.revenue));
          setAnimatedOrders(Math.round(counterTarget.orders));
          setAnimatedBuyers(Math.round(counterTarget.buyers));
          setAnimatedRate(Math.round(counterTarget.rate));
        },
        onComplete: () => {
          prevCountsRef.current = targetValues;
        },
      });
    }, containerRef);

    return () => ctx.revert();
  }, [data, ov.totalRevenue, ov.totalOrders, ov.activeBuyers, ov.deliveryRate]);

  useEffect(() => {
    if (!data || !containerRef.current) return;
    const rootEl = containerRef.current;
    const chartCards = Array.from(
      rootEl.querySelectorAll<HTMLElement>('.analytics-chart-anim')
    );
    const tweens = animateCardsFromTopLeft(chartCards, {
      originContainer: rootEl.closest('main'),
      duration: 0.58,
      maxStaggerSpread: 0.26,
      staggerStep: 0.04,
      startScale: 0.42,
      delay: 0.06,
    });
    return () => {
      tweens.forEach((t) => t.kill());
      chartCards.forEach((el) => {
        gsap.set(el, { clearProps: 'transform,opacity,transformOrigin,willChange,zIndex' });
      });
    };
  }, [activeTab, Boolean(data)]);

  const exportPdfReport = () => {
    if (!data) return;
    const doc = new jsPDF();
    doc.setFillColor(21, 128, 61);
    doc.rect(0, 0, 210, 28, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(18);
    doc.text('TastyHub Performance Analytics Report', 14, 15);
    doc.setFontSize(10);
    doc.text(`Generated: ${new Date().toLocaleString('en-IN')}`, 14, 22);

    doc.setTextColor(15, 23, 42);
    autoTable(doc, {
      startY: 36,
      head: [['Key Metric', 'Value', 'Key Metric', 'Value']],
      body: [
        ['Total Revenue', formatCurrency(ov.totalRevenue, 2), 'Total Orders', String(ov.totalOrders || 0)],
        ['Delivered Revenue', formatCurrency(ov.deliveredRevenue, 2), 'Delivery Rate', `${ov.deliveryRate || 0}%`],
        ['Avg Order Value', formatCurrency(ov.avgOrderValue, 2), 'Daily Avg (7d)', formatCurrency(ov.dailyAvgEarning, 2)],
        ['Registered Users', String(ov.totalRegisteredUsers || 0), 'Active Buyers', `${ov.activeBuyers || 0} (${ov.buyerConversionRate || 0}%)`],
        ['Total Products', String(ov.totalProducts || 0), 'Restaurants', String(ov.totalRestaurants || 0)],
        ['Avg Dish Rating', `${ov.avgProductRating || 0} / 5`, 'Pending Enquiries', String(ov.pendingInquiries || 0)],
      ],
      headStyles: { fillColor: [21, 128, 61] },
    });

    const finalY = (doc as any).lastAutoTable?.finalY || 90;
    autoTable(doc, {
      startY: finalY + 10,
      head: [['Top Selling Dish', 'Category', 'Units Sold', 'Revenue']],
      body: data.topProducts.slice(0, 10).map((p) => [p.name, p.category, String(p.units), formatCurrency(p.revenue, 2)]),
      headStyles: { fillColor: [59, 130, 246] },
    });

    const finalY2 = (doc as any).lastAutoTable?.finalY || 160;
    autoTable(doc, {
      startY: finalY2 + 10,
      head: [['Payment Method', 'Orders', 'Revenue']],
      body: data.paymentMethods.map((pm) => [pm.method, String(pm.count), formatCurrency(pm.revenue, 2)]),
      headStyles: { fillColor: [249, 115, 22] },
    });

    doc.save(`tastyhub-analytics-${new Date().toISOString().slice(0, 10)}.pdf`);
    if (typeof (window as any).showToast === 'function') {
      (window as any).showToast('success', 'Report Exported', 'PDF analytics report downloaded!');
    }
  };

  const mainComboData = useMemo(() => {
    const series = data?.timeSeries?.[chartTimeframe];
    if (!series) return { labels: [], datasets: [] };
    return {
      labels: series.labels,
      datasets: [
        {
          type: 'bar',
          label: 'Revenue (₹)',
          backgroundColor: 'rgba(21, 128, 61, 0.88)',
          hoverBackgroundColor: '#166534',
          borderRadius: 6,
          data: series.revenue,
          yAxisID: 'y',
          barPercentage: chartTimeframe === 'last30Days' ? 0.72 : 0.55,
          order: 2,
        },
        {
          type: 'line',
          label: 'Orders',
          borderColor: '#3b82f6',
          backgroundColor: 'rgba(59, 130, 246, 0.12)',
          pointBackgroundColor: '#3b82f6',
          pointRadius: 3.5,
          tension: 0.35,
          borderWidth: 2.5,
          data: series.orders,
          yAxisID: 'y1',
          order: 1,
        },
        {
          type: 'line',
          label: 'New Customers',
          borderColor: '#f97316',
          backgroundColor: 'rgba(249, 115, 22, 0.1)',
          pointBackgroundColor: '#f97316',
          pointRadius: 3,
          borderDash: [4, 4],
          tension: 0.35,
          borderWidth: 2,
          data: series.customers,
          yAxisID: 'y1',
          order: 0,
        },
      ],
    };
  }, [data, chartTimeframe]);

  const mainComboOptions = useMemo(() => ({
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index' as const, intersect: false },
    animation: { duration: 400 },
    plugins: {
      legend: {
        position: 'top' as const,
        labels: { color: '#475569', usePointStyle: true, boxWidth: 8, font: { ...CHART_FONT, size: 11, weight: 600 } },
      },
      tooltip: {
        backgroundColor: '#0f172a',
        titleFont: { ...CHART_FONT, weight: 700 },
        bodyFont: CHART_FONT,
        padding: 10,
        cornerRadius: 8,
        callbacks: {
          label: (ctx: any) =>
            ctx.dataset.label === 'Revenue (₹)'
              ? ` ${ctx.dataset.label}: ${formatCurrency(ctx.parsed.y, 2)}`
              : ` ${ctx.dataset.label}: ${ctx.parsed.y}`,
        },
      },
    },
    scales: {
      x: { grid: { display: false }, ticks: { color: '#64748b', font: { ...CHART_FONT, size: 10 }, maxRotation: 0, autoSkip: true } },
      y: {
        type: 'linear' as const,
        position: 'left' as const,
        beginAtZero: true,
        grid: { color: '#f1f5f9' },
        ticks: { color: '#15803d', font: { ...CHART_FONT, size: 10 }, callback: (v: any) => '₹' + v },
      },
      y1: {
        type: 'linear' as const,
        position: 'right' as const,
        beginAtZero: true,
        grid: { display: false },
        ticks: { color: '#3b82f6', font: { ...CHART_FONT, size: 10 }, precision: 0 },
      },
    },
  }), []);

  const statusItems = useMemo(() => {
    const sc = data?.statusCounts || {};
    const defs = [
      { key: 'Pending', color: '#f97316' },
      { key: 'Accepted', color: '#3b82f6' },
      { key: 'Preparing', color: '#0ea5e9' },
      { key: 'Pickup', color: '#64748b' },
      { key: 'Out for Delivery', color: '#14b8a6' },
      { key: 'Shipped', color: '#22c55e' },
      { key: 'Delivered', color: '#15803d' },
      { key: 'Cancelled', color: '#ef4444' },
      { key: 'Refunded', color: '#f59e0b' },
    ];
    return defs.map((d) => ({ ...d, count: sc[d.key] || 0 }));
  }, [data]);

  const statusDoughnutData = useMemo(() => {
    const nonZero = statusItems.filter((s) => s.count > 0);
    return {
      labels: nonZero.map((s) => s.key),
      datasets: [{
        data: nonZero.map((s) => s.count),
        backgroundColor: nonZero.map((s) => s.color),
        borderWidth: 2,
        borderColor: '#ffffff',
        hoverOffset: 6,
      }],
    };
  }, [statusItems]);

  const pieOptions = useMemo(() => ({
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 350 },
    plugins: {
      legend: {
        position: 'bottom' as const,
        labels: { color: '#475569', usePointStyle: true, boxWidth: 8, font: { ...CHART_FONT, size: 11 } },
      },
      tooltip: {
        backgroundColor: '#0f172a',
        padding: 10,
        cornerRadius: 8,
        titleFont: CHART_FONT,
        bodyFont: CHART_FONT,
      },
    },
  }), []);

  const paymentPieData = useMemo(() => ({
    labels: (data?.paymentMethods || []).map((p) => p.method),
    datasets: [{
      data: (data?.paymentMethods || []).map((p) => p.revenue || p.count),
      backgroundColor: ['#15803d', '#3b82f6', '#f97316', '#22c55e', '#0ea5e9', '#64748b'],
      borderWidth: 2,
      borderColor: '#ffffff',
      hoverOffset: 6,
    }],
  }), [data]);

  const bucketBarData = useMemo(() => ({
    labels: (data?.orderValueBuckets || []).map((b) => b.label),
    datasets: [{
      label: 'Orders',
      data: (data?.orderValueBuckets || []).map((b) => b.count),
      backgroundColor: ['#22c55e', '#15803d', '#3b82f6', '#f97316', '#ef4444'],
      borderRadius: 6,
      barPercentage: 0.62,
    }],
  }), [data]);

  const walletAreaData = useMemo(() => ({
    labels: data?.timeSeries?.walletTrend?.labels || [],
    datasets: [
      {
        label: 'Credits (₹)',
        data: data?.timeSeries?.walletTrend?.credits || [],
        borderColor: '#15803d',
        backgroundColor: 'rgba(34, 197, 94, 0.14)',
        fill: true,
        tension: 0.35,
        borderWidth: 2.5,
      },
      {
        label: 'Debits (₹)',
        data: data?.timeSeries?.walletTrend?.debits || [],
        borderColor: '#ef4444',
        backgroundColor: 'rgba(239, 68, 68, 0.08)',
        fill: true,
        tension: 0.35,
        borderWidth: 2.5,
      },
    ],
  }), [data]);

  const categorySalesData = useMemo(() => {
    const top = (data?.categorySales || []).slice(0, 8);
    return {
      labels: top.map((c) => c.category),
      datasets: [{
        label: 'Revenue (₹)',
        data: top.map((c) => c.revenue),
        backgroundColor: '#15803d',
        borderRadius: 6,
        barPercentage: 0.65,
      }],
    };
  }, [data]);

  const catalogPolarData = useMemo(() => {
    const cats = (data?.catalogByCategory || []).slice(0, 8);
    return {
      labels: cats.map((c) => c.category),
      datasets: [{
        data: cats.map((c) => c.productCount),
        backgroundColor: cats.map((_, i) => THEME_PALETTE[i % THEME_PALETTE.length] + 'cc'),
        borderColor: '#ffffff',
        borderWidth: 2,
      }],
    };
  }, [data]);

  const dayRadarData = useMemo(() => ({
    labels: (data?.dayOfWeekActivity || []).map((d) => d.day),
    datasets: [{
      label: 'Orders',
      data: (data?.dayOfWeekActivity || []).map((d) => d.orders),
      backgroundColor: 'rgba(34, 197, 94, 0.2)',
      borderColor: '#15803d',
      pointBackgroundColor: '#15803d',
      pointBorderColor: '#ffffff',
      borderWidth: 2.5,
    }],
  }), [data]);

  const hourlyAreaData = useMemo(() => ({
    labels: (data?.hourlyActivity || []).map((h) => h.label),
    datasets: [{
      label: 'Orders by Hour',
      data: (data?.hourlyActivity || []).map((h) => h.orders),
      borderColor: '#3b82f6',
      backgroundColor: 'rgba(59, 130, 246, 0.14)',
      fill: true,
      tension: 0.4,
      pointRadius: 2.5,
      borderWidth: 2.5,
    }],
  }), [data]);

  const ratingsBarData = useMemo(() => ({
    labels: ['1 ★', '2 ★', '3 ★', '4 ★', '5 ★'],
    datasets: [
      {
        label: 'Product Reviews',
        data: data?.reviews?.productRatingDist || [0, 0, 0, 0, 0],
        backgroundColor: '#15803d',
        borderRadius: 6,
      },
      {
        label: 'Delivery Reviews',
        data: data?.reviews?.deliveryRatingDist || [0, 0, 0, 0, 0],
        backgroundColor: '#3b82f6',
        borderRadius: 6,
      },
    ],
  }), [data]);

  const vegDoughnutData = useMemo(() => ({
    labels: ['Pure Veg', 'Non-Veg / Mixed'],
    datasets: [{
      data: [data?.restaurantStats?.vegCount || 0, data?.restaurantStats?.nonVegCount || 0],
      backgroundColor: ['#22c55e', '#ef4444'],
      borderWidth: 2,
      borderColor: '#ffffff',
    }],
  }), [data]);

  const inquiryDoughnutData = useMemo(() => ({
    labels: ['Replied', 'Pending'],
    datasets: [{
      data: [data?.inquiryStats?.replied || 0, data?.inquiryStats?.pending || 0],
      backgroundColor: ['#22c55e', '#f97316'],
      borderWidth: 2,
      borderColor: '#ffffff',
    }],
  }), [data]);

  const topProdBarData = useMemo(() => {
    const items = (data?.topProducts || []).slice(0, 7);
    return {
      labels: items.map((p) => (p.name.length > 22 ? p.name.slice(0, 22) + '…' : p.name)),
      datasets: [{
        label: 'Revenue (₹)',
        data: items.map((p) => p.revenue),
        backgroundColor: '#16a34a',
        borderRadius: 6,
      }],
    };
  }, [data]);

  const cityBarData = useMemo(() => {
    const cities = (data?.topCities || []).slice(0, 7);
    return {
      labels: cities.map((c) => c.city),
      datasets: [{
        label: 'Orders',
        data: cities.map((c) => c.orders),
        backgroundColor: '#3b82f6',
        borderRadius: 6,
      }],
    };
  }, [data]);

  const simpleBarOptions = (horizontal = false, prefix = '') => ({
    indexAxis: horizontal ? ('y' as const) : ('x' as const),
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 350 },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#0f172a',
        padding: 10,
        cornerRadius: 8,
        titleFont: CHART_FONT,
        bodyFont: CHART_FONT,
        callbacks: prefix
          ? {
              label: (ctx: any) =>
                ` ${prefix}${Number(horizontal ? ctx.parsed.x : ctx.parsed.y).toLocaleString('en-IN')}`,
            }
          : undefined,
      },
    },
    scales: {
      x: { beginAtZero: horizontal, grid: { display: horizontal, color: '#f1f5f9' }, ticks: { color: '#64748b', font: { ...CHART_FONT, size: 10 }, precision: 0 } },
      y: { beginAtZero: !horizontal, grid: { display: !horizontal, color: '#f1f5f9' }, ticks: { color: '#475569', font: { ...CHART_FONT, size: 10 }, precision: 0 } },
    },
  });

  if (loading && !data) {
    return <AdminAnalyticsSkeleton />;
  }

  const showSales = activeTab === 'all' || activeTab === 'sales';
  const showCatalog = activeTab === 'all' || activeTab === 'catalog';
  const showActivity = activeTab === 'all' || activeTab === 'activity';
  const showPromos = activeTab === 'all' || activeTab === 'promos';

  const totalDbDocs = Object.values(data?.dbCollectionCounts || {}).reduce((s, n) => s + n, 0);

  return (
    <div
      ref={containerRef}
      data-admin-card-self="true"
      style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}
    >
      <style>{`
        .stat-card-hover {
          transition: transform 0.25s ease, box-shadow 0.25s ease;
        }
        .stat-card-hover:hover {
          transform: translateY(-2px);
          box-shadow: 0 8px 24px rgba(0, 0, 0, 0.04);
        }
        .analytics-grid-2 {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(420px, 1fr));
          gap: 1.5rem;
        }
        .analytics-revenue-row {
          display: grid;
          grid-template-columns: minmax(0, 2fr) minmax(300px, 1fr);
          gap: 1.5rem;
          align-items: stretch;
        }
        .analytics-grid-3 {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(290px, 1fr));
          gap: 1.5rem;
        }
        @media (max-width: 1024px) {
          .analytics-revenue-row { grid-template-columns: 1fr; }
        }
        @media (max-width: 768px) {
          .analytics-grid-2, .analytics-grid-3 { grid-template-columns: 1fr; }
        }
      `}</style>

      <section className="analytics-header-anim" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h2 style={{ fontSize: '1.4rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>Business Performance Analytics</h2>
          <p style={{ fontSize: '0.85rem', color: '#64748b', margin: '0.2rem 0 0 0' }}>
            Real-time revenue, orders, catalog, restaurants, reviews, and promotion metrics
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
          {refreshing && (
            <span style={{ fontSize: '0.75rem', color: '#15803d', display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontWeight: 600 }}>
              <i className="pi pi-spin pi-spinner" style={{ fontSize: '0.75rem' }} /> Syncing...
            </span>
          )}
          <div className="analytics-tabs-anim" style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', backgroundColor: '#f1f5f9', padding: '0.25rem', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
            {[
              { id: 'all', label: 'All' },
              { id: 'sales', label: 'Revenue' },
              { id: 'catalog', label: 'Catalog' },
              { id: 'activity', label: 'Activity' },
              { id: 'promos', label: 'Promos' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                style={{
                  fontSize: '0.74rem',
                  padding: '0.3rem 0.65rem',
                  borderRadius: '6px',
                  border: 'none',
                  fontWeight: 600,
                  cursor: 'pointer',
                  backgroundColor: activeTab === tab.id ? '#15803d' : 'transparent',
                  color: activeTab === tab.id ? '#ffffff' : '#64748b',
                  transition: 'all 0.15s ease',
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <Button
            icon={refreshing ? 'pi pi-spin pi-spinner' : 'pi pi-refresh'}
            onClick={() => fetchAnalytics(true)}
            outlined
            severity="success"
            tooltip="Refresh Data"
            style={{ borderRadius: '10px', padding: '0.42rem 0.65rem', fontSize: '0.78rem' }}
          />
          <Button
            label="Export PDF"
            icon="pi pi-file-pdf"
            onClick={exportPdfReport}
            severity="success"
            style={{ borderRadius: '10px', padding: '0.45rem 0.85rem', fontSize: '0.78rem', fontWeight: 600 }}
          />
        </div>
      </section>

      <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem' }}>
        <div className="analytics-kpi-anim stat-card-hover" style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '1.25rem' }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Total Revenue</div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#15803d', margin: '0.3rem 0' }}>{formatCurrency(animatedRevenue, 0)}</div>
          <span style={{ fontSize: '0.75rem', color: '#64748b' }}>AOV: {formatCurrency(ov.avgOrderValue || 0, 0)} · Delivered: {formatCurrency(ov.deliveredRevenue || 0, 0)}</span>
        </div>

        <div className="analytics-kpi-anim stat-card-hover" style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '1.25rem' }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Total Orders</div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#0f172a', margin: '0.3rem 0' }}>{animatedOrders.toLocaleString('en-IN')}</div>
          <span style={{ fontSize: '0.75rem', color: '#64748b' }}>7d revenue: {formatCurrency(ov.recent7DayRevenue || 0, 0)}</span>
        </div>

        <div className="analytics-kpi-anim stat-card-hover" style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '1.25rem' }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Active Buyers</div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#0f172a', margin: '0.3rem 0' }}>{animatedBuyers}</div>
          <span style={{ fontSize: '0.75rem', color: '#22c55e', fontWeight: 600 }}>{ov.buyerConversionRate || 0}% of {ov.totalRegisteredUsers || 0} users</span>
        </div>

        <div className="analytics-kpi-anim stat-card-hover" style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '1.25rem' }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Delivery Success Rate</div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#15803d', margin: '0.3rem 0' }}>
            {animatedRate}<span style={{ fontSize: '1rem', fontWeight: 600 }}>%</span>
          </div>
          <div style={{ width: '100%', height: '5px', backgroundColor: '#e2e8f0', borderRadius: '3px', marginTop: '0.45rem', overflow: 'hidden' }}>
            <div style={{ height: '100%', backgroundColor: '#15803d', width: `${Math.min(100, Math.max(0, animatedRate))}%`, transition: 'width 0.3s ease' }} />
          </div>
        </div>
      </section>

      {showSales && (
        <>
          <section className="analytics-revenue-row">
            <div className="analytics-chart-anim stat-card-hover" style={styles.chartCard}>
              <div style={styles.cardHeader}>
                <div>
                  <h3 style={styles.cardTitle}>Revenue, Orders & Customer Growth</h3>
                  <span style={styles.cardSub}>Combined bar & line trend analysis ({chartTimeframe === 'last30Days' ? 'Last 30 Days' : chartTimeframe})</span>
                </div>
                <div style={{ display: 'flex', gap: '0.25rem', backgroundColor: '#f1f5f9', padding: '0.25rem', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                  {[
                    { id: 'weekly', label: '7D' },
                    { id: 'last30Days', label: '30D' },
                    { id: 'monthly', label: '6M' },
                    { id: 'yearly', label: 'Yearly' },
                  ].map((btn) => (
                    <button
                      key={btn.id}
                      onClick={() => setChartTimeframe(btn.id as any)}
                      style={{
                        border: 'none',
                        padding: '0.25rem 0.6rem',
                        borderRadius: '6px',
                        fontSize: '0.72rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        backgroundColor: chartTimeframe === btn.id ? '#15803d' : 'transparent',
                        color: chartTimeframe === btn.id ? '#ffffff' : '#64748b',
                      }}
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>
              </div>
              <div style={{ height: '300px', position: 'relative' }}>
                <Chart type="bar" data={mainComboData} options={mainComboOptions} style={{ height: '100%', width: '100%' }} />
              </div>
            </div>

            <div className="analytics-chart-anim stat-card-hover" style={styles.chartCard}>
              <div style={styles.cardHeader}>
                <div>
                  <h3 style={styles.cardTitle}>Order Status Distribution</h3>
                  <span style={styles.cardSub}>Live fulfillment breakdown</span>
                </div>
                <Tag value={`${ov.totalOrders || 0} Total`} severity="success" style={{ borderRadius: '6px', fontSize: '0.72rem' }} />
              </div>
              {(ov.totalOrders || 0) === 0 ? (
                <div style={{ height: '270px' }}>
                  <EmptyChart message="No orders placed yet" icon="pi pi-chart-pie" />
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                  <div style={{ height: '210px', position: 'relative' }}>
                    <Chart
                      type="doughnut"
                      data={statusDoughnutData}
                      options={{
                        ...pieOptions,
                        cutout: '70%',
                        plugins: { ...pieOptions.plugins, legend: { display: false } },
                      }}
                      style={{ height: '100%', width: '100%' }}
                    />
                    <div style={{
                      position: 'absolute',
                      inset: 0,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      pointerEvents: 'none',
                    }}>
                      <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0f172a', lineHeight: 1 }}>{ov.deliveryRate || 0}%</div>
                      <div style={{ fontSize: '0.68rem', color: '#64748b', fontWeight: 600, marginTop: '0.2rem' }}>DELIVERED</div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', justifyContent: 'center' }}>
                    {statusItems.filter((s) => s.count > 0).map((s) => (
                      <span
                        key={s.key}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          fontSize: '0.7rem',
                          fontWeight: 600,
                          color: '#334155',
                          backgroundColor: '#f8fafc',
                          border: '1px solid #e2e8f0',
                          borderRadius: '999px',
                          padding: '0.18rem 0.55rem',
                        }}
                      >
                        <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: s.color }} />
                        {s.key}: {s.count}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>

          <section className="analytics-grid-3">
            <div className="analytics-chart-anim stat-card-hover" style={styles.chartCard}>
              <div style={styles.cardHeader}>
                <div>
                  <h3 style={styles.cardTitle}>Payment Methods Share</h3>
                  <span style={styles.cardSub}>Revenue split by payment mode</span>
                </div>
                <i className="pi pi-credit-card" style={{ color: '#15803d', fontSize: '1.1rem' }} />
              </div>
              <div style={{ height: '240px', position: 'relative' }}>
                {(data?.paymentMethods || []).length === 0 ? (
                  <EmptyChart message="No payment data yet" icon="pi pi-credit-card" />
                ) : (
                  <Chart type="pie" data={paymentPieData} options={pieOptions} style={{ height: '100%', width: '100%' }} />
                )}
              </div>
              <div style={styles.cardFooterRow}>
                <span>Wallet Used: <strong style={{ color: '#15803d' }}>{formatCurrency(ov.totalWalletDeduction, 0)}</strong></span>
                <span>Gift Cards: <strong style={{ color: '#3b82f6' }}>{formatCurrency(ov.totalGiftCardDeduction, 0)}</strong></span>
              </div>
            </div>

            <div className="analytics-chart-anim stat-card-hover" style={styles.chartCard}>
              <div style={styles.cardHeader}>
                <div>
                  <h3 style={styles.cardTitle}>Order Value Distribution</h3>
                  <span style={styles.cardSub}>Basket size buckets across all orders</span>
                </div>
                <i className="pi pi-chart-bar" style={{ color: '#15803d', fontSize: '1.1rem' }} />
              </div>
              <div style={{ height: '260px', position: 'relative' }}>
                {(ov.totalOrders || 0) === 0 ? (
                  <EmptyChart message="No orders to bucket yet" />
                ) : (
                  <Chart type="bar" data={bucketBarData} options={simpleBarOptions(false)} style={{ height: '100%', width: '100%' }} />
                )}
              </div>
            </div>

            <div className="analytics-chart-anim stat-card-hover" style={styles.chartCard}>
              <div style={styles.cardHeader}>
                <div>
                  <h3 style={styles.cardTitle}>Wallet Cashflow (6M)</h3>
                  <span style={styles.cardSub}>Credits vs debits ledger trend</span>
                </div>
                <Tag value={`Liab: ${formatCurrency(ov.totalWalletLiability, 0)}`} severity="info" style={{ fontSize: '0.68rem', borderRadius: '6px' }} />
              </div>
              <div style={{ height: '240px', position: 'relative' }}>
                {(ov.totalWalletCredits || 0) + (ov.totalWalletDebits || 0) === 0 ? (
                  <EmptyChart message="No wallet transactions yet" icon="pi pi-wallet" />
                ) : (
                  <Chart type="line" data={walletAreaData} options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, font: { ...CHART_FONT, size: 11 } } } },
                    scales: {
                      x: { grid: { display: false }, ticks: { color: '#64748b', font: { ...CHART_FONT, size: 10 } } },
                      y: { beginAtZero: true, grid: { color: '#f1f5f9' }, ticks: { color: '#64748b', font: { ...CHART_FONT, size: 10 }, callback: (v: any) => '₹' + v } },
                    },
                  }} style={{ height: '100%', width: '100%' }} />
                )}
              </div>
              <div style={styles.cardFooterRow}>
                <span>Credits: <strong style={{ color: '#15803d' }}>{formatCurrency(ov.totalWalletCredits, 0)}</strong></span>
                <span>Debits: <strong style={{ color: '#ef4444' }}>{formatCurrency(ov.totalWalletDebits, 0)}</strong></span>
              </div>
            </div>
          </section>
        </>
      )}

      {showCatalog && (
        <>
          <section className="analytics-grid-2">
            <div className="analytics-chart-anim stat-card-hover" style={styles.chartCard}>
              <div style={styles.cardHeader}>
                <div>
                  <h3 style={styles.cardTitle}>Revenue by Food Category</h3>
                  <span style={styles.cardSub}>Top performing categories from order items</span>
                </div>
                <i className="pi pi-tags" style={{ color: '#15803d', fontSize: '1.1rem' }} />
              </div>
              <div style={{ height: '270px', position: 'relative' }}>
                {(data?.categorySales || []).length === 0 ? (
                  <EmptyChart message="No category sales yet" />
                ) : (
                  <Chart type="bar" data={categorySalesData} options={simpleBarOptions(true, '₹')} style={{ height: '100%', width: '100%' }} />
                )}
              </div>
            </div>

            <div className="analytics-chart-anim stat-card-hover" style={styles.chartCard}>
              <div style={styles.cardHeader}>
                <div>
                  <h3 style={styles.cardTitle}>Menu Catalog Balance</h3>
                  <span style={styles.cardSub}>Polar area distribution of dishes by category</span>
                </div>
                <Tag value={`${ov.totalProducts || 0} Dishes`} severity="success" style={{ fontSize: '0.7rem', borderRadius: '6px' }} />
              </div>
              <div style={{ height: '270px', position: 'relative' }}>
                {(data?.catalogByCategory || []).length === 0 ? (
                  <EmptyChart message="No products added yet" icon="pi pi-box" />
                ) : (
                  <Chart type="polarArea" data={catalogPolarData} options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { position: 'right', labels: { usePointStyle: true, font: { ...CHART_FONT, size: 11 } } } },
                    scales: { r: { ticks: { display: false }, grid: { color: '#e2e8f0' } } },
                  }} style={{ height: '100%', width: '100%' }} />
                )}
              </div>
            </div>
          </section>

          <section className="analytics-grid-2">
            <div className="analytics-chart-anim stat-card-hover" style={styles.chartCard}>
              <div style={styles.cardHeader}>
                <div>
                  <h3 style={styles.cardTitle}>Top Selling Dishes</h3>
                  <span style={styles.cardSub}>Highest revenue menu items ordered</span>
                </div>
                <i className="pi pi-star" style={{ color: '#f97316', fontSize: '1.1rem' }} />
              </div>
              <div style={{ height: '250px', position: 'relative' }}>
                {(data?.topProducts || []).length === 0 ? (
                  <EmptyChart message="No dish sales recorded yet" />
                ) : (
                  <Chart type="bar" data={topProdBarData} options={simpleBarOptions(true, '₹')} style={{ height: '100%', width: '100%' }} />
                )}
              </div>
            </div>

            <div className="analytics-chart-anim stat-card-hover" style={styles.chartCard}>
              <div style={styles.cardHeader}>
                <div>
                  <h3 style={styles.cardTitle}>Partner Restaurants Mix</h3>
                  <span style={styles.cardSub}>Pure Veg vs Non-Veg & top cuisines</span>
                </div>
                <Tag value={`${ov.avgRestaurantRating || 0} ★ avg`} severity="warning" style={{ fontSize: '0.7rem', borderRadius: '6px' }} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', alignItems: 'center', flex: 1 }}>
                <div style={{ height: '220px' }}>
                  {(ov.totalRestaurants || 0) === 0 ? (
                    <EmptyChart message="No restaurants yet" icon="pi pi-shop" />
                  ) : (
                    <Chart type="doughnut" data={vegDoughnutData} options={{ ...pieOptions, cutout: '65%' }} style={{ height: '100%', width: '100%' }} />
                  )}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                  <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Top Cuisines</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                    {(data?.restaurantStats?.topCuisines || []).length === 0 ? (
                      <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>No cuisines listed</span>
                    ) : (
                      data?.restaurantStats.topCuisines.map((c) => (
                        <span key={c.cuisine} style={{
                          background: '#f0fdf4',
                          border: '1px solid #bbf7d0',
                          color: '#15803d',
                          fontSize: '0.72rem',
                          fontWeight: 600,
                          padding: '0.2rem 0.55rem',
                          borderRadius: '6px',
                        }}>
                          {c.cuisine} ({c.count})
                        </span>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          </section>
        </>
      )}

      {showActivity && (
        <>
          <section className="analytics-grid-2">
            <div className="analytics-chart-anim stat-card-hover" style={styles.chartCard}>
              <div style={styles.cardHeader}>
                <div>
                  <h3 style={styles.cardTitle}>Weekly Order Rhythm</h3>
                  <span style={styles.cardSub}>Radar analysis of orders by day of week</span>
                </div>
                <i className="pi pi-compass" style={{ color: '#15803d', fontSize: '1.1rem' }} />
              </div>
              <div style={{ height: '260px', position: 'relative' }}>
                {(ov.totalOrders || 0) === 0 ? (
                  <EmptyChart message="No weekly pattern yet" icon="pi pi-compass" />
                ) : (
                  <Chart type="radar" data={dayRadarData} options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { display: false } },
                    scales: {
                      r: {
                        beginAtZero: true,
                        ticks: { stepSize: 1, precision: 0, display: false },
                        pointLabels: { color: '#334155', font: { ...CHART_FONT, size: 11, weight: 600 } },
                        grid: { color: '#e2e8f0' },
                      },
                    },
                  }} style={{ height: '100%', width: '100%' }} />
                )}
              </div>
            </div>

            <div className="analytics-chart-anim stat-card-hover" style={styles.chartCard}>
              <div style={styles.cardHeader}>
                <div>
                  <h3 style={styles.cardTitle}>Peak Ordering Hours</h3>
                  <span style={styles.cardSub}>Hourly order demand across 24 hours</span>
                </div>
                <i className="pi pi-clock" style={{ color: '#3b82f6', fontSize: '1.1rem' }} />
              </div>
              <div style={{ height: '260px', position: 'relative' }}>
                {(ov.totalOrders || 0) === 0 ? (
                  <EmptyChart message="No hourly activity yet" icon="pi pi-clock" />
                ) : (
                  <Chart type="line" data={hourlyAreaData} options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { display: false } },
                    scales: {
                      x: { grid: { display: false }, ticks: { color: '#64748b', maxTicksLimit: 12, font: { ...CHART_FONT, size: 10 } } },
                      y: { beginAtZero: true, grid: { color: '#f1f5f9' }, ticks: { color: '#64748b', precision: 0, font: { ...CHART_FONT, size: 10 } } },
                    },
                  }} style={{ height: '100%', width: '100%' }} />
                )}
              </div>
            </div>
          </section>

          <section className="analytics-grid-3">
            <div className="analytics-chart-anim stat-card-hover" style={styles.chartCard}>
              <div style={styles.cardHeader}>
                <div>
                  <h3 style={styles.cardTitle}>Ratings Distribution</h3>
                  <span style={styles.cardSub}>Product vs Delivery star breakdown</span>
                </div>
                <Tag value={`${data?.reviews?.deliveryComplaints || 0} complaints`} severity={data?.reviews?.deliveryComplaints ? 'danger' : 'success'} style={{ fontSize: '0.68rem', borderRadius: '6px' }} />
              </div>
              <div style={{ height: '235px', position: 'relative' }}>
                {(data?.reviews?.totalProductReviews || 0) + (data?.reviews?.totalDeliveryReviews || 0) === 0 ? (
                  <EmptyChart message="No customer reviews yet" icon="pi pi-star" />
                ) : (
                  <Chart type="bar" data={ratingsBarData} options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, font: { ...CHART_FONT, size: 11 } } } },
                    scales: {
                      x: { grid: { display: false }, ticks: { color: '#64748b', font: { ...CHART_FONT, size: 11 } } },
                      y: { beginAtZero: true, grid: { color: '#f1f5f9' }, ticks: { color: '#64748b', precision: 0 } },
                    },
                  }} style={{ height: '100%', width: '100%' }} />
                )}
              </div>
            </div>

            <div className="analytics-chart-anim stat-card-hover" style={styles.chartCard}>
              <div style={styles.cardHeader}>
                <div>
                  <h3 style={styles.cardTitle}>Enquiries & Catering</h3>
                  <span style={styles.cardSub}>Response rate & guest count</span>
                </div>
                <Tag value={`${data?.inquiryStats?.totalGuests || 0} guests`} severity="info" style={{ fontSize: '0.68rem', borderRadius: '6px' }} />
              </div>
              <div style={{ height: '195px', position: 'relative' }}>
                {(ov.totalInquiries || 0) === 0 ? (
                  <EmptyChart message="No enquiries received yet" icon="pi pi-envelope" />
                ) : (
                  <Chart type="doughnut" data={inquiryDoughnutData} options={{ ...pieOptions, cutout: '68%' }} style={{ height: '100%', width: '100%' }} />
                )}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginTop: '0.6rem' }}>
                {(data?.inquiryStats?.byOrderType || []).slice(0, 4).map((t) => (
                  <span key={t.type} style={{ fontSize: '0.7rem', fontWeight: 600, background: '#f8fafc', border: '1px solid #e2e8f0', color: '#334155', padding: '0.18rem 0.5rem', borderRadius: '6px' }}>
                    {t.type}: {t.count}
                  </span>
                ))}
              </div>
            </div>

            <div className="analytics-chart-anim stat-card-hover" style={styles.chartCard}>
              <div style={styles.cardHeader}>
                <div>
                  <h3 style={styles.cardTitle}>Top Delivery Cities</h3>
                  <span style={styles.cardSub}>Order volume by customer city</span>
                </div>
                <i className="pi pi-map-marker" style={{ color: '#3b82f6', fontSize: '1.1rem' }} />
              </div>
              <div style={{ height: '235px', position: 'relative' }}>
                {(data?.topCities || []).length === 0 ? (
                  <EmptyChart message="No city address data yet" icon="pi pi-map-marker" />
                ) : (
                  <Chart type="bar" data={cityBarData} options={simpleBarOptions(true)} style={{ height: '100%', width: '100%' }} />
                )}
              </div>
            </div>
          </section>
        </>
      )}

      {showPromos && (
        <section className="analytics-grid-2">
          <div className="analytics-chart-anim stat-card-hover" style={styles.chartCard}>
            <div style={styles.cardHeader}>
              <div>
                <h3 style={styles.cardTitle}>Promotions, Gift Cards & Engagement</h3>
                <span style={styles.cardSub}>Live marketing campaign summary</span>
              </div>
              <i className="pi pi-percentage" style={{ color: '#15803d', fontSize: '1.1rem' }} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.65rem' }}>
              {[
                { label: 'Active Coupons', val: `${data?.promoStats.couponsActive || 0} / ${data?.promoStats.couponsTotal || 0}` },
                { label: 'Discounts', val: `${data?.promoStats.discountsActive || 0} / ${data?.promoStats.discountsTotal || 0}` },
                { label: 'Offer Banners', val: `${data?.promoStats.bannersActive || 0} / ${data?.promoStats.bannersTotal || 0}` },
                { label: 'Published FAQs', val: `${ov.totalFaqsCount || 0}` },
              ].map((m) => (
                <div key={m.label} style={{ backgroundColor: '#f8fafc', padding: '0.7rem 0.85rem', borderRadius: '10px', border: '1px solid #f1f5f9', display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                  <span style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 500 }}>{m.label}</span>
                  <span style={{ fontSize: '0.98rem', fontWeight: 700, color: '#15803d' }}>{m.val}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="analytics-chart-anim stat-card-hover" style={styles.chartCard}>
            <div style={styles.cardHeader}>
              <div>
                <h3 style={styles.cardTitle}>Combo Deal Utilization</h3>
                <span style={styles.cardSub}>Usage progress across active bundle deals</span>
              </div>
              <Tag value={`${ov.activeCombosCount || 0} active`} severity="success" style={{ fontSize: '0.7rem', borderRadius: '6px' }} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem', maxHeight: '220px', overflowY: 'auto' }}>
              {(data?.promoStats.combos || []).length === 0 ? (
                <div style={{ padding: '2rem', textAlign: 'center', color: '#94a3b8', fontSize: '0.84rem' }}>
                  No combo deals configured yet.
                </div>
              ) : (
                data?.promoStats.combos.map((combo) => {
                  const pct = combo.totalLimit > 0 ? Math.min(100, Math.round((combo.timesAccessed / combo.totalLimit) * 100)) : 0;
                  return (
                    <div key={combo._id}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: '0.3rem' }}>
                        <span style={{ fontWeight: 600, color: '#334155' }}>
                          {combo.name} <span style={{ color: '#64748b', fontWeight: 500 }}>({formatCurrency(combo.comboPrice, 0)})</span>
                        </span>
                        <span style={{ fontWeight: 700, color: '#15803d' }}>
                          {combo.timesAccessed} / {combo.totalLimit} ({pct}%)
                        </span>
                      </div>
                      <div style={{ height: '6px', backgroundColor: '#e2e8f0', borderRadius: '3px', overflow: 'hidden' }}>
                        <div style={{ width: `${pct}%`, height: '100%', backgroundColor: combo.isActive ? '#15803d' : '#94a3b8', transition: 'width 0.3s ease' }} />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </section>
      )}

      <section className="analytics-backup-anim stat-card-hover" style={{
        backgroundColor: '#ffffff',
        border: '1px solid #e2e8f0',
        borderRadius: '20px',
        padding: '1.25rem 1.5rem',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '1rem',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem' }}>
          <div style={{ width: '40px', height: '40px', borderRadius: '50%', backgroundColor: '#f0fdf4', color: '#15803d', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <i className="pi pi-database" style={{ fontSize: '1.2rem' }} />
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: '1rem', color: '#1f2937' }}>Database Backup & Restore</div>
            <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '0.15rem' }}>
              {totalDbDocs.toLocaleString('en-IN')} live records · {snapshotCount} saved snapshot(s) · {lastBackupAt ? `Last backup: ${formatDate(lastBackupAt)}` : 'No backup yet'}
            </div>
          </div>
        </div>
        <Button
          label="Manage Backups"
          icon="pi pi-database"
          severity="success"
          onClick={() => navigate('/admin/backup')}
          style={{ borderRadius: '10px', fontSize: '0.8rem', fontWeight: 600, padding: '0.5rem 1rem' }}
        />
      </section>
    </div>
  );
};

const styles = {
  chartCard: {
    backgroundColor: '#ffffff',
    border: '1px solid #e2e8f0',
    borderRadius: '20px',
    padding: '1.5rem',
    display: 'flex',
    flexDirection: 'column' as const,
    minWidth: 0,
  },
  cardHeader: {
    display: 'flex',
    justifyContent: 'space-between' as const,
    alignItems: 'flex-start' as const,
    marginBottom: '1rem',
    gap: '0.75rem',
    flexWrap: 'wrap' as const,
  },
  cardTitle: {
    fontSize: '1.05rem',
    fontWeight: 700,
    color: '#1f2937',
    margin: 0,
  },
  cardSub: {
    fontSize: '0.75rem',
    color: '#64748b',
  },
  cardFooterRow: {
    display: 'flex',
    justifyContent: 'space-between' as const,
    marginTop: '0.75rem',
    paddingTop: '0.7rem',
    borderTop: '1px solid #f1f5f9',
    fontSize: '0.76rem',
    color: '#64748b',
  },
};

export default OrderAnalytics;
