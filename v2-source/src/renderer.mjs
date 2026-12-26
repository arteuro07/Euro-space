// Assemble chaque image : décor, caméra, effets, personnages, post-traitement, puis FFmpeg.
import { createCanvas } from '@napi-rs/canvas';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { compile, faceAt } from './choreographer.mjs';
import { onTwos, sampleTrack } from './animationController.mjs';
import { solveSkeleton } from './rigging.mjs';
import { CHARACTERS, Fighter } from './characterFactory.mjs';
import { createStage, drawStage, drawForeground } from './stageFactory.mjs';
import * as fx from './effectsEngine.mjs';
import { synthesize, writeWav } from './audioEngine.mjs';

export function createRenderer(scene) {
  const { width: W = 1080, height: H = 1920, fps = 24, seed = 1 } = scene;
  const { fighters: tracks, events } = compile(scene);
  const canvas = createCanvas(W, H), c = canvas.getContext('2d');
  const layer = createCanvas(W, H), lc = layer.getContext('2d');
  const bloom = createCanvas(W/6, H/6), bc = bloom.getContext('2d');
  const stage = createStage(W, H, fx.mulberry(seed));
  const actors = Object.fromEntries(Object.entries(scene.fighters).map(([id, f]) => [id, new Fighter(id, CHARACTERS[f.character ?? id])]));
  let cam = null;

  const stateAt = (id, t) => {
    const tr = tracks[id], s = sampleTrack(tr.keys, t);
    const sk = solveSkeleton(s.pose, { x: s.x, y: s.y, rot: s.rot, face: faceAt(tr, t) });
    return { s, sk };
  };
  function camera(t, states) {
    const cue = (scene.camera ?? []).find(q => t >= q.t && t < q.t + q.dur);
    const vis = Object.values(states).filter(v => !v.s.hidden);
    const xs = vis.flatMap(v => [v.sk.hip, v.sk.headC, v.sk.armF.c, v.sk.legF.c, v.sk.legB.c].flatMap(q => [q.x - 112, q.x + 112]));
    const top = Math.min(...vis.map(v => v.sk.headC.y)) - 140;
    let x = (Math.min(...xs) + Math.max(...xs))/2, zoom = Math.min(1.62, Math.max(.55, (W-30)/(Math.max(...xs) - Math.min(...xs))));
    let gy = Math.min(0, top + 760/zoom), cut = false;
    if (cue) {
      const u = (t - cue.t)/cue.dur, v = states[cue.focus];
      zoom = cue.zoom*(1 + u*.09); x = v.sk.headC.x + v.sk.face*14;
      gy = v.sk.headC.y + (H*.66 - H*(cue.y ?? .46))/zoom;
      cut = true;
    }
    if (!cam || cut || cam.cut) cam = { x, zoom, gy, cut };
    else { cam.x += (x - cam.x)*.34; cam.zoom += (zoom - cam.zoom)*(zoom < cam.zoom ? .45 : .14); cam.gy += (gy - cam.gy)*.2; cam.cut = false; }
    // garde-fou : hors gros plan, personne ne sort du cadre malgré le lissage
    if (!cut) {
      const lo = Math.min(...xs), hi = Math.max(...xs);
      cam.zoom = Math.min(cam.zoom, (W-30)/(hi - lo));
      const half = (W/2 - 15)/cam.zoom;
      cam.x = Math.min(Math.max(cam.x, hi - half), lo + half);
    }
    // secousse + coup de zoom
    let shake = 0, punch = 0;
    for (const e of events) {
      const age = t - e.t;
      if (age < 0 || age > .5) continue;
      if (['impact','slam','explosion'].includes(e.type)) {
        shake = Math.max(shake, 17*(e.power ?? 3)*(1 - age/.5)**2);
        if (e.type === 'impact') punch = Math.max(punch, .05*e.power*(1 - age/.5));
      }
    }
    const r = fx.mulberry(Math.round(t*fps)*31 + 7);
    return { x: cam.x, gy: cam.gy, zoom: cam.zoom*(1+punch), sx: (r()-.5)*2*shake, sy: (r()-.5)*2*shake, closeup: cut };
  }

  // Les chaînes (cheveux, tissus) ont une mémoire : les images doivent être demandées dans l'ordre.
  function frame(n) {
    const t = n/fps, tp = onTwos(t); // personnages sur deux, caméra et effets à fps plein
    const states = {};
    for (const id in tracks) { states[id] = stateAt(id, tp); actors[id].simulate(states[id].sk); }
    const view = camera(t, states);
    const ctx = { skeleton: id => states[id].sk, auraOf: id => actors[id].C.aura };
    const world = g => { g.setTransform(1,0,0,1,0,0); g.translate(W/2 + view.sx, H*.66 + view.sy); g.scale(view.zoom, view.zoom); g.translate(-view.x, -view.gy); };
    const toScreen = p => ({ x: W/2 + view.sx + (p.x - view.x)*view.zoom, y: H*.66 + view.sy + (p.y - view.gy)*view.zoom });

    c.setTransform(1,0,0,1,0,0);
    drawStage(c, stage, view, W, H, t);
    const charging = events.filter(e => (e.type === 'charge' && t >= e.t && t < e.t + e.dur) || (e.type === 'aura' && t >= e.t && t < e.t + e.dur));
    if (charging.length) { c.fillStyle = 'rgba(5,0,18,.42)'; c.fillRect(0, 0, W, H); }
    const lastHit = [...events].reverse().find(e => e.type === 'impact' && t >= e.t && t - e.t < .25);
    if (lastHit) { const p = toScreen(lastHit.at); fx.speedLines(c, W, H, p.x, p.y, lastHit.power/2.4, Math.round(t*fps)); }

    world(c);
    fx.drawBackFx(c, events, t, ctx);
    for (const id in tracks) {
      const { s, sk } = states[id], C = actors[id].C;
      if (s.hidden) continue;
      // ombre portée
      c.fillStyle = 'rgba(0,0,0,.42)'; c.beginPath(); c.ellipse(sk.hip.x, 8, 150*(1 + Math.min(0, sk.legF.c.y + 14)/900), 22, 0, 0, 7); c.fill();
      for (const e of charging) if (e.by === id) fx.aura(c, sk, C.aura, t, .7 + .45*e.power*Math.min(1, (t-e.t)*2.5));
      lc.setTransform(1,0,0,1,0,0); lc.clearRect(0, 0, W, H); world(lc);
      actors[id].draw(lc, sk, s.pose, t);
      // flou de mouvement : copies décalées selon la vitesse réelle du bassin
      const before = stateAt(id, Math.max(0, tp - 1/12)).sk;
      const vx = (sk.hip.x - before.hip.x)*view.zoom, vy = (sk.hip.y - before.hip.y)*view.zoom;
      c.save(); c.setTransform(1,0,0,1,0,0);
      if (Math.hypot(vx, vy) > 70 && !view.closeup) for (let k = 3; k >= 1; k--) { c.globalAlpha = .07*(4-k); c.drawImage(layer, -vx*k*.28, -vy*k*.28); }
      c.globalAlpha = 1; c.shadowColor = C.aura; c.shadowBlur = 16; c.drawImage(layer, 0, 0);
      c.restore();
    }
    // smears et traînées : trajectoire réelle du membre, échantillonnée entre deux poses
    for (const e of events) if (e.type === 'swing' && t >= e.t && t < e.t + e.dur) {
      const path = [];
      for (let i = 0; i <= 10; i++) {
        const tt = e.t - 1/12 + (Math.min(t, e.t + 1/12) - (e.t - 1/12))*i/10;
        path.push(stateAt(e.by, Math.max(0, tt)).sk[e.limb].c);
      }
      fx.smear(c, e.blade || e.limb.startsWith("leg") ? path : path.slice(5), e.blade ? '#8b3dff' : actors[e.by].C.aura, e.blade ? 54 : 11 + 5*e.power);
    }
    // Lame du Vide
    for (const e of events) if (e.type === 'swing' && e.blade && t >= e.t - .42 && t < e.t + .6) {
      const { sk } = states[e.by], a = sk.armF.b, h = sk.armF.c, l = Math.hypot(h.x-a.x, h.y-a.y) || 1;
      const tip = { x: h.x + (h.x-a.x)/l*230, y: Math.min(-4, h.y + (h.y-a.y)/l*230) };
      c.save(); c.shadowColor = '#a55cff'; c.shadowBlur = 40;
      const blade = [{ x: h.x, y: h.y - 16 }, { x: (h.x+tip.x)/2, y: (h.y+tip.y)/2 - 24 }, tip, { x: (h.x+tip.x)/2, y: (h.y+tip.y)/2 + 8 }, { x: h.x, y: h.y + 14 }];
      c.fillStyle = '#10021f'; c.beginPath(); blade.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.closePath(); c.fill();
      c.strokeStyle = '#d9b8ff'; c.lineWidth = 6; c.stroke(); c.restore();
    }
    fx.drawFrontFx(c, events, t, ctx);

    c.setTransform(1,0,0,1,0,0);
    drawForeground(c, view, W, H, t);
    // halo lumineux (réduction puis agrandissement)
    bc.clearRect(0, 0, W/6, H/6); bc.drawImage(canvas, 0, 0, W/6, H/6);
    c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .17; c.drawImage(bloom, 0, 0, W, H); c.restore();
    // image d'impact (noir et blanc inversé) sur les coups les plus forts, puis flash
    const strong = events.find(e => e.type === 'impact' && e.power >= 2.2 && t >= e.t && t - e.t < 2/fps);
    if (strong && t - strong.t < 1/fps) {
      c.save(); c.globalCompositeOperation = 'saturation'; c.fillStyle = '#808080'; c.fillRect(0, 0, W, H);
      c.globalCompositeOperation = 'difference'; c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H); c.restore();
    } else if (strong) { c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(0, 0, W, H); }
    captions(t);
    return { canvas, states, view, toScreen };
  }
  function captions(t) {
    for (const q of scene.captions ?? []) {
      if (t < q.t || t >= q.t + q.dur) continue;
      const a = Math.min(1, (t - q.t)*5, (q.t + q.dur - t)*5);
      c.save(); c.globalAlpha = a; c.textAlign = 'center'; c.font = `bold ${q.size ?? 76}px sans-serif`;
      c.lineWidth = 14; c.lineJoin = 'round'; c.strokeStyle = '#0b0712'; c.fillStyle = q.color ?? '#ffffff';
      c.strokeText(q.text, W/2, H*(q.y ?? .14)); c.fillText(q.text, W/2, H*(q.y ?? .14)); c.restore();
    }
  }
  return { frame, events, tracks, actors, stateAt, W, H, fps, total: Math.round(scene.duration*fps) };
}

export async function renderVideo(scene, out, onFrame) {
  const r = createRenderer(scene), wav = out.replace(/\.mp4$/, '.wav');
  writeWav(wav, synthesize(r.events, scene.duration));
  const ff = spawn('ffmpeg', ['-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgba','-s',`${r.W}x${r.H}`,'-r',String(r.fps),'-i','-',
    '-i', wav, '-af','loudnorm=I=-15:TP=-1.5','-ar','44100', '-c:v','libx264','-preset','medium','-crf','19','-pix_fmt','yuv420p',
    '-c:a','aac','-b:a','160k','-t',String(scene.duration),'-movflags','+faststart', out], { stdio: ['pipe','inherit','inherit'] });
  const closed = once(ff, 'close');
  for (let n = 0; n < r.total; n++) {
    const res = r.frame(n); onFrame?.(n, res);
    const data = res.canvas.getContext('2d').getImageData(0, 0, r.W, r.H).data;
    if (!ff.stdin.write(Buffer.from(data.buffer))) await once(ff.stdin, 'drain');
  }
  ff.stdin.end();
  const [code] = await closed;
  if (code) throw new Error('ffmpeg a échoué : ' + code);
  return r;
}
