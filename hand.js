import * as T from 'three';
import { GLTFLoader } from 'https://cdn.jsdelivr.net/npm/three@0.180.0/examples/jsm/loaders/GLTFLoader.js';

const V3=T.Vector3, Y=new V3(0,1,0);
const SKIN_URLS=[
  'https://cdn.jsdelivr.net/gh/immersive-web/webxr-input-profiles@main/packages/assets/profiles/generic-hand/right.glb',
  'https://cdn.jsdelivr.net/gh/immersive-web/webxr-input-profiles@main/packages/assets/profiles/generic-hand/left.glb'
];

class SpectralFallback {
  constructor(parent){
    this.root=new T.Group(); parent.add(this.root);
    const nodeMat=new T.MeshBasicMaterial({color:0x9de8ff,transparent:true,opacity:.85,depthWrite:false,blending:T.AdditiveBlending});
    const beamMat=new T.MeshBasicMaterial({color:0x6ab8ff,transparent:true,opacity:.5,depthWrite:false,blending:T.AdditiveBlending});
    this.palm=new T.Mesh(new T.SphereGeometry(1,20,16), new T.MeshPhysicalMaterial({color:0x5ab7ff,emissive:0x89ddff,emissiveIntensity:.8,transparent:true,opacity:.22,transmission:.65,thickness:.25,roughness:.1,depthWrite:false}));
    this.root.add(this.palm);
    this.nodes=new T.InstancedMesh(new T.SphereGeometry(.026,10,8), nodeMat, 21); this.nodes.frustumCulled=false; this.root.add(this.nodes);
    this.links=[]; for(const b of [1,5,9,13,17]) for(let j=0;j<3;j++) this.links.push([b+j,b+j+1]); for(const b of [1,5,9,13,17]) this.links.push([0,b]);
    this.beams=new T.InstancedMesh(new T.CylinderGeometry(.016,.022,1,8), beamMat, this.links.length); this.beams.frustumCulled=false; this.root.add(this.beams);
    this.rune=new T.Mesh(new T.TorusGeometry(.18,.008,8,48), new T.MeshBasicMaterial({color:0xb1e8ff,transparent:true,opacity:.6,depthWrite:false,blending:T.AdditiveBlending})); this.root.add(this.rune);
    this.o=new T.Object3D(); this.v=new V3();
  }
  setVisible(v){ this.root.visible=v; }
  update(points, dt){
    const o=this.o;
    for(let i=0;i<21;i++){ o.position.copy(points[i]); o.quaternion.identity(); o.scale.setScalar(1); o.updateMatrix(); this.nodes.setMatrixAt(i,o.matrix); }
    this.nodes.instanceMatrix.needsUpdate=true;
    this.links.forEach(([i,j],k)=>{ this.v.subVectors(points[j],points[i]); o.position.copy(points[i]).lerp(points[j],.5); const len=this.v.length(); o.quaternion.setFromUnitVectors(Y, this.v.normalize()); o.scale.set(1,Math.max(.001,len),1); o.updateMatrix(); this.beams.setMatrixAt(k,o.matrix); });
    this.beams.instanceMatrix.needsUpdate=true;
    this.palm.position.copy(points[0]).lerp(points[9],.66); this.palm.scale.set(Math.max(.085,points[5].distanceTo(points[17])*.62), Math.max(.09,points[0].distanceTo(points[9])*.66), .055);
    this.rune.position.copy(this.palm.position).add(new V3(0,0,.08)); this.rune.rotation.z += dt*.9;
  }
}

export class ArtHand{
  constructor(camera){
    this.group=new T.Group(); camera.add(this.group); this.group.position.set(.36,-.2,-.98);
    this.anchor=new T.Group(); this.group.add(this.anchor);
    this.target=Array.from({length:21},()=>new V3()); this.p=this.target.map(v=>v.clone()); this.fresh=false;
    this.center=new V3(); this.indexTip=new V3(); this.loaderState='fallback';
    this.basis={x:new V3(1,0,0),y:new V3(0,1,0),z:new V3(0,0,1)}; this.tmpM=new T.Matrix4();
    this.fallback=new SpectralFallback(this.anchor);
    this.tipGlow=new T.Mesh(new T.SphereGeometry(.022,12,10), new T.MeshBasicMaterial({color:0xe3fbff,transparent:true,opacity:.92,depthWrite:false,blending:T.AdditiveBlending})); this.anchor.add(this.tipGlow);
    this.palmGlow=new T.PointLight(0x9be6ff,.65,1.8,2); this.anchor.add(this.palmGlow);
    this._setupGLTF(); this.hide();
  }
  _setupGLTF(){
    const loader=new GLTFLoader();
    const tryLoad=i=>{
      if(i>=SKIN_URLS.length) return;
      loader.load(SKIN_URLS[i], gltf=>this._applyGLTF(gltf.scene), undefined, ()=>tryLoad(i+1));
    };
    tryLoad(0);
  }
  _applyGLTF(scene){
    this.loaderState='gltf';
    this.gltfWrap=new T.Group(); this.anchor.add(this.gltfWrap);
    this.gltfWrap.add(scene);
    this.gltfScene=scene;
    scene.scale.setScalar(1.68);
    scene.position.set(.02,-.04,.03);
    scene.rotation.set(Math.PI*.08, Math.PI*.1, Math.PI*.05);
    scene.traverse(obj=>{
      if(obj.isMesh){
        obj.castShadow=obj.receiveShadow=false;
        obj.material=new T.MeshPhysicalMaterial({color:0x9ec9ff,emissive:0x74d9ff,emissiveIntensity:.75,roughness:.12,metalness:.02,clearcoat:1,clearcoatRoughness:.08,transparent:true,opacity:.72,transmission:.58,thickness:.28,ior:1.1,attenuationColor:new T.Color(0x74b5ff),attenuationDistance:.65,side:T.DoubleSide,depthWrite:false});
      }
    });
    this.fallback.setVisible(false);
  }
  hide(){ this.group.visible=false; this.fresh=false; }
  demo(){ const l=Array.from({length:21},()=>({x:.54,y:.69,z:0})); l[0]={x:.57,y:.8,z:0}; const xs=[.54,.50,.46,.42]; for(let f=0;f<4;f++)for(let k=0;k<4;k++)l[5+f*4+k]={x:xs[f],y:.68-k*.055,z:-k*.003}; l[1]={x:.59,y:.73,z:-.01}; l[2]={x:.64,y:.69,z:-.02}; l[3]={x:.69,y:.64,z:-.03}; l[4]={x:.73,y:.60,z:-.04}; this.ingest(l,1.33); }
  ingest(l,aspect=1){
    for(let i=0;i<21;i++) this.target[i].set((.73-l[i].x)*1.15*aspect,(.72-l[i].y)*1.25,(l[i].z||0)*.56);
    if(!this.fresh) this.p.forEach((v,i)=>v.copy(this.target[i]));
    this.group.visible=true; this.fresh=true;
  }
  update(dt){
    if(!this.fresh) return;
    const a=1-Math.exp(-18*dt); this.p.forEach((v,i)=>v.lerp(this.target[i],a));
    const wrist=this.p[0], indexBase=this.p[5], pinkyBase=this.p[17], midBase=this.p[9];
    const x=this.basis.x.subVectors(pinkyBase,indexBase).normalize();
    const y=this.basis.y.subVectors(midBase,wrist).normalize();
    const z=this.basis.z.copy(x).cross(y).normalize(); x.copy(y).cross(z).normalize();
    this.tmpM.makeBasis(x,y,z); this.anchor.quaternion.slerp(new T.Quaternion().setFromRotationMatrix(this.tmpM), a);
    this.center.copy(wrist).lerp(midBase,.66); this.indexTip.copy(this.p[8]);
    this.anchor.position.lerp(this.center.clone().add(new V3(.02,-.02,.02)), a);
    if(this.loaderState==='gltf' && this.gltfWrap){ this.gltfWrap.visible=true; }
    this.fallback.setVisible(this.loaderState!=='gltf'); this.fallback.update(this.p, dt);
    this.tipGlow.position.copy(this.p[8]); this.palmGlow.position.copy(this.center).add(new V3(0,.05,.08));
    // subtle breathing and pose reaction
    if(this.gltfWrap){ const s=1+Math.sin(performance.now()*.0017)*.015; this.gltfWrap.scale.setScalar(s); }
  }
}
