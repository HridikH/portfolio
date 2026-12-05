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
  const [turning, setTurning] = useState(false);
  const position = useRef(index);
  const target = useRef(index);
  const selectedIndex = useRef(index);
  const animation = useRef(0);
  const motion = useRef<{ destination: number; complete?: () => void }>({ destination: index });
  const viewport = useRef<HTMLDivElement>(null);
  const touch = useRef<{ id: number; x: number; y: number } | null>(null);
  const count = items.length;
  const spacing = Math.PI * 2 / count;
  const wrap = (value: number) => ((value % count) + count) % count;

  function update(value: number) {
    position.current = value;
    setRotation(value);
  }

  function moveTo(destination: number, complete?: () => void) {
    motion.current = { destination, complete };
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      update(destination);
      complete?.();
      return;
    }
    if (animation.current) return;

    let lastFrame = performance.now();
    const step = (time: number) => {
      const { destination, complete } = motion.current;
      const remaining = destination - position.current;
      if (Math.abs(remaining) < 0.012) {
        update(destination);
        animation.current = 0;
        complete?.();
        return;
      }
      const elapsed = Math.max(0, Math.min(250, time - lastFrame));
      lastFrame = time;
      update(position.current + remaining * (1 - Math.exp(-elapsed / 62)));
      animation.current = requestAnimationFrame(step);
    };
    animation.current = requestAnimationFrame(step);
  }

  function settle(destination: number) {
    target.current = destination;
    moveTo(destination, () => {
      selectedIndex.current = wrap(destination);
      onSelect(selectedIndex.current);
      setTurning(false);
    });
  }

  function advance(direction: number) {
    setTurning(true);
    settle(target.current + direction);
  }

  const gesture = useRef({ moveTo, settle });
  gesture.current = { moveTo, settle };

  useEffect(() => () => cancelAnimationFrame(animation.current), []);
  useEffect(() => {
    if (selectedIndex.current === index) return;
    cancelAnimationFrame(animation.current);
    animation.current = 0;
    target.current = index;
    selectedIndex.current = index;
    update(index);
    setTurning(false);
  }, [index]);

  useEffect(() => {
    const element = viewport.current;
    if (!element) return;

    let horizontal = 0;
    let anchor = 0;
    let idle = 0;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

    const handleWheel = (event: WheelEvent) => {
      if (event.ctrlKey || Math.abs(event.deltaX) <= Math.abs(event.deltaY) * 1.2) return;
      event.preventDefault();
      if (!idle) anchor = target.current;

      const units = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : 1;
      horizontal = Math.max(-120, Math.min(120, horizontal + event.deltaX * units));
      if (!reduced.matches && Math.abs(horizontal) > 3) {
        setTurning(true);
        gesture.current.moveTo(anchor + horizontal / 120);
      }

      window.clearTimeout(idle);
      idle = window.setTimeout(() => {
        const direction = Math.abs(horizontal) >= 28 ? Math.sign(horizontal) : 0;
        idle = 0;
        horizontal = 0;
        gesture.current.settle(anchor + direction);
      }, 135);
    };

    element.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      window.clearTimeout(idle);
      element.removeEventListener('wheel', handleWheel);
    };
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

            return (
              <div key={item.id} className="carousel-tile carousel-tile-preview" style={style} aria-hidden="true" data-covered={itemIndex === index && !turning}>
                {item.image && <img className="tile-image" src={item.image} alt="" loading="lazy" decoding="async" draggable={false} />}
                <span className="tile-label">
                  {item.subtitle && <span className="tile-subtitle">{item.subtitle}</span>}
                  <span className="tile-title">{item.title}</span>
                </span>
              </div>
            );
          })}
          <article className="carousel-tile carousel-tile-active" data-turning={turning}
            aria-current="true" aria-label={items[index].title}>
            {children}
          </article>
        </div>
      </div>
    </div>
  );
}
