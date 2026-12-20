import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from '@phosphor-icons/react';

const NotFound: React.FC = () => {
  return (
    <section
      aria-labelledby="not-found-heading"
      className="th-band"
      style={{
        minHeight: '78vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '3rem 1.25rem',
        background:
          'radial-gradient(circle at 50% 35%, rgba(220, 252, 231, 0.55) 0%, rgba(255, 255, 255, 0) 62%)',
      }}
    >
      <style>{`
        @keyframes thNotFoundFloat {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-8px); }
        }
        .th-notfound-img {
          animation: thNotFoundFloat 4.5s ease-in-out infinite;
          will-change: transform;
        }
        @media (prefers-reduced-motion: reduce) {
          .th-notfound-img { animation: none; }
        }
      `}</style>

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: '1.25rem',
          maxWidth: '640px',
          width: '100%',
          margin: '0 auto',
          padding: '2.5rem 2rem',
          borderRadius: '28px',
          backgroundColor: 'rgba(255, 255, 255, 0.92)',
          border: '1px solid rgba(22, 163, 74, 0.14)',
          boxShadow: '0 24px 60px rgba(17, 24, 39, 0.06)',
        }}
      >
        <span
          className="caption-3"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '6px 16px',
            borderRadius: '9999px',
            backgroundColor: '#f0fdf4',
            border: '1px solid #bbf7d0',
            color: '#15803d',
            fontSize: '0.82rem',
            fontWeight: 700,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
          }}
        >
          Error 404
        </span>

        <div
          style={{
            width: '100%',
            maxWidth: '340px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0.25rem auto',
          }}
        >
          <img
            src="/not_found.jpg"
            alt="Empty plate with lifted cloche illustration representing page not found"
            className="th-notfound-img"
            width={340}
            height={260}
            style={{
              width: '100%',
              height: 'auto',
              maxHeight: '280px',
              objectFit: 'contain',
              display: 'block',
              borderRadius: '20px',
              mixBlendMode: 'multiply',
            }}
          />
        </div>

        <h1
          id="not-found-heading"
          className="heading-1"
          style={{
            margin: 0,
            color: 'var(--text-primary)',
            fontSize: 'clamp(1.75rem, 3.2vw, 2.45rem)',
            lineHeight: 1.2,
            letterSpacing: '-0.02em',
          }}
        >
          This page is not on the menu
        </h1>

        <p
          style={{
            margin: 0,
            color: 'var(--text-secondary)',
            fontSize: '1.05rem',
            lineHeight: 1.65,
            maxWidth: '460px',
          }}
        >
          The link you opened may have moved, been removed, or never existed. Let&apos;s get you back to something delicious.
        </p>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.9rem',
            marginTop: '0.5rem',
          }}
        >
          <Link
            to="/user/home"
            className="th-btn-primary button-md"
            style={{ minWidth: '170px', justifyContent: 'center' }}
          >
            <ArrowLeft size={17} weight="bold" aria-hidden="true" />
            Back to home
          </Link>
          <Link
            to="/user/menu-items"
            className="th-btn-secondary button-md"
            style={{ minWidth: '170px', justifyContent: 'center' }}
          >
            Browse menu
            <ArrowRight size={17} weight="bold" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
};

export default NotFound;
