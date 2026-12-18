import {createOpening} from './circles.js';
import {traceLight,clearTrail} from './orbit.js';
import {clearFireworks} from './winter.js';
import {chime} from './music.js';
const $=id=>document.getElementById(id);
const phase=createOpening();
export function createRitual(state,celebrate){
  const body=document.body;
  let live=true,previous=-1,progress=-1;
  function updateCue(){
    const hand=!$('monitor').hidden;
    const tip=matchMedia('(pointer:coarse)').matches?'用手指在屏幕上画圈':'按住鼠标画圈';
    $('method').textContent=phase.automatic?'正在演示 · 可随时暂停接着画':hand?'伸出食指，在空中画大圈':'开启手势，或'+tip;
    $('demo').classList.toggle('playing',phase.automatic);
    $('demo').querySelector('span').textContent=phase.automatic?'暂停演示':phase.target?'继续演示':'自动演示';
  }
  function reset(){
    live=true;phase.reset();clearTrail();clearFireworks();progress=previous=-1;
    Object.assign(state,{growth:0,star:0,flash:0,spin:1,love:0,cloud:0,sweep:3,scale:state.base});
    body.classList.remove('arrival','finale');body.classList.add('opening');
    updateCue();
  }
  function frame(dt){
    if(!live||document.querySelector('dialog[open]'))return;
    const {burst,show}=phase.tick(state,dt);
    const percent=Math.floor(phase.target*100);
    if(percent!==progress){
      progress=percent;
      $('meter').setAttribute('aria-valuenow',percent);
      [...$('meter').children].forEach((el,i)=>{
        el.style.setProperty('--fill',Math.min(100,Math.max(0,phase.target*300-i*100))+'%');
        el.classList.toggle('lit',phase.target*3>=i+1);
      });
      if(phase.target===1)body.classList.add('finale');
    }
    const step=Math.floor(phase.target*3);
    if(step!==previous){
      if(step>0)chime();
      $('cue').textContent=['画三圈，让圣诞树从雪中升起','再画两圈，让星光继续升起','最后一圈，点亮树顶的星星','星光正在汇聚'][step];
      previous=step;
    }
    if(burst)celebrate();
    if(show){
      live=false;body.classList.remove('opening','finale');body.classList.add('arrival');
      state.flash=0;state.star=1;
    }
  }
  function draw(x,y,time,device,aspect=1){
    if(phase.automatic||!live||phase.target>=1||document.querySelector('dialog[open]'))return;
    const size=Math.min(state.w,state.h);
    if(device==='camera'){
      phase.trace(x*aspect,y,time,device);
      traceLight(state.x+(x-.5)*size*aspect,state.y+(y-.5)*size,state.clock);
    }else{
      phase.trace(x/size,y/size,time,device);
      traceLight(x,y,state.clock);
    }
    state.spin=phase.direction;
  }
  $('demo').onclick=()=>{phase.toggle();updateCue()};
  reset();
  return {reset,frame,draw,updateCue,get live(){return live},get auto(){return phase.automatic},release:()=>phase.release()};
}
