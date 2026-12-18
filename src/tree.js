import {makeFinery} from './finery.js';
import * as T from '../vendor/three.module.min.js';

import {camera as cloudCamera} from './nebula.js';

const tau=2*Math.PI, {sin,cos,pow,sqrt}=Math;
function geometry(){
  let seed=7212;
  const R=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const jitter=()=>R()+R()+R()-1.5;
  const tree=[],traits=[],mist=[],heart=[];
  // Lengths are relative to crown height. Each seed has a permanent home
  // in all three forms so reversing a morph never respawns the particles.
  function add(x,y,z,size,light,kind){
    tree.push(x,y,z);
    const q=R(),az=R()*tau,seed=R(),arm=R(),blur=jitter(),lift=jitter();
    // Luminous braided spiral arms, an outer shell, and diffuse inner dust.
    if(arm<.54){
      const r=.038+.96*seed**.71;
      const swirl=Math.floor(arm*7.4)*tau/4+r*6.55+blur*(.18+.3*r);
      mist.push(r*cos(swirl),lift*(.13+.22*(1-r))+.19*sin(swirl*2.0+r*2.)*r,r*sin(swirl));
    }else{
      const r=arm>.90?.91+.09*seed:seed**.42;
      const lat=(arm>.90?(arm-.90)/.10:(arm-.54)/.36)*2-1;
      const d=r*sqrt(Math.max(0,1-lat*lat));
      mist.push(d*cos(az),r*lat,d*sin(az));
    }
    let h=R()*tau;
    // Arc length weighting prevents the parametric cusps forming a vertical seam.
    for(let i=0;i<6 && R()>Math.min(1,Math.abs(sin(h))*1.5);i++)h=R()*tau;
    let f=R()<.43? .98+jitter()*.038:.65+.36*sqrt(R()), v=cos(h);
    heart.push(.4*pow(sin(h),3)*f,(13*v-5*cos(2*h)-2*cos(3*h)-cos(4*h))*.025*f+.048,sqrt(1-Math.min(f,1)**2)*jitter()*.2);
    traits.push(size,light,kind,q);
  }
  // Tapering tiers of individual drooping boughs, with paired sprays of ice needles.
  for(let tier=0;tier<15;tier++){
    const u=(tier+1)/15, n=9+Math.floor(u*17), phase=R()*tau;
    for(let b=0;b<n;b++){
      const theta=phase+(b+.24*jitter())*tau/n,
        rad=(.018+.342*pow(u,1.12))*(1+.13*jitter()),
        dy=.069+.105*u, level=.495-.927*u+.022*jitter(),
        bend=jitter()*.25;
      for(let k=0;k<24+u*28;k++){
        const f=R()**.68, side=k%2?1:-1;
        const l=(.15+.85*R())*(1-f*.81), aa=theta+f*bend;
        const x=rad*f, y=level+dy*(1-f)**1.35+.012*sin(f*9+theta*4);
        const frost=R(),bright=(.28+.72*f)*(.5+R()*.85);
        for(let j=0;j<7;j++){
          let w=R(), tip=l*w, d=x+tip*rad*.32+jitter()*.009,
            off=side*tip*(.024+.074*u)+.009*jitter(),
            yy=y+tip*(.026+jitter()*.052)-.022*w*w+.013*jitter();
          add(cos(aa)*d-sin(aa)*off,yy,sin(aa)*d+cos(aa)*off,
            .75+R()**3*1.95,(.23+.83*R()**2)*bright*(.58+frost),R()<.034?1:0);
        }
      }
    }
  }
  // Alternating clusters of fairy lights, pearls, and small glints.
  for(let j=0;j<2050;j++){
    let u=R()**.61, a=tau*R(), r=(.025+.35*u**1.1)*(.7+.33*R());
    let lamp=R(), type=lamp<.16?2:lamp<.53?1:3;
    add(cos(a)*r,.492-.945*u,sin(a)*r,type===2?3+R()**2*7:1+R()**3*3,.36+R()*.84,type);
  }
  for(let i=0;i<9500;i++){
    let t=R(), a=4.08*t*tau+.5, r=.012+.403*t**1.04;
    let fuzz=R()<.55?.002:.016, d=r+jitter()*fuzz*1.7;
    let y=.509-.983*t+jitter()*fuzz+.014*sin(a*2);
    add(d*cos(a),y,d*sin(a),.65+R()**3*1.65,.44+R()*.55,4);
  }
  const g=new T.BufferGeometry();
  for(let [k,arr,len] of [['position',tree,3],['attr',traits,4],['mist',mist,3],['heart',heart,3]])
    g.setAttribute(k,new T.Float32BufferAttribute(arr,len));
  return g;
}

const vertexShader=`
attribute vec4 attr;
attribute vec3 mist,heart;
uniform float time,angle,scale,cloud,love,tint,pixel,growth,spin;
uniform vec2 center,view,orbCenter,orbRadii,orbitAngles;
varying vec3 rgb;
varying float kind;
void main(){
  float q=attr.w;
  kind=attr.z;
  float s=time*(.6+q*.8)+q*957.;
  float p=cloud+love;
  float wave=sin(p*3.14159);
  // Each particle travels from the ice to its own branch. The upper
  // branches leave later and spiral farther before settling.
  float height=clamp((position.y+.49)/1.04,0.,1.);
  float launch=.768*height+q*.044;
  float arrive=.062+.895*height+.039*q;
  float flight=clamp((growth-launch)/(arrive-launch),0.,1.);
  if(flight<=0.){
    gl_Position=vec4(2.,2.,0.,1.);gl_PointSize=1.;rgb=vec3(0.);return;
  }
  float eased=flight*flight*(3.-2.*flight);
  float wind=sin(3.14159*flight);
  float arc=q*178.+spin*(flight*5.6+growth*5.)+time*.36;
  float radius=.49-.17*q+.064*sin(q*75.)-.28*height*eased;
  vec3 ground=vec3(cos(arc)*radius,-.51+.014*sin(arc*4.),sin(arc)*radius);
  vec3 v=mix(ground,position,eased);
  v.y+=wind*(.016+.045*q);
  v*=1.-p;
  float turn=angle+spin*wind*(.48+height*.78)+wave*(.9+q*.7);
  float a=turn+wave*q*2.;
  vec3 u=vec3(v.x*cos(a)-v.z*sin(a),v.y,v.x*sin(a)+v.z*cos(a));
  u=vec3(u.x,u.y*.988-u.z*.155,u.z*.988+u.y*.155);
  vec3 neb=mist+.009*vec3(sin(s),cos(s*1.13),sin(s*.6));
  float yaw=orbitAngles.x+wave*.85*(q-.5);
  float pitch=orbitAngles.y;
  vec3 orb=vec3(neb.x*cos(yaw)-neb.z*sin(yaw),neb.y,neb.x*sin(yaw)+neb.z*cos(yaw));
  orb.yz=mat2(cos(pitch),sin(pitch),-sin(pitch),cos(pitch))*orb.yz;
  orb.xy=mat2(.984,.178,-.178,.984)*orb.xy;
  float perspectiveSize=1./(1.-.36*orb.z);
  float beat=1.+.033*pow(max(sin(time*3.1),0.),5.);
  u+=heart*love*beat;
  u.x+=love*(sin(angle)*heart.z*.45+sin(s)*.003);
  u.y+=love*.004*sin(s);
  u+=wave*vec3(sin(q*127.),cos(q*437.),sin(s))*.18;
  u+=vec3(sin(s),cos(s*1.4),0.)*(.001+cloud*.014+love*.004);
  float depth=mix(clamp(.56+u.z*1.95,.13,1.),clamp(.58+orb.z*.66,.12,1.),cloud);
  float front=smoothstep(-.12,.07,u.z);
  vec2 xy=mix(center,orbCenter,cloud)+u.xy*scale*(1.+.11*u.z);
  xy+=orb.xy*orbRadii*perspectiveSize*cloud;
  gl_Position=vec4(xy/view*2.-1.,0.,1.);
  float flicker=.73+.27*sin(s*2.7);
  float sparkle=pow(max(0.,sin(s*3.5)),14.);
  vec3 cold=mix(vec3(.32,.57,1.),vec3(.92,.99,1.),q*q);
  vec3 rose=mix(vec3(1.,.18,.45),vec3(1.,.84,.96),q);
  vec3 gold=mix(vec3(1.,.4,.08),vec3(1.,.95,.65),q);
  vec3 hue=mix(mix(cold,rose,min(tint,1.)),gold,max(0.,tint-1.));
  if(kind==1.||kind==4.)hue=mix(vec3(1.,.46,.12),vec3(1.,.94,.64),q);
  if(kind==2.)hue=q<.45?vec3(1.,.52,.19):q<.76?vec3(1.,.3,.36):vec3(.48,.8,1.);
  if(kind==3.)hue=vec3(.83,.96,1.);
  hue=mix(hue,rose,love*.86);
  float brightness=attr.y*(.32+.85*depth)*flicker;
  if(kind==4.)brightness*=.24+.76*front;
  float sz=attr.x;
  if(kind==3.||kind==2.){brightness*=1.+sparkle*1.65;sz*=1.+sparkle*.46;}
  if(kind==0.)brightness*=1.1+smoothstep(-.1,.45,-position.y)*.7;
  brightness*=1.-.25*love-.1*cloud;
  brightness*=1.+cloud*(.46+sparkle*1.4);
  float halo=smoothstep(.56,1.,length(mist));
  hue=mix(hue,mix(vec3(.47,.65,1.),vec3(1.,.60,.30),q),cloud*(kind==0.?.19:0.));
  // A portrait viewport packs the same dust into a smaller area.
  float densityGain=mix(.51,.97,smoothstep(.72,2.1,orbRadii.x/orbRadii.y));
  brightness*=mix(1.,densityGain*(.80+.5*halo),cloud);
  sz*=mix(1.,perspectiveSize*1.09,cloud);
  hue=mix(hue,vec3(1.,.68,.29),.82*wind);
  brightness*=smoothstep(0.,.23,flight)*(.24+.76*smoothstep(.42,.98,flight)+wind*pow(q,7.)*1.24);
  gl_PointSize=clamp(sz*scale/530.*pixel*(.73+.37*depth)*(kind==2.?4.:2.15),1.3,90.);
  rgb=hue*brightness;
}`;
const fragmentShader=`
varying vec3 rgb;
varying float kind;
void main(){
  vec2 v=abs(gl_PointCoord*2.-1.);
  float r=length(v);
  if(r>1.)discard;
  float k=exp(-r*r*5.0);
  if(kind==2.){
    k=.19*exp(-r*3.5)+1.3*exp(-r*r*85.)+.34*exp(-r*6.);
    k+=.36*exp(-min(v.x,v.y)*55.)*(1.-r);
  }
  gl_FragColor=vec4(rgb*k,1.);
}`;

export function makeTree(canvas){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:false,premultipliedAlpha:true});
  const scene=new T.Scene(), camera=new T.Camera(),finery=makeFinery();
  const uni={};
  for(const k of ['view','center','time','pixel','cloud','love','scale','angle','tint','growth','spin'])uni[k]={value:0};
  uni.view.value=new T.Vector2();uni.center.value=new T.Vector2();
  for(const k of ['orbCenter','orbRadii','orbitAngles'])uni[k]={value:new T.Vector2()};
  const mat=new T.ShaderMaterial({uniforms:uni,vertexShader,fragmentShader,transparent:true,
    depthTest:false,depthWrite:false,blending:T.AdditiveBlending});
  const points=new T.Points(geometry(),mat);points.frustumCulled=false;scene.add(points);
  const label=new T.Points(new T.BufferGeometry(),new T.ShaderMaterial({
    uniforms:uni,transparent:true,depthTest:false,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float time,love,scale,pixel;
      uniform vec2 center,view;
      varying float light;
      void main(){
        float phase=position.z*437.;
        vec2 p=position.xy;
        p+=vec2(cos(phase),sin(phase))*(.25*(1.-love)+.0008*sin(time*2.+phase));
        light=smoothstep(.57,.98,love)*(.6+.4*sin(phase+time*3.));
        gl_Position=vec4((center+p*scale)/view*2.-1.,0.,1.);
        gl_PointSize=max(1.2,pixel*scale*.005);
      }`,
    fragmentShader:`
      varying float light;
      void main(){
        vec2 d=gl_PointCoord-.5;
        gl_FragColor=vec4(vec3(1.,.83,.56)*light*exp(-dot(d,d)*16.),1.);
      }`
  }));
  label.frustumCulled=false;scene.add(label);
  return {
    label(text){
      const c=document.createElement('canvas');c.width=1024;c.height=320;
      const ctx=c.getContext('2d');
      ctx.font='bold 200px "Songti SC", Georgia, serif';ctx.textAlign='center';ctx.textBaseline='middle';
      const size=Math.min(200,Math.floor(200*900/Math.max(1,ctx.measureText(text).width)));
      ctx.font='bold '+size+'px "Songti SC", Georgia, serif';
      const width=Math.min(900,ctx.measureText(text).width);
      ctx.fillText(text,512,160,900);
      const pixels=ctx.getImageData(0,0,1024,320).data, data=[];
      let k=Math.min(.00065,.48/width);
      const step=size<135?1:2;
      for(let y=0;y<320;y+=step)for(let x=0;x<1024;x+=step){
        if(pixels[(y*1024+x)*4+3]>95)data.push((x-512)*k,.046-(y-160)*k,Math.random())
      }
      label.geometry.dispose();label.geometry=new T.BufferGeometry();
      label.geometry.setAttribute('position',new T.Float32BufferAttribute(data,3));
    },
    resize(w,h,pixel){
      renderer.setPixelRatio(pixel);renderer.setSize(w,h,false);
      uni.pixel.value=pixel;uni.view.value.set(w,h);
    },
    draw(state){
      uni.center.value.set(state.x,state.h-state.y);
      const eye=cloudCamera(state);
      uni.orbCenter.value.set(eye.cx,state.h-eye.cy);
      uni.orbRadii.value.set(eye.rx,eye.ry);
      uni.orbitAngles.value.set(eye.yaw,eye.pitch);
      for(let k of ['time','scale','cloud','love','angle','tint','growth','spin'])uni[k].value=state[k];
      label.visible=state.love>.56;renderer.render(scene,camera);finery(renderer,state);
    }
  }
}
