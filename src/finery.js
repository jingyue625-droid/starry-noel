import * as T from '../vendor/three.module.min.js';
import {ribbonAt,smooth} from './holiday.js';
const {PI,sin,cos}=Math;
const V=(...p)=>new T.Vector3(...p);

// Each satin strip twists slightly across its width. The two narrow selvedges
// catch highlights, and the far side fades behind the particle branches.
function sash(side){
  const pos=[],uv=[],indices=[],steps=620;
  for(let i=0;i<=steps;i++){
    const u=i/steps,v=ribbonAt(u,side),w=(.004+.005*u)*(side===1?1:.84);
    const twist=.42*sin(u*32+side)+.16;
    for(const sign of [-1,1]){
      const f=1+sign*w*sin(twist)/Math.hypot(v.x,v.z);
      pos.push(v.x*f,v.y+sign*w*cos(twist),v.z*f);uv.push(u,sign);
    }
    const j=2*i;
    if(i)indices.push(j-2,j-1,j,j,j-1,j+1);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);
  const mat=new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,forceSinglePass:true,
    uniforms:{red:{value:side===1?1:0},end:{value:0},clock:{value:0},alpha:{value:0}},
    vertexShader:`
      varying vec2 st;
      varying float depth;
      void main(){
        st=uv;
        vec4 p=modelViewMatrix*vec4(position,1.);
        depth=(modelMatrix*vec4(position,1.)).z/length(modelMatrix[0].xyz);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 st;
      varying float depth;
      uniform float red,end,clock,alpha;
      void main(){
        float d=end-st.x;
        if(d<0.)discard;
        float v=abs(st.y);
        float gleam=pow(.5+.5*cos(st.x*50.+sin(st.x*19.)*2.-clock*1.8),5.);
        float front=smoothstep(-.10,.06,depth);
        vec3 fabric=mix(vec3(1.,.68,.19),vec3(.94,.035,.145),red);
        fabric*=.79+.21*cos(st.y*3.+.5)+.21*gleam;
        fabric+=vec3(.5,.34,.25)*gleam+vec3(.13,.07,.03)*sin(st.y*4.);
        fabric=mix(fabric,vec3(1.,.91,.56),smoothstep(.63,.88,v)*.9);
        fabric+=vec3(.97,.78,.45)*exp(-d*115.);
        gl_FragColor=vec4(fabric,alpha*(.14+.86*front)*smoothstep(0.,.01,d));
      }`
  });
  const mesh=new T.Mesh(geometry,mat);
  mesh.renderOrder=1;
  return mesh;
}

function batch(parent,geometry,count,shine=48){
  const mat=new T.MeshPhongMaterial({vertexColors:!!geometry.attributes.color,shininess:shine,specular:0xffead2,transparent:true});
  const mesh=new T.InstancedMesh(geometry,mat,count);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled=false;mesh.renderOrder=2;parent.add(mesh);
  const color=new T.Color();
  mesh.count=0;
  return {
    start(alpha){mesh.count=0;mat.opacity=alpha},
    put(matrix,tint){
      const n=mesh.count++;
      mesh.setMatrixAt(n,matrix);
      mesh.setColorAt(n,color.set(tint));
    },
    done(){mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true}
  };
}
function candy(){
  const path=new T.CurvePath();
  path.add(new T.LineCurve3(V(0,-.59,0),V(0,.28,0)));
  path.add(new T.CubicBezierCurve3(V(0,.28,0),V(0,.64,0),V(.39,.61,0),V(.39,.28,0)));
  const g=new T.TubeGeometry(path,54,.068,9,false);
  const colors=[];
  for(let i=0;i<g.attributes.uv.count;i++){
    const u=g.attributes.uv.getX(i),v=g.attributes.uv.getY(i);
    const red=sin((u*7+v)*PI*2)>.1;
    colors.push(1,red ? .018 : .91,red ? .05 : .77);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  return g;
}
function bow(){
  const path=new T.CubicBezierCurve3(V(0,0,0),V(.51,.56,.12),V(.57,-.04,.02),V(0,0,0));
  return new T.TubeGeometry(path,20,.044,7,false);
}

export function makeFinery(){
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,20);
  camera.position.z=6;
  const body=new T.Group(),crown=new T.Group();
  scene.add(body);body.rotation.x=.1556;body.add(crown);
  const strips=[sash(1),sash(-1)];crown.add(...strips);
  const key=new T.DirectionalLight(0xffedd7,2.15);key.position.set(-4,7,5);
  const rim=new T.DirectionalLight(0xffeac9,1.42);rim.position.set(4,2,-2);
  scene.add(key,rim,new T.HemisphereLight(0xfff8ed,0xdac8ea,1.43));
  const balls=batch(crown,new T.SphereGeometry(1,18,12),66,74);
  const caps=batch(crown,new T.CylinderGeometry(.31,.33,.38,10),66);
  const canes=batch(crown,candy(),12);
  const boxes=batch(scene,new T.BoxGeometry(),34*5);
  const knots=batch(scene,new T.SphereGeometry(.092,10,8),34);
  const bows=batch(scene,bow(),68);
  const parts=[balls,caps,canes,boxes,knots,bows];
  const colors=[0xe91a41,0xffb41e,0x1fbc92,0xd92038,0xffeac0,0x427be3,0xff5476];
  const wraps=[0xb50e2e,0x098268,0xffd695,0x265ca4,0xc42752,0x228b77,0xea3b35];
  const gold=0xffcb61,ivory=0xfff3d7;
  const obj=new T.Object3D(),piece=new T.Object3D(),matrix=new T.Matrix4();
  function part(batch,color,x,y,z,w=1,h=1,d=1,ry=0){
    piece.position.set(x,y,z);piece.scale.set(w,h,d);piece.rotation.set(0,ry,0);
    piece.updateMatrix();batch.put(matrix.multiplyMatrices(obj.matrix,piece.matrix),color);
  }
  function gift(p){
    const k=p.id,paper=wraps[k%wraps.length];
    const silk=k%7===2?0xd51a33:k%4===1?ivory:gold;
    obj.position.set(p.x,p.y,p.z);
    obj.rotation.set(.24+p.tilt,p.spin,p.tilt*.72);
    obj.scale.set(p.size,p.size*(.91+.18*sin(k*7)),p.size);
    obj.updateMatrix();
    part(boxes,paper,0,-.054,0,.91,.76,.91);
    part(boxes,paper,0,.34,0,1,.205,1);
    part(boxes,silk,0,.015,0,.154,.87,1.008);
    part(boxes,silk,0,.015,0,1.008,.875,.15);
    part(boxes,silk,0,.254,0,1.01,.024,1.01);
    part(bows,silk,0,.47,0);
    part(bows,silk,0,.47,0,1,1,1,PI);
    part(knots,silk,0,.49,0);
  }
  return (renderer,s)=>{
    const alpha=smooth(1-(s.cloud+s.love)*2);
    if(!alpha||(!s.trim&&!s.parcels.length))return;
    const {x,y,w,h,scale:z,angle,time,trim}=s;
    camera.left=-x/z;camera.right=(w-x)/z;camera.top=y/z;camera.bottom=(y-h)/z;
    camera.updateProjectionMatrix();crown.rotation.y=-angle;
    for(const part of parts)part.start(alpha);
    body.visible=trim>0;
    if(trim>0){
      for(const strip of strips){
        const u=strip.material.uniforms;u.alpha.value=alpha;u.end.value=trim;u.clock.value=time;
      }
      for(let i=0;i<76;i++){
        const u=.087+.889*((i+.5)/76)**.71,a=i*2.39996+.7;
        const r=.025+u*(.345+.036*sin(i*32.7));
        const front=smooth((sin(a+angle)+.4)*2.35);
        const f=(trim-u-.012)/.101;
        const size=(.011+.010*u+.0035*cos(i*3.6))*front*smooth(f)*(1+.26*sin(PI*Math.min(1,Math.max(0,f))));
        if(size<.0002)continue;
        obj.position.set(r*cos(a),.485-.922*u,r*sin(a));
        obj.scale.setScalar(size);
        if(i%7===2){
          obj.rotation.set(0,-angle,.34*sin(a+time*.67));obj.updateMatrix();
          part(canes,0xffffff,0,0,0,3.34,3.34,3.34);
        }else{
          obj.rotation.set(0,0,0);obj.updateMatrix();
          balls.put(obj.matrix,colors[(i*5+Math.floor(i/8))%7]);
          part(caps,gold,0,1.05,0);
        }
      }
    }
    s.parcels.forEach(gift);
    for(const part of parts)part.done();
    renderer.autoClear=false;renderer.clearDepth();
    renderer.render(scene,camera);renderer.autoClear=true;
  };
}
