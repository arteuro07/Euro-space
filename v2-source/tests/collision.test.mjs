import test from 'node:test';
import assert from 'node:assert/strict';
import {pointSegmentDistance,capsuleOverlap,hitboxAt,testHit,sweptPointHit,segmentSegmentDistance} from '../src/collision.mjs';

test('point-segment : projection intérieure, extrémité et segment nul',()=>{
  assert.equal(pointSegmentDistance({x:5,y:3},{x:0,y:0},{x:10,y:0}).distance,3);
  assert.equal(pointSegmentDistance({x:-2,y:0},{x:0,y:0},{x:10,y:0}).distance,2);
  assert.equal(pointSegmentDistance({x:3,y:4},{x:1,y:1},{x:1,y:1}).distance,Math.sqrt(13));
});
test('capsules : chevauchement, séparation et croisement',()=>{
  assert.equal(capsuleOverlap({x:0,y:0},{x:10,y:0},2,{x:5,y:3},{x:5,y:8},2).hit,true);
  assert.equal(capsuleOverlap({x:0,y:0},{x:10,y:0},1,{x:0,y:5},{x:10,y:5},1).hit,false);
  assert.equal(capsuleOverlap({x:5,y:-5},{x:5,y:5},.5,{x:0,y:0},{x:10,y:0},.5).distance,0);
});
test('hitbox : extrait un membre et ignore les alliés / hitboxes inactives',()=>{
  const sk={armF:{a:{x:0,y:0},b:{x:4,y:0},c:{x:8,y:0}}};
  const a=hitboxAt(sk,'armF',3,'kael'), b={owner:'ravager',limb:'torso',a:{x:8,y:0},b:{x:8,y:5},radius:3,active:true};
  assert.equal(testHit(a,b).hit,true);
  assert.equal(testHit({...a,owner:'ravager'},b).hit,false);
  assert.equal(testHit({...a,active:false},b).hit,false);
});
test('swept hit : détecte une traversée entre deux images',()=>{
  assert.equal(sweptPointHit({x:0,y:0},{x:100,y:0},{x:50,y:-8},{x:50,y:8},4).hit,true);
  assert.equal(sweptPointHit({x:0,y:0},{x:100,y:0},{x:50,y:12},{x:50,y:20},4).hit,false);
  assert.equal(segmentSegmentDistance({x:0,y:0},{x:10,y:0},{x:5,y:-4},{x:5,y:4}),0);
});
test('entrées invalides : erreur explicite',()=>{
  assert.throws(()=>pointSegmentDistance({x:NaN,y:0},{x:0,y:0},{x:1,y:1}),/invalides/);
  assert.throws(()=>capsuleOverlap({x:0,y:0},{x:1,y:0},-1,{x:0,y:0},{x:1,y:0},1),/rayons/);
});
