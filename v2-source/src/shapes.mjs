// Formes vectorielles, contour à épaisseur variable et cel-shading à 4 niveaux.
export const LIGHT = { x: -.55, y: -.835 };
export const INK = '#0b0712';

export function smooth(pts, steps = 6) { // Catmull-Rom fermé
  const out = [], n = pts.length;
  for (let i = 0; i < n; i++) {
    const [p0, p1, p2, p3] = [pts[(i-1+n)%n], pts[i], pts[(i+1)%n], pts[(i+2)%n]];
    for (let s = 0; s < steps; s++) {
      const t = s/steps, t2 = t*t, t3 = t2*t;
      const f = k => .5*(2*p1[k] + (p2[k]-p0[k])*t + (2*p0[k]-5*p1[k]+4*p2[k]-p3[k])*t2 + (3*p1[k]-p0[k]-3*p2[k]+p3[k])*t3);
      out.push({ x: f('x'), y: f('y') });
    }
  }
  return out;
}
export function trace(c, pts, dx = 0, dy = 0) {
  c.moveTo(pts[0].x + dx, pts[0].y + dy);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i].x + dx, pts[i].y + dy);
  c.closePath();
}
export function fill(c, pts, color) { c.beginPath(); trace(c, pts); c.fillStyle = color; c.fill(); }

function outline(pts, w) {
  let area = 0;
  for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i+1)%pts.length]; area += a.x*b.y - b.x*a.y; }
  const s = area > 0 ? 1 : -1;
  return pts.map((p, i) => {
    const a = pts[(i-1+pts.length)%pts.length], b = pts[(i+1)%pts.length];
    const l = Math.hypot(b.x-a.x, b.y-a.y) || 1, nx = s*(b.y-a.y)/l, ny = -s*(b.x-a.x)/l;
    const k = w * (.55 + 1.1*Math.max(0, -(nx*LIGHT.x + ny*LIGHT.y))); // plus épais côté ombre
    return { x: p.x + nx*k, y: p.y + ny*k };
  });
}

// tone = [ombre profonde, ombre, base, lumière]
export function cel(c, pts, tone, { line = 3.2, depth = 17, rim = 4 } = {}) {
  if (line) fill(c, outline(pts, line), INK);
  c.save(); c.beginPath(); trace(c, pts); c.clip();
  fill(c, pts, tone[0]);
  c.fillStyle = tone[1]; c.beginPath(); trace(c, pts, LIGHT.x*depth*.35, LIGHT.y*depth*.35); c.fill();
  c.fillStyle = tone[2]; c.beginPath(); trace(c, pts, LIGHT.x*depth, LIGHT.y*depth); c.fill();
  if (rim) { c.beginPath(); trace(c, pts); trace(c, pts, -LIGHT.x*rim, -LIGHT.y*rim); c.fillStyle = tone[3]; c.fill('evenodd'); }
  c.restore();
}

// Membre musclé : profil = [[position 0..1, demi-largeur devant, demi-largeur derrière]]
export function limb(a, b, profile, side = 1) {
  const l = Math.hypot(b.x-a.x, b.y-a.y) || 1, ux = (b.x-a.x)/l, uy = (b.y-a.y)/l, nx = -uy*side, ny = ux*side;
  const at = (u, w) => ({ x: a.x + ux*l*u + nx*w, y: a.y + uy*l*u + ny*w });
  const first = profile[0], last = profile[profile.length-1];
  const cap = (u, w, dir) => ({ x: a.x + ux*(l*u + dir*w), y: a.y + uy*(l*u + dir*w) });
  return smooth([cap(0, first[1]*.8, -1), ...profile.map(p => at(p[0], p[1])),
    cap(1, last[1]*.8, 1), ...[...profile].reverse().map(p => at(p[0], -p[2]))], 4);
}
export function stroke(c, pts, color, w) {
  c.beginPath(); c.moveTo(pts[0].x, pts[0].y);
  for (const p of pts.slice(1)) c.lineTo(p.x, p.y);
  c.strokeStyle = color; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke();
}
// Forme effilée le long d'une chaîne (mèches, pans de manteau)
export function ribbon(pts, w0, w1 = 0) {
  const L = [], R = [];
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i-1)], b = pts[Math.min(pts.length-1, i+1)];
    const l = Math.hypot(b.x-a.x, b.y-a.y) || 1, nx = -(b.y-a.y)/l, ny = (b.x-a.x)/l;
    const w = w0 + (w1 - w0) * (i/(pts.length-1))**1.3;
    L.push({ x: p.x+nx*w, y: p.y+ny*w }); R.push({ x: p.x-nx*w, y: p.y-ny*w });
  });
  return [...L, ...R.reverse()];
}
