const {abs,min,max,sin,cos,PI}=Math;
export const clamp=v=>max(0,min(1,v));
export const smooth=v=>{v=clamp(v);return v*v*(3-2*v)};
export function ribbonAt(u,side){
  const a=side*(u*4.15*PI*2+.58)+1.24;
  const r=.016+.402*u**1.035+(side<0 ? .009 : 0);
  return {x:r*cos(a),y:.505-.955*u+.012*sin(2*a+u),z:r*sin(a)};
}
export function stroke(dx,dy){
  if(abs(dy)<.17||abs(dx)>.72*abs(dy))return '';
  return dy<0?'ribbon':'rain';
}
export function isFlat(h){
  if(!h||h.fist||h.point||h.pinch)return false;
  if(h.level)return true;
  const p=h.landmarks;
  if(!p)return false;
  return [8,12,16,20].filter(i=>{
    const dx=abs(p[i].x-p[0].x)*(h.aspect||4/3),dy=abs(p[i].y-p[0].y);
    return dx>.68*h.size&&dy<dx*1.13;
  }).length>=3;
}

// Measure the downward travel in palm lengths. Keep the minimum above
// normal camera jitter and cap it for hands close to the camera.
function press(p,q){
  const scale=min(.21,max(.115,(p.size+q.size)/2));
  const dy=p.y-q.y,dx=abs(p.x-q.x);
  if(dx>max(.065,dy*1.05)||dy<=0)return 0;
  if(p.kind==='single')return dy/(scale*.64);
  const left=p.left-q.left,right=p.right-q.right;
  const down=max(left,right),other=min(left,right);
  const spread=max(abs(p.width-q.width),abs(p.x-q.x)*1.5);
  if(spread>max(.054,down*.86))return 0;
  if(!p.flat&&!q.flat){
    // Upright hands can push down together. Opposite movements are zoom.
    return other>0?min(other/(scale*.36),dy/(scale*.57)):0;
  }
  return max(dy/(scale*.42),down/(scale*.56));
}

export function createSpells(){
  let path=[],last=-Infinity,cooldown=0;
  const cue={kind:'',amount:0};
  function reset(){path=[];last=-Infinity;cooldown=0;cue.kind='';cue.amount=0}
  function step(hands,t,aspect=4/3){
    if(t<last)reset();
    last=t;
    cue.kind='';cue.amount=0;
    // Brief occlusion of one palm should not restart a two-hand stroke.
    if(path.length&&t-path.at(-1).t>260)path=[];
    const h=hands[0];
    let p;
    if(hands.length===2){
      const [a,b]=h.px<hands[1].px?hands:[hands[1],h];
      const flat=isFlat(a)||isFlat(b);
      if(!hands.some(v=>v.fist||v.point||v.pinch)&&(flat||a.open&&b.open)){
        p={kind:'pair',x:(a.px+b.px)*.5*aspect,y:(a.py+b.py)*.5,flat,
          left:a.py,right:b.py,width:(b.px-a.px)*aspect,size:(a.size+b.size)/2,t};
      }
    }else if(h){
      if(h.point)p={kind:'index',x:h.x*aspect,y:h.y,t};
      else if(isFlat(h))p={kind:'single',x:h.px*aspect,y:h.py,size:h.size,t};
    }
    if(!p){
      if(hands.some(v=>v.fist||v.pinch))path=[];
      return '';
    }
    cue.kind=p.kind==='pair'&&!p.flat?'':p.kind;
    // A new press may already be moving when the last flash fades.
    if(t<cooldown-230)return '';
    if(p.kind==='single'&&path.at(-1)?.kind==='pair'&&t-path.at(-1).t<180)return '';
    path=path.filter(q=>p.kind===q.kind&&t-q.t<850);
    path.push(p);
    if(t<cooldown)return '';
    for(const q of path){
      if(t-q.t<65)continue;
      const dx=p.x-q.x,dy=p.y-q.y;
      let action='';
      if(p.kind==='index'){
        if(dy>=.126&&abs(dx)<dy*.88)action='rain';
        else action=stroke(dx,dy);
      }else{
        const amount=press(p,q);
        // Alternating hands can move in opposite directions by equal amounts.
        const alternating=p.kind==='pair'&&(p.flat||q.flat)&&
          abs(p.width-q.width)<.10&&abs(dx)<.09&&
          (p.left-q.left)*(p.right-q.right)<0;
        const beat=alternating?max(p.left-q.left,p.right-q.right)/max(.048,min(.091,p.size*.41)):0;
        cue.amount=max(cue.amount,clamp(max(amount,beat)));
        if(cue.amount>=1)action='rain';
      }
      if(action){
        path=[];cooldown=t+(action==='rain'?850:720);return action;
      }
    }
    return '';
  }
  return {step,reset,cue};
}

// A staggered shower, then two short ballistic bounces on the snow.
export function parcel(i,n){
  const side=i%2?1:-1,k=Math.floor(i/2),near=k%2;
  const x=side*(.048+.075*(k%6)+.019*near);
  return {id:i,x,y:-.476-.038*near-.012*sin(i*7),z:.34+.16*near+.005*k,
    size:.058+.022*(.5+.5*cos(i*13.6))+.013*near,
    twist:side*(.28+.43*sin(i*2)),start:(i*.61803%1)*2.28,
    duration:1.25+.42*(.5+.5*cos(i*5)),keep:i<min(12,n),
    drift:i===0 ? .31 : sin(i*24.12+1.2),phase:i*4.53};
}
export function fall(box,time,ceiling,spread){
  const age=time-box.start,t=age/box.duration;
  if(age<0||(!box.keep&&t>1))return null;
  const a=clamp(t),h=ceiling-box.y;
  let drop=h*(1-a)*(1+.67*a),bounce=t-1;
  if(box.keep&&bounce>0){
    for(const d of [.28,.096]){
      if(bounce<d){drop=h*bounce*(d-bounce);break}
      bounce-=d;
    }
  }
  const drift=(1-a)*box.drift*spread;
  const x=box.x+drift+.075*sin(box.phase+5*a)*(1-a);
  const y=box.y+box.size*.45+drop;
  return {x,y,spin:box.twist+(1-a)*box.drift*5,tilt:(1-a)*sin(box.phase+t*4)*.85+drop*.12,
    size:box.size*(box.keep?1:1-smooth((t-.75)/.25)),
    burst:box.keep&&t>=1?clamp((t-1)*3):1};
}

export function effects(state,reduced){
  let wrap=-1,shower=-1,lastRain=-1;
  const parcels=Array.from({length:26},(_,i)=>parcel(i,26));
  // A second short wave can overlap the first shower without interrupting it.
  const extra=Array.from({length:8},(_,i)=>({...parcel(26+i,26),start:i*.093,duration:.95+i*.04}));
  function reset(){
    wrap=shower=lastRain=-1;
    Object.assign(state,{trim:0,train:0,parcels:[],rising:0});
  }
  reset();
  return {reset,trigger(action){
    if(action==='ribbon'){
      if(wrap>=0&&state.clock-wrap<2.95&&!reduced)return false;
      wrap=state.clock;return true;
    }
    if(action==='rain'){
      if(lastRain>=0&&state.clock-lastRain<.65&&!reduced)return false;
      lastRain=state.clock;
      if(shower<0||reduced)shower=state.clock;
      return true;
    }
    return false;
  },frame(){
    if(wrap>=0){
      const age=state.clock-wrap;
      state.rising=reduced?1:clamp(age/.45);
      state.trim=reduced?1.15:clamp((age-.36)/2.45)*1.15;
      state.train=reduced?1:age;
    }
    if(shower>=0){
      const age=reduced?6:state.clock-shower,ceil=state.y/state.scale+.08;
      const spread=min(.76,state.w/state.scale*.53);
      state.parcels=[];
      function drawWave(boxes,time){
        for(const b of boxes){
          const p=fall(b,time,ceil,spread);
          if(p)state.parcels.push({...p,z:b.z,phase:b.phase,id:b.id});
        }
      }
      drawWave(parcels,age);
      if(lastRain>shower&&state.clock-lastRain<2)drawWave(extra,state.clock-lastRain);
    }
  }};
}
