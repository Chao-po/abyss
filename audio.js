// Layered ambient score + improved spell design. Pure Web Audio, no external assets.
export function audioEngine(){
  let ctx, master, music, fx, wet, comp, loop = null;
  let volume = 0.28, musicVolume = 0.24;
  const active = new Set();
  function init(){
    if(ctx) return;
    ctx = new AudioContext();
    master = ctx.createGain(); master.gain.value = 0.72;
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -22; comp.knee.value = 18; comp.ratio.value = 3.5; comp.attack.value = 0.01; comp.release.value = 0.18;
    master.connect(comp).connect(ctx.destination);

    music = ctx.createGain(); music.gain.value = musicVolume * 0.55; music.connect(master);
    fx = ctx.createGain(); fx.gain.value = volume * 0.78; fx.connect(master);

    const ir = ctx.createBuffer(2, ctx.sampleRate * 2.1, ctx.sampleRate);
    for(let ch=0; ch<2; ch++){
      const data = ir.getChannelData(ch); let last = 0, seed = 17 + ch * 999;
      for(let i=0;i<data.length;i++){
        seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
        const n = (seed >>> 0) / 4294967295 * 2 - 1;
        last = last * 0.985 + n * 0.15;
        data[i] = last * Math.pow(1 - i / data.length, 2.5) * 0.5;
      }
    }
    const convolver = ctx.createConvolver(); convolver.buffer = ir;
    wet = ctx.createGain(); wet.gain.value = 0.22;
    music.connect(convolver); fx.connect(convolver); convolver.connect(wet).connect(master);
  }
  function osc(bus, t, f, d, g, opt={}){
    if(active.size > 36) return;
    const o = ctx.createOscillator(), a = ctx.createGain(), p = ctx.createStereoPanner();
    o.type = opt.type || 'sine';
    p.pan.value = opt.pan || 0;
    a.gain.setValueAtTime(0.0001, t);
    a.gain.exponentialRampToValueAtTime(g, t + Math.min(0.08, d * 0.3));
    a.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(28, opt.end || f * 0.7), t + d * 0.9);
    o.connect(a).connect(p).connect(bus); active.add(o);
    o.start(t); o.stop(t + d + 0.03);
    o.onended = () => { active.delete(o); o.disconnect(); a.disconnect(); p.disconnect(); };
  }
  function noise(bus, t, d, gain, pan=0, hp=500, lp=6000){
    const src = ctx.createBufferSource();
    const buffer = ctx.createBuffer(1, Math.max(1, Math.floor(ctx.sampleRate * d)), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let seed = 12345;
    for(let i=0;i<data.length;i++){
      seed = (Math.imul(seed,1103515245)+12345)|0;
      data[i] = (((seed>>>0)/4294967295)*2-1) * (1 - i/data.length);
    }
    src.buffer = buffer;
    const h = ctx.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = hp;
    const l = ctx.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = lp;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    const p = ctx.createStereoPanner(); p.pan.value = pan;
    src.connect(h).connect(l).connect(g).connect(p).connect(bus);
    src.start(t); src.stop(t + d + 0.02);
  }
  const hz=n=>440*2**((n-69)/12);
  const chords=[[50,57,60,64],[45,52,57,60],[48,55,59,62],[43,50,55,59]];
  let next=0, bar=0;
  function scheduleMusic(){
    if(!ctx || ctx.state !== 'running') return;
    if(next < ctx.currentTime - 0.2) next = ctx.currentTime + 0.1;
    while(next < ctx.currentTime + 0.45){
      const c = chords[bar % chords.length];
      osc(music, next, hz(c[0]-12), 5.0, 0.06, {attack:1.1});
      for(let i=0;i<c.length;i++) osc(music, next, hz(c[i]), 4.7, 0.038, {pan:(i-1.5)*0.2});
      osc(music, next+1.4, hz(c[2]+12), 1.6, 0.022, {pan:0.24});
      osc(music, next+2.65, hz(c[1]+7), 1.2, 0.015, {pan:-0.2});
      next += 4.8; bar++;
    }
  }
  function sound(id,power=0.7){
    if(!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime + 0.012;
    const p = Math.min(1.2, Math.max(0.2, power));
    const defs = {
      circle:[170, 255, 320],
      triangle:[210, 280, 420],
      lightning:[120, 360, 540],
      star:[240, 320, 480],
      moon:[260, 400, 620],
      sun:[145, 220, 295],
      confirm:[390, 520, 650]
    };
    const [f1,f2,f3] = defs[id] || defs.confirm;
    osc(fx,t,f1,0.42,0.09*p,{end:f1*0.84,type:'triangle'});
    osc(fx,t+0.03,f2,0.55,0.055*p,{end:f2*0.72,pan:0.16,type:'sine'});
    osc(fx,t+0.05,f3,0.38,0.03*p,{end:f3*0.92,pan:-0.14,type:'sine'});
    if(id==='sun'){
      osc(fx,t+0.05,78,0.8,0.12*p,{end:42,type:'sine'});
      noise(fx,t+0.02,0.38,0.02*p,0,900,4200);
    } else if(id==='lightning') {
      noise(fx,t,0.22,0.04*p,0.1,1800,9000);
      osc(fx,t+0.02,96,0.34,0.03*p,{end:54,type:'triangle'});
    } else if(id==='moon'){
      noise(fx,t,0.16,0.015*p,-0.2,1200,7000);
    } else if(id==='confirm') {
      osc(fx,t,520,0.18,0.035,{end:620});
    }
  }
  return {
    async unlock(){ try{ init(); await ctx.resume(); if(!loop){ next = ctx.currentTime + 0.12; loop = setInterval(scheduleMusic, 160); scheduleMusic(); } } catch(e){ console.warn('audio', e);} },
    stop(){ clearInterval(loop); loop = null; if(ctx){ for(const o of active){ try{o.stop();}catch{} } ctx.suspend().catch(()=>{}); } },
    setVolume(v){ volume=v; if(fx&&ctx) fx.gain.setTargetAtTime(v*0.78, ctx.currentTime, 0.08); },
    setMusic(v){ musicVolume=v; if(music&&ctx) music.gain.setTargetAtTime(v*0.55, ctx.currentTime, 0.08); },
    sound
  };
}
