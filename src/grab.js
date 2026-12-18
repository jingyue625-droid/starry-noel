// Use the palm, not the fingertip that moves inward during a pinch.
export function palmPointer(h,width,height){
  const clamp=n=>Math.min(.98,Math.max(.02,n));
  return {x:clamp(.5+(h.px-.5)*1.65)*width,y:clamp(.5+(h.py-.56)*1.72)*height};
}
export function createGrab(){
  let last='',since=0,sent=false,previous=-Infinity;
  function reset(){last='';sent=false;previous=-Infinity}
  return {reset,step(h,t,viewing,allowPick=true){
    // Recall takes priority over the viewer's open/close debounce. One lost
    // frame is harmless, but require a fresh positive sample to trigger.
    if(last==='tree'&&t>=previous&&t-previous<=200&&!h?.fist&&!h?.open&&!h?.point&&!h?.pinch)return '';
    const event=h?.fist?'tree':!h||!allowPick?'':viewing?(h.open?'release':''):(h.pinch?'grab':'');
    if(last!==event||t-previous>(event==='tree'?200:300)||t<previous){
      last=event;since=t;sent=false;
    }
    previous=t;
    const wait=event==='tree'?125:event==='grab'?90:320;
    if(!event||sent||t-since<wait)return '';
    sent=true;return event;
  }};
}
