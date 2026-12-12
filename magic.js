import * as T from 'three';
import { audioEngine } from './audio.js';

export const spells=[
  ['circle','◎','星環護盾','劍指畫圓','畫一個圓後收筆'],
  ['triangle','△','三連火球','劍指畫三角','畫三角形後收筆'],
  ['lightning','ϟ','連鎖落雷','劍指畫閃電','畫鋸齒閃電後收筆'],
  ['sun','✹','深淵星核','張掌上抬','自然抬高手掌'],
  ['moon','☾','月刃','張掌橫揮','向左或向右揮掌']
];

function glowSprite(color=0xffffff){ const c=document.createElement('canvas'); c.width=c.height=128; const g=c.getContext('2d'); const grad=g.createRadialGradient(64,64,4,64,64,64); grad.addColorStop(0,'rgba(255,255,255,1)'); grad.addColorStop(.2,'rgba(255,255,255,.9)'); grad.addColorStop(.5,`rgba(${(color>>16)&255},${(color>>8)&255},${color&255},.4)`); grad.addColorStop(1,'rgba(0,0,0,0)'); g.fillStyle=grad; g.fillRect(0,0,128,128); return new T.CanvasTexture(c); }

class RibbonTrail {
  constructor(scene,camera){
    this.camera=camera; this.max=25; this.points=[]; this.width=.04; this.side=new T.Vector3(); this.dir=new T.Vector3(); this.eye=new T.Vector3();
    const pos=new Float32Array(this.max*2*3), uv=new Float32Array(this.max*2*2), idx=[];
    for(let i=0;i<this.max;i++){ uv.set([0,i/(this.max-1),1,i/(this.max-1)],i*4); if(i<this.max-1){ const a=i*2; idx.push(a,a+1,a+2,a+1,a+3,a+2); } }
    const geo=new T.BufferGeometry(); geo.setAttribute('position',new T.BufferAttribute(pos,3)); geo.setAttribute('uv',new T.BufferAttribute(uv,2)); geo.setIndex(idx);
    this.ribbon=new T.Mesh(geo,new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,vertexShader:'varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);} ',fragmentShader:'varying vec2 vUv; void main(){ float w = 1.0 - abs(vUv.x*2.0-1.0); float a = pow(vUv.y,0.55) * pow(w,1.7); vec3 c = mix(vec3(0.34,0.72,1.0), vec3(0.95,1.0,1.0), pow(vUv.y,0.4)); gl_FragColor = vec4(c,a*0.95); }'})); this.ribbon.visible=false; this.ribbon.frustumCulled=false; scene.add(this.ribbon);
    const pgeo=new T.BufferGeometry(); this.starPos=new Float32Array(this.max*4*3); pgeo.setAttribute('position',new T.BufferAttribute(this.starPos,3)); this.stars=new T.Points(pgeo,new T.PointsMaterial({map:glowSprite(0xbfefff),size:.032,color:0xbcecff,transparent:true,opacity:.7,depthWrite:false,blending:T.AdditiveBlending})); this.stars.visible=false; this.stars.frustumCulled=false; scene.add(this.stars);
  }
  start(){ this.points.length=0; }
  stop(){ this.points.length=0; this.ribbon.visible=this.stars.visible=false; }
  push(p){ const last=this.points.at(-1); if(last && last.distanceToSquared(p)<0.0005) return; this.points.push(p.clone()); if(this.points.length>this.max) this.points.shift(); this.rebuild(); }
  rebuild(){ if(this.points.length<2){ this.ribbon.visible=this.stars.visible=false; return; } this.ribbon.visible=this.stars.visible=true; this.camera.getWorldPosition(this.eye); const arr=this.ribbon.geometry.attributes.position.array; for(let i=0;i<this.max;i++){ const j=Math.max(0,i-(this.max-this.points.length)); const p=this.points[j]||this.points[0]; const prev=this.points[Math.max(0,j-1)]||p, next=this.points[Math.min(this.points.length-1,j+1)]||p; this.dir.subVectors(next,prev).normalize(); this.side.subVectors(this.eye,p).cross(this.dir).normalize().multiplyScalar(this.width*(.28+.72*i/this.max)); arr.set([p.x+this.side.x,p.y+this.side.y,p.z+this.side.z,p.x-this.side.x,p.y-this.side.y,p.z-this.side.z],i*6); }
    this.ribbon.geometry.attributes.position.needsUpdate=true;
    for(let i=0;i<this.max*4;i++){ const p=this.points[Math.floor(i/4)]||this.points.at(-1); const j=(i%4)*.008; this.starPos[i*3]=p.x+(Math.random()-.5)*j; this.starPos[i*3+1]=p.y+(Math.random()-.5)*j; this.starPos[i*3+2]=p.z+(Math.random()-.5)*j; }
    this.stars.geometry.attributes.position.needsUpdate=true;
  }
}

export function magic(scene,camera,flash){
  const audio=audioEngine();
  const trail=new RibbonTrail(scene,camera);
  const active=[]; const frozen=[]; let hitstop=0, shake=0;
  const light=new T.PointLight(0x8dcfff,0,8,2); scene.add(light);
  const texBlue=glowSprite(0x8ecfff), texGold=glowSprite(0xffc878), texRose=glowSprite(0xffd0eb);
  const yAxis=new T.Vector3(0,1,0);
  function poolPush(obj){ active.push(obj); return obj; }

  function emit(id,origin,dir){
    if(id==='circle'){ audio.sound('circle',.7); const ring=new T.Mesh(new T.TorusGeometry(.28,.028,8,48),new T.MeshBasicMaterial({color:0x8fcfff,transparent:true,opacity:.85,blending:T.AdditiveBlending,depthWrite:false})); ring.position.copy(origin).addScaledVector(dir,.38); ring.quaternion.copy(camera.quaternion); scene.add(ring); poolPush({ttl:.85,t:0,obj:ring,update(dt){ this.t+=dt; const k=this.t/this.ttl; ring.scale.setScalar(.3+2.2*(1-Math.pow(1-k,3))); ring.material.opacity=(1-k)*.8; light.position.copy(ring.position); light.color.setHex(0x8dcfff); light.intensity=5*(1-k); return k<1; }}); return; }
    if(id==='triangle'){ audio.sound('sun',.65); for(let i=0;i<3;i++){ const m=new T.Sprite(new T.SpriteMaterial({map:texGold,color:0xffad72,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:.8})); m.scale.setScalar(.24); m.position.copy(origin); scene.add(m); const d=dir.clone().applyAxisAngle(yAxis,(i-1)*.12); poolPush({ttl:1,t:-i*.08,obj:m,update(dt){ this.t+=dt; if(this.t<0) return true; const k=this.t/this.ttl, e=k===0?0:1-Math.pow(2,-10*k); m.position.copy(origin).addScaledVector(d,.4+e*6.4); m.scale.setScalar(.18+.15*(1-k)); m.material.opacity=(1-k)*.82; return k<1; }});} return; }
    if(id==='lightning'){ audio.sound('lightning',.8); for(let i=0;i<3;i++){ const group=new T.Group(); const bolt=new T.Mesh(new T.CylinderGeometry(.018,.045,1.65,6),new T.MeshBasicMaterial({color:0xc7caff,transparent:true,opacity:.86,blending:T.AdditiveBlending,depthWrite:false})); group.add(bolt); group.position.copy(origin).addScaledVector(dir,3+i*1.4).add(new T.Vector3((i-1)*.45,2.5,0)); bolt.quaternion.setFromUnitVectors(yAxis,new T.Vector3(0,-1,0)); scene.add(group); poolPush({ttl:.62,t:-i*.08,obj:group,update(dt){ this.t+=dt; if(this.t<0)return true; const k=this.t/this.ttl; group.position.y-=dt*5.5; bolt.material.opacity=(1-k)*.9; light.position.copy(group.position); light.color.setHex(0xc7caff); light.intensity=8*(1-k); return k<1; }});} shake=.06; hitstop=.04; return; }
    if(id==='sun'){ audio.sound('sun',.85); const g=new T.Group(); const core=new T.Mesh(new T.SphereGeometry(.11,18,14),new T.MeshBasicMaterial({color:0xffd393,transparent:true,opacity:.88,blending:T.AdditiveBlending,depthWrite:false})); const halo=new T.Sprite(new T.SpriteMaterial({map:texGold,color:0xffd08a,transparent:true,opacity:.46,depthWrite:false,blending:T.AdditiveBlending})); halo.scale.setScalar(.72); g.add(core,halo); g.position.copy(origin).add(new T.Vector3(.04,.02,.02)); scene.add(g); poolPush({ttl:1.05,t:0,obj:g,update(dt){ this.t+=dt; const k=this.t/this.ttl, e=k===0?0:1-Math.pow(2,-10*k); g.position.copy(origin).addScaledVector(dir,.25+e*5.8); core.scale.setScalar(1+.4*e); halo.scale.setScalar(.72+1.1*e); core.material.opacity=.78*(1-k); halo.material.opacity=.34*(1-k); light.position.copy(g.position); light.color.setHex(0xffcf84); light.intensity=7*(1-k); flash.style.opacity=String(.04*(1-k)); return k<1; }}); return; }
    if(id==='moon'){ audio.sound('moon',.8); const arc=new T.Mesh(new T.TorusGeometry(.35,.03,8,56,Math.PI*1.18),new T.MeshBasicMaterial({color:0xffc6e2,transparent:true,opacity:.88,blending:T.AdditiveBlending,depthWrite:false})); arc.position.copy(origin).addScaledVector(dir,.45); arc.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),dir.clone().normalize()); scene.add(arc); poolPush({ttl:.9,t:0,obj:arc,update(dt){ this.t+=dt; const k=this.t/this.ttl,e=k===0?0:1-Math.pow(2,-10*k); arc.position.copy(origin).addScaledVector(dir,.45+e*6.2); arc.scale.setScalar(.7+1.3*e); arc.material.opacity=(1-k)*.86; light.position.copy(arc.position); light.color.setHex(0xffc6e2); light.intensity=6*(1-k); return k<1; }}); return; }
    audio.sound('confirm',.55); const m=new T.Sprite(new T.SpriteMaterial({map:texBlue,color:0x9ee4ff,transparent:true,opacity:.8,depthWrite:false,blending:T.AdditiveBlending})); m.scale.setScalar(.18); m.position.copy(origin); scene.add(m); poolPush({ttl:.7,t:0,obj:m,update(dt){ this.t+=dt; const k=this.t/this.ttl; m.position.copy(origin).addScaledVector(dir,5*k); m.material.opacity=(1-k)*.7; return k<1; }});
  }

  function freezeRune(points,color=0x9fe7ff){
    if(!points || points.length<4) return;
    const tube=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),Math.min(96, points.length*2),.013,6,false),new T.MeshBasicMaterial({color,transparent:true,opacity:.95,depthWrite:false,blending:T.AdditiveBlending})); scene.add(tube); frozen.push({obj:tube,t:0,ttl:.44}); audio.sound('confirm',.48);
  }

  function update(dt){
    if(hitstop>0){ hitstop=Math.max(0,hitstop-dt); dt*=.08; }
    shake=Math.max(0,shake-dt); camera.position.x=Math.sin(shake*230)*shake*.12;
    light.intensity*=Math.exp(-dt*7);
    for(let i=active.length-1;i>=0;i--){ if(!active[i].update(dt)){ scene.remove(active[i].obj); active.splice(i,1); } }
    for(let i=frozen.length-1;i>=0;i--){ const f=frozen[i]; f.t+=dt; const k=f.t/f.ttl; f.obj.material.opacity=(1-k)*.94; f.obj.scale.setScalar(1+.12*k); if(k>=1){ scene.remove(f.obj); frozen.splice(i,1); } }
    if(active.length===0) flash.style.opacity=String(Math.max(0,parseFloat(flash.style.opacity||0)-dt*.6));
  }

  return { trail, emit, freezeRune, update, unlock:()=>audio.unlock(), setVolume:v=>audio.setVolume(v), setMusic:v=>audio.setMusic(v), stop(){trail.stop(); active.splice(0).forEach(v=>scene.remove(v.obj)); frozen.splice(0).forEach(v=>scene.remove(v.obj)); light.intensity=0; audio.stop();} };
}
