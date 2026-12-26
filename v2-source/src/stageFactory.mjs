// Décor original en 5 plans de parallaxe : ciel, lune d'éclipse, monts, ruines du village, sol.
import { cel, smooth, fill, stroke } from './shapes.mjs';

export function createStage(W, H, rnd) {
  const R = (a, b) => a + rnd()*(b-a);
  const stars = Array.from({ length: 150 }, () => ({ x: R(0, W), y: R(0, H*.55), r: R(.6, 2.4) }));
  const ridge = (base, amp, n) => Array.from({ length: n+1 }, (_, i) => ({ x: -1600 + i*3200/n, y: base - R(0, amp) }));
  const far = ridge(-120, 330, 22), mid = ridge(-40, 190, 30);
  const houses = Array.from({ length: 13 }, (_, i) => ({ x: -1400 + i*225 + R(-50,50), w: R(110,180), h: R(120,270), roof: R(40,100), broken: rnd() > .45 }));
  const rocks = Array.from({ length: 60 }, () => ({ x: R(-1300,1300), y: R(14,260), w: R(10,60) }));
  return { stars, far, mid, houses, rocks };
}

export function drawStage(c, S, cam, W, H, t) {
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#07041a'); g.addColorStop(.42, '#2a0f4f'); g.addColorStop(.63, '#8d2a5e'); g.addColorStop(.72, '#e0663f'); g.addColorStop(1, '#14060f');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.fillStyle = '#fff';
  for (const s of S.stars) { c.globalAlpha = .45 + .4*Math.sin(t*2 + s.x); c.beginPath(); c.arc(s.x, s.y, s.r, 0, 7); c.fill(); }
  c.globalAlpha = 1;
  // lune d'éclipse + halo
  const mx = W*.56 - cam.x*.04, my = H*.29;
  const halo = c.createRadialGradient(mx, my, 150, mx, my, 440);
  halo.addColorStop(0, 'rgba(255,170,120,.55)'); halo.addColorStop(1, 'rgba(255,80,120,0)');
  c.fillStyle = halo; c.fillRect(0, 0, W, H);
  c.fillStyle = '#ffd7a6'; c.beginPath(); c.arc(mx, my, 182, 0, 7); c.fill();
  c.fillStyle = '#150a30'; c.beginPath(); c.arc(mx-34, my-24, 168, 0, 7); c.fill();

  const layer = (depth, draw) => {
    const z = 1 + (cam.zoom - 1)*depth;
    c.save(); c.translate(W/2 + cam.sx*depth, H*.66 + cam.sy*depth); c.scale(z, z);
    c.translate(-cam.x*depth, -cam.gy*depth); draw(); c.restore();
  };
  const mountains = (pts, color, edge) => {
    c.beginPath(); c.moveTo(-1700, 600); pts.forEach(p => c.lineTo(p.x, p.y)); c.lineTo(1700, 600); c.closePath();
    c.fillStyle = color; c.fill(); stroke(c, pts, edge, 3);
  };
  layer(.18, () => mountains(S.far, '#3b1650', '#8a3f74'));
  layer(.36, () => mountains(S.mid, '#241036', '#60285a'));
  layer(.62, () => {
    for (const h of S.houses) {
      const { x, w } = h, y = -h.h;
      const wall = h.broken ? [{x,y:60},{x,y:y+20},{x:x+w*.28,y:y+60},{x:x+w*.42,y:y+10},{x:x+w*.7,y:y+80},{x:x+w,y:y+45},{x:x+w,y:60}]
        : [{x,y:60},{x,y},{x:x+w/2,y:y-h.roof},{x:x+w,y},{x:x+w,y:60}];
      fill(c, wall, '#170a22'); stroke(c, wall, '#6a2a4e', 2.5);
      for (const k of [.22, .62]) {
        c.fillStyle = `rgba(255,${120 + 60*Math.sin(t*9 + x)},40,${h.broken ? .8 : .3})`;
        c.fillRect(x + w*k, y + h.h*.45, w*.14, w*.18);
      }
      if (h.broken) for (let i = 0; i < 4; i++) { // flammes lointaines
        const fx = x + w*(.15 + i*.23), hh = 40 + 26*Math.sin(t*11 + i*2 + x);
        fill(c, smooth([{x:fx-16,y:y+75},{x:fx-8,y:y+40},{x:fx+4,y:y+60-hh},{x:fx+10,y:y+44},{x:fx+18,y:y+78}], 4), 'rgba(255,128,48,.75)');
      }
    }
  });
  layer(1, () => {
    const gg = c.createLinearGradient(0, -10, 0, 420);
    gg.addColorStop(0, '#3a1c3a'); gg.addColorStop(.2, '#1d0e22'); gg.addColorStop(1, '#07030a');
    c.fillStyle = gg; c.fillRect(-2000, -6, 4000, 1400);
    stroke(c, [{x:-2000,y:-6},{x:2000,y:-6}], '#e0785a', 3);
    for (const r of S.rocks) cel(c, smooth([{x:r.x,y:r.y},{x:r.x+r.w*.4,y:r.y-r.w*.38},{x:r.x+r.w,y:r.y},{x:r.x+r.w*.5,y:r.y+r.w*.18}], 2),
      ['#0e0612','#1a0c1e','#2e1830','#6a3448'], { line: 2, depth: 8, rim: 2 });
  });
}

export function drawForeground(c, cam, W, H, t) {
  // braises au premier plan (parallaxe rapide)
  c.save(); c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 46; i++) {
    const x = ((i*277.3 + t*(25 + i%7*9) - cam.x*1.5) % (W+80) + W+80) % (W+80) - 40;
    const y = H - ((i*431.7 + t*(70 + i%5*34)) % (H*.8));
    c.fillStyle = `rgba(255,${130 + i%4*30},70,.55)`; c.beginPath(); c.arc(x, y, 2 + i%3*1.6, 0, 7); c.fill();
  }
  c.restore();
  const v = c.createRadialGradient(W/2, H*.55, H*.28, W/2, H*.55, H*.72);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.62)');
  c.fillStyle = v; c.fillRect(0, 0, W, H);
}
