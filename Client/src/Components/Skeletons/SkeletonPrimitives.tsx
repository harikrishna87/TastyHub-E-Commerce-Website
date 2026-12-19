import React from 'react';

interface SkelProps {
  width?: string | number;
  height?: string | number;
  radius?: string | number;
  style?: React.CSSProperties;
  className?: string;
  variant?: 'default' | 'green' | 'dark';
}

export const Skel: React.FC<SkelProps> = ({
  width = '100%',
  height = 14,
  radius = 6,
  style,
  className = '',
  variant = 'default',
}) => {
  const cls =
    variant === 'green'
      ? 'th-skel-green'
      : variant === 'dark'
      ? 'th-skel-dark'
      : 'th-skel';

  return (
    <span
      aria-hidden="true"
      className={`${cls} ${className}`.trim()}
      style={{
        width,
        height,
        borderRadius: radius,
        flexShrink: 0,
        ...style,
      }}
    />
  );
};

export const SkelCircle: React.FC<{
  size: number;
  style?: React.CSSProperties;
  variant?: 'default' | 'green' | 'dark';
}> = ({ size, style, variant = 'default' }) => (
  <Skel width={size} height={size} radius="50%" style={style} variant={variant} />
);

export const SkelLines: React.FC<{
  count?: number;
  gap?: number;
  height?: number;
  lastWidth?: string;
  style?: React.CSSProperties;
}> = ({ count = 3, gap = 8, height = 12, lastWidth = '65%', style }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap, width: '100%', ...style }}>
    {Array.from({ length: count }).map((_, i) => (
      <Skel key={i} height={height} width={i === count - 1 ? lastWidth : '100%'} />
    ))}
  </div>
);

export const SkelProductCard: React.FC<{ showDescription?: boolean }> = ({
  showDescription = true,
}) => (
  <div
    style={{
      borderRadius: 16,
      overflow: 'hidden',
      border: '1px solid #e5e7eb',
      backgroundColor: '#ffffff',
      boxShadow: '0 2px 10px rgba(0,0,0,0.03)',
      display: 'flex',
      flexDirection: 'column',
      height: '100%',
    }}
  >
    <div style={{ position: 'relative', height: 210, width: '100%' }}>
      <Skel width="100%" height="100%" radius={0} />
      <Skel
        width={68}
        height={24}
        radius={12}
        style={{ position: 'absolute', top: 12, left: 12 }}
      />
      <SkelCircle
        size={34}
        style={{ position: 'absolute', top: 12, right: 12 }}
      />
    </div>
    <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: 10, flex: 1 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <Skel width="65%" height={18} />
        <Skel width={52} height={22} radius={10} />
      </div>
      <Skel width="42%" height={13} />
      {showDescription && <SkelLines count={2} height={11} gap={6} lastWidth="80%" />}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginTop: 'auto',
          paddingTop: 10,
          borderTop: '1px dashed #f1f5f9',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
          <Skel width={58} height={22} />
          <Skel width={42} height={14} />
        </div>
        <Skel width={110} height={36} radius={10} />
      </div>
    </div>
  </div>
);

export const SkelProductDetailModal: React.FC = () => (
  <div
    style={{
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
      gap: 24,
      padding: '8px 0',
    }}
  >
    <Skel width="100%" height={300} radius={14} />
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <Skel width="75%" height={26} />
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <Skel width={80} height={22} radius={12} />
        <Skel width={64} height={22} radius={12} />
        <Skel width={90} height={16} />
      </div>
      <SkelLines count={3} height={13} gap={8} lastWidth="70%" />
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 4 }}>
        <Skel width={92} height={30} />
        <Skel width={64} height={18} />
      </div>
      <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
        <Skel width={110} height={40} radius={10} />
        <Skel width="100%" height={40} radius={10} style={{ flex: 1 }} />
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
        {Array.from({ length: 4 }).map((_, i) => (
          <Skel key={i} width={72 + (i % 2) * 18} height={24} radius={6} />
        ))}
      </div>
    </div>
  </div>
);

export const SkelStatCard: React.FC<{ hasSubtitle?: boolean }> = ({ hasSubtitle = true }) => (
  <div
    style={{
      background: '#ffffff',
      border: '1px solid #e5e7eb',
      borderRadius: 14,
      padding: '1.15rem 1.25rem',
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: 12,
      boxShadow: '0 2px 8px rgba(0,0,0,0.02)',
    }}
  >
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
      <Skel width="55%" height={12} />
      <Skel width="42%" height={26} />
      {hasSubtitle && <Skel width="68%" height={11} />}
    </div>
    <Skel width={46} height={46} radius={12} />
  </div>
);

export const SkelTableCard: React.FC<{
  columns?: number;
  rows?: number;
  showSearch?: boolean;
}> = ({ columns = 6, rows = 6, showSearch = true }) => (
  <div
    style={{
      background: '#ffffff',
      border: '1px solid #e5e7eb',
      borderRadius: 14,
      overflow: 'hidden',
      boxShadow: '0 2px 10px rgba(0,0,0,0.03)',
    }}
  >
    {showSearch && (
      <div
        style={{
          padding: '1rem 1.25rem',
          borderBottom: '1px solid #f1f5f9',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <Skel width={260} height={38} radius={8} />
        <div style={{ display: 'flex', gap: 10 }}>
          <Skel width={120} height={38} radius={8} />
          <Skel width={100} height={38} radius={8} />
        </div>
      </div>
    )}
    <div style={{ overflowX: 'auto' }}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${columns}, minmax(100px, 1fr))`,
          gap: 14,
          padding: '0.9rem 1.25rem',
          background: '#f8fafc',
          borderBottom: '1px solid #e5e7eb',
        }}
      >
        {Array.from({ length: columns }).map((_, c) => (
          <Skel key={c} width={c === 0 ? '70%' : '55%'} height={12} />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, r) => (
        <div
          key={r}
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${columns}, minmax(100px, 1fr))`,
            gap: 14,
            padding: '0.95rem 1.25rem',
            borderBottom: r === rows - 1 ? 'none' : '1px solid #f1f5f9',
            alignItems: 'center',
          }}
        >
          {Array.from({ length: columns }).map((_, c) =>
            c === 0 ? (
              <div key={c} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Skel width={34} height={34} radius={8} />
                <Skel width="65%" height={13} />
              </div>
            ) : c === columns - 1 ? (
              <div key={c} style={{ display: 'flex', gap: 8 }}>
                <Skel width={30} height={30} radius={6} />
                <Skel width={30} height={30} radius={6} />
              </div>
            ) : (
              <Skel key={c} width={c % 2 === 0 ? '58%' : '74%'} height={c === columns - 2 ? 22 : 13} radius={c === columns - 2 ? 12 : 6} />
            )
          )}
        </div>
      ))}
    </div>
    <div
      style={{
        padding: '0.85rem 1.25rem',
        borderTop: '1px solid #f1f5f9',
        display: 'flex',
        justifyContent: 'center',
        gap: 8,
      }}
    >
      {Array.from({ length: 5 }).map((_, i) => (
        <Skel key={i} width={30} height={30} radius={6} />
      ))}
    </div>
  </div>
);

export const SkelPageHeader: React.FC<{ hasActions?: boolean; actionCount?: number }> = ({
  hasActions = true,
  actionCount = 1,
}) => (
  <div
    style={{
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 16,
      marginBottom: '1.75rem',
    }}
  >
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <Skel width={240} height={28} radius={8} />
      <Skel width={340} height={14} style={{ maxWidth: '75vw' }} />
    </div>
    {hasActions && (
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        {Array.from({ length: actionCount }).map((_, i) => (
          <Skel key={i} width={140} height={40} radius={8} />
        ))}
      </div>
    )}
  </div>
);

export const SkelTableRows: React.FC<{ rows?: number; columns?: number }> = ({
  rows = 5,
  columns = 6,
}) => (
  <div style={{ padding: '0.5rem 0' }}>
    {Array.from({ length: rows }).map((_, r) => (
      <div
        key={r}
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${columns}, minmax(80px, 1fr))`,
          gap: 14,
          padding: '0.9rem 1rem',
          borderBottom: r === rows - 1 ? 'none' : '1px solid #f1f5f9',
          alignItems: 'center',
        }}
      >
        {Array.from({ length: columns }).map((_, c) => (
          <Skel key={c} width={c === 0 ? '80%' : '60%'} height={c === columns - 1 ? 26 : 13} radius={6} />
        ))}
      </div>
    ))}
  </div>
);
