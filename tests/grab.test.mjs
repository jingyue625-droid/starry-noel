import {test} from 'node:test';
import assert from 'node:assert/strict';
import {palmPointer,createGrab} from '../src/grab.js';
test('palm stays on target while index closes',()=>{
 const center=palmPointer({px:.5,py:.56,x:.12},1000,800);
 assert.deepEqual(center,{x:500,y:400});
 assert.deepEqual(palmPointer({px:.5,py:.56,x:.4},1000,800),center);
 assert.ok(palmPointer({px:.2,py:.56},1000,800).x<90);
});
test('pinch opens once and open palm returns photo',()=>{
 const g=createGrab(), pinch={pinch:true}, palm={open:true};
 assert.equal(g.step(palm,0,false),'');
 assert.equal(g.step(pinch,60,false),'');
 assert.equal(g.step(pinch,180,false),'grab');
 assert.equal(g.step(pinch,250,false),'');
 assert.equal(g.step(pinch,290,true),'');
 assert.equal(g.step(palm,350,true),'');
 assert.equal(g.step(palm,500,true),'');
 assert.equal(g.step(palm,680,true),'release');
});
test('temporary tracking loss cannot grab or dismiss a photo',()=>{
 const g=createGrab(),f={fist:true};
 assert.equal(g.step(f,0,true),'');assert.equal(g.step(f,350,true),'');
 assert.equal(g.step(f,560,true),'');assert.equal(g.step(f,700,true),'tree');
 g.reset();assert.equal(g.step({pinch:true},820,false),'');
 assert.equal(g.step(null,900,false),'');assert.equal(g.step({pinch:true},950,false),'');
});
test('recall wins over picking, tolerates a short dropout and fires once',()=>{
 for(const viewing of [true,false]){
  const g=createGrab(),f={fist:true};
  assert.equal(g.step({open:true},0,viewing),'');
  assert.equal(g.step(f,50,viewing,false),'');
  assert.equal(g.step(null,120,viewing,false),'');
  assert.equal(g.step(f,180,viewing,false),'tree');
  assert.equal(g.step(f,290,viewing,false),'');
 }
});
test('a fleeting fist or deliberate change of pose never triggers recall',()=>{
 for(const next of [{point:true},{open:true},{pinch:true}]){
  const g=createGrab(),f={fist:true};
  assert.equal(g.step(f,10,false),'');
  assert.equal(g.step(next,90,false),'');
  assert.equal(g.step(f,160,false),'');
  assert.equal(g.step(null,310,false),'');
  assert.equal(g.step(f,395,false),'');
 }
});
