import React from 'react';
import {
  Skel,
  SkelCircle,
  SkelLines,
  SkelPageHeader,
  SkelStatCard,
  SkelTableCard,
} from './SkeletonPrimitives';

const ExactMenuProductCard: React.FC = () => (
  <div
    style={{
      borderRadius: 12,
      overflow: 'hidden',
      border: '1px solid #e5e7eb',
      backgroundColor: '#ffffff',
      boxShadow: '0 2px 8px rgba(0,0,0,0.05)',
      display: 'flex',
      flexDirection: 'column',
      height: '100%',
    }}
  >
    <div style={{ position: 'relative', height: 200, width: '100%' }}>
      <Skel width="100%" height="100%" radius={0} />
      <Skel
        width={62}
        height={22}
        radius={4}
        style={{ position: 'absolute', top: 10, right: 0 }}
      />
      <SkelCircle
        size={32}
        style={{ position: 'absolute', top: 10, left: 10 }}
      />
    </div>
    <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: 9, flex: 1 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <Skel width={74} height={22} radius={6} />
        <Skel width={80} height={14} />
      </div>
      <Skel width="78%" height={18} />
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <Skel width={86} height={13} />
        <Skel width={46} height={12} />
      </div>
      <div style={{ height: 34, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 6 }}>
        <Skel width="100%" height={11} />
        <Skel width="72%" height={11} />
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto', paddingTop: 6 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <Skel width={64} height={18} variant="green" />
          <Skel width={46} height={12} />
        </div>
        <Skel width={112} height={32} radius={6} variant="green" />
      </div>
    </div>
  </div>
);

const ExactFeaturedMarqueeCard: React.FC = () => (
  <div
    style={{
      minWidth: 300,
      maxWidth: 300,
      height: 450,
      flexShrink: 0,
      borderRadius: 12,
      border: '1px solid #e5e7eb',
      boxShadow: '0 2px 8px rgba(0,0,0,0.05)',
      backgroundColor: '#ffffff',
      overflow: 'hidden',
      display: 'flex',
      flexDirection: 'column',
    }}
  >
    <div style={{ position: 'relative', height: 225, width: 300 }}>
      <Skel width="100%" height="100%" radius={0} />
      <Skel
        width={68}
        height={24}
        radius={4}
        style={{ position: 'absolute', top: 10, right: 0 }}
      />
    </div>
    <div style={{ padding: '17px 13px', display: 'flex', flexDirection: 'column', gap: 10, flex: 1 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Skel width={74} height={22} radius={6} />
        <Skel width={84} height={15} variant="green" />
      </div>
      <Skel width="78%" height={19} />
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <Skel width={88} height={13} />
        <Skel width={52} height={12} />
      </div>
      <div style={{ height: 34, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 6 }}>
        <Skel width="100%" height={11} />
        <Skel width="78%" height={11} />
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <Skel width={68} height={18} variant="green" />
          <Skel width={46} height={12} />
        </div>
        <Skel width={108} height={34} radius={6} variant="green" />
      </div>
    </div>
  </div>
);

const ExactRestaurantCard: React.FC = () => (
  <div
    style={{
      borderRadius: 16,
      overflow: 'hidden',
      border: '1px solid #f0f0f0',
      backgroundColor: '#ffffff',
      boxShadow: '0 4px 12px rgba(0,0,0,0.04)',
      display: 'flex',
      flexDirection: 'column',
      height: '100%',
    }}
  >
    <div style={{ position: 'relative', height: 200 }}>
      <Skel width="100%" height="100%" radius={0} />
      <Skel width={58} height={22} radius={6} style={{ position: 'absolute', top: 12, left: 12 }} />
      <Skel width={128} height={24} radius={6} style={{ position: 'absolute', bottom: 12, left: 12 }} />
    </div>
    <div style={{ padding: '17px 13px', display: 'flex', flexDirection: 'column', gap: 10, flex: 1 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <Skel width="62%" height={20} />
        <Skel width={46} height={22} radius={6} variant="green" />
      </div>
      <Skel width="80%" height={13} />
      <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px dashed #f0f0f0', paddingTop: 10, marginTop: 'auto' }}>
        <Skel width={78} height={13} />
        <Skel width={92} height={13} />
      </div>
      <Skel width="100%" height={30} radius={6} variant="green" />
    </div>
  </div>
);

export const FeaturedRestaurantsSkeleton: React.FC = () => (
  <div style={{ marginBottom: '3.5rem', marginTop: '2rem' }}>
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', marginBottom: '2rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <Skel width={290} height={28} radius={8} />
          <Skel width={440} height={14} style={{ maxWidth: '80vw' }} />
        </div>
        <Skel width={200} height={40} radius={20} />
      </div>
      <Skel width="100%" height={40} radius={8} />
    </div>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 24 }}>
      {Array.from({ length: 8 }).map((_, i) => (
        <ExactRestaurantCard key={i} />
      ))}
    </div>
  </div>
);

export const AuthRedirectSkeleton: React.FC<{ width?: number }> = ({ width = 360 }) => (
  <div
    style={{
      minHeight: '80vh',
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      padding: '2rem',
    }}
  >
    <div
      style={{
        width: '100%',
        maxWidth: width,
        background: '#ffffff',
        border: '1px solid #e5e7eb',
        borderRadius: 20,
        padding: '2rem',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 16,
        boxShadow: '0 8px 30px rgba(0,0,0,0.04)',
      }}
    >
      <SkelCircle size={64} variant="green" />
      <Skel width="70%" height={22} radius={8} />
      <Skel width="52%" height={13} />
      <Skel width="100%" height={10} radius={8} style={{ marginTop: 4 }} />
      <SkelLines count={2} height={11} gap={8} lastWidth="80%" style={{ marginTop: 4 }} />
    </div>
  </div>
);

export const HomeSkeleton: React.FC = () => (
  <div style={{ minHeight: '100vh', width: '100%' }}>
    <div style={{ marginBottom: '3rem' }}>
      <div style={{ position: 'relative', borderRadius: 24, overflow: 'hidden', height: 380, width: '100%' }}>
        <Skel width="100%" height="100%" radius={24} />
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            padding: '2.5rem 3rem',
            gap: 16,
            maxWidth: 620,
          }}
        >
          <Skel width={150} height={26} radius={20} variant="green" />
          <Skel width="88%" height={42} radius={10} />
          <Skel width="65%" height={42} radius={10} />
          <Skel width="92%" height={16} />
          <Skel width={150} height={42} radius={10} variant="green" style={{ marginTop: 6 }} />
        </div>
      </div>
    </div>

    <div
      style={{
        backgroundColor: '#ffffff',
        borderRadius: 16,
        padding: 24,
        border: '1px solid #e2e8f0',
        boxShadow: '0 4px 12px rgba(0,0,0,0.02)',
        marginBottom: '3rem',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 14,
      }}
    >
      <Skel width={240} height={22} radius={8} />
      <div style={{ display: 'flex', width: '100%', maxWidth: 600 }}>
        <Skel width="100%" height={42} radius="8px 0 0 8px" style={{ flex: 1 }} />
        <Skel width={104} height={42} radius="0 8px 8px 0" variant="green" />
      </div>
    </div>

    <div style={{ marginBottom: '3rem' }}>
      <Skel width={230} height={26} radius={8} style={{ marginBottom: '1.5rem' }} />
      <div className="th-bubbles-row">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, minWidth: 96 }}>
            <SkelCircle size={84} />
            <Skel width={68} height={13} />
          </div>
        ))}
      </div>
    </div>

    <FeaturedRestaurantsSkeleton />

    <div style={{ marginBottom: '4rem' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: '1.25rem' }}>
        <Skel width={240} height={26} radius={8} />
        <Skel width={340} height={13} style={{ maxWidth: '80vw' }} />
      </div>
      <div className="th-featured-strip">
        {Array.from({ length: 8 }).map((_, i) => (
          <ExactFeaturedMarqueeCard key={i} />
        ))}
      </div>
    </div>

    <div style={{ marginBottom: '4rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <Skel width={180} height={26} radius={8} />
      </div>
      <div className="th-grid-4">
        {Array.from({ length: 12 }).map((_, i) => (
          <ExactMenuProductCard key={i} />
        ))}
      </div>
    </div>

    <div style={{ marginBottom: '4rem' }}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, marginBottom: '1.5rem' }}>
        <Skel width={240} height={30} radius={8} />
        <Skel width={390} height={14} style={{ maxWidth: '85vw' }} />
      </div>
      <div className="th-grid-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            style={{
              backgroundColor: '#ffffff',
              border: '1px solid #f1f5f9',
              borderRadius: 16,
              padding: '1.5rem',
              minHeight: 260,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              boxShadow: '0 4px 16px rgba(0, 0, 0, 0.02)',
            }}
          >
            <div>
              <Skel width={96} height={15} style={{ marginBottom: 14 }} />
              <SkelLines count={4} height={12} gap={8} lastWidth="72%" />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, borderTop: '1px solid #f8fafc', paddingTop: 12 }}>
              <SkelCircle size={42} />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
                <Skel width="58%" height={14} />
                <Skel width="42%" height={11} />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  </div>
);

export const StoreSkeleton: React.FC = () => (
  <div style={{ minHeight: '100vh', width: '100%' }}>
    <div style={{ width: '100%', padding: '0.5rem 0' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16, marginBottom: '1.5rem' }}>
        <Skel width="100%" height={46} radius={30} style={{ maxWidth: 520, flex: '1 1 300px' }} />
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <Skel width={150} height={38} radius={24} />
          <Skel width={150} height={38} radius={24} />
          <Skel width={120} height={38} radius={24} />
        </div>
      </div>

      <div className="th-grid-4" style={{ marginBottom: '2rem' }}>
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <Skel width={90} height={12} />
            <Skel width="100%" height={38} radius={8} />
          </div>
        ))}
      </div>

      <div className="th-grid-4" style={{ marginBottom: '2.5rem' }}>
        {Array.from({ length: 12 }).map((_, i) => (
          <ExactMenuProductCard key={i} />
        ))}
      </div>

      <div style={{ display: 'flex', justifyContent: 'center', gap: 8 }}>
        {Array.from({ length: 5 }).map((_, i) => (
          <Skel key={i} width={38} height={38} radius={8} />
        ))}
      </div>
    </div>
  </div>
);

export const NewArrivalsSkeleton: React.FC = () => (
  <div style={{ padding: '24px', minHeight: '100vh' }}>
    <div style={{ display: 'flex', gap: 8, marginBottom: 24, alignItems: 'center' }}>
      <Skel width={64} height={14} />
      <Skel width={12} height={14} />
      <Skel width={104} height={14} />
    </div>
    <div style={{ marginBottom: '2rem', display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <SkelCircle size={32} variant="green" />
        <Skel width={260} height={30} radius={8} />
      </div>
      <Skel width={390} height={14} style={{ maxWidth: '80vw' }} />
    </div>
    <div className="th-grid-4" style={{ marginBottom: 40 }}>
      {Array.from({ length: 8 }).map((_, i) => (
        <ExactMenuProductCard key={i} />
      ))}
    </div>
  </div>
);

export const ComboDealsGridSkeleton: React.FC = () => (
  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(350px, 1fr))', gap: '2rem' }}>
    {Array.from({ length: 3 }).map((_, i) => (
      <div
        key={i}
        style={{
          borderRadius: 20,
          border: '1px solid #e2e8f0',
          padding: '1.5rem',
          background: '#ffffff',
          boxShadow: '0 4px 20px rgba(0,0,0,0.02)',
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
            <Skel width="72%" height={24} />
            <Skel width="48%" height={13} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
            <Skel width={86} height={30} variant="green" />
            <Skel width={84} height={13} />
          </div>
        </div>
        <Skel width={132} height={26} radius={14} variant="green" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {Array.from({ length: 3 }).map((_, j) => (
            <div key={j} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 8, border: '1px solid #f1f5f9', borderRadius: 10 }}>
              <Skel width={46} height={46} radius={8} />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
                <Skel width="65%" height={14} />
                <Skel width="35%" height={12} />
              </div>
              <Skel width={48} height={14} />
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Skel width={120} height={13} />
          <Skel width={96} height={13} />
        </div>
        <Skel width="100%" height={44} radius={10} variant="green" />
      </div>
    ))}
  </div>
);

export const DealsDiscountsContentSkeleton: React.FC = () => (
  <div>
    <div style={{ marginBottom: '4rem' }}>
      <Skel width={230} height={28} radius={8} style={{ marginBottom: '1.5rem' }} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '2rem' }}>
        {Array.from({ length: 3 }).map((_, i) => (
          <div
            key={i}
            style={{
              background: '#ffffff',
              borderRadius: 16,
              border: '2px dashed #e2e8f0',
              padding: '1.5rem',
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Skel width={88} height={26} radius={6} />
              <Skel width={104} height={14} />
            </div>
            <Skel width="60%" height={22} />
            <SkelLines count={2} height={12} gap={6} lastWidth="65%" />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: 8, background: '#f8fafc' }}>
              <Skel width={116} height={20} />
              <SkelCircle size={28} />
            </div>
          </div>
        ))}
      </div>
    </div>
    <div style={{ marginBottom: '3rem' }}>
      <Skel width={280} height={28} radius={8} style={{ marginBottom: '1.5rem' }} />
      <div className="th-grid-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <ExactMenuProductCard key={i} />
        ))}
      </div>
    </div>
  </div>
);

export const CartPageSkeleton: React.FC = () => (
  <div style={{ padding: '24px 0', maxWidth: 1280, margin: '0 auto', width: '100%' }}>
    <div style={{ marginBottom: '2rem', display: 'flex', flexDirection: 'column', gap: 8 }}>
      <Skel width={260} height={32} radius={8} />
      <Skel width={340} height={14} style={{ maxWidth: '80vw' }} />
    </div>
    <div className="th-cart-split">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {Array.from({ length: 3 }).map((_, i) => (
          <div
            key={i}
            style={{
              background: '#ffffff',
              borderRadius: 16,
              border: '1px solid #e5e7eb',
              padding: '1.25rem',
              display: 'flex',
              alignItems: 'center',
              gap: 16,
            }}
          >
            <Skel width={96} height={96} radius={12} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
              <Skel width="62%" height={18} />
              <Skel width="34%" height={13} />
              <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                <Skel width={64} height={18} />
                <Skel width={46} height={13} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                <Skel width={110} height={34} radius={8} />
                <Skel width={34} height={34} radius={8} />
              </div>
            </div>
          </div>
        ))}
      </div>

      <div
        style={{
          background: '#ffffff',
          borderRadius: 16,
          border: '1px solid #e5e7eb',
          padding: '1.5rem',
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
        }}
      >
        <Skel width="55%" height={22} />
        <Skel width="100%" height={10} radius={6} variant="green" />
        <Skel width="80%" height={12} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 12, borderTop: '1px solid #f1f5f9' }}>
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} style={{ display: 'flex', justifyContent: 'space-between' }}>
              <Skel width="45%" height={14} />
              <Skel width={64} height={14} />
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 12, borderTop: '2px solid #f1f5f9' }}>
          <Skel width="40%" height={20} />
          <Skel width={84} height={22} />
        </div>
        <Skel width="100%" height={46} radius={10} variant="green" />
      </div>
    </div>
  </div>
);

export const CheckoutPageSkeleton: React.FC = () => (
  <div style={{ padding: '24px 0', maxWidth: 1280, margin: '0 auto', width: '100%' }}>
    <div style={{ marginBottom: '2rem', display: 'flex', flexDirection: 'column', gap: 8 }}>
      <Skel width={230} height={32} radius={8} />
      <Skel width={420} height={14} style={{ maxWidth: '85vw' }} />
    </div>
    <div className="th-checkout-split">
      <div
        style={{
          background: '#ffffff',
          borderRadius: 16,
          border: '1px solid #e5e7eb',
          padding: '1.75rem',
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
        }}
      >
        <Skel width={190} height={22} />
        <Skel width={280} height={13} style={{ maxWidth: '100%' }} />
        <Skel width="100%" height={42} radius={8} />
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
          <Skel width="100%" height={42} radius={8} />
          <Skel width="100%" height={42} radius={8} />
        </div>
        <Skel width="100%" height={42} radius={8} />
        <Skel width="100%" height={42} radius={8} />
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
          <Skel width="100%" height={42} radius={8} />
          <Skel width="100%" height={42} radius={8} />
        </div>
      </div>

      <div
        style={{
          background: '#ffffff',
          borderRadius: 16,
          border: '1px solid #e5e7eb',
          padding: '1.75rem',
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
        }}
      >
        <Skel width={180} height={22} />
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <Skel width={54} height={54} radius={8} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
              <Skel width="70%" height={14} />
              <Skel width="40%" height={12} />
            </div>
            <Skel width={56} height={15} />
          </div>
        ))}
        <div style={{ display: 'flex', gap: 10 }}>
          <Skel width="100%" height={40} radius={8} style={{ flex: 1 }} />
          <Skel width={90} height={40} radius={8} />
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <Skel width="100%" height={40} radius={8} style={{ flex: 1 }} />
          <Skel width={90} height={40} radius={8} />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, paddingTop: 12, borderTop: '1px solid #f1f5f9' }}>
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} style={{ display: 'flex', justifyContent: 'space-between' }}>
              <Skel width="42%" height={13} />
              <Skel width={60} height={13} />
            </div>
          ))}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <Skel width="100%" height={48} radius={10} />
          <Skel width="100%" height={48} radius={10} />
        </div>
        <Skel width="100%" height={48} radius={10} variant="green" />
      </div>
    </div>
  </div>
);

export const WishlistPageSkeleton: React.FC = () => (
  <div style={{ padding: '24px 0', width: '100%', minHeight: '80vh' }}>
    <div style={{ marginBottom: '2rem', display: 'flex', flexDirection: 'column', gap: 8 }}>
      <Skel width={190} height={30} radius={8} />
      <Skel width={240} height={14} />
    </div>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: 20 }}>
      {Array.from({ length: 6 }).map((_, i) => (
        <div
          key={i}
          style={{
            background: '#ffffff',
            borderRadius: 16,
            padding: '1.25rem',
            border: '1px solid #e2e8f0',
            display: 'flex',
            alignItems: 'center',
            gap: '1.25rem',
          }}
        >
          <Skel width={90} height={90} radius={12} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
            <Skel width="70%" height={17} />
            <Skel width="42%" height={13} />
            <div style={{ display: 'flex', gap: 8 }}>
              <Skel width={58} height={18} />
              <Skel width={42} height={13} />
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
              <Skel width={120} height={34} radius={8} variant="green" />
              <Skel width={38} height={34} radius={8} />
            </div>
          </div>
        </div>
      ))}
    </div>
  </div>
);

export const ProfilePageSkeleton: React.FC = () => (
  <div style={{ padding: '1rem 0', maxWidth: 1280, margin: '0 auto', width: '100%' }}>
    <div
      style={{
        background: 'linear-gradient(135deg, #15803d 0%, #166534 100%)',
        borderRadius: 16,
        padding: '1.75rem',
        marginBottom: '1.5rem',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 16,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
        <SkelCircle size={76} variant="dark" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <Skel width={210} height={24} radius={8} variant="dark" />
          <Skel width={180} height={14} variant="dark" />
          <Skel width={100} height={22} radius={12} variant="dark" />
        </div>
      </div>
      <div style={{ display: 'flex', gap: 10 }}>
        <Skel width={140} height={40} radius={8} variant="dark" />
        <Skel width={120} height={40} radius={8} variant="dark" />
      </div>
    </div>

    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16, marginBottom: '1.5rem' }}>
      {Array.from({ length: 4 }).map((_, i) => (
        <SkelStatCard key={i} />
      ))}
    </div>

    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: '1.5rem' }}>
      {Array.from({ length: 5 }).map((_, i) => (
        <Skel key={i} width={128} height={38} radius={10} />
      ))}
    </div>

    <SkelTableCard columns={6} rows={5} showSearch />
  </div>
);

export const UserOrdersSkeleton: React.FC = () => (
  <div style={{ padding: '32px 24px', maxWidth: 1250, margin: '0 auto' }}>
    <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 32 }}>
      <Skel width={260} height={32} radius={8} />
    </div>
    <div
      style={{
        borderRadius: 16,
        border: '2px dashed #b7eb8f',
        background: '#ffffff',
        padding: '1.5rem',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 20 }}>
        <Skel width={280} height={40} radius={8} />
        <div style={{ display: 'flex', gap: 10 }}>
          <Skel width={150} height={40} radius={8} />
          <Skel width={120} height={40} radius={8} />
        </div>
      </div>
      <SkelTableCard columns={6} rows={10} showSearch={false} />
    </div>
  </div>
);

export const LegalPageSkeleton: React.FC = () => (
  <div style={{ padding: '2rem 1rem', maxWidth: 1100, margin: '0 auto', width: '100%' }}>
    <div
      style={{
        borderRadius: 20,
        padding: '2.5rem 2rem',
        marginBottom: '2rem',
        border: '1px solid #e2e8f0',
        background: '#f8fafc',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 12,
      }}
    >
      <Skel width={130} height={26} radius={16} variant="green" />
      <Skel width={340} height={36} radius={8} style={{ maxWidth: '85%' }} />
      <Skel width={460} height={14} style={{ maxWidth: '90%' }} />
    </div>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 20, marginBottom: '2rem' }}>
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 16, padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <Skel width={44} height={44} radius={12} variant="green" />
          <Skel width="65%" height={18} />
          <SkelLines count={2} height={12} gap={6} lastWidth="80%" />
        </div>
      ))}
    </div>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 14, padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <Skel width={`${42 + (i % 3) * 14}%`} height={20} />
          <SkelLines count={3} height={13} gap={8} lastWidth="72%" />
        </div>
      ))}
    </div>
  </div>
);

export const DeliveryDashboardSkeleton: React.FC = () => (
  <div style={{ padding: '1.5rem', maxWidth: 1400, margin: '0 auto', minHeight: '90vh' }}>
    <div
      style={{
        background: '#ffffff',
        border: '1px solid #e5e7eb',
        borderRadius: 16,
        padding: '1.25rem 1.5rem',
        marginBottom: '1.5rem',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 16,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <SkelCircle size={56} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <Skel width={200} height={22} />
          <Skel width={160} height={13} />
        </div>
      </div>
      <div style={{ display: 'flex', gap: 10 }}>
        <Skel width={120} height={38} radius={20} variant="green" />
        <Skel width={100} height={38} radius={8} />
      </div>
    </div>

    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16, marginBottom: '1.5rem' }}>
      {Array.from({ length: 4 }).map((_, i) => (
        <SkelStatCard key={i} />
      ))}
    </div>

    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: '1.5rem' }}>
      {Array.from({ length: 4 }).map((_, i) => (
        <Skel key={i} width={140} height={40} radius={10} />
      ))}
    </div>

    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(330px, 1fr))', gap: 20 }}>
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 16, padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Skel width={130} height={18} />
            <Skel width={84} height={24} radius={12} variant="green" />
          </div>
          <SkelLines count={3} height={12} gap={7} lastWidth="65%" />
          <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 10, borderTop: '1px dashed #e5e7eb' }}>
            <Skel width={80} height={18} />
            <Skel width={110} height={36} radius={8} variant="green" />
          </div>
        </div>
      ))}
    </div>
  </div>
);

export const AdminAnalyticsSkeleton: React.FC = () => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', padding: '0.5rem' }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <Skel width={280} height={28} radius={8} />
        <Skel width={360} height={14} style={{ maxWidth: '80vw' }} />
      </div>
      <div style={{ display: 'flex', gap: 10 }}>
        <Skel width={110} height={36} radius={10} />
        <Skel width={130} height={36} radius={10} />
      </div>
    </div>

    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem' }}>
      {Array.from({ length: 4 }).map((_, i) => (
        <div
          key={i}
          style={{
            backgroundColor: '#ffffff',
            border: '1px solid #e2e8f0',
            borderRadius: 16,
            padding: '1.25rem',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <Skel width="52%" height={11} />
          <Skel width="64%" height={30} variant={i === 0 || i === 3 ? 'green' : 'default'} />
          <Skel width="78%" height={12} />
        </div>
      ))}
    </div>

    <div className="th-analytics-revenue-row">
      <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 16, padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <Skel width={250} height={18} />
            <Skel width={210} height={12} />
          </div>
          <Skel width={170} height={30} radius={10} />
        </div>
        <Skel width="100%" height={300} radius={10} />
      </div>

      <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 16, padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <Skel width={180} height={18} />
            <Skel width={140} height={12} />
          </div>
          <Skel width={64} height={22} radius={6} variant="green" />
        </div>
        <div style={{ display: 'flex', justifyContent: 'center', padding: '12px 0' }}>
          <SkelCircle size={180} />
        </div>
        <SkelLines count={3} height={12} gap={8} lastWidth="80%" />
      </div>
    </div>

    <div className="th-analytics-grid-2">
      {Array.from({ length: 2 }).map((_, i) => (
        <div key={i} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 16, padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <Skel width={210} height={18} />
          <Skel width="100%" height={240} radius={10} />
        </div>
      ))}
    </div>

    <div className="th-analytics-grid-3">
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 16, padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <Skel width={170} height={18} />
          <Skel width="100%" height={200} radius={10} />
        </div>
      ))}
    </div>

    <SkelTableCard columns={6} rows={6} showSearch />
  </div>
);

export const AdminTablePageSkeleton: React.FC<{
  statCards?: number;
  columns?: number;
  rows?: number;
  actionCount?: number;
}> = ({ statCards = 0, columns = 6, rows = 6, actionCount = 1 }) => (
  <div style={{ padding: '1rem' }}>
    <SkelPageHeader hasActions={actionCount > 0} actionCount={actionCount} />
    {statCards > 0 && (
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: 16,
          marginBottom: '1.5rem',
        }}
      >
        {Array.from({ length: statCards }).map((_, i) => (
          <SkelStatCard key={i} />
        ))}
      </div>
    )}
    <SkelTableCard columns={columns} rows={rows} showSearch />
  </div>
);

export const AdminInquiriesSkeleton: React.FC = () => (
  <div style={{ padding: '1rem' }}>
    <div style={{ marginBottom: '2rem', display: 'flex', flexDirection: 'column', gap: 8 }}>
      <Skel width={220} height={28} radius={8} />
      <Skel width={460} height={14} style={{ maxWidth: '85vw' }} />
    </div>
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {Array.from({ length: 5 }).map((_, i) => (
        <div
          key={i}
          style={{
            background: '#fff',
            border: '1px solid #e2e8f0',
            borderRadius: 16,
            padding: '1.5rem',
            boxShadow: '0 4px 12px rgba(0,0,0,0.02)',
            display: 'flex',
            flexDirection: 'column',
            gap: '1rem',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '1rem' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <Skel width={190} height={20} />
              <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                <Skel width={170} height={13} />
                <Skel width={110} height={13} />
                <Skel width={150} height={13} />
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <Skel width={84} height={26} radius={8} />
              <Skel width={74} height={26} radius={8} />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', backgroundColor: '#f8fafc', padding: '1rem', borderRadius: 12 }}>
            {Array.from({ length: 4 }).map((_, j) => (
              <div key={j} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <Skel width="72%" height={13} variant="green" />
                <Skel width="55%" height={14} />
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: '0.5rem' }}>
            <Skel width={115} height={13} />
            <div style={{ background: '#fafafa', padding: 12, borderRadius: 8, border: '1px solid #f1f5f9' }}>
              <SkelLines count={2} height={13} gap={8} lastWidth="68%" />
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <Skel width="100%" height={44} radius={10} style={{ flex: 1 }} />
            <Skel width={132} height={44} radius={10} variant="green" />
          </div>
        </div>
      ))}
    </div>
  </div>
);

export const AdminSystemStatsSkeleton: React.FC = () => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', padding: '0.5rem' }}>
    <SkelPageHeader hasActions actionCount={2} />
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.25rem' }}>
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 16, padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
            <Skel width={110} height={11} />
            <Skel width={160} height={22} />
            <Skel width={100} height={12} variant="green" />
          </div>
          <SkelCircle size={28} variant="green" />
        </div>
      ))}
    </div>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.25rem' }}>
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 16, padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: 8 }}>
          <Skel width="62%" height={11} />
          <Skel width="48%" height={28} />
          <Skel width="74%" height={12} />
        </div>
      ))}
    </div>
    <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 16, padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <Skel width={220} height={20} />
      <Skel width="100%" height={240} radius={10} />
    </div>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: '1.5rem' }}>
      {Array.from({ length: 2 }).map((_, i) => (
        <div key={i} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 16, padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Skel width={190} height={20} />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            {Array.from({ length: 4 }).map((_, j) => (
              <Skel key={j} width="100%" height={56} radius={10} />
            ))}
          </div>
        </div>
      ))}
    </div>
  </div>
);

export const AdminBackupSkeleton: React.FC = () => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
    <SkelPageHeader hasActions actionCount={2} />
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem' }}>
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 16, padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: 8 }}>
          <Skel width="58%" height={11} />
          <Skel width="46%" height={28} />
          <Skel width="72%" height={12} />
        </div>
      ))}
    </div>
    <div className="th-backup-split">
      <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 16, padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, paddingBottom: 12, borderBottom: '1px solid #f1f5f9' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <Skel width={230} height={18} />
            <Skel width={320} height={12} style={{ maxWidth: '80vw' }} />
          </div>
          <Skel width={170} height={30} radius={10} />
        </div>
        <Skel width="100%" height={40} radius={10} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(225px, 1fr))', gap: '0.6rem' }}>
          {Array.from({ length: 21 }).map((_, i) => (
            <div key={i} style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: 12, display: 'flex', alignItems: 'center', gap: 10 }}>
              <Skel width={18} height={18} radius={4} />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5, flex: 1 }}>
                <Skel width="75%" height={13} />
                <Skel width="50%" height={11} />
              </div>
              <Skel width={32} height={20} radius={10} />
            </div>
          ))}
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 16, padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Skel width={180} height={20} />
          <SkelLines count={2} height={12} gap={6} lastWidth="80%" />
          <Skel width="100%" height={42} radius={10} variant="green" />
          <Skel width="100%" height={42} radius={10} />
        </div>
        <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 16, padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Skel width={180} height={20} />
          <Skel width="100%" height={110} radius={12} />
          <Skel width="100%" height={42} radius={10} />
        </div>
      </div>
    </div>
    <SkelTableCard columns={6} rows={6} showSearch={false} />
  </div>
);
