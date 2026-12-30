import { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

/**
 * A horizontal product rail with arrow controls — the layout Digikala uses for
 * its "featured" and "newest" rows.
 */
export default function Rail({ children, itemWidth }) {
  const track = useRef(null);

  const scroll = (direction) => {
    const element = track.current;
    if (!element) return;
    const distance = element.clientWidth * 0.8;
    element.scrollBy({ left: direction * distance, behavior: 'smooth' });
  };

  return (
    <div className="nx-rail">
      <button
        type="button"
        className="nx-rail-btn nx-rail-btn--next"
        onClick={() => scroll(-1)}
        aria-label="قبلی"
      >
        <ChevronRight size={18} />
      </button>
      <div className="nx-rail-track" ref={track}>
        {children}
      </div>
      <button
        type="button"
        className="nx-rail-btn nx-rail-btn--prev"
        onClick={() => scroll(1)}
        aria-label="بعدی"
      >
        <ChevronLeft size={18} />
      </button>
    </div>
  );
}

/** Wraps a card in the rail sizing. */
export function RailItem({ children }) {
  return <div className="nx-rail-item">{children}</div>;
}
