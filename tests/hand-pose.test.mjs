import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createTracker} from '../src/handPose.js';

// Synthetic landmarks expressed in screen coordinates, then unmirrored
// to match the input supplied by HandLandmarker.
const hand = (x, dir=1, pinchGap=null) => {
  let p=[[0,.13],[.065,.09],[.12,.04],[.14,-.01],[.16,-.05],
    [.07,0],[.08,-.08],[.08,-.13],[.08,-.18],
    [.02,-.02],[.02,-.10],[.02,-.16],[.02,-.22],
    [-.03,-.01],[-.04,-.08],[-.05,-.14],[-.05,-.19],
    [-.078,.01],[-.09,-.04],[-.11,-.08],[-.13,-.12]];
  if(pinchGap!=null) p[4]=[p[8][0]+pinchGap,p[8][1]];
  return p.map(([u,v])=>({x:1-(x+dir*u),y:0.55+v,z:0}));
};
const heart = () => [hand(.32),hand(.68,-1)].map((h,i)=>{
  h[8]={x:.5+(i?-0.012:.012),y:.42};
  h[4]={x:.5+(i?-0.012:.012),y:.607};
  return h;
});

test('mirrors x and keeps stable hand order as detector confidence changes',()=>{
  const track=createTracker();
  const a=track([hand(.22),hand(.76,-1)],100,1);
  assert.ok(a.hands[0].open && a.hands[1].open);
  assert.ok(Math.abs(a.hands[0].x-.30)<1e-8);
  assert.ok(a.meta.spread>.5);
  const b=track([hand(.76,-1),hand(.22)],140,1);
  assert.ok(b.hands[0].x<b.hands[1].x);
  assert.ok(!b.meta.heart);
  const c=track([],181,1);
  assert.equal(c.hands.length,0);
  assert.equal(c.meta.spread,0);
});

test('pinch starts at small gap and is tolerant to small drift',()=>{
  const track=createTracker();
  const meet=track([hand(.30,1,.025)],100,1).hands[0];
  assert.ok(meet.pinch && !meet.fist && !meet.open);
  const hold=track([hand(.30,1,.06)],205,1).hands[0];
  assert.ok(hold.pinch);
  const released=track([hand(.30,1,.13)],319,1).hands[0];
  assert.ok(!released.pinch && released.open);
});

test('pinch with other fingers folded still holds an object',()=>{
  const track=createTracker();
  const grip=hand(.37);
  grip[8]={x:.531,y:.481}; grip[4]={x:.552,y:.49};
  for(const i of [12,16,20]) {
    grip[i].y=.584;
    grip[i-1].y=.562;
  }
  const {hands:[pose]}=track([grip],1,1);
  assert.equal(pose.fist,false);
  assert.equal(pose.pinch,true);
});

test('heart needs both fingertip joins, tolerates mirrored order, drops on lost hand',()=>{
  const track=createTracker();
  assert.ok(!track(heart(),0,1).meta.heart);
  assert.ok(!track(heart(),67,1).meta.heart);
  const held=track(heart().reverse(),156,1);
  assert.ok(held.meta.heart);
  assert.equal(held.meta.spread,0);
  assert.ok(!track([heart()[0]],220,1).meta.heart);
  assert.ok(!track(heart(),243,1).meta.heart);
  const notHeart=heart();
  notHeart[0][4].x=.75;
  assert.ok(!track(notHeart,392,1).meta.heart);
  assert.ok(!track(notHeart,586,1).meta.heart);
});

test('reacquiring after a straddled frame never joins two strokes',()=>{
  const track=createTracker();
  track([hand(.34)],1,1);
  const left=track([hand(.60)],567,1).hands[0];
  assert.ok(Math.abs(left.x-.68)<1e-8);
});

test('sideways fist with thumb out uses depth, without hijacking an index pinch',()=>{
  const image=hand(.47);
  for(const i of [8,12,16,20]){
    image[i].y=.56;
    image[i-1].y=.53;
  }
  image[4].y=.23;
  const world=structuredClone(image);
  for(const i of [8,12,16,20]){
    world[i-2].z=.079;
    world[i-1].z=.105;
    world[i].z=.065;
  }
  assert.equal(createTracker()([image],0,1).hands[0].fist,false);
  for(const points of [world,world.map(({x,y,z})=>({x:z,y,z:-x}))]){
    const h=createTracker()([image],0,1,[points]).hands[0];
    assert.ok(h.fist&&!h.open&&!h.pinch&&!h.point);
  }
  const index=hand(.47,1,.01);
  const grip=createTracker()([index],0,1,[world]).hands[0];
  assert.ok(grip.pinch&&!grip.fist);
});
