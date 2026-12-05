import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent, ReactNode } from 'react';

export type CarouselItem = {
  id: string;
  title: string;
  subtitle?: string;
  image?: string;
  href: string;
};

type Orientation = 'face' | 'torus' | 'plane';

type Props = {
  id: string;
  title: string;
  items: CarouselItem[];
  index: number;
  onSelect: (index: number) => void;
  children: ReactNode;
};

type Drag = {
  pointer: number;
  startX: number;
  startY: number;
  startRotation: number;
  lastRotation: number;
  lastTime: number;
  velocity: number;
  active: boolean;
};

export default function CircularCarousel({ id, title, items, index, onSelect, children }: Props) {
  const [rotation, setRotation] = useState(index);
  const [orientation, setOrientation] = useState<Orientation>('torus');
  const [snap, setSnap] = useState(true);
  const position = useRef(index);
  const selectedIndex = useRef(index);
  const animation = useRef(0);
  const drag = useRef<Drag | null>(null);
  const suppressClick = useRef(false);
  const count = items.length;
  const spacing = Math.PI * 2 / count;
  const noun = id === 'highlights' ? 'highlight' : 'project';
  const wrap = (value: number) => ((value % count) + count) % count;

  function update(value: number) {
    position.current = value;
    setRotation(value);
  }

  function animate(target: number, duration: number) {
    cancelAnimationFrame(animation.current);
    const start = position.current;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || Math.abs(target - start) < 0.001) {
      update(target);
      return;
    }
    const startTime = performance.now();
    const step = (time: number) => {
      const phase = Math.min(1, (time - startTime) / duration);
      const eased = 1 - (1 - phase) ** 3;
      update(start + (target - start) * eased);
      if (phase < 1) animation.current = requestAnimationFrame(step);
    };
    animation.current = requestAnimationFrame(step);
  }

  useEffect(() => () => cancelAnimationFrame(animation.current), []);
  useEffect(() => {
    if (selectedIndex.current === index) return;
    cancelAnimationFrame(animation.current);
    selectedIndex.current = index;
    update(index);
  }, [index]);

  function select(target: number, duration = 420) {
    const next = wrap(Math.round(target));
    selectedIndex.current = next;
    onSelect(next);
    animate(target, duration);
  }

  function bringForward(itemIndex: number) {
    const turns = Math.round((position.current - itemIndex) / count);
    select(itemIndex + count * turns);
  }

  function advance(delta: number) {
    bringForward(wrap(selectedIndex.current + delta));
  }

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0) return;
    suppressClick.current = false;
    drag.current = {
      pointer: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startRotation: position.current,
      lastRotation: position.current,
      lastTime: performance.now(),
      velocity: 0,
      active: false,
    };
  }

  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    const active = drag.current;
    if (!active || active.pointer !== event.pointerId) return;
    const dx = event.clientX - active.startX;
    const dy = event.clientY - active.startY;
    if (!active.active) {
      if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 8) {
        drag.current = null;
        return;
      }
      if (Math.abs(dx) < 8) return;
      active.active = true;
      suppressClick.current = true;
      cancelAnimationFrame(animation.current);
      active.startRotation = position.current;
      active.lastRotation = position.current;
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    const width = event.currentTarget.clientWidth;
    const value = active.startRotation - dx / Math.max(64, width * (count < 5 ? 0.36 : 0.19));
    const now = performance.now();
    const elapsed = now - active.lastTime;
    if (elapsed >= 8) {
      active.velocity = 0.4 * active.velocity + 0.6 * (value - active.lastRotation) / elapsed;
      active.lastRotation = value;
      active.lastTime = now;
    }
    update(value);
  }

  function endDrag(event: PointerEvent<HTMLDivElement>, cancelled = false) {
    const active = drag.current;
    if (!active || active.pointer !== event.pointerId) return;
    drag.current = null;
    if (!active.active) return;
    const velocity = !cancelled && performance.now() - active.lastTime < 110 ? active.velocity : 0;
    const drift = Math.max(-3.5, Math.min(3.5, velocity * 235));
    const target = position.current + drift;
    select(snap ? Math.round(target) : target, 480 + Math.abs(drift) * 105);
  }

  return (
    <div className={`carousel-frame ${id}-frame`} role="region" aria-labelledby={`${id}-heading`}>
      <header className="carousel-header">
        <h2 id={`${id}-heading`}>{title}</h2>
        <span className="carousel-position" aria-live="polite">
          <span className="sr-only">{items[index].title}, </span>{index + 1} / {count}
        </span>
      </header>
      <div className="carousel-options">
        <label>Orientation
          <select value={orientation} onChange={(event) => setOrientation(event.target.value as Orientation)}>
            <option value="face">Face</option>
            <option value="torus">Torus</option>
            <option value="plane">Plane</option>
          </select>
        </label>
        <label><input type="checkbox" checked={snap} onChange={(event) => {
          setSnap(event.target.checked);
          if (event.target.checked) select(Math.round(position.current));
        }} /> Snap to cards</label>
      </div>
      <div className="carousel-window"
        onKeyDown={(event) => {
          if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
          event.preventDefault();
          const viewport = event.currentTarget;
          advance(event.key === 'ArrowLeft' ? -1 : 1);
          requestAnimationFrame(() => viewport.querySelector<HTMLElement>('[aria-current="true"]')?.focus({ preventScroll: true }));
        }}
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={(event) => endDrag(event, true)}
        onClickCapture={(event) => {
          if (!suppressClick.current) return;
          suppressClick.current = false;
          event.preventDefault();
          event.stopPropagation();
        }}
      >
        <div className="carousel-ring">
          {items.map((item, itemIndex) => {
            const offset = wrap(itemIndex - rotation + count / 2) - count / 2;
            const angle = offset * spacing;
            const depth = (1 - Math.cos(angle)) / 2;
            const selected = itemIndex === index;
            const centered = Math.abs(offset) < 0.18;
            const hidden = depth > 0.89;
            const yaw = orientation === 'torus' ? -Math.sin(angle) * 61
              : orientation === 'face' ? -Math.sin(angle) * 16 : -17;
            const style = {
              '--ring-x': Math.sin(angle),
              '--ring-depth': depth,
              '--ring-layer': Math.round((1 - depth) * 100),
              '--ring-angle': `${yaw}deg`,
              '--ring-opacity': hidden ? 0 : 1 - depth * 0.58,
            } as CSSProperties;

            return (
              <a key={item.id} className="carousel-tile" style={style}
                href={item.href} draggable={false}
                tabIndex={selected ? 0 : -1} aria-hidden={hidden || undefined}
                aria-current={selected ? 'true' : undefined}
                onClick={(event) => {
                  if (selected && centered) return;
                  event.preventDefault();
                  bringForward(itemIndex);
                }}>
                {item.image && <img src={item.image} alt="" loading="lazy" decoding="async" draggable={false} />}
                <span className="tile-label">
                  {item.subtitle && <span className="tile-subtitle">{item.subtitle}</span>}
                  <span className="tile-title">{item.title}</span>
                </span>
              </a>
            );
          })}
        </div>
      </div>
      <div className="carousel-controls">
        <button type="button" onClick={() => advance(-1)} aria-label={`Previous ${noun}`}>Previous</button>
        <label>
          <span className="sr-only">{`Choose a ${noun}`}</span>
          <select value={index} onChange={(event) => bringForward(Number(event.target.value))}>
            {items.map((item, itemIndex) => <option key={item.id} value={itemIndex}>{item.title}</option>)}
          </select>
        </label>
        <button type="button" onClick={() => advance(1)} aria-label={`Next ${noun}`}>Next</button>
      </div>
      <div className="carousel-detail" id={`${id}-detail`}>{children}</div>
    </div>
  );
}
