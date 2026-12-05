// Scroll-driven camera orbit with reframing opposite each card.
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { cardSide } from '../data/stations';
import { recordSections } from '../data/resume';


export const ROBOT_HEIGHT = 1.32; // meters, G1 actual

export type Keyframe = {
  targetY: number; // world y the camera looks at
  dist: number;
  azimuth: number; // radians, 0 = front (+Z)
  height: number; // camera y offset relative to targetY
};

const openSide = (index: number) => cardSide(index) === 'left' ? 1 : -1;
const frameSide = (index: number) => index === 1 ? 0 : index < 3 ? 1 : openSide(index - 1);

export function buildKeyframes(): Keyframe[] {
  const frames: Keyframe[] = [
    { targetY: 0.74, dist: 3.2, azimuth: 0.28, height: 0.25 },
    { targetY: 0.72, dist: 4.4, azimuth: 0.38, height: 0.19 },
    { targetY: 0.72, dist: 3.55, azimuth: 0.22, height: 0.16 },
  ];

  for (const index of recordSections.keys()) {
    frames.push({ targetY: 0.78, dist: 2.7, azimuth: openSide(2 + index) * 0.4, height: 0.23 });
  }
  const closingIndex = 2 + recordSections.length;
  frames.push({ targetY: 0.85, dist: 2.55, azimuth: openSide(closingIndex) * 0.46, height: 0.25 });
  frames.push({ targetY: 0.72, dist: 3.4, azimuth: openSide(closingIndex + 1) * 0.18, height: 0.30 });

  return frames;
}

const smootherstep = (x: number) => {
  const t = THREE.MathUtils.clamp(x, 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
};

type Props = {
  progress: React.MutableRefObject<number>; // 0..1 scroll progress (raw, undamped)
  mouse: React.MutableRefObject<{ x: number; y: number }>;
  parallax: boolean;
  frozen?: boolean; // reduced motion: park on hero frame
  onFocusChange?: (target: THREE.Vector3, dist: number) => void;
};

export default function CameraRig({ progress, mouse, parallax, frozen, onFocusChange }: Props) {
  const { camera, size } = useThree();
  const frames = useMemo(buildKeyframes, []);
  const cur = useRef({ targetY: frames[0].targetY, dist: frames[0].dist, azimuth: frames[0].azimuth, height: frames[0].height });
  const look = useMemo(() => new THREE.Vector3(), []);
  const par = useRef({ x: 0, y: 0 });
  const framing = useRef(1);

  const rings = useRef<DOMRect[]>([]);
  const ringWeight = useRef(0);
  const ringOffsetX = useRef(0);
  const ringOffsetY = useRef(0);

  useEffect(() => {
    const windows = [...document.querySelectorAll<HTMLElement>('.carousel-window')];
    const measure = () => { rings.current = windows.map((viewport) => viewport.getBoundingClientRect()); };
    const observer = new ResizeObserver(measure);
    const main = document.querySelector('.scroll-col');
    if (main) observer.observe(main);
    windows.forEach((viewport) => observer.observe(viewport));
    measure();
    window.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
    };
  }, []);

  useFrame((_, delta) => {
    const n = frames.length - 1;
    const p = frozen ? 0 : THREE.MathUtils.clamp(progress.current, 0, 1) * n;
    const i = Math.min(Math.floor(p), n - 1);
    const phase = p - i;
    const f = THREE.MathUtils.smoothstep(phase, 0, 1);
    // Pull out through the middle of each orbit and settle back into the next view.
    const arc = Math.sin(Math.PI * phase) ** 2;
    const a = frames[i];
    const b = frames[Math.min(i + 1, n)];

    const lerp = THREE.MathUtils.lerp;
    const L = 15;
    let ring: DOMRect | undefined;
    let weight = 0;
    for (const rect of rings.current) {
      const visible = Math.max(0, Math.min(rect.bottom, size.height) - Math.max(rect.top, 0));
      const candidate = THREE.MathUtils.smoothstep(visible / rect.height, 0.22, 0.8);
      if (candidate > weight) {
        ring = rect;
        weight = candidate;
      }
    }
    ringWeight.current = THREE.MathUtils.damp(ringWeight.current, frozen ? 0 : weight, L, delta);
    const blend = ringWeight.current;
    const ringDist = ring ? 1.32 * size.height / (0.63 * ring.height * (size.width < 600 ? 0.34 : 0.43)) : 4.9;
    const goal = {
      targetY: lerp(lerp(a.targetY, b.targetY, f), 0.66, blend),
      dist: lerp(lerp(a.dist, b.dist, f) + 0.18 * arc, ringDist, blend),
      azimuth: lerp(lerp(a.azimuth, b.azimuth, f), 0.13, blend),
      height: lerp(lerp(a.height, b.height, f) + 0.07 * arc, 0.03, blend),
    };
    cur.current.targetY = THREE.MathUtils.damp(cur.current.targetY, goal.targetY, L, delta);
    cur.current.dist = THREE.MathUtils.damp(cur.current.dist, goal.dist, L, delta);
    cur.current.azimuth = THREE.MathUtils.damp(cur.current.azimuth, goal.azimuth, L, delta);
    cur.current.height = THREE.MathUtils.damp(cur.current.height, goal.height, L, delta);
    if (ring) {
      const x = ring.left + ring.width / 2 - size.width / 2;
      const y = ring.top + ring.height * (size.width < 600 ? 0.22 : 0.265) - size.height / 2;
      ringOffsetX.current = THREE.MathUtils.damp(ringOffsetX.current, x, L, delta);
      ringOffsetY.current = THREE.MathUtils.damp(ringOffsetY.current, y, L, delta);
    }

    // mouse parallax, damped, desktop only
    const px = parallax ? mouse.current.x : 0;
    const py = parallax ? mouse.current.y : 0;
    par.current.x = THREE.MathUtils.damp(par.current.x, px, 8, delta);
    par.current.y = THREE.MathUtils.damp(par.current.y, py, 8, delta);

    const { targetY, azimuth, height } = cur.current;
    const hipClearance = 1 - smootherstep(Math.abs(targetY - 0.62) / 0.26);
    const dist = Math.max(cur.current.dist, 0.94 + 1.36 * hipClearance);
    const az = azimuth + par.current.x * 0.045;
    const viewport = THREE.MathUtils.smoothstep(size.width, 760, 1120);
    const placement = THREE.MathUtils.lerp(frameSide(i), frameSide(i + 1), f);
    framing.current = THREE.MathUtils.damp(framing.current, placement, L, delta);
    const halfWidth = dist * Math.tan(THREE.MathUtils.degToRad(35 / 2)) * size.width / size.height;
    const metersPerPixel = 2 * halfWidth / size.width;
    const offset = lerp(Math.min(halfWidth * 0.58, 1.05) * -framing.current * viewport,
      -ringOffsetX.current * metersPerPixel, blend);
    const verticalOffset = ringOffsetY.current * metersPerPixel * blend;
    const offsetX = Math.cos(az) * offset;
    const offsetZ = -Math.sin(az) * offset;
    camera.position.set(
      Math.sin(az) * dist + offsetX,
      targetY + verticalOffset + height + par.current.y * 0.04,
      Math.cos(az) * dist + offsetZ,
    );
    look.set(offsetX, targetY + verticalOffset, offsetZ);
    camera.lookAt(look);

    onFocusChange?.(look, dist);
  });

  return null;
}
