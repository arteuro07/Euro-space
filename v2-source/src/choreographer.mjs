// Transforme les actions du JSON en pistes de poses + événements (impacts, effets, sons).
import { POSE_FPS, sampleTrack } from './animationController.mjs';
import { solveSkeleton } from './rigging.mjs';

const snap = t => Math.round(t * POSE_FPS) / POSE_FPS;
const tw = n => n / POSE_FPS;

export const STRIKES = {
  jab:       { ant: 'antJab',   pose: 'jab',       limb: 'armF', prep: 3, snap: 1, power: 1 },
  cross:     { ant: 'antCross', pose: 'cross',     limb: 'armB', prep: 3, snap: 1, power: 1.3 },
  uppercut:  { ant: 'antUpper', pose: 'upper',     limb: 'armF', prep: 4, snap: 1, power: 2, gap: -10 },
  frontKick: { ant: 'antKick',  pose: 'frontKick', limb: 'legF', prep: 3, snap: 1, power: 1.6 },
  roundhouse:{ ant: 'antRound', pose: 'round',     limb: 'legF', prep: 4, snap: 2, power: 2.2 },
  voidBlade: { ant: 'antSlash', pose: 'slash',     limb: 'armF', prep: 5, snap: 1, power: 2.4 },
  airKick:   { ant: 'air',      pose: 'airKick',   limb: 'legF', prep: 4, snap: 2, power: 2.4, air: -150 },
  throw:     { ant: 'throwGrab',pose: 'throwToss', limb: 'armF', prep: 4, snap: 3, power: 2 },
};
export const MOVES = [...Object.keys(STRIKES), 'guard','idle','walk','run','dash','blackStep','jump','charge','blast','getup'];
export const RESULTS = ['hit', 'blocked', 'dodged', 'launched'];

export function compile(scene) {
  const fighters = {}, events = [];
  for (const [id, f] of Object.entries(scene.fighters))
    fighters[id] = { id, face: f.face, x: f.x, free: 0, keys: [{ t: 0, pose: f.pose ?? 'idle', x: f.x, y: 0, rot: 0 }] };

  const key = (f, t, pose, x = f.x, extra = {}) => {
    t = snap(t);
    const prev = f.keys[f.keys.length-1];
    if (t < prev.t) throw new Error(`${f.id}: clé à ${t.toFixed(2)}s avant ${prev.t.toFixed(2)}s (actions qui se chevauchent)`);
    if (t === prev.t && f.keys.length > 1) f.keys.pop();
    f.keys.push({ t, pose, x, y: 0, rot: 0, ...extra }); f.x = x; f.free = t;
  };
  const last = f => f.keys[f.keys.length-1];
  // Enchaînement : une nouvelle action annule la récupération encore en cours (clés rec)
  const cancel = (f, t) => {
    while (f.keys.length > 1 && last(f).rec && last(f).t >= snap(t)) f.keys.pop();
    f.x = last(f).x;
  };
  const hold = (f, t) => { const k = last(f); if (snap(t) > k.t) key(f, t, k.pose, k.x, { y: k.y, rot: k.rot }); };
  const skeletonAt = (f, t) => {
    const s = sampleTrack(f.keys, t);
    return solveSkeleton(s.pose, { x: s.x, y: s.y, rot: s.rot, face: f.face });
  };

  for (const a of [...scene.actions].sort((p, q) => p.t - q.t)) {
    const me = fighters[a.by];
    if (!me) throw new Error(`combattant inconnu : ${a.by}`);
    if (!MOVES.includes(a.move)) throw new Error(`mouvement inconnu : ${a.move}`);
    const other = Object.values(fighters).find(f => f !== me);
    const T = snap(a.t), dur = a.dur ?? 1;

    if (a.move === 'guard' || a.move === 'idle') { hold(me, T); key(me, T + tw(3), a.move, me.x); }
    else if (a.move === 'walk' || a.move === 'run') {
      const cyc = a.move === 'walk' ? ['walkA','walkB','walkC','walkD'] : ['runA','runB','runC','runB'];
      hold(me, T);
      const from = me.x, to = a.to, step = a.move === 'walk' ? 3 : 2, n = Math.max(2, Math.round(dur*POSE_FPS/step));
      for (let i = 1; i <= n; i++) key(me, T + tw(i*step), cyc[(i-1)%4], from + (to-from)*i/n, { ease: 'linear' });
      key(me, T + tw(n*step + 3), 'guard', to);
    }
    else if (a.move === 'dash') {
      hold(me, T); key(me, T + tw(2), 'dash', me.x - me.face*20);
      const to = a.to; key(me, T + tw(5), 'dash', to, { ease: 'in' });
      events.push({ type: 'dash', t: T + tw(2), dur: tw(3), by: a.by });
      key(me, T + tw(9), 'guard', to, { ease: 'out' });
    }
    else if (a.move === 'blackStep') {
      hold(me, T); key(me, T + tw(2), 'dash', me.x, { hidden: true });
      events.push({ type: 'vanish', t: T + tw(2), x: me.x, by: a.by });
      me.face = a.face ?? me.face;
      key(me, T + tw(5), 'dash', a.to);
      events.push({ type: 'vanish', t: T + tw(5), x: a.to, by: a.by });
      key(me, T + tw(8), 'guard', a.to, { ease: 'out' });
    }
    else if (a.move === 'jump') {
      hold(me, T); key(me, T + tw(2), 'antUpper');
      key(me, T + tw(6), 'air', a.to ?? me.x, { y: -(a.height ?? 200), ease: 'out' });
      key(me, T + tw(11), 'guard', a.to ?? me.x, { ease: 'in' });
    }
    else if (a.move === 'charge') {
      hold(me, T); key(me, T + tw(3), 'guard'); key(me, T + tw(6), 'charge', me.x, { ease: 'back' });
      hold(me, T + dur);
      events.push({ type: 'charge', t: T + tw(4), dur: dur - tw(4), by: a.by, power: a.power ?? 1 });
    }
    else if (a.move === 'getup') {
      hold(me, T); key(me, T + tw(5), 'kneel'); key(me, T + tw(11), 'guard', me.x, { ease: 'back' });
    }
    else if (a.move === 'blast') {
      hold(me, T); key(me, T + tw(5), 'antBlast'); hold(me, T + tw(9));
      const fire = T + tw(10); key(me, fire, 'blast', me.x, { ease: 'in' });
      const travel = tw(5), hitT = snap(fire + travel);
      const sk = skeletonAt(me, fire);
      const from = { x: sk.armF.c.x + me.face*30, y: sk.armF.c.y };
      const to = { x: other.x - other.face*(-20), y: from.y };
      events.push({ type: 'charge', t: T + tw(3), dur: tw(7), by: a.by, power: .7 });
      events.push({ type: 'projectile', t: fire, dur: travel, from, to, by: a.by });
      events.push({ type: 'explosion', t: hitT, at: to });
      events.push({ type: 'impact', t: hitT, at: to, power: 3, result: a.result, attacker: a.by });
      react(other, hitT, a.result ?? 'launched', 3, other.x);
      hold(me, hitT + tw(5)); key(me, hitT + tw(10), 'guard', me.x, { ease: 'back' });
    }
    else {
      const S = STRIKES[a.move], result = a.result ?? 'hit';
      if (!RESULTS.includes(result)) throw new Error(`résultat inconnu : ${result}`);
      const start = T - tw(S.prep + S.snap);
      cancel(me, start); cancel(other, T - tw(3));
      hold(me, Math.max(last(me).t, start - tw(2)));
      // Portée réelle mesurée sur le squelette : garantit le contact
      const probe = solveSkeleton(sampleTrack([{ t: 0, pose: S.pose, x: 0 }], 0).pose, { x: 0, y: S.air ?? 0, face: me.face });
      const reach = Math.abs(probe[S.limb].c.x) + (S.gap ?? 34);
      const atX = other.x - me.face*reach;
      const antX = atX - me.face*55;
      key(me, T - tw(S.snap), S.ant, antX, { y: S.air ?? 0, ease: 'out' });
      key(me, T, S.pose, atX, { y: S.air ?? 0, ease: 'in' });
      const stop = tw(Math.round(1 + S.power));          // hit-stop
      hold(me, T + stop);
      const c = skeletonAt(me, T)[S.limb].c;
      const at = { x: c.x + me.face*24, y: c.y };
      if (result !== 'dodged') events.push({ type: 'impact', t: T, at, power: S.power, result, attacker: a.by, limb: S.limb, stop });
      events.push({ type: 'swing', t: T - tw(S.snap), dur: tw(S.snap) + .09, by: a.by, limb: S.limb, blade: a.move === 'voidBlade', power: S.power });
      react(other, T, result, S.power, other.x);
      key(me, T + stop + tw(3), S.pose, atX, { y: (S.air ?? 0)*.7, rec: true });
      key(me, T + stop + tw(7), 'guard', atX - me.face*25, { ease: 'back', rec: true });
    }
  }

  function react(f, T, result, power, x) {
    const back = -f.face, stop = tw(Math.round(1 + power));
    if (result === 'dodged') {
      hold(f, Math.max(last(f).t, T - tw(5)));
      key(f, T - tw(2), 'dodge', x + back*40, { ease: 'out' }); hold(f, T + tw(2));
      key(f, T + tw(6), 'guard', x + back*40, { ease: 'back', rec: true });
      return;
    }
    hold(f, Math.max(last(f).t, T - tw(3)));
    if (result === 'blocked') {
      key(f, T - tw(1), 'block', x, { ease: 'out' }); hold(f, T + stop);
      key(f, T + stop + tw(4), 'block', x + back*45*power, { ease: 'out', rec: true });
      key(f, T + stop + tw(7), 'guard', f.x, { rec: true });
      events.push({ type: 'skid', t: T + stop, dur: tw(4), by: f.id });
      return;
    }
    const k = last(f);
    if (snap(T - tw(1)) > k.t) hold(f, T - tw(1));
    key(f, T, 'hit', x + back*14, { ease: 'out' }); hold(f, T + stop);
    if (result === 'launched') {
      const end = x + back*95*Math.min(power, 2.4);
      key(f, T + stop + tw(4), 'fall', x + back*55*power, { y: -190, rot: -38, ease: 'out' });
      key(f, T + stop + tw(9), 'fall', end, { y: -20, rot: -62, ease: 'in' });
      key(f, T + stop + tw(11), 'down', end, { ease: 'out' });
      events.push({ type: 'slam', t: T + stop + tw(10), at: { x: end, y: 0 }, power });
    } else {
      key(f, T + stop + tw(4), 'hit', x + back*75*power, { ease: 'out', rec: true });
      events.push({ type: 'skid', t: T + stop, dur: tw(5), by: f.id });
      key(f, T + stop + tw(10), 'guard', f.x, { rec: true });
    }
  }
  for (const f of Object.values(fighters)) { hold(f, scene.duration); f.initialFace = scene.fighters[f.id].face; }
  // Orientation dans le temps (le Black Step peut retourner un personnage)
  for (const f of Object.values(fighters)) {
    let face = f.initialFace; f.faces = [{ t: 0, face }];
    for (const a of [...scene.actions].sort((p, q) => p.t - q.t))
      if (a.by === f.id && a.move === 'blackStep' && a.face) f.faces.push({ t: snap(a.t) + tw(3), face: a.face });
  }
  events.sort((a, b) => a.t - b.t);
  return { fighters, events };
}
export const faceAt = (f, t) => f.faces.reduce((v, k) => k.t <= t + 1e-6 ? k.face : v, f.faces[0].face);
