/* 房間與寵物：從試玩版拆出來，素材改用 assets/sprites 的正式圖 */
(function(){
'use strict';
const $ = s => document.querySelector(s);
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lerp = (a,b,t) => a + (b-a)*t;
const clamp = (v,a,b) => Math.max(a, Math.min(b, v));
const rand = (a,b) => a + Math.random()*(b-a);
const SVGNS = 'http://www.w3.org/2000/svg';

/* ───────── spring (damping ratio + response, as Apple defines them) ───────── */
class Spring {
  constructor(v, {damping=1, response=.4}={}){ this.v=v; this.t=v; this.vel=0; this.cfg(damping,response); }
  cfg(d,r){ if(RM){ d=1; r=Math.min(r,.25); } this.k=(2*Math.PI/r)**2; this.c=4*Math.PI*d/r; }
  to(t, vel){ this.t=t; if(vel!==undefined) this.vel=vel; }
  snap(v){ this.v=this.t=v; this.vel=0; }
  step(dt){
    if(this.v===this.t && this.vel===0) return;
    const n=Math.ceil(dt/0.004), h=dt/n;
    for(let i=0;i<n;i++){ const a=-this.k*(this.v-this.t)-this.c*this.vel; this.vel+=a*h; this.v+=this.vel*h; }
    if(Math.abs(this.v-this.t)<1e-4 && Math.abs(this.vel)<1e-3){ this.v=this.t; this.vel=0; }
  }
}
const project = (v, d=.998) => (v/1000)*d/(1-d);   // momentum projection

/* ───────── isometric helpers ───────── */
const TW=30, TH=15, CX=195, TOP=250, N=6, WH=165;
const iso = (x,y,z=0) => [CX+(x-y)*TW, TOP+(x+y)*TH - z];
const P = pts => pts.map(p => p[0].toFixed(1)+','+p[1].toFixed(1)).join(' ');
const OL = 'stroke="#8C6A55" stroke-opacity=".3" stroke-width="1.1" stroke-linejoin="round"';
const poly = (pts, fill, ex=OL) => `<polygon points="${P(pts)}" fill="${fill}" ${ex}/>`;
const line = (a,b,stroke,w=1,ex='') => `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" ${ex}/>`;
function box(x,y,w,d,h,z,c){
  return poly([iso(x,y+d,z),iso(x+w,y+d,z),iso(x+w,y+d,z+h),iso(x,y+d,z+h)], c[1])
       + poly([iso(x+w,y,z),iso(x+w,y+d,z),iso(x+w,y+d,z+h),iso(x+w,y,z+h)], c[2])
       + poly([iso(x,y,z+h),iso(x+w,y,z+h),iso(x+w,y+d,z+h),iso(x,y+d,z+h)], c[0]);
}
const wallR = (x,z) => `matrix(1,.5,0,1,${iso(x,0,z)[0]},${iso(x,0,z)[1]})`; // draw flat art onto the right wall

/* ───────── the room ───────── */
let seed=11; const prand=()=>((seed=(seed*16807)%2147483647)/2147483647);
const wallL = (y,z) => `matrix(1,-.5,0,1,${iso(0,y,z)[0]},${iso(0,y,z)[1]})`; // flat art onto the left wall
const cshadow=(x,y,w,d,o=.18)=>`<polygon points="${P([iso(x-.06,y-.06),iso(x+w+.14,y-.06),iso(x+w+.14,y+d+.14),iso(x-.06,y+d+.14)])}" fill="#5A3B24" opacity="${o}" filter="url(#blur3)"/>`;
const hl=(a,b,o=.55,w=1.1)=>line(a,b,'#FFFFFF',w,`opacity="${o}"`);
const ART={"sofa": [480, 401], "bookshelf": [309, 419], "cattree": [251, 449], "lamp": [197, 417], "sidetable": [225, 412], "monstera": [354, 413], "rug": [536, 314], "catbed": [349, 280], "clock": [294, 322], "frame": [301, 373], "bunting": [382, 217], "bowl": [287, 203], "yarn": [338, 255], "flowers": [286, 293]}; // 房間素材的寬高（像素）
function buildRoom(){
  const E=-.25, SL=-12;
  let s = `<defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop id="skyTop" offset="0" stop-color="#9ED4F2"/><stop id="skyBot" offset="1" stop-color="#E6F5FC"/></linearGradient>
    <radialGradient id="glowG"><stop offset="0" stop-color="#FFD98A" stop-opacity=".8"/><stop offset=".5" stop-color="#FFC970" stop-opacity=".3"/><stop offset="1" stop-color="#FFC970" stop-opacity="0"/></radialGradient>
    <radialGradient id="halo" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#FFE3B0" stop-opacity=".75"/><stop offset=".6" stop-color="#FCE7C6" stop-opacity=".35"/><stop offset="1" stop-color="#FBF3E4" stop-opacity="0"/></radialGradient>
    <linearGradient id="wallLG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FCF1E0"/><stop offset="1" stop-color="#F4E2C8"/></linearGradient>
    <linearGradient id="wallRG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F4E4CB"/><stop offset="1" stop-color="#EAD4B4"/></linearGradient>
    <radialGradient id="floorLight" gradientUnits="userSpaceOnUse" cx="${iso(1.6,3.2)[0]}" cy="${iso(1.6,3.2)[1]}" r="190"><stop offset="0" stop-color="#FFF6E2" stop-opacity=".55"/><stop offset="1" stop-color="#FFF6E2" stop-opacity="0"/></radialGradient>
    <radialGradient id="floorVig" gradientUnits="userSpaceOnUse" cx="${iso(3,3)[0]}" cy="${iso(3,3)[1]-20}" r="210"><stop offset=".55" stop-color="#7A5233" stop-opacity="0"/><stop offset="1" stop-color="#7A5233" stop-opacity=".2"/></radialGradient>
    <linearGradient id="beamG" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#FFFBEA" stop-opacity=".75"/><stop offset="1" stop-color="#FFFBEA" stop-opacity="0"/></linearGradient>
    <linearGradient id="shadeG" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#FFF4D8"/><stop offset="1" stop-color="#F3D59A"/></linearGradient>
    <linearGradient id="glassG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".45"/><stop offset=".6" stop-color="#fff" stop-opacity=".1"/><stop offset=".68" stop-color="#fff" stop-opacity=".35"/><stop offset=".72" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <radialGradient id="fur" cx=".38" cy=".3" r=".85"><stop offset="0" stop-color="#FFC888"/><stop offset=".55" stop-color="#F6A85B"/><stop offset="1" stop-color="#E38A3D"/></radialGradient>
    <radialGradient id="bulbG"><stop offset="0" stop-color="#FFE9A8" stop-opacity=".95"/><stop offset="1" stop-color="#FFD36B" stop-opacity="0"/></radialGradient>
    <pattern id="wpL" width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="matrix(1,-.5,0,1,0,0)"><circle cx="4.5" cy="4.5" r="1.4" fill="#EBCBA4"/><path d="M13.5 10.5v6M10.5 13.5h6" stroke="#EFC2C4" stroke-width="1.1" stroke-linecap="round"/><circle cx="13.5" cy="13.5" r="1" fill="#F4D7D8"/></pattern>
    <pattern id="wpR" width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="matrix(1,.5,0,1,0,0)"><circle cx="4.5" cy="4.5" r="1.4" fill="#E2C098"/><path d="M13.5 10.5v6M10.5 13.5h6" stroke="#E7B8B8" stroke-width="1.1" stroke-linecap="round"/><circle cx="13.5" cy="13.5" r="1" fill="#EDCACA"/></pattern>
    <pattern id="grain" width="128" height="128" patternUnits="userSpaceOnUse"><image href="assets/grain.png" width="128" height="128"/></pattern>
    <filter id="soft" x="-20%" y="-80%" width="140%" height="260%"><feGaussianBlur stdDeviation="7"/></filter>
    <filter id="blur3" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="3"/></filter>
    <clipPath id="winClip"><polygon points="${P([iso(0,2.3,78),iso(0,3.9,78),iso(0,3.9,140),iso(0,2.3,140)])}"/></clipPath>
  </defs>`;
  const sil=[iso(E,N,WH),iso(E,E,WH),iso(N,E,WH),iso(N,E,SL),iso(N,N,SL),iso(E,N,SL)];

  // backdrop glow + twinkles
  s += `<ellipse cx="195" cy="262" rx="235" ry="210" fill="url(#halo)"/>
    <g id="twinkles" fill="#F4C25E">${[[38,120,1],[352,112,.8],[22,262,.7],[370,236,1],[60,400,.8],[336,412,.7]].map(([x,y,k],i)=>`<path data-i="${i}" transform="translate(${x} ${y}) scale(${k})" d="M0 -6 Q1 -1 6 0 Q1 1 0 6 Q-1 1 -6 0 Q-1 -1 0 -6Z"/>`).join('')}</g>`;
  s += `<ellipse cx="195" cy="446" rx="176" ry="15" fill="#8C6A55" opacity=".22" filter="url(#soft)"/>`;

  // ── 正式素材的房間：空房間圖對齊地板格線（量過四個地板角：後角 620,612、左 31,945、右 1209,945、前 620,1222）
  const RX=360/1178, RY=180/610, R0=[195-620*RX, 250-612*RY];
  const rp=(px,py)=>[R0[0]+px*RX, R0[1]+py*RY];               // 空房間圖的像素 → 房間座標
  s += `<image href="assets/room/room.png" x="${R0[0].toFixed(1)}" y="${R0[1].toFixed(1)}" width="${(1244*RX).toFixed(1)}" height="${(1240*RY).toFixed(1)}" preserveAspectRatio="none"/>`;
  // 舊房間的零件現在用不到，留空殼讓日夜與時鐘的程式照常運作
  s += `<g style="display:none"><g id="sun"></g><g id="moon"></g><polygon id="beam" points="0,0"/><g id="lightsGlow"></g><polygon id="shadeHot" points="0,0"/><path id="steam" d="M0 0"/><ellipse id="flame"/></g>`;

  const F=.19;                                                  // 家具圖 1px = 0.19 房間單位
  const img=(k,x,y,sc,ex='')=>{ const [w,h]=ART[k]; return `<image href="assets/room/${k}.png" x="${(x-w*sc/2).toFixed(1)}" y="${(y-h*sc).toFixed(1)}" width="${(w*sc).toFixed(1)}" height="${(h*sc).toFixed(1)}" ${ex}/>`; };
  const imgC=(k,x,y,sc)=>{ const [w,h]=ART[k]; return `<image href="assets/room/${k}.png" x="${(x-w*sc/2).toFixed(1)}" y="${(y-h*sc/2).toFixed(1)}" width="${(w*sc).toFixed(1)}" height="${(h*sc).toFixed(1)}"/>`; };
  const onR=(x,z)=>[CX+x*TW, TOP+x*TH-z];                       // 右牆上的點

  // 牆上：情侶畫像（放進相框裡）、三角旗、時鐘（指針跟真實時間走）
  { const [fx,fy]=onR(1.55,118), sc=F*.82;
    s += imgC('frame',fx,fy,sc);
    s += `<g transform="translate(${fx+.5} ${fy+4.5}) matrix(1,.5,0,1,0,0)"><image href="assets/couple.jpg" x="-13" y="-15" width="26" height="30" preserveAspectRatio="xMidYMid slice"/></g>`; }
  { const [bx,by]=onR(2.75,158); s += imgC('bunting',bx,by,F*.95); }
  { const [cx,cy]=onR(4.35,132); s += imgC('clock',cx,cy,F*.62);
    s += `<g style="display:none"><line id="hourH"/><line id="minH"/></g>`; }

  // 地上平放的：地毯、貓窩、碗、毛線球
  { const [x,y]=iso(3.3,3.3); s += imgC('rug',x,y+6,F*.95); }
  { const [x,y]=iso(BED[0],BED[1]); s += img('catbed',x,y+12,F*.62); }
  { const [x,y]=iso(4.85,1.95); s += img('bowl',x,y+5,F*.42); }
  { const [x,y]=iso(2.35,4.95); s += img('yarn',x,y+5,F*.4); }

  // 會擋住寵物的家具：依前後排序，寵物走到哪就插在哪
  const FURN=[ // [圖, 中心 x, 中心 y, 前角 x, 前角 y, 縮放]
    ['lamp',     .55, .55,  .8,  .8, F*1.25],
    ['bookshelf',3.1, .45, 3.85, .8, F],
    ['cattree',  5.1, .6,  5.5, 1.0, F],
    ['sidetable', .7, 2.15, 1.0, 2.45, F*.85],
    ['sofa',      .7, 3.8, 1.25, 4.9, F],
    ['monstera',  .55,5.55, .9, 5.9, F*.95],
  ];
  FURN.sort((a,b)=>(a[3]+a[4])-(b[3]+b[4]));
  s += `<g id="furn">` + FURN.map(([k,cx,cy,fx,fy,sc])=>`<g data-d="${fx+fy}">${img(k, CX+(cx-cy)*TW, TOP+(fx+fy)*TH, sc)}</g>`).join('') + `<g id="catLayer" data-d="cat"></g></g>`;

  // 日夜：夜晚的暗色與燈光蓋在房間外框上
  const sil2=[rp(620,0),rp(1244,280),rp(1244,945),rp(620,1240),rp(0,945),rp(0,280)];
  s += `<polygon id="nightOv" points="${P(sil2)}" fill="#2E3470" opacity="0" style="mix-blend-mode:multiply;pointer-events:none"/>`;
  { const [lx,ly]=iso(.55,.55);
    s += `<g id="glow" opacity="0" style="mix-blend-mode:screen;pointer-events:none"><ellipse cx="${lx+6}" cy="${ly-86}" rx="105" ry="80" fill="url(#glowG)"/><ellipse cx="${lx+40}" cy="${ly+22}" rx="95" ry="40" fill="url(#glowG)"/></g>`; }
  s += `<g id="fx"></g>`;
  $('#world').innerHTML = s;
}

/* ───────── the pet（用正式素材，物種可換） ───────── */
const PK=52/300;  // 坐姿 300px 高 ≈ 房間裡 52 單位
const CAT = `
<ellipse id="catShadow" cx="0" cy="0" rx="13" ry="4.4" fill="#6B4E3A" opacity=".24"/>
<g id="catBody"><image id="catImg"/><g id="tail"></g><g id="head"><g id="eyesOpen"></g><g id="eyesHappy"></g><g id="eyesSleep"></g></g><g id="footL"></g><g id="footR"></g></g>
<g id="zzz" opacity="0" fill="#8E7A6B" font-weight="800" font-family="ui-rounded, sans-serif"><text x="14" y="-40" font-size="9">z</text><text x="21" y="-48" font-size="12">Z</text></g>`;
let MAN={}, SPECIES='abyssinian', PETNAME='阿比';
// 邏輯動作 → 素材名稱
function poseKey(k){
  const ab = SPECIES==='abyssinian';
  const M={ sit:'sit-front', pet:'pet-back', hug:'hug-back', eat:'eat-back', sleep:'sleep-front',
    'sit-open':'sit-open','lie-open':'lie-open', meow:'meow', stretch:'stretch', yawn:'yawn', groom:'groom', play:'play', tilt:'tilt', wake:'wake',
    wf1:'walk1-open', wf2:'walk2-open', wf3: ab?'wf3c':'wf3',
    wb1: ab?'wb1':'walk1-back', wb2: ab?'wb2b':'walk2-back', wb3: ab?'wb3b':'wb3' };
  return M[k]||k;
}
function petFile(k){
  const e=MAN[SPECIES+'/'+poseKey(k)];
  if(!e) return null;
  const back = k[0]==='w' && k[1]==='b';   // 背影用鏡像版，左右方向才跟正面一致
  return { href:'assets/sprites/'+(back&&e.m?e.m:e.a), w:e.w, h:e.h };
}
function preloadPet(){ Object.keys(MAN).forEach(k=>{ if(k.indexOf(SPECIES+'/')===0){ const im=new Image(); im.src='assets/sprites/'+MAN[k].a; } }); }
let petPose=null, petPoseT=0, petCur='';
function setPetImg(k){ if(k===petCur) return; const f=petFile(k)||petFile('sit-open'); if(!f) return; petCur=k; const img=document.getElementById('catImg');
  img.setAttribute('href',f.href); img.setAttribute('width',(f.w*PK).toFixed(1)); img.setAttribute('height',(f.h*PK).toFixed(1));
  img.setAttribute('x',(-f.w*PK/2).toFixed(1)); img.setAttribute('y',(-f.h*PK+1).toFixed(1)); }
function sortCat(){ const d=cat.x+cat.y, Lr=document.getElementById('catLayer'), par=Lr.parentNode; let before=null;
  for(const c of par.children){ if(c!==Lr && +c.dataset.d>d){ before=c; break; } }
  if(Lr.nextSibling!==before) par.insertBefore(Lr,before); }
const CYC=['1','2','3','2'];
let LOW=false;   // 狀態低：只會裝可愛、裝可憐，不責怪任何人
function pickPet(){
  if(petPoseT>0) return petPose;
  if(cat.state==='sleep') return 'sleep';
  const happy=cat.mood==='happy';
  if(cat.state==='walk'){ const dx=cat.tx-cat.x, dy=cat.ty-cat.y, up=(dx+dy)<0, f=CYC[Math.floor(cat.walkPh/(Math.PI/2))%4];
    return (up?'wb':'wf')+f; }
  if(cat.state==='pose') return happy?'pet':'sit-open';
  if(happy) return 'sit';
  return cat.timer>3?'lie-open':'sit-open';
}
const IDLE_ACTS=[['stretch',1.8],['yawn',1.5],['groom',2.4],['play',2.6],['tilt',1.6],['meow',1.2]];
const LOW_ACTS=[['meow',1.6],['tilt',2],['play',2.6]];
function idleAct(){ const L2=LOW?LOW_ACTS:IDLE_ACTS; const [k,t]=L2[Math.floor(Math.random()*L2.length)]; petPose=k; petPoseT=t; if(k==='meow') squash.vel=-2.5; }

let catG, catBody, tailG, headG, eyesOpen, eyesHappy, eyesSleep, footL, footR, zzz, catShadow, fxG;
function buildCat(){
  const g = document.createElementNS(SVGNS,'g'); g.id='cat'; g.innerHTML=CAT; g.style.cursor='pointer';
  $('#catLayer').appendChild(g);
  catG=g; catBody=$('#catBody'); tailG=$('#tail'); headG=$('#head'); eyesOpen=$('#eyesOpen'); eyesHappy=$('#eyesHappy');
  eyesSleep=$('#eyesSleep'); footL=$('#footL'); footR=$('#footR'); zzz=$('#zzz'); catShadow=$('#catShadow'); fxG=$('#fx');
}

const WALK={x0:1.95,x1:5.5,y0:1.35,y1:5.3};
const BED=[5.1,3.85];
const cat = {x:3.1,y:3.3,tx:3.1,ty:3.3,dir:1,state:'idle',timer:2.5,walkPh:0,blinkIn:2.5,blink:0,
             z:0,zv:0,mood:null,moodT:0,afterArrive:null,headTilt:new Spring(0,{damping:.7,response:.6})};
const squash = new Spring(1,{damping:.38,response:.34});
const freeSpot = () => { for(let i=0;i<20;i++){ const x=rand(WALK.x0,WALK.x1), y=rand(WALK.y0,WALK.y1); if(Math.hypot(x-BED[0],y-BED[1])>1.1) return [x,y]; } return [3,3]; };
function walkTo(x,y,then){ cat.tx=clamp(x,WALK.x0,WALK.x1); cat.ty=clamp(y,WALK.y0,WALK.y1); cat.state='walk'; cat.afterArrive=then||null; }
function mood(m,sec){ cat.mood=m; cat.moodT=sec; }
function jump(v=200){ if(cat.z<=0){ cat.zv=RM?0:v; squash.vel=RM?0:3; } }
function wakeUp(){ if(cat.state==='sleep'){ cat.state='idle'; cat.timer=2.2; squash.vel=-3; petPose='wake'; petPoseT=1.8; } }

function updateCat(dt,t){
  // behaviour
  if(cat.state==='walk'){
    const dx=cat.tx-cat.x, dy=cat.ty-cat.y, d=Math.hypot(dx,dy), sp=1.15*dt;
    if(d<=sp){ cat.x=cat.tx; cat.y=cat.ty; cat.state='idle'; cat.timer=rand(2,5); const f=cat.afterArrive; cat.afterArrive=null; if(f) f(); }
    else { cat.x+=dx/d*sp; cat.y+=dy/d*sp; const sdx=(dx-dy); if(Math.abs(sdx)>.02) cat.dir = sdx>0?1:-1; cat.walkPh+=dt*11; }
  } else if(cat.state==='idle'){
    cat.timer-=dt;
    if(cat.timer<=0){
      const night = timeState.phase==='night';
      if(Math.random() < (night?.5:.16)) walkTo(BED[0],BED[1]+.05,()=>{ cat.state='sleep'; cat.timer=rand(10,18); });
      else if(LOW && Math.random()<.35){ walkTo(4.6,2.3,()=>{ petPose='sit-open'; petPoseT=2.5; setTimeout(()=>{ if(!zoomed) toastSoft(); },400); }); }
      else if(Math.random()<.45){ idleAct(); cat.timer=petPoseT+rand(1,2.5); }
      else { const [x,y]=freeSpot(); walkTo(x,y); }
    }
  } else if(cat.state==='sleep'){
    cat.timer-=dt; if(cat.timer<=0 && timeState.phase!=='night'){ wakeUp(); }
  }
  // jump physics
  if(cat.z>0 || cat.zv!==0){ cat.zv-=900*dt; cat.z+=cat.zv*dt; if(cat.z<=0){ cat.z=0; cat.zv=0; squash.vel=RM?0:-4.5; } }
  squash.step(dt); cat.headTilt.step(dt);
  if(cat.moodT>0){ cat.moodT-=dt; if(cat.moodT<=0) cat.mood=null; }
  // blink
  cat.blinkIn-=dt; if(cat.blinkIn<=0){ cat.blink=.14; cat.blinkIn=rand(2.2,5); }
  if(cat.blink>0) cat.blink-=dt;

  // render
  sortCat();
  if(petPoseT>0) petPoseT-=dt;
  setPetImg(pickPet());
  const [sx,sy]=iso(cat.x,cat.y);
  catG.setAttribute('transform',`translate(${sx.toFixed(2)} ${sy.toFixed(2)})`);
  const walking=cat.state==='walk', sleeping=cat.state==='sleep';
  const bob = walking && !RM ? -Math.abs(Math.sin(cat.walkPh))*2.6 : 0;
  const breathe = sleeping ? 1+Math.sin(t*2.2)*.025 : 1;
  const sy2 = squash.v*breathe, sx2 = (2-squash.v);
  catBody.setAttribute('transform',`translate(0 ${(-cat.z+bob).toFixed(2)}) scale(${(cat.dir*sx2).toFixed(3)} ${sy2.toFixed(3)})`);
  const sh = clamp(1-cat.z/160,.5,1); catShadow.setAttribute('transform',`scale(${sh})`);
  const wag = sleeping ? Math.sin(t*1.2)*3 : Math.sin(t*(cat.mood==='happy'?10:2.6))*(cat.mood==='happy'?14:8);
  tailG.setAttribute('transform',`rotate(${wag.toFixed(2)} 9 -8)`);
  headG.setAttribute('transform',`rotate(${(cat.headTilt.v + (sleeping?6:0)).toFixed(2)} 0 -20)`);
  const ff = walking ? Math.sin(cat.walkPh)*2 : 0;
  footL.setAttribute('transform',`translate(0 ${(-Math.max(0,ff)).toFixed(2)})`); footR.setAttribute('transform',`translate(0 ${(-Math.max(0,-ff)).toFixed(2)})`);
  const happy = cat.mood==='happy';
  eyesHappy.setAttribute('opacity', happy&&!sleeping?1:0);
  eyesSleep.setAttribute('opacity', sleeping?1:0);
  eyesOpen.setAttribute('opacity', happy||sleeping?0:1);
  eyesOpen.setAttribute('transform', cat.blink>0 ? 'translate(0 -34) scale(1 .12) translate(0 34)' : '');
  zzz.setAttribute('opacity', sleeping?(.55+.45*Math.sin(t*2)):0);
  zzz.setAttribute('transform',`translate(0 ${(Math.sin(t*1.6)*2).toFixed(2)})`);
}

/* ───────── particles (hearts, fish, yarn) ───────── */
const parts=[];
const HEART='M0 3.2 C -6.4 -1.6,-5.2 -8.4,0 -5.2 C 5.2 -8.4,6.4 -1.6,0 3.2Z';
function spawn(markup,o){ const el=document.createElementNS(SVGNS,'g'); el.innerHTML=markup; fxG.appendChild(el); parts.push(Object.assign({el,x:0,y:0,vx:0,vy:0,g:0,life:1,max:1,s:1,ds:0,rot:0,vr:0,fade:true},o)); }
function catHead(){ const [sx,sy]=iso(cat.x,cat.y); return [sx, sy-cat.z-40]; }
function hearts(n){
  const [hx,hy]=catHead();
  for(let i=0;i<n;i++) setTimeout(()=>spawn(`<path d="${HEART}" fill="${Math.random()<.5?'#EE7F9C':'#F7A3B7'}"/>`,
    {x:hx+rand(-10,10),y:hy+rand(-4,6),vx:rand(-18,18),vy:rand(-55,-35),life:1.3,max:1.3,s:rand(.8,1.25),ds:.25,rot:rand(-15,15)}), i*70);
}
function updateParts(dt){
  for(let i=parts.length-1;i>=0;i--){ const p=parts[i];
    p.life-=dt; p.vy+=p.g*dt; p.x+=p.vx*dt; p.y+=p.vy*dt; p.s+=p.ds*dt; p.rot+=p.vr*dt;
    if(p.onStep) p.onStep(p,dt);
    if(p.life<=0){ p.el.remove(); parts.splice(i,1); if(p.onEnd) p.onEnd(); continue; }
    const a = p.fade ? Math.min(1, p.life/p.max*2.2) : 1;
    p.el.setAttribute('transform',`translate(${p.x.toFixed(2)} ${p.y.toFixed(2)}) rotate(${p.rot.toFixed(1)}) scale(${p.s.toFixed(3)})`);
    p.el.setAttribute('opacity',a.toFixed(3));
  }
}

/* ───────── time of day ───────── */
const PAL = {
  day:  {top:'#9ED4F2',bot:'#E6F5FC',ov:'#2E3470',ovA:0,  glow:0,  sun:1,moon:0,beam:.6, lights:0},
  dusk: {top:'#F49C7C',bot:'#FCDDA6',ov:'#E8865A',ovA:.2, glow:.55,sun:.8,moon:0,beam:.35,lights:.7},
  night:{top:'#252D5E',bot:'#4B4F8D',ov:'#2B3170',ovA:.46,glow:1,  sun:0,moon:1,beam:0,  lights:1}
};
const hex2=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)), mix=(a,b,t)=>'#'+hex2(a).map((v,i)=>Math.round(lerp(v,hex2(b)[i],t)).toString(16).padStart(2,'0')).join('');
const timeState={mode:'auto',phase:'day',from:PAL.day,to:PAL.day,k:1};
function phaseNow(){ const h=new Date().getHours()+new Date().getMinutes()/60; return (h>=6.5&&h<16.5)?'day':(h>=16.5&&h<19)||(h>=5&&h<6.5)?'dusk':'night'; }
function setPhase(ph,instant){
  if(ph===timeState.phase && !instant) return;
  timeState.from=curPal(); timeState.to=PAL[ph]; timeState.phase=ph; timeState.k=instant?1:0; timeState.t0=performance.now();
  if(ph!=='night' && cat.state==='sleep' && Math.random()<.7) wakeUp();
}
function curPal(){ const {from,to,k}=timeState, e=k<.5?2*k*k:1-(-2*k+2)**2/2; const o={}; for(const key in to) o[key]= typeof to[key]==='string' ? mix(from[key],to[key],e) : lerp(from[key],to[key],e); return o; }
function updateTime(dt){
  if(timeState.k<1){ timeState.k=Math.min(1,(performance.now()-timeState.t0)/1600); }
  const p=curPal();
  $('#skyTop').setAttribute('stop-color',p.top); $('#skyBot').setAttribute('stop-color',p.bot);
  const ov=$('#nightOv'); ov.setAttribute('fill',p.ov); ov.setAttribute('opacity',p.ovA.toFixed(3));
  $('#glow').setAttribute('opacity',p.glow.toFixed(3)); $('#sun').setAttribute('opacity',p.sun.toFixed(3)); $('#moon').setAttribute('opacity',p.moon.toFixed(3));
  $('#beam').setAttribute('opacity',p.beam.toFixed(3)); $('#lightsGlow').setAttribute('opacity',p.lights.toFixed(3)); $('#shadeHot').setAttribute('opacity',(p.glow*.85).toFixed(3));
}
const TIME_ICONS={
  day:'<circle cx="12" cy="12" r="4.2" fill="#F4B948"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4" stroke="#F4B948" stroke-width="2" stroke-linecap="round"/>',
  dusk:'<path d="M4 17h16" stroke="#E88A5E" stroke-width="2" stroke-linecap="round"/><path d="M7.5 17a4.5 4.5 0 0 1 9 0z" fill="#F4A26E"/><path d="M12 6v3M5.5 9.5l1.6 1.6M18.5 9.5l-1.6 1.6" stroke="#E88A5E" stroke-width="2" stroke-linecap="round"/>',
  night:'<path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z" fill="#7C83C8"/>'
};
const MODES=['auto','day','dusk','night'], MODE_LBL={auto:'自動',day:'白天',dusk:'黃昏',night:'晚上'};
function refreshTimePill(){ const ph=timeState.phase; $('#timeIcon').innerHTML=TIME_ICONS[ph]; $('#timeLbl').textContent = timeState.mode==='auto' ? '自動 · '+MODE_LBL[ph] : MODE_LBL[ph]; }
$('#timePill').addEventListener('click',()=>{ timeState.mode=MODES[(MODES.indexOf(timeState.mode)+1)%4]; setPhase(timeState.mode==='auto'?phaseNow():timeState.mode); refreshTimePill(); });
function tickClock(){ const d=new Date(), m=d.getMinutes()+d.getSeconds()/60, h=(d.getHours()%12)+m/60;
  $('#hourH').setAttribute('transform',`rotate(${h*30})`); $('#minH').setAttribute('transform',`rotate(${m*6})`);
  if(timeState.mode==='auto'){ const ph=phaseNow(); if(ph!==timeState.phase){ setPhase(ph); refreshTimePill(); } } }

/* ───────── zoom into the pet ───────── */
const zoom = new Spring(0,{damping:.92,response:.55});
const petS = new Spring(0,{damping:.86,response:.38});
let zoomed=false;
function enterZoom(){ if(zoomed) return; zoomed=true; wakeUp(); cat.state='pose'; cat.dir=1; cat.afterArrive=null; zoom.to(1); petS.to(1); setTimeout(()=>{ mood('happy',1.2); squash.vel=-3; },260); }
function exitZoom(){ if(!zoomed) return; zoomed=false; zoom.to(0); petS.to(0); cat.state='idle'; cat.timer=1.5; }
$('#backBtn').addEventListener('click',exitZoom);

const world=$('#world'), svg=$('#room');
function renderWorld(){
  const z=zoom.v, [cx,cy]=iso(cat.x,cat.y);
  const s=1+1.45*z, fx=lerp(195,cx,z), fy=lerp(262,cy-26,z), ax=195, ay=lerp(262,212,z);
  world.setAttribute('transform',`translate(${ax.toFixed(2)} ${ay.toFixed(2)}) scale(${s.toFixed(4)}) translate(${(-fx).toFixed(2)} ${(-fy).toFixed(2)})`);
  const ui=1-clamp(z,0,1);
  for(const el of [$('#cards'),$('#nav')]){ el.style.opacity=ui.toFixed(3); el.style.transform=`translateY(${(z*24).toFixed(1)}px)`; el.style.pointerEvents=z>.5?'none':''; }
  $('#timePill').style.opacity=ui; $('#timePill').style.pointerEvents=z>.5?'none':'';
  const b=$('#backBtn'); b.style.opacity=clamp(z,0,1); b.style.pointerEvents=z>.5?'auto':'none'; b.style.transform=`translateX(${((1-z)*-12).toFixed(1)}px)`;
}

/* pointer on the room: tap cat → zoom; tap floor → cat walks over; in close-up, rub to pet */
const toWorld = e => { const pt=svg.createSVGPoint(); pt.x=e.clientX; pt.y=e.clientY; return pt.matrixTransform(world.getScreenCTM().inverse()); };
let rub=null;
svg.addEventListener('pointerdown',e=>{
  const onCat = e.target.closest && e.target.closest('#cat');
  if(!zoomed){
    if(onCat){ squash.vel=-2.5; enterZoom(); return; }
    const p=toWorld(e), a=(p.x-CX)/TW, b=(p.y-TOP)/TH, gx=(a+b)/2, gy=(b-a)/2;
    if(gx>0&&gx<N&&gy>0&&gy<N){ wakeUp(); walkTo(gx,gy); spawnTapRing(p.x,p.y); }
    return;
  }
  if(onCat){ svg.setPointerCapture(e.pointerId); rub={x:e.clientX,y:e.clientY,dist:0,last:0}; }
  else if(e.clientY < $('#petSheet').getBoundingClientRect().top - 10) exitZoom();
});
svg.addEventListener('pointermove',e=>{
  if(!rub) return; const d=Math.hypot(e.clientX-rub.x,e.clientY-rub.y); rub.dist+=d; rub.x=e.clientX; rub.y=e.clientY;
  if(rub.dist-rub.last>38){ rub.last=rub.dist; hearts(1); squash.vel=-1.6; mood('happy',1.2); cat.headTilt.to(rand(-14,14)); }
});
const endRub=()=>{ if(!rub) return; const tap=rub.dist<10; rub=null; cat.headTilt.to(0); if(tap) doAct('pet'); else bump('mood',3); };
svg.addEventListener('pointerup',endRub); svg.addEventListener('pointercancel',endRub);
function spawnTapRing(x,y){ spawn(`<ellipse rx="9" ry="4.5" fill="none" stroke="#fff" stroke-width="2"/>`,{x,y,life:.45,max:.45,s:.6,ds:2.4}); }

/* ───────── pet actions（解鎖條件由 App 提供） ───────── */
const ACTS=[
  {id:'pet',  name:'摸摸',  hint:'記 3 次解鎖',   bg:'#FFE9EE', icon:'<ellipse cx="12" cy="15.5" rx="5" ry="4.2" fill="#EE8FA8"/><circle cx="6.3" cy="10.3" r="2" fill="#EE8FA8"/><circle cx="9.6" cy="7.2" r="2.1" fill="#EE8FA8"/><circle cx="14.4" cy="7.2" r="2.1" fill="#EE8FA8"/><circle cx="17.7" cy="10.3" r="2" fill="#EE8FA8"/>'},
  {id:'hug',  name:'抱抱',  hint:'記 8 次解鎖',   bg:'#FFE9EE', icon:'<use href="#i-heart"/>'},
  {id:'snack',name:'零食',  hint:'吃飽飽',        bg:'#E5F0FB', icon:'<path d="M3 12c3.2-5 10-5.8 14-1l4-3.2v8.4l-4-3.2c-4 4.8-10.8 4-14-1z" fill="#8FB3DE"/><circle cx="8" cy="11.2" r="1.2" fill="#3E4F66"/><path d="M11 9.5q1.4 2.5 0 5" stroke="#fff" stroke-width="1.3" fill="none" stroke-linecap="round"/>'},
  {id:'play', name:'一起玩',hint:'兩人今天都記帳', bg:'#FFF3D6', icon:'<circle cx="12" cy="12" r="7.5" fill="#F4B948"/><path d="M6 9.5q6-3.5 12 1M5.5 13.5q6.5-3.5 13 0M8 18q4-5 9.5-4.5" stroke="#fff" stroke-width="1.4" fill="none" stroke-linecap="round"/>'},
  {id:'walk', name:'放風',  hint:'連續記帳 3 天', bg:'#E6F3E6', icon:'<path d="M5 19C5 10 11 5 19 5c0 8-5 14-14 14z" fill="#7DBB86"/><path d="M5 19l8-8" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/>'},
  {id:'dress',name:'洗澡打扮',hint:'7 天沒超支',   bg:'#F1EAFB', icon:'<path d="M12 12L4.5 7.5v9zM12 12l7.5-4.5v9z" fill="#B49BE0"/><circle cx="12" cy="12" r="2.4" fill="#9A7FD0"/>'}
];
let LOCKS={}, onAct=null;
const LOCKSVG='<svg class="lock" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="5" y="11" width="14" height="9" rx="2.5" fill="currentColor" fill-opacity=".15"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
function buildActs(){
  $('#acts').innerHTML = ACTS.map(a=>`<button class="act${LOCKS[a.id]?' locked':''}" data-act="${a.id}">
    ${LOCKS[a.id]?LOCKSVG:''}<span class="ic" style="--bg:${a.bg}"><svg viewBox="0 0 24 24">${a.icon}</svg></span><b>${a.name}</b><small>${a.hint}</small></button>`).join('');
}
function bump(){ if(onAct) onAct('rub'); }
function doAct(id,btn){
  if(LOCKS[id]){ shake(btn); toast(lockIcon()+LOCKS[id]); return; }
  if(id==='pet'){ petPose='pet'; petPoseT=1.6; squash.vel=-4; mood('happy',1.5); hearts(3); }
  if(id==='hug'){ petPose='hug'; petPoseT=2.2; jump(230); mood('happy',2.2); hearts(9); }
  if(id==='snack'){ const [hx,hy]=catHead();
    spawn(`<path d="M-9 0C-5-5.5 4-6 8 0l5-4v8l-5-4c-4 6-13 5.5-17 0z" fill="#8FB3DE" stroke="#5E7FA8" stroke-opacity=".4"/><circle cx="-4" cy="-.8" r="1" fill="#3E4F66"/>`,
      {x:hx+2,y:hy-70,vy:0,g:520,life:.52,max:.52,fade:false,rot:-20,vr:60,onEnd:()=>{ petPose='eat'; petPoseT=1.8; squash.vel=-5; mood('happy',1.6); hearts(2); toast(fishIcon()+PETNAME+'吃得好開心'); }}); }
  if(id==='play'){ const [sx,sy]=iso(cat.x,cat.y);
    spawn(`<circle r="6" fill="#F4B948" stroke="#C98A20" stroke-opacity=".4"/><path d="M-4 -2q4-3 8 1M-4 2q4-3 8 0" stroke="#fff" stroke-width="1" fill="none"/>`,
      {x:sx-34,y:sy-6,life:1.5,max:1.5,fade:false,onStep:(p)=>{ const k=1-p.life/p.max; p.x=sx-34+68*k; p.y=sy-6-Math.abs(Math.sin(k*Math.PI*3))*14; p.rot=k*720; }});
    cat.dir=1; jump(170); setTimeout(()=>{cat.dir=-1; jump(190);},480); setTimeout(()=>{cat.dir=1; jump(150); mood('happy',1.4); hearts(4);},960); }
  if(id==='walk'){ exitZoom(); setTimeout(()=>walkTo(2.2,4.9,()=>{ petPose='play'; petPoseT=2.4; hearts(3); }),400); }
  if(id==='dress'){ petPose='groom'; petPoseT=2.4; hearts(5); }
  if(onAct) onAct(id);
}
function shake(el){ if(!el||RM) return; const s=new Spring(0,{damping:.3,response:.25}); s.vel=260; const run=()=>{ s.step(1/60); el.style.translate=`${s.v.toFixed(2)}px 0`; if(s.v||s.vel) requestAnimationFrame(run); else el.style.translate=''; }; run(); }

/* ───────── main loop ───────── */
const coinS = new Spring(1,{damping:.4,response:.32});
function renderSheets(){
  const ps=$('#petSheet');
  ps.style.transform=`translateY(${((1-petS.v)*(ps.offsetHeight+30)).toFixed(1)}px)`;
  $('#coinChip').style.transform=`scale(${coinS.v.toFixed(3)})`;
}
let last=performance.now(); const T0=last;
function frame(now){
  const dt=Math.min((now-last)/1000,1/30); last=now; const t=(now-T0)/1000;
  zoom.step(dt); petS.step(dt); coinS.step(dt);
  if(!RM) document.querySelectorAll('#twinkles path').forEach(p=>p.setAttribute('opacity',(.25+.75*Math.max(0,Math.sin(t*1.3+p.dataset.i*1.9))).toFixed(2)));
  updateCat(dt,t); updateParts(dt); updateTime(dt); renderWorld(); renderSheets();
  requestAnimationFrame(frame);
}
let toastSoftT=0;
function toastSoft(){ const now=Date.now(); if(now-toastSoftT<90000) return; toastSoftT=now;
  const L3=[PETNAME+'抱著空碗，水汪汪地看著你',PETNAME+'蹭蹭你的腳，想要你陪陪牠',PETNAME+'趴在旁邊，尾巴輕輕搖'];
  toast(heartIcon()+L3[Math.floor(Math.random()*L3.length)]); }
const lockIcon=()=>'<svg viewBox="0 0 24 24" fill="none" stroke="#FFE3A3" stroke-width="2.2" stroke-linecap="round"><rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
const heartIcon=()=>'<svg viewBox="0 0 24 24"><use href="#i-heart"/></svg>';
const fishIcon=()=>'<svg viewBox="0 0 24 24"><path d="M3 12c3.2-5 10-5.8 14-1l4-3.2v8.4l-4-3.2c-4 4.8-10.8 4-14-1z" fill="#8FB3DE"/></svg>';
const toast=(h)=>window.toast&&window.toast(h);

window.Room = {
  async init(species, name){
    MAN = await (await fetch('assets/sprites/manifest.json')).json();
    SPECIES=species||'abyssinian'; PETNAME=name||'寶貝';
    buildRoom(); buildCat(); buildActs(); preloadPet();
    $('#acts').addEventListener('click',e=>{ const b=e.target.closest('.act'); if(b) doAct(b.dataset.act,b); });
    setPhase(phaseNow(),true); refreshTimePill(); tickClock(); setInterval(tickClock,1000);
    requestAnimationFrame(frame);
  },
  setPet(species,name){ SPECIES=species; PETNAME=name; petCur=''; preloadPet(); },
  setLocks(l){ LOCKS=l||{}; buildActs(); },
  setLow(v){ LOW=!!v; },
  onAct(f){ onAct=f; },
  celebrate(){ wakeUp(); if(cat.state==='walk'){ cat.state='idle'; cat.timer=2; } jump(210); mood('happy',2); hearts(5); },
  pulseCoin(){ coinS.vel=RM?0:7; },
  exitZoom(){ exitZoom(); },
  isZoomed(){ return zoomed; },
  manifest(){ return MAN; }
};

window.Spring=Spring;
})();
