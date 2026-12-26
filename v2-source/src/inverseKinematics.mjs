// Cinématique inverse analytique à deux segments (loi des cosinus).
// bend = +1 ou -1 choisit le côté du coude / genou.
export function solveIK(root, target, l1, l2, bend = 1) {
  const dx = target.x - root.x, dy = target.y - root.y;
  const raw = Math.hypot(dx, dy);
  const d = Math.min(Math.max(raw, Math.abs(l1 - l2) + 1e-3), l1 + l2 - 1e-3);
  const base = raw < 1e-9 ? Math.PI / 2 : Math.atan2(dy, dx);
  const a = base + bend * Math.acos(Math.max(-1, Math.min(1, (l1*l1 + d*d - l2*l2) / (2*l1*d))));
  const joint = { x: root.x + Math.cos(a)*l1, y: root.y + Math.sin(a)*l1 };
  const end = { x: root.x + Math.cos(base)*d, y: root.y + Math.sin(base)*d };
  return { joint, end, reached: Math.abs(raw - d) < 1e-2 };
}
