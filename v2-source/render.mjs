import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { createCanvas } from '@napi-rs/canvas';
import { renderVideo } from './src/renderer.mjs';
import { checkVideo } from './src/qualityChecker.mjs';

const scene = JSON.parse(readFileSync(process.argv[2] ?? 'scenes/episode01.json', 'utf8'));
mkdirSync('out', { recursive: true });
const out = `out/${scene.id}.mp4`;
const picks = Array.from({ length: 18 }, (_, i) => Math.round((i + .5)*scene.duration*scene.fps/18));
const extra = (scene.sheetTimes ?? []).map(t => Math.round(t*scene.fps));
const wanted = new Set(extra.length ? extra : picks);
const cells = [];
const t0 = Date.now();
await renderVideo(scene, out, (n, r) => {
  if (!wanted.has(n)) return;
  const cv = createCanvas(360, 640); cv.getContext('2d').drawImage(r.canvas, 0, 0, 360, 640);
  cells.push({ n, cv });
});
const cols = 6, sheet = createCanvas(cols*360, Math.ceil(cells.length/cols)*640), s = sheet.getContext('2d');
cells.forEach(({ n, cv }, i) => {
  const x = i%cols*360, y = Math.floor(i/cols)*640; s.drawImage(cv, x, y);
  s.fillStyle = '#000b'; s.fillRect(x, y+604, 130, 36); s.fillStyle = '#fff'; s.font = 'bold 22px sans-serif'; s.fillText(`${(n/scene.fps).toFixed(2)} s`, x+10, y+630);
});
writeFileSync(`out/${scene.id}-planche.jpg`, sheet.toBuffer('image/jpeg'));
const rep = checkVideo(out, scene);
writeFileSync(`out/${scene.id}-controle.json`, JSON.stringify(rep, null, 2));
console.log(JSON.stringify(rep.checks), `\n${rep.ok ? 'CONTROLE OK' : 'CONTROLE ECHOUE'} - ${((Date.now()-t0)/1000).toFixed(0)} s`);
if (!rep.ok) process.exit(1);
