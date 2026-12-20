import { useState, useEffect, FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import {
  ArrowLeft,
  ArrowRight,
  MagnifyingGlass,
  X,
  CaretDown,
  WarningCircle,
  Star,
} from '@phosphor-icons/react';
import customStyles from '../../styles/Styles';
import Testimonials from '../../Components/Testimonials';
import ProductSelection from '../../Components/ProductSelection';
import FeaturedProducts from '../../Components/FeaturedProducts';
import FeaturedRestaurants from '../../Components/FeaturedRestaurants';
import ScrollReveal from '../../Components/ScrollReveal';
import { Skel, SkelLines } from '../../Components/Skeletons/SkeletonPrimitives';

interface Product {
  _id: string;
  name: string;
  description: string;
  image: string;
  price: number;
  category: string;
  rating?: number | { rate: number; count: number };
  discountPercentage?: number;
  discountPrice?: number;
}

const heroSlides = [
  { label: 'Biryani', category: 'NonVeg', image: '/biryani_banner.png', alt: 'Slow cooked aromatic spiced biryani served warm in a deep bowl' },
  { label: 'Pizzas', category: 'Pizzas', image: '/pizzas_banner.png', alt: 'Hand stretched woodfired pizza fresh from the stone oven' },
  { label: 'Burgers', category: 'Burgers', image: '/burgers_banner.png', alt: 'Craft pressed burger on a toasted brioche bun with house sauce' },
  { label: 'Pure veg', category: 'Veg', image: '/veg_banner.png', alt: 'Fresh pure vegetarian harvest bowl with crisp greens and herbs' },
  { label: 'Desserts', category: 'Desserts', image: '/desserts_banner.png', alt: 'Rich chocolate dessert plated for evening delivery' },
];

const spotlightSlides = [
  {
    id: 'spotlight-kitchens',
    eyebrow: 'Local kitchens · Fresh daily',
    lineOne: 'Filter dishes by',
    lineTwo: 'diet and kitchen',
    description: 'Separate vegetarian and non vegetarian choices in one click, compare dish details side by side, and inspect ingredient lists before adding to cart.',
    image: '/pizzas_banner.png',
    alt: 'Stone baked woodfired pizza topped with fresh basil and melted cheese',
    primaryLabel: 'Explore the full menu',
    primaryTo: '/user/menu-items',
    secondaryLabel: 'Browse pure veg',
    secondaryCategory: 'Veg',
  },
  {
    id: 'spotlight-tastybot',
    eyebrow: 'TastyBot assistant',
    lineOne: 'Ask for picks,',
    lineTwo: 'combos and offers',
    description: 'Our built in dining assistant reads the live menu, combo bundles, and active coupons so you can decide what to order in seconds.',
    image: '/desserts_banner.png',
    alt: 'Warm dark chocolate molten lava cake with vanilla bean gelato',
    primaryLabel: 'View combo deals',
    primaryTo: '/user/combodeals',
    secondaryLabel: 'See active offers',
    secondaryTo: '/user/dealsdiscount',
  },
  {
    id: 'spotlight-tracking',
    eyebrow: 'Real time fulfillment',
    lineOne: 'Follow every order',
    lineTwo: 'to your doorstep',
    description: 'Watch live status updates from Accepted and Preparing to Pickup and Delivered, and download itemized PDF invoices from your orders page.',
    image: '/biryani_banner.png',
    alt: 'Authentic royal Hyderabadi dum biryani steaming in a clay handi pot',
    primaryLabel: 'Order your meal',
    primaryTo: '/user/menu-items',
    secondaryLabel: 'Browse biryani',
    secondaryCategory: 'NonVeg',
  },
];

const categoryTabs = [
  { name: 'All dishes', value: '' },
  { name: 'Biryani', value: 'NonVeg' },
  { name: 'Burgers', value: 'Burgers' },
  { name: 'Pizzas', value: 'Pizzas' },
  { name: 'Pure veg', value: 'Veg' },
  { name: 'Desserts', value: 'Desserts' },
  { name: 'Sweets', value: 'Sweets' },
  { name: 'Ice cream', value: 'IceCream' },
  { name: 'Juices', value: 'Fruit Juice' },
];

const standards = [
  {
    num: '01',
    title: 'Every ingredient disclosed upfront',
    detail: 'Read calorie figures, allergen notices, and complete ingredient tags on each dish before anything enters your cart.',
  },
  {
    num: '02',
    title: 'Live progress from stove to doorstep',
    detail: 'Follow every order across Accepted, Preparing, Pickup, Out for Delivery, and Delivered directly from your orders page.',
  },
  {
    num: '03',
    title: 'Flexible checkout without friction',
    detail: 'Pay via Razorpay for cards, UPI, and NetBanking, or redeem wallet balance, gift cards, promo codes, and cash on delivery.',
  },
  {
    num: '04',
    title: 'Built in dining assistant, TastyBot',
    detail: 'Ask for spice recommendations, active coupon details, or combo meal suggestions anytime while choosing tonight’s meal.',
  },
];

const steps = [
  {
    num: '01',
    title: 'Browse by craving or kitchen',
    detail: 'Move straight between biryani, woodfired pizzas, burgers, pure veg bowls, desserts, and partner kitchens.',
  },
  {
    num: '02',
    title: 'Review details and check out',
    detail: 'Inspect ingredients and calories, apply coupons or gift cards, and pay online or on arrival.',
  },
  {
    num: '03',
    title: 'Track delivery and save receipts',
    detail: 'Watch live status transitions and download itemized PDF tax invoices straight from your order history.',
  },
];

const faqItems = [
  {
    question: 'How do I place an order on TastyHub?',
    answer: 'Browse the menu, open any dish to review calories and ingredients, add items to your cart, confirm your delivery address, and complete payment online or with cash on delivery.',
  },
  {
    question: 'What are TastyHub delivery hours?',
    answer: 'We deliver from 9:00 AM to 11:00 PM, seven days a week. Peak lunch and dinner periods may take slightly longer depending on kitchen demand.',
  },
  {
    question: 'How long does delivery usually take?',
    answer: 'Standard delivery typically takes 30 to 45 minutes depending on your location, weather conditions, and current order volume.',
  },
  {
    question: 'Can I track my order after checkout?',
    answer: 'Yes. Your orders page shows a live progress timeline across Accepted, Preparing, Pickup, Out for Delivery, and Delivered, plus downloadable PDF tax invoices.',
  },
  {
    question: 'Which payment methods are accepted?',
    answer: 'TastyHub accepts credit and debit cards, UPI, and NetBanking via Razorpay, along with cash on delivery for eligible orders, in app wallet balance, gift cards, and promo coupons.',
  },
  {
    question: 'Are vegetarian options and nutrition details listed?',
    answer: 'Yes. Pure veg kitchens and dishes carry clear veg tags, and dish detail views list calories, allergen notices, and ingredient breakdowns.',
  },
  {
    question: 'How do order cancellations and refunds work?',
    answer: 'Pending orders can be cancelled directly from your orders page with refunds returned to your TastyHub wallet or original payment method.',
  },
  {
    question: 'Are delivery charges shown before I pay?',
    answer: 'Yes. Your cart and checkout summary calculate any delivery fee before payment and display progress toward the current free delivery order threshold.',
  },
];

export default function Homepage() {
  const [heroIndex, setHeroIndex] = useState<number>(0);
  const [spotlightIndex, setSpotlightIndex] = useState<number>(0);
  const [products, setProducts] = useState<Product[]>([]);
  const [featuredProducts, setFeaturedProducts] = useState<Product[]>([]);
  const [selectedProducts, setSelectedProducts] = useState<Product[]>([]);
  const [filteredProducts, setFilteredProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchFeedback, setSearchFeedback] = useState<string | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [productsPerPage] = useState<number>(12);
  const [categoryDiscounts, setCategoryDiscounts] = useState<{ [key: string]: number }>({});
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [reloadTick, setReloadTick] = useState<number>(0);

  const backendUrl = import.meta.env.VITE_BACKEND_URL;

  const shuffleArray = <T,>(array: T[]): T[] => {
    const newArray = [...array];
    for (let i = newArray.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [newArray[i], newArray[j]] = [newArray[j], newArray[i]];
    }
    return newArray;
  };

  useEffect(() => {
    const timer = setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % heroSlides.length);
    }, 5500);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setSpotlightIndex((prev) => (prev + 1) % spotlightSlides.length);
    }, 6000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const styleElement = document.createElement('style');
    styleElement.innerHTML = customStyles;
    document.head.appendChild(styleElement);
    return () => {
      document.head.removeChild(styleElement);
    };
  }, []);

  useEffect(() => {
    const searchParam = searchParams.get('search');
    if (searchParam) {
      setSearchQuery(searchParam);
      setTimeout(() => {
        const element = document.getElementById('our-selection-section');
        if (element) {
          element.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 300);
      const newParams = new URLSearchParams(searchParams);
      newParams.delete('search');
      setSearchParams(newParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    const fetchHomeData = async () => {
      try {
        setLoading(true);
        setError(null);

        const prodRes = await axios.get(`${backendUrl}/api/products/getallproducts`);

        const data = prodRes.data?.data || [];
        const typedProducts: Product[] = data.map((item: any) => ({
          _id: item._id,
          name: item.title,
          description: item.description || 'No description available',
          image: item.image || '',
          price: typeof item.price === 'number' ? item.price : 0,
          category: item.category || 'Uncategorized',
          rating: item.rating ? item.rating : { rate: 0, count: 0 },
          discountPercentage: item.discountPercentage || 0,
          discountPrice: item.discountPrice || item.price,
        }));

        setProducts(typedProducts);
        const shuffledProducts = shuffleArray<Product>(typedProducts);
        setFeaturedProducts(shuffledProducts.slice(0, 8));
        setSelectedProducts(shuffledProducts.slice(0, productsPerPage));

        const uniqueCategories = [...new Set(typedProducts.map((product) => product.category))];
        const discounts: { [key: string]: number } = {};
        uniqueCategories.forEach((category) => {
          discounts[category] = 0;
        });
        setCategoryDiscounts(discounts);
      } catch {
        setError('Unable to load the live menu right now. Retry below or open the full menu page.');
      } finally {
        setLoading(false);
      }
    };

    fetchHomeData();
  }, [productsPerPage, backendUrl, reloadTick]);

  useEffect(() => {
    let results = [...products];

    if (selectedCategory) {
      results = results.filter((product) => product.category === selectedCategory);
    }

    if (searchQuery) {
      const lowered = searchQuery.toLowerCase();
      results = results.filter(
        (product) =>
          product.name.toLowerCase().includes(lowered) ||
          product.description.toLowerCase().includes(lowered) ||
          product.category.toLowerCase().includes(lowered)
      );
    }

    setFilteredProducts(results);
    setCurrentPage(1);
  }, [selectedCategory, searchQuery, products]);

  useEffect(() => {
    const indexOfLastProduct = currentPage * productsPerPage;
    const indexOfFirstProduct = indexOfLastProduct - productsPerPage;

    if (selectedCategory || searchQuery) {
      setSelectedProducts(filteredProducts.slice(indexOfFirstProduct, indexOfLastProduct));
    } else {
      setSelectedProducts(products.slice(indexOfFirstProduct, indexOfLastProduct));
    }
  }, [currentPage, filteredProducts, products, productsPerPage, selectedCategory, searchQuery]);

  const scrollToSelection = () => {
    setTimeout(() => {
      const element = document.getElementById('our-selection-section');
      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 100);
  };

  const handleCategoryClick = (category: string) => {
    setSelectedCategory(category || null);
    setSearchFeedback(null);
    scrollToSelection();
  };

  const resetCategoryFilter = () => {
    setSelectedCategory(null);
    setSearchQuery('');
    setSearchFeedback(null);
    setCurrentPage(1);
  };

  const paginate = (pageNumber: number) => {
    setCurrentPage(pageNumber);
    scrollToSelection();
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) {
      setSearchFeedback('Enter a dish name, cuisine, or keyword to filter the menu.');
      return;
    }
    setSearchFeedback(null);
    scrollToSelection();
  };

  const calculateDiscountedPrice = (originalPrice: number, category: string) => {
    const discountPercentage = categoryDiscounts[category];
    if (!discountPercentage) return originalPrice;
    return originalPrice - originalPrice * (discountPercentage / 100);
  };

  const renderStarRating = (rating: number) => {
    const safeRating = Math.min(5, Math.max(0, rating || 0));
    const fullStars = Math.floor(safeRating);

    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-25)', color: '#d97706', marginBottom: 'var(--space-75)' }}>
        {Array.from({ length: fullStars }, (_, i) => (
          <Star key={`full-${i}`} size={14} weight="fill" aria-hidden="true" />
        ))}
        {Array.from({ length: 5 - fullStars }, (_, i) => (
          <Star key={`empty-${i}`} size={14} weight="regular" color="#d1d5db" aria-hidden="true" />
        ))}
        <span className="caption-5" style={{ color: 'var(--text-tertiary)', marginLeft: 'var(--space-50)' }}>
          {safeRating.toFixed(1)}
        </span>
      </div>
    );
  };

  const hasCatalogResults = selectedProducts.length > 0;

  return (
    <div className="th-page-shell">
      
      <section className="th-hero-cinematic" aria-labelledby="hero-heading">
        {heroSlides.map((slide, idx) => (
          <img
            key={slide.label}
            src={slide.image}
            alt={slide.alt}
            className={`th-hero-photo ${heroIndex === idx ? 'is-active' : ''}`}
          />
        ))}
        <div className="th-cinematic-scrim-left" aria-hidden="true" />

        <div className="th-hero-cinematic-content">
          <div className="th-cinematic-eyebrow caption-3">
            <span className="th-cinematic-eyebrow-rule" aria-hidden="true" />
            <span>Nellore kitchens · Daily delivery</span>
          </div>

          <h1 id="hero-heading" className="heading-1" style={{ margin: 0, color: '#ffffff' }}>
            <span style={{ display: 'block' }}>Fresh local meals</span>
            <span className="th-cinematic-accent-text" style={{ display: 'block' }}>
              without the guesswork
            </span>
          </h1>

          <p className="title-2" style={{ margin: 0, color: '#e5e7eb', fontWeight: 400, maxWidth: '560px' }}>
            Order biryani, woodfired pizzas, craft burgers, pure veg bowls, and desserts from local kitchens with clear ingredient tags and live delivery tracking.
          </p>

          <div className="th-cinematic-actions">
            <Link to="/user/menu-items" className="th-pill-primary button-md">
              Order your meal
              <ArrowRight size={18} weight="regular" aria-hidden="true" />
            </Link>
          </div>

          <div className="th-hero-cinematic-meta" aria-label="Service highlights">
            <div>
              <div className="title-2" style={{ color: '#ffffff', fontWeight: 600 }}>
                30 to 45 min
              </div>
              <div className="caption-2" style={{ color: '#d1d5db' }}>
                Standard delivery window
              </div>
            </div>
            <div>
              <div className="title-2" style={{ color: '#ffffff', fontWeight: 600 }}>
                9 AM to 11 PM
              </div>
              <div className="caption-2" style={{ color: '#d1d5db' }}>
                Open seven days a week
              </div>
            </div>
            <div>
              <div className="title-2" style={{ color: '#ffffff', fontWeight: 600 }}>
                Live timeline
              </div>
              <div className="caption-2" style={{ color: '#d1d5db' }}>
                From stove to doorstep
              </div>
            </div>
          </div>
        </div>

        <div className="th-hero-dots" role="tablist" aria-label="Select hero slide">
          {heroSlides.map((slide, idx) => (
            <button
              key={slide.label}
              type="button"
              role="tab"
              aria-selected={heroIndex === idx}
              aria-label={`Show ${slide.label} banner`}
              className={`th-hero-dot-btn ${heroIndex === idx ? 'is-active' : ''}`}
              onClick={() => setHeroIndex(idx)}
            />
          ))}
        </div>
      </section>

      
      <section className="th-band th-band-subtle th-band-gap" aria-labelledby="standards-heading">
        <div className="th-full-container">
          <ScrollReveal>
            <div className="th-split-editorial">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-200)', maxWidth: '520px' }}>
                <span
                  className="caption-3"
                  style={{ color: 'var(--brand-active)', letterSpacing: '0.08em', textTransform: 'uppercase' }}
                >
                  Why diners switch
                </span>
                <h2 id="standards-heading" className="heading-2" style={{ margin: 0, color: 'var(--text-primary)' }}>
                  Ordering dinner should feel clear from menu to doorstep
                </h2>
                <p className="body-3" style={{ margin: 0, color: 'var(--text-secondary)' }}>
                  Most delivery apps bury nutrition notes, show vague order statuses, and slow down refunds. TastyHub lays every detail out plainly before you place an order.
                </p>
              </div>

              <div className="th-index-list">
                {standards.map((item) => (
                  <div key={item.num} className="th-index-row">
                    <span className="heading-5 th-index-num">{item.num}</span>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-50)' }}>
                      <h3 className="heading-6" style={{ margin: 0, color: 'var(--text-primary)' }}>
                        {item.title}
                      </h3>
                      <p className="body-3" style={{ margin: 0, color: 'var(--text-secondary)' }}>
                        {item.detail}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </ScrollReveal>
        </div>
      </section>

      
      <section className="th-band" aria-labelledby="how-it-works-heading">
        <div className="th-full-container">
          <ScrollReveal>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-75)', marginBottom: 'var(--space-600)', maxWidth: '640px' }}>
              <span
                className="caption-3"
                style={{ color: 'var(--brand-active)', letterSpacing: '0.08em', textTransform: 'uppercase' }}
              >
                How it works
              </span>
              <h2 id="how-it-works-heading" className="heading-2" style={{ margin: 0, color: 'var(--text-primary)' }}>
                Three direct steps to dinner
              </h2>
            </div>

            <div className="th-steps-open">
              {steps.map((step) => (
                <article key={step.num} className="th-step-item">
                  <span className="heading-1" style={{ color: 'var(--brand-active)', fontWeight: 400 }}>
                    {step.num}
                  </span>
                  <h3 className="heading-5" style={{ margin: 0, color: 'var(--text-primary)' }}>
                    {step.title}
                  </h3>
                  <p className="body-3" style={{ margin: 0, color: 'var(--text-secondary)', maxWidth: '380px' }}>
                    {step.detail}
                  </p>
                </article>
              ))}
            </div>
          </ScrollReveal>
        </div>
      </section>

      
      <section aria-label="Platform highlights slider" style={{ width: '100%' }}>
        {(() => {
          const activeSlide = spotlightSlides[spotlightIndex];
          return (
            <div className="th-cinematic-banner" style={{ minHeight: '460px', cursor: 'default' }}>
              {spotlightSlides.map((slide, idx) => (
                <img
                  key={slide.id}
                  src={slide.image}
                  alt={slide.alt}
                  className={`th-hero-photo ${spotlightIndex === idx ? 'is-active' : ''}`}
                />
              ))}
              <div className="th-cinematic-scrim-left" aria-hidden="true" />

              <div className="th-cinematic-content">
                <div className="th-cinematic-eyebrow caption-3">
                  <span className="th-cinematic-eyebrow-rule" aria-hidden="true" />
                  <span>{activeSlide.eyebrow}</span>
                </div>

                <h2 className="heading-1" style={{ margin: 0, color: '#ffffff' }}>
                  <span style={{ display: 'block' }}>{activeSlide.lineOne}</span>
                  <span className="th-cinematic-accent-text" style={{ display: 'block' }}>
                    {activeSlide.lineTwo}
                  </span>
                </h2>

                <p className="body-3" style={{ margin: 0, color: '#e5e7eb', maxWidth: '480px' }}>
                  {activeSlide.description}
                </p>

                <div className="th-cinematic-actions">
                  <Link to={activeSlide.primaryTo} className="th-pill-primary button-sm">
                    {activeSlide.primaryLabel}
                    <ArrowRight size={16} weight="regular" aria-hidden="true" />
                  </Link>
                  {activeSlide.secondaryTo ? (
                    <Link to={activeSlide.secondaryTo} className="th-pill-ghost button-sm">
                      {activeSlide.secondaryLabel}
                    </Link>
                  ) : activeSlide.secondaryCategory ? (
                    <button
                      type="button"
                      className="th-pill-ghost button-sm"
                      onClick={() => handleCategoryClick(activeSlide.secondaryCategory)}
                    >
                      {activeSlide.secondaryLabel}
                    </button>
                  ) : null}
                </div>
              </div>

              <div className="th-slider-controls">
                <button
                  type="button"
                  className="th-slider-arrow"
                  aria-label="Previous highlight slide"
                  onClick={() =>
                    setSpotlightIndex((prev) =>
                      prev === 0 ? spotlightSlides.length - 1 : prev - 1
                    )
                  }
                >
                  <ArrowLeft size={16} weight="regular" />
                </button>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-75)', padding: '0 var(--space-50)' }}>
                  {spotlightSlides.map((slide, idx) => (
                    <button
                      key={slide.id}
                      type="button"
                      aria-label={`Go to slide ${idx + 1}: ${slide.eyebrow}`}
                      aria-current={spotlightIndex === idx ? 'true' : undefined}
                      className={`th-hero-dot-btn ${spotlightIndex === idx ? 'is-active' : ''}`}
                      onClick={() => setSpotlightIndex(idx)}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  className="th-slider-arrow"
                  aria-label="Next highlight slide"
                  onClick={() =>
                    setSpotlightIndex((prev) => (prev + 1) % spotlightSlides.length)
                  }
                >
                  <ArrowRight size={16} weight="regular" />
                </button>
              </div>
            </div>
          );
        })()}
      </section>

      
      <section className="th-band" aria-labelledby="menu-discovery-heading">
        <div className="th-full-container" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-600)' }}>
          <div className="th-search-card">
            <div className="th-search-card-header">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-75)' }}>
                <span
                  className="caption-3"
                  style={{ color: 'var(--brand-active)', letterSpacing: '0.08em', textTransform: 'uppercase' }}
                >
                  Live catalog
                </span>
                <h2 id="menu-discovery-heading" className="heading-2" style={{ margin: 0, color: 'var(--text-primary)' }}>
                  Browse dishes right now
                </h2>
                <p className="body-3" style={{ margin: 0, color: 'var(--text-secondary)' }}>
                  Search by dish name, ingredient, or cuisine, or pick a category below to filter the live menu.
                </p>
              </div>
              <span className="caption-2" style={{ color: 'var(--text-tertiary)' }}>
                {products.length > 0 ? `${products.length} dishes available` : 'Live kitchen catalog'}
              </span>
            </div>

            <form className="th-search-form" onSubmit={handleSearchSubmit} noValidate>
              <label
                htmlFor="th-home-search"
                style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}
              >
                Search dishes
              </label>
              <MagnifyingGlass size={20} weight="regular" color="#6b7280" style={{ flexShrink: 0 }} aria-hidden="true" />
              <input
                id="th-home-search"
                type="search"
                className="th-search-input"
                placeholder="Search biryani, woodfired pizza, craft burgers, desserts"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (searchFeedback) setSearchFeedback(null);
                }}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="th-icon-btn"
                  aria-label="Clear search query"
                  onClick={() => {
                    setSearchQuery('');
                    setSearchFeedback(null);
                  }}
                >
                  <X size={16} weight="regular" />
                </button>
              )}
              <button type="submit" className="th-pill-primary button-sm">
                Search dishes
                <ArrowRight size={16} weight="regular" aria-hidden="true" />
              </button>
            </form>

            {searchFeedback && (
              <p className="caption-2" role="alert" style={{ margin: 0, color: 'var(--danger)' }}>
                {searchFeedback}
              </p>
            )}

            <div className="th-category-tabs" role="tablist" aria-label="Filter dishes by category">
              {categoryTabs.map((tab) => {
                const isActive = (tab.value === '' && !selectedCategory) || selectedCategory === tab.value;
                return (
                  <button
                    key={tab.name}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`th-cat-tab caption-1 ${isActive ? 'is-active' : ''}`}
                    onClick={() => handleCategoryClick(tab.value)}
                  >
                    {tab.name}
                  </button>
                );
              })}
            </div>
          </div>

          {loading ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-300)' }} aria-busy="true" aria-label="Loading live menu">
              <div className="th-steps-open">
                {[0, 1, 2].map((idx) => (
                  <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-200)' }}>
                    <Skel width="100%" height={200} radius={6} />
                    <SkelLines count={2} />
                    <Skel width="40%" height={20} radius={4} />
                  </div>
                ))}
              </div>
            </div>
          ) : error ? (
            <div className="th-state-open" role="alert">
              <WarningCircle size={28} weight="regular" color="#dc2626" aria-hidden="true" />
              <h3 className="heading-5" style={{ margin: 0, color: 'var(--text-primary)' }}>
                Live menu unavailable
              </h3>
              <p className="body-3" style={{ margin: 0, color: 'var(--text-secondary)', maxWidth: '520px' }}>
                {error}
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-100)', justifyContent: 'center', marginTop: 'var(--space-75)' }}>
                <button
                  type="button"
                  className="th-btn-secondary button-sm"
                  onClick={() => setReloadTick((n) => n + 1)}
                >
                  Retry loading
                </button>
                <Link to="/user/menu-items" className="th-btn-primary button-sm">
                  Open menu page
                </Link>
              </div>
            </div>
          ) : (
            <>
              <FeaturedRestaurants
                onSelectCategory={handleCategoryClick}
                selectedCategory={selectedCategory}
              />

              {featuredProducts.length > 0 && (
                <FeaturedProducts
                  featuredProducts={featuredProducts}
                  categoryDiscounts={categoryDiscounts}
                  calculateDiscountedPrice={calculateDiscountedPrice}
                  renderStarRating={renderStarRating}
                />
              )}

              <div id="our-selection-section" style={{ scrollMarginTop: '100px' }}>
                {(searchQuery || selectedCategory) && (
                  <div
                    style={{
                      padding: 'var(--space-100) 0',
                      marginBottom: 'var(--space-200)',
                      borderBottom: '1px solid var(--border-accent)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 'var(--space-100)',
                      flexWrap: 'wrap',
                    }}
                  >
                    <span className="body-2" style={{ color: 'var(--brand-active)' }}>
                      Showing results
                      {searchQuery ? ` for "${searchQuery}"` : ''}
                      {selectedCategory ? ` in ${selectedCategory}` : ''}
                    </span>
                    <button
                      type="button"
                      className="th-btn-secondary button-sm"
                      onClick={resetCategoryFilter}
                      aria-label="Clear active menu filter"
                    >
                      <X size={14} weight="regular" aria-hidden="true" />
                      Clear filter
                    </button>
                  </div>
                )}

                {hasCatalogResults ? (
                  <ProductSelection
                    selectedProducts={selectedProducts}
                    selectedCategory={selectedCategory}
                    resetCategoryFilter={resetCategoryFilter}
                    categoryDiscounts={categoryDiscounts}
                    currentPage={currentPage}
                    paginate={paginate}
                    filteredProducts={filteredProducts}
                    productsPerPage={productsPerPage}
                  />
                ) : (
                  <div className="th-state-open">
                    <MagnifyingGlass size={28} weight="regular" color="#6b7280" aria-hidden="true" />
                    <h3 className="heading-5" style={{ margin: 0, color: 'var(--text-primary)' }}>
                      No dishes matched your filter
                    </h3>
                    <p className="body-3" style={{ margin: 0, color: 'var(--text-secondary)', maxWidth: '480px' }}>
                      Reset your search or category selection to see every available dish from local kitchens.
                    </p>
                    <button
                      type="button"
                      className="th-btn-primary button-sm"
                      onClick={resetCategoryFilter}
                    >
                      Show all dishes
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </section>

      
      <section className="th-band th-band-subtle th-band-gap" aria-label="Customer feedback">
        <div className="th-full-container">
          <ScrollReveal>
            <Testimonials />
          </ScrollReveal>
        </div>
      </section>

      <section className="th-band" aria-labelledby="faq-heading">
        <div className="th-full-container">
          <ScrollReveal>
            <div className="th-faq-section-header">
              <div className="th-hero-eyebrow caption-3">
                <span className="th-hero-eyebrow-line" aria-hidden="true" />
                <span>Common questions</span>
              </div>
              <h2 id="faq-heading" className="heading-2" style={{ margin: 0, color: 'var(--text-primary)' }}>
                Frequently asked questions
              </h2>
              <p className="body-3" style={{ margin: 0, color: 'var(--text-secondary)' }}>
                Clear answers on delivery windows, live order tracking, payment choices, and refunds.
              </p>
            </div>

            <div className="th-faq-grid">
              {faqItems.map((item, idx) => {
                const isOpen = openFaqIndex === idx;
                const panelId = `faq-panel-${idx}`;
                const displayNumber = String(idx + 1).padStart(2, '0');
                return (
                  <div
                    key={item.question}
                    className={`th-faq-card ${isOpen ? 'is-open' : ''}`}
                  >
                    <button
                      type="button"
                      className="th-faq-trigger title-2"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    >
                      <span className="th-faq-num caption-3" aria-hidden="true">
                        {displayNumber}
                      </span>
                      <span className="th-faq-question-text">{item.question}</span>
                      <span className="th-faq-icon" aria-hidden="true">
                        <CaretDown size={16} weight="regular" />
                      </span>
                    </button>
                    {isOpen && (
                      <div id={panelId} className="th-faq-panel body-3">
                        {item.answer}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="th-faq-footer-bar">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-50)' }}>
                <span className="title-2" style={{ color: 'var(--text-primary)', fontWeight: 600 }}>
                  Still need help with an order?
                </span>
                <span className="body-6" style={{ color: 'var(--text-secondary)' }}>
                  Reach our team directly for delivery updates, refunds, or menu questions.
                </span>
              </div>
              <Link to="/user/contact" className="th-btn-primary button-sm">
                Contact support
                <ArrowRight size={16} weight="regular" aria-hidden="true" />
              </Link>
            </div>
          </ScrollReveal>
        </div>
      </section>
    </div>
  );
}
