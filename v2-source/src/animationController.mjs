// Poses, courbes d'interpolation et animation "sur deux" (12 poses par seconde).
export const POSE_FPS = 12;
export const onTwos = t => Math.floor(t * POSE_FPS + 1e-6) / POSE_FPS;

const P = (o) => ({ hipX: 0, hipY: 0, lean: 8, twist: 0, head: 0, handF: [95, 5], handB: [70, 25],
  footF: [72, 0], footB: [-82, 0], shapeF: 'fist', shapeB: 'fist', expr: 'focus', ...o });

export const POSES = {
  idle:     P({ lean: 2, handF: [22, 160], handB: [-12, 160], footF: [42, 0], footB: [-42, 0], shapeF: 'relaxed', shapeB: 'relaxed', expr: 'calm' }),
  guard:    P({ hipY: 18, lean: 10, handF: [98, 2], handB: [78, 30] }),
  walkA:    P({ lean: 5, hipY: 6, handF: [-30, 150], handB: [50, 140], footF: [80, 0], footB: [-70, 12], shapeF: 'relaxed', shapeB: 'relaxed' }),
  walkB:    P({ lean: 5, hipY: -4, handF: [20, 160], handB: [0, 160], footF: [5, 0], footB: [20, 55], shapeF: 'relaxed', shapeB: 'relaxed' }),
  walkC:    P({ lean: 5, hipY: 6, handF: [55, 140], handB: [-40, 150], footF: [-70, 12], footB: [80, 0], shapeF: 'relaxed', shapeB: 'relaxed' }),
  walkD:    P({ lean: 5, hipY: -4, handF: [20, 160], handB: [0, 160], footF: [20, 55], footB: [5, 0], shapeF: 'relaxed', shapeB: 'relaxed' }),
  runA:     P({ lean: 34, hipY: 16, handF: [-70, 80], handB: [100, 30], footF: [110, 10], footB: [-130, 70] }),
  runB:     P({ lean: 34, hipY: -18, handF: [20, 130], handB: [20, 110], footF: [-10, 30], footB: [10, 130] }),
  runC:     P({ lean: 34, hipY: 16, handF: [110, 30], handB: [-80, 70], footF: [-130, 70], footB: [110, 10] }),
  dash:     P({ hipY: 55, lean: 46, head: -20, handF: [-85, 85], handB: [-110, 45], footF: [115, 0], footB: [-160, 24], shapeF: 'blade', expr: 'focus' }),
  dodge:    P({ hipY: 105, hipX: -45, lean: 38, head: -10, handF: [80, 20], handB: [50, 55], footF: [100, 0], footB: [-105, 0], expr: 'smirk' }),
  antJab:   P({ hipY: 25, hipX: -25, lean: 0, twist: -.8, handF: [20, 35], handB: [80, 10], expr: 'focus' }),
  jab:      P({ hipY: 30, hipX: 42, lean: 24, twist: 1.2, head: -8, handF: [182, -2], handB: [25, 40], footF: [115, 0], footB: [-95, 0], expr: 'shout' }),
  antCross: P({ hipY: 32, hipX: -35, lean: -6, twist: .9, handF: [85, -5], handB: [-55, 55], expr: 'focus' }),
  cross:    P({ hipY: 36, hipX: 55, lean: 30, twist: -.6, head: -10, handF: [20, 50], handB: [182, 6], footF: [125, 0], footB: [-90, 0], expr: 'shout' }),
  antUpper: P({ hipY: 85, lean: 32, twist: -.6, handF: [40, 130], handB: [75, 10], expr: 'focus' }),
  upper:    P({ hipY: -12, hipX: 45, lean: -10, twist: 1, head: -14, handF: [112, -95], handB: [-30, 90], footF: [75, 0], footB: [-55, 16], expr: 'shout' }),
  antKick:  P({ hipY: 5, hipX: -10, lean: -6, handF: [80, 30], handB: [40, 50], footF: [70, 130], footB: [-25, 0], expr: 'focus' }),
  frontKick:P({ hipY: 0, hipX: 25, lean: -24, head: 12, handF: [45, 80], handB: [-70, 40], footF: [245, 205], footB: [-20, 0], shapeF: 'open', expr: 'shout' }),
  antRound: P({ hipY: 12, lean: 6, twist: .9, handF: [50, 20], handB: [90, -10], footB: [-15, 0], footF: [-60, 90], expr: 'focus' }),
  round:    P({ hipY: -4, hipX: 30, lean: -38, twist: -1, head: 22, handF: [-60, 95], handB: [65, -5], footF: [230, 300], footB: [-10, 0], shapeF: 'open', expr: 'shout' }),
  block:    P({ hipY: 42, hipX: -12, lean: -4, head: 8, handF: [68, -38], handB: [88, -14], footF: [80, 0], footB: [-100, 0], shapeF: 'fist', expr: 'strain' }),
  hit:      P({ hipY: 16, hipX: -35, lean: -30, head: -30, handF: [-70, 80], handB: [-100, 40], footF: [70, 20], footB: [-70, 0], shapeF: 'open', shapeB: 'open', expr: 'pain' }),
  air:      P({ lean: 14, handF: [70, -40], handB: [-80, 20], footF: [60, 120], footB: [-40, 80], shapeB: 'open', expr: 'focus' }),
  airKick:  P({ lean: -20, head: 14, handF: [-50, 40], handB: [-95, -20], footF: [215, 110], footB: [-20, 140], shapeF: 'blade', shapeB: 'open', expr: 'shout' }),
  fall:     P({ lean: -20, head: -20, handF: [-40, -90], handB: [-100, -40], footF: [90, 130], footB: [20, 90], shapeF: 'open', shapeB: 'open', expr: 'pain' }),
  down:     P({ hipY: 172, lean: -68, head: -10, handF: [-90, 60], handB: [-120, 40], footF: [150, 0], footB: [70, 5], shapeF: 'relaxed', shapeB: 'relaxed', expr: 'pain' }),
  kneel:    P({ hipY: 112, lean: 30, head: 4, handF: [60, 110], handB: [20, 130], footF: [80, 0], footB: [-110, 0], shapeF: 'relaxed', expr: 'strain' }),
  charge:   P({ hipY: 46, lean: 14, head: -4, handF: [-5, 120], handB: [-60, 105], footF: [105, 0], footB: [-105, 0], shapeF: 'claw', shapeB: 'claw', expr: 'shout' }),
  antBlast: P({ hipY: 52, lean: -4, twist: .6, handF: [-35, 80], handB: [-60, 85], footF: [110, 0], footB: [-100, 0], shapeF: 'claw', shapeB: 'claw', expr: 'focus' }),
  blast:    P({ hipY: 40, hipX: 25, lean: 20, head: -6, handF: [172, 28], handB: [176, 46], footF: [125, 0], footB: [-115, 0], shapeF: 'open', shapeB: 'open', expr: 'shout' }),
  antSlash: P({ hipY: 34, lean: -10, twist: .9, handF: [-20, -105], handB: [60, 60], shapeF: 'blade', expr: 'focus' }),
  slash:    P({ hipY: 55, hipX: 50, lean: 36, twist: -.8, handF: [140, 80], handB: [-90, 30], footF: [130, 0], footB: [-110, 0], shapeF: 'blade', expr: 'shout' }),
  throwGrab:P({ hipY: 45, hipX: 40, lean: 28, handF: [150, 10], handB: [140, 35], shapeF: 'claw', shapeB: 'claw', expr: 'strain' }),
  throwToss:P({ hipY: 10, hipX: -10, lean: -26, twist: .8, handF: [-50, -125], handB: [-20, -110], shapeF: 'open', shapeB: 'open', expr: 'shout' }),
};

export const EASE = {
  linear: u => u,
  in: u => u*u*u,
  out: u => 1 - (1-u)**3,
  inOut: u => u < .5 ? 4*u*u*u : 1 - (-2*u + 2)**3 / 2,
  back: u => 1 + 2.4*(u-1)**3 + 1.4*(u-1)**2, // léger dépassement pour la récupération
};
const mix = (a, b, e) => a + (b - a) * e;
export function mixPose(a, b, e) {
  const o = {};
  for (const k in a) o[k] = typeof a[k] === 'number' ? mix(a[k], b[k], e)
    : Array.isArray(a[k]) ? [mix(a[k][0], b[k][0], e), mix(a[k][1], b[k][1], e)]
    : (e > .5 ? b[k] : a[k]);
  return o;
}

// keys : [{t, pose, x, y, rot, ease}] triées ; retourne l'état au temps t
export function sampleTrack(keys, t) {
  let lo = 0, hi = keys.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (keys[m].t <= t + 1e-6) lo = m; else hi = m - 1; }
  const a = keys[lo], b = keys[Math.min(lo + 1, keys.length - 1)];
  const u = b.t > a.t ? Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))) : 0;
  const e = EASE[b.ease ?? 'inOut'](u);
  const pose = mixPose(POSES[a.pose], POSES[b.pose], e);
  const breathe = Math.sin(t * 3.2) * 3;
  pose.hipY += breathe;
  return { pose, x: mix(a.x, b.x, e), y: mix(a.y ?? 0, b.y ?? 0, b.ease === 'inOut' ? u : e),
    rot: mix(a.rot ?? 0, b.rot ?? 0, e), name: e > .5 ? b.pose : a.pose, hidden: a.hidden && u < .999 };
}
