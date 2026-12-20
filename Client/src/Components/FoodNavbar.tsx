import React, { useState, useEffect, useContext } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import {
  House,
  ListBullets,
  EnvelopeSimple,
  UserCircle,
  Heart,
  ShoppingCart,
  SignOut,
  SignIn,
  ChartBar,
  Package,
  ClipboardText,
  SquaresFour,
} from '@phosphor-icons/react';
import { AuthContext } from '../context/AuthContext';
import axios from 'axios';

interface NavMenuItem {
  key: string;
  label: string;
  path: string;
  icon: React.ReactNode;
  action?: () => void;
  danger?: boolean;
}

const FoodNavbar: React.FC = () => {
  const [cartCount, setCartCount] = useState<number>(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [windowWidth, setWindowWidth] = useState<number>(
    typeof window !== 'undefined' ? window.innerWidth : 1200
  );

  const auth = useContext(AuthContext);
  const navigate = useNavigate();
  const location = useLocation();
  const backendUrl = import.meta.env.VITE_BACKEND_URL;

  useEffect(() => {
    const handleResize = () => {
      setWindowWidth(window.innerWidth);
      if (window.innerWidth > 900) {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileMenuOpen]);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, []);

  useEffect(() => {
    const fetchAnnouncements = async () => {
      const token = auth?.token || localStorage.getItem('token');
      if (!token) {
        setAnnouncements([]);
        return;
      }
      try {
        const res = await axios.get(`${backendUrl}/api/promo/coupons/announcements`, {
          headers: { Authorization: `Bearer ${token}` },
          withCredentials: true,
        });
        if (res.data.success) {
          setAnnouncements(res.data.announcements || []);
        }
      } catch {
        setAnnouncements([]);
      }
    };

    fetchAnnouncements();
    const interval = setInterval(fetchAnnouncements, 60000);
    return () => clearInterval(interval);
  }, [auth?.isAuthenticated, auth?.token, backendUrl]);

  const getActiveKey = (pathname: string): string => {
    if (pathname === '/' || pathname === '/home' || pathname === '/user/home') return 'home';
    if (pathname === '/user/menu-items' || pathname === '/menu-items') return 'menu';
    if (pathname === '/user/contact' || pathname === '/contact') return 'contact';
    if (pathname === '/user/profilepage' || pathname === '/profilepage') return 'profile';
    if (pathname === '/admin/orderanalytics' || pathname === '/admin/home') return 'orderanalytics';
    if (pathname === '/admin/productspage') return 'products';
    if (pathname === '/admin/ordermanagement') return 'ordermanagement';
    if (pathname === '/admin/profilepage') return 'profile';
    if (pathname === '/delivery/home' || pathname === '/delivery/dashboard') return 'delivery_dashboard';
    return '';
  };

  const activeKey = getActiveKey(location.pathname);
  const isDesktop = windowWidth > 900;
  const isAdmin = auth?.user?.role === 'admin';

  const fetchCartCount = async () => {
    if (!auth?.isAuthenticated || !auth?.token) {
      setCartCount(0);
      return;
    }

    try {
      const res = await fetch(`${backendUrl}/api/cart/get_cart_items`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${auth.token}`,
          'Content-Type': 'application/json',
        },
        credentials: 'include',
      });

      if (res.status === 401) {
        auth?.logout?.();
        setCartCount(0);
        return;
      }

      const data = await res.json();
      if (data?.Cart_Items) {
        setCartCount(data.Cart_Items.reduce((total: number, item: any) => total + item.quantity, 0));
      } else {
        setCartCount(0);
      }
    } catch {
      setCartCount(0);
    }
  };

  useEffect(() => {
    let pollingInterval: ReturnType<typeof setInterval> | null = null;
    if (auth?.isAuthenticated && auth?.token) {
      fetchCartCount();
      pollingInterval = setInterval(fetchCartCount, 10000);
    } else {
      setCartCount(0);
    }

    const handleCartUpdate = () => {
      if (auth?.isAuthenticated && auth?.token) {
        fetchCartCount();
      }
    };

    window.addEventListener('cartUpdated', handleCartUpdate);
    (window as any).updateCartCount = fetchCartCount;

    return () => {
      window.removeEventListener('cartUpdated', handleCartUpdate);
      if (pollingInterval) clearInterval(pollingInterval);
      delete (window as any).updateCartCount;
    };
  }, [auth?.isAuthenticated, auth?.token]);

  const logout = async () => {
    const redirectPath =
      auth?.user?.role === 'admin'
        ? '/admin/auth'
        : auth?.user?.role === 'delivery_executive'
        ? '/delivery/auth'
        : '/user/home';

    setCartCount(0);
    setMobileMenuOpen(false);
    await auth?.logout?.(redirectPath);
  };

  const handleCartClick = () => {
    if (!auth?.isAuthenticated) {
      navigate('/user/auth');
      return;
    }
    navigate('/user/cart');
  };

  const buildMenuItems = (includeMobileExtras: boolean): NavMenuItem[] => {
    if (auth?.isAuthenticated) {
      if (isAdmin) {
        return [
          { key: 'orderanalytics', label: 'Analytics', path: '/admin/orderanalytics', icon: <ChartBar size={18} weight="regular" /> },
          { key: 'products', label: 'Products', path: '/admin/productspage', icon: <Package size={18} weight="regular" /> },
          { key: 'ordermanagement', label: 'Orders', path: '/admin/ordermanagement', icon: <ClipboardText size={18} weight="regular" /> },
          { key: 'profile', label: 'Profile', path: '/admin/profilepage', icon: <UserCircle size={18} weight="regular" /> },
          ...(includeMobileExtras
            ? [{ key: 'logout', label: 'Log out', path: '/admin/auth', icon: <SignOut size={18} weight="regular" />, action: logout, danger: true }]
            : []),
        ];
      }

      if (auth?.user?.role === 'delivery_executive') {
        return [
          { key: 'home', label: 'Home', path: '/user/home', icon: <House size={18} weight="regular" /> },
          { key: 'delivery_dashboard', label: 'Dashboard', path: '/delivery/home', icon: <SquaresFour size={18} weight="regular" /> },
          { key: 'profile', label: 'Profile', path: '/user/profilepage', icon: <UserCircle size={18} weight="regular" /> },
          ...(includeMobileExtras
            ? [{ key: 'logout', label: 'Log out', path: '/delivery/auth', icon: <SignOut size={18} weight="regular" />, action: logout, danger: true }]
            : []),
        ];
      }

      return [
        { key: 'home', label: 'Home', path: '/user/home', icon: <House size={18} weight="regular" /> },
        { key: 'menu', label: 'Menu', path: '/user/menu-items', icon: <ListBullets size={18} weight="regular" /> },
        { key: 'contact', label: 'Contact', path: '/user/contact', icon: <EnvelopeSimple size={18} weight="regular" /> },
        { key: 'profile', label: 'Profile', path: '/user/profilepage', icon: <UserCircle size={18} weight="regular" /> },
        ...(includeMobileExtras
          ? [{ key: 'logout', label: 'Log out', path: '/user/home', icon: <SignOut size={18} weight="regular" />, action: logout, danger: true }]
          : []),
      ];
    }

    const base: NavMenuItem[] = [
      { key: 'home', label: 'Home', path: '/user/home', icon: <House size={18} weight="regular" /> },
      { key: 'menu', label: 'Menu', path: '/user/menu-items', icon: <ListBullets size={18} weight="regular" /> },
      { key: 'contact', label: 'Contact', path: '/user/contact', icon: <EnvelopeSimple size={18} weight="regular" /> },
    ];

    if (includeMobileExtras) {
      base.push({
        key: 'login',
        label: 'Sign in or register',
        path: '/user/auth',
        icon: <SignIn size={18} weight="regular" />,
      });
    }

    return base;
  };

  const desktopItems = buildMenuItems(false);
  const mobileItems = buildMenuItems(true);

  return (
    <>
      {announcements.length > 0 && (
        <div className="th-announcement-bar caption-3" role="status">
          {announcements.map((ann, idx) => (
            <span key={idx} style={{ marginRight: 'var(--space-400)' }}>
              Offer code <strong>{ann.code}</strong>:{' '}
              {ann.discountType === 'percentage'
                ? `${ann.discountValue}% off`
                : `₹${ann.discountValue} off`}{' '}
              on orders above ₹{ann.minOrderAmount || 0}
            </span>
          ))}
        </div>
      )}

      <div className="th-nav-wrapper">
        <header className="th-floating-nav">
          <NavLink
            to="/user/home"
            className="th-nav-brand"
            aria-label="TastyHub home"
          >
            <img
              src="/logo.png"
              alt="TastyHub logo"
              width={28}
              height={28}
              style={{ width: '28px', height: '28px', objectFit: 'contain', display: 'block' }}
            />
            <span className="title-2" style={{ color: 'var(--text-primary)', fontWeight: 600 }}>
              TastyHub
            </span>
          </NavLink>

          {isDesktop && (
            <nav className="th-nav-links" aria-label="Main navigation">
              {desktopItems.map((item) => {
                const isActive = activeKey === item.key;
                return (
                  <NavLink
                    key={item.key}
                    to={item.path}
                    aria-current={isActive ? 'page' : undefined}
                    className={`th-nav-link title-4 ${isActive ? 'th-nav-link-active' : ''}`}
                  >
                    {item.label}
                  </NavLink>
                );
              })}
            </nav>
          )}

          <div className="th-nav-actions">
            {!isAdmin && (
              <>
                {auth?.isAuthenticated && (
                  <button
                    type="button"
                    onClick={() => navigate('/user/wishlist')}
                    className="th-icon-btn"
                    aria-label="Open wishlist"
                    title="Wishlist"
                  >
                    <Heart size={20} weight="regular" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleCartClick}
                  className="th-icon-btn"
                  aria-label={cartCount > 0 ? `Open cart, ${cartCount} items` : 'Open cart'}
                  title="Cart"
                >
                  <ShoppingCart size={20} weight="regular" />
                  {cartCount > 0 && (
                    <span className="th-cart-badge caption-3" aria-hidden="true">
                      {cartCount}
                    </span>
                  )}
                </button>
              </>
            )}

            {isDesktop && auth?.isAuthenticated && (
              <button
                type="button"
                onClick={logout}
                className="th-icon-btn"
                aria-label="Log out"
                title="Log out"
                style={{ color: 'var(--danger)' }}
              >
                <SignOut size={20} weight="regular" />
              </button>
            )}

            {isDesktop && !auth?.isAuthenticated && (
              <NavLink
                to="/user/auth"
                className="th-btn-primary button-sm"
                style={{ padding: 'var(--space-75) var(--space-100)' }}
              >
                Sign in
              </NavLink>
            )}

            {!isDesktop && (
              <button
                type="button"
                className={`th-menu-toggle ${mobileMenuOpen ? 'is-open' : ''}`}
                aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                aria-expanded={mobileMenuOpen}
                aria-controls="th-mobile-nav-panel"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
              >
                <span className="th-menu-line th-menu-line-top" />
                <span className="th-menu-line th-menu-line-mid" />
                <span className="th-menu-line th-menu-line-bot" />
              </button>
            )}
          </div>
        </header>
      </div>

      
      <nav
        id="th-mobile-nav-panel"
        aria-label="Mobile navigation"
        aria-hidden={!mobileMenuOpen}
        className={`th-mobile-menu ${mobileMenuOpen ? 'is-open' : ''}`}
      >
        <ul className="th-mobile-menu-list">
          {mobileItems.map((item, idx) => {
            const isActive = activeKey === item.key;
            const stepDelay = Math.min(idx * 60, 400);

            return (
              <li
                key={item.key}
                className="th-mobile-menu-item"
                style={{
                  transitionDelay: mobileMenuOpen ? `${stepDelay}ms` : '0ms',
                }}
              >
                {item.action ? (
                  <button
                    type="button"
                    onClick={item.action}
                    tabIndex={mobileMenuOpen ? 0 : -1}
                    className="th-mobile-menu-link title-1"
                    style={item.danger ? { color: 'var(--danger)' } : undefined}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                ) : (
                  <NavLink
                    to={item.path}
                    tabIndex={mobileMenuOpen ? 0 : -1}
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`th-mobile-menu-link title-1 ${isActive ? 'is-active' : ''}`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </NavLink>
                )}
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
};

export default FoodNavbar;
