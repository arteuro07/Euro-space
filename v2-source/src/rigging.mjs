// Squelette hiérarchique : bassin > colonne > poitrine > cou > tête ; bras et jambes résolus par IK.
// Calcul en repère local (x+ = devant le personnage), puis rotation du corps et miroir.
import { solveIK } from './inverseKinematics.mjs';

export const BONES = { spine: 78, chest: 88, neck: 26, head: 52, uArm: 92, fArm: 86, thigh: 128, shin: 124, foot: 46 };
export const HIP_HEIGHT = 232;
export const GROUND_PAD = 14; // hauteur de la cheville
const D = Math.PI / 180;
const add = (p, x, y) => ({ x: p.x + x, y: p.y + y });
const up = (p, deg, len) => add(p, Math.sin(deg*D)*len, -Math.cos(deg*D)*len);

export function solveSkeleton(pose, root) {
  const { x, y = 0, face, rot = 0 } = root;
  const hip = { x: pose.hipX, y: -HIP_HEIGHT + pose.hipY };
  const waist = up(hip, pose.lean * .6, BONES.spine);
  const neck = up(waist, pose.lean, BONES.chest);
  const headBase = up(neck, pose.lean * .5 + pose.head * .4, BONES.neck);
  const headC = up(headBase, pose.lean * .3 + pose.head, BONES.head * .72);
  const shF = add(neck, 14 + pose.twist * 22, 20), shB = add(neck, -26 + pose.twist * 6, 16);
  const hipF = add(hip, 14, 4), hipB = add(hip, -16, 0);
  const arm = (s, [hx, hy]) => {
    const r = solveIK(s, add(s, hx, hy), BONES.uArm, BONES.fArm, 1);
    return { a: s, b: r.joint, c: r.end };
  };
  const leg = (h, [fx, lift]) => {
    const r = solveIK(h, { x: pose.hipX + fx, y: -GROUND_PAD - lift }, BONES.thigh, BONES.shin, -1);
    return { a: h, b: r.joint, c: r.end };
  };
  const local = { hip, waist, neck, headBase, headC,
    armF: arm(shF, pose.handF), armB: arm(shB, pose.handB),
    legF: leg(hipF, pose.footF), legB: leg(hipB, pose.footB) };

  const cr = Math.cos(rot*D), sr = Math.sin(rot*D), pivot = hip;
  const world = p => {
    const dx = p.x - pivot.x, dy = p.y - pivot.y;
    return { x: x + face * (pivot.x + dx*cr - dy*sr), y: y + pivot.y + dx*sr + dy*cr };
  };
  const out = { face, rot };
  for (const [k, v] of Object.entries(local))
    out[k] = 'a' in v ? { a: world(v.a), b: world(v.b), c: world(v.c) } : world(v);
  return out;
}
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
