import React, { useState, useEffect, useContext, useRef, useMemo } from 'react';
import axios from 'axios';
import { Button } from 'primereact/button';
import { Dialog } from 'primereact/dialog';
import { InputText } from 'primereact/inputtext';
import { Toast } from 'primereact/toast';
import { Tag as PrimeTag } from 'primereact/tag';
import { Dropdown } from 'primereact/dropdown';
import { DataTable } from 'primereact/datatable';
import { Column } from 'primereact/column';
import { Rating } from 'primereact/rating';
import { IconField } from 'primereact/iconfield';
import { InputIcon } from 'primereact/inputicon';
import { AuthContext } from '../../context/AuthContext';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { formatDate } from '../../utils/dateFormatter';
import { OrderDeliveryStatus } from '../../types';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import './ProfilePage.css';

interface ShippingAddress {
  fullName?: string;
  phone?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
}

interface UserProfile {
  _id: string;
  name: string;
  email: string;
  role: 'user' | 'admin' | 'delivery_executive';
  image?: string;
  shippingAddress?: ShippingAddress;
  deliveryStatus?: 'Pending' | 'Approved' | 'Rejected';
  isAvailable?: boolean;
  walletBalance?: number;
  createdAt?: string;
}

interface IGiftCard {
  _id: string;
  code: string;
  originalValue: number;
  balance: number;
  recipientEmail?: string;
  expiryDate: string;
  isActive: boolean;
  createdAt: string;
  redeemedToWallet?: boolean;
}

interface ICoupon {
  _id: string;
  code: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  minOrderAmount: number;
  expiryDate: string;
  isActive: boolean;
}

interface OrderStatusTrackerProps {
  currentStatus: OrderDeliveryStatus;
}

const OrderStatusTracker: React.FC<OrderStatusTrackerProps> = ({ currentStatus }) => {
  if (currentStatus === 'Cancelled' || currentStatus === 'Refunded') {
    return null;
  }
  const getStatusIndex = (status: string) => {
    switch (status) {
      case 'Pending': return 0;
      case 'Accepted': return 1;
      case 'Preparing': return 2;
      case 'Pickup': return 3;
      case 'Out for Delivery':
      case 'Shipped':
        return 4;
      case 'Delivered': return 5;
      default: return 0;
    }
  };

  const currentIndex = getStatusIndex(currentStatus);

  const steps = [
    { key: 'Pending', title: 'Ordered', sub: 'Placed with success', icon: 'pi pi-clock' },
    { key: 'Accepted', title: 'Accepted', sub: 'Kitchen confirmed', icon: 'pi pi-check-circle' },
    { key: 'Preparing', title: 'Cooking', sub: 'Chef is preparing', icon: 'pi pi-spinner' },
    { key: 'Pickup', title: 'Picked Up', sub: 'Partner received', icon: 'pi pi-shopping-cart' },
    { key: 'Out for Delivery', title: 'In Transit', sub: 'Partner on the way', icon: 'pi pi-truck' },
    { key: 'Delivered', title: 'Delivered', sub: 'Delivered at door', icon: 'pi pi-gift' }
  ];

  return (
    <div style={{ padding: '24px 16px', backgroundColor: '#f0fdf4', borderRadius: '16px', margin: '8px 0', border: '1px solid #bbf7d0', boxShadow: 'inset 0 2px 8px rgba(34, 197, 94, 0.03)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'relative', width: '100%', maxWidth: '780px', margin: '0 auto', paddingBottom: '16px' }}>
        <div style={{ position: 'absolute', top: '22px', left: '8.33%', right: '8.33%', height: '4px', backgroundColor: '#e5e7eb', borderRadius: '4px', zIndex: 1 }}>
          <div style={{ height: '100%', background: 'linear-gradient(90deg, #22c55e 0%, #16a34a 100%)', borderRadius: '4px', width: `${(currentIndex / 5) * 100}%`, transition: 'width 0.4s cubic-bezier(0.4, 0, 0.2, 1)', boxShadow: '0 0 8px rgba(34, 197, 94, 0.4)' }} />
        </div>

        {steps.map((step, index) => {
          const isCompleted = index < currentIndex;
          const isActive = index === currentIndex;
          
          let iconClass = step.icon;
          if (isCompleted) {
            iconClass = 'pi pi-check';
          } else if (isActive && step.key === 'Preparing') {
            iconClass = 'pi pi-spin pi-spinner';
          } else if (isActive && (step.key === 'Out for Delivery' || step.key === 'Shipped')) {
            iconClass = 'pi pi-spin pi-spinner';
          }
          
          return (
            <div key={step.key} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', position: 'relative', zIndex: 2, flex: 1 }}>
              <div style={{
                width: '40px', height: '40px', borderRadius: '50%',
                backgroundColor: isCompleted ? '#22c55e' : isActive ? '#ffffff' : '#ffffff',
                border: isCompleted 
                  ? '3px solid #22c55e' 
                  : isActive 
                  ? '3px solid #16a34a' 
                  : '3px solid #e5e7eb',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: isCompleted ? 'white' : isActive ? '#16a34a' : '#9ca3af', 
                fontSize: '14px',
                fontWeight: 'bold',
                transition: 'all 0.3s ease', 
                boxShadow: isActive ? '0 0 12px rgba(34, 197, 94, 0.35)' : 'none',
                cursor: 'default'
              }}>
                <i className={iconClass} style={{ fontSize: isCompleted ? '13px' : '14px' }} />
              </div>
              <span style={{ marginTop: '10px', fontSize: '12px', fontWeight: '800', color: isActive ? '#15803d' : isCompleted ? '#166534' : '#9ca3af', textAlign: 'center' }}>
                {step.title}
              </span>
              <span style={{ fontSize: '10px', fontWeight: '600', color: isCompleted ? '#4b5563' : isActive ? '#16a34a' : '#a3a3a3', textAlign: 'center', marginTop: '2px', maxWidth: '85px', display: 'block', lineHeight: 1.2 }}>
                {step.sub}
              </span>
            </div>
          );
        })}
      </div>
      
      <div style={{ textAlign: 'center', marginTop: '20px', padding: '10px 14px', backgroundColor: 'white', borderRadius: '10px', border: '1.5px dashed #bbf7d0', boxShadow: '0 2px 10px rgba(0,0,0,0.01)' }}>
        <span style={{ color: '#16a34a', fontWeight: '700', fontSize: '13.5px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
          <i className={currentIndex < 5 ? "pi pi-spin pi-cog" : "pi pi-check-circle"} />
          {currentStatus === 'Pending' && 'Your order has been placed and is being prepared with love'}
          {currentStatus === 'Accepted' && 'Your order has been accepted by our chef'}
          {currentStatus === 'Preparing' && 'Our kitchen team is cooking your fresh food'}
          {currentStatus === 'Pickup' && 'The delivery partner has picked up your hot food'}
          {(currentStatus === 'Out for Delivery' || currentStatus === 'Shipped') && 'Your order is out for delivery'}
          {currentStatus === 'Delivered' && 'Your order has been successfully delivered! Enjoy your meal'}
        </span>
      </div>
    </div>
  );
};

const CancelCountdown: React.FC<{ createdAt: string; onExpire: () => void }> = ({ createdAt, onExpire }) => {
  const [timeLeft, setTimeLeft] = useState<string>('');

  useEffect(() => {
    const calculateTime = () => {
      const createdTime = new Date(createdAt).getTime();
      const expiryTime = createdTime + 10 * 60 * 1000;
      const difference = expiryTime - Date.now();

      if (difference <= 0) {
        setTimeLeft('Expired');
        onExpire();
        return false;
      }

      const minutes = Math.floor(difference / (60 * 1000));
      const seconds = Math.floor((difference % (60 * 1000)) / 1000);
      setTimeLeft(`${minutes}m ${seconds}s remaining`);
      return true;
    };

    calculateTime();
    const interval = setInterval(() => {
      const active = calculateTime();
      if (!active) {
        clearInterval(interval);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [createdAt, onExpire]);

  return (
    <span style={{ 
      color: timeLeft === 'Expired' ? '#ef4444' : '#d97706',
      fontWeight: 700,
      fontSize: '0.9rem',
      backgroundColor: '#fff',
      padding: '0.35rem 0.75rem',
      borderRadius: '8px',
      border: '1px solid #fde68a',
      fontFamily: 'monospace',
      display: 'inline-flex',
      alignItems: 'center',
      gap: '4px'
    }}>
      {timeLeft}
    </span>
  );
};

const ProfilePage: React.FC = () => {
  const authContext = useContext(AuthContext);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const toast = useRef<Toast>(null);
  
  const [profileData, setProfileData] = useState<UserProfile | null>(null);
  const [imageUrl, setImageUrl] = useState<string>('');
  const [fetchLoading, setFetchLoading] = useState<boolean>(true);
  const [actionLoading, setActionLoading] = useState<boolean>(false);
  const [imageUploading, setImageUploading] = useState<boolean>(false);

  // Tabs: 0 -> Order Details, 1 -> Gift Cards, 2 -> Coupons
  const [activeIndex, setActiveIndex] = useState<number>(0);

  // Order filters and search
  const [orderFilter, setOrderFilter] = useState<'All' | 'Active' | 'Delivered' | 'Cancelled'>('All');
  const [orderSearch, setOrderSearch] = useState<string>('');

  const [showAddressModal, setShowAddressModal] = useState<boolean>(false);
  const [showPasswordModal, setShowPasswordModal] = useState<boolean>(false);
  const [showDeleteModal, setShowDeleteModal] = useState<boolean>(false);

  const [addressForm, setAddressForm] = useState<ShippingAddress>({
    fullName: '',
    phone: '',
    addressLine1: '',
    addressLine2: '',
    city: '',
    state: '',
    postalCode: '',
    country: ''
  });

  const [currentPassword, setCurrentPassword] = useState<string>('');
  const [newPassword, setNewPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');

  const [deletePassword, setDeletePassword] = useState<string>('');

  // Admin store settings states
  const [storeName, setStoreName] = useState('TastyHub');
  const [storeStatus, setStoreStatus] = useState<'Open' | 'Closed'>('Open');
  const [freeDeliveryMin, setFreeDeliveryMin] = useState(500);
  const [deliveryFee, setDeliveryFee] = useState(40);
  const [supportEmail, setSupportEmail] = useState('support@tastyhub.com');
  const [supportPhone, setSupportPhone] = useState('+91 9876543210');
  const [savingSettings, setSavingSettings] = useState(false);

  const [orders, setOrders] = useState<any[]>([]);
  const [loadingOrders, setLoadingOrders] = useState<boolean>(false);
  const [myGiftCards, setMyGiftCards] = useState<IGiftCard[]>([]);
  const totalGiftCardBalance = myGiftCards.reduce((acc, gc) => acc + (gc.balance || 0), 0);
  const [loadingGiftCards, setLoadingGiftCards] = useState<boolean>(false);
  const [coupons, setCoupons] = useState<ICoupon[]>([]);
  const [loadingCoupons, setLoadingCoupons] = useState<boolean>(false);

  const [selectedPresetAmount, setSelectedPresetAmount] = useState<number>(1000);
  const [customAmount, setCustomAmount] = useState<string>('');
  const [giftCardRecipientEmail, setGiftCardRecipientEmail] = useState<string>('');
  const [purchasing, setPurchasing] = useState<boolean>(false);
  const [purchaseModalOpen, setPurchaseModalOpen] = useState<boolean>(false);
  const [redeemModalOpen, setRedeemModalOpen] = useState<boolean>(false);
  const [redeemCode, setRedeemCode] = useState<string>('');
  const [redeeming, setRedeeming] = useState<boolean>(false);
  const [successCard, setSuccessCard] = useState<{ code: string; amount: number; isSelf: boolean } | null>(null);
  const [showSuccessModal, setShowSuccessModal] = useState<boolean>(false);

  const [selectedOrder, setSelectedOrder] = useState<any>(null);
  const [isModalVisible, setIsModalVisible] = useState<boolean>(false);
  const [selectedOrderForStatus, setSelectedOrderForStatus] = useState<any>(null);
  const [isStatusModalVisible, setIsStatusModalVisible] = useState<boolean>(false);
  const [cancelReasonDialogVisible, setCancelReasonDialogVisible] = useState<boolean>(false);
  const [cancelReasonOption, setCancelReasonOption] = useState<string>('');
  const [cancelReasonCustomText, setCancelReasonCustomText] = useState<string>('');
  const [orderToCancel, setOrderToCancel] = useState<any>(null);
  const [retryLoading, setRetryLoading] = useState<boolean>(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const receiptContentRef = useRef<HTMLDivElement>(null);

  const [isProductReviewVisible, setIsProductReviewVisible] = useState<boolean>(false);
  const [isDeliveryReviewVisible, setIsDeliveryReviewVisible] = useState<boolean>(false);
  const [selectedOrderForReview, setSelectedOrderForReview] = useState<any>(null);
  const [productReviews, setProductReviews] = useState<{ [productId: string]: { rating: number; review: string; name: string; image: string } }>({});
  const [deliveryRating, setDeliveryRating] = useState<number>(5);
  const [deliveryFeedback, setDeliveryFeedback] = useState<string>('');
  const [submittingReview, setSubmittingReview] = useState<boolean>(false);

  const resolvedProfileImage =
    imageUrl ||
    profileData?.image ||
    authContext?.user?.image ||
    'https://www.gravatar.com/avatar/00000000000000000000000000000000?d=mp&f=y';

  const backendUrl = import.meta.env.VITE_BACKEND_URL;
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchSettings = async () => {
    try {
      const token = authContext?.token || localStorage.getItem('token');
      const response = await axios.get(`${backendUrl}/api/auth/settings`, {
        headers: { Authorization: `Bearer ${token}` },
        withCredentials: true
      });
      if (response.data.success && response.data.settings) {
        const s = response.data.settings;
        setStoreName(s.storeName || 'TastyHub');
        setStoreStatus(s.storeStatus || 'Open');
        setFreeDeliveryMin(s.freeDeliveryMinAmount ?? 500);
        setDeliveryFee(s.flatDeliveryFee ?? 40);
        setSupportEmail(s.supportEmail || 'support@tastyhub.com');
        setSupportPhone(s.supportPhone || '+91 9876543210');
      }
    } catch (err) {
      console.error('Error fetching system settings:', err);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSavingSettings(true);
      const token = authContext?.token || localStorage.getItem('token');
      const response = await axios.put(`${backendUrl}/api/auth/settings`, {
        storeName,
        storeStatus,
        freeDeliveryMinAmount: freeDeliveryMin,
        flatDeliveryFee: deliveryFee,
        supportEmail,
        supportPhone
      }, {
        headers: { Authorization: `Bearer ${token}` },
        withCredentials: true
      });
      if (response.data.success) {
        toast.current?.show({
          severity: 'success',
          summary: 'Settings Saved',
          detail: 'Store and delivery configurations updated successfully!'
        });
      }
    } catch (err: any) {
      console.error(err);
      toast.current?.show({
        severity: 'error',
        summary: 'Error',
        detail: err.response?.data?.message || 'Failed to update store settings'
      });
    } finally {
      setSavingSettings(false);
    }
  };

  const fetchUserProfile = async () => {
    try {
      setFetchLoading(true);
      const token = authContext?.token || localStorage.getItem('token');

      if (!token) {
        setFetchLoading(false);
        return;
      }

      const response = await axios.get(`${backendUrl}/api/auth/getme`, {
        headers: { Authorization: `Bearer ${token}` },
        withCredentials: true
      });

      if (response.data.success) {
        const user = response.data.user;
        setProfileData(user);
        setImageUrl(user.image || '');
        if (user.shippingAddress) {
          setAddressForm({
            fullName: user.shippingAddress.fullName || '',
            phone: user.shippingAddress.phone || '',
            addressLine1: user.shippingAddress.addressLine1 || '',
            addressLine2: user.shippingAddress.addressLine2 || '',
            city: user.shippingAddress.city || '',
            state: user.shippingAddress.state || '',
            postalCode: user.shippingAddress.postalCode || '',
            country: user.shippingAddress.country || ''
          });
        }
      }
    } catch (err: any) {
      console.error(err);
    } finally {
      setFetchLoading(false);
    }
  };

  const fetchOrdersList = async () => {
    const token = authContext?.token || localStorage.getItem('token');
    if (!token) return;
    try {
      setLoadingOrders(true);
      const res = await axios.get(`${backendUrl}/api/orders/myorders`, {
        headers: { Authorization: `Bearer ${token}` },
        withCredentials: true
      });
      if (res.data.success) {
        setOrders(res.data.orders || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingOrders(false);
    }
  };

  const fetchGiftCardsList = async () => {
    const token = authContext?.token || localStorage.getItem('token');
    if (!token) return;
    try {
      setLoadingGiftCards(true);
      const res = await axios.get(`${backendUrl}/api/promo/giftcards/my`, {
        headers: { Authorization: `Bearer ${token}` },
        withCredentials: true
      });
      if (res.data.success) {
        setMyGiftCards(res.data.giftCards || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingGiftCards(false);
    }
  };

  const fetchTransactionsList = async () => {
    const token = authContext?.token || localStorage.getItem('token');
    if (!token) return;
    try {
      await axios.get(`${backendUrl}/api/promo/transactions/my`, {
        headers: { Authorization: `Bearer ${token}` },
        withCredentials: true
      });
    } catch (err) {
      console.error(err);
    }
  };

  const fetchCouponsList = async () => {
    const token = authContext?.token || localStorage.getItem('token');
    if (!token) return;
    try {
      setLoadingCoupons(true);
      const res = await axios.get(`${backendUrl}/api/promo/coupons/announcements`, {
        headers: { Authorization: `Bearer ${token}` },
        withCredentials: true
      });
      if (res.data.success) {
        setCoupons(res.data.announcements || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingCoupons(false);
    }
  };

  useEffect(() => {
    fetchUserProfile();
  }, [authContext?.token]);

  useEffect(() => {
    const activeTabParam = searchParams.get('tab');
    if (activeTabParam === 'orders') {
      setActiveIndex(0);
    } else if (activeTabParam === 'giftcards') {
      setActiveIndex(1);
    } else if (activeTabParam === 'coupons') {
      setActiveIndex(2);
    } else {
      setActiveIndex(0);
    }
  }, [searchParams]);

  useEffect(() => {
    if (authContext?.user?.image) {
      setImageUrl(authContext.user.image);
    }
  }, [authContext?.user?.image]);

  useEffect(() => {
    if (profileData?.role === 'admin') {
      fetchSettings();
    }
    if (profileData?.role === 'user') {
      fetchOrdersList();
      fetchGiftCardsList();
      fetchTransactionsList();
      fetchCouponsList();

      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      document.body.appendChild(script);
      return () => {
        if (document.body.contains(script)) {
          document.body.removeChild(script);
        }
      };
    }
  }, [profileData?.role]);

  const triggerFileSelect = () => {
    if (imageUploading) return;
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setImageUploading(true);
      const formData = new FormData();
      formData.append('image', file);

      const token = authContext?.token || localStorage.getItem('token');
      const response = await axios.post(`${backendUrl}/api/auth/upload-image`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
          Authorization: `Bearer ${token}`
        },
        withCredentials: true
      });

      if (response.data.success) {
        setImageUrl(response.data.image);
        setProfileData(response.data.user);
        toast.current?.show({ severity: 'success', summary: 'Success', detail: 'Profile picture updated successfully' });

        if (authContext?.login && token) {
          authContext.login(response.data.user, token);
        }
      }
    } catch (err: any) {
      console.error(err);
      toast.current?.show({ severity: 'error', summary: 'Upload Failed', detail: err.response?.data?.message || 'Failed to upload photo' });
    } finally {
      setImageUploading(false);
    }
  };

  const handleAddressSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setActionLoading(true);
      const token = authContext?.token || localStorage.getItem('token');

      const response = await axios.put(`${backendUrl}/api/auth/updateprofile`, {
        shippingAddress: addressForm
      }, {
        headers: { Authorization: `Bearer ${token}` },
        withCredentials: true
      });

      if (response.data.success) {
        setProfileData(response.data.user);
        toast.current?.show({ severity: 'success', summary: 'Success', detail: 'Shipping address updated successfully' });
        setShowAddressModal(false);
      }
    } catch (err: any) {
      console.error(err);
      toast.current?.show({ severity: 'error', summary: 'Error', detail: err.response?.data?.message || 'Failed to update shipping address' });
    } finally {
      setActionLoading(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.current?.show({ severity: 'warn', summary: 'Validation Error', detail: 'New password and confirm password do not match' });
      return;
    }

    try {
      setActionLoading(true);
      const token = authContext?.token || localStorage.getItem('token');

      const response = await axios.put(`${backendUrl}/api/auth/update-password`, {
        currentPassword,
        newPassword
      }, {
        headers: { Authorization: `Bearer ${token}` },
        withCredentials: true
      });

      if (response.data.success) {
        toast.current?.show({ severity: 'success', summary: 'Success', detail: 'Password changed successfully' });
        setShowPasswordModal(false);
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
      }
    } catch (err: any) {
      console.error(err);
      toast.current?.show({ severity: 'error', summary: 'Error', detail: err.response?.data?.message || 'Failed to change password' });
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteAccountSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deletePassword) {
      toast.current?.show({ severity: 'warn', summary: 'Required', detail: 'Please enter your password to confirm account deletion' });
      return;
    }

    try {
      setActionLoading(true);
      const token = authContext?.token || localStorage.getItem('token');

      const response = await axios.delete(`${backendUrl}/api/auth/delete-account`, {
        headers: { Authorization: `Bearer ${token}` },
        data: { password: deletePassword },
        withCredentials: true
      });

      if (response.data.success) {
        toast.current?.show({ severity: 'success', summary: 'Success', detail: 'Your TastyHub account has been deleted.' });
        setShowDeleteModal(false);
        if (authContext?.logout) {
          await authContext.logout();
        }
        navigate('/');
      }
    } catch (err: any) {
      console.error(err);
      toast.current?.show({ severity: 'error', summary: 'Error', detail: err.response?.data?.message || 'Failed to delete account' });
    } finally {
      setActionLoading(false);
    }
  };

  const getPurchaseAmount = () => {
    if (customAmount) {
      const parsed = parseFloat(customAmount);
      return isNaN(parsed) ? 0 : parsed;
    }
    return selectedPresetAmount;
  };

  const handlePurchaseGiftCard = async () => {
    const amount = getPurchaseAmount();
    if (amount <= 0) {
      toast.current?.show({ severity: 'warn', summary: 'Invalid Amount', detail: 'Please select or enter a valid gift card purchase amount' });
      return;
    }

    try {
      setPurchasing(true);
      const keyRes = await axios.get<{ key: string }>(`${backendUrl}/razorpay/getkey`);
      const razorpayKey = keyRes.data.key;

      const processRes = await axios.post(`${backendUrl}/razorpay/payment/process`, { amount }, { withCredentials: true });
      if (!processRes.data.success) {
        throw new Error('Razorpay process failed');
      }

      const rzpOrder = processRes.data.order;

      const options = {
        key: razorpayKey,
        amount: rzpOrder.amount,
        currency: 'INR',
        name: 'TastyHub Gift Cards',
        description: `Purchase ₹${amount} Gift Card`,
        order_id: rzpOrder.id,
        prefill: {
          name: profileData?.name || '',
          email: profileData?.email || '',
        },
        theme: { color: '#15803d' },
        handler: async function (response: any) {
          if (response.razorpay_payment_id) {
            try {
              const res = await axios.post(`${backendUrl}/api/promo/giftcards`, {
                amount,
                recipientEmail: giftCardRecipientEmail || undefined,
                paymentId: response.razorpay_payment_id
              }, {
                headers: { Authorization: `Bearer ${authContext?.token}` },
                withCredentials: true
              });

              if (res.data.success) {
                const isSelf = !giftCardRecipientEmail || giftCardRecipientEmail.trim().toLowerCase() === authContext?.user?.email.toLowerCase();
                setSuccessCard({
                  code: res.data.giftCard.code,
                  amount,
                  isSelf
                });
                setCustomAmount('');
                setGiftCardRecipientEmail('');
                setPurchaseModalOpen(false);
                setShowSuccessModal(true);
                fetchGiftCardsList();
              }
            } catch (err: any) {
              toast.current?.show({ severity: 'error', summary: 'Activation Error', detail: err.response?.data?.message || 'Failed to record gift card' });
            }
          }
        },
        modal: {
          ondismiss: function () {
            setPurchasing(false);
          }
        }
      };

      const rzp = new (window as any).Razorpay(options);
      rzp.open();
    } catch (err: any) {
      console.error(err);
      toast.current?.show({ severity: 'error', summary: 'Payment Error', detail: 'Razorpay checkout initialization failed' });
      setPurchasing(false);
    }
  };

  const handleRedeemGiftCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!redeemCode.trim()) return;

    try {
      setRedeeming(true);
      const config = { headers: { Authorization: `Bearer ${authContext?.token}` }, withCredentials: true };
      const res = await axios.post(`${backendUrl}/api/promo/giftcards/redeem`, { code: redeemCode.trim() }, config);

      if (res.data.success) {
        toast.current?.show({ severity: 'success', summary: 'Redeemed', detail: res.data.message || 'Wallet balance updated!' });
        if (authContext?.login && authContext.user && authContext.token && res.data.walletBalance !== undefined) {
          authContext.login({ ...authContext.user, walletBalance: res.data.walletBalance } as any, authContext.token);
          setProfileData(prev => prev ? { ...prev, walletBalance: res.data.walletBalance } : null);
        }
        setRedeemModalOpen(false);
        setRedeemCode('');
        fetchGiftCardsList();
        fetchTransactionsList();
      }
    } catch (err: any) {
      toast.current?.show({ severity: 'error', summary: 'Failed', detail: err.response?.data?.message || 'Invalid or expired Gift Card' });
    } finally {
      setRedeeming(false);
    }
  };

  const handleDirectRedeem = async (code: string) => {
    if (!code.trim()) return;
    try {
      setRedeemCode(code);
      setRedeeming(true);
      const config = { headers: { Authorization: `Bearer ${authContext?.token}` }, withCredentials: true };
      const res = await axios.post(`${backendUrl}/api/promo/giftcards/redeem`, { code: code.trim() }, config);

      if (res.data.success) {
        toast.current?.show({ severity: 'success', summary: 'Redeemed', detail: res.data.message || 'Wallet balance updated!' });
        if (authContext?.login && authContext.user && authContext.token && res.data.walletBalance !== undefined) {
          authContext.login({ ...authContext.user, walletBalance: res.data.walletBalance } as any, authContext.token);
          setProfileData(prev => prev ? { ...prev, walletBalance: res.data.walletBalance } : null);
        }
        fetchGiftCardsList();
        fetchTransactionsList();
      }
    } catch (err: any) {
      toast.current?.show({ severity: 'error', summary: 'Failed', detail: err.response?.data?.message || 'Invalid or expired Gift Card' });
    } finally {
      setRedeeming(false);
      setRedeemCode('');
    }
  };

  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    toast.current?.show({ severity: 'info', summary: 'Copied', detail: 'Code copied to clipboard' });
  };

  const showModal = (order: any) => {
    setSelectedOrder(order);
    setIsModalVisible(true);
  };

  const showStatusModal = (order: any) => {
    setSelectedOrderForStatus(order);
    setIsStatusModalVisible(true);
  };

  const handleInitiateCancel = (order: any) => {
    setOrderToCancel(order);
    setCancelReasonOption('Changed my mind');
    setCancelReasonCustomText('');
    setCancelReasonDialogVisible(true);
  };

  const handleConfirmCancelOrder = async () => {
    if (!orderToCancel) return;
    
    const finalReason = cancelReasonOption === 'Other' ? cancelReasonCustomText : cancelReasonOption;
    if (!finalReason.trim()) {
      toast.current?.show({
        severity: 'warn',
        summary: 'Reason Required',
        detail: 'Please select or enter a cancellation reason.'
      });
      return;
    }
    
    try {
      const token = authContext?.token || localStorage.getItem('token');
      const config = {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        withCredentials: true,
      };
      
      const response = await axios.patch(
        `${backendUrl}/api/orders/${orderToCancel._id}/cancel`,
        { reason: finalReason },
        config
      );
      
      if (response.data.success) {
        toast.current?.show({
          severity: 'success',
          summary: 'Order Cancelled',
          detail: 'Your order has been cancelled successfully.'
        });
        setCancelReasonDialogVisible(false);
        setIsStatusModalVisible(false);
        setSelectedOrderForStatus(null);
        setOrderToCancel(null);
        fetchOrdersList();
      }
    } catch (err: any) {
      toast.current?.show({
        severity: 'error',
        summary: 'Cancellation Failed',
        detail: err.response?.data?.message || 'Failed to cancel the order.'
      });
    }
  };

  const handleRetryOrder = async (orderId: string) => {
    try {
      setRetryLoading(true);
      const token = authContext?.token || localStorage.getItem('token');
      const config = {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        withCredentials: true,
      };
      
      const response = await axios.patch(
        `${backendUrl}/api/orders/${orderId}/retry`,
        {},
        config
      );
      
      if (response.data.success) {
        toast.current?.show({
          severity: 'success',
          summary: 'Search Restarted',
          detail: 'Searching for a new delivery partner.'
        });
        if (selectedOrderForStatus && selectedOrderForStatus._id === orderId) {
          setSelectedOrderForStatus(response.data.order);
        }
        fetchOrdersList();
      }
    } catch (err: any) {
      toast.current?.show({
        severity: 'error',
        summary: 'Request Failed',
        detail: err.response?.data?.message || 'Failed to restart search.'
      });
    } finally {
      setRetryLoading(false);
    }
  };

  const openProductReviewModal = async (order: any) => {
    setSelectedOrderForReview(order);
    setSubmittingReview(true);
    try {
      const response = await axios.get(`${backendUrl}/api/products/getallproducts`);
      if (response.data.success) {
        const allProducts = response.data.data;
        const initialReviews: { [productId: string]: { rating: number; review: string; name: string; image: string } } = {};
        
        order.items?.forEach((item: any) => {
          const matchingProduct = allProducts.find(
            (p: any) => (p.title || p.name || '').toLowerCase() === (item.name || '').toLowerCase()
          );
          if (matchingProduct) {
            initialReviews[matchingProduct._id] = {
              rating: 5,
              review: '',
              name: item.name,
              image: item.image
            };
          }
        });
        
        setProductReviews(initialReviews);
        setIsProductReviewVisible(true);
      } else {
        toast.current?.show({ severity: 'error', summary: 'Error', detail: 'Failed to retrieve product details for reviews' });
      }
    } catch (err) {
      console.error(err);
      toast.current?.show({ severity: 'error', summary: 'Error', detail: 'Could not load product details' });
    } finally {
      setSubmittingReview(false);
    }
  };

  const submitProductReviews = async () => {
    const productIds = Object.keys(productReviews);
    if (productIds.length === 0) {
      toast.current?.show({ severity: 'warn', summary: 'Warning', detail: 'No products found to rate' });
      return;
    }

    setSubmittingReview(true);
    try {
      const token = authContext?.token || localStorage.getItem('token');
      const config = {
        headers: { Authorization: `Bearer ${token}` },
        withCredentials: true
      };

      const promises = productIds.map(productId => {
        const { rating, review } = (productReviews as any)[productId];
        return axios.post(
          `${backendUrl}/api/reviews/products/${productId}`,
          {
            rating,
            review: review.trim() || 'Excellent food and taste!',
            orderId: selectedOrderForReview._id
          },
          config
        );
      });

      await Promise.all(promises);

      toast.current?.show({ severity: 'success', summary: 'Success', detail: 'Thank you! Product reviews submitted successfully.' });
      setIsProductReviewVisible(false);
      setSelectedOrderForReview(null);
      fetchOrdersList();
    } catch (err: any) {
      console.error(err);
      toast.current?.show({
        severity: 'error',
        summary: 'Failed',
        detail: err.response?.data?.message || 'Failed to submit product reviews'
      });
    } finally {
      setSubmittingReview(false);
    }
  };

  const openDeliveryReviewModal = (order: any) => {
    setSelectedOrderForReview(order);
    setDeliveryRating(5);
    setDeliveryFeedback('');
    setIsDeliveryReviewVisible(true);
  };

  const submitDeliveryReview = async () => {
    if (!selectedOrderForReview?.deliveryExecutive) {
      toast.current?.show({ severity: 'error', summary: 'Error', detail: 'No delivery partner assigned to this order' });
      return;
    }

    setSubmittingReview(true);
    try {
      const token = authContext?.token || localStorage.getItem('token');
      const config = {
        headers: { Authorization: `Bearer ${token}` },
        withCredentials: true
      };

      const executiveId = typeof selectedOrderForReview.deliveryExecutive === 'object'
        ? selectedOrderForReview.deliveryExecutive._id
        : selectedOrderForReview.deliveryExecutive;

      const response = await axios.post(
        `${backendUrl}/api/reviews/delivery/${executiveId}`,
        {
          rating: deliveryRating,
          feedback: deliveryFeedback.trim() || 'Great delivery service!',
          orderId: selectedOrderForReview._id
        },
        config
      );

      if (response.data.success) {
        toast.current?.show({
          severity: 'success',
          summary: 'Feedback Submitted',
          detail: response.data.message || 'Thank you for rating your delivery partner!'
        });
        setIsDeliveryReviewVisible(false);
        setSelectedOrderForReview(null);
        fetchOrdersList();
      }
    } catch (err: any) {
      console.error(err);
      toast.current?.show({
        severity: 'error',
        summary: 'Failed',
        detail: err.response?.data?.message || 'Failed to submit delivery feedback'
      });
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleDownloadReceipt = async () => {
    if (!receiptContentRef.current || !selectedOrder) {
      toast.current?.show({ severity: 'error', summary: 'Error', detail: 'Content not found' });
      return;
    }

    setIsDownloading(true);
    try {
      const canvas = await html2canvas(receiptContentRef.current, { scale: 3, useCORS: true, backgroundColor: '#ffffff' });
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'px', format: [canvas.width, canvas.height] });
      pdf.addImage(imgData, 'PNG', 0, 0, canvas.width, canvas.height);
      pdf.save(`Receipt-Order-${selectedOrder._id}.pdf`);
      toast.current?.show({ severity: 'success', summary: 'Downloaded', detail: 'Receipt PDF generated successfully!' });
    } catch (err) {
      console.error(err);
      toast.current?.show({ severity: 'error', summary: 'Failed', detail: 'Failed to download receipt' });
    } finally {
      setIsDownloading(false);
    }
  };

  const presetButtonStyle = (amount: number) => ({
    padding: '0.85rem 1.5rem',
    borderRadius: '10px',
    border: `2px solid ${selectedPresetAmount === amount && !customAmount ? '#15803d' : '#e5e7eb'}`,
    backgroundColor: selectedPresetAmount === amount && !customAmount ? '#dcfce7' : '#ffffff',
    color: selectedPresetAmount === amount && !customAmount ? '#15803d' : '#374151',
    fontWeight: 700,
    cursor: 'pointer',
    flex: 1,
    textAlign: 'center' as const
  });

  // Filtered orders memo
  const filteredOrders = useMemo(() => {
    return orders.filter(order => {
      if (orderFilter === 'Active') {
        if (['Delivered', 'Cancelled', 'Refunded'].includes(order.deliveryStatus)) return false;
      } else if (orderFilter === 'Delivered') {
        if (order.deliveryStatus !== 'Delivered') return false;
      } else if (orderFilter === 'Cancelled') {
        if (!['Cancelled', 'Refunded'].includes(order.deliveryStatus)) return false;
      }

      if (orderSearch.trim()) {
        const q = orderSearch.toLowerCase();
        const matchId = order._id?.toLowerCase().includes(q);
        const matchItem = order.items?.some((it: any) => it.name?.toLowerCase().includes(q));
        if (!matchId && !matchItem) return false;
      }

      return true;
    });
  }, [orders, orderFilter, orderSearch]);

  const statusColors: { [key: string]: 'success' | 'info' | 'warning' | 'danger' | 'secondary' } = {
    'Pending': 'warning',
    'Accepted': 'info',
    'Preparing': 'info',
    'Pickup': 'info',
    'Out for Delivery': 'success',
    'Shipped': 'success',
    'Delivered': 'success',
    'Cancelled': 'danger',
    'Refunded': 'info'
  };

  if (fetchLoading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '65vh', flexDirection: 'column', gap: '1rem' }}>
        <i className="pi pi-spin pi-spinner" style={{ fontSize: '2.5rem', color: '#15803d' }} />
        <span style={{ color: '#15803d', fontWeight: 600 }}>Loading profile dashboard...</span>
      </div>
    );
  }

  const hasAddress = Boolean(profileData?.shippingAddress && Object.values(profileData.shippingAddress).some(val => typeof val === 'string' && val.trim().length > 0));

  // Admin View
  if (profileData?.role === 'admin') {
    return (
      <div className="profile-page-wrapper">
        <Toast ref={toast} className="custom-toast" />
        <div className="profile-card" style={{ marginBottom: '1.5rem', background: 'linear-gradient(135deg, #15803d 0%, #166534 100%)', color: 'white', padding: '1.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
              <div style={{ position: 'relative', cursor: 'pointer' }} onClick={triggerFileSelect}>
                <img
                  src={resolvedProfileImage}
                  alt={profileData?.name || 'Admin'}
                  style={{ width: '75px', height: '75px', borderRadius: '50%', objectFit: 'cover', border: '3px solid rgba(255,255,255,0.4)' }}
                />
                <div style={{ position: 'absolute', bottom: 0, right: 0, background: '#ffffff', color: '#15803d', width: '24px', height: '24px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid #15803d' }}>
                  <i className="pi pi-camera" style={{ fontSize: '0.65rem' }}></i>
                </div>
              </div>
              <input type="file" ref={fileInputRef} onChange={handleFileChange} accept="image/*" style={{ display: 'none' }} />
              <div>
                <h2 style={{ fontSize: '1.5rem', fontWeight: 800, margin: 0, color: '#fff' }}>Admin Dashboard & Settings</h2>
                <p style={{ margin: '0.2rem 0', color: '#dcfce7', fontSize: '0.85rem' }}>{profileData?.email}</p>
                <PrimeTag value="ADMINISTRATOR" severity="success" style={{ fontSize: '0.7rem', fontWeight: 700 }} />
              </div>
            </div>
            <div style={{ display: 'flex', gap: '0.75rem' }}>
              <Button label="Change Password" icon="pi pi-key" severity="success" outlined onClick={() => setShowPasswordModal(true)} style={{ background: 'white', fontWeight: 700, borderRadius: '8px' }} />
            </div>
          </div>
        </div>

        <div className="profile-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #f1f5f9', paddingBottom: '1rem', marginBottom: '1.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <i className="pi pi-cog" style={{ color: '#15803d', fontSize: '1.4rem' }}></i>
              <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800, color: '#111827' }}>Store & Delivery Configuration</h3>
            </div>
            <PrimeTag value={storeStatus === 'Open' ? 'ACCEPTING ORDERS' : 'PAUSED'} severity={storeStatus === 'Open' ? 'success' : 'danger'} style={{ borderRadius: '6px', padding: '4px 10px' }} />
          </div>

          <form onSubmit={handleSaveSettings} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1.5rem' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              <label style={{ fontSize: '0.82rem', fontWeight: 700, color: '#4b5563' }}>Store Brand Name *</label>
              <InputText value={storeName} onChange={(e) => setStoreName(e.target.value)} required style={styles.formInput} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              <label style={{ fontSize: '0.82rem', fontWeight: 700, color: '#4b5563' }}>Restaurant Status *</label>
              <Dropdown value={storeStatus} options={[{ label: 'Open (Accept Orders)', value: 'Open' }, { label: 'Closed (Pause Orders)', value: 'Closed' }]} onChange={(e) => setStoreStatus(e.value as any)} style={{ width: '100%', borderRadius: '10px' }} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              <label style={{ fontSize: '0.82rem', fontWeight: 700, color: '#4b5563' }}>Free Delivery Min amount (₹) *</label>
              <InputText type="number" value={String(freeDeliveryMin)} onChange={(e) => setFreeDeliveryMin(Number(e.target.value))} required style={styles.formInput} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              <label style={{ fontSize: '0.82rem', fontWeight: 700, color: '#4b5563' }}>Flat Delivery Fee (₹) *</label>
              <InputText type="number" value={String(deliveryFee)} onChange={(e) => setDeliveryFee(Number(e.target.value))} required style={styles.formInput} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              <label style={{ fontSize: '0.82rem', fontWeight: 700, color: '#4b5563' }}>Catering Support Email *</label>
              <InputText type="email" value={supportEmail} onChange={(e) => setSupportEmail(e.target.value)} required style={styles.formInput} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              <label style={{ fontSize: '0.82rem', fontWeight: 700, color: '#4b5563' }}>Support Contact Phone *</label>
              <InputText value={supportPhone} onChange={(e) => setSupportPhone(e.target.value)} required style={styles.formInput} />
            </div>
            <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end', borderTop: '1px solid #f3f4f6', paddingTop: '1.25rem', marginTop: '0.5rem' }}>
              <Button type="submit" label="Save Settings" icon="pi pi-check" severity="success" loading={savingSettings} style={{ borderRadius: '8px', padding: '10px 20px', fontWeight: 'bold' }} />
            </div>
          </form>
        </div>

        {/* Password Modal */}
        <Dialog visible={showPasswordModal} onHide={() => setShowPasswordModal(false)} header={<div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}><i className="pi pi-key" style={{ color: '#15803d' }}></i><span>Update Password</span></div>} style={{ width: '420px', maxWidth: '95vw' }} modal>
          <form onSubmit={handlePasswordSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1rem' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}><label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Current Password *</label><InputText type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required style={styles.formInput} /></div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}><label style={{ fontSize: '0.8rem', fontWeight: 600 }}>New Password *</label><InputText type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required style={styles.formInput} /></div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}><label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Confirm New Password *</label><InputText type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required style={styles.formInput} /></div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem', borderTop: '1px solid #f3f4f6', paddingTop: '1rem' }}>
              <Button type="button" label="Cancel" severity="secondary" outlined onClick={() => setShowPasswordModal(false)} />
              <Button type="submit" label="Update Password" severity="success" loading={actionLoading} />
            </div>
          </form>
        </Dialog>
      </div>
    );
  }

  // Delivery Executive View
  if (profileData?.role === 'delivery_executive') {
    return (
      <div className="profile-page-wrapper">
        <Toast ref={toast} className="custom-toast" />
        <div className="profile-card" style={{ marginBottom: '1.5rem', background: 'linear-gradient(135deg, #15803d 0%, #166534 100%)', color: 'white', padding: '1.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
              <img
                src={resolvedProfileImage}
                alt={profileData?.name || 'Delivery Partner'}
                style={{ width: '75px', height: '75px', borderRadius: '50%', objectFit: 'cover', border: '3px solid rgba(255,255,255,0.4)' }}
              />
              <div>
                <h2 style={{ fontSize: '1.5rem', fontWeight: 800, margin: 0, color: '#fff' }}>{profileData?.name}</h2>
                <p style={{ margin: '0.2rem 0', color: '#dcfce7', fontSize: '0.85rem' }}>{profileData?.email}</p>
                <PrimeTag value="DELIVERY PARTNER" severity="info" style={{ fontSize: '0.7rem', fontWeight: 700 }} />
              </div>
            </div>
            <Button label="Change Password" icon="pi pi-key" severity="success" outlined onClick={() => setShowPasswordModal(true)} style={{ background: 'white', fontWeight: 700, borderRadius: '8px' }} />
          </div>
        </div>

        <div className="profile-card">
          <h3 style={{ margin: '0 0 1.25rem 0', fontSize: '1.2rem', fontWeight: 800, color: '#111827' }}>Duty Status & Preferences</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.5rem' }}>
            <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Approval Status</span>
              <div style={{ fontSize: '1.1rem', fontWeight: 800, color: profileData?.deliveryStatus === 'Approved' ? '#16a34a' : '#ea580c', marginTop: '0.25rem' }}>
                {profileData?.deliveryStatus?.toUpperCase()}
              </div>
            </div>

            <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Availability Switch</span>
              <Dropdown
                value={profileData?.isAvailable ? 'available' : 'offline'}
                options={[{ label: 'Online / Available for Duty', value: 'available' }, { label: 'Offline / Duty ended', value: 'offline' }]}
                onChange={(e) => {
                  const val = e.value === 'available';
                  const token = authContext?.token || localStorage.getItem('token');
                  axios.put(`${backendUrl}/api/auth/updateprofile`, { isAvailable: val }, { headers: { Authorization: `Bearer ${token}` } }).then(res => {
                    if (res.data.success) {
                      setProfileData(prev => prev ? { ...prev, isAvailable: val } : null);
                      toast.current?.show({ severity: 'success', summary: 'Status Updated', detail: `Availability set to ${val ? 'Online' : 'Offline'}` });
                    }
                  });
                }}
                style={{ marginTop: '0.35rem', width: '100%', borderRadius: '8px' }}
              />
            </div>
          </div>
        </div>

        {/* Password Modal */}
        <Dialog visible={showPasswordModal} onHide={() => setShowPasswordModal(false)} header={<div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}><i className="pi pi-key" style={{ color: '#15803d' }}></i><span>Update Password</span></div>} style={{ width: '420px', maxWidth: '95vw' }} modal>
          <form onSubmit={handlePasswordSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1rem' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}><label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Current Password *</label><InputText type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required style={styles.formInput} /></div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}><label style={{ fontSize: '0.8rem', fontWeight: 600 }}>New Password *</label><InputText type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required style={styles.formInput} /></div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}><label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Confirm New Password *</label><InputText type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required style={styles.formInput} /></div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem', borderTop: '1px solid #f3f4f6', paddingTop: '1rem' }}>
              <Button type="button" label="Cancel" severity="secondary" outlined onClick={() => setShowPasswordModal(false)} />
              <Button type="submit" label="Update Password" severity="success" loading={actionLoading} />
            </div>
          </form>
        </Dialog>
      </div>
    );
  }

  // ---------------- Customer / User Unified View (30% Sidebar on Left, 70% Tabs on Right) ----------------
  return (
    <div className="profile-page-wrapper">
      <Toast ref={toast} className="custom-toast" />

      {/* Main 2-Column Responsive Layout */}
      <div className="profile-layout">
        
        {/* ================= LEFT SIDEBAR: 30% Personal Details ================= */}
        <aside className="profile-sidebar">
          
          {/* Card 1: User Identity & Account Card */}
          <div className="profile-hero-card">
            <div className="profile-hero-top">
              <div className="profile-avatar-wrapper" onClick={triggerFileSelect} title="Click to upload profile photo">
                <img
                  src={resolvedProfileImage}
                  alt={profileData?.name || 'User Profile'}
                  referrerPolicy="no-referrer"
                  className="profile-avatar-img"
                  onError={(e) => {
                    const target = e.currentTarget;
                    target.onerror = null;
                    target.src = 'https://www.gravatar.com/avatar/00000000000000000000000000000000?d=mp&f=y';
                  }}
                />
                <div className="profile-avatar-camera-btn">
                  <i className={imageUploading ? "pi pi-spin pi-spinner" : "pi pi-camera"} style={{ fontSize: '0.7rem' }} />
                </div>
              </div>
              <input type="file" ref={fileInputRef} onChange={handleFileChange} accept="image/*" style={{ display: 'none' }} />

              <div className="profile-hero-details">
                <h2 className="profile-user-name">{profileData?.name || authContext?.user?.name || 'Gourmet Foodie'}</h2>
                <p className="profile-user-email">{profileData?.email || authContext?.user?.email}</p>

                <div className="profile-user-meta">
                  <PrimeTag
                    value={profileData?.role?.toUpperCase() || 'CUSTOMER'}
                    severity="success"
                    style={{ fontSize: '0.7rem', fontWeight: 800, padding: '2px 7px', borderRadius: '6px' }}
                  />
                  {profileData?.createdAt && (
                    <span style={{ fontSize: '0.72rem', color: '#64748b', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                      <i className="pi pi-calendar" style={{ fontSize: '0.7rem' }} /> Joined {new Date(profileData.createdAt).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Change Password & Delete Account buttons inside this card */}
            <div className="profile-hero-actions">
              <Button
                label="Change Password"
                icon="pi pi-key"
                severity="success"
                outlined
                onClick={() => setShowPasswordModal(true)}
              />
              <Button
                label="Delete Account"
                icon="pi pi-trash"
                severity="danger"
                text
                onClick={() => setShowDeleteModal(true)}
              />
            </div>
          </div>

          {/* Card 2: Wallet Balance Widget */}
          <div className="profile-wallet-card">
            <div className="profile-wallet-header">
              <span className="profile-wallet-label">Dining Wallet</span>
              <i className="pi pi-wallet" style={{ fontSize: '1.25rem', color: '#bbf7d0' }} />
            </div>
            <div className="profile-wallet-amount">
              ₹{((profileData?.walletBalance || 0) + totalGiftCardBalance).toFixed(2)}
            </div>
            <div className="profile-wallet-subtext">
              Usable on all orders & automatic instant checkout discounts
            </div>
            <div className="profile-wallet-actions">
              <button
                type="button"
                className="profile-wallet-btn profile-wallet-btn-primary"
                onClick={() => setPurchaseModalOpen(true)}
              >
                <i className="pi pi-plus" /> Buy Gift Card
              </button>
              <button
                type="button"
                className="profile-wallet-btn profile-wallet-btn-secondary"
                onClick={() => setRedeemModalOpen(true)}
              >
                <i className="pi pi-ticket" /> Redeem Code
              </button>
            </div>
          </div>

          {/* Card 3: Default Shipping Address Card */}
          <div className="profile-card">
            <div className="profile-card-header">
              <div className="profile-card-header-left">
                <div className="profile-card-header-icon">
                  <i className="pi pi-map-marker" />
                </div>
                <h3 className="profile-card-title">Delivery Address</h3>
              </div>
              <Button
                label={hasAddress ? "Edit" : "Add"}
                icon="pi pi-pencil"
                severity="success"
                text
                onClick={() => setShowAddressModal(true)}
                style={{ fontSize: '0.8rem', padding: '0 4px', fontWeight: 700 }}
              />
            </div>

            {!hasAddress ? (
              <div className="profile-address-empty">
                <i className="pi pi-map" style={{ fontSize: '2rem', color: '#86efac', marginBottom: '0.5rem', display: 'block' }} />
                <p style={{ margin: '0 0 0.75rem 0', fontSize: '0.82rem', fontWeight: 600 }}>No delivery address set yet</p>
                <Button
                  label="Add Delivery Address"
                  icon="pi pi-plus"
                  severity="success"
                  onClick={() => setShowAddressModal(true)}
                  style={{ borderRadius: '8px', fontSize: '0.8rem', padding: '6px 12px' }}
                />
              </div>
            ) : (
              <div className="profile-address-grid">
                {/* First Row: Name and Contact */}
                <div className="profile-address-item">
                  <i className="pi pi-user profile-address-item-icon" />
                  <div className="profile-address-item-content">
                    <span className="profile-address-label">Recipient</span>
                    <span className="profile-address-val">{profileData?.shippingAddress?.fullName}</span>
                  </div>
                </div>

                <div className="profile-address-item">
                  <i className="pi pi-phone profile-address-item-icon" />
                  <div className="profile-address-item-content">
                    <span className="profile-address-label">Contact</span>
                    <span className="profile-address-val">{profileData?.shippingAddress?.phone}</span>
                  </div>
                </div>

                {/* Second Row: Street Address */}
                <div className="profile-address-item full-width">
                  <i className="pi pi-home profile-address-item-icon" />
                  <div className="profile-address-item-content">
                    <span className="profile-address-label">Street Address</span>
                    <span className="profile-address-val">
                      {profileData?.shippingAddress?.addressLine1}
                      {profileData?.shippingAddress?.addressLine2 && `, ${profileData.shippingAddress.addressLine2}`}
                    </span>
                  </div>
                </div>

                {/* Third Row: Location */}
                <div className="profile-address-item full-width">
                  <i className="pi pi-map profile-address-item-icon" />
                  <div className="profile-address-item-content">
                    <span className="profile-address-label">Location</span>
                    <span className="profile-address-val">
                      {profileData?.shippingAddress?.city}, {profileData?.shippingAddress?.state} - {profileData?.shippingAddress?.postalCode}, {profileData?.shippingAddress?.country}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

        </aside>

        {/* ================= RIGHT AREA: 70% Order Details, Giftcards, and Coupons ================= */}
        <main className="profile-main-content">
          
          {/* Segmented Tab Navigation Header */}
          <div className="profile-tabs-header">
            <button
              type="button"
              className={`profile-tab-btn ${activeIndex === 0 ? 'active' : ''}`}
              onClick={() => setActiveIndex(0)}
            >
              <i className="pi pi-shopping-bag" />
              <span className="tab-title">Order Details</span>
              <span className="profile-tab-badge">{orders.length}</span>
            </button>

            <button
              type="button"
              className={`profile-tab-btn ${activeIndex === 1 ? 'active' : ''}`}
              onClick={() => setActiveIndex(1)}
            >
              <i className="pi pi-gift" />
              <span className="tab-title">Gift Cards</span>
              <span className="profile-tab-badge">{myGiftCards.length}</span>
            </button>

            <button
              type="button"
              className={`profile-tab-btn ${activeIndex === 2 ? 'active' : ''}`}
              onClick={() => setActiveIndex(2)}
            >
              <i className="pi pi-tag" />
              <span className="tab-title">Coupons</span>
              <span className="profile-tab-badge">{coupons.length}</span>
            </button>
          </div>

          {/* TAB 0: ORDER DETAILS */}
          {activeIndex === 0 && (
            <div className="profile-tab-pane">
              {/* Order Stats Overview */}
              <div className="profile-orders-stats">
                <div className="profile-order-stat-card">
                  <div className="profile-order-stat-val">{orders.length}</div>
                  <div className="profile-order-stat-label">Total Orders</div>
                </div>
                <div className="profile-order-stat-card">
                  <div className="profile-order-stat-val" style={{ color: '#0284c7' }}>
                    {orders.filter(o => !['Delivered', 'Cancelled', 'Refunded'].includes(o.deliveryStatus)).length}
                  </div>
                  <div className="profile-order-stat-label">In Progress</div>
                </div>
                <div className="profile-order-stat-card">
                  <div className="profile-order-stat-val" style={{ color: '#16a34a' }}>
                    {orders.filter(o => o.deliveryStatus === 'Delivered').length}
                  </div>
                  <div className="profile-order-stat-label">Delivered</div>
                </div>
                <div className="profile-order-stat-card">
                  <div className="profile-order-stat-val" style={{ color: '#15803d' }}>
                    ₹{orders.reduce((sum, o) => sum + (o.totalAmount || 0), 0).toFixed(0)}
                  </div>
                  <div className="profile-order-stat-label">Total Spent</div>
                </div>
              </div>

              {/* Filter and Search Bar */}
              <div className="profile-filter-bar">
                <div className="profile-filter-chips">
                  {(['All', 'Active', 'Delivered', 'Cancelled'] as const).map(filter => (
                    <button
                      key={filter}
                      type="button"
                      className={`profile-filter-chip ${orderFilter === filter ? 'active' : ''}`}
                      onClick={() => setOrderFilter(filter)}
                    >
                      {filter}
                    </button>
                  ))}
                </div>

                <IconField iconPosition="left" className="profile-search-field">
                  <InputIcon className="pi pi-search" />
                  <InputText
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="Search by ID or dish..."
                    className="profile-search-input"
                  />
                </IconField>
              </div>

              {/* Empty States */}
              {filteredOrders.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '3.5rem 1rem', background: '#f8fafc', borderRadius: '12px', border: '1px dashed #cbd5e1' }}>
                  <i className="pi pi-shopping-bag" style={{ fontSize: '2.5rem', color: '#94a3b8', marginBottom: '1rem', display: 'block' }} />
                  {orders.length === 0 ? (
                    <>
                      <h4 style={{ color: '#334155', margin: '0 0 0.5rem 0', fontWeight: 800, fontSize: '1.1rem' }}>No orders placed yet</h4>
                      <p style={{ color: '#64748b', margin: '0 0 1.25rem 0', fontSize: '0.85rem' }}>Explore our mouthwatering gourmet selections and have delicious meals delivered hot to your doorstep!</p>
                      <Button label="Explore Food Menu" icon="pi pi-arrow-right" severity="success" onClick={() => navigate('/user/menu-items')} style={{ borderRadius: '8px' }} />
                    </>
                  ) : (
                    <>
                      <h4 style={{ color: '#334155', margin: '0 0 0.5rem 0', fontWeight: 800 }}>No matching orders found</h4>
                      <p style={{ color: '#64748b', margin: '0 0 1rem 0', fontSize: '0.85rem' }}>No orders match your current filter or search criteria.</p>
                      <Button label="Clear Filters" severity="secondary" outlined onClick={() => { setOrderFilter('All'); setOrderSearch(''); }} style={{ borderRadius: '8px', fontSize: '0.8rem' }} />
                    </>
                  )}
                </div>
              ) : (
                <>
                  {/* Desktop Orders DataTable - 5 Columns Occupying Full Space */}
                  <div className="profile-desktop-table">
                    <DataTable
                      value={filteredOrders}
                      loading={loadingOrders}
                      paginator
                      rows={5}
                      rowsPerPageOptions={[5, 10, 20]}
                      className="p-datatable-striped"
                      tableStyle={{ width: '100%', minWidth: '100%' }}
                      style={{ fontSize: '13.5px', width: '100%' }}
                    >
                      <Column
                        header="ORDER ID"
                        body={(rowData) => (
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                            <code style={{ fontSize: '0.82rem', fontWeight: 700, color: '#0f172a', lineHeight: 1 }}>
                              #{rowData._id.substring(rowData._id.length - 8)}
                            </code>
                            <Button
                              icon="pi pi-copy"
                              className="p-button-text p-button-sm"
                              style={{ width: '22px', height: '22px', padding: 0, color: '#94a3b8', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                              onClick={() => handleCopyCode(rowData._id)}
                              tooltip="Copy Order ID"
                            />
                          </div>
                        )}
                        style={{ width: '18%' }}
                      />

                      <Column
                        header="DATE"
                        body={(rowData) => (
                          <span style={{ color: '#4b5563', fontSize: '13px', fontWeight: 500, lineHeight: 1, display: 'inline-flex', alignItems: 'center' }}>
                            {formatDate(rowData.createdAt)}
                          </span>
                        )}
                        style={{ width: '18%' }}
                      />

                      <Column
                        header="ORDER DETAILS"
                        body={(rowData) => (
                          <Button
                            label="Order Details"
                            icon="pi pi-eye"
                            className="p-button-outlined p-button-success p-button-sm"
                            style={{ borderRadius: '6px', fontWeight: 600, padding: '5px 12px', fontSize: '0.78rem', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                            onClick={() => showModal(rowData)}
                          />
                        )}
                        style={{ width: '20%' }}
                      />

                      <Column
                        header="STATUS"
                        body={(rowData) => (
                          <PrimeTag
                            value={rowData.deliveryStatus}
                            severity={statusColors[rowData.deliveryStatus] || 'secondary'}
                            style={{ borderRadius: '6px', padding: '4px 8px', fontWeight: 700, fontSize: '0.75rem', lineHeight: 1, display: 'inline-flex', alignItems: 'center' }}
                          />
                        )}
                        style={{ width: '18%' }}
                      />

                      <Column
                        header="ACTIONS"
                        body={(rowData) => {
                          const isDelivered = rowData.deliveryStatus === 'Delivered';
                          const isCancelled = rowData.deliveryStatus === 'Cancelled' || rowData.deliveryStatus === 'Refunded';

                          return (
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                              {!isCancelled && (
                                <Button
                                  icon="pi pi-map-marker"
                                  label="Track"
                                  className="p-button-text p-button-success p-button-sm"
                                  style={{ padding: '4px 8px', height: 'auto', minWidth: 'auto', fontWeight: 700, fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                                  onClick={() => showStatusModal(rowData)}
                                />
                              )}

                              {isDelivered && !rowData.isProductRated && (
                                <Button
                                  icon="pi pi-star"
                                  label="Rate Food"
                                  className="p-button-text p-button-warning p-button-sm"
                                  style={{ padding: '4px 8px', height: 'auto', minWidth: 'auto', color: '#f59e0b', fontWeight: 700, fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                                  onClick={() => openProductReviewModal(rowData)}
                                />
                              )}

                              {isDelivered && rowData.deliveryExecutive && !rowData.isDeliveryRated && (
                                <Button
                                  icon="pi pi-truck"
                                  label="Rate Driver"
                                  className="p-button-text p-button-info p-button-sm"
                                  style={{ padding: '4px 8px', height: 'auto', minWidth: 'auto', color: '#3b82f6', fontWeight: 700, fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                                  onClick={() => openDeliveryReviewModal(rowData)}
                                />
                              )}
                            </div>
                          );
                        }}
                        style={{ width: '26%' }}
                      />
                    </DataTable>
                  </div>

                  {/* Mobile Order Cards View (<= 768px) */}
                  <div className="profile-order-cards-mobile">
                    {filteredOrders.map(order => (
                      <div key={order._id} className="profile-order-card-item">
                        <div className="profile-order-card-item-header">
                          <div>
                            <span style={{ fontSize: '0.75rem', color: '#94a3b8', display: 'block' }}>Order ID</span>
                            <code style={{ fontWeight: 800, fontSize: '0.9rem', color: '#0f172a' }}>
                              #{order._id.substring(order._id.length - 8)}
                            </code>
                          </div>
                          <PrimeTag
                            value={order.deliveryStatus}
                            severity={statusColors[order.deliveryStatus] || 'secondary'}
                            style={{ borderRadius: '6px', padding: '4px 8px', fontWeight: 700, fontSize: '0.75rem' }}
                          />
                        </div>

                        <div className="profile-order-card-item-row">
                          <span style={{ color: '#64748b' }}>Date:</span>
                          <span style={{ fontWeight: 600 }}>{formatDate(order.createdAt)}</span>
                        </div>

                        <div className="profile-order-card-item-row">
                          <span style={{ color: '#64748b' }}>Total Amount:</span>
                          <span style={{ fontWeight: 800, color: '#16a34a', fontSize: '1rem' }}>₹{order.totalAmount.toFixed(2)}</span>
                        </div>

                        <div className="profile-order-card-item-row">
                          <span style={{ color: '#64748b' }}>Payment Mode:</span>
                          <PrimeTag value={order.paymentMethod ? order.paymentMethod.toUpperCase() : 'COD'} severity="warning" style={{ fontSize: '0.7rem' }} />
                        </div>

                        {/* Customer Ratings Display in Card (shown after customer provided rating) */}
                        {order.deliveryStatus === 'Delivered' && (order.isProductRated || (order.deliveryExecutive && order.isDeliveryRated)) && (
                          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', padding: '6px 0', borderTop: '1px dashed #f1f5f9' }}>
                            {order.isProductRated && (
                              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', background: '#fefce8', padding: '3px 8px', borderRadius: '6px', border: '1px solid #fef08a' }}>
                                <i className="pi pi-star-fill" style={{ color: '#eab308', fontSize: '11px' }} />
                                <span style={{ fontSize: '11px', fontWeight: 700, color: '#854d0e' }}>Food: {order.productRating || 5}/5</span>
                              </div>
                            )}
                            {order.deliveryExecutive && order.isDeliveryRated && (
                              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', background: '#eff6ff', padding: '3px 8px', borderRadius: '6px', border: '1px solid #bfdbfe' }}>
                                <i className="pi pi-truck" style={{ color: '#3b82f6', fontSize: '11px' }} />
                                <span style={{ fontSize: '11px', fontWeight: 700, color: '#1e40af' }}>Driver: {order.deliveryRating || 5}/5</span>
                              </div>
                            )}
                          </div>
                        )}

                        <div className="profile-order-card-item-actions">
                          <Button
                            label="Order Details"
                            icon="pi pi-eye"
                            className="p-button-outlined p-button-success p-button-sm"
                            style={{ flex: 1, borderRadius: '6px', fontSize: '0.78rem', padding: '6px 10px' }}
                            onClick={() => showModal(order)}
                          />

                          {order.deliveryStatus !== 'Cancelled' && order.deliveryStatus !== 'Refunded' && (
                            <Button
                              label="Track Order"
                              icon="pi pi-map-marker"
                              severity="success"
                              className="p-button-sm"
                              style={{ flex: 1, borderRadius: '6px', fontSize: '0.78rem', padding: '6px 10px' }}
                              onClick={() => showStatusModal(order)}
                            />
                          )}

                          {/* Only show rating buttons before rating has been provided */}
                          {order.deliveryStatus === 'Delivered' && !order.isProductRated && (
                            <Button
                              label="Rate Food"
                              icon="pi pi-star"
                              severity="warning"
                              outlined
                              className="p-button-sm"
                              style={{ flex: 1, borderRadius: '6px', fontSize: '0.78rem' }}
                              onClick={() => openProductReviewModal(order)}
                            />
                          )}

                          {order.deliveryStatus === 'Delivered' && order.deliveryExecutive && !order.isDeliveryRated && (
                            <Button
                              label="Rate Driver"
                              icon="pi pi-truck"
                              severity="info"
                              outlined
                              className="p-button-sm"
                              style={{ flex: 1, borderRadius: '6px', fontSize: '0.78rem' }}
                              onClick={() => openDeliveryReviewModal(order)}
                            />
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {/* TAB 1: GIFT CARDS */}
          {activeIndex === 1 && (
            <div className="profile-tab-pane">
              {/* Top Action Banners */}
              <div className="profile-giftcards-hero">
                <div className="profile-giftcard-banner">
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#15803d', marginBottom: '0.5rem' }}>
                      <i className="pi pi-credit-card" style={{ fontSize: '1.25rem' }} />
                      <h4 style={{ margin: 0, fontWeight: 800, fontSize: '1.1rem', color: '#0f172a' }}>Prepaid Dining Gift Cards</h4>
                    </div>
                    <p style={{ margin: 0, fontSize: '0.85rem', color: '#64748b', lineHeight: 1.45 }}>
                      Buy gourmet dining gift cards for yourself or gift them directly to a loved one's email address with instant Razorpay checkout.
                    </p>
                  </div>
                  <div>
                    <Button
                      label="Buy Gift Card"
                      icon="pi pi-plus"
                      severity="success"
                      onClick={() => setPurchaseModalOpen(true)}
                      style={{ borderRadius: '8px', fontWeight: 700 }}
                    />
                  </div>
                </div>

                <div className="profile-giftcard-banner redeem">
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#166534', marginBottom: '0.5rem' }}>
                      <i className="pi pi-wallet" style={{ fontSize: '1.25rem' }} />
                      <h4 style={{ margin: 0, fontWeight: 800, fontSize: '1.1rem', color: '#166534' }}>Redeem Gift Card to Wallet</h4>
                    </div>
                    <p style={{ margin: 0, fontSize: '0.85rem', color: '#15803d', lineHeight: 1.45 }}>
                      Have a prepaid gift card code? Redeem it instantly to top up your dining wallet balance and enjoy automated order checkout discounts.
                    </p>
                  </div>
                  <div>
                    <Button
                      label="Redeem to Wallet"
                      icon="pi pi-check"
                      severity="success"
                      onClick={() => setRedeemModalOpen(true)}
                      style={{ borderRadius: '8px', fontWeight: 700 }}
                    />
                  </div>
                </div>
              </div>

              {/* Personal Gift Cards Log */}
              <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: '1.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <h4 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#0f172a' }}>Personal Gift Cards Log</h4>
                  <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#15803d', backgroundColor: '#dcfce7', padding: '4px 12px', borderRadius: '12px' }}>
                    Active Balance: ₹{totalGiftCardBalance.toFixed(2)}
                  </div>
                </div>

                {myGiftCards.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '3rem 1rem', background: '#f8fafc', borderRadius: '12px', border: '1px dashed #cbd5e1' }}>
                    <i className="pi pi-gift" style={{ fontSize: '2.5rem', color: '#94a3b8', marginBottom: '0.75rem', display: 'block' }} />
                    <h5 style={{ margin: '0 0 0.25rem 0', fontWeight: 700, color: '#334155' }}>No gift cards found</h5>
                    <p style={{ margin: 0, fontSize: '0.85rem', color: '#64748b' }}>Purchase prepaid dining vouchers or redeem a code to view records here.</p>
                  </div>
                ) : (
                  <DataTable
                    value={myGiftCards}
                    loading={loadingGiftCards}
                    paginator
                    rows={5}
                    rowsPerPageOptions={[5, 10, 20]}
                    className="p-datatable-striped"
                    responsiveLayout="scroll"
                    style={{ fontSize: '0.82rem' }}
                  >
                    <Column
                      header="GIFT CARD CODE"
                      body={(r: IGiftCard) => (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <code style={{ color: '#15803d', fontWeight: 800, letterSpacing: '0.5px' }}>{r.code}</code>
                          <Button
                            icon="pi pi-copy"
                            className="p-button-text p-button-sm"
                            style={{ width: '20px', height: '20px', padding: 0, color: '#15803d' }}
                            onClick={() => handleCopyCode(r.code)}
                            tooltip="Copy code"
                          />
                        </div>
                      )}
                      style={{ width: '190px' }}
                    />
                    <Column header="VALUE" body={(r: IGiftCard) => <span>₹{r.originalValue.toFixed(2)}</span>} style={{ width: '110px' }} />
                    <Column
                      header="REMAINING"
                      body={(r: IGiftCard) => (
                        <span style={{ fontWeight: '800', color: r.balance <= 0 ? '#94a3b8' : '#16a34a' }}>
                          ₹{r.balance.toFixed(2)}
                        </span>
                      )}
                      style={{ width: '120px' }}
                    />
                    <Column
                      header="STATUS"
                      body={(r: IGiftCard) => {
                        if (r.balance <= 0) {
                          return r.redeemedToWallet ? (
                            <PrimeTag severity="info" value="Redeemed to Wallet" style={{ borderRadius: '4px', fontSize: '0.72rem' }} />
                          ) : (
                            <PrimeTag severity="warning" value="Used at Checkout" style={{ borderRadius: '4px', fontSize: '0.72rem' }} />
                          );
                        }
                        return <PrimeTag severity="success" value="Active" style={{ borderRadius: '4px', fontSize: '0.72rem' }} />;
                      }}
                      style={{ width: '150px' }}
                    />
                    <Column header="ISSUED DATE" body={(r: IGiftCard) => formatDate(r.createdAt)} style={{ width: '130px' }} />
                    <Column
                      header="ACTIONS"
                      body={(r: IGiftCard) => {
                        if (r.balance > 0 && r.isActive) {
                          return (
                            <Button
                              label="Redeem to Wallet"
                              severity="success"
                              loading={redeeming && redeemCode === r.code}
                              onClick={() => handleDirectRedeem(r.code)}
                              style={{ borderRadius: '6px', fontSize: '0.72rem', padding: '4px 8px', fontWeight: 700 }}
                            />
                          );
                        }
                        return <span style={{ color: '#94a3b8', fontSize: '0.75rem', fontStyle: 'italic' }}>-</span>;
                      }}
                      style={{ width: '140px' }}
                    />
                  </DataTable>
                )}

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '1.25rem', color: '#64748b', fontSize: '0.8rem', backgroundColor: '#f8fafc', padding: '0.85rem 1rem', borderRadius: '8px', border: '1px solid #f1f5f9' }}>
                  <i className="pi pi-info-circle" style={{ color: '#3b82f6', fontSize: '1.1rem' }} />
                  <span>
                    <strong>Wallet Note:</strong> Redeeming a gift card transfers its full monetary value into your unified <strong>Dining Wallet Balance</strong> (visible on the left sidebar). You can conveniently apply wallet balance during checkout on any delicious meal.
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: COUPONS */}
          {activeIndex === 2 && (
            <div className="profile-tab-pane">
              <div style={{ marginBottom: '1.5rem' }}>
                <h3 style={{ margin: '0 0 0.35rem 0', fontWeight: 800, color: '#0f172a', fontSize: '1.25rem' }}>
                  Verified Promotional Offers & Coupons
                </h3>
                <p style={{ margin: 0, fontSize: '0.85rem', color: '#64748b' }}>
                  Copy any of these valid coupon codes and paste them in your checkout cart to claim instantaneous savings!
                </p>
              </div>

              {loadingCoupons ? (
                <div style={{ textAlign: 'center', padding: '3rem' }}>
                  <i className="pi pi-spin pi-spinner" style={{ fontSize: '2rem', color: '#15803d' }} />
                </div>
              ) : coupons.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '3.5rem 1rem', background: '#f8fafc', borderRadius: '12px', border: '1px dashed #cbd5e1' }}>
                  <i className="pi pi-tag" style={{ fontSize: '2.5rem', color: '#cbd5e1', marginBottom: '1rem', display: 'block' }} />
                  <h4 style={{ margin: '0 0 0.25rem 0', fontWeight: 700, color: '#334155' }}>No active coupon announcements</h4>
                  <p style={{ margin: 0, fontSize: '0.85rem', color: '#64748b' }}>Check back soon for festive culinary offers and discount codes!</p>
                </div>
              ) : (
                <div className="profile-coupons-grid">
                  {coupons.map((c) => (
                    <div key={c._id} className="profile-coupon-card">
                      <div className="profile-coupon-badge">ACTIVE</div>
                      <div className="profile-coupon-discount">
                        {c.discountType === 'percentage' ? `${c.discountValue}% OFF` : `₹${c.discountValue} OFF`}
                      </div>
                      <div className="profile-coupon-min-order">
                        Min. Order Required: <strong>₹{c.minOrderAmount}</strong>
                      </div>
                      <div className="profile-coupon-code-box">
                        <code className="profile-coupon-code">{c.code}</code>
                        <button
                          type="button"
                          style={{
                            backgroundColor: '#15803d',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '6px',
                            padding: '4px 10px',
                            fontSize: '0.75rem',
                            fontWeight: 700,
                            cursor: 'pointer'
                          }}
                          onClick={() => handleCopyCode(c.code)}
                        >
                          COPY
                        </button>
                      </div>
                      <div style={{ fontSize: '0.72rem', color: '#94a3b8', marginTop: 'auto', display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <i className="pi pi-clock" style={{ fontSize: '0.7rem' }} /> Valid until: {formatDate(c.expiryDate)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

        </main>
      </div>

      {/* ================= ALL MODALS & DIALOGS ================= */}

      {/* 1. Order Items Details Modal & Invoice Receipt */}
      {selectedOrder && (
        <Dialog
          header={
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#15803d', fontWeight: 'bold', fontSize: '1.2rem' }}>
              <i className="pi pi-shopping-cart" />
              <span>Order Details - #{selectedOrder._id.substring(selectedOrder._id.length - 8)}</span>
            </div>
          }
          visible={isModalVisible}
          onHide={() => { setIsModalVisible(false); setSelectedOrder(null); }}
          style={{ width: '680px', maxWidth: '95vw' }}
          footer={
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
              <Button label="Close" onClick={() => { setIsModalVisible(false); setSelectedOrder(null); }} className="p-button-outlined p-button-secondary" style={{ color: '#595959', border: '1px solid #d9d9d9' }} />
              <Button label="Download Invoice" icon="pi pi-download" loading={isDownloading} onClick={handleDownloadReceipt} style={{ backgroundColor: '#15803d', borderColor: '#15803d', color: 'white' }} />
            </div>
          }
        >
          <div style={{ padding: '8px 0' }}>
            <div style={{ marginBottom: '20px', border: '1px solid #f0f0f0', borderRadius: '10px', overflow: 'hidden' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', borderBottom: '1px solid #f0f0f0' }}>
                <div style={{ flex: '1 1 180px', padding: '10px 14px', background: '#fafafa', fontWeight: 600, color: '#262626', borderRight: '1px solid #f0f0f0' }}>Customer</div>
                <div style={{ flex: '1 1 180px', padding: '10px 14px', color: '#595959' }}>{selectedOrder.user?.name || profileData?.name || 'N/A'}</div>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', borderBottom: '1px solid #f0f0f0' }}>
                <div style={{ flex: '1 1 180px', padding: '10px 14px', background: '#fafafa', fontWeight: 600, color: '#262626', borderRight: '1px solid #f0f0f0' }}>Date Placed</div>
                <div style={{ flex: '1 1 180px', padding: '10px 14px', color: '#595959' }}>{formatDate(selectedOrder.createdAt)}</div>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', borderBottom: '1px solid #f0f0f0' }}>
                <div style={{ flex: '1 1 180px', padding: '10px 14px', background: '#fafafa', fontWeight: 600, color: '#262626', borderRight: '1px solid #f0f0f0' }}>Status</div>
                <div style={{ flex: '1 1 180px', padding: '10px 14px' }}>
                  <PrimeTag value={selectedOrder.deliveryStatus} severity={statusColors[selectedOrder.deliveryStatus] || 'secondary'} style={{ borderRadius: '6px', padding: '3px 7px', fontWeight: 600 }} />
                </div>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap' }}>
                <div style={{ flex: '1 1 180px', padding: '10px 14px', background: '#fafafa', fontWeight: 600, color: '#262626', borderRight: '1px solid #f0f0f0' }}>Total Amount</div>
                <div style={{ flex: '1 1 180px', padding: '10px 14px', color: '#16a34a', fontWeight: 'bold', fontSize: '15px' }}>₹{selectedOrder.totalAmount.toFixed(2)}</div>
              </div>
            </div>

            {/* Payment & Wallet Details Breakdown */}
            <div style={{ marginBottom: '1rem', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '1rem', backgroundColor: '#f8fafc' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '0.65rem', color: '#15803d', fontWeight: 700, fontSize: '0.92rem' }}>
                <i className="pi pi-credit-card" />
                <span>Payment & Wallet Breakdown</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '0.75rem', fontSize: '0.82rem' }}>
                <div>
                  <span style={{ color: '#64748b', display: 'block', fontSize: '0.72rem', fontWeight: 600 }}>Payment Method</span>
                  <PrimeTag value={selectedOrder.paymentMethod ? selectedOrder.paymentMethod.toUpperCase() : 'COD'} severity="warning" style={{ fontSize: '0.72rem', marginTop: '2px' }} />
                </div>
                {selectedOrder.walletDeduction > 0 && (
                  <div>
                    <span style={{ color: '#64748b', display: 'block', fontSize: '0.72rem', fontWeight: 600 }}>Paid from Wallet</span>
                    <span style={{ color: '#16a34a', fontWeight: 800 }}>-₹{selectedOrder.walletDeduction.toFixed(2)}</span>
                  </div>
                )}
                {selectedOrder.giftCardDeduction > 0 && (
                  <div>
                    <span style={{ color: '#64748b', display: 'block', fontSize: '0.72rem', fontWeight: 600 }}>Gift Card ({selectedOrder.giftCardCode || 'Applied'})</span>
                    <span style={{ color: '#16a34a', fontWeight: 800 }}>-₹{selectedOrder.giftCardDeduction.toFixed(2)}</span>
                  </div>
                )}
                <div>
                  <span style={{ color: '#64748b', display: 'block', fontSize: '0.72rem', fontWeight: 600 }}>Total Paid</span>
                  <span style={{ color: '#0f172a', fontWeight: 800, fontSize: '0.95rem' }}>₹{selectedOrder.totalAmount.toFixed(2)}</span>
                </div>
                {selectedOrder.paymentId && (
                  <div style={{ gridColumn: '1 / -1' }}>
                    <span style={{ color: '#64748b', display: 'block', fontSize: '0.7rem', fontWeight: 600 }}>Payment Reference</span>
                    <code style={{ fontSize: '0.75rem', color: '#334155' }}>{selectedOrder.paymentId}</code>
                  </div>
                )}
              </div>
            </div>

            {/* Customer Ratings Section in Items Modal */}
            {selectedOrder.deliveryStatus === 'Delivered' && (
              <div style={{ marginBottom: '1rem', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '1rem', backgroundColor: '#ffffff' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#0f172a', fontWeight: 700, fontSize: '0.92rem', marginBottom: '0.65rem' }}>
                  <i className="pi pi-star" style={{ color: '#eab308' }} />
                  <span>Ratings & Customer Feedback</span>
                </div>
                
                <div style={{ display: 'flex', gap: '1.25rem', flexWrap: 'wrap', alignItems: 'center' }}>
                  {/* Food Rating */}
                  <div style={{ flex: '1 1 200px' }}>
                    <span style={{ fontSize: '0.75rem', color: '#64748b', display: 'block', fontWeight: 600, marginBottom: '3px' }}>Food Quality</span>
                    {selectedOrder.isProductRated ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Rating value={selectedOrder.productRating || 5} disabled cancel={false} stars={5} style={{ color: '#f59e0b', fontSize: '14px' }} />
                        <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#f59e0b' }}>({selectedOrder.productRating || 5}/5)</span>
                      </div>
                    ) : (
                      <Button
                        label="Rate Food Items"
                        icon="pi pi-star"
                        severity="warning"
                        outlined
                        className="p-button-sm"
                        style={{ fontSize: '0.75rem', padding: '4px 10px', borderRadius: '6px' }}
                        onClick={() => { setIsModalVisible(false); openProductReviewModal(selectedOrder); }}
                      />
                    )}
                  </div>

                  {/* Delivery Rating */}
                  {selectedOrder.deliveryExecutive && (
                    <div style={{ flex: '1 1 200px' }}>
                      <span style={{ fontSize: '0.75rem', color: '#64748b', display: 'block', fontWeight: 600, marginBottom: '3px' }}>Delivery Partner</span>
                      {selectedOrder.isDeliveryRated ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <Rating value={selectedOrder.deliveryRating || 5} disabled cancel={false} stars={5} style={{ color: '#3b82f6', fontSize: '14px' }} />
                          <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#3b82f6' }}>({selectedOrder.deliveryRating || 5}/5)</span>
                        </div>
                      ) : (
                        <Button
                          label="Rate Delivery Partner"
                          icon="pi pi-truck"
                          severity="info"
                          outlined
                          className="p-button-sm"
                          style={{ fontSize: '0.75rem', padding: '4px 10px', borderRadius: '6px' }}
                          onClick={() => { setIsModalVisible(false); openDeliveryReviewModal(selectedOrder); }}
                        />
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Ordered Items at Bottom in Card */}
            <div style={{ border: '1px solid #e2e8f0', borderRadius: '10px', padding: '1rem', backgroundColor: '#ffffff' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#15803d', fontWeight: 700, fontSize: '0.95rem' }}>
                  <i className="pi pi-shopping-bag" />
                  <span>Ordered Items ({selectedOrder.items?.length || 0})</span>
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                {selectedOrder.items?.map((item: any, idx: number) => (
                  <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', border: '1px solid #f1f5f9', borderRadius: '8px', padding: '0.65rem 0.85rem', backgroundColor: '#f8fafc' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <img src={item.image} alt={item.name} style={{ width: '48px', height: '48px', objectFit: 'cover', borderRadius: '6px', border: '1px solid #e2e8f0' }} />
                      <div>
                        <h5 style={{ margin: 0, fontWeight: 700, fontSize: '0.9rem', color: '#0f172a' }}>{item.name}</h5>
                        <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Qty: {item.quantity}</span>
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <span style={{ fontSize: '0.88rem', fontWeight: 'bold', color: '#15803d' }}>
                        ₹{((item.discount_price || item.original_price) * item.quantity).toFixed(2)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Hidden printable receipt for HTML2Canvas */}
            <div style={{ position: 'absolute', left: '-9999px', top: 0, zIndex: -1 }}>
              <div ref={receiptContentRef} style={{ width: '320px', padding: '20px', fontFamily: '"Courier New", Courier, monospace', fontSize: '12px', color: '#000', backgroundColor: '#fff' }}>
                <div style={{ textAlign: 'center', marginBottom: '15px' }}>
                  <h3 style={{ margin: 0, fontSize: '20px', fontWeight: 'bold' }}>TastyHub</h3>
                  <p style={{ margin: 0, fontSize: '11px' }}>1-23 Gourmet Plaza, Gachibowli, Hyderabad</p>
                  <p style={{ margin: 0, fontSize: '11px' }}>www.TastyHub.com</p>
                </div>
                <p style={{ borderTop: '1px dashed #000', margin: '10px 0' }}></p>
                <p style={{ margin: '2px 0' }}><strong>Order ID:</strong> {selectedOrder._id}</p>
                <p style={{ margin: '2px 0' }}><strong>Date:</strong> {formatDate(selectedOrder.createdAt)}</p>
                <p style={{ margin: '2px 0' }}><strong>Customer:</strong> {selectedOrder.user?.name || profileData?.name}</p>
                <p style={{ borderTop: '1px dashed #000', margin: '10px 0' }}></p>
                <table style={{ width: '100%', fontSize: '12px' }}>
                  <thead>
                    <tr>
                      <th style={{ textAlign: 'left' }}>ITEM</th>
                      <th style={{ textAlign: 'center' }}>QTY</th>
                      <th style={{ textAlign: 'right' }}>PRICE</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedOrder.items?.map((item: any, i: number) => (
                      <tr key={i}>
                        <td style={{ textAlign: 'left' }}>{item.name}</td>
                        <td style={{ textAlign: 'center' }}>{item.quantity}</td>
                        <td style={{ textAlign: 'right' }}>₹{(item.discount_price || item.original_price).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p style={{ borderTop: '1px dashed #000', margin: '10px 0' }}></p>
                <div style={{ textAlign: 'right' }}>
                  <p style={{ margin: '2px 0', fontSize: '14px', fontWeight: 'bold' }}><strong>TOTAL:</strong> ₹{selectedOrder.totalAmount.toFixed(2)}</p>
                </div>
                <p style={{ borderTop: '1px dashed #000', margin: '10px 0' }}></p>
                <div style={{ textAlign: 'center', marginTop: '15px' }}>
                  <p style={{ margin: 0 }}>Thank you for dining with TastyHub!</p>
                </div>
              </div>
            </div>
          </div>
        </Dialog>
      )}

      {/* 2. Order Delivery Progress Tracking Modal */}
      {selectedOrderForStatus && (
        <Dialog
          header={
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#15803d', fontWeight: 'bold', fontSize: '1.2rem' }}>
              <i className="pi pi-truck" />
              <span>Order Delivery Progress - #{selectedOrderForStatus._id.substring(selectedOrderForStatus._id.length - 8)}</span>
            </div>
          }
          visible={isStatusModalVisible}
          onHide={() => { setIsStatusModalVisible(false); setSelectedOrderForStatus(null); }}
          style={{ width: '850px', maxWidth: '95vw' }}
          footer={
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <Button label="Close" onClick={() => { setIsStatusModalVisible(false); setSelectedOrderForStatus(null); }} className="p-button-outlined p-button-secondary" style={{ color: '#595959', border: '1px solid #d9d9d9' }} />
            </div>
          }
        >
          <div>
            {selectedOrderForStatus.deliveryStatus !== 'Cancelled' && 
             selectedOrderForStatus.deliveryStatus !== 'Refunded' && 
             selectedOrderForStatus.deliveryStatus !== 'Delivered' &&  
             (Date.now() - new Date(selectedOrderForStatus.createdAt).getTime() < 10 * 60 * 1000) && (
              <div style={{ background: 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)', border: '1px solid #fde68a', borderRadius: '14px', padding: '1.15rem', marginBottom: '1.25rem', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <div style={{ width: '38px', height: '38px', borderRadius: '50%', backgroundColor: '#fef3c7', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#d97706' }}>
                    <i className="pi pi-clock" style={{ fontSize: '1.1rem' }} />
                  </div>
                  <div>
                    <h4 style={{ margin: 0, fontWeight: 700, color: '#92400e', fontSize: '0.95rem' }}>10-Min Cancellation Window Active</h4>
                    <p style={{ margin: '2px 0 0 0', fontSize: '0.8rem', color: '#b45309' }}>You can cancel this order and get a full refund before preparation begins.</p>
                  </div>
                </div>
                
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <CancelCountdown createdAt={selectedOrderForStatus.createdAt} onExpire={fetchOrdersList} />
                  <Button 
                    label="Cancel Order" 
                    icon="pi pi-times-circle"
                    className="p-button-danger p-button-sm"
                    style={{ borderRadius: '8px', padding: '0.45rem 0.85rem', fontWeight: 600 }}
                    onClick={() => handleInitiateCancel(selectedOrderForStatus)}
                  />
                </div>
              </div>
            )}
            
            {selectedOrderForStatus.deliveryStatus === 'Pending' && 
             (Date.now() - new Date(selectedOrderForStatus.createdAt).getTime() >= 10 * 60 * 1000) && (
              <div style={{ background: 'linear-gradient(135deg, #fffbeb 0%, #fee2e2 100%)', border: '1px solid #fecaca', borderRadius: '14px', padding: '1.15rem', marginBottom: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <div style={{ width: '38px', height: '38px', borderRadius: '50%', backgroundColor: '#fee2e2', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ef4444' }}>
                    <i className="pi pi-exclamation-triangle" style={{ fontSize: '1.1rem' }} />
                  </div>
                  <div>
                    <h4 style={{ margin: 0, fontWeight: 700, color: '#991b1b', fontSize: '0.95rem' }}>Searching for Delivery Partner</h4>
                    <p style={{ margin: '2px 0 0 0', fontSize: '0.8rem', color: '#b91c1c' }}>No driver has claimed your delivery yet. You can retry the search.</p>
                  </div>
                </div>
                
                <Button 
                  label="Try Again" 
                  icon="pi pi-refresh"
                  className="p-button-danger p-button-sm"
                  style={{ borderRadius: '8px', padding: '0.45rem 0.85rem', fontWeight: 600 }}
                  loading={retryLoading}
                  onClick={() => handleRetryOrder(selectedOrderForStatus._id)}
                />
              </div>
            )}
            
            {selectedOrderForStatus.deliveryStatus === 'Cancelled' && (
              <div style={{ background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: '14px', padding: '1.15rem', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <i className="pi pi-times-circle" style={{ fontSize: '1.8rem', color: '#ef4444' }} />
                <div>
                  <h4 style={{ margin: 0, fontWeight: 700, color: '#991b1b', fontSize: '0.95rem' }}>Order Cancelled</h4>
                  <p style={{ margin: '2px 0 0 0', fontSize: '0.82rem', color: '#b91c1c' }}>
                    Reason: <strong>{selectedOrderForStatus.cancellationReason || 'Cancelled by customer'}</strong>
                  </p>
                </div>
              </div>
            )}
            
            {selectedOrderForStatus.deliveryStatus === 'Refunded' && (
              <div style={{ background: '#eff6ff', border: '1px solid #93c5fd', borderRadius: '14px', padding: '1.15rem', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <i className="pi pi-undo" style={{ fontSize: '1.8rem', color: '#3b82f6' }} />
                <div>
                  <h4 style={{ margin: 0, fontWeight: 700, color: '#1e3a8a', fontSize: '0.95rem' }}>Order Refunded</h4>
                  <p style={{ margin: '2px 0 0 0', fontSize: '0.82rem', color: '#1d4ed8' }}>
                    {selectedOrderForStatus.refundDetails || 'The paid amount has been credited back to your dining wallet/gift card.'}
                  </p>
                </div>
              </div>
            )}

            <OrderStatusTracker currentStatus={selectedOrderForStatus.deliveryStatus} />
          </div>
        </Dialog>
      )}

      {/* 3. Cancellation Reason Confirmation Dialog */}
      {orderToCancel && (
        <Dialog
          header={
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#dc2626', fontWeight: 'bold', fontSize: '1.15rem' }}>
              <i className="pi pi-exclamation-triangle" />
              <span>Cancel Order - Select Reason</span>
            </div>
          }
          visible={cancelReasonDialogVisible}
          onHide={() => { setCancelReasonDialogVisible(false); setOrderToCancel(null); }}
          style={{ width: '440px', maxWidth: '95vw' }}
          footer={
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <Button label="Keep Order" severity="secondary" outlined onClick={() => { setCancelReasonDialogVisible(false); setOrderToCancel(null); }} />
              <Button label="Confirm Cancellation" severity="danger" onClick={handleConfirmCancelOrder} />
            </div>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', paddingTop: '10px' }}>
            <p style={{ margin: 0, fontSize: '0.88rem', color: '#4b5563', lineHeight: 1.5 }}>
              Please let us know why you are cancelling this order so we can improve your dining experience:
            </p>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              <label style={{ fontSize: '0.82rem', fontWeight: 700, color: '#374151' }}>Cancellation Reason *</label>
              <Dropdown
                value={cancelReasonOption}
                options={[
                  { label: 'Changed my mind', value: 'Changed my mind' },
                  { label: 'Incorrect delivery address', value: 'Incorrect delivery address' },
                  { label: 'Ordered wrong dishes', value: 'Ordered wrong dishes' },
                  { label: 'Delivery time is too long', value: 'Delivery time is too long' },
                  { label: 'Other', value: 'Other' }
                ]}
                onChange={(e) => setCancelReasonOption(e.value)}
                style={{ width: '100%', borderRadius: '8px' }}
              />
            </div>
            
            {cancelReasonOption === 'Other' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                <label style={{ fontSize: '0.82rem', fontWeight: 700, color: '#374151' }}>Custom Explanation *</label>
                <textarea
                  value={cancelReasonCustomText}
                  onChange={(e) => setCancelReasonCustomText(e.target.value)}
                  placeholder="Tell us what happened..."
                  style={{ ...styles.formInput, resize: 'vertical', minHeight: '80px', fontFamily: 'inherit' }}
                  required
                />
              </div>
            )}
          </div>
        </Dialog>
      )}

      {/* 4. Shipping Address Modal */}
      <Dialog
        visible={showAddressModal}
        onHide={() => setShowAddressModal(false)}
        header={<div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}><i className="pi pi-map-marker" style={{ color: '#15803d', fontSize: '1.2rem' }}></i><span style={{ fontSize: '1.15rem', fontWeight: 700, color: '#1f2937' }}>Configure Delivery Address</span></div>}
        style={{ width: '540px', maxWidth: '95vw', borderRadius: '14px' }}
        modal
      >
        <form onSubmit={handleAddressSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '0.75rem' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            <label style={{ fontSize: '0.8rem', fontWeight: 700 }}>Recipient Name *</label>
            <InputText value={addressForm.fullName} onChange={(e) => setAddressForm({ ...addressForm, fullName: e.target.value })} required style={styles.formInput} placeholder="e.g. Hari Krishna" />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            <label style={{ fontSize: '0.8rem', fontWeight: 700 }}>Contact Phone *</label>
            <InputText value={addressForm.phone} onChange={(e) => setAddressForm({ ...addressForm, phone: e.target.value })} required style={styles.formInput} placeholder="e.g. +91 9876543210" />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            <label style={{ fontSize: '0.8rem', fontWeight: 700 }}>Address Line 1 *</label>
            <InputText value={addressForm.addressLine1} onChange={(e) => setAddressForm({ ...addressForm, addressLine1: e.target.value })} required style={styles.formInput} placeholder="Door No, Flat, Street Name, Locality" />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            <label style={{ fontSize: '0.8rem', fontWeight: 700 }}>Address Line 2 (Optional)</label>
            <InputText value={addressForm.addressLine2} onChange={(e) => setAddressForm({ ...addressForm, addressLine2: e.target.value })} style={styles.formInput} placeholder="Apartment name, landmark" />
          </div>
          <div style={{ display: 'flex', gap: '1rem' }}>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              <label style={{ fontSize: '0.8rem', fontWeight: 700 }}>City *</label>
              <InputText value={addressForm.city} onChange={(e) => setAddressForm({ ...addressForm, city: e.target.value })} required style={styles.formInput} />
            </div>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              <label style={{ fontSize: '0.8rem', fontWeight: 700 }}>State *</label>
              <InputText value={addressForm.state} onChange={(e) => setAddressForm({ ...addressForm, state: e.target.value })} required style={styles.formInput} />
            </div>
          </div>
          <div style={{ display: 'flex', gap: '1rem' }}>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              <label style={{ fontSize: '0.8rem', fontWeight: 700 }}>Postal Code *</label>
              <InputText value={addressForm.postalCode} onChange={(e) => setAddressForm({ ...addressForm, postalCode: e.target.value })} required style={styles.formInput} />
            </div>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              <label style={{ fontSize: '0.8rem', fontWeight: 700 }}>Country *</label>
              <InputText value={addressForm.country} onChange={(e) => setAddressForm({ ...addressForm, country: e.target.value })} required style={styles.formInput} />
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem', borderTop: '1px solid #f3f4f6', paddingTop: '1rem' }}>
            <Button type="button" label="Cancel" severity="secondary" outlined onClick={() => setShowAddressModal(false)} />
            <Button type="submit" label="Save Address" severity="success" loading={actionLoading} />
          </div>
        </form>
      </Dialog>

      {/* 5. Password Update Modal */}
      <Dialog
        visible={showPasswordModal}
        onHide={() => setShowPasswordModal(false)}
        header={<div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}><i className="pi pi-key" style={{ color: '#15803d', fontSize: '1.2rem' }}></i><span style={{ fontSize: '1.15rem', fontWeight: 700, color: '#1f2937' }}>Update Account Password</span></div>}
        style={{ width: '440px', maxWidth: '95vw', borderRadius: '14px' }}
        modal
      >
        <form onSubmit={handlePasswordSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '0.75rem' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            <label style={{ fontSize: '0.8rem', fontWeight: 700 }}>Current Password *</label>
            <InputText type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required style={styles.formInput} placeholder="••••••••" />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            <label style={{ fontSize: '0.8rem', fontWeight: 700 }}>New Password *</label>
            <InputText type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required style={styles.formInput} placeholder="••••••••" />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            <label style={{ fontSize: '0.8rem', fontWeight: 700 }}>Confirm New Password *</label>
            <InputText type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required style={styles.formInput} placeholder="••••••••" />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem', borderTop: '1px solid #f3f4f6', paddingTop: '1rem' }}>
            <Button type="button" label="Cancel" severity="secondary" outlined onClick={() => setShowPasswordModal(false)} />
            <Button type="submit" label="Update Password" severity="success" loading={actionLoading} />
          </div>
        </form>
      </Dialog>

      {/* 6. Account Deletion Danger Modal */}
      <Dialog
        visible={showDeleteModal}
        onHide={() => setShowDeleteModal(false)}
        header={<div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}><i className="pi pi-exclamation-triangle" style={{ color: '#ef4444', fontSize: '1.2rem' }}></i><span style={{ fontSize: '1.15rem', fontWeight: 700, color: '#ef4444' }}>Danger: Delete Account</span></div>}
        style={{ width: '440px', maxWidth: '95vw', borderRadius: '14px' }}
        modal
      >
        <form onSubmit={handleDeleteAccountSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '0.75rem' }}>
          <div style={{ backgroundColor: '#fef2f2', border: '1px solid #fee2e2', borderRadius: '8px', padding: '1rem', color: '#991b1b', fontSize: '0.82rem', lineHeight: '1.5' }}>
            <strong>Warning: This action is permanent!</strong> Deleting your account will erase all order history, favorites, gift card balances, and credentials.
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            <label style={{ fontSize: '0.8rem', fontWeight: 700 }}>Confirm Password *</label>
            <InputText type="password" value={deletePassword} onChange={(e) => setDeletePassword(e.target.value)} required style={styles.formInput} placeholder="Enter your current password" />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem', borderTop: '1px solid #f3f4f6', paddingTop: '1rem' }}>
            <Button type="button" label="Cancel" severity="secondary" outlined onClick={() => setShowDeleteModal(false)} />
            <Button type="submit" label="Permanently Delete" severity="danger" loading={actionLoading} />
          </div>
        </form>
      </Dialog>

      {/* 7. Buy Gift Card Modal */}
      <Dialog
        header={<div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#15803d', fontWeight: 'bold' }}><i className="pi pi-credit-card"></i><span>Purchase Dining Gift Card</span></div>}
        visible={purchaseModalOpen}
        style={{ width: '450px', maxWidth: '95vw', borderRadius: '16px' }}
        modal
        onHide={() => setPurchaseModalOpen(false)}
      >
        <div style={{ padding: '0.5rem 0' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <label style={{ fontSize: '0.82rem', fontWeight: 700, color: '#475569' }}>Select Denomination</label>
              <div style={{ display: 'flex', gap: '0.75rem', width: '100%' }}>
                <button type="button" onClick={() => { setSelectedPresetAmount(500); setCustomAmount(''); }} style={presetButtonStyle(500)}>₹500</button>
                <button type="button" onClick={() => { setSelectedPresetAmount(1000); setCustomAmount(''); }} style={presetButtonStyle(1000)}>₹1,000</button>
                <button type="button" onClick={() => { setSelectedPresetAmount(2000); setCustomAmount(''); }} style={presetButtonStyle(2000)}>₹2,000</button>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              <label style={{ fontSize: '0.82rem', fontWeight: 700, color: '#475569' }}>Or Custom Value (₹)</label>
              <InputText type="number" value={customAmount} onChange={(e) => { setCustomAmount(e.target.value); setSelectedPresetAmount(0); }} style={styles.formInput} placeholder="e.g. 750" />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              <label style={{ fontSize: '0.82rem', fontWeight: 700, color: '#475569' }}>Recipient Email address *</label>
              <InputText type="email" value={giftCardRecipientEmail} onChange={(e) => setGiftCardRecipientEmail(e.target.value)} style={styles.formInput} placeholder="friend@example.com" />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem', borderTop: '1px solid #f3f4f6', paddingTop: '1rem' }}>
              <Button label="Cancel" type="button" className="p-button-outlined p-button-secondary" style={{ color: '#595959', border: '1px solid #d9d9d9' }} onClick={() => setPurchaseModalOpen(false)} />
              <Button label={purchasing ? "Processing Secure Gateway..." : "Buy Gift Card"} icon="pi pi-credit-card" severity="success" loading={purchasing} onClick={handlePurchaseGiftCard} />
            </div>
          </div>
        </div>
      </Dialog>

      {/* 8. Gift Card Purchased Success Modal */}
      <Dialog
        header={<div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#16a34a', fontWeight: 'bold' }}><i className="pi pi-check-circle"></i><span>Purchase Successful!</span></div>}
        visible={showSuccessModal}
        style={{ width: '420px', maxWidth: '95vw', borderRadius: '16px' }}
        modal
        onHide={() => setShowSuccessModal(false)}
      >
        <div style={{ padding: '0.5rem 0', display: 'flex', flexDirection: 'column', gap: '1.25rem', alignItems: 'center', textAlign: 'center' }}>
          <div style={{ width: '60px', height: '60px', borderRadius: '50%', backgroundColor: '#f0fdf4', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid #bbf7d0' }}>
            <i className="pi pi-gift" style={{ color: '#16a34a', fontSize: '1.75rem' }}></i>
          </div>
          
          <div>
            <h4 style={{ margin: '0 0 0.25rem 0', fontWeight: 800, color: '#1f2937', fontSize: '1.1rem' }}>Gift Card Ready!</h4>
            <p style={{ margin: 0, fontSize: '0.82rem', color: '#64748b' }}>Your prepaid voucher is generated and ready to use.</p>
          </div>

          {successCard && (
            <div style={{ width: '100%', border: '1px dashed #bbf7d0', backgroundColor: '#f9fafb', borderRadius: '12px', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem' }}>
                <span style={{ color: '#64748b', fontWeight: 600 }}>Amount:</span>
                <span style={{ color: '#16a34a', fontWeight: 800 }}>₹{successCard.amount.toFixed(2)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.85rem' }}>
                <span style={{ color: '#64748b', fontWeight: 600 }}>Code:</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <code style={{ color: '#1f2937', fontWeight: 800, letterSpacing: '0.5px' }}>{successCard.code}</code>
                  <Button
                    icon="pi pi-copy"
                    className="p-button-text p-button-success p-button-sm"
                    style={{ padding: '2px', width: '1.2rem', height: '1.2rem' }}
                    onClick={() => handleCopyCode(successCard.code)}
                    tooltip="Copy Code"
                  />
                </div>
              </div>
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', width: '100%', marginTop: '0.5rem' }}>
            {successCard?.isSelf ? (
              <Button 
                label={redeeming ? "Redeeming to Wallet..." : "Redeem to Wallet Now"} 
                severity="success" 
                loading={redeeming}
                onClick={() => {
                  if (successCard) {
                    handleDirectRedeem(successCard.code);
                    setShowSuccessModal(false);
                  }
                }} 
                style={{ width: '100%', borderRadius: '8px', fontWeight: 700 }} 
              />
            ) : (
              <Button 
                label="Done / Close" 
                severity="success" 
                onClick={() => setShowSuccessModal(false)} 
                style={{ width: '100%', borderRadius: '8px', fontWeight: 700 }} 
              />
            )}
          </div>
        </div>
      </Dialog>

      {/* 9. Redeem Gift Card Modal */}
      <Dialog
        visible={redeemModalOpen}
        onHide={() => setRedeemModalOpen(false)}
        header={<div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}><i className="pi pi-wallet" style={{ color: '#15803d', fontSize: '1.2rem' }}></i><span style={{ fontSize: '1.15rem', fontWeight: 700, color: '#1f2937' }}>Redeem Gift Card to Wallet</span></div>}
        style={{ width: '420px', maxWidth: '95vw', borderRadius: '14px' }}
        modal
      >
        <form onSubmit={handleRedeemGiftCard} style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '0.75rem' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            <label style={{ fontSize: '0.8rem', fontWeight: 700 }}>Enter Gift Card Code *</label>
            <InputText value={redeemCode} onChange={(e) => setRedeemCode(e.target.value.toUpperCase())} required style={styles.formInput} placeholder="e.g. GIFT-XXXX-YYYY" />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem', borderTop: '1px solid #f3f4f6', paddingTop: '1rem' }}>
            <Button type="button" label="Cancel" severity="secondary" outlined onClick={() => setRedeemModalOpen(false)} />
            <Button type="submit" label="Redeem Now" severity="success" loading={redeeming} />
          </div>
        </form>
      </Dialog>

      {/* 10. Rate Order Products Review Modal */}
      {selectedOrderForReview && isProductReviewVisible && (
        <Dialog 
          visible={isProductReviewVisible} 
          onHide={() => { setIsProductReviewVisible(false); setSelectedOrderForReview(null); }} 
          header={<div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}><i className="pi pi-star" style={{ color: '#eab308', fontSize: '1.2rem' }}></i><span style={{ fontSize: '1.15rem', fontWeight: 700, color: '#1f2937' }}>Rate Order Products</span></div>} 
          style={{ width: '540px', maxWidth: '95vw', borderRadius: '14px' }} 
          modal
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', marginTop: '0.75rem' }}>
            <p style={{ fontSize: '0.85rem', color: '#64748b', margin: 0 }}>Please share your feedback for each culinary dish in this order:</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', maxHeight: '380px', overflowY: 'auto', paddingRight: '4px' }}>
              {Object.keys(productReviews).map((productId) => {
                const item = productReviews[productId];
                return (
                  <div key={productId} style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '0.85rem', backgroundColor: '#f8fafc' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <img src={item.image} alt={item.name} style={{ width: '45px', height: '45px', objectFit: 'cover', borderRadius: '6px', border: '1px solid #e5e7eb' }} />
                      <h4 style={{ margin: 0, fontWeight: 700, fontSize: '0.9rem', color: '#1e293b' }}>{item.name}</h4>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.2rem' }}>
                      <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#475569' }}>Your Rating:</span>
                      <Rating 
                        value={item.rating} 
                        onChange={(e) => {
                          setProductReviews(prev => ({
                            ...prev,
                            [productId]: { ...prev[productId], rating: e.value || 5 }
                          }));
                        }} 
                        cancel={false} 
                        stars={5} 
                        style={{ color: '#f59e0b', fontSize: '18px' }} 
                      />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                      <label style={{ fontSize: '0.78rem', fontWeight: 600, color: '#475569' }}>Feedback Comment</label>
                      <textarea
                        value={item.review}
                        onChange={(e) => {
                          setProductReviews(prev => ({
                            ...prev,
                            [productId]: { ...prev[productId], review: e.target.value }
                          }));
                        }}
                        placeholder="e.g. Fresh, flavorful, and cooked to perfection!"
                        style={{ ...styles.formInput, resize: 'vertical', minHeight: '55px', fontFamily: 'inherit' }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', borderTop: '1px solid #f3f4f6', paddingTop: '1rem' }}>
              <Button type="button" label="Cancel" severity="secondary" outlined onClick={() => { setIsProductReviewVisible(false); setSelectedOrderForReview(null); }} />
              <Button type="button" label="Submit Reviews" severity="success" loading={submittingReview} onClick={submitProductReviews} />
            </div>
          </div>
        </Dialog>
      )}

      {/* 11. Rate Delivery Partner Modal */}
      {selectedOrderForReview && isDeliveryReviewVisible && (
        <Dialog 
          visible={isDeliveryReviewVisible} 
          onHide={() => { setIsDeliveryReviewVisible(false); setSelectedOrderForReview(null); }} 
          header={<div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}><i className="pi pi-truck" style={{ color: '#3b82f6', fontSize: '1.2rem' }}></i><span style={{ fontSize: '1.15rem', fontWeight: 700, color: '#1f2937' }}>Rate Delivery Partner</span></div>} 
          style={{ width: '440px', maxWidth: '95vw', borderRadius: '14px' }} 
          modal
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', marginTop: '0.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', backgroundColor: '#eff6ff', padding: '0.85rem', borderRadius: '10px', border: '1px solid #bfdbfe' }}>
              <div style={{ backgroundColor: '#3b82f6', color: 'white', width: '38px', height: '38px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.1rem' }}>
                <i className="pi pi-user"></i>
              </div>
              <div>
                <h4 style={{ margin: 0, fontWeight: 700, color: '#1e3a8a', fontSize: '0.95rem' }}>
                  {typeof selectedOrderForReview.deliveryExecutive === 'object'
                    ? selectedOrderForReview.deliveryExecutive.name
                    : 'Delivery Executive'}
                </h4>
                <p style={{ margin: '2px 0 0 0', fontSize: '0.75rem', color: '#3b82f6', fontWeight: 600 }}>TastyHub Delivery Partner</p>
              </div>
            </div>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              <label style={{ fontSize: '0.82rem', fontWeight: 700, color: '#4b5563' }}>How was your delivery service?</label>
              <Rating 
                value={deliveryRating} 
                onChange={(e) => setDeliveryRating(e.value || 5)} 
                cancel={false} 
                stars={5} 
                style={{ color: '#f59e0b', fontSize: '22px' }} 
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              <label style={{ fontSize: '0.78rem', fontWeight: 600, color: '#4b5563' }}>Feedback Description</label>
              <textarea
                value={deliveryFeedback}
                onChange={(e) => setDeliveryFeedback(e.target.value)}
                placeholder="e.g. Prompt delivery, food arrived hot and friendly rider!"
                style={{ ...styles.formInput, resize: 'vertical', minHeight: '70px', fontFamily: 'inherit' }}
                required
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', borderTop: '1px solid #f3f4f6', paddingTop: '1rem' }}>
              <Button type="button" label="Cancel" severity="secondary" outlined onClick={() => { setIsDeliveryReviewVisible(false); setSelectedOrderForReview(null); }} />
              <Button type="button" label="Submit Feedback" severity="success" loading={submittingReview} onClick={submitDeliveryReview} />
            </div>
          </div>
        </Dialog>
      )}

    </div>
  );
};

const styles = {
  formInput: {
    padding: '0.65rem 0.85rem',
    borderRadius: '8px',
    border: '1px solid #d1d5db',
    fontSize: '0.85rem',
    outline: 'none',
    width: '100%'
  }
};

export default ProfilePage;
