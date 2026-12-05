import { MathUtils } from 'three';

// Bring each repeat back to the neutral pose before beginning the next one.
export function danceWeight(phase: number) {
  return MathUtils.smootherstep(phase, 0, 0.16) * (1 - MathUtils.smootherstep(phase, 0.80, 1));
}
