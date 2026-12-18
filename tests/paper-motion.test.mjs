import test from 'node:test';
import assert from 'node:assert/strict';
import {pathOf,silhouette} from '../src/paper-motion.mjs';
test('les silhouettes ont une topologie commune et des formes distinctes',()=>{
 const states=['home','map','list','frise','themes','recherche','filtered','empty','recit','source','dark','light','tiapa','papehue','maraa','non-localise'];
 const shapes=states.map(s=>pathOf(silhouette(s)));
 assert.equal(new Set(shapes).size,states.length);
 for(const state of states){
  const coordinates=silhouette(state);
  assert.equal(coordinates.length,24);
  assert.ok(coordinates.every(n=>Number.isFinite(n)&&n>=0&&n<=100));
  assert.match(pathOf(coordinates),/^M[\d,]+(?: ?L[\d,]+){11} Z$/u);
 }
 assert.equal(silhouette('absent'),silhouette('home'));
});
