// Planche de contrôle : expressions du visage et formes de mains, rendues par les vraies fonctions.
import fs from 'node:fs';
import { createCanvas } from '@napi-rs/canvas';
import { CHARACTERS, Fighter, drawHead, HAND_SHAPES } from './src/characterFactory.mjs';
import { solveSkeleton } from './src/rigging.mjs';
import { POSES } from './src/animationController.mjs';

const W = 2160, H = 1500, cv = createCanvas(W, H), c = cv.getContext('2d');
c.fillStyle = '#3a2a55'; c.fillRect(0, 0, W, H); c.font = 'bold 30px sans-serif';
const exprs = ['calm', 'focus', 'shout', 'pain', 'strain', 'smirk'];
['kael', 'ravager'].forEach((id, row) => exprs.forEach((e, i) => {
  const f = new Fighter(id, CHARACTERS[id]), sk = solveSkeleton(POSES.idle, { x: 0, face: 1 });
  f.simulate(sk); for (let k = 0; k < 30; k++) f.simulate(sk);
  c.save(); c.beginPath(); c.rect(i*360, row*460, 360, 460); c.clip();
  c.translate(i*360 + 190, row*460 + 230); c.scale(2.3, 2.3); c.translate(-sk.headC.x, -sk.headC.y);
  f.draw(c, sk, { ...POSES.idle, expr: e }, 1); c.restore();
  c.fillStyle = '#fff'; c.fillText(`${id} : ${e}`, i*360 + 14, row*460 + 40);
}));
Object.keys(HAND_SHAPES).forEach((shape, i) => {
  const sk = solveSkeleton({ ...POSES.idle, handF: [150, 20] }, { x: 0, face: 1 });
  const f = new Fighter('kael', CHARACTERS.kael); f.simulate(sk);
  c.save(); c.beginPath(); c.rect(i*432, 920, 432, 580); c.clip();
  c.translate(i*432 + 190, 1220); c.scale(4.4, 4.4); c.translate(-sk.armF.c.x, -sk.armF.c.y);
  f.draw(c, sk, { ...POSES.idle, handF: [150, 20], shapeF: shape }, 1); c.restore();
  c.fillStyle = '#fff'; c.fillText(`main : ${shape}`, i*432 + 14, 960);
});
fs.writeFileSync('out/planche-modeles.jpg', cv.toBuffer('image/jpeg'));
