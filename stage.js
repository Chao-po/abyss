import * as T from 'three';

function makeStoneTexture(){
  const c=document.createElement('canvas'); c.width=c.height=256; const g=c.getContext('2d');
  g.fillStyle='#222b34'; g.fillRect(0,0,256,256);
  for(let y=0;y<256;y+=30){ for(let x=0;x<256;x+=42){ g.fillStyle=`rgba(${40+Math.random()*16|0},${48+Math.random()*16|0},${56+Math.random()*16|0},1)`; g.fillRect(x+(Math.random()*5|0),y+(Math.random()*5|0),38,26); g.fillStyle='rgba(8,10,12,.18)'; g.fillRect(x,y,40,28); } }
  for(let i=0;i<4000;i++){ const a=50+Math.random()*30|0; g.fillStyle=`rgba(${a},${a+8},${a+18},${Math.random()*0.08})`; g.fillRect(Math.random()*256,Math.random()*256,1+Math.random()*2,1+Math.random()*2); }
  const t=new T.CanvasTexture(c); t.wrapS=t.wrapT=T.RepeatWrapping; t.repeat.set(3,3); return t;
}

export function stage(scene){
  scene.background=new T.Color(0x070b10); scene.fog=new T.FogExp2(0x070b10,.042);
  const hemi=new T.HemisphereLight(0x2a3f59,0x06080b,.26); scene.add(hemi);
  const moon=new T.DirectionalLight(0x839fff,.28); moon.position.set(-4,6,4); scene.add(moon);
  const ritual=new T.PointLight(0x5ea3ff,0,10,2); ritual.position.set(0,1.2,-1.8); scene.add(ritual);

  const sky=new T.Mesh(new T.SphereGeometry(55,24,16), new T.ShaderMaterial({side:T.BackSide, uniforms:{top:{value:new T.Color(0x10172b)}, bottom:{value:new T.Color(0x06080b)}}, vertexShader:'varying vec3 v; void main(){v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);} ', fragmentShader:'varying vec3 v; uniform vec3 top; uniform vec3 bottom; void main(){ float h=clamp(v.y/45.0*0.5+0.5,0.,1.); vec3 c=mix(bottom,top,smoothstep(0.,1.,h)); gl_FragColor=vec4(c,1.); }'})); scene.add(sky);
  const eclipse=new T.Group(); scene.add(eclipse); const sun=new T.Mesh(new T.SphereGeometry(.36,24,18),new T.MeshBasicMaterial({color:0x7db4ff,transparent:true,opacity:.5})); const occl=new T.Mesh(new T.SphereGeometry(.29,24,18),new T.MeshBasicMaterial({color:0x090c12})); sun.position.set(-4.8,4.2,-14); occl.position.set(-4.72,4.18,-13.9); eclipse.add(sun,occl);

  const stoneTex=makeStoneTexture();
  const stone=new T.MeshStandardMaterial({color:0x4e5865,map:stoneTex,roughness:.93,metalness:.04});
  const brass=new T.MeshStandardMaterial({color:0x94774b,roughness:.42,metalness:.58});
  const ground=new T.Mesh(new T.CircleGeometry(9.5,80), new T.MeshStandardMaterial({color:0x1b2028,roughness:1,metalness:0})); ground.rotation.x=-Math.PI/2; ground.position.y=-.03; scene.add(ground);
  const altar=new T.Group(); scene.add(altar);
  [[3.6,0],[2.9,.23],[2.1,.45]].forEach(([r,y])=>{ const m=new T.Mesh(new T.CylinderGeometry(r,r+.24,.22,56),stone); m.position.y=y; altar.add(m); });
  const rune1=new T.Mesh(new T.TorusGeometry(1.52,.028,8,56),brass); rune1.rotation.x=Math.PI/2; rune1.position.y=.57; altar.add(rune1);
  const rune2=new T.Mesh(new T.RingGeometry(.75,1.16,6,1),new T.MeshStandardMaterial({color:0x6d86a5,emissive:0x35538a,emissiveIntensity:.18,roughness:.6,metalness:.1,side:T.DoubleSide})); rune2.rotation.x=-Math.PI/2; rune2.position.y=.572; altar.add(rune2);
  const tower=new T.Group(); tower.position.set(0,.62,-4.6); scene.add(tower);
  const shaft=new T.Mesh(new T.CylinderGeometry(.88,.98,3.25,10), stone); tower.add(shaft);
  const cap=new T.Mesh(new T.ConeGeometry(1.18,1.2,10), new T.MeshStandardMaterial({color:0x3a404a,roughness:.88})); cap.position.y=2.2; tower.add(cap);
  const eye=new T.Mesh(new T.TorusGeometry(.34,.025,8,48), brass); eye.position.z=.93; eye.position.y=.42; eye.rotation.y=Math.PI/2; tower.add(eye);
  const eyeGlow=new T.Mesh(new T.CircleGeometry(.24,24), new T.MeshBasicMaterial({color:0x73bfff,transparent:true,opacity:.26})); eyeGlow.position.set(0,.42,.95); tower.add(eyeGlow);

  const fogCount=90, fogPos=new Float32Array(fogCount*3); for(let i=0;i<fogCount;i++){ const a=Math.random()*Math.PI*2,r=1.8+Math.random()*6.6; fogPos[i*3]=Math.cos(a)*r; fogPos[i*3+1]=.2+Math.random()*1.3; fogPos[i*3+2]=Math.sin(a)*r-1.5; } const fogGeo=new T.BufferGeometry(); fogGeo.setAttribute('position',new T.BufferAttribute(fogPos,3)); const fogPts=new T.Points(fogGeo,new T.PointsMaterial({size:.34,color:0x5c7bb7,transparent:true,opacity:.08,depthWrite:false})); scene.add(fogPts);

  for(let i=0;i<18;i++){ const rock=new T.Mesh(new T.DodecahedronGeometry(.18+Math.random()*.15,0), new T.MeshStandardMaterial({color:0x404852,roughness:1})); const a=Math.random()*Math.PI*2,r=2.6+Math.random()*5.6; rock.position.set(Math.cos(a)*r,.05,Math.sin(a)*r-1.2); rock.rotation.set(Math.random(),Math.random(),Math.random()); scene.add(rock); }
  return { ritual, moon, altar, tower, fogPts, update(dt,t){ rune1.rotation.z += dt*.08; fogPts.rotation.y += dt*.01; eyeGlow.material.opacity=.18+Math.sin(t*1.2)*.06; } };
}
