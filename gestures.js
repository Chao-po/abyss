const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const sub=(a,b)=>[a.x-b.x,a.y-b.y,a.z-b.z];
const norm=v=>Math.hypot(...v); const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
function angle(a,b,c){ return Math.acos(clamp(dot(sub(a,b),sub(c,b))/((norm(sub(a,b))*norm(sub(c,b)))||1),-1,1))*180/Math.PI; }
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);

export function classify(l, world, neutral={y:.55,scale:.15}){
  if(!l || l.length !== 21) return {kind:'missing'};
  const p = world?.length===21 ? world : l.map(v=>({x:v.x, y:v.y*0.8, z:v.z||0}));
  const base = [5,9,13,17]; let ext=0, curl=0, partial=0;
  const extended=[];
  for(const b of base){
    const a1=angle(p[b],p[b+1],p[b+2]), a2=angle(p[b+1],p[b+2],p[b+3]);
    const ratio=dist(p[b],p[b+3])/(dist(p[b],p[b+1])+dist(p[b+1],p[b+2])+dist(p[b+2],p[b+3])||1);
    const e=a1>147 && a2>143 && ratio>.78;
    const c=a1<128 || a2<124 || ratio<.66;
    if(e){ ext++; extended.push(true); }
    else if(c){ curl++; extended.push(false); }
    else { partial++; extended.push(false); }
  }
  const center = {x:1-(l[0].x+l[9].x)/2, y:(l[0].y+l[9].y)/2};
  const scale = Math.max(.04, Math.hypot((l[9].x-l[0].x)*1.33, l[9].y-l[0].y));
  const dy = (neutral.y - center.y) / neutral.scale;
  const indexOnly = ext===1 && extended[0] && curl>=2;
  const open = ext===4 && partial===0;
  const fist = ext===0 && partial<=1;
  const sun = open && dy>.18;
  const thumb = dist(p[4],p[8]) > scale*0.6;
  return {kind: indexOnly?'point': sun?'sun': open?'open': fist?'fist':'neutral', open, fist, point:indexOnly, sun, thumb, center, scale, dy};
}

export class OneEuro {
  constructor(min=2.2,beta=9,d=1){ Object.assign(this,{min,beta,d}); this.t=null; }
  filter(x,t){
    if(this.t===null || t-this.t>350){ this.t=t; this.raw=this.x=x; this.dx=0; return x; }
    const dt=clamp((t-this.t)/1000,.005,.3), alpha=f=>1/(1+1/(2*Math.PI*f*dt));
    this.dx += alpha(this.d) * (((x-this.raw)/dt)-this.dx);
    this.x += alpha(this.min+this.beta*Math.abs(this.dx)) * (x-this.x);
    this.raw=x; this.t=t; return this.x;
  }
}
export class HandFilter {
  constructor(){ this.reset(); }
  reset(){ this.axes = Array.from({length:63},()=>new OneEuro()); }
  filter(points,t){ return points.map((v,i)=>({x:this.axes[i*3].filter(v.x,t), y:this.axes[i*3+1].filter(v.y,t), z:this.axes[i*3+2].filter(v.z||0,t)})); }
}
