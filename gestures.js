// All times are milliseconds, only fresh inference frames enter this machine.
export class Gesture {
 constructor(){this.reset();this.cool=0;}
 reset(){this.phase='idle';this.since=0;this.neutral=0;this.last=0;this.slot=-1;}
 step(p,t){if(!p|| (this.last&&t-this.last>250)){this.reset();if(!p)return null;}this.last=t;if(t<this.cool)return null;
 if(this.phase==='idle'){if(p.kind==='neutral'){this.neutral ||=t;}else if(p.kind==='slot'&&this.neutral&&t-this.neutral>=180){this.phase='confirm';this.slot=p.slot;this.since=t;this.neutral=0;}else this.neutral=0;}
 else if(this.phase==='confirm'){if(p.kind!=='slot'||p.slot!==this.slot)this.reset();else if(t-this.since>=420){this.phase='armed';this.since=t;}}
 else if(this.phase==='armed'){if(t-this.since>2400)this.reset();else if(p.kind==='fist'){this.phase='release';this.since=t;}else if(p.kind==='slot'&&p.slot!==this.slot)this.reset();}
 else if(this.phase==='release'){if(t-this.since>1300)this.reset();else if(p.kind==='neutral'){if(!this.neutral)this.neutral=t;if(t-this.neutral>=120){const s=this.slot;this.reset();this.cool=t+650;return s;}}else this.neutral=0;}
 return null;}
}
export function classify(l){if(!l)return {kind:'missing'};const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);let n=0,amb=false;for(const b of [5,9,13,17]){const a=l[b],m=l[b+1],q=l[b+2],e=l[b+3];const u=[m.x-a.x,m.y-a.y,m.z-a.z],v=[e.x-q.x,e.y-q.y,e.z-q.z];const dot=u.reduce((s,x,i)=>s+x*v[i],0)/(Math.hypot(...u)*Math.hypot(...v)||1);const ratio=d(e,a)/(d(m,a)+d(q,m)+d(e,q)||1);if(dot>.65&&ratio>.83)n++;else if(dot>.35||ratio>.75)amb=true;}if(amb)return {kind:'uncertain'};if(n===0&&d(l[4],l[5])>d(l[0],l[9])*.85)return {kind:'slot',slot:3};return n===0?{kind:'fist'}:n===4?{kind:'neutral'}:{kind:'slot',slot:n-1};}
