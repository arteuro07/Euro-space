// Personnages en pièces vectorielles attachées aux pivots du squelette.
import { cel, limb, smooth, stroke, ribbon, fill, INK } from './shapes.mjs';

const SKIN = ['#7a3f3a', '#b5705a', '#eeb38f', '#ffd9bd'];
export const CHARACTERS = {
  kael: {
    name: 'Kael Varen', skin: SKIN, hair: ['#090610', '#1b1430', '#34285a', '#8f74d8'],
    coat: ['#0c0a18', '#1a1634', '#2d2758', '#8067c9'], pants: ['#0b0a12', '#17151f', '#29262f', '#56506a'],
    trim: ['#2b0f5c', '#4a1d98', '#7c3aed', '#c4a4ff'], boot: ['#0d0807', '#211512', '#3a2620', '#7a5747'],
    iris: '#a55cff', aura: '#8b3dff', style: 'coat',
    // mèches : [angle d'attache en degrés, direction de repos en degrés, longueur, largeur]
    strands: [[-100,205,88,19,0],[-70,195,100,21,0],[-135,188,92,20,0],[-165,155,100,19,0],[170,120,104,17,0],
      [-92,182,66,15,1],[-72,196,54,13,1],[-115,188,74,15,1],[-50,58,24,7,1],[-135,178,74,14,1]],
  },
  ravager: {
    name: 'Le Ravageur', skin: ['#4a2b33', '#7d4f50', '#b98272', '#dcae98'], hair: ['#4d4a55', '#8f8b99', '#d8d4de', '#ffffff'],
    coat: ['#23070b', '#4a0e15', '#7d1b22', '#d4515a'], pants: ['#100c0d', '#1f181a', '#352a2c', '#6b565a'],
    trim: ['#5a3608', '#96600f', '#d99b26', '#ffe08a'], boot: ['#0c0c10', '#1c1c24', '#34343f', '#77778a'],
    armor: ['#141019', '#2a2433', '#494057', '#9d90b5'],
    iris: '#ff3b30', aura: '#ff3b30', style: 'armor',
    strands: [[-105,192,140,20,0],[-135,172,165,22,0],[-160,145,170,20,0],[-80,200,104,18,0],[175,115,150,16,0],
      [-92,184,72,13,1],[-112,186,104,15,1],[-62,198,50,11,1]],
  },
};

const D = Math.PI/180;
const lerp = (a, b, u) => ({ x: a.x + (b.x-a.x)*u, y: a.y + (b.y-a.y)*u });
const angle = (a, b) => Math.atan2(b.y-a.y, b.x-a.x);

// Repère local d'une pièce : origine = pivot, x = devant, y = bas, rotation = inclinaison de l'os
function frame(origin, tilt, face) {
  const c = Math.cos(tilt), s = Math.sin(tilt);
  return (x, y) => ({ x: origin.x + face*x*c - y*s, y: origin.y + face*x*s + y*c });
}
export function headFrame(sk) {
  const tilt = angle(sk.headBase, sk.headC) + Math.PI/2;
  return frame(sk.headC, tilt, sk.face);
}

// Mèche : racine resserrée, ventre large, pointe fine
export function lock(pts, w) {
  const L = [], R = [], k = [.45, 1, .82, .48, .04];
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i-1)], b = pts[Math.min(pts.length-1, i+1)];
    const l = Math.hypot(b.x-a.x, b.y-a.y) || 1, nx = -(b.y-a.y)/l*w*k[i], ny = (b.x-a.x)/l*w*k[i];
    L.push({ x: p.x+nx, y: p.y+ny }); R.push({ x: p.x-nx, y: p.y-ny });
  });
  return [...L, ...R.reverse()];
}

// ---------- Mains : paume + 4 doigts à 2 phalanges + pouce ----------
export const HAND_SHAPES = {
  fist:    { curl: [[75,105],[80,110],[85,110],[90,105]], thumb: [35, 55] },
  open:    { curl: [[-12,-4],[0,4],[10,6],[22,8]], thumb: [-55, -10] },
  claw:    { curl: [[-20,65],[0,70],[18,70],[36,65]], thumb: [-50, 45] },
  blade:   { curl: [[0,2],[1,2],[2,2],[3,2]], thumb: [25, 20] },
  relaxed: { curl: [[12,30],[24,40],[34,46],[44,50]], thumb: [10, 25] },
};
export function handGeometry(wrist, dirA, shape, face) {
  const S = HAND_SHAPES[shape], f = frame(wrist, face === 1 ? dirA : dirA - Math.PI, 1);
  const F = (x, y) => f(face*x, y*face);
  const palm = smooth([F(-2,-13), F(18,-17), F(29,-12), F(31,8), F(20,17), F(-2,12)], 4);
  const joint = (p, deg, len) => ({ x: p.x + Math.cos(deg)*len, y: p.y + Math.sin(deg)*len });
  const fingers = S.curl.map(([k1, k2], i) => {
    const base = F(28, -13 + i*8.4), a1 = dirA + face*k1*D, a2 = a1 + face*k2*D;
    const mid = joint(base, a1, i === 3 ? 13 : 17);
    return [base, mid, joint(mid, a2, i === 3 ? 11 : 14)];
  });
  const fist = smooth([F(0,-15), F(26,-20), F(39,-13), F(42,4), F(37,19), F(18,21), F(0,14)], 4);
  const knuckles = [-9, 1, 11].map(y => [F(40, y), F(27, y+1), F(22, y-2)]);
  const tb = shape === 'fist' ? F(10, -13) : F(6, -12), t1 = joint(tb, dirA + face*S.thumb[0]*D, 17);
  return { palm, fist, knuckles, fingers, thumb: [tb, t1, joint(t1, dirA + face*(S.thumb[0]+S.thumb[1])*D, 13)] };
}
function drawHand(c, wrist, elbow, shape, face, skin, glove) {
  const g = handGeometry(wrist, angle(elbow, wrist), shape, face);
  const seg = (pts, w) => { stroke(c, pts, INK, w+5); stroke(c, pts, skin[2], w); stroke(c, [pts[1], pts[2]], skin[1], w*.45); };
  const cuff = () => cel(c, limb(lerp(wrist, elbow, .12), lerp(wrist, g.fingers[1][0], .2), [[0,9,9],[1,10,10]]), glove, { depth: 6, line: 2, rim: 2 });
  if (shape === 'fist') {
    cel(c, g.fist, skin, { depth: 10, rim: 2.5, line: 3 });
    for (const l of g.knuckles) stroke(c, l, skin[0], 2.6);
    cuff(); seg(g.thumb, 9);
  } else {
    [...g.fingers].reverse().forEach(f => seg(f, 7.6));
    cel(c, g.palm, skin, { depth: 8, rim: 2, line: 2.6 });
    cuff(); seg(g.thumb, 8.6);
  }
}

// ---------- Jambes et bras ----------
function drawLeg(c, L, sk, C, tone) {
  const s = sk.face;
  cel(c, limb(L.a, L.b, [[0,31,33],[.3,31,32],[.75,23,24],[1,20,21]], s), tone(C.pants));
  cel(c, limb(L.b, L.c, [[0,20,21],[.25,20,27],[.6,17,21],[1,14,15]], s), tone(C.pants));
  const top = lerp(L.b, L.c, .42);
  cel(c, limb(top, L.c, [[0,22,27],[.35,19,23],[1,17,19]], s), tone(C.boot), { depth: 12 });
  stroke(c, [lerp(top, L.c, .08), lerp(top, L.c, .2)], tone(C.trim)[2], 34);
  const flat = Math.min(1, Math.max(0, (L.c.y + 80)/66));
  const shin = angle(L.b, L.c), tilt = (shin - Math.PI/2) * (1-flat) * .8;
  const f = frame(L.c, tilt, s);
  cel(c, smooth([f(-19,-12), f(10,-12), f(26,-5), f(48,2), f(52,13), f(20,15), f(-18,14), f(-23,2)], 4), tone(C.boot), { depth: 9 });
  stroke(c, [f(-19,11), f(50,11)], INK, 5);
  if (C.style === 'armor') cel(c, smooth([lerp(L.b,L.c,-.12), frame(L.b,0,s)(30,8), lerp(L.b,L.c,.34), frame(L.b,0,s)(-4,22)], 4), tone(C.armor), { depth: 9 });
}
function drawArm(c, A, sk, C, tone, shape) {
  const s = -sk.face;
  cel(c, limb(A.a, A.b, [[0,25,25],[.35,23,27],[.8,17,18],[1,16,17]], s), tone(C.coat));
  cel(c, limb(A.b, A.c, [[0,16,17],[.3,20,18],[1,11,11]], s), tone(C.skin), { depth: 12 });
  cel(c, limb(lerp(A.b,A.c,.38), lerp(A.b,A.c,.9), [[0,21,20],[1,14,14]], s), tone(C.style === 'armor' ? C.armor : C.coat), { depth: 10 });
  for (const u of [.52, .66, .8]) stroke(c, [lerp(A.b,A.c,u), lerp(A.b,A.c,u+.045)], tone(C.trim)[2], 36 - u*16);
  drawHand(c, A.c, A.b, shape, sk.face, tone(C.skin), tone(C.boot));
}

// ---------- Torse ----------
function drawTorso(c, sk, C) {
  const s = sk.face;
  const low = frame(sk.hip, angle(sk.hip, sk.waist) + Math.PI/2, s);
  const hi = frame(sk.waist, angle(sk.waist, sk.neck) + Math.PI/2, s);
  cel(c, smooth([low(-34,-22), low(2,-32), low(34,-24), low(40,14), low(8,28), low(-32,20)], 5), C.pants);
  const chest = smooth([hi(-30,6), hi(-52,-52), hi(-40,-88), hi(-12,-100), hi(18,-98), hi(50,-72), hi(52,-44), hi(32,-14), hi(30,8), hi(0,14)], 5);
  cel(c, chest, C.coat, { depth: 24 });
  cel(c, smooth([low(-28,-24), low(30,-26), hi(28,4), hi(32,16), hi(-30,18), hi(-30,2)], 4), C.coat, { depth: 12 });
  if (C.style === 'coat') {
    cel(c, smooth([hi(12,-96), hi(30,-86), hi(22,-40), hi(14,4), hi(4,-42), hi(2,-90)], 4), C.pants, { depth: 8 });
    stroke(c, [hi(30,-88), hi(22,-40), hi(16,6)], C.trim[2], 7);
    stroke(c, [hi(2,-90), hi(4,-42), hi(12,4)], C.trim[1], 5);
    stroke(c, [hi(8,-94), hi(20,-66), hi(30,-92)], '#d8d2e8', 2.5);      // chaîne du pendentif
    cel(c, smooth([hi(20,-70), hi(27,-60), hi(20,-46), hi(13,-60)], 4), C.trim, { depth: 5, line: 2 });
  } else {
    cel(c, smooth([hi(-34,-84), hi(14,-96), hi(54,-68), hi(46,-32), hi(8,-22), hi(-36,-44)], 5), C.armor, { depth: 20 });
    stroke(c, [hi(12,-92), hi(16,-60), hi(10,-26)], C.trim[2], 6);
    stroke(c, [hi(-30,-52), hi(14,-44), hi(48,-52)], INK, 3.5);
    for (const y of [-12, 0]) cel(c, smooth([hi(-22,y-7), hi(30,y-9), hi(30,y+4), hi(-22,y+6)], 3), C.armor, { depth: 6, line: 2 });
  }
  cel(c, smooth([low(-34,-38), low(34,-42), low(38,-18), low(-36,-14)], 3), C.boot, { depth: 7 });
  cel(c, smooth([low(14,-42), low(30,-42), low(31,-17), low(15,-17)], 2), C.trim, { depth: 5, line: 2 });
}
function drawShoulder(c, sk, C) {
  const a = sk.armF.a, f = frame(a, angle(sk.armF.a, sk.armF.b) - Math.PI/2, sk.face);
  if (C.style === 'armor') {
    for (const [o, k] of [[24,.86],[8,.95],[-8,1.08]])
      cel(c, smooth([f(-34*k,o+6), f(-20*k,o-22), f(8,o-30), f(34*k,o-12), f(38*k,o+14), f(0,o+2)], 4), C.armor, { depth: 12 });
    cel(c, smooth([f(-22,-24), f(-36,-48), f(-4,-30)], 3), C.trim, { depth: 8 });
  } else {
    cel(c, smooth([f(-24,-8), f(0,-23), f(24,-8), f(27,30), f(0,22), f(-27,28)], 4), C.coat, { depth: 12 });
    stroke(c, [f(-25,26), f(0,20), f(26,28)], C.trim[2], 6);
  }
}

// ---------- Tête et visage ----------
export function drawHead(c, sk, C, expr, blink) {
  const h = headFrame(sk), skin = C.skin;
  cel(c, limb(sk.neck, sk.headC, [[0,19,19],[1,16,17]]), skin, { depth: 12 });
  cel(c, smooth([h(-44,-20), h(-30,-52), h(8,-58), h(36,-42), h(44,-12), h(43,4), h(49,15), h(40,20), h(41,31),
    h(33,47), h(16,54), h(-8,38), h(-30,24), h(-42,6)], 5), skin, { depth: 16, rim: 3 });
  // oreille
  cel(c, smooth([h(-22,-8), h(-10,-12), h(-7,4), h(-15,16), h(-22,8)], 4), skin, { depth: 6, line: 2, rim: 2 });
  stroke(c, [h(-17,-4), h(-13,2), h(-17,9)], skin[0], 2.5);
  // ombre de la frange sur le front
  fill(c, smooth([h(-18,-40), h(34,-38), h(42,-20), h(24,-24), h(14,-14), h(2,-26), h(-18,-18)], 4), skin[1]);
  const shout = expr === 'shout', pain = expr === 'pain', strain = expr === 'strain';
  const browTilt = shout || strain ? 7 : pain ? -6 : expr === 'focus' ? 4 : 0;
  const eye = (x, w) => {
    if (pain || blink) {
      stroke(c, [h(x-w,-3), h(x,pain ? 4 : 2), h(x+w,-4)], INK, 4.2);
    } else {
      const open = shout ? 1.15 : expr === 'smirk' || expr === 'focus' ? .78 : 1;
      const white = smooth([h(x-w,-2), h(x-w*.4,-10*open), h(x+w*.8,-9*open), h(x+w,-3), h(x+w*.5,7*open), h(x-w*.6,6*open)], 4);
      fill(c, white, '#fbf7ff');
      c.save(); c.beginPath(); white.forEach((p,i) => i ? c.lineTo(p.x,p.y) : c.moveTo(p.x,p.y)); c.clip();
      const ic = h(x+w*.24,-1);
      c.fillStyle = C.iris; c.beginPath(); c.ellipse(ic.x, ic.y, w*.5, 9.5, 0, 0, 7); c.fill();
      c.fillStyle = INK; c.beginPath(); c.ellipse(ic.x, ic.y, w*.19, shout ? 3.5 : 5, 0, 0, 7); c.fill();
      const glint = h(x+w*.04,-5); c.fillStyle = '#fff'; c.beginPath(); c.arc(glint.x, glint.y, 3, 0, 7); c.fill();
      c.restore();
      stroke(c, [h(x-w-3,0), h(x-w*.4,-11*open), h(x+w*.8,-10*open), h(x+w+2,-4)], INK, 4.6);
      stroke(c, [h(x-w*.4,8*open), h(x+w*.5,8*open)], skin[0], 2);
    }
    fill(c, smooth([h(x-w-3,-20+(-browTilt)), h(x+2,-21), h(x+w+4,-17+browTilt), h(x+w+2,-13+browTilt), h(x,-16)], 3), C.hair[0]);
  };
  eye(14, 11); eye(36, 6.5);
  stroke(c, [h(41,6), h(47,14), h(40,17)], skin[0], 2.6); // nez
  if (C.style === 'armor') {
    cel(c, smooth([h(-8,18), h(22,22), h(46,16), h(46,34), h(34,52), h(12,56), h(-10,38)], 4), C.armor, { depth: 12 });
    const g = shout ? 5 : 0;
    for (const y of [32, 41]) stroke(c, [h(14,y), h(26,y+3+g*(y>35)), h(40,y-1)], C.trim[2], 3);
    stroke(c, [h(30,-44), h(26,-22), h(30,14)], '#e8b4a8', 3); // cicatrice
  } else if (shout) {
    fill(c, smooth([h(20,27), h(32,25), h(40,26), h(36,40), h(25,42)], 4), INK);
    fill(c, smooth([h(23,28), h(37,27), h(36,31), h(24,32)], 2), '#fff');
    fill(c, smooth([h(25,37), h(34,35), h(32,40), h(27,40)], 3), '#c9485b');
  } else if (strain || pain) {
    const teeth = smooth([h(20,28), h(38,26), h(36,36), h(22,37)], 3);
    fill(c, teeth, '#fff'); stroke(c, [...teeth, teeth[0]], INK, 2.6); stroke(c, [h(21,32), h(37,31)], INK, 1.6);
  } else {
    stroke(c, expr === 'smirk' ? [h(22,33), h(31,33), h(40,27)] : [h(23,31), h(32,32), h(39,30)], INK, 3);
  }
  if (C.style === 'coat') stroke(c, [h(2,6), h(10,16)], '#8b3dff', 2.6); // marque du Vide
}

// ---------- Mouvement secondaire ----------
function chain(root, restDir, segs, len, state, stiff, wind, face) {
  if (!state.pts) state.pts = null;
  const rx = Math.cos(restDir), ry = Math.sin(restDir);
  const rest = i => ({ x: root.x + rx*len*i, y: root.y + ry*len*i });
  if (!state.pts) state.pts = Array.from({ length: segs+1 }, (_, i) => ({ ...rest(i), px: rest(i).x, py: rest(i).y }));
  const p = state.pts; p[0].x = root.x; p[0].y = root.y;
  for (let i = 1; i <= segs; i++) {
    const q = p[i], vx = (q.x-q.px)*.72, vy = (q.y-q.py)*.72, r = rest(i);
    q.px = q.x; q.py = q.y;
    q.x += vx + wind*face + (r.x-q.x)*stiff/i; q.y += vy + 1.5 + (r.y-q.y)*stiff/i;
    const a = p[i-1], d = Math.hypot(q.x-a.x, q.y-a.y) || 1;
    q.x = a.x + (q.x-a.x)/d*len; q.y = a.y + (q.y-a.y)/d*len;
    if (q.y > -4) q.y = -4;
  }
  return p;
}
export class Fighter {
  constructor(id, C) {
    this.id = id; this.C = C;
    this.strands = C.strands.map(() => ({})); this.tails = [{}, {}, {}]; this.last = null;
  }
  simulate(sk) {
    if (this.last && Math.hypot(sk.hip.x-this.last.x, sk.hip.y-this.last.y) > 210) { // téléportation : on repart à zéro
      this.strands.forEach(s => s.pts = null); this.tails.forEach(s => s.pts = null);
    }
    this.last = sk.hip;
    const h = headFrame(sk), face = sk.face;
    this.hair = this.C.strands.map(([att, dir, len, w, front], i) => {
      const root = h(Math.cos(att*D)*31 - 3, Math.sin(att*D)*35 - 8);
      const tip = h(Math.cos(att*D)*31 - 3 + Math.cos(dir*D)*40, Math.sin(att*D)*35 - 8 + Math.sin(dir*D)*40);
      return { pts: chain(root, angle(root, tip), 4, len/4, this.strands[i], .52, -1.3, face), w, front };
    });
    const down = face === 1 ? Math.PI*.60 : Math.PI*.40;
    this.cloth = [-30, -6, 20].map((x, i) =>
      chain({ x: sk.hip.x + face*x, y: sk.hip.y - 14 }, down, 5, this.C.style === 'armor' ? 38 : 33, this.tails[i], .05, -2.6, face));
  }
  draw(c, sk, pose, t) {
    const C = this.C, id = x => x, back = tone => [tone[0], tone[0], tone[1], tone[2]];
    const blink = ((t + (this.id === 'kael' ? 0 : 1.7)) % 3.1) < .1;
    const [a, b, d] = this.cloth;
    cel(c, smooth([...a, ...[...b].reverse()], 2), back(C.coat), { depth: 18 });
    for (const s of this.hair.filter(s => !s.front)) cel(c, lock(s.pts, s.w), C.hair, { depth: 10, line: 2.6, rim: 2.5 });
    drawArm(c, sk.armB, sk, C, back, pose.shapeB);
    drawLeg(c, sk.legB, sk, C, back);
    drawLeg(c, sk.legF, sk, C, id);
    drawTorso(c, sk, C);
    cel(c, smooth([...a.slice(0,4), ...[...b].slice(0,4).reverse()], 2), C.coat, { depth: 18 });
    stroke(c, a.slice(0,4), C.trim[2], 5);
    if (C.style === 'armor') { cel(c, ribbon(d, 17, 4), C.trim, { depth: 9 }); }
    drawHead(c, sk, C, pose.expr, blink);
    const h = headFrame(sk);
    cel(c, smooth([h(-46,-4), h(-44,-42), h(-14,-66), h(20,-66), h(42,-48), h(48,-28), h(28,-42), h(10,-38), h(-6,-44), h(-20,-22), h(-32,8)], 4), C.hair, { depth: 16, rim: 4 });
    if (C.style === 'armor') for (const [x, k] of [[-4,1], [28,.72]])
      cel(c, smooth([h(x-10,-52), h(x-16*k,-52-34*k), h(x+8,-52-62*k), h(x+2,-52-30*k), h(x+12,-50)], 4), C.trim, { depth: 9 });
    for (const s of this.hair.filter(s => s.front)) cel(c, lock(s.pts, s.w*.85), C.hair, { depth: 9, line: 2.4, rim: 2.5 });
    drawArm(c, sk.armF, sk, C, id, pose.shapeF);
    drawShoulder(c, sk, C);
    if (C.style === 'coat') // col montant
      cel(c, smooth([frame(sk.neck,0,sk.face)(-30,8), frame(sk.neck,0,sk.face)(-34,-30), frame(sk.neck,0,sk.face)(-6,2), frame(sk.neck,0,sk.face)(18,6)], 4), C.trim, { depth: 9 });
  }
}
