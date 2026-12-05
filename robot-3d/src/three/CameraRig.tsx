// Scroll-driven camera orbit with reframing opposite each card.
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { cardSide, selectedProjects } from '../data/stations';
import { recordSections } from '../data/resume';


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
  const frames: Keyframe[] = [
    { targetY: 0.74, dist: 3.2, azimuth: 0.28, height: 0.25 },
  ];

  for (const index of selectedProjects.keys()) {
    frames.push({ targetY: 0.72, dist: 3.55, azimuth: openSide(index) * 0.26, height: 0.18 });
  }
  for (const index of recordSections.keys()) {
    frames.push({ targetY: 0.78, dist: 2.7, azimuth: openSide(selectedProjects.length + index) * 0.4, height: 0.23 });
  }
  const closingIndex = selectedProjects.length + recordSections.length;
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
    const compactHero = (1 - THREE.MathUtils.smoothstep(size.width, 550, 850)) * (1 - smootherstep(p));
    const goal = {
      targetY: lerp(a.targetY, b.targetY, f),
      dist: lerp(a.dist, b.dist, f) + 0.18 * arc + compactHero * 3.1,
      azimuth: lerp(a.azimuth, b.azimuth, f),
      height: lerp(a.height, b.height, f) + 0.07 * arc,
    };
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
    const metersPerPixel = 2 * halfWidth / size.width;
    const offset = Math.min(halfWidth * 0.58, 1.05) * -framing.current * viewport;
    const verticalOffset = -size.height * 0.19 * compactHero * metersPerPixel;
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
