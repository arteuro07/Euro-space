// EURO ANIME STUDIO V3 — primitives de collision 2D déterministes.
// Repère écran : x vers la droite, y vers le bas. Aucune mutation des entrées.
const finitePoint = p => Number.isFinite(p?.x) && Number.isFinite(p?.y);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);

export function pointSegmentDistance(p,a,b) {
  if (![p,a,b].every(finitePoint)) throw new TypeError('points de collision invalides');
  const dx=b.x-a.x, dy=b.y-a.y, d2=dx*dx+dy*dy;
  if (d2 < 1e-12) return { distance: distance(p,a), point: {x:a.x,y:a.y}, t:0 };
  const t=clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/d2,0,1);
  const q={x:a.x+t*dx,y:a.y+t*dy};
  return {distance:distance(p,q),point:q,t};
}

export function capsuleOverlap(a0,a1,ra,b0,b1,rb) {
  if (![ra,rb].every(Number.isFinite) || ra<0 || rb<0) throw new RangeError('rayons invalides');
  // Distance minimale entre deux segments, avec cas dégénérés.
  const candidates=[
    pointSegmentDistance(a0,b0,b1).distance,
    pointSegmentDistance(a1,b0,b1).distance,
    pointSegmentDistance(b0,a0,a1).distance,
    pointSegmentDistance(b1,a0,a1).distance
  ];
  const orient=(p,q,r)=>(q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x);
  const cross=orient(a0,a1,b0)*orient(a0,a1,b1)<=0 && orient(b0,b1,a0)*orient(b0,b1,a1)<=0;
  const d=cross?0:Math.min(...candidates);
  return { hit:d<=ra+rb, distance:d, penetration:Math.max(0,ra+rb-d) };
}

export function hitboxAt(skeleton, limb, radius, owner, active=true) {
  if (!skeleton?.[limb] || !finitePoint(skeleton[limb].a) || !finitePoint(skeleton[limb].c))
    throw new TypeError('membre de squelette invalide');
  if (!Number.isFinite(radius) || radius<=0) throw new RangeError('rayon de hitbox invalide');
  return {owner,limb,a:{...skeleton[limb].a},b:{...skeleton[limb].c},radius,active:!!active};
}

export function testHit(attacker, defender) {
  if (!attacker?.active || !defender?.active || attacker.owner===defender.owner) return {hit:false,distance:Infinity,penetration:0};
  return capsuleOverlap(attacker.a,attacker.b,attacker.radius,defender.a,defender.b,defender.radius);
}

// Test conservateur de contact sur une trajectoire linéaire entre deux positions.
// Utile pour éviter qu'un poing rapide traverse une cible entre deux frames.
export function sweptPointHit(from,to,targetA,targetB,radius) {
  if (!Number.isFinite(radius) || radius<0) throw new RangeError('rayon invalide');
  const d=segmentSegmentDistance(from,to,targetA,targetB);
  return {hit:d<=radius,distance:d,penetration:Math.max(0,radius-d)};
}

export function segmentSegmentDistance(a,b,c,d) {
  if (![a,b,c,d].every(finitePoint)) throw new TypeError('points de collision invalides');
  const orient=(p,q,r)=>(q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x);
  if (orient(a,b,c)*orient(a,b,d)<=0 && orient(c,d,a)*orient(c,d,b)<=0) return 0;
  return Math.min(pointSegmentDistance(a,c,d).distance,pointSegmentDistance(b,c,d).distance,
    pointSegmentDistance(c,a,b).distance,pointSegmentDistance(d,a,b).distance);
}
