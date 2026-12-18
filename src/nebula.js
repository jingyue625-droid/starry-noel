// GPU stardust and accessible HTML ornaments share this camera, including
// the perspective divide. World units are radii of the volume, +Z is near.
const {sin,cos,hypot,exp,abs}=Math;
const limit=(v,max)=>Math.max(-max,Math.min(v,max));
export function camera(s){
  const {w,h}=s,portrait=w<=h;
  const zoom=Math.pow(s.scale/(s.base||s.scale),.48);
  return {cx:w*.5,cy:h*(portrait?.515:.51),
    rx:Math.min(w*(portrait?.403:.385),h*.83)*zoom,
    ry:Math.min(h*(portrait?.279:.285),w*.65)*zoom,
    yaw:s.yaw||0,pitch:s.pitch??.31};
}
export function project(x,y,z,cam){
  const u=x*cos(cam.yaw)-z*sin(cam.yaw);
  const d=x*sin(cam.yaw)+z*cos(cam.yaw);
  const v=y*cos(cam.pitch)-d*sin(cam.pitch);
  const depth=d*cos(cam.pitch)+y*sin(cam.pitch);
  const perspective=1/(1-.36*depth);
  return {x:cam.cx+(u*.984-v*.178)*cam.rx*perspective,
    y:cam.cy-(v*.984+u*.178)*cam.ry*perspective,depth,perspective};
}
// A golden-angle sequence scatters successive photographs across the orb.
// Avoid placing both ends of the arc at the poles of the same axis.
export function orbit(index,n,t,cam){
  const latitude=(.5-(index+.5)/n)*1.68;
  const a=index*2.399963+.82+.043*sin(t*.71+index);
  const radius=.76+.168*sin(index*13.14+.84);
  const r=radius*Math.sqrt(1-latitude*latitude);
  return project(r*cos(a),radius*latitude+.032*sin(index*7+t*.82),r*sin(a),cam);
}
// Capture the actual positions at recall time, including interrupted
// transitions. Ease both weights together so their sum never exceeds one.
export function recallFrom(s,duration=.88){
  const {cloud,love}=s;
  return elapsed=>{
    const t=Math.min(1,elapsed/duration);
    const remaining=(1-t)**2*(1+2*t);
    s.cloud=cloud*remaining;
    s.love=love*remaining;
    return t>=1;
  };
}
export function createWind(s,reduced=false){
  let vx=0,vy=0,last=null;
  const reset=()=>{s.yaw=0;s.pitch=.32;vx=vy=0;last=null};
  reset();
  function sweep(hand,time){
    if(last&&time>last.t&&time-last.t<230){
      const dt=(time-last.t)/1000;
      const dx=hand.px-last.x,dy=hand.py-last.y;
      // Slow movement aims the cursor. A quick wave imparts angular velocity.
      if(hypot(dx,dy)<.22){
        const speed=hypot(dx,dy)/Math.max(.025,dt);
        const k=Math.max(0,Math.min(1,(speed-.48)/.56));
        if(k>0){
          vx=limit(vx*.62-dx/dt*1.8*k,3.7);
          vy=limit(vy*.59+dy/dt*1.44*k,2.25);
        }
      }
    }
    last={x:hand.px,y:hand.py,t:time};
    return abs(vx)+abs(vy)>.84;
  }
  return {reset,sweep,release(){last=null},
    drag(dx,dy){s.yaw-=dx;s.pitch=limit(s.pitch+dy,1.26);vx=vy=0},
    step(dt,stop=false){
      if(stop){vx=vy=0;last=null;return}
      s.yaw+=dt*(vx+(reduced?0:.138));
      s.pitch=limit(s.pitch+vy*dt,1.26);
      vx*=exp(-3*dt);vy*=exp(-3.6*dt);
    }
  };
}
export function target(cards,x,y,previous){
  let picked=null,best=Infinity;
  for(const c of cards){
    if(!c.selectable)continue;
    // A foreground print wins over a dim one when their projections cross.
    const score=hypot(c.x-x,c.y-y)-c.size*.26-c.depth*9-(c===previous?12:0);
    if(score<best){best=score;picked=c}
  }
  return picked;
}
