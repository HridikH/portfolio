import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent, ReactNode } from 'react';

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
  const [rotation, setRotation] = useState(index);
  const position = useRef(index);
  const target = useRef(index);
  const selectedIndex = useRef(index);
  const animation = useRef(0);
  const viewport = useRef<HTMLDivElement>(null);
  const touch = useRef<{ id: number; x: number; y: number } | null>(null);
  const count = items.length;
  const spacing = Math.PI * 2 / count;
  const wrap = (value: number) => ((value % count) + count) % count;

  function update(value: number) {
    position.current = value;
    setRotation(value);
  }

  function advance(direction: number) {
    const destination = target.current + direction;
    target.current = destination;
    selectedIndex.current = wrap(destination);
    onSelect(selectedIndex.current);
    cancelAnimationFrame(animation.current);

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      update(destination);
      return;
    }
    const start = position.current;
    const startTime = performance.now();
    const step = (time: number) => {
      const progress = Math.min(1, (time - startTime) / 440);
      update(start + (destination - start) * (1 - (1 - progress) ** 3));
      if (progress < 1) animation.current = requestAnimationFrame(step);
    };
    animation.current = requestAnimationFrame(step);
  }

  const swipe = useRef(advance);
  swipe.current = advance;

  useEffect(() => () => cancelAnimationFrame(animation.current), []);
  useEffect(() => {
    if (selectedIndex.current === index) return;
    cancelAnimationFrame(animation.current);
    target.current = index;
    selectedIndex.current = index;
    update(index);
  }, [index]);

  useEffect(() => {
    const element = viewport.current;
    if (!element) return;

    let axis: 'x' | 'y' | null = null;
    let lastEvent = -Infinity;
    let horizontal = 0;
    let handled = false;

    const handleWheel = (event: WheelEvent) => {
      if (event.ctrlKey || (!event.deltaX && !event.deltaY)) return;
      const now = performance.now();
      if (now - lastEvent > 170) {
        axis = null;
        horizontal = 0;
        handled = false;
      }
      lastEvent = now;
      axis ??= Math.abs(event.deltaX) > Math.abs(event.deltaY) * 1.2 ? 'x' : 'y';
      if (axis === 'y' || Math.abs(event.deltaY) > Math.abs(event.deltaX)) return;

      // Trackpad inertia is one gesture, so it advances at most one card.
      event.preventDefault();
      const units = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : 1;
      horizontal += event.deltaX * units;
      if (!handled && Math.abs(horizontal) >= 28) {
        handled = true;
        swipe.current(Math.sign(horizontal));
      }
    };

    element.addEventListener('wheel', handleWheel, { passive: false });
    return () => element.removeEventListener('wheel', handleWheel);
  }, []);

  function startSwipe(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== 'touch' || !event.isPrimary) return;
    if ((event.target as HTMLElement).closest('video')) return;
    touch.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
  }

  function endSwipe(event: PointerEvent<HTMLDivElement>) {
    const start = touch.current;
    if (!start || start.id !== event.pointerId) return;
    touch.current = null;

    const x = event.clientX - start.x;
    const y = event.clientY - start.y;
    if (Math.abs(x) >= 35 && Math.abs(x) > Math.abs(y) * 1.25) advance(-Math.sign(x));
  }

  return (
    <div className="project-gallery" role="region" aria-labelledby={`${id}-heading`}>
      <header className="carousel-header">
        <div>
          <h2 id={`${id}-heading`}>{title}</h2>
          <p>Swipe sideways to browse</p>
        </div>
        <span className="carousel-position" aria-live="polite">
          <span className="sr-only">{items[index].title}, </span>{index + 1} / {count}
        </span>
      </header>
      <div className="carousel-window" ref={viewport}
        onPointerDown={startSwipe} onPointerUp={endSwipe}
        onPointerCancel={() => { touch.current = null; }}
      >
        <div className="carousel-ring">
          <div className="carousel-robot-space" aria-hidden="true" />
          {items.map((item, itemIndex) => {
            const offset = wrap(itemIndex - rotation + count / 2) - count / 2;
            const angle = offset * spacing;
            const depth = (1 - Math.cos(angle)) / 2;
            const style = {
              '--ring-x': Math.sin(angle),
              '--ring-depth': depth,
              '--ring-layer': Math.round((1 - depth) * 100),
              '--ring-angle': `${-Math.sin(angle) * 61}deg`,
              '--ring-opacity': depth > 0.67 ? 0 : 1 - depth * 0.82,
            } as CSSProperties;

            if (itemIndex === index) return (
              <article key={item.id} className="carousel-tile carousel-tile-active" style={style}
                aria-current="true" aria-label={item.title}>
                {children}
              </article>
            );

            return (
              <div key={item.id} className="carousel-tile carousel-tile-preview" style={style} aria-hidden="true">
                {item.image && <img className="tile-image" src={item.image} alt="" loading="lazy" decoding="async" draggable={false} />}
                <span className="tile-label">
                  {item.subtitle && <span className="tile-subtitle">{item.subtitle}</span>}
                  <span className="tile-title">{item.title}</span>
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
