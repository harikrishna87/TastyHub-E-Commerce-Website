import gsap from 'gsap';

const EXPLICIT_CARD_SELECTOR = [
  '.analytics-kpi-anim',
  '.analytics-chart-anim',
  '.analytics-backup-anim',
  '.stat-card-hover',
  '.backup-card',
  '.p-card',
  '[data-admin-card]',
].join(',');

const IGNORED_ANCESTOR_SELECTOR = [
  '.p-dialog',
  '.p-dialog-mask',
  '.p-overlaypanel',
  '.p-dropdown-panel',
  '.p-multiselect-panel',
  '.p-toast',
  '.p-sidebar',
  '.p-datatable-wrapper',
  '.p-paginator',
  '.p-tooltip',
  '[data-admin-card-ignore]',
].join(',');

const SKELETON_SELECTOR = '.th-skel, .th-skel-green, .th-skel-dark';

export interface TopLeftCardAnimationOptions {
  /** Container whose top-left corner acts as the launch origin */
  originContainer?: HTMLElement | null;
  /** Duration of each card's flight in seconds (default 0.54s) */
  duration?: number;
  /** Max total stagger spread in seconds (default 0.24s) */
  maxStaggerSpread?: number;
  /** Base stagger between consecutive cards (default 0.045s) */
  staggerStep?: number;
  /** Starting scale from the top-left corner */
  startScale?: number;
  /** Optional delay before cards launch */
  delay?: number;
  /** Filter predicate */
  skipSelfManaged?: boolean;
}

const isWhiteBackground = (bg: string): boolean => {
  if (!bg || bg === 'transparent') return false;
  const match = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
  if (!match) return false;
  const r = Number(match[1]);
  const g = Number(match[2]);
  const b = Number(match[3]);
  const a = match[4] !== undefined ? Number(match[4]) : 1;
  return r >= 250 && g >= 250 && b >= 250 && a >= 0.92;
};

const isSkeletonElement = (el: HTMLElement): boolean =>
  el.matches(SKELETON_SELECTOR) || el.querySelector(SKELETON_SELECTOR) !== null;

const isEligibleCard = (
  el: HTMLElement,
  root: HTMLElement,
  skipSelfManaged: boolean
): boolean => {
  if (!el.isConnected || !root.contains(el)) return false;
  if (el.closest(IGNORED_ANCESTOR_SELECTOR)) return false;
  if (skipSelfManaged && el.closest('[data-admin-card-self]')) return false;
  if (isSkeletonElement(el)) return false;

  const style = window.getComputedStyle(el);
  if (
    style.display === 'none' ||
    style.visibility === 'hidden' ||
    style.position === 'fixed' ||
    style.position === 'sticky'
  ) {
    return false;
  }

  const rect = el.getBoundingClientRect();
  if (rect.width < 120 || rect.height < 56) return false;

  return true;
};

const pruneNestedCards = (candidates: HTMLElement[]): HTMLElement[] => {
  const candidateSet = new Set(candidates);
  return candidates.filter((el) => {
    let parent = el.parentElement;
    while (parent) {
      if (candidateSet.has(parent)) return false;
      parent = parent.parentElement;
    }
    return true;
  });
};

const sortByVisualOrder = (elements: HTMLElement[]): HTMLElement[] => {
  const rects = new Map<HTMLElement, DOMRect>();
  elements.forEach((el) => rects.set(el, el.getBoundingClientRect()));

  return [...elements].sort((a, b) => {
    const ra = rects.get(a)!;
    const rb = rects.get(b)!;
    // Group elements on roughly the same horizontal row so stagger sweeps left -> right
    if (Math.abs(ra.top - rb.top) > 28) {
      return ra.top - rb.top;
    }
    return ra.left - rb.left;
  });
};

/**
 * Discovers visible admin cards inside `root` without touching skeletons,
 * dialogs, dropdown panels, or nested sub-elements inside an already selected card.
 */
export function findAdminCards(
  root: HTMLElement,
  skipSelfManaged = true
): HTMLElement[] {
  const selected: HTMLElement[] = [];
  const seen = new Set<HTMLElement>();

  // 1. Explicit card classes / attributes
  root.querySelectorAll<HTMLElement>(EXPLICIT_CARD_SELECTOR).forEach((el) => {
    if (!seen.has(el) && isEligibleCard(el, root, skipSelfManaged)) {
      seen.add(el);
      selected.push(el);
    }
  });

  // 2. Structural white rounded cards (covers DataTable panels, form cards, profile cards)
  root.querySelectorAll<HTMLElement>('div, section, article').forEach((el) => {
    if (seen.has(el)) return;
    if (el === root) return;
    if (el.closest(IGNORED_ANCESTOR_SELECTOR)) return;
    if (skipSelfManaged && el.closest('[data-admin-card-self]')) return;

    const style = window.getComputedStyle(el);
    const radius = parseFloat(style.borderTopLeftRadius) || 0;
    if (radius < 10) return;
    if (!isWhiteBackground(style.backgroundColor)) return;
    if (style.position === 'fixed' || style.position === 'sticky') return;

    const rect = el.getBoundingClientRect();
    if (rect.width < 160 || rect.height < 68) return;
    if (isSkeletonElement(el)) return;

    seen.add(el);
    selected.push(el);
  });

  // Drop inner cards nested inside an already-selected card,
  // but prefer explicit child cards if an un-annotated outer wrapper accidentally matched
  const explicitSet = new Set<HTMLElement>();
  root.querySelectorAll<HTMLElement>(EXPLICIT_CARD_SELECTOR).forEach((el) => {
    if (seen.has(el)) explicitSet.add(el);
  });

  const filtered = selected.filter((el) => {
    if (explicitSet.has(el)) return true;
    // Skip structural white container if it wraps explicit card elements
    if (el.querySelector(EXPLICIT_CARD_SELECTOR)) return false;
    return true;
  });

  return sortByVisualOrder(pruneNestedCards(filtered));
}

/**
 * Animates each provided card from the top-left corner of the admin workspace
 * smoothly into its natural resting slot within a fraction of a second.
 */
export function animateCardsFromTopLeft(
  cards: HTMLElement[],
  options: TopLeftCardAnimationOptions = {}
): gsap.core.Tween[] {
  if (!cards.length) return [];

  if (
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    return [];
  }

  const {
    originContainer = document.querySelector<HTMLElement>('main'),
    duration = 0.56,
    maxStaggerSpread = 0.24,
    staggerStep = 0.045,
    startScale = 0.42,
    delay = 0,
  } = options;

  const sorted = sortByVisualOrder(cards);
  const mainRect = originContainer?.getBoundingClientRect();
  // Anchor inside the visible top-left corner of the admin content area
  // (below the 75px fixed top header and to the right of the fixed sidebar)
  const originX = mainRect ? mainRect.left + 12 : 272;
  const originY = mainRect ? Math.max(mainRect.top, 75) + 12 : 87;

  const stagger =
    sorted.length <= 1
      ? 0
      : Math.min(staggerStep, maxStaggerSpread / (sorted.length - 1));

  const tweens: gsap.core.Tween[] = [];

  sorted.forEach((el, index) => {
    // Kill any in-flight animation on the same element before re-dealing
    gsap.killTweensOf(el);
    // Measure resting slot cleanly without prior inline transforms
    const prevTransform = el.style.transform;
    el.style.transform = 'none';
    const rect = el.getBoundingClientRect();
    el.style.transform = prevTransform;

    // Skip zero-size or detached elements
    if (rect.width === 0 || rect.height === 0) return;

    const rawDx = originX - rect.left;
    const rawDy = originY - rect.top;
    // Clamp extreme distances for very tall pages so lower cards stay smooth and crisp
    const dx = Math.max(-1400, Math.min(200, rawDx));
    const dy = Math.max(-820, Math.min(200, rawDy));
    const cardDelay = delay + index * stagger;
    const startRotation = index % 2 === 0 ? -4.5 : -2;
    const startOpacity = 0;

    gsap.set(el, {
      x: dx,
      y: dy,
      scale: startScale,
      rotation: startRotation,
      opacity: startOpacity,
      transformOrigin: 'top left',
      willChange: 'transform, opacity',
      zIndex: Math.max(1, 35 - index),
    });

    // Crisp fast fade-in so cards visibly streak out of the top-left corner
    const opacityTween = gsap.to(el, {
      opacity: 1,
      duration: Math.min(0.24, duration * 0.45),
      delay: cardDelay,
      ease: 'power2.out',
    });

    // Silky diagonal launch & magnetic settle into each card's exact slot
    const motionTween = gsap.to(el, {
      x: 0,
      y: 0,
      scale: 1,
      rotation: 0,
      duration,
      delay: cardDelay,
      ease: 'expo.out',
      clearProps: 'transform,opacity,transformOrigin,willChange,zIndex',
    });

    tweens.push(opacityTween, motionTween);
  });

  return tweens;
}
