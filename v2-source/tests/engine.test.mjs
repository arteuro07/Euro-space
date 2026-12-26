import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createCanvas } from '@napi-rs/canvas';
import { solveIK } from '../src/inverseKinematics.mjs';
import { solveSkeleton, BONES, dist } from '../src/rigging.mjs';
import { POSES, sampleTrack, onTwos } from '../src/animationController.mjs';
import { compile, STRIKES, MOVES, faceAt } from '../src/choreographer.mjs';
import { CHARACTERS, Fighter, drawHead, handGeometry, HAND_SHAPES } from '../src/characterFactory.mjs';
import { createRenderer } from '../src/renderer.mjs';
import { synthesize, RATE } from '../src/audioEngine.mjs';

const scene = JSON.parse(readFileSync(new URL('../scenes/episode01.json', import.meta.url)));
const near = (a, b, eps = .01) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const hash = canvas => createHash('sha1').update(canvas.toBuffer('image/png')).digest('hex');
const state = (tr, t) => { const s = sampleTrack(tr.keys, t); return solveSkeleton(s.pose, { x: s.x, y: s.y, rot: s.rot, face: faceAt(tr, t) }); };

test('IK : cible atteignable, longueurs exactes, deux côtés de pliure', () => {
  for (const bend of [1, -1]) {
    const root = { x: 10, y: 20 }, target = { x: 110, y: 90 }, r = solveIK(root, target, 90, 80, bend);
    near(dist(root, r.joint), 90); near(dist(r.joint, r.end), 80); near(dist(r.end, target), 0); assert.ok(r.reached);
  }
  assert.ok(dist(solveIK({x:0,y:0}, {x:100,y:0}, 80, 80, 1).joint, solveIK({x:0,y:0}, {x:100,y:0}, 80, 80, -1).joint) > 50);
});
test('IK : cible hors de portée ou sur la racine sans NaN', () => {
  const far = solveIK({x:0,y:0}, {x:1000,y:0}, 90, 80);
  assert.equal(far.reached, false); near(far.end.x, 170, .01);
  for (const r of [solveIK({x:0,y:0}, {x:0,y:0}, 90, 80)]) assert.ok(Object.values(r.joint).every(Number.isFinite));
});
test('toutes les poses : os de longueur constante', () => {
  for (const [name, pose] of Object.entries(POSES)) for (const face of [1, -1]) {
    const s = solveSkeleton(pose, { x: 0, face, rot: 33 });
    for (const [limb, l1, l2] of [['armF', BONES.uArm, BONES.fArm], ['armB', BONES.uArm, BONES.fArm], ['legF', BONES.thigh, BONES.shin], ['legB', BONES.thigh, BONES.shin]]) {
      assert.ok(Math.abs(dist(s[limb].a, s[limb].b) - l1) < .01, `${name} ${limb}`);
      assert.ok(Math.abs(dist(s[limb].b, s[limb].c) - l2) < .01, `${name} ${limb}`);
    }
  }
});
test('animation sur deux : 12 poses par seconde', () => {
  assert.equal(new Set(Array.from({ length: 240 }, (_, n) => onTwos(n/24))).size, 120);
  assert.equal(onTwos(1/24), 0);
});
test('chorégraphie : chaque mouvement se compile', () => {
  for (const move of MOVES) {
    const sc = { duration: 6, fighters: { a: { face: 1, x: -200 }, b: { face: -1, x: 200 } }, actions: [{ t: 2, by: 'a', move, to: 0 }] };
    const { fighters } = compile(sc);
    for (let n = 0; n < 144; n++) assert.ok(Number.isFinite(state(fighters.a, n/24).headC.x), move);
  }
});
test('chorégraphie : erreurs explicites', () => {
  const base = { duration: 3, fighters: { a: { face: 1, x: 0 }, b: { face: -1, x: 200 } } };
  assert.throws(() => compile({ ...base, actions: [{ t: 1, by: 'a', move: 'inconnu' }] }), /mouvement inconnu/);
  assert.throws(() => compile({ ...base, actions: [{ t: 1, by: 'z', move: 'jab' }] }), /combattant inconnu/);
});
test('contacts : le membre qui frappe touche le point d\'impact', () => {
  const { fighters, events } = compile(scene);
  const hits = events.filter(e => e.type === 'impact' && e.limb);
  assert.ok(hits.length >= 5);
  for (const e of hits) {
    const atk = state(fighters[e.attacker], e.t), def = state(fighters[e.attacker === 'kael' ? 'ravager' : 'kael'], e.t);
    assert.ok(dist(atk[e.limb].c, e.at) < 40, `${e.t} membre loin de l'impact`);
    const gap = Math.min(...[def.headC, def.neck, def.waist, def.hip, def.armF.c, def.armB.c].map(p => dist(p, e.at)));
    assert.ok(gap < 175, `${e.t.toFixed(2)} défenseur à ${gap.toFixed(0)} px`);
  }
});
test('hit-stop : la pose reste figée après un impact', () => {
  const { fighters, events } = compile(scene);
  for (const e of events.filter(e => e.type === 'impact' && e.stop)) {
    const a = sampleTrack(fighters[e.attacker].keys, e.t), b = sampleTrack(fighters[e.attacker].keys, e.t + e.stop - 1/24);
    near(a.x, b.x); near(a.pose.handF[0], b.pose.handF[0]);
  }
});
test('mains : cinq doigts, chaque forme est distincte', () => {
  const seen = new Set();
  for (const shape of Object.keys(HAND_SHAPES)) {
    const g = handGeometry({x:0,y:0}, 0, shape, 1);
    assert.equal(g.fingers.length + 1, 5);
    seen.add(JSON.stringify([g.fingers, g.thumb]));
  }
  assert.equal(seen.size, Object.keys(HAND_SHAPES).length);
});
test('visages : les expressions et le clignement changent les pixels', () => {
  for (const id of Object.keys(CHARACTERS)) {
    const sk = solveSkeleton(POSES.idle, { x: 0, face: 1 });
    const img = (expr, blink) => { const cv = createCanvas(300, 300), c = cv.getContext('2d'); c.translate(150 - sk.headC.x, 150 - sk.headC.y); drawHead(c, sk, CHARACTERS[id], expr, blink); return hash(cv); };
    assert.equal(new Set([img('calm'), img('shout'), img('pain'), img('strain')]).size, 4, id);
    assert.notEqual(img('calm', false), img('calm', true));
  }
});
test('cheveux et tissus : mouvement secondaire réel et longueurs tenues', () => {
  const f = new Fighter('kael', CHARACTERS.kael);
  f.simulate(solveSkeleton(POSES.guard, { x: 0, face: 1 }));
  const before = f.hair[0].pts.at(-1).x;
  f.simulate(solveSkeleton(POSES.guard, { x: 80, face: 1 }));
  const after = f.hair[0].pts.at(-1).x;
  assert.ok(after - before > 1 && after - before < 79, `traîne attendue, obtenu ${after - before}`);
});
test('rendu : déterministe et effets visibles', () => {
  const small = { ...scene, duration: 4 };
  const run = sc => { const r = createRenderer(sc); let last; for (let n = 0; n <= 81; n++) last = r.frame(n); return hash(last.canvas); };
  assert.equal(run(small), run(small));
  assert.notEqual(run(small), run({ ...small, actions: small.actions.map(a => ({ ...a, result: a.result ? 'dodged' : undefined })) }));
});
test('audio : durée exacte et pics sur les impacts', () => {
  const { events } = compile(scene), buf = synthesize(events, scene.duration);
  assert.equal(buf.length, scene.duration*RATE);
  const rms = t => Math.sqrt(buf.slice(t*RATE | 0, (t + .1)*RATE | 0).reduce((s, v) => s + v*v, 0)/(RATE*.1));
  for (const e of events.filter(e => e.type === 'impact')) assert.ok(rms(e.t) > rms(.4)*2, `impact inaudible à ${e.t}`);
});
test('cadrage : hors gros plan, les deux têtes restent à l\'écran sur les 360 images', () => {
  const r = createRenderer(scene), bad = [];
  for (let n = 0; n < r.total; n++) {
    const f = r.frame(n);
    if (f.view.closeup) continue;
    for (const [id, v] of Object.entries(f.states)) {
      if (v.s.hidden) continue;
      const p = f.toScreen(v.sk.headC);
      if (p.x < 0 || p.x > r.W || p.y < 0 || p.y > r.H) bad.push(`${(n/r.fps).toFixed(2)}s ${id} ${p.x.toFixed(0)},${p.y.toFixed(0)}`);
    }
  }
  assert.deepEqual(bad, []);
});
