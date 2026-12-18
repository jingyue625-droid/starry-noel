// Coordinates are in units of the shorter viewport / camera dimension.
// Accumulate turning of the stroke tangent rather than imposing a fixed centre.
// A small dead zone ignores jitter, and an abrupt reversal is not a half-circle.
const TAU=Math.PI*2;
export function circleMeter(){
  let anchor, heading, last, source, run=0, best=0, total=0, direction=1;
  function release(){
    anchor=null; heading=null; run=best=0;
  }
  function push(x,y,time,device){
    if(device!==source||time-last>380||time<last)release();
    source=device;last=time;
    if(!anchor){anchor={x,y};return total}
    const dx=x-anchor.x,dy=y-anchor.y,length=Math.hypot(dx,dy);
    if(length<(device==='camera'?.043:.029))return total;
    anchor={x,y};
    if(length>.36){release();return total}
    const next=Math.atan2(dy,dx);
    if(heading!==null){
      const d=next-heading;
      let bend=Math.atan2(Math.sin(d),Math.cos(d));
      if(Math.abs(bend)>2.25){
        run=best=0;
      }else{
        // Require sustained curvature and enough arc length to rule out tremor.
        run+=Math.sign(bend)*Math.min(Math.abs(bend),length*17);
        if(Math.abs(run)>.56 && Math.abs(run)>best){
          // The first chord has no previous heading. Compensate for its
          // missing turn only after a continuous half-circle.
          const bonus=best<Math.PI&&Math.abs(run)>=Math.PI?Math.min(.48,Math.abs(bend)):0;
          const delta=Math.abs(run)-best+bonus;
          total=Math.min(1,total+delta/(TAU*2.87));
          direction=Math.sign(run);best=Math.abs(run);
        }
      }
    }
    heading=next;
    return total;
  }
  return {push,release,get direction(){return direction}};
}
export function createOpening(){
  let meter=circleMeter(), target=0, elapsed=0, exploded=false, shown=false, automatic=false;
  function reset(){
    meter=circleMeter();target=elapsed=0;
    automatic=exploded=shown=false;
  }
  function trace(x,y,t,device){
    if(!automatic&&target<1)target=meter.push(x,y,t,device);
  }
  function tick(state,dt){
    if(automatic)target=Math.min(1,target+dt/6.6);
    const step=Math.min(dt*.5,(target-state.growth)*(1-Math.exp(-dt*7)));
    state.growth+=Math.max(0,step);
    if(target===1&&state.growth>.998)state.growth=1;
    let burst=false,show=false;
    if(state.growth===1){
      elapsed+=dt;
      const k=Math.max(0,Math.min(1,(elapsed-.22)/.67));
      state.star=k*k*(3-2*k);
      state.flash=Math.max(0,1-Math.abs(elapsed-.84)/.64)**2;
      if(!exploded&&elapsed>=1.2){exploded=true;burst=true}
      if(!shown&&elapsed>=1.84){shown=true;show=true}
    }
    return {burst,show};
  }
  return {tick,trace,reset,release:()=>meter.release(),
    toggle(){automatic=!automatic;meter.release();return automatic},
    get target(){return target},get direction(){return meter.direction},
    get automatic(){return automatic}};
}
