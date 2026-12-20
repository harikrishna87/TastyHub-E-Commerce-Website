import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from '@phosphor-icons/react';

const NotFound: React.FC = () => {
  return (
    <section
      aria-labelledby="not-found-heading"
      className="th-band"
      style={{
        minHeight: '72vh',
        display: 'flex',
        alignItems: 'center',
      }}
    >
      <div
        className="th-full-container"
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
          gap: 'var(--space-300)',
          maxWidth: '680px',
        }}
      >
        <span
          className="caption-3"
          style={{ color: 'var(--brand-active)', letterSpacing: '0.08em', textTransform: 'uppercase' }}
        >
          Error 404
        </span>
        <h1 id="not-found-heading" className="heading-1" style={{ margin: 0, color: 'var(--text-primary)' }}>
          This page is not on the menu
        </h1>
        <p className="title-2" style={{ margin: 0, color: 'var(--text-secondary)', fontWeight: 400 }}>
          The link you opened may have moved or no longer exists. Return home or head straight to the full menu.
        </p>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 'var(--space-200)',
            marginTop: 'var(--space-100)',
          }}
        >
          <Link to="/user/home" className="th-btn-primary button-md">
            <ArrowLeft size={16} weight="regular" aria-hidden="true" />
            Back to home
          </Link>
          <Link to="/user/menu-items" className="th-btn-secondary button-md">
            Browse menu
            <ArrowRight size={16} weight="regular" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
};

export default NotFound;
