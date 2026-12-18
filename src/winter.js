import {ribbonAt,clamp,smooth} from './holiday.js';
import {paintOrbit} from './orbit.js';
const {random:rand,sin,cos,PI,pow}=Math;
const tau=2*PI;
function glowTexture(color){
  const c=document.createElement('canvas');c.width=c.height=128;
  let ctx=c.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64);
  for(let [t,a] of [[0,'ff'],[.12,'ab'],[.4,'46'],[.72,'12'],[1,'00']]) g.addColorStop(t,color+a);
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128);return c;
}
const ice=glowTexture('#96cbff'),rose=glowTexture('#ff7198'),sun=glowTexture('#ffb04d'),white=glowTexture('#fffcff');
const snow=Array.from({length:1150},()=>[rand(),rand(),rand()**3,rand()*tau]);
const dust=Array.from({length:2400},()=>[rand()*tau,rand(),rand(),rand()]);
let sparks=[];
export function clearFireworks(){sparks=[]}
export function fireworks(x,y,r,delay=0){
  const tint=[sun,rose,ice][Math.floor(rand()*3)];
  for(let i=0;i<115;i++){
    const a=rand()*tau,l=r*sqrtRandom(),t=rand()*.09;
    sparks.push({x,y,vx:l*cos(a),vy:l*sin(a),age:-delay-t,life:1.1+rand()*.94,tint,phase:rand()*tau});
  }
  if(sparks.length>1200)sparks.splice(0,sparks.length-1200);
}
function sqrtRandom(){return Math.sqrt(rand())}
function flare(c,x,y,r){
  c.save();c.translate(x,y);
  c.fillStyle='#fff6cf';
  for(let i=0;i<4;i++){
    c.rotate(PI/2);c.beginPath();c.moveTo(-r*.046,0);
    c.quadraticCurveTo(0,-.12*r,0,-r*(i%2?.99:.81));
    c.quadraticCurveTo(0,-.12*r,.046*r,0);c.fill();
  }
  c.restore()
}
function star(c,x,y,z,t){
  c.save();c.translate(x,y);
  let radius=z*.051, pulse=.9+.1*sin(t*2.7);
  c.globalAlpha*=pulse;c.drawImage(sun,-z*.21,-z*.21,z*.42,z*.42);
  c.drawImage(sun,-z*.116,-z*.116,z*.232,z*.232);
  c.drawImage(sun,-z*.28,-2,z*.56,4);
  c.drawImage(white,-1.2,-z*.18,2.4,z*.36);
  let pts=Array.from({length:10},(_,i)=>{
    let a=i*PI/5-PI*.5,r=radius*(i%2?.435:1);
    return [r*cos(a),r*sin(a)]
  });
  for(let i=0;i<10;i++){
    c.fillStyle=['#fffedf','#ffbe53','#fff4c2','#f7952a'][i%4];
    c.beginPath();c.moveTo(0,0);c.lineTo(...pts[i]);c.lineTo(...pts[(i+1)%10]);c.fill()
  }
  c.strokeStyle='#ffffda';c.lineWidth=1;c.beginPath();pts.forEach(p=>c.lineTo(...p));c.closePath();c.stroke();
  c.drawImage(white,-radius,-radius,2*radius,2*radius);
  c.restore();
}
function magic(c,s){
  const {x,y,scale:z,angle,rising,trim,train}=s;
  const alpha=smooth(1-(s.love+s.cloud)*2);
  if(!alpha)return;
  c.save();
  function light(xx,yy,size,amount){
    c.globalAlpha=alpha*amount;
    c.drawImage(sun,xx-size,yy-size,2*size,2*size);
    flare(c,xx,yy,size*.32);
  }
  if(rising>0&&rising<1){
    for(let j=0;j<54;j++){
      const t=rising-.005*j;
      if(t<0)break;
      const xx=x+z*.077*sin(t*tau)*(1-t),yy=y+z*(.51-1.045*t);
      light(xx,yy,z*(j===0?.09:.021),1-j/54);
    }
  }
  if(trim>0){
    for(const side of [-1,1]){
      for(let i=0;i<80;i++){
        const u=trim-i*.00145;
        if(u<0||u>1)continue;
        const p=ribbonAt(u,side),d=p.x*sin(angle)+p.z*cos(angle);
        const xx=x+z*(p.x*cos(angle)-p.z*sin(angle));
        const yy=y-z*(p.y*.988-d*.155);
        const [a,b,f]=dust[i];
        light(xx+z*.00057*i*cos(a),yy+z*.00058*i*sin(a),z*(i===0?.09:.006+.023*b),(.72+.28*f)*(1-i/80));
      }
    }
    if(train<.95)light(x,y-z*.535,.27*z,1-clamp(Math.abs(train-.44)/.5));
  }
  for(const p of s.parcels){
    const xx=x+p.x*z,yy=y-p.y*z,r=p.size*z;
    if(p.burst<1){
      for(let j=0;j<16;j++){
        const [a,b,f]=dust[j],q=p.burst;
        c.globalAlpha=alpha*(1-q);
        c.fillStyle=j%2?'#fff5d2':'#b6e4ff';
        const l=xx+r*cos(a)*q*1.85,h=yy+r*(.4-q*(1-q)*(1.3+b*2));
        c.fillRect(l,h,1+f,1+f);
        if(j%4===1)c.drawImage(white,l-6,h-6,12,12);
      }
    }
    const sparkle=pow(Math.max(0,sin(4*s.time+p.phase)),12);
    if(sparkle>.05)light(xx,yy-r*.43,r*.49,sparkle*.87);
  }
  c.restore();
}
export function paint(c,tree,state,dt){
  const {x,y,w,h,time:t,cloud,love,scale:z,pixel,base,tint}=state;
  const treeAmount=Math.max(0,1-cloud-love),bottom=y+z*.504;
  const floor=base+(z-base)*treeAmount;
  c.setTransform(pixel,0,0,pixel,0,0);c.globalAlpha=1;c.clearRect(0,0,w,h);
  c.globalCompositeOperation='lighter';
  let hue=love>.5||tint>.5&&tint<1.5?rose:tint>1.5?sun:ice;
  // Shallow broken reflection. Sample the rendered branches in horizontal slices.
  if(treeAmount>.02&&bottom<h){
    c.save();c.globalCompositeOperation='source-over';
    for(let j=0;j<h-bottom;j+=2){
      c.globalAlpha=treeAmount*.29*Math.exp(-j/(z*.095));
      let dx=sin(31*j+t*2)*6+12*sin(j*.82+t);
      c.drawImage(tree,0,(bottom-j*1.8)*tree.height/h,tree.width,4*tree.height/h,dx,bottom+j,w,2.4);
    }
    c.restore()
  }
  c.globalAlpha=.27*state.growth;c.drawImage(hue,x-.53*z,y-.74*z,1.06*z,1.48*z);
  c.globalAlpha=.55;c.drawImage(hue,x-.61*floor,y+.395*floor,1.22*floor,floor*.217);
  for(let i=0;i<dust.length;i++){
    let [a,b,d,e]=dust[i];
    a+=t*(.045+.08*e);
    let rad=(.14+.32*b+.034*sin(3*a)+.105*e**7)*floor;
    let xx=x+rad*cos(a),yy=y+.505*floor+rad*sin(a)*.153-12*d**6;
    c.globalAlpha=(.04+.73*e**3)*(.69+.31*sin(t*2+b*43));
    let r=.6+1.3*d;
    c.fillStyle=b>.55?'#ffc484':'#b3daff';c.fillRect(xx,yy,r,r*.75);
    if(i%47===0)c.drawImage(sun,xx-6,yy-3,12,6);
  }
  if(treeAmount>.001){
    c.globalAlpha=treeAmount*state.star;
    if(state.star>0)star(c,x,y-z*.536,z*(.24+.76*state.star+.36*state.flash),t);
    if(state.flash>0){
      c.globalAlpha=state.flash;
      c.drawImage(sun,x-.37*z,y-.906*z,.74*z,.74*z);
      flare(c,x,y-.536*z,z*state.flash*.185);
    }
    // A halo ascends the boughs when the tree is summoned.
    if(state.sweep<1.9){
      const q=state.sweep/1.9, lift=1-(1-q)**2;
      for(let i=0;i<1250;i++){
        const [a,b,d,e]=dust[i];
        const r=z*(.467-.367*lift+.05*(d-.5));
        const xx=x+cos(a+t)*r,yy=y+(.5-1.047*lift)*z+sin(a+t)*r*.16+(b-.5)*z*.045;
        c.globalAlpha=Math.sin(PI*q)*(.1+.8*e*e);
        c.fillStyle='#ffefcb';c.fillRect(xx,yy,1.25,1.25);
        if(i%12===0)c.drawImage(sun,xx-7,yy-7,14,14);
      }
    }
    // Pinpoint stars sparkle at different times along the boughs.
    for(let i=0;i<125;i++){
      let [a,u,d,e]=dust[i],r=(.013+u*.37)*z;
      if(1-u>state.growth)continue;
      a+=state.angle;
      let f=pow(Math.max(0,sin(t*(1.2+e)+i*94)),9)*(.45+.55*Math.max(0,sin(a)));
      if(f<.01)continue;
      let px=x+cos(a)*r,py=y+z*(u*.96-.49)+.145*sin(a)*r;
      c.globalAlpha=treeAmount*f;
      c.drawImage(sun,px-14,py-14,28,28);flare(c,px,py,z*(.009+d*.027));
    }
  }
  if(state.trim||state.rising||state.parcels.length)magic(c,state);
  if(state.growth<1)paintOrbit(c,state,sun,white,flare);
  for(let s of sparks){
    s.age+=dt;let a=s.age;if(a<0||a>s.life)continue;
    let l=1-Math.exp(-a*3),g=32*a*a;
    let x=s.x+l*s.vx,y=s.y+l*s.vy+g;
    c.globalAlpha=(1-a/s.life)*(.8+.2*sin(s.phase+14*a));c.drawImage(s.tint,x-6,y-6,12,12);
    c.strokeStyle='#ffe0a7';c.lineWidth=.95;c.beginPath();c.moveTo(x,y);
    c.lineTo(x-s.vx*(1-l)*.14,y-s.vy*(1-l)*.14-3*a);c.stroke()
  }
  sparks=sparks.filter(s=>s.age<s.life);
  c.fillStyle='#ecf5ff';
  const n=Math.min(snow.length,Math.floor(w*h/1100)+125);
  for(let i=0;i<n;i++){
    let [a,b,d,e]=snow[i];
    let yy=((b*(h+48)+t*(8+39*d+e*1.45))%(h+48))-24;
    let xx=(a*(w+90)+t*(4+11*d)+40+sin(t*.48+e+yy*.004)*(9+d*15))%(w+90)-45;
    let r=.35+.33*a+d*1.51;
    let alpha=(.25+.66*b)*(.77+.23*sin(t*1.4+i*.74));
    c.globalAlpha=alpha;
    if(d>.93){r*=5;c.globalAlpha*=.7;c.drawImage(white,xx-r,yy-r,r*2,r*2)}
    else {c.beginPath();c.arc(xx,yy,r,0,tau);c.fill();if(d>.45)c.drawImage(ice,xx-5,yy-5,10,10)}
  }
}
