import * as T from 'three';
import { stage } from './stage.js';
import { ArtHand } from './hand.js';
import { magic, spells } from './magic.js';
import { classify, HandFilter } from './gestures.js';
import { DollarRecognizer } from './recognizer.js';

const $ = id => document.getElementById(id);
const renderer=new T.WebGLRenderer({canvas:$('stage'),antialias:true,alpha:false,powerPreference:'high-performance'});
renderer.toneMapping=T.ACESFilmicToneMapping; renderer.toneMappingExposure=1.02;
const scene=new T.Scene(); const camera=new T.PerspectiveCamera(58, innerWidth/innerHeight, .03, 70); scene.add(camera); camera.position.set(0,1.7,3.95);
const world=stage(scene); const hand=new ArtHand(camera); const fx=magic(scene,camera,$('veil'));
const filter=new HandFilter(); const recognizer=new DollarRecognizer();
const tierDefs=[{ratio:.5,hz:10,width:256},{ratio:.66,hz:14,width:320},{ratio:.80,hz:18,width:400},{ratio:1,hz:22,width:480}]; let renderTier=1, trackTier=2;
function resize(){ renderer.setPixelRatio(Math.min(devicePixelRatio, tierDefs[renderTier].ratio, Math.sqrt(650000/(innerWidth*innerHeight)))); renderer.setSize(innerWidth, innerHeight); camera.aspect=innerWidth/innerHeight; camera.updateProjectionMatrix(); } addEventListener('resize',resize); resize();

for(const [id,icon,name,gesture,desc] of spells){
  const el=document.createElement('div'); el.className='skillHint'; el.id='skill-'+id; el.innerHTML=`<div class="skillTop"><div class="skillIcon">${icon}</div><div><div class="skillName">${name}</div><div class="skillGesture">${gesture}</div></div></div><div class="skillDesc">${desc}</div>`; $('skillbar').append(el);
  const btn=document.createElement('button'); btn.textContent=name; btn.onclick=()=>demoCast(id); $('demoBar').append(btn);
}

let running=false,demo=false,worker=null,stream=null,session=0,busy=false;
let fps=60,frames=0,fpsStart=performance.now(),infer=0,latency=0,hudAt=0,lastFrame=performance.now();
let video=$('video'), canvas=document.createElement('canvas'), ctx=canvas.getContext('2d');
let yaw=0,yawGoal=0, lastSend=0,lastVideo=-1,deadline=0,lastSample=0,lastMenu=-Infinity;
let neutral={y:.55,scale:.15}, calibrating=false, calStart=null, calSum=0, calScale=0, calCount=0;
let pose=null,lastPose=null, activeSkill=null, activeSkillTime=0;
let drawState={active:false,points2D:[],points3D:[],lastT:0,queued:null}; let sunHoldStart=null,sunCooldown=0,moonCooldown=0;

$('volume').oninput=e=>fx.setVolume(+e.target.value/100); $('musicVolume').oninput=e=>fx.setMusic(+e.target.value/100); $('turnLeft').onclick=()=>yawGoal+=Math.PI/10; $('turnRight').onclick=()=>yawGoal-=Math.PI/10; $('back').onclick=stop;
$('start').onclick=()=>start(false); $('demo').onclick=()=>start(true); $('bench').onclick=benchmark;

function clearInput(){ pose=null; lastPose=null; drawState={active:false,points2D:[],points3D:[],lastT:0,queued:null}; sunHoldStart=null; fx.trail.stop(); hand.hide(); filter.reset(); calStart=null; calSum=calScale=calCount=0; }
function fail(msg){ stop(); $('error').textContent=String(msg); }
function stop(){ session++; running=false; busy=false; worker?.terminate(); worker=null; stream?.getTracks().forEach(t=>t.stop()); stream=null; if(video) video.srcObject=null; clearInput(); fx.stop(); $('menu').style.display='grid'; $('preview').hidden=true; $('demoBar').style.display='none'; $('start').disabled=$('demo').disabled=$('bench').disabled=false; }
addEventListener('pagehide', stop);

async function start(isDemo){
  stop(); const token=session; demo=isDemo; renderTier=1; trackTier=2; resize(); calibrating=!isDemo; yaw=yawGoal=0; hand.demo(); await fx.unlock();
  $('start').disabled=$('demo').disabled=$('bench').disabled=true; $('error').textContent='';
  try{
    if(!isDemo){
      const s=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:640},height:{ideal:480},frameRate:{ideal:24,max:30}},audio:false}); if(token!==session){ s.getTracks().forEach(t=>t.stop()); return; }
      stream=s; video.srcObject=s; await video.play(); worker=new Worker('./tracker.js',{type:'module'});
      await new Promise((resolve,reject)=>{ const timer=setTimeout(()=>reject(Error('模型載入逾時')),40000); worker.onmessage=({data:m})=>{ if(m.type==='ready'){clearTimeout(timer);resolve();} if(m.type==='error'){clearTimeout(timer);reject(Error(m.message));} }; worker.onerror=e=>{clearTimeout(timer);reject(Error(e.message||'Worker 錯誤'));}; worker.postMessage({type:'init'}); });
      if(token!==session) return; worker.onmessage=({data:m})=>onTrackResult(m); worker.onerror=e=>fail(e.message||'追蹤失敗'); $('preview').hidden=false; $('preview').style.aspectRatio=String(video.videoWidth/video.videoHeight);
    } else $('demoBar').style.display='flex';
    calibrating=!isDemo; sunCooldown=moonCooldown=0; running=true; frames=0; fps=60; infer=0; latency=0; fpsStart=performance.now(); lastFrame=performance.now(); lastSample=0; lastSend=0; lastVideo=-1; activeSkill=null; activeSkillTime=0;
    $('menu').style.display='none';
  }catch(e){ if(token===session) fail(e.message||e); }
}

async function benchmark(){ await start(true); if(!running) return; const token=session, t0=performance.now(), samples=[]; let prev=t0; const timer=setInterval(()=>demoCast(spells[samples.length%spells.length][0]),1000); function step(t){ if(!running || token!==session){ clearInterval(timer); return; } samples.push(t-prev); prev=t; if(t-t0<15000) requestAnimationFrame(step); else { clearInterval(timer); stop(); samples.sort((a,b)=>a-b); const mean=samples.reduce((a,b)=>a+b,0)/samples.length; $('error').textContent=`展示模式：平均 ${(1000/mean).toFixed(1)} FPS，P95 ${samples[Math.floor(samples.length*.95)].toFixed(1)} ms`; } } requestAnimationFrame(step); }

function onTrackResult(m){
  busy=false; if(!running) return; if(m.type==='error') return fail(m.message); if(m.type!=='result') return;
  const now=performance.now(); latency=now-m.t; infer=m.ms; if(latency>320) return clearInput();
  const l=m.landmarks?.[0],w=m.world?.[0]; if(!l || l.some(p=>p.x<.01||p.x>.99||p.y<.01||p.y>.99)){ if(calibrating || now-lastSample>260) clearInput(); return; }
  const filtered=filter.filter(l,m.t); pose=classify(filtered,w,neutral); lastSample=now; hand.ingest(filtered, video.videoWidth/video.videoHeight); updatePreview(filtered[8]);
  if(calibrating){ const ok=pose.open && pose.center.x>.1&&pose.center.x<.9&&pose.center.y>.18&&pose.center.y<.85; if(!ok){ calStart=null; calSum=calScale=calCount=0; $('charge').value=0; return; } calStart??=m.t; calSum+=pose.center.y; calScale+=pose.scale; calCount++; $('charge').value=Math.min(1,(m.t-calStart)/850); if(m.t-calStart>=850){ neutral={y:calSum/calCount,scale:calScale/calCount}; calibrating=false; $('charge').value=0; } return; }
  processGameplay(filtered,pose,m.t);
}

function updatePreview(tip){ const r=$('reticle'); r.style.display='block'; r.style.left=(100*(1-tip.x))+'%'; r.style.top=(100*tip.y)+'%'; }
function simplify3D(points,n){ if(points.length<=n) return points; const out=[]; for(let i=0;i<n;i++) out.push(points[Math.floor(i*(points.length-1)/(n-1))].clone()); return out; }
function label(id){ return ({circle:'星環護盾',triangle:'三連火球',lightning:'連鎖落雷',sun:'深淵星核',moon:'月刃',missile:'魔力飛彈'})[id]||id; }
function spellColor(name){ return ({circle:0x8ecfff,triangle:0xffae72,lightning:0xc6c8ff,sun:0xffcf84,moon:0xffc6e2,missile:0x9deaff})[name]||0xffffff; }
function castSpell(id){ const origin=hand.center.clone().add(new T.Vector3(.05,.06,-.04)); camera.localToWorld(origin); const dir=new T.Vector3(0,0,-1).applyQuaternion(camera.quaternion).normalize(); fx.emit(id,origin,dir); activeSkill=id; activeSkillTime=performance.now(); }
function demoCast(id){ if(!running || !demo) return; castSpell(id); }

function processGameplay(filtered,pose,t){
  if(drawState.queued) return;
  const now=performance.now();
  // Drawing mode: natural sword-finger gesture.
  if(pose.point){
    sunHoldStart=null;
    if(!drawState.active){ drawState.active=true; drawState.points2D=[]; drawState.points3D=[]; fx.trail.start(); }
    const p2={x:(1-filtered[8].x)*256,y:filtered[8].y*256}; const wp=hand.indexTip.clone(); camera.localToWorld(wp); if(drawState.points2D.length<180){ drawState.points2D.push(p2); drawState.points3D.push(wp); } drawState.lastT=t;
  } else if(drawState.active && (pose.open||pose.fist) && t-drawState.lastT>55){
    finishDrawing();
  } else if(drawState.active && t-drawState.lastT>420){ drawState.active=false; fx.trail.stop(); }

  if(!drawState.active){
    // open palm lifted = sun
    if(pose.sun){ sunHoldStart ??= t; if(t-sunHoldStart>190 && t>sunCooldown){ castSpell('sun'); sunCooldown=t+900; sunHoldStart=null; } }
    else sunHoldStart=null;

    // open palm sideways flick = moon
    if(lastPose && pose.open && lastPose.open && t>moonCooldown){
      const dt=Math.max(.016,(t-lastPose.t)/1000), dx=pose.center.x-lastPose.center.x, dy=pose.center.y-lastPose.center.y, speed=Math.abs(dx)/dt;
      if(speed>1.05 && Math.abs(dx)>.055 && Math.abs(dx)>Math.abs(dy)*1.7){ castSpell('moon'); moonCooldown=t+520; }
    }
  }
  lastPose={...pose,t};
}

function finishDrawing(){ drawState.active=false; fx.trail.stop(); const p=drawState.points2D; const length=p.slice(1).reduce((s,v,i)=>s+Math.hypot(v.x-p[i].x,v.y-p[i].y),0); if(p.length<4||length<25) return; const r=recognizer.recognize(p), name=r.name||'missile'; const pts=simplify3D(drawState.points3D,48); fx.freezeRune(pts,spellColor(name)); drawState.queued={name,at:performance.now()+260}; activeSkill=name; activeSkillTime=performance.now(); }

function scheduleTrack(now){ if(!worker||busy||video.readyState<2) return; if(now-lastSend<1000/tierDefs[trackTier].hz||video.currentTime===lastVideo) return; busy=true; lastSend=now; lastVideo=video.currentTime; deadline=now+2200; const activeWorker=worker; const width=tierDefs[trackTier].width, height=Math.round(width*video.videoHeight/video.videoWidth); if(canvas.width!==width||canvas.height!==height){ canvas.width=width; canvas.height=height; } ctx.drawImage(video,0,0,width,height); createImageBitmap(canvas).then(bitmap=>{ if(worker!==activeWorker){ bitmap.close(); return; } worker.postMessage({type:'frame', bitmap, t:now}, [bitmap]); }).catch(e=>fail(e.message)); }
setInterval(()=>{ if(running&&!demo&&!document.hidden) scheduleTrack(performance.now()); },20);

function updateHUD(now){ if(now-hudAt<100) return; hudAt=now; $('status').textContent = calibrating ? '請張開右手完成校準' : drawState.active ? '以劍指畫符，張掌或握拳收筆' : drawState.queued ? `辨識成功：${label(drawState.queued.name)}，術式即將釋放` : '下方提示列常駐：畫符 3 招，張掌 2 招'; $('stats').textContent=`FPS ${fps.toFixed(0)}\nAI ${infer.toFixed(0)} ms · RTT ${latency.toFixed(0)} ms\nRender ${renderTier+1}/${tierDefs.length} · Track ${trackTier+1}/${tierDefs.length}${drawState.active?`\nTrace ${drawState.points2D.length} pts`:''}`; for(const [id] of spells) $('skill-'+id).classList.toggle('active', id===activeSkill && now-activeSkillTime<1300); }

function tick(now){ requestAnimationFrame(tick); let dt=Math.min(.05,(now-lastFrame)/1000); lastFrame=now; if(running){ if(busy && now>deadline){ fail('辨識逾時，請重新啟動'); return; } frames++; if(now-fpsStart>=1000){ fps=frames*1000/(now-fpsStart); frames=0; fpsStart=now; if(fps<46&&renderTier>0){ renderTier--; resize(); } if(latency>210&&trackTier>0) trackTier--; }
    yaw += (yawGoal-yaw)*(1-Math.exp(-dt*7)); camera.rotation.y=yaw; hand.update(dt); if(drawState.active&&hand.fresh){ const p=hand.indexTip.clone(); camera.localToWorld(p); fx.trail.push(p); }
    world.update?.(dt, now/1000); fx.update(dt); if(drawState.queued && now>=drawState.queued.at){ castSpell(drawState.queued.name); drawState.queued=null; } if(!demo && lastSample && now-lastSample>360){ clearInput(); $('reticle').style.display='none'; } updateHUD(now); }
  if(running || now-lastMenu>500){ renderer.render(scene,camera); lastMenu=now; }
}
requestAnimationFrame(tick);
