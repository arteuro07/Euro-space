// EURO ANIME STUDIO - noyau : squelette 2D, poses, IK, effets, rendu -> FFmpeg
import { createCanvas } from '@napi-rs/canvas';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';

const scene = JSON.parse(readFileSync(process.argv[2] ?? 'scene.json', 'utf8'));
const { width: W, height: H, fps } = scene;
const D = Math.PI / 180;

// Longueurs fixes : les os ne s'étirent jamais, donc aucune déformation
const L = { torso: 150, head: 46, uArm: 85, fArm: 80, thigh: 115, shin: 110 };

// Angles en degrés : 0 = vers le bas, positif = vers l'adversaire
const POSES = {
  guard:    { y:0,   lean:8,   aF:[35,110], aB:[15,120], lF:[25,-20], lB:[-20,-15] },
  anticip:  { y:15,  lean:-12, aF:[20,130], aB:[-60,100],lF:[30,-40], lB:[-25,-35] },
  punch:    { y:10,  lean:28,  aF:[92,0],   aB:[-30,110],lF:[45,-35], lB:[-40,-5] },
  windkick: { y:5,   lean:-8,  aF:[50,100], aB:[-20,90], lF:[70,-110],lB:[-5,-10] },
  kick:     { y:0,   lean:-28, aF:[20,80],  aB:[-60,40], lF:[108,0],  lB:[-8,-8] },
  block:    { y:12,  lean:-5,  aF:[65,120], aB:[55,125], lF:[30,-30], lB:[-25,-25] },
  hit:      { y:0,   lean:-35, aF:[-40,30], aB:[-70,30], lF:[20,-10], lB:[-35,-30] },
  dodge:    { y:70,  lean:40,  aF:[40,100], aB:[-40,80], lF:[75,-100],lB:[-50,-30] },
};
const EASE = {
  linear: t => t,
  in:     t => t*t*t,
  out:    t => 1 - (1-t)**3,
  inOut:  t => t<.5 ? 4*t*t*t : 1 - (-2*t+2)**3/2,
};
const mix = (a,b,t) => a + (b-a)*t;
const mixPose = (a,b,t) => Object.fromEntries(Object.keys(a).map(k =>
  [k, Array.isArray(a[k]) ? a[k].map((v,i)=>mix(v,b[k][i],t)) : mix(a[k],b[k],t)]));

function sample(keys, t) {
  let i = 0; while (i < keys.length-1 && keys[i+1].t <= t) i++;
  const a = keys[i], b = keys[Math.min(i+1, keys.length-1)];
  const u = a === b ? 0 : Math.min(1, Math.max(0, (t-a.t)/(b.t-a.t)));
  const e = EASE[b.ease ?? 'inOut'](u);
  return { pose: mixPose(POSES[a.pose], POSES[b.pose], e), x: mix(a.x, b.x, e) };
}

// Cinématique directe : angles -> positions des articulations
function solve({pose, x}, face, ground) {
  const P = (p, ang, len) => ({ x: p.x + Math.sin(ang*D)*len*face, y: p.y + Math.cos(ang*D)*len });
  const hip = { x, y: ground - L.thigh - L.shin + 25 + pose.y };
  const neck = P(hip, 180 - pose.lean, L.torso);
  const limb = (o, [a, bend], l1, l2) => { const m = P(o, a, l1); return [o, m, P(m, a+bend, l2)]; };
  return { hip, neck, head: P(neck, 180 - pose.lean*.6, L.head),
    aF: limb(neck, pose.aF, L.uArm, L.fArm), aB: limb(neck, pose.aB, L.uArm, L.fArm),
    lF: limb(hip, pose.lF, L.thigh, L.shin), lB: limb(hip, pose.lB, L.thigh, L.shin) };
}

// Membre effilé : deux disques reliés par leurs tangentes
function capsule(c, a, b, r1, r2) {
  const an = Math.atan2(b.y-a.y, b.x-a.x), h = Math.PI/2;
  c.beginPath(); c.arc(a.x,a.y,r1,an+h,an-h); c.arc(b.x,b.y,r2,an-h,an+h); c.closePath(); c.fill();
}
const limbDraw = (c, [a,b,d], w) => { capsule(c,a,b,w,w*.7); capsule(c,b,d,w*.72,w*.42); };

// Mouvement secondaire : chaîne de points à ressort (cheveux, écharpe)
function chain(n, len) { return { len, pts: Array.from({length:n}, () => null) }; }
function stepChain(ch, root, wind) {
  ch.pts.forEach((p, i) => {
    if (!p) ch.pts[i] = p = { x: root.x, y: root.y + i*ch.len, px: root.x, py: root.y + i*ch.len };
    if (i === 0) { p.x = root.x; p.y = root.y; return; }
    const vx = (p.x-p.px)*.86, vy = (p.y-p.py)*.86; p.px = p.x; p.py = p.y;
    p.x += vx + wind; p.y += vy + 2.2;
    const q = ch.pts[i-1], dx = p.x-q.x, dy = p.y-q.y, d = Math.hypot(dx,dy) || 1;
    p.x = q.x + dx/d*ch.len; p.y = q.y + dy/d*ch.len;
  });
}
function drawChain(c, ch, w) {
  for (let i=1; i<ch.pts.length; i++)
    capsule(c, ch.pts[i-1], ch.pts[i], w*(1-(i-1)/ch.pts.length), w*(1-i/ch.pts.length)+1);
}

// Calque séparé : le halo entoure la silhouette entière, sans coutures aux articulations
function drawFighter(main, j, f, color, rim) {
  const c = layer.getContext('2d');
  c.clearRect(0,0,W,H); c.save(); c.fillStyle = color;
  drawChain(c, f.scarf, 18);
  limbDraw(c, j.lB, 29); limbDraw(c, j.aB, 21);
  capsule(c, j.hip, j.neck, 30, 46);
  limbDraw(c, j.lF, 31); limbDraw(c, j.aF, 23);
  c.beginPath(); c.arc(j.head.x, j.head.y, L.head, 0, 7); c.fill();
  // Mèches de cheveux en pointes
  c.beginPath();
  for (let i=0;i<6;i++) {
    const a = (180+i*33)*D, x = j.head.x + Math.cos(a)*L.head*.9*f.face, y = j.head.y + Math.sin(a)*L.head*.9;
    c.moveTo(j.head.x, j.head.y); c.lineTo(x - 55*f.face + i*5*f.face, y - 28 + i*9); c.lineTo(x, y);
  }
  c.fill();
  c.fillStyle = rim;                              // œil lumineux
  c.beginPath(); c.ellipse(j.head.x+22*f.face, j.head.y-6, 13, 4, -.25*f.face, 0, 7); c.fill();
  c.restore();
  main.save(); main.shadowColor = rim; main.shadowBlur = 30; main.drawImage(layer, 0, 0); main.restore();
}

// Hasard reproductible : même graine = même vidéo
let seed = scene.seed ?? 1;
const rnd = () => (seed = (seed*16807) % 2147483647) / 2147483647;

const canvas = createCanvas(W, H), c = canvas.getContext('2d');
const layer = createCanvas(W, H);
const out = scene.out ?? 'out.mp4';
const ff = spawn('ffmpeg', ['-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgba','-s',`${W}x${H}`,
  '-r',String(fps),'-i','-','-f','lavfi','-i',buildAudio(), '-shortest',
  '-c:v','libx264','-preset','veryfast','-crf','20','-pix_fmt','yuv420p','-c:a','aac',out],
  { stdio: ['pipe','inherit','inherit'] });

// Bruitages synthétisés, placés exactement sur les impacts du JSON
function buildAudio() {
  const hits = scene.impacts.map(i =>
    `between(t,${i.t},${i.t+.25})*exp(-18*(t-${i.t}))*(sin(2*PI*65*t)+0.6*(random(0)*2-1))`);
  return `aevalsrc='${hits.join('+') || '0'}':d=${scene.duration}:s=44100`;
}

const ground = H*.78;
const fighters = scene.fighters.map(f => ({ ...f, scarf: chain(9, 17) }));
const parts = [];
let animT = 0, freeze = 0;
const done = new Set();

for (let n = 0; n < Math.round(scene.duration*fps); n++) {
  const t = n/fps;
  scene.impacts.forEach((im, k) => {
    if (t >= im.t && !done.has(k)) {
      done.add(k); freeze = im.freeze ?? 4;       // hit stop
      for (let i=0;i<70;i++) { const a = rnd()*6.28, v = 8 + rnd()*28;
        parts.push({ x: im.x, y: ground+im.dy, vx: Math.cos(a)*v, vy: Math.sin(a)*v, life: 1 }); }
    }
  });
  const last = [...done].map(k => scene.impacts[k]).at(-1);
  const since = last ? t - last.t : 9;
  if (freeze > 0) freeze--; else animT = t;       // l'animation se fige, le reste vit

  // Fond : dégradé + lune + lignes de vitesse
  const g = c.createLinearGradient(0,0,0,H);
  g.addColorStop(0,'#12072b'); g.addColorStop(.75,'#7a1f5c'); g.addColorStop(1,'#1a0713');
  c.fillStyle = g; c.fillRect(0,0,W,H);
  c.save();
  // Caméra : secousse amortie + zoom sur impact
  const shake = since < .35 ? 28*(1-since/.35) : 0;
  const zoom = 1.35 + (since < .4 ? .12*(1-since/.4) : 0) + t*.006;
  c.translate(W/2 + (rnd()-.5)*shake*2, ground*.75 + (rnd()-.5)*shake*2); c.scale(zoom,zoom); c.translate(-W/2, -ground*.75);
  c.fillStyle = '#ffd9a8'; c.beginPath(); c.arc(W*.5, H*.33, 190, 0, 7); c.fill();
  c.fillStyle = '#0b0410'; c.fillRect(-200, ground+20, W+400, H);

  for (const f of fighters) {
    const s = sample(f.keys, animT), j = solve(s, f.face, ground);
    stepChain(f.scarf, j.neck, -f.face*1.6);
    // Image rémanente uniquement quand le personnage bouge vite
    const prev = sample(f.keys, Math.max(0, animT - 3/fps)), pj = solve(prev, f.face, ground);
    const speed = Math.hypot(j.aF[2].x-pj.aF[2].x, j.aF[2].y-pj.aF[2].y)
                + Math.hypot(j.lF[2].x-pj.lF[2].x, j.lF[2].y-pj.lF[2].y);
    if (speed > 90) {
      c.save(); c.globalAlpha = .35; c.strokeStyle = f.rim; c.lineCap = 'round'; c.lineWidth = 34;
      for (const k of ['aF','lF']) { c.beginPath(); c.moveTo(pj[k][2].x, pj[k][2].y);
        c.quadraticCurveTo(j[k][1].x, j[k][1].y, j[k][2].x, j[k][2].y); c.stroke(); }
      c.restore();
    }
    drawFighter(c, j, f, '#07030c', f.rim);
  }

  c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = '#ffd27a'; c.lineCap = 'round';
  for (const p of parts) if (p.life > 0) {
    c.lineWidth = 6*p.life; c.beginPath(); c.moveTo(p.x,p.y); c.lineTo(p.x-p.vx*1.6, p.y-p.vy*1.6); c.stroke();
    p.x += p.vx; p.y += p.vy; p.vx *= .9; p.vy = p.vy*.9 + .8; p.life -= .06;
  }
  if (last && since < .3) {                        // onde de choc
    c.lineWidth = 22*(1-since/.3); c.beginPath(); c.arc(last.x, ground+last.dy, 40+since*900, 0, 7); c.stroke();
  }
  c.restore(); c.restore();
  if (last && since < 2/fps) { c.fillStyle = 'rgba(255,255,255,.75)'; c.fillRect(0,0,W,H); } // flash

  const data = c.getImageData(0,0,W,H).data;
  if (!ff.stdin.write(Buffer.from(data.buffer))) await new Promise(r => ff.stdin.once('drain', r));
}
ff.stdin.end();
await new Promise((ok, ko) => ff.on('close', code => code ? ko(new Error('ffmpeg '+code)) : ok()));
console.log('OK ->', out);
