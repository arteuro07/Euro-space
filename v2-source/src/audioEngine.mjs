// Bande-son synthétisée (PCM 16 bits mono) : nappe, battement, souffles, impacts, énergie, explosions.
import { writeFileSync } from 'node:fs';
import { mulberry } from './effectsEngine.mjs';
export const RATE = 44100;

export function synthesize(events, duration) {
  const n = Math.round(duration*RATE), buf = new Float32Array(n), rnd = mulberry(99);
  const add = (t0, len, fn) => {
    const s = Math.max(0, Math.round(t0*RATE)), m = Math.round(len*RATE);
    for (let i = 0; i < m && s+i < n; i++) buf[s+i] += fn(i/RATE, i/m);
  };
  const TAU = 2*Math.PI;
  for (const [f, v] of [[55,.07], [82.5,.04], [110.3,.025]]) add(0, duration, t => v*Math.sin(TAU*f*t)*(.75 + .25*Math.sin(t*.9)));
  for (let t = 1.5; t < duration - 1; t += .5) add(t, .16, x => .22*Math.sin(TAU*(48*x + 40*Math.exp(-x*30)/30))*Math.exp(-x*24));
  const noise = (cut) => { let y = 0; return () => (y += cut*(rnd()*2-1 - y)); };
  for (const e of events) {
    if (e.type === 'swing') { const nz = noise(.16); add(e.t - .05, .25, (x, u) => nz()*1.3*Math.sin(Math.PI*u)**2); }
    if (e.type === 'impact') {
      const nz = noise(e.result === 'blocked' ? .75 : .3), p = Math.min(1.4, .6 + e.power*.25);
      add(e.t, .42, x => p*(.55*Math.sin(TAU*(52*x + 5*(1-Math.exp(-x*28))))*Math.exp(-x*11) + 1.1*nz()*Math.exp(-x*26)));
      if (e.result === 'blocked') add(e.t, .3, x => .2*Math.sin(TAU*1320*x)*Math.exp(-x*18));
    }
    if (e.type === 'charge') add(e.t, e.dur, (x, u) => .2*u*(Math.sin(TAU*(90*x + 190*x*u)) + .5*(rnd()*2-1)*u));
    if (e.type === 'projectile') { const nz = noise(.35); add(e.t, e.dur + .1, x => nz()*.9 + .2*Math.sin(TAU*(640*x - 700*x*x))); }
    if (e.type === 'explosion' || e.type === 'slam') {
      const nz = noise(.05), v = e.type === 'explosion' ? 1 : .6;
      add(e.t, 1.5, x => v*(3.4*nz() + .4*Math.sin(TAU*36*x))*Math.exp(-x*3.1));
    }
    if (e.type === 'vanish') add(e.t, .2, x => .25*Math.sin(TAU*(1500*x - 3200*x*x))*Math.exp(-x*14));
    if (e.type === 'dash') { const nz = noise(.3); add(e.t, .3, (x, u) => nz()*Math.sin(Math.PI*u)); }
  }
  return buf;
}
export function writeWav(path, samples) {
  const b = Buffer.alloc(44 + samples.length*2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + samples.length*2, 4); b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(RATE, 24);
  b.writeUInt32LE(RATE*2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(samples.length*2, 40);
  for (let i = 0; i < samples.length; i++) b.writeInt16LE(Math.round(Math.tanh(samples[i])*30000), 44 + i*2);
  writeFileSync(path, b);
}
