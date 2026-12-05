import { useRef } from 'react';
import type { CSSProperties, ReactNode } from 'react';

export type CarouselItem = {
  id: string;
  title: string;
  subtitle?: string;
  image?: string;
};

type Props = {
  id: string;
  title: string;
  items: CarouselItem[];
  index: number;
  onSelect: (index: number) => void;
  children: ReactNode;
};

export default function CircularCarousel({ id, title, items, index, onSelect, children }: Props) {
  const touchStart = useRef<number | null>(null);
  const suppressClick = useRef(false);
  const count = items.length;
  const advance = (delta: number) => onSelect((index + delta + count) % count);
  const spacing = Math.PI * 2 / count;

  return (
    <div className={`carousel-frame ${id}-frame`} role="region" aria-labelledby={`${id}-heading`}>
      <header className="carousel-header">
        <h2 id={`${id}-heading`}>{title}</h2>
        <span className="carousel-position" aria-live="polite">
          <span className="sr-only">{items[index].title}, </span>{index + 1} / {count}
        </span>
      </header>
      <div className="carousel-window"
        onKeyDown={(event) => {
          if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
          event.preventDefault();
          const viewport = event.currentTarget;
          advance(event.key === 'ArrowLeft' ? -1 : 1);
          requestAnimationFrame(() => viewport.querySelector<HTMLButtonElement>('[aria-current="true"]')?.focus({ preventScroll: true }));
        }}
        onPointerDown={(event) => {
          suppressClick.current = false;
          touchStart.current = event.pointerType === 'touch' ? event.clientX : null;
        }}
        onPointerCancel={() => { touchStart.current = null; }}
        onPointerUp={(event) => {
          if (touchStart.current === null) return;
          const distance = event.clientX - touchStart.current;
          touchStart.current = null;
          if (Math.abs(distance) < 36) return;
          suppressClick.current = true;
          advance(distance > 0 ? -1 : 1);
        }}
      >
        <div className="carousel-ring">
          {items.map((item, itemIndex) => {
            const offset = ((itemIndex - index + Math.floor(count / 2) + count) % count) - Math.floor(count / 2);
            const angle = offset * spacing;
            const depth = (1 - Math.cos(angle)) / 2;
            const selected = itemIndex === index;
            const hidden = count > 4 && Math.abs(offset) > 2;
            const style = {
              '--ring-x': Math.sin(angle),
              '--ring-depth': depth,
              '--ring-layer': Math.round((1 - depth) * 100),
              '--ring-angle': `${-Math.sin(angle) * 53}deg`,
              '--ring-opacity': hidden ? 0 : 1 - depth * 0.54,
            } as CSSProperties;

            return (
              <button type="button" key={item.id} className="carousel-tile" style={style}
                disabled={hidden} tabIndex={selected ? 0 : -1} aria-hidden={hidden || undefined}
                aria-current={selected ? 'true' : undefined}
                onClick={() => {
                  if (!suppressClick.current) onSelect(itemIndex);
                  suppressClick.current = false;
                }}>
                {item.image && <img src={item.image} alt="" loading="lazy" decoding="async" />}
                <span className="tile-label">
                  {item.subtitle && <span className="tile-subtitle">{item.subtitle}</span>}
                  <span className="tile-title">{item.title}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="carousel-controls">
        <button type="button" onClick={() => advance(-1)} aria-label={`Previous ${id === 'highlights' ? 'highlight' : 'project'}`}>Previous</button>
        <label>
          <span className="sr-only">{`Choose a ${id === 'highlights' ? 'highlight' : 'project'}`}</span>
          <select value={index} onChange={(event) => onSelect(Number(event.target.value))}>
            {items.map((item, itemIndex) => <option key={item.id} value={itemIndex}>{item.title}</option>)}
          </select>
        </label>
        <button type="button" onClick={() => advance(1)} aria-label={`Next ${id === 'highlights' ? 'highlight' : 'project'}`}>Next</button>
      </div>
      <div className="carousel-detail">{children}</div>
    </div>
  );
}
