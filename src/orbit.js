// Golden comet around the suggested path and a separate trail bound to the
// actual fingertip. The guidance dissolves as the first branches are formed.
const tau=Math.PI*2;
const grains=Array.from({length:1700},()=>[Math.random(),Math.random(),Math.random()]);
let trail=[];
export function traceLight(x,y,now){
  if(trail.length && now-trail.at(-1).born>.24)trail=[];
  trail.push({x,y,born:now});if(trail.length>90)trail.shift();
}
export function clearTrail(){trail=[]}
export function paintOrbit(c,state,sun,white,flare){
  const {x,y,base:z,time:t,growth:g,clock}=state;
  const fade=Math.max(0,1-g*4.7);
  c.save();
  if(fade>0){
    const r=z*.237,phase=t*2.14-1;
    c.strokeStyle='#ffedb6';c.lineWidth=.85;c.globalAlpha=.39*fade;
    c.beginPath();c.arc(x,y,r,0,tau);c.stroke();
    for(let i=0;i<grains.length;i++){
      const [u,v,b]=grains[i],a=phase-u*tau;
      const rad=r*(1+(v-.5)*(.04+.49*b**5)*(.6+.42*Math.sin(3*a+t)));
      const px=x+rad*Math.cos(a),py=y+rad*Math.sin(a),l=1.5+.6*Math.sin(t*3+b*34);
      c.globalAlpha=fade*(.14+.85*(1-u)**3)*(.3+.7*v);
      c.fillStyle=i%5?'#ffda8a':'#fffef2';c.fillRect(px,py,l,l);
      if(i%16===0)c.drawImage(sun,px-10,py-10,20,20);
    }
    for(let i=0;i<74;i++){
      const a=phase-i*.015,px=x+r*Math.cos(a),py=y+r*Math.sin(a);
      c.globalAlpha=fade*.32*(1-i/74)**2;
      c.drawImage(sun,px-17,py-17,34,34)
    }
    const px=x+r*Math.cos(phase),py=y+r*Math.sin(phase);
    c.globalAlpha=fade;
    c.drawImage(sun,px-38,py-38,76,76);c.drawImage(white,px-11,py-11,22,22);
    flare(c,px,py,.055*z);
    for(let i=0;i<5;i++){
      let a=i*1.256+t*.32;
      c.globalAlpha=fade*(.55+.45*Math.sin(t*2+i));
      flare(c,x+r*Math.cos(a),y+r*Math.sin(a),.021*z);
    }
  }
  if(g>0&&g<1){
    // A moving rim follows the height currently being woven.
    const front=Math.max(0,(g-.04)/.94),cy=y+z*(.495-front*1.025);
    const radius=z*(.432-.39*front),a0=g*tau*3*state.spin+t*.24;
    const opacity=Math.min(1,g*15,(1-g)*15);
    for(const [u,v,b] of grains){
      const a=a0-u*tau;
      const d=radius+z*(v-.5)*(.018+.079*b**4);
      const px=x+d*Math.cos(a),py=cy+d*Math.sin(a)*.15+(b-.5)*z*.04;
      c.globalAlpha=opacity*(.22+.76*(1-u)**3)*v;
      c.fillStyle='#ffdda1';c.fillRect(px,py,1.35,1.35);
      if(b>.93)c.drawImage(sun,px-9,py-9,18,18);
    }
    const sx=x+radius*Math.cos(a0),sy=cy+radius*Math.sin(a0)*.15;
    c.globalAlpha=opacity;c.drawImage(sun,sx-38,sy-38,76,76);flare(c,sx,sy,z*.033);
  }
  trail=trail.filter(p=>clock-p.born<.54);
  c.strokeStyle='#fff1ba';c.lineCap='round';
  trail.forEach(({x,y,born},i)=>{
    const life=1-(clock-born)/.54;
    const prev=trail[i-1];
    c.globalAlpha=life**2;
    if(prev&&Math.hypot(x-prev.x,y-prev.y)<z*.54){
      c.lineWidth=2.5*life;c.beginPath();c.moveTo(prev.x,prev.y);c.lineTo(x,y);c.stroke()
    }
    c.drawImage(sun,x-15,y-15,30,30);
    if(i===trail.length-1){flare(c,x,y,19);c.drawImage(white,x-9,y-9,18,18)}
  });
  c.restore()
}
