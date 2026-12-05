import { MathUtils } from 'three';

export function dancePhase(progress: number, cycles: number) {
  return (MathUtils.clamp(progress, 0, 1) * cycles) % 1;
}

// Bring each repeat back to the neutral pose before beginning the next one.
export function danceWeight(phase: number) {
  return MathUtils.smootherstep(phase, 0, 0.16) * (1 - MathUtils.smootherstep(phase, 0.80, 1));
}

export function scrollDanceWeight(phase: number, lastScroll: number) {
  const settle = 1 - MathUtils.smootherstep(performance.now() - lastScroll, 140, 560);
  return danceWeight(phase) * settle;
}
