import {test} from 'node:test';
import assert from 'node:assert/strict';
import {effects,createSpells,isFlat,stroke,ribbonAt} from '../src/holiday.js';
import {createTracker} from '../src/handPose.js';

const hand=(x,y,upright=false)=>{
 const coords=[[0,.13],[.065,.09],[.12,.04],[.14,-.01],[.16,-.05],
    [.07,0],[.08,-.08],[.08,-.13],[.08,-.18],
    [.02,-.02],[.02,-.10],[.02,-.16],[.02,-.22],
    [-.03,-.01],[-.04,-.08],[-.05,-.14],[-.05,-.19],
    [-.078,.01],[-.09,-.04],[-.11,-.08],[-.13,-.12]];
 return coords.map(([u,v])=>({x:1-x+(upright?u:v)*.6,y:y+(upright?v:u)*.7,z:0}));
};
test('horizontal rotation and tiny drags do not fire the vertical controls',()=>{
 assert.equal(stroke(.03,-.32),'ribbon');
 assert.equal(stroke(.01,.25),'rain');
 assert.equal(stroke(.30,-.32),'');
 assert.equal(stroke(0,.09),'');
});
test('index strokes debounce and do not join unrelated hands',()=>{
 const spells=createSpells();
 const draw=(t,y)=>spells.step([{x:.51,y,point:true}],t,4/3);
 draw(0,.8);draw(55,.69);
 assert.equal(draw(120,.56),'ribbon');
 assert.equal(draw(200,.77),'');
 assert.equal(draw(1400,.3),'');
 assert.equal(draw(1510,.56),'rain');
 assert.equal(draw(3800,.2),'');
});
test('two flat hands alternate to summon rain, upright zoom cannot trigger it',()=>{
 for(const upright of [false,true]){
   const track=createTracker(),spells=createSpells(),events=[];
   for(let i=0;i<=6;i++){
     const t=i*48;
     const {hands}=track([hand(.28,.42+.031*i,upright),hand(.72,.61-.031*i,upright)],t);
     assert.equal(hands.every(isFlat),!upright);
     const action=spells.step(hands,t,4/3);
     if(action)events.push(action);
   }
   assert.deepEqual(events,upright?[]:['rain']);
 }
});
test('ribbon descends from star, persists and can be replayed',()=>{
 const state={clock:0},fx=effects(state,false);
 fx.trigger('ribbon');
 state.clock=.22;fx.frame();assert.ok(state.rising>0&&state.trim===0);
 state.clock=1.4;fx.frame();assert.ok(state.trim>.3&&state.trim<.7);
 for(const side of [1,-1])assert.ok(ribbonAt(0,side).y>ribbonAt(1,side).y);
 state.clock=3;fx.frame();assert.ok(state.trim>1);
 assert.ok(fx.trigger('ribbon'));fx.reset();assert.equal(state.trim,0);
});
test('rain renders only live parcels, settles, replays and clears on reset',()=>{
 const state={clock:0,y:340,scale:470,w:1280},fx=effects(state,false);
 fx.trigger('rain');let peak=0;
 for(let i=0;i<=360;i++){
   state.clock=i/60;fx.frame();peak=Math.max(peak,state.parcels.length);
   for(const p of state.parcels)assert.ok(p&&Number.isFinite(p.spin)&&Number.isFinite(p.size));
 }
 assert.ok(peak>12);
 assert.equal(state.parcels.length,12);
 assert.ok(state.parcels.every(p=>p.y<-.4&&p.tilt===0));
 assert.ok(fx.trigger('rain'));fx.reset();assert.equal(state.parcels.length,0);
});

const level=(x,y,size=.15)=>({px:x,py:y,size,open:true,level:true});
test('one hand presses through brief occlusion, holds still and repeats',()=>{
 const s=createSpells();
 const push=(y,t)=>s.step([level(.53,y)],t);
 assert.equal(push(.35,0),'');
 assert.equal(push(.405,90),'');
 assert.ok(s.cue.amount>.4&&s.cue.amount<1);
 assert.equal(s.step([],140),'');
 assert.equal(push(.46,210),'rain');
 for(let t=260;t<1300;t+=50)assert.equal(push(.48,t),'');
 push(.34,1350);
 assert.equal(push(.46,1480),'rain');
});
test('a second descent can begin just before feedback fades',()=>{
 const s=createSpells();
 const push=(y,t)=>s.step([level(.53,y)],t);
 push(.34,0);
 assert.equal(push(.45,120),'rain');
 assert.equal(push(.33,800),'');
 assert.equal(push(.40,940),'');
 assert.equal(push(.45,990),'rain');
});
test('relaxed angle, unequal palm height, switched detector order and one lost palm',()=>{
 const s=createSpells();
 const raised={px:.68,py:.31,size:.16,open:true};
 s.step([level(.28,.5),raised],1);
 s.step([level(.28,.53)],75);
 assert.equal(s.step([{...raised,py:.27},level(.28,.577)],180),'rain');
});
test('two upright hands can push down together but zoom stays separate',()=>{
 const open=(px,py)=>({px,py,open:true,size:.15});
 const s=createSpells();
 s.step([open(.32,.28),open(.68,.28)],120);
 assert.equal(s.step([open(.32,.38),open(.68,.38)],275),'rain');
 s.reset();
 for(let i=0;i<15;i++){
   const d=i*.01;
   assert.equal(s.step([open(.32-d,.28+d),open(.68+d,.28+d)],i*45),'');
 }
});
test('stationary hands, grip, fist, unrelated frames and sideways waves do not rain',()=>{
 const s=createSpells();
 for(let i=0;i<30;i++){
   const x=.3+i*.012,y=.51+.015*Math.cos(i);
   assert.equal(s.step([level(x,y)],i*55),'');
 }
 assert.equal(s.step([level(.65,.68)],2000),'');
 assert.equal(s.step([{...level(.65,.82),pinch:true}],2140),'');
 assert.equal(s.step([{...level(.65,.88),fist:true}],2250),'');
 assert.equal(s.step([level(.65,.89)],2350),'');
});
test('rain can be topped up while earlier packages are still falling',()=>{
 const state={clock:0,y:380,scale:460,w:900},fx=effects(state,false);
 fx.trigger('rain');state.clock=1;fx.frame();
 const first=state.parcels[0];assert.ok(fx.trigger('rain'));fx.frame();
 assert.deepEqual(state.parcels[0],first);
 assert.ok(state.parcels.some(b=>b.id>=26));
 state.clock=8;fx.frame();assert.equal(state.parcels.length,12);
 assert.ok(fx.trigger('rain'));state.clock=8.65;fx.frame();
 assert.ok(state.parcels.length>12);
 fx.reset();fx.frame();assert.equal(state.parcels.length,0);
});
