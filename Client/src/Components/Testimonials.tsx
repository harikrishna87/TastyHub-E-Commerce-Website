import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Quotes, Star } from '@phosphor-icons/react';

interface Testimonial {
  id: number;
  name: string;
  role: string;
  text: string;
  avatar: string;
  rating: number;
}

const testimonialsList: Testimonial[] = [
  {
    id: 1,
    name: 'Haarini',
    role: 'Regular customer',
    text: 'Food quality and delivery speed stay dependable on every order. I have ordered family meals here regularly and the taste remains consistent.',
    avatar: 'https://images.unsplash.com/photo-1663893364107-a6ecd06cf615?q=80&w=150&h=150&auto=format&fit=crop',
    rating: 5,
  },
  {
    id: 2,
    name: 'Srikanth',
    role: 'Food blogger',
    text: 'Reliable kitchen standards across categories. Flavors stay balanced and containers arrive sealed so sauces do not spill during transit.',
    avatar: 'https://images.unsplash.com/photo-1641288883869-c463bc6c2a58?q=80&w=150&h=150&auto=format&fit=crop',
    rating: 5,
  },
  {
    id: 3,
    name: 'Mahitha',
    role: 'Culinary critic',
    text: 'TastyHub brings together a broad mix of local dishes. From spiced biryanis to craft burgers, preparation stays thoughtful and consistent.',
    avatar: 'https://plus.unsplash.com/premium_photo-1691784781482-9af9bce05096?q=80&w=150&h=150&auto=format&fit=crop',
    rating: 4.5,
  },
  {
    id: 4,
    name: 'Ramesh',
    role: 'Chef',
    text: 'Fresh vegetables, tender cuts, and clean seasoning on every dish I have tried. It has become my regular pick when ordering dinner.',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&h=150&fit=crop',
    rating: 5,
  },
  {
    id: 5,
    name: 'Kavya',
    role: 'Home cook',
    text: 'TastyHub thalis remind me of familiar meals cooked at home. Balanced spice levels, clean packing, and filling portions.',
    avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?q=80&w=150&h=150&auto=format&fit=crop',
    rating: 4.5,
  },
  {
    id: 6,
    name: 'Deepika',
    role: 'Repeat diner',
    text: 'Pizzas arrive warm and ready to slice. Checkout stays straightforward and delivery partners communicate clearly on arrival.',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&h=150&fit=crop',
    rating: 5,
  },
];

const Testimonials: React.FC = () => {
  const [page, setPage] = useState<number>(0);
  const totalPages = 2;
  const visibleItems = testimonialsList.slice(page * 3, page * 3 + 3);

  return (
    <div style={{ width: '100%' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          gap: 'var(--space-300)',
          flexWrap: 'wrap',
          marginBottom: 'var(--space-500)',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-75)', maxWidth: '640px' }}>
          <span
            className="caption-3"
            style={{ color: 'var(--brand-active)', letterSpacing: '0.08em', textTransform: 'uppercase' }}
          >
            Diner feedback
          </span>
          <h2 className="heading-2" style={{ margin: 0, color: 'var(--text-primary)' }}>
            Notes from regular tables
          </h2>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-100)' }}>
          <button
            type="button"
            className="th-icon-btn"
            style={{ border: '1px solid var(--rule-strong)' }}
            aria-label="Previous diner quotes"
            onClick={() => setPage((p) => (p === 0 ? totalPages - 1 : p - 1))}
          >
            <ArrowLeft size={16} weight="regular" />
          </button>
          <span className="caption-2" style={{ color: 'var(--text-secondary)', minWidth: '40px', textAlign: 'center' }}>
            {page + 1} / {totalPages}
          </span>
          <button
            type="button"
            className="th-icon-btn"
            style={{ border: '1px solid var(--rule-strong)' }}
            aria-label="Next diner quotes"
            onClick={() => setPage((p) => (p + 1) % totalPages)}
          >
            <ArrowRight size={16} weight="regular" />
          </button>
        </div>
      </div>

      <div className="th-quotes-grid">
        {visibleItems.map((t) => {
          const fullStars = Math.floor(t.rating);
          const hasHalf = t.rating % 1 !== 0;

          return (
            <article key={t.id} className="th-quote-card">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-200)' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div
                    style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-25)', color: '#d97706' }}
                    aria-label={`Rated ${t.rating} out of 5 stars`}
                  >
                    {Array.from({ length: fullStars }, (_, i) => (
                      <Star key={`f-${i}`} size={16} weight="fill" aria-hidden="true" />
                    ))}
                    {hasHalf && <Star size={16} weight="duotone" aria-hidden="true" />}
                    {Array.from({ length: 5 - Math.ceil(t.rating) }, (_, i) => (
                      <Star key={`e-${i}`} size={16} weight="regular" color="#d1d5db" aria-hidden="true" />
                    ))}
                  </div>
                  <Quotes size={22} weight="regular" color="#d4d4d8" aria-hidden="true" />
                </div>

                <p className="title-1" style={{ margin: 0, color: 'var(--text-primary)', fontWeight: 400 }}>
                  {t.text}
                </p>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-100)' }}>
                <img
                  src={t.avatar}
                  alt={`${t.name}, ${t.role}`}
                  width={44}
                  height={44}
                  style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '9999px',
                    objectFit: 'cover',
                    display: 'block',
                  }}
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = '/logo.png';
                  }}
                />
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  <span className="body-1" style={{ color: 'var(--text-primary)' }}>
                    {t.name}
                  </span>
                  <span className="caption-2" style={{ color: 'var(--text-tertiary)' }}>
                    {t.role}
                  </span>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};

export default Testimonials;
