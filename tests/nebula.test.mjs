import {test} from 'node:test';
import assert from 'node:assert/strict';
import {camera,orbit,project,createWind,target,recallFrom} from '../src/nebula.js';
import {letters} from '../src/letters.js';
test('camera perspective reverses foreground on a half turn',()=>{
 const cam=camera({w:1280,h:720,scale:470,pitch:0});
 const near=project(.1,0,.75,cam),far=project(.1,0,-.75,cam);
 assert.ok(near.perspective>far.perspective*1.5);
 cam.yaw=Math.PI;
 assert.ok(Math.abs(project(.1,0,.75,cam).perspective-far.perspective)<.001);
});
test('one slow movement aims, a wave spins and a grab arrests inertia',()=>{
 const s={},wind=createWind(s,true);
 wind.sweep({px:.3,py:.5},0);wind.sweep({px:.31,py:.5},50);wind.step(.05);
 assert.equal(s.yaw,0);
 wind.sweep({px:.44,py:.54},100);wind.step(.05);
 const a=s.yaw;
 assert.ok(a<0&&s.pitch>.32);
 wind.step(.05);assert.ok(s.yaw<a);
 const b=s.yaw;wind.step(.05,true);wind.step(.1);assert.equal(s.yaw,b);
});
test('near item wins an overlap and depth is continuous',()=>{
 const near={selectable:true,depth:.8,size:52,x:300,y:200};
 assert.equal(target([{...near,depth:-.8,size:24},near],300,200,null),near);
 const s={w:390,h:820,scale:360};
 for(let i=0;i<36;i++)for(let angle=0;angle<6.28;angle+=.05){
   const cam=camera({...s,yaw:angle,pitch:Math.sin(angle)}),p=orbit(i,36,2,cam);
   assert.ok(p.x>12&&p.x<378&&p.y>100&&p.y<705);
 }
});
test('seasonal letters include four unique wishes for each occasion',()=>{
 assert.equal(new Set(letters.map(l=>l.words)).size,8);
 for(const occasion of ['圣诞','新年'])assert.equal(letters.filter(l=>l.holiday===occasion).length,4);
});

test('recall begins at the rotated view and eases to the exact tree position',()=>{
 const state={cloud:.93,love:.03},wind=createWind(state);
 wind.drag(1.8,.3);
 const initial={...state},recall=recallFrom(state);
 assert.equal(recall(0),false);
 assert.deepEqual(state,initial);
 recall(1/60);
 assert.ok(state.cloud>.928);
 let prev=state.cloud;
 for(let t=.05;t<.88;t+=.05){
   recall(t);
   assert.ok(state.cloud<prev&&state.cloud>0);
   prev=state.cloud;
 }
 assert.ok(recall(.90));
 assert.equal(state.cloud,0);
 assert.equal(state.love,0);
 assert.equal(state.yaw,initial.yaw);
});
