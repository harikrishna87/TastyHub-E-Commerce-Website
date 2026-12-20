import React, { useEffect, useRef, useState } from 'react';

interface TaglineRevealProps {
  lines: string[];
  className?: string;
}

const TaglineReveal: React.FC<TaglineRevealProps> = ({ lines, className = '' }) => {
  const wordRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const [litWords, setLitWords] = useState<Record<number, boolean>>({});

  const flatWords: Array<{ word: string; lineIndex: number; isLastInLine: boolean; globalIndex: number }> = [];
  let cursor = 0;
  lines.forEach((line, lineIndex) => {
    const words = line.trim().split(/\s+/);
    words.forEach((word, wordIndex) => {
      flatWords.push({
        word,
        lineIndex,
        isLastInLine: wordIndex === words.length - 1,
        globalIndex: cursor,
      });
      cursor += 1;
    });
  });

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      const allLit: Record<number, boolean> = {};
      flatWords.forEach((item) => {
        allLit[item.globalIndex] = true;
      });
      setLitWords(allLit);
      return;
    }

    const observers: IntersectionObserver[] = [];

    wordRefs.current.forEach((el, index) => {
      if (!el) return;

      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              setLitWords((prev) => (prev[index] ? prev : { ...prev, [index]: true }));
              observer.unobserve(entry.target);
            }
          });
        },
        {
          threshold: 0,
          rootMargin: '0px 0px -28% 0px',
        }
      );

      observer.observe(el);
      observers.push(observer);
    });

    return () => {
      observers.forEach((obs) => obs.disconnect());
    };
  }, [lines.join('|')]);

  return (
    <section
      aria-label="Core promise"
      className={`th-band th-band-dark ${className}`.trim()}
      style={{ paddingTop: 'var(--space-900)', paddingBottom: 'var(--space-900)' }}
    >
      <div
        className="th-full-container"
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: 'var(--space-300)',
        }}
      >
        <span
          className="caption-3"
          style={{
            color: '#4ade80',
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
          }}
        >
          Our standard
        </span>

        <h2
          className="heading-1"
          style={{
            margin: 0,
            maxWidth: '680px',
            textWrap: 'balance',
          }}
        >
          {lines.map((_line, lineIndex) => {
            const lineWords = flatWords.filter((item) => item.lineIndex === lineIndex);
            return (
              <span key={`line-${lineIndex}`} style={{ display: 'block' }}>
                {lineWords.map((item, idx) => (
                  <React.Fragment key={`word-${item.globalIndex}`}>
                    <span
                      ref={(el) => {
                        wordRefs.current[item.globalIndex] = el;
                      }}
                      className={`th-tagline-word ${litWords[item.globalIndex] ? 'is-lit' : ''}`}
                      style={{ transitionDelay: `${(idx % 6) * 45}ms` }}
                    >
                      {item.word}
                    </span>
                    {!item.isLastInLine ? ' ' : ''}
                  </React.Fragment>
                ))}
              </span>
            );
          })}
        </h2>
      </div>
    </section>
  );
};

export default TaglineReveal;
