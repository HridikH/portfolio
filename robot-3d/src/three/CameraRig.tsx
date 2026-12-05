// Scroll-driven camera orbit with reframing opposite each card.
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { cardSide, stations } from '../data/stations';
import { recordSections } from '../data/resume';

import { dancePhase, scrollDanceWeight } from './dance';

export const ROBOT_HEIGHT = 1.32; // meters, G1 actual

export type Keyframe = {
  targetY: number; // world y the camera looks at
  dist: number;
  azimuth: number; // radians, 0 = front (+Z)
  height: number; // camera y offset relative to targetY
};

const openSide = (index: number) => cardSide(index) === 'left' ? 1 : -1;
const frameSide = (index: number) => index === 0 ? 1 : openSide(index - 1);

export function buildKeyframes(): Keyframe[] {
  const y = (bodyY: number) => ROBOT_HEIGHT * (1 - bodyY);
  const frames: Keyframe[] = [];

  // hero: full body, three-quarter (keeps the chest logo off the focal point)
  frames.push({ targetY: 0.78, dist: 3.1, azimuth: 0.28, height: 0.25 });

  for (const [index, s] of stations.entries()) {
    const side = openSide(index);
    switch (s.region) {
      case 'brain':
        frames.push({ targetY: y(s.bodyY), dist: 1.03, azimuth: side * 0.5, height: 0.1 });
        break;
      case 'eyes':
        frames.push({ targetY: y(s.bodyY), dist: 0.97, azimuth: side * 0.25, height: 0.02 });
        break;
      case 'face':
        frames.push({ targetY: y(s.bodyY), dist: 0.98, azimuth: side * 0.55, height: 0.0 });
        break;
      case 'jaw':
        frames.push({ targetY: Math.max(1.02, y(s.bodyY)), dist: 1.04, azimuth: side * 0.35, height: -0.06 });
        break;
      case 'spine':
        frames.push({ targetY: 0.92, dist: 1.35, azimuth: side * 0.52, height: 0.05 });
        break;
      case 'arms': // the hands beat: frame forearms + fingers
        frames.push({ targetY: 0.85, dist: 1.6, azimuth: side * 0.55, height: 0.08 });
        break;
      case 'core':
        frames.push({ targetY: 0.90, dist: 2.25, azimuth: side * 0.49, height: 0.20 });
        break;
      case 'legs':
        frames.push({ targetY: 0.24, dist: 1.42, azimuth: side * 0.43, height: 0.07 });
        break;
    }
  }

  for (const index of recordSections.keys()) {
    frames.push({ targetY: 0.78, dist: 2.7, azimuth: openSide(stations.length + index) * 0.4, height: 0.23 });
  }
  const closingIndex = stations.length + recordSections.length;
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
  danceCycles: number;
  lastScroll: React.MutableRefObject<number>;
  frozen?: boolean; // reduced motion: park on hero frame
  onFocusChange?: (target: THREE.Vector3, dist: number) => void;
};

export default function CameraRig({ progress, mouse, parallax, frozen, danceCycles, lastScroll, onFocusChange }: Props) {
  const { camera, size } = useThree();
  const frames = useMemo(buildKeyframes, []);
  const cur = useRef({ targetY: frames[0].targetY, dist: frames[0].dist, azimuth: frames[0].azimuth, height: frames[0].height });
  const look = useMemo(() => new THREE.Vector3(), []);
  const par = useRef({ x: 0, y: 0 });
  const framing = useRef(1);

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

    const shotTarget = THREE.MathUtils.lerp(a.targetY, b.targetY, f);
    const phaseOfDance = dancePhase(frozen ? 0 : progress.current, danceCycles);
    // Leave room above and below the moving limbs while retaining the
    // dedicated lower-leg views at their closest approach.
    const dance = scrollDanceWeight(phaseOfDance, lastScroll.current);
    const shinFocus = 1 - THREE.MathUtils.smootherstep(shotTarget, 0.24, 0.68);
    const wide = size.width < 760 ? 4.0 : 3.55;
    const reframe = dance * (1 - 0.72 * shinFocus);
    const goal = {
      targetY: THREE.MathUtils.lerp(shotTarget, 0.70, reframe),
      dist: THREE.MathUtils.lerp(THREE.MathUtils.lerp(a.dist, b.dist, f) + 0.32 * arc, wide, reframe),
      azimuth: THREE.MathUtils.lerp(THREE.MathUtils.lerp(a.azimuth, b.azimuth, f), 0.23, reframe * 0.75),
      height: THREE.MathUtils.lerp(THREE.MathUtils.lerp(a.height, b.height, f) + 0.10 * arc, 0.13, reframe),
    };

    const L = 15;
    cur.current.targetY = THREE.MathUtils.damp(cur.current.targetY, goal.targetY, L, delta);
    cur.current.dist = THREE.MathUtils.damp(cur.current.dist, goal.dist, L, delta);
    cur.current.azimuth = THREE.MathUtils.damp(cur.current.azimuth, goal.azimuth, L, delta);
    cur.current.height = THREE.MathUtils.damp(cur.current.height, goal.height, L, delta);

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
    const offset = Math.min(halfWidth * 0.48, 0.9) * -framing.current * viewport;
    const offsetX = Math.cos(az) * offset;
    const offsetZ = -Math.sin(az) * offset;
    camera.position.set(
      Math.sin(az) * dist + offsetX,
      targetY + height + par.current.y * 0.04,
      Math.cos(az) * dist + offsetZ,
    );
    look.set(offsetX, targetY, offsetZ);
    camera.lookAt(look);

    onFocusChange?.(look, dist);
  });

  return null;
}
