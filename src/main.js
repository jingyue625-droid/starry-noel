import './icons.js';
import {createSpells,effects,stroke} from './holiday.js';
import {createWind,recallFrom} from './nebula.js';
import {createKeepsakes} from './keepsakes.js';
import {createRitual} from './ritual.js';
import {makeTree} from './tree.js';
import {paint,fireworks} from './winter.js';
import {createHands} from './hands.js';
import {toggleMusic, chime} from './music.js';
const $=id=>document.getElementById(id), world=$('world'),weather=$('weather'), c=weather.getContext('2d');
const state={clock:0,angle:0,scale:1,time:0,tint:0,love:0,cloud:0};
state.sweep=3;
let mode=0, tint=0, zoom=1, theta=0, last=0, toastID;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const wind=createWind(state,reduced);
const spells=createSpells(),holiday=effects(state,reduced);
const clamp=v=>Math.max(.62,Math.min(state.w<=state.h?1.10:1.18,v));
function notice(text,duration=3300){
  clearTimeout(toastID);$('toast').textContent=text;$('toast').hidden=!text;
  if(duration)toastID=setTimeout(()=>$('toast').hidden=true,duration);
}
let tree,recall;
try{tree=makeTree(world)}catch(e){notice('请用支持 WebGL 2 的浏览器打开，并开启图形加速。',0);throw e}
function resize(){
  let w=innerWidth,h=innerHeight,portrait=w<=h;
  const pixel=Math.min(devicePixelRatio||1,matchMedia('(pointer:coarse)').matches?1.5:2,Math.sqrt(3900000/w/h));
  let base=portrait?Math.min(h*.48,w*.94):Math.min(h*.65,w*.535);
  Object.assign(state,{w,h,pixel,base,x:w*(portrait?.5:.542),y:h*(portrait?.543:.467)});
  zoom=clamp(zoom);state.scale=base*zoom;
  $('sky').style.setProperty('--cx',state.x+'px');
  $('sky').style.setProperty('--cy',state.y+'px');
  $('sky').style.setProperty('--rx',base*.52+'px');
  $('sky').style.setProperty('--ry',base*.67+'px');
  tree.resize(w,h,pixel);weather.width=Math.round(w*pixel);weather.height=Math.round(h*pixel);
}
addEventListener('resize',resize);resize();
const ritual=createRitual(state,celebrate);
const memories=createKeepsakes({state,ritual,notice,switchMode,dedicate,wind});
function animate(now){
  let dt=Math.min(.06,(now-last)*.001);last=now;
  const k=1-Math.exp(-dt*3.5);
  state.clock+=dt;
  ritual.frame(dt);
  state.sweep+=dt;
  state.time+=dt*(reduced?.35:1);
  if(!reduced&&!points.size&&!turning)theta+=dt*.115;
  if(mode===1||recall)wind.step(dt,memories.paused);
  state.angle+=(theta-state.angle)*(1-Math.exp(-dt*10));
  if(recall){
    if(recall(state.sweep))recall=null;
  }else{
    state.cloud+=((mode===1?1:0)-state.cloud)*k;
    state.love+=((mode===2?1:0)-state.love)*k;
  }
  state.tint+=(tint-state.tint)*k;
  state.scale+=(state.base*zoom-state.scale)*k;
  holiday.frame();
  tree.draw(state);paint(c,world,state,dt);memories.frame();
  requestAnimationFrame(animate)
}
function celebrate(){
  const {w,h,base}=state;
  for(const [x,y,d] of [[.77,.24,0],[.24,.27,.36],[.86,.41,.8],[.37,.18,1.16],[.68,.32,1.58]])
    fireworks(w*x,h*y,base*(.16+.12*Math.random()),d);
  chime();
}
function cast(action){
  if(ritual.live||mode!==0||recall||document.querySelector('dialog[open]'))return;
  if(!holiday.trigger(action))return false;
  chime();
  if(action==='rain'&&!reduced)$('rain').animate([
    {backgroundColor:'#ffcb6970',boxShadow:'0 0 26px #ffd68b99'},
    {backgroundColor:'transparent',boxShadow:'none'}
  ],{duration:800});
  return true;
}
$('ribbon').onclick=()=>cast('ribbon');
$('rain').onclick=()=>cast('rain');
function switchMode(i){
  if(ritual.live||(i===0&&recall))return;
  if(i===0&&mode===1)recall=recallFrom(state,reduced ? .32 : .88);
  if(i!==0)recall=null;
  if(i===1&&mode!==1&&state.cloud<.01)wind.reset();
  spells.reset();rainFeedback=0;
  $('ribbon').hidden=$('rain').hidden=i!==0;
  mode=i;memories.setMode(mode);
  if(i!==0)state.sweep=3;
  document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.mode===i));
  if(i===2)celebrate();
  if(i===0){
    zoom=1;state.sweep=0;chime();
    if(!reduced){
      fireworks(state.w*.75,state.h*.265,state.base*.22,1.12);
      fireworks(state.w*.29,state.h*.215,state.base*.16,1.56);
    }
  }
}
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>switchMode(+b.dataset.mode));
document.querySelectorAll('#colors button').forEach((b,i,all)=>b.onclick=()=>{
  tint=i;all.forEach(a=>a.setAttribute('aria-pressed',a===b));
  notice(b.title,1150);
});
const points=new Map();
function restart(){
  recall=null;mode=0;theta=state.angle=0;zoom=1;turning=false;
  document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode==='0'));
  holiday.reset();spells.reset();rainFeedback=0;$('ribbon').hidden=$('rain').hidden=false;
  points.clear();ritual.reset();memories.reset();notice('');
}
$('again').onclick=restart;
const gap=()=>{const [a,b]=Array.from(points.values());return Math.hypot(a.x-b.x,a.y-b.y)};
let moved=false, start,swipe=false;
world.onpointerdown=e=>{
  if(e.button!==0)return;
  world.setPointerCapture(e.pointerId);
  points.set(e.pointerId,{x:e.clientX,y:e.clientY});
  moved=points.size!==1;start=e;swipe=!moved&&!ritual.live&&mode===0;
  if(ritual.live){ritual.release();ritual.draw(e.clientX,e.clientY,e.timeStamp,'pointer')}
};
world.onpointermove=e=>{
  if(!points.has(e.pointerId))return;
  if(ritual.live){
    if(e.isPrimary){
      const samples=e.getCoalescedEvents?.();
      for(const p of samples?.length?samples:[e])ritual.draw(p.clientX,p.clientY,p.timeStamp,'pointer');
    }
    moved=true;return;
  }
  const many=points.size===2,old=points.get(e.pointerId),d=many?gap():0;
  if(Math.hypot(e.clientX-start.clientX,e.clientY-start.clientY)>5)moved=true;
  points.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(many&&d>0)zoom=clamp(zoom*gap()/d);
  else if(moved&&mode===1)wind.drag((e.clientX-old.x)*5/state.w,(e.clientY-old.y)*3/state.h);
  else if(moved&&(!swipe||Math.abs(e.clientX-start.clientX)>Math.abs(e.clientY-start.clientY)))theta+=(e.clientX-old.x)*6/state.base;
};
world.onpointerup=e=>{
  if(ritual.live)ritual.release();
  if(swipe&&points.has(e.pointerId)&&e.timeStamp-start.timeStamp<1800){
    const unit=Math.min(state.h,state.w);
    const action=stroke((e.clientX-start.clientX)/unit,(e.clientY-start.clientY)/unit);
    if(action){cast(action);moved=true}
  }
  if(!ritual.live&&!moved&&points.has(e.pointerId)){fireworks(e.clientX,e.clientY,state.base*.235);chime()}
  points.delete(e.pointerId)
};
world.onlostpointercapture=world.onpointercancel=e=>points.delete(e.pointerId);
world.onwheel=e=>{e.preventDefault();if(ritual.live)return;zoom=clamp(zoom*Math.exp(-e.deltaY*.0013))};
$('music').onclick=async()=>{
  try{
    const on=await toggleMusic(),b=$('music');
    b.setAttribute('aria-pressed',on);b.title=on?'关闭音乐':'开启音乐';b.setAttribute('aria-label',b.title);
    notice(on?'♪ 铃儿响叮当':'已关闭音乐',1200)
  }catch{notice('当前浏览器无法播放音乐')}
};
let clean=false;
function immerse(flag){clean=flag;document.body.classList.toggle('clean',flag);$('exit').hidden=!flag}
$('full').onclick=async()=>{
  immerse(true);
  try{await document.documentElement.requestFullscreen()}catch{notice('点右上角退出沉浸')}
};
$('exit').onclick=()=>{immerse(false);if(document.fullscreenElement)document.exitFullscreen()};
document.onfullscreenchange=()=>{if(!document.fullscreenElement)immerse(false)};
$('help').onclick=()=>$('guide').showModal();
$('shareTree').onclick=async()=>{
  const url=new URL('./',location.href).href;
  const field=$('shareUrl'),note=$('shareNote');
  try{
    await navigator.clipboard.writeText(url);
    field.hidden=true;
    note.textContent='已复制链接，发给朋友就能玩。不会分享照片和心愿。';
  }catch{
    field.value=url;field.hidden=false;field.focus();field.select();
    note.textContent='请手动复制下方链接。不会分享照片和心愿。';
  }
};

document.querySelectorAll('dialog').forEach(d=>{
  d.querySelector('.close').onclick=()=>d.close();
  d.onclick=e=>{const r=d.getBoundingClientRect();if(e.target===d&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))d.close()};
});
function dedicate(name,words){
  tree.label(name||'For You');
  $('dedication').textContent=[name?'To '+name:'',words].filter(Boolean).join('\n');
  $('dedication').hidden=!name&&!words;
}
addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]'))return;
  if(e.key.toLowerCase()==='r')restart();
  if('123'.includes(e.key)&&e.key.length===1)switchMode(+e.key-1);
  if(e.key==='h'||e.key==='H')immerse(!clean);
  if(e.key==='Escape'&&clean)$('exit').click();
  if(!e.repeat&&(e.key==='ArrowUp'||e.key==='ArrowDown'))cast(e.key==='ArrowUp'?'ribbon':'rain');
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    const delta=e.key==='ArrowLeft'?-.48:.48;
    if(mode===1)wind.drag(delta,0);else theta+=delta;
  }
});
const monitor=$('monitor'), skeleton=monitor.querySelector('canvas').getContext('2d');
function bones(hands){
  skeleton.clearRect(0,0,320,240);skeleton.strokeStyle='#ffe8af';skeleton.fillStyle='#fff';skeleton.lineWidth=1.4;
  for(let hand of hands){
    let p=hand.landmarks;
    for(let chain of [[0,1,2,3,4],[0,5,6,7,8],[5,9,10,11,12],[9,13,14,15,16],[13,17,18,19,20],[0,17]]){
      skeleton.beginPath();for(let j of chain)skeleton.lineTo(p[j].x*320,p[j].y*240);skeleton.stroke();
    }
    for(let {x,y} of p){skeleton.beginPath();skeleton.arc(x*320,y*240,2.1,0,7);skeleton.fill()}
  }
}
let rainFeedback=0;
let active=false,turning=false,prev='',since=0,held=false,locked=0,px=0,pz=0;
const hands=createHands({
  onStatus(status,message){
    active=status==='ready'||status==='starting';
    $('hand').setAttribute('aria-pressed',active);
    $('hand').querySelector('span').textContent=status==='starting'?'取消开启':active?'关闭手势':'开启手势';
    monitor.hidden=status!=='ready';
    if(status!=='ready'){rainFeedback=0;spells.reset();prev='';turning=false;held=false;locked=0}
    ritual.updateCue();
    notice(status==='ready'?(ritual.live?'伸出食指，在空中画三圈':'张掌散开 · 握拳成树 · 双手比心'):message,status==='starting'?0:4000)
  },
  onFrame(list,meta){
    bones(list);
    monitor.style.removeProperty('--press');
    const h=list[0], t=performance.now();
    if(recall){
      $('pose').textContent='星光正在归位';
      turning=false;prev='';held=false;return;
    }
    if(!ritual.live&&memories.gesture(list,t)){
      spells.reset();
      turning=false;prev='';held=false;locked=t+350;return;
    }
    if(ritual.live){
      held=false;prev='';turning=false;
      const pointing=h&&(h.point||(!h.open&&!h.fist&&!h.pinch&&h.y<h.landmarks[6].y-.2*h.size));
      $('pose').textContent=!h?'请把手放入画面':ritual.auto?'演示中':pointing?'食指画圈中':'请伸出食指';
      if(pointing&&!points.size)ritual.draw(h.x,h.y,t,'camera',hands.video.videoWidth/hands.video.videoHeight||4/3);
      locked=t+2200;
      return;
    }
    if(mode===0&&!meta.heart&&!points.size){
      const action=spells.step(list,t,hands.video.videoWidth/hands.video.videoHeight||4/3);
      const {kind,amount}=spells.cue;
      if(action){
        if(cast(action)&&action==='rain')rainFeedback=t+760;
        locked=t+850;
      }
      if(action||kind||t<rainFeedback){
        const pressed=t<rainFeedback;
        $('pose').textContent=pressed?'礼物雨来了！':action==='ribbon'?'彩带绕树':
          kind==='pair'?'双手轻轻下压':kind==='single'?'单手向下压':'上划彩带 · 下划礼物';
        if(pressed||kind==='single'||kind==='pair')
          monitor.style.setProperty('--press',pressed?'1':String(amount));
        if(kind==='pair'||kind==='single')locked=Math.max(locked,t+430);
        turning=false;prev='';held=false;return;
      }
    }else spells.reset();
    let gesture=meta.heart?'比心':meta.spread?'双手缩放':list.length>1?'双手入镜':h?.fist?'握拳':h?.open?'张掌':h?.pinch?'捏住旋转':h?'已识别':'请把手放入画面';
    $('pose').textContent=gesture;
    if(prev!==gesture){
      prev=gesture;since=t;held=false;px=h?.px;pz=meta.spread;
    }
    turning=gesture==='捏住旋转';
    if(document.querySelector('dialog[open]'))return;
    if(turning){theta+=Math.max(-.14,Math.min(.14,h.px-px))*8;px=h.px}
    if(meta.spread){zoom=clamp(zoom+(meta.spread-pz)*1.65);pz=meta.spread;locked=t+400}
    if(held||t-since<(meta.heart?40:230))return;
    if(t>locked&&meta.heart){switchMode(2);locked=t+1400;held=true}
    else if(t>locked&&list.length===1&&(h.fist||h.open)){
      if(h.fist?mode!==0:mode!==1)switchMode(h.fist?0:1);
      held=true
    }
  }
});
$('camera').prepend(hands.video);
$('hand').onclick=()=>active?hands.stop():hands.start();
requestAnimationFrame(animate);
