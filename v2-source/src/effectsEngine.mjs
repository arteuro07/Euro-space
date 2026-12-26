// Effets dessinés. Tout est fonction du temps et d'une graine : même scène = même image.
import { fill, smooth, ribbon, stroke, cel, trace } from './shapes.mjs';

export function mulberry(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = (t + Math.imul(t ^ t >>> 7, 61 | t)) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const glow = (c, x, y, r, color, a = 1) => {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
  c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = a; c.fillStyle = g;
  c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.restore();
};
export function lightning(c, a, b, rnd, color, w = 7) {
  let pts = [a, b];
  for (let d = 0, off = Math.hypot(b.x-a.x, b.y-a.y)*.24; d < 4; d++, off *= .52) {
    const next = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i-1], q = pts[i];
      next.push({ x: (p.x+q.x)/2 + (rnd()-.5)*off, y: (p.y+q.y)/2 + (rnd()-.5)*off }, q);
    }
    pts = next;
  }
  c.save(); c.globalCompositeOperation = 'lighter';
  stroke(c, pts, color, w); stroke(c, pts, '#ffffff', w*.34); c.restore();
}
// Aura : langues de flammes irrégulières autour du corps (dessinées derrière le personnage)
export function aura(c, sk, color, t, power) {
  const cx = sk.waist.x, base = Math.max(sk.legF.c.y, sk.legB.c.y) + 14;
  const top = sk.headC.y - 140*power, h = base - top;
  glow(c, cx, base - h*.45, h*.72, color, .42);
  const rnd = mulberry(Math.floor(t*12)*7919 + 3);
  for (const [scale, col, alpha] of [[1.12, color, .55], [.86, '#1b0536', .82], [.62, color, .4]]) {
    const L = [], R = [];
    for (let i = 0; i <= 9; i++) {
      const u = i/9, w = Math.sin(Math.PI*(.12 + u*.82))*150*scale*Math.min(power, 1.2);
      const spike = i % 2 ? 46*power : -8;
      L.push({ x: cx - w - rnd()*spike, y: base - h*u*scale - (i%2)*rnd()*60 });
      R.push({ x: cx + w + rnd()*spike, y: base - h*u*scale - (i%2)*rnd()*60 });
    }
    c.save(); c.globalAlpha = alpha; fill(c, smooth([...L, { x: cx + (rnd()-.5)*50, y: top - (scale-.6)*140 }, ...R.reverse()], 3), col); c.restore();
  }
}
// Smear : croissant dessiné le long de la trajectoire réelle du membre
export function smear(c, path, color, width) {
  if (path.length < 3) return;
  const rib = (w) => ribbon([...path].reverse(), w, 0);
  c.save(); c.globalAlpha = .82; fill(c, rib(width), color); c.globalAlpha = 1; fill(c, rib(width*.42), '#fff4ff');
  for (const k of [-1.35, 1.3]) stroke(c, path.map(p => ({ x: p.x, y: p.y + k*width*.8 })), color, 4);
  c.restore();
}
export function speedLines(c, W, H, cx, cy, strength, seed, color = '#ffffff') {
  const rnd = mulberry(seed);
  c.save(); c.fillStyle = color; c.globalAlpha = .6*strength;
  for (let i = 0; i < 78; i++) {
    const a = rnd()*6.283, r0 = 420 + rnd()*380, r1 = 1900, w = .004 + rnd()*.012;
    c.beginPath(); c.moveTo(cx + Math.cos(a)*r0, cy + Math.sin(a)*r0);
    c.lineTo(cx + Math.cos(a-w)*r1, cy + Math.sin(a-w)*r1); c.lineTo(cx + Math.cos(a+w)*r1, cy + Math.sin(a+w)*r1); c.fill();
  }
  c.restore();
}
function starburst(c, x, y, r, rnd, color) {
  const pts = [];
  for (let i = 0; i < 22; i++) {
    const a = i/22*6.283, k = i%2 ? .22 + rnd()*.12 : .7 + rnd()*.6;
    pts.push({ x: x + Math.cos(a)*r*k, y: y + Math.sin(a)*r*k });
  }
  fill(c, pts, color);
}
function debris(c, at, age, power, seed) {
  const rnd = mulberry(seed);
  for (let i = 0; i < 12*power; i++) {
    const vx = (rnd()-.5)*900*Math.sqrt(power), vy = -250 - rnd()*850, s = 7 + rnd()*19, spin = (rnd()-.5)*12;
    const x = at.x + vx*age;
    let y = at.y - 8 + vy*age + 1300*age*age;
    if (y > 0) y = -s*.3;
    const a = spin*age, pts = [0, 1.7, 3.3, 4.8].map(q => ({ x: x + Math.cos(a+q)*s*(.6 + rnd()*.6), y: y + Math.sin(a+q)*s*(.6 + rnd()*.6) }));
    cel(c, pts, ['#12080f','#24121c','#47283a','#a0606a'], { line: 2, depth: 7, rim: 2 });
  }
}
// Effets en coordonnées monde, derrière les personnages
export function drawBackFx(c, events, t, ctx) {
  for (const e of events) {
    const age = t - e.t;
    if (age < 0) continue;
    if (e.type === 'slam' && age < 2.5) {
      c.save(); c.translate(e.at.x, 2); c.scale(1, .26);
      for (let i = 0; i < 9; i++) lightning(c, { x: 0, y: 0 }, { x: Math.cos(i*.7)*230, y: Math.sin(i*.7)*230 }, mulberry(i+5), 'rgba(255,120,80,.6)', 9);
      c.restore();
    }
    if (e.type === 'vanish' && age < .34) {
      const u = age/.34, color = ctx.auraOf(e.by);
      glow(c, e.x, -230, 260*(1-u*.4), color, 1-u);
      const rnd = mulberry(Math.floor(t*24));
      for (let i = 0; i < 26; i++) {
        const x = e.x + (rnd()-.5)*240*(1+u), y = -rnd()*460;
        c.fillStyle = i%3 ? '#12031f' : color; c.globalAlpha = 1-u; c.fillRect(x, y, 6 + rnd()*14, 40 + rnd()*90); c.globalAlpha = 1;
      }
    }
  }
}
// Effets devant les personnages
export function drawFrontFx(c, events, t, ctx) {
  events.forEach((e, idx) => {
    const age = t - e.t;
    if (age < 0) return;
    const seed = idx*977 + 13;
    if (e.type === 'impact') {
      const col = e.result === 'blocked' ? '#7fd8ff' : '#ffd36b';
      if (age < .17) {
        const rnd = mulberry(seed + Math.floor(age*12));
        starburst(c, e.at.x, e.at.y, 100 + 55*e.power, rnd, col);
        starburst(c, e.at.x, e.at.y, 58 + 30*e.power, rnd, '#ffffff');
      }
      if (age < .34) {
        const u = age/.34;
        c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = col; c.globalAlpha = 1-u;
        c.lineWidth = 26*(1-u); c.beginPath(); c.ellipse(e.at.x, e.at.y, 40 + 250*u*e.power, 28 + 160*u*e.power, 0, 0, 7); c.stroke(); c.restore();
        const rnd = mulberry(seed);
        for (let i = 0; i < 26*e.power; i++) {
          const a = rnd()*6.283, v = 300 + rnd()*1100;
          const p = d => ({ x: e.at.x + Math.cos(a)*v*d, y: e.at.y + Math.sin(a)*v*d + 900*d*d });
          stroke(c, [p(Math.max(0, age-.05)), p(age)], i%3 ? col : '#fff', 6*(1-u) + 1);
        }
      }
    }
    if (e.type === 'slam' && age < 1.4) {
      debris(c, e.at, age, e.power*.8, seed);
      c.save(); c.globalAlpha = Math.max(0, .65 - age*.6);
      const rnd = mulberry(seed+1);
      for (let i = 0; i < 16; i++) {
        const dir = (i/15 - .5)*2;
        const px = e.at.x + dir*(80 + 380*Math.sqrt(age)), py = -10 - rnd()*30, r = 12 + rnd()*22*(1+age);
        fill(c, smooth([...Array(9)].map((_, k) => ({ x: px + Math.cos(k*.7)*r*(.7 + rnd()*.6), y: py + Math.sin(k*.7)*r*.6*(.7 + rnd()*.6) })), 3), '#6e4556');
      }
      c.restore();
    }
    if (e.type === 'skid' && age < e.dur + .2) {
      const sk = ctx.skeleton(e.by), rnd = mulberry(seed + Math.floor(t*24));
      for (let i = 0; i < 12; i++) {
        c.fillStyle = 'rgba(190,140,140,.55)'; c.beginPath();
        c.arc(sk.legF.c.x + sk.face*(rnd()*120 - 20), -rnd()*40, 8 + rnd()*20, 0, 7); c.fill();
      }
    }
    if (e.type === 'charge' && age < e.dur) {
      const sk = ctx.skeleton(e.by), color = ctx.auraOf(e.by), rnd = mulberry(seed + Math.floor(t*12));
      const h = { x: (sk.armF.c.x + sk.armB.c.x)/2, y: (sk.armF.c.y + sk.armB.c.y)/2 };
      glow(c, h.x, h.y, 70 + 60*Math.min(1, age/e.dur), color);
      for (let i = 0; i < 4; i++) lightning(c, h, { x: h.x + (rnd()-.5)*430, y: h.y + (rnd()-.6)*430 }, rnd, color, 6);
      for (let i = 0; i < 22; i++) { // particules aspirées
        const u = (age*1.7 + rnd()) % 1, a = rnd()*6.283, r = 340*(1-u);
        c.fillStyle = color; c.beginPath(); c.arc(h.x + Math.cos(a)*r, h.y + Math.sin(a)*r, 3 + 4*u, 0, 7); c.fill();
      }
    }
    if (e.type === 'projectile' && age < e.dur) {
      const u = age/e.dur, color = ctx.auraOf(e.by), rnd = mulberry(seed + Math.floor(t*24));
      const x = e.from.x + (e.to.x - e.from.x)*u, y = e.from.y, dir = Math.sign(e.to.x - e.from.x);
      const beam = ribbon([{x:x,y}, {x:x-dir*90,y:y+(rnd()-.5)*26}, {x:(x+e.from.x)/2,y:y+(rnd()-.5)*40}, {x:e.from.x,y}], 62, 12);
      glow(c, x, y, 190, color);
      fill(c, beam, color); fill(c, ribbon([{x,y}, {x:e.from.x,y}], 28, 4), '#ffffff');
      c.fillStyle = '#12021f'; c.beginPath(); c.arc(x, y, 52, 0, 7); c.fill();
      stroke(c, [...Array(13)].map((_, i) => ({ x: x + Math.cos(i/12*6.283)*64, y: y + Math.sin(i/12*6.283)*64 })), '#fff', 7);
      for (let i = 0; i < 3; i++) lightning(c, { x, y }, { x: x + (rnd()-.5)*300, y: y + (rnd()-.5)*300 }, rnd, color, 5);
    }
    if (e.type === 'explosion' && age < 1) {
      const u = age, r = 90 + 470*(1 - (1-Math.min(1, u*2.2))**3);
      glow(c, e.at.x, e.at.y, r*1.5, '#ff7a3c', Math.max(0, 1-u));
      const rnd = mulberry(seed);
      for (const [k, col] of [[1,'#3a0b52'], [.76,'#a92fd0'], [.54,'#ff7a3c'], [.3,'#fff2c0']]) {
        const pts = [];
        for (let i = 0; i < 18; i++) {
          const a = i/18*6.283, rr = r*k*(.75 + rnd()*.45)*(1 + .06*Math.sin(t*30+i));
          pts.push({ x: e.at.x + Math.cos(a)*rr, y: Math.min(0, e.at.y + Math.sin(a)*rr*.86) });
        }
        c.save(); c.globalAlpha = Math.max(0, 1 - Math.max(0, u-.3)/.55); fill(c, smooth(pts, 3), col); c.restore();
      }
      debris(c, { x: e.at.x, y: e.at.y*.4 }, age, 2.4, seed+9);
    }
  });
}
