/* 房間與寵物：正式素材、可以佈置的家具、壁紙地板、節日裝飾、好幾隻寵物、穿戴 */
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

/* ───────── isometric helpers ───────── */
const TW=30, TH=15, CX=195, TOP=250;
let NX=6, NY=6, WH=180, WINS=[[.45,3]];   // 地板格數、牆高、窗邊位置（每間房間不同）
const iso = (x,y,z=0) => [CX+(x-y)*TW, TOP+(x+y)*TH - z];
const P = pts => pts.map(p => p[0].toFixed(1)+','+p[1].toFixed(1)).join(' ');
const onR=(t,z)=>[CX+t*TW, TOP+t*TH-z], onL=(t,z)=>[CX-t*TW, TOP+t*TH-z];
const RX=360/1178, RY=180/610, R0=[195-620*RX, 250-612*RY];
const rp=(px,py)=>[R0[0]+px*RX, R0[1]+py*RY];               // 空房間圖的像素 → 房間座標
const G = () => window.Game;

/* ───────── 房間外框（固定的部分） ───────── */
function patDefs(){
  const I=G().ITEMS; let s='';
  const body=(it)=>{ const c=it.c;
    switch(it.pat){
      case 'dots': return `<rect width="16" height="16" fill="${c}" opacity=".35"/><circle cx="4" cy="4" r="1.8" fill="${c}"/><circle cx="12" cy="12" r="1.8" fill="${c}"/>`;
      case 'stripe': return `<rect width="16" height="16" fill="${c}" opacity=".3"/><rect width="6" height="16" fill="${c}" opacity=".85"/>`;
      case 'flower': return `<rect width="16" height="16" fill="${c}" opacity=".28"/><g fill="${c}"><circle cx="8" cy="5.5" r="1.7"/><circle cx="10.5" cy="8" r="1.7"/><circle cx="8" cy="10.5" r="1.7"/><circle cx="5.5" cy="8" r="1.7"/></g><circle cx="8" cy="8" r="1.2" fill="#FFF1C9"/>`;
      case 'solid': return `<rect width="16" height="16" fill="${c}"/>`;
      case 'check': return `<rect width="16" height="16" fill="${c}" opacity=".45"/><rect width="8" height="8" fill="${c}"/><rect x="8" y="8" width="8" height="8" fill="${c}"/>`;
      case 'herring': return `<rect width="16" height="16" fill="${c}" opacity=".55"/><path d="M0 4l8 4 8-4M0 12l8 4 8-4" stroke="#fff" stroke-opacity=".45" stroke-width="1.2" fill="none"/>`;
      case 'tile': return `<rect width="16" height="16" fill="${c}"/><path d="M0 .5h16M.5 0v16" stroke="#fff" stroke-width="1.2" opacity=".8"/>`;
    } return '';
  };
  Object.keys(I).forEach(k=>{ const it=I[k]; if(it.t!=='wallp'&&it.t!=='floorp') return;
    [['I',''],['L','matrix(1,-.5,0,1,0,0)'],['R','matrix(1,.5,0,1,0,0)'],['F','matrix(1,.5,-1,.5,0,0)']].forEach(([v,tf])=>{
      s+=`<pattern id="pat-${k}-${v}" width="16" height="16" patternUnits="userSpaceOnUse"${tf?` patternTransform="${tf}"`:''}>${body(it)}</pattern>`; }); });
  return s;
}
function buildRoom(){
  let s = `<defs>
    <radialGradient id="glowG"><stop offset="0" stop-color="#FFD98A" stop-opacity=".8"/><stop offset=".5" stop-color="#FFC970" stop-opacity=".3"/><stop offset="1" stop-color="#FFC970" stop-opacity="0"/></radialGradient>
    <radialGradient id="halo" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#FFE3B0" stop-opacity=".75"/><stop offset=".6" stop-color="#FCE7C6" stop-opacity=".35"/><stop offset="1" stop-color="#FBF3E4" stop-opacity="0"/></radialGradient>
    <filter id="soft" x="-20%" y="-80%" width="140%" height="260%"><feGaussianBlur stdDeviation="7"/></filter>
    ${patDefs()}
  </defs>`;
  s += `<ellipse cx="195" cy="262" rx="235" ry="210" fill="url(#halo)"/>
    <g id="twinkles" fill="#F4C25E">${[[38,120,1],[352,112,.8],[22,262,.7],[370,236,1],[60,400,.8],[336,412,.7]].map(([x,y,k],i)=>`<path data-i="${i}" transform="translate(${x} ${y}) scale(${k})" d="M0 -6 Q1 -1 6 0 Q1 1 0 6 Q-1 1 -6 0 Q-1 -1 0 -6Z"/>`).join('')}</g>`;
  s += `<ellipse cx="195" cy="446" rx="176" ry="15" fill="#8C6A55" opacity=".22" filter="url(#soft)"/>`;
  s += `<image id="roomImg" href="assets/room/room.png" x="0" y="0" width="1244" height="1240" preserveAspectRatio="none"/>`;
  s += `<image id="nightImg" href="assets/room/room-night.png" x="0" y="0" width="1244" height="1240" preserveAspectRatio="none" opacity="0" style="pointer-events:none;display:none"/>`;
  // 壁紙、地板花紋：疊在房間圖上（multiply），換了就換
  s += `<g id="paper" style="pointer-events:none"></g>`;
  s += `<g id="grid" style="display:none;pointer-events:none"></g>`;
  s += `<g id="flatL"></g><g id="kibL"></g><g id="wallL"></g><g id="festW"></g><g id="furn"></g>`;
  s += `<g id="selRing" style="pointer-events:none"></g>`;
  s += `<polygon id="nightOv" points="0,0" fill="#2E3470" opacity="0" style="pointer-events:none"/>`;
  s += `<image id="moonImg" href="assets/room/room-moon.png" x="0" y="0" width="1244" height="1240" preserveAspectRatio="none" opacity="0" style="pointer-events:none;display:none"/>`;
  s += `<g id="glowL" style="pointer-events:none"></g>`;
  s += `<g id="fx" style="pointer-events:none"></g>`;
  $('#world').innerHTML = s;
  applyGeom(GEOM);
}
/* 房間的形狀：圖的寬高、地板三個角在圖上的位置（後角、右角、左角）、地板格數 */
let GEOM={w:1244,h:1240,back:[620,612],right:[1209,917],left:[31,917],nx:6,ny:6,wins:[[.45,3]]};
function applyGeom(g){
  GEOM=g; NX=g.nx; NY=g.ny; WINS=g.wins||[[.45,3]];
  // 圖的像素 → 房間座標：解三個點的仿射轉換
  const [bx,by]=g.back, [rx,ry]=g.right, [lx,ly]=g.left, B=iso(0,0), Rr=iso(NX,0), L=iso(0,NY);
  const det=(rx-bx)*(ly-by)-(lx-bx)*(ry-by);
  const a=((Rr[0]-B[0])*(ly-by)-(L[0]-B[0])*(ry-by))/det, c=((L[0]-B[0])*(rx-bx)-(Rr[0]-B[0])*(lx-bx))/det;
  const b=((Rr[1]-B[1])*(ly-by)-(L[1]-B[1])*(ry-by))/det, d=((L[1]-B[1])*(rx-bx)-(Rr[1]-B[1])*(lx-bx))/det;
  const e=B[0]-a*bx-c*by, f=B[1]-b*bx-d*by;
  const mt=`matrix(${[a,b,c,d,e,f].map(v=>v.toFixed(5)).join(' ')})`;
  ['#roomImg','#nightImg','#moonImg'].forEach(id=>{ const im=$(id); if(!im) return; im.setAttribute('width',g.w); im.setAttribute('height',g.h); im.setAttribute('transform',mt); });
  WH=d*by;   // 後角從地板到牆頂（圖的最上面）的高度
  if(!(WH>60&&WH<400)) WH=180;
  const sil=[iso(0,0,WH),iso(NX,0,WH),iso(NX,0,-6),iso(NX,NY,-6),iso(0,NY,-6),iso(0,NY,WH)];
  $('#nightOv').setAttribute('points',P(sil));
  let gl=''; for(let i=0;i<=NX;i++) gl+=`<line x1="${iso(i,0)[0]}" y1="${iso(i,0)[1]}" x2="${iso(i,NY)[0]}" y2="${iso(i,NY)[1]}"/>`;
  for(let j=0;j<=NY;j++) gl+=`<line x1="${iso(0,j)[0]}" y1="${iso(0,j)[1]}" x2="${iso(NX,j)[0]}" y2="${iso(NX,j)[1]}"/>`;
  $('#grid').innerHTML = `<g stroke="#fff" stroke-width="1" opacity=".75">${gl}</g>`;
  WALK.x1=NX-.4; WALK.y1=NY-.5;
}
function renderPaper(l){
  const WALL_L=[iso(0,NY,WH),iso(0,0,WH),iso(0,0),iso(0,NY)], WALL_R=[iso(0,0,WH),iso(NX,0,WH),iso(NX,0),iso(0,0)], FLOOR=[iso(0,0),iso(NX,0),iso(NX,NY),iso(0,NY)];
  let s='';
  if(l.wallp && G().ITEMS[l.wallp]){ s+=`<polygon points="${P(WALL_L)}" fill="url(#pat-${l.wallp}-L)" opacity=".38"/><polygon points="${P(WALL_R)}" fill="url(#pat-${l.wallp}-R)" opacity=".32"/>`; }
  if(l.floorp && G().ITEMS[l.floorp]) s+=`<polygon points="${P(FLOOR)}" fill="url(#pat-${l.floorp}-F)" opacity=".42"/>`;
  $('#paper').innerHTML=s;
}

/* ───────── 家具：照佈置畫出來 ───────── */
let LAYOUT={items:[]}, BED=[5.1,3.85], BOWL=[4.85,1.95], TREE=null, TOYS=0, DECOR=false, SEL=null;
function itemArt(x){
  const it=G().ITEMS[x.k]; if(!it) return null;
  if(it.svg) return {svg:it.svg,w:it.w,h:it.h,flip:x.r%2===1};
  let [href,w,h]=it.art, flip=false; const r=x.r||0;
  if(it.dirs){ if(r>0){ [href,w,h]=it.dirs[r-1]; } }
  else if(r%2===1){ if(it.mirror) href=it.mirror; else flip=true; }
  return {href,w:w*it.sc,h:h*it.sc,flip};
}
function artMarkup(a,x,y,center){
  const X=center?x-a.w/2:x-a.w/2, Y=center?y-a.h/2:y-a.h;
  const tf=a.flip?` transform="translate(${(2*x).toFixed(1)} 0) scale(-1 1)"`:'';
  if(a.svg) return `<g${tf}><g transform="translate(${X.toFixed(1)} ${Y.toFixed(1)})">${G().SVGS[a.svg]}</g></g>`;
  return `<image href="${a.href}" x="${X.toFixed(1)}" y="${Y.toFixed(1)}" width="${a.w.toFixed(1)}" height="${a.h.toFixed(1)}"${tf}/>`;
}
function itemPos(x){
  const it=G().ITEMS[x.k];
  if(it.t==='wall'){ return x.wall==='L'?onL(x.t,x.z):onR(x.t,x.z); }
  if(it.t==='flat'){ const [a,b]=iso(x.x,x.y); return [a,b+(it.oy||0)]; }
  return [CX+(x.x-x.y)*TW, TOP+(x.x+x.y+(it.dd||.3))*TH];
}
function renderItems(){
  const I=G().ITEMS; let flat='', wall='', furn='';
  derive();
  LAYOUT.items.forEach(x=>{
    const it=I[x.k]; if(!it) return; const a=itemArt(x); if(!a) return;
    const [px,py]=itemPos(x), sel=DECOR?` data-u="${x.u}" data-bx="${px.toFixed(1)}" data-by="${py.toFixed(1)}" class="ditem${SEL===x.u?' sel':''}"`:'';
    if(it.t==='wall'){
      let m=artMarkup(a,px,py,true);
      if(x.k==='clock') m+=clockHands(a,px,py,it.sc);
      if(it.couple){ const tf=x.wall==='L'?'matrix(1,-.5,0,1,0,0)':'matrix(1,.5,0,1,0,0)'; m+=`<g transform="translate(${px+.5} ${py+4.5}) ${tf}"><image href="assets/couple.jpg" x="-13" y="-15" width="26" height="30" preserveAspectRatio="xMidYMid slice"/></g>`; }
      wall+=`<g${sel}>${m}</g>`;
    } else if(it.t==='flat') flat+=`<g${sel}>${artMarkup(a,px,py,!!it.center)}</g>`;
    else furn+=`<g data-d="${(x.x+x.y+(it.dd||.3)).toFixed(3)}"${sel}>${artMarkup(a,px,py,false)}</g>`;
  });
  $('#flatL').innerHTML=flat; $('#wallL').innerHTML=wall;
  const fu=$('#furn'); [...fu.children].forEach(c=>{ if(!c.classList.contains('petL')) c.remove(); });
  fu.insertAdjacentHTML('afterbegin',furn);
  renderFest(FEST, true);
  buildSlots();
  updateClocks();
  drawRing();
}
/* 寵物會用到的位置（窩、碗、貓跳台）和燈光：不重畫家具也能更新 */
function derive(){
  const I=G().ITEMS; BED=null; BOWL=null; TREE=null; TOYS=0;
  LAYOUT.items.forEach(x=>{ const it=I[x.k]; if(!it) return;
    if(it.bed && !BED) BED=[x.x,x.y]; if(it.bowl && !BOWL) BOWL=[x.x,x.y]; if(it.toy) TOYS++;
    if(x.k==='cattree' && !TREE){ const ar=itemArt(x); TREE=[x.x,x.y,ar.h*.8]; } });
  if(!BED) BED=[4.6,4.4]; if(!BOWL) BOWL=[4.6,2.3];
  BOWLX=LAYOUT.items.find(x=>x.k==='bowl')||null; drawKib();
  buildNav(); fixPets();
  // 燈光（夜晚）：跟著立燈走；同一個元素只改位置，不重建（重建會閃一下）
  if(!$('#glow')) $('#glowL').innerHTML='<g id="glow" opacity="0"><ellipse id="glow1" rx="105" ry="80" fill="url(#glowG)"/><ellipse id="glow2" rx="95" ry="40" fill="url(#glowG)"/></g>';
  const lamp=LAYOUT.items.find(x=>x.k==='lamp'), g=$('#glow');
  g.style.display=lamp?'':'none';
  if(lamp){ const [lx,ly]=itemPos(lamp); $('#glow1').setAttribute('cx',lx+6); $('#glow1').setAttribute('cy',ly-86); $('#glow2').setAttribute('cx',lx+40); $('#glow2').setAttribute('cy',ly+22); }
}
/* 時鐘：圖上的指針已經拿掉，用程式畫時針和分針，每 30 秒對一次現實時間（不畫秒針）
   錶面在圖上的位置（294×322 的圖）：中心 (141,164)，指向 12 點的方向 U、指向 3 點的方向 V（錶面有點斜） */
const CLOCK={w:294,h:322,cx:141,cy:164,U:[.5,-103],V:[93,18.5]};
function clockHands(a,px,py,sc){
  const f=a.flip?-1:1, cx=px+f*(CLOCK.cx-CLOCK.w/2)*sc, cy=py+(CLOCK.cy-CLOCK.h/2)*sc;
  const d=[cx,cy,f*CLOCK.U[0]*sc,CLOCK.U[1]*sc,f*CLOCK.V[0]*sc,CLOCK.V[1]*sc].map(v=>v.toFixed(2)).join(',');
  return `<g class="hands" data-c="${d}" stroke="#7E4E2C" stroke-linecap="round"><line class="hh" stroke-width="${(9*sc).toFixed(2)}"/><line class="mh" stroke-width="${(6*sc).toFixed(2)}"/><circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${(8*sc).toFixed(2)}" fill="#7E4E2C" stroke="none"/></g>`;
}
function updateClocks(){
  const now=new Date(), mi=now.getMinutes()+now.getSeconds()/60, hr=(now.getHours()%12)+mi/60;
  const at=(c,ang,len)=>{ const t=ang*Math.PI/180; return [c[0]+len*(Math.cos(t)*c[2]+Math.sin(t)*c[4]), c[1]+len*(Math.cos(t)*c[3]+Math.sin(t)*c[5])]; };
  document.querySelectorAll('#world .hands').forEach(g=>{
    const c=g.dataset.c.split(',').map(Number), h=at(c,hr*30,.48), m=at(c,mi*6,.76);
    const hh=g.querySelector('.hh'), mh=g.querySelector('.mh');
    hh.setAttribute('x1',c[0]); hh.setAttribute('y1',c[1]); hh.setAttribute('x2',h[0].toFixed(2)); hh.setAttribute('y2',h[1].toFixed(2));
    mh.setAttribute('x1',c[0]); mh.setAttribute('y1',c[1]); mh.setAttribute('x2',m[0].toFixed(2)); mh.setAttribute('y2',m[1].toFixed(2));
  });
}
function markSel(){ document.querySelectorAll('#world [data-u]').forEach(e=>e.classList.toggle('sel',e.dataset.u===SEL)); drawRing(); }
function drawRing(){
  const g=$('#selRing'); if(!g) return;
  const x=DECOR && SEL && LAYOUT.items.find(i=>i.u===SEL); if(!x){ g.innerHTML=''; return; }
  const it=G().ITEMS[x.k], a=itemArt(x), [px,py]=itemPos(x);
  if(it.t==='wall') g.innerHTML=`<ellipse cx="${px}" cy="${py}" rx="${(a.w/2+5).toFixed(1)}" ry="${(a.h/2+5).toFixed(1)}" fill="none" stroke="#F4B948" stroke-width="2" stroke-dasharray="5 4"/>`;
  else { const r=Math.max(16,a.w*.45); g.innerHTML=`<ellipse cx="${px}" cy="${(py-(it.t==='flat'&&it.center?0:2)).toFixed(1)}" rx="${r.toFixed(1)}" ry="${(r*.5).toFixed(1)}" fill="#F4B948" fill-opacity=".18" stroke="#F4B948" stroke-width="2" stroke-dasharray="5 4"/>`; }
}
/* 拖曳中：只移動被拖的那一件 */
function moveEl(x){
  const el=document.querySelector(`#world [data-u="${x.u}"]`); if(!el) return;
  const [px,py]=itemPos(x), it=G().ITEMS[x.k];
  el.setAttribute('transform',`translate(${(px-(+el.dataset.bx)).toFixed(1)} ${(py-(+el.dataset.by)).toFixed(1)})`);
  if(it.t!=='wall' && it.t!=='flat') el.dataset.d=(x.x+x.y+(it.dd||.3)).toFixed(3);
  drawRing();
}

/* ───────── 節日裝飾 ───────── */
let FEST='', FEST_ON=false;
function renderFest(decor,force){
  if(!force && FEST_ON && (decor||'')===FEST) return;   // 一樣的節日不要重畫
  FEST=decor||''; FEST_ON=true;
  const S=G().SVGS; let w='', f='';
  const put=(k,x,y,sc=1)=>`<g transform="translate(${x} ${y}) scale(${sc})">${S[k]}</g>`;
  if(decor==='lantern'){ w+=put('lantern',CX+1.2*TW-13,TOP+1.2*TH-150)+put('lantern',CX+5*TW-13,TOP+5*TH-150)+put('lantern',CX-2.4*TW-13,TOP+2.4*TH-150,.9); }
  if(decor==='heart'){ const [a,b]=iso(1.7,4.6); f+=put('heartb',a-12,b-52)+put('heartb',a+8,b-60,.85); }
  if(decor==='moon'){ const [a,b]=iso(4.3,1.2); f+=put('moonlamp',a-13,b-30,1.1); w+=put('lantern',CX+3.3*TW-13,TOP+3.3*TH-150,.85); }
  if(decor==='cake'){ const [a,b]=iso(3.3,3.3); f+=put('cake',a-13,b-24,1.1); w+=put('wreath',CX-1.6*TW-17,TOP+1.6*TH-140,.9); }
  if(decor==='wreath'){ w+=put('wreath',CX-1.6*TW-17,TOP+1.6*TH-140)+put('wreath',CX+5.1*TW-17,TOP+5.1*TH-140,.8); const [a,b]=iso(3.3,3.3); f+=put('cake',a-13,b-24,1.1); }
  $('#festW').innerHTML=w;
  const old=$('#festF'); if(old) old.remove();
  if(f) $('#furn').insertAdjacentHTML('beforeend',`<g id="festF" data-d="6.6">${f}</g>`);
  if(!force) buildSlots();
}

/* ───────── 寵物（可以好幾隻） ───────── */
const PK=52/300;
let MAN={};
const POSE_KEY=(sp,k)=>{
  const ab = sp==='abyssinian';
  const M={ sit:'sit-front', pet:'pet-back', hug:'hug-back', eat:'eat-back', sleep:'sleep-front',
    'sit-open':'sit-open','lie-open':'lie-open', meow:'meow', stretch:'stretch', yawn:'yawn', groom:'groom', play:'play', tilt:'tilt', wake:'wake',
    wf1:'walk1-open', wf2:'walk2-open', wf3: ab?'wf3c':'wf3', wb1: ab?'wb1':'walk1-back', wb2: ab?'wb2b':'walk2-back', wb3: ab?'wb3b':'wb3', jc:'jump-crouch', ja:'jump-air', ed:'eat-down', ec:'eat-chew' };
  return M[k]||k;
};
const NO_WEAR={jc:1,ja:1,ed:1,ec:1,sleep:1,'lie-open':1,eat:1,groom:1,stretch:1,hug:1,pet:1,wb1:1,wb2:1,wb3:1,play:1,yawn:1};
const CYC=['1','2','3','2'];
const IDLE_ACTS=[['stretch',1.8],['yawn',1.5],['groom',2.4],['play',2.6],['tilt',1.6],['meow',1.2]];
const LOW_ACTS=[['meow',1.6],['tilt',2],['play',2.6]];
const WALK={x0:.9,x1:5.6,y0:.9,y1:5.5};
let LOW=false, AWAY=false, BOWLX=null, KIB=0, kibKey='';
/* 碗裡的飼料：0–1，倒進去後慢慢吃完（只改這一層，不動家具圖） */
function drawKib(){
  const g=$('#kibL'); if(!g) return;
  const lv=Math.round(KIB*8)/8, k=BOWLX?`${BOWLX.x},${BOWLX.y},${lv}`:'';
  if(k===kibKey) return; kibKey=k;
  if(!BOWLX||lv<=0){ g.innerHTML=''; return; }
  const a=itemArt(BOWLX), [px,py]=itemPos(BOWLX), s=a.w/287, cx=px, cy=py-a.h+70*s, rx=(52+26*lv)*s, ry=(14+8*lv)*s, up=10*lv*s;
  let dots=''; const n=Math.round(6+16*lv);
  for(let i=0;i<n;i++){ const t=i*2.399, rr=Math.sqrt((i+.5)/n); dots+=`<circle cx="${(cx+Math.cos(t)*rr*rx*.85).toFixed(1)}" cy="${(cy-up+Math.sin(t)*rr*ry*.8).toFixed(1)}" r="${(7*s).toFixed(2)}" fill="${i%3?'#A0623A':'#C07D47'}"/>`; }
  g.innerHTML=`<ellipse cx="${cx.toFixed(1)}" cy="${(cy-up*.5).toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" fill="#8A5230"/>${dots}`;
}
/* ───────── 家具和走路 ─────────
   直接走過去：地上平平的（地毯、毛毯、寵物窩、碗、餐墊、毛線球）
   跳上去：沙發、抱枕、吊椅、貓跳台（數字＝坐的高度佔圖片高度的比例）；帳篷是鑽進去
   鑽過去：桌子、椅子、晾衣架（可以從底下走過，但不會停在底下）
   其他家具一律繞路。家具占的地方＝以位置為中心、邊長 dd 的方塊（dd 本來就是家具前緣到中心的深度） */
const JUMP={sofa:.2,armchair:.24,pillow:.5,swing:.42,cattree:.8,tent:0};
const UNDER={sidetable:1,diningtable:1,chair:1,bistro:1,dryrack:1};
const SNIFF={rug:1,blanket:1,yarn:1,catbed:1,petmat:1};
const CELL=.25, PAD=.18;
let NAV={items:[],nx:0,ny:0,x0:0,y0:0,blk:[],und:[]};
function buildNav(){
  const I=G().ITEMS, items=[];
  LAYOUT.items.forEach(x=>{ const it=I[x.k]; if(!it||it.t!=='furn') return;
    const r=Math.max(.13,(it.dd||.3)/2), cls=JUMP[x.k]!==undefined?'jump':UNDER[x.k]?'under':'block';
    items.push({x,k:x.k,u:x.u,cls,r,cx:x.x,cy:x.y,d:x.x+x.y+(it.dd||.3)}); });
  const x0=WALK.x0, y0=WALK.y0, nx=Math.floor((WALK.x1-x0)/CELL)+1, ny=Math.floor((WALK.y1-y0)/CELL)+1, blk=[], und=[];
  for(let j=0;j<ny;j++) for(let i=0;i<nx;i++){ const cx=x0+i*CELL, cy=y0+j*CELL; let b=0,u=0;
    items.forEach(f=>{ const inF=Math.abs(cx-f.cx)<f.r+PAD && Math.abs(cy-f.cy)<f.r+PAD; if(!inF) return; if(f.cls==='under') u=1; else b=1; });
    blk.push(b); und.push(u); }
  NAV={items,nx,ny,x0,y0,blk,und};
}
const cellOf=(x,y)=>[Math.round((x-NAV.x0)/CELL),Math.round((y-NAV.y0)/CELL)];
function cellOk(i,j){ return i>=0&&j>=0&&i<NAV.nx&&j<NAV.ny&&!NAV.blk[j*NAV.nx+i]; }
function isFree(x,y){ const [i,j]=cellOf(x,y); return cellOk(i,j); }
function canStand(x,y){ const [i,j]=cellOf(x,y); return cellOk(i,j)&&!NAV.und[j*NAV.nx+i]; }
/* 離 (x,y) 最近、可以走（stand=可以停下來）的地方 */
function nearestFree(x,y,stand){
  let best=null, bd=1e9;
  for(let j=0;j<NAV.ny;j++) for(let i=0;i<NAV.nx;i++){ if(!cellOk(i,j)||(stand&&NAV.und[j*NAV.nx+i])) continue;
    const cx=NAV.x0+i*CELL, cy=NAV.y0+j*CELL, d=(cx-x)**2+(cy-y)**2; if(d<bd){ bd=d; best=[cx,cy]; } }
  return best||[x,y];
}
function los(ax,ay,bx,by){ const n=Math.ceil(Math.hypot(bx-ax,by-ay)/.08); for(let k=1;k<=n;k++){ const t=k/n; if(!isFree(ax+(bx-ax)*t,ay+(by-ay)*t)) return false; } return true; }
/* 從 (sx,sy) 走到 (gx,gy) 的路：回傳轉彎點；走不到回傳 null */
function findPath(sx,sy,gx,gy){
  if(!NAV.nx) return [[gx,gy]];
  const pre=[];
  if(!isFree(sx,sy)){ const o=nearestFree(sx,sy); pre.push(o); sx=o[0]; sy=o[1]; }   // 卡在家具裡：先走出來
  if(!isFree(gx,gy)) [gx,gy]=nearestFree(gx,gy,true);
  if(los(sx,sy,gx,gy)) return pre.concat([[gx,gy]]);
  const W=NAV.nx, [si,sj]=cellOf(sx,sy), [ti,tj]=cellOf(gx,gy), S=sj*W+si, T=tj*W+ti;
  const g=new Map([[S,0]]), from=new Map(), open=[[Math.hypot(ti-si,tj-sj),S]], done=new Set();
  while(open.length){
    let bi=0; for(let k=1;k<open.length;k++) if(open[k][0]<open[bi][0]) bi=k;
    const [,c]=open.splice(bi,1)[0]; if(c===T) break; if(done.has(c)) continue; done.add(c);
    const ci=c%W, cj=(c-ci)/W;
    for(let dj=-1;dj<=1;dj++) for(let di=-1;di<=1;di++){ if(!di&&!dj) continue; const ni=ci+di, nj=cj+dj;
      if(!cellOk(ni,nj)) continue; if(di&&dj&&(!cellOk(ci+di,cj)||!cellOk(ci,cj+dj))) continue;   // 不切家具的角
      const n=nj*W+ni, ng=g.get(c)+(di&&dj?1.414:1);
      if(ng<(g.has(n)?g.get(n):1e9)){ g.set(n,ng); from.set(n,c); open.push([ng+Math.hypot(ti-ni,tj-nj),n]); } }
  }
  if(!from.has(T) && S!==T) return null;
  const cells=[]; for(let c=T;c!==S;c=from.get(c)) cells.unshift([NAV.x0+(c%W)*CELL, NAV.y0+Math.floor(c/W)*CELL]);
  cells[cells.length-1]=[gx,gy];
  // 拉直：能直接看到的轉彎點就跳過
  const out=[]; let ax=sx, ay=sy, k=0;
  while(k<cells.length){ let far=k; for(let m=cells.length-1;m>k;m--) if(los(ax,ay,cells[m][0],cells[m][1])){ far=m; break; }
    out.push(cells[far]); [ax,ay]=cells[far]; k=far+1; }
  return pre.concat(out);
}
/* 跳上家具前要站的地方：家具前面（靠近畫面這一側）找一個能站的點 */
function approachOf(f){
  const d=f.r+PAD+.2, c=[[f.cx+d,f.cy+d*.4],[f.cx+d*.4,f.cy+d],[f.cx+d,f.cy],[f.cx,f.cy+d],[f.cx-d,f.cy+d*.3],[f.cx+d*.3,f.cy-d]];
  return c.find(([x,y])=>canStand(x,y)) || nearestFree(f.cx,f.cy,true);
}
/* 寵物在地上的前後：家具占的是一塊方形，寵物只要在它右前方或左前方（x 或 y 超過家具前緣）就畫在家具前面。
   只看 x+y 的話，站在長沙發旁邊的寵物會被當成在沙發後面、被沙發圖蓋住 */
function depthAt(x,y){ let D=x+y; const sx=x-y;
  NAV.items.forEach(f=>{ if(f.d>D && Math.abs(sx-(f.cx-f.cy))<2*f.r+.45 && (x>=f.cx+f.r-.02 || y>=f.cy+f.r-.02)) D=f.d+.001; });   // 只管畫面上會疊到的家具
  return D; }
function seatOf(f){ if(f.k==='tent') return 0; if(f.k==='cattree'&&TREE) return TREE[2]; const a=itemArt(f.x); return a?a.h*JUMP[f.k]:20; }
function fixPets(){
  pets.forEach(p=>{
    if(p.onF){ const still=NAV.items.find(f=>f.u===p.onF.u&&f.cx===p.onF.cx&&f.cy===p.onF.cy); if(still) p.onF=still; else { p.onF=null; p.dOver=null; if(p.state==='perch'||p.state==='sleep') { p.state='idle'; p.timer=1; } } }
    if(!p.onF && p.state!=='hop' && !isFree(p.x,p.y)){ if(p.state==='sleep') p.wake(); p.walkTo(p.x,p.y); }
  });
}

const pets=[];
class Pet {
  constructor(d,i){
    this.id=d.id; this.sp=d.species; this.name=d.name; this.wear=d.wear||''; this.evoWear=d.evoWear||''; this.scale=d.scale||1;
    const [x,y]=i===0?[3.1,3.3]:[rand(2,4.5),rand(2,4.5)];
    Object.assign(this,{path:null,onF:null,dOver:null,hop:null,x,y,tx:x,ty:y,dir:1,state:'idle',timer:rand(1,3),walkPh:0,z:0,zv:0,mood:null,moodT:0,afterArrive:null,pose:null,poseT:0,cur:''});
    this.squash=new Spring(1,{damping:.38,response:.34});
    this.copies=[]; this.a=0; this.depth=x+y;
    this.makeCopies();
    this.preload();
  }
  // 每個前後位置（slot）各放一份寵物；只有一份看得到
  makeCopies(){
    this.copies.forEach(c=>c.L.remove()); this.copies=[];
    const slots=[...document.querySelectorAll('#furn > .slot')];
    const list=slots.length?slots:[$('#furn')];
    list.forEach(sl=>{
      const L=document.createElementNS(SVGNS,'g'); L.classList.add('petL'); L.dataset.pid=this.id; L.style.visibility='hidden';
      L.innerHTML=`<g class="pet" style="cursor:pointer"><ellipse class="sh" rx="13" ry="4.4" fill="#6B4E3A" opacity=".24"/><g class="body"><g class="flip"><svg class="img" overflow="hidden" preserveAspectRatio="none"><image class="aimg"/></svg></g><g class="wear"></g></g><g class="zzz" opacity="0" fill="#8E7A6B" font-weight="800" font-family="ui-rounded, sans-serif"><text x="14" y="-40" font-size="9">z</text><text x="21" y="-48" font-size="12">Z</text></g></g>`;
      sl.appendChild(L);
      this.copies.push({L, g:L.firstChild, body:L.querySelector('.body'), img:L.querySelector('.img'), aimg:L.querySelector('.aimg'), flip:L.querySelector('.flip'), wg:L.querySelector('.wear'), zzz:L.querySelector('.zzz'), sh:L.querySelector('.sh')});
    });
    this.a=Math.min(this.a,this.copies.length-1);
    const k=this.cur; this.cur=''; if(k) this.setImg(k);
    this.copies[this.a].L.style.visibility='';
  }
  get L(){ return this.copies[this.a].L; } get g(){ return this.copies[this.a].g; } get body(){ return this.copies[this.a].body; }
  get img(){ return this.copies[this.a].img; } get wg(){ return this.copies[this.a].wg; } get zzz(){ return this.copies[this.a].zzz; } get sh(){ return this.copies[this.a].sh; }
  // 換到另一個前後位置：先把目前的樣子抄過去，再切換看得到的那一份（同一格畫面內完成，不會閃）
  toSlot(i){
    if(i===this.a || !this.copies[i]) return;
    const o=this.copies[this.a], n=this.copies[i];
    ['transform'].forEach(at=>{ [['g','transform'],['body','transform'],['sh','transform'],['zzz','opacity']].forEach(([el,a])=>{ const v=o[el].getAttribute(a); if(v!==null) n[el].setAttribute(a,v); }); });
    n.L.style.display=o.L.style.display;
    n.L.style.visibility=''; o.L.style.visibility='hidden'; this.a=i;
  }
  remove(){ this.copies.forEach(c=>c.L.remove()); this.copies=[]; }
  preload(){ const at=MAN[this.sp+'/_atlas']; if(at){ const im=new Image(); im.src='assets/sprites/'+at.a; return; } Object.keys(MAN).forEach(k=>{ if(k.indexOf(this.sp+'/')===0){ const im=new Image(); im.src='assets/sprites/'+MAN[k].a; } }); }
  file(k){ let e=MAN[this.sp+'/'+POSE_KEY(this.sp,k)]; if(!e && (k==='wf3'||k==='wb3')) e=MAN[this.sp+'/'+(k==='wf3'?'walk2-open':'walk2-back')]; if(!e) return null; const back=k[0]==='w'&&k[1]==='b', kk=e.k||1; return { e, w:e.w*kk, h:e.h*kk, flip:!!(back&&e.m) }; }   // k：走路、坐姿各張的大小校正（tools/normalize_walk.py）
  setImg(k){
    if(k===this.cur) return; const f=this.file(k)||this.file('sit-open'); if(!f) return; this.cur=k;
    const pk=PK*this.scale, w=f.w*pk, h=f.h*pk;
    const ws=[this.evoWear,this.wear].filter((v,i,a)=>v&&a.indexOf(v)===i), wear=NO_WEAR[k] ? '' : ws.map(x=>G().wearSvg(x,w,h)).join('');
    // 所有動作都在同一張大圖（atlas）上：換動作只移動顯示的範圍，不換圖片（iPhone 換圖片要重新解碼，會閃）
    const at=MAN[this.sp+'/_atlas'], r=at&&f.e.r ? f.e.r : [0,0,f.w,f.h];
    const href='assets/sprites/'+(at&&f.e.r ? at.a : f.e.a), AW=at&&f.e.r ? at.w : f.w, AH=at&&f.e.r ? at.h : f.h;
    const vb=r.join(' '), fl=f.flip?'scale(-1 1)':'';
    this.copies.forEach(c=>{
      if(c.aimg.getAttribute('href')!==href){ c.aimg.setAttribute('href',href); c.aimg.setAttribute('width',AW); c.aimg.setAttribute('height',AH); }
      c.img.setAttribute('viewBox',vb); c.img.setAttribute('width',w.toFixed(1)); c.img.setAttribute('height',h.toFixed(1));
      c.img.setAttribute('x',(-w/2).toFixed(1)); c.img.setAttribute('y',(-h+1).toFixed(1));
      if((c.flip.getAttribute('transform')||'')!==fl) c.flip.setAttribute('transform',fl);
      if(c.wg.innerHTML!==wear) c.wg.innerHTML=wear; });
  }
  walkTo(x,y,then){
    if(this.onF){ this.hopDown(()=>this.walkTo(x,y,then)); return; }   // 在家具上：先跳下來
    x=clamp(x,WALK.x0,WALK.x1); y=clamp(y,WALK.y0,WALK.y1);
    const path=findPath(this.x,this.y,x,y); this.pending=null;
    if(!path||!path.length){ this.path=null; this.state='idle'; this.timer=rand(1,2); return; }
    [this.tx,this.ty]=path.shift(); this.path=path; this.state='walk'; this.afterArrive=then||null; this.poseT=0;
  }
  hopTo(x,y,z,then){
    // 有畫跳躍圖的寵物：先蹲低蓄力 → 空中 → 落地蹲一下；沒有的維持原本的小跳
    const art=!!MAN[this.sp+'/jump-air'], sd=(x-y)-(this.x-this.y);
    if(Math.abs(sd)>.02) this.dir=sd>0?1:-1;
    this.path=null; this.state='hop'; this.poseT=0;
    this.hop={fx:this.x,fy:this.y,fz:this.z,tx:x,ty:y,tz:z,k:0,then,art,pre:art?.22:0,post:art?.18:0};
    this.squash.vel=RM?0:(art?-1.5:2.5);
  }
  /* 跳上沙發、抱枕、吊椅、貓跳台；鑽進帳篷 */
  jumpOn(f,sleep){
    this.walkTo(...approachOf(f),()=>{
      if(!NAV.items.includes(f)) return;
      const tent=f.k==='tent', z=seatOf(f), fw=tent?.55:(f.k==='sofa'||f.k==='armchair')?.3:0, px=f.cx+f.r*fw, py=f.cy+f.r*fw;
      this.dOver=tent?f.d-.05:f.d+.02; this.dir=(px-py)-(this.x-this.y)>0?1:-1;
      this.hopTo(px,py,z,()=>{ this.onF=f;
        if(sleep){ this.state='sleep'; this.timer=rand(14,24); }
        else { this.state='perch'; this.timer=rand(5,10); this.pose=tent?'sit-open':(Math.random()<.55?'lie-open':'sit-open'); this.poseT=this.timer; }
      });
    });
  }
  hopDown(then){
    const f=this.onF; if(!f){ if(then) then(); return; }
    const [ax,ay]=approachOf(f); this.onF=null; this.poseT=0;
    this.hopTo(ax,ay,0,()=>{ this.dOver=null; this.state='idle'; this.timer=rand(1.5,3); if(then) then(); });
  }
  moodSet(m,s){ this.mood=m; this.moodT=s; }
  get ground(){ return this.onF?seatOf(this.onF):0; }
  jump(v=200){ if(this.z<=this.ground+.01){ this.zv=RM?0:v; this.squash.vel=RM?0:3; } }
  wake(){ if(this.state==='sleep'){ this.state='idle'; this.timer=rand(3,5); this.squash.vel=-3; this.pose='wake'; this.poseT=1.8; } }
  head(){ const [sx,sy]=iso(this.x,this.y); return [sx, sy-this.z-40*this.scale]; }
  pick(){
    if(this.poseT>0 && this.pose==='meal'){   // 在碗邊吃飯：低頭吃 0.7 秒 → 抬頭嚼 0.5 秒，一直輪流
      if(!MAN[this.sp+'/eat-down']) return 'eat';
      return (this.poseT%1.2)>.5?'ed':'ec'; }
    if(this.poseT>0) return this.pose;
    if(this.state==='sleep') return 'sleep';
    if(this.state==='hop' && this.hop && this.hop.art) return (this.hop.pre>0||this.hop.k>=1)?'jc':'ja';
    const happy=this.mood==='happy';
    if(this.state==='walk'){ const up=(this.tx-this.x+this.ty-this.y)<0, f=CYC[Math.floor(this.walkPh/(Math.PI/2))%4]; return (up?'wb':'wf')+f; }
    if(this.state==='pose') return happy?'pet':'sit-open';
    if(this.state==='perch') return 'sit-open';
    if(happy) return 'sit';
    return this.timer>3?'lie-open':'sit-open';
  }
  free(){ for(let i=0;i<30;i++){ const x=rand(WALK.x0+.6,WALK.x1), y=rand(WALK.y0+.6,WALK.y1); if(canStand(x,y) && Math.hypot(x-BED[0],y-BED[1])>1.1 && pets.every(p=>p===this||Math.hypot(p.x-x,p.y-y)>.9)) return [x,y]; } return nearestFree(3,3,true); }
  update(dt,t){
    if(this.state==='walk'){
      const dx=this.tx-this.x, dy=this.ty-this.y, d=Math.hypot(dx,dy), sp=1.15*dt;
      if(d<=sp && this.path && this.path.length){ this.x=this.tx; this.y=this.ty; [this.tx,this.ty]=this.path.shift(); }
      else if(d<=sp){ this.x=this.tx; this.y=this.ty; this.path=null; this.state='idle'; this.timer=rand(2,5); const f=this.afterArrive; this.afterArrive=null; if(f) f(); }
      else { this.x+=dx/d*sp; this.y+=dy/d*sp; const sdx=(dx-dy); if(Math.abs(sdx)>.02) this.dir = sdx>0?1:-1; this.walkPh+=dt*11; }
    } else if(this.state==='hop'){
      const h=this.hop;
      if(h.pre>0){ h.pre-=dt; if(h.pre<=0) this.squash.vel=RM?0:2.5; }   // 蹲低蓄力
      else if(h.k<1){
        h.k=Math.min(1,h.k+dt/.45); const e=h.k<.5?2*h.k*h.k:1-(-2*h.k+2)**2/2;
        this.x=lerp(h.fx,h.tx,e); this.y=lerp(h.fy,h.ty,e); this.z=lerp(h.fz,h.tz,e)+(RM?0:30*Math.sin(Math.PI*h.k));
        if(h.k>=1){ this.z=h.tz; this.squash.vel=RM?0:-4; }
      } else h.post-=dt;   // 落地蹲一下
      if(h.k>=1 && h.post<=0){ this.z=h.tz; this.zv=0; this.state='idle'; this.timer=rand(1,2); this.hop=null; if(h.then) h.then(); }
    } else if(this.state==='idle' && this.pending){
      this.pending.t-=dt; if(this.pending.t<=0){ const pd=this.pending; this.walkTo(pd.x,pd.y); }
    } else if(this.state==='idle'){
      this.timer-=dt;
      if(this.timer<=0 && this.poseT>0){ this.timer=this.poseT+.5; }   // 動作還沒做完，等做完再決定下一步
      else if(this.timer<=0){
        const ph=timeState.phase, night=ph==='night'||ph==='sleep', i=pets.indexOf(this);
        const jumps=NAV.items.filter(f=>f.cls==='jump'&&pets.every(q=>q===this||q.onF!==f));
        if(this.onF && Math.random()<.5){ this.hopDown(); }
        else if(Math.random()<(ph==='sleep'?.6:ph==='night'?.22:.16)){
          const beds=jumps.filter(f=>f.k==='sofa'||f.k==='armchair'||f.k==='tent'||f.k==='pillow');
          if(beds.length && Math.random()<.3){ this.jumpOn(beds[Math.floor(Math.random()*beds.length)],true); }
          else { const bx=BED[0]+(i?(i===1?.7:-.7):0), by=BED[1]+.05+(i?.4:0); this.walkTo(bx,by,()=>{ this.state='sleep'; this.timer=rand(10,18); }); } }
        else if(!LOW && jumps.length && Math.random()<(night?.1:.18)){ this.jumpOn(jumps[Math.floor(Math.random()*jumps.length)]); }
        else if(!night && Math.random()<.08){ const fl=LAYOUT.items.filter(x=>SNIFF[x.k]); if(fl.length){ const x=fl[Math.floor(Math.random()*fl.length)]; this.walkTo(x.x+rand(-.3,.3),x.y+rand(-.3,.3),()=>{ this.pose='tilt'; this.poseT=1.8; this.timer=2.6; }); } else { const [x,y]=this.free(); this.walkTo(x,y); } }
        else if(!night && !LOW && Math.random()<.1 && WINS.length){ const [wx,wy]=WINS[Math.floor(Math.random()*WINS.length)]; this.walkTo(wx+.35,wy,()=>{ this.dir=-1; this.pose='lie-open'; this.poseT=rand(6,9); this.timer=this.poseT+.5; }); }
        else if(LOW && Math.random()<.35){ this.walkTo(BOWL[0]-.25,BOWL[1]+.35,()=>{ this.pose='sit-open'; this.poseT=2.5; setTimeout(()=>{ if(!zoomed) toastSoft(this); },400); }); }
        else if(Math.random()<.45){ const L2=LOW?LOW_ACTS:IDLE_ACTS; const [k,tt]=L2[Math.floor(Math.random()*L2.length)]; this.pose=k; this.poseT=tt; if(k==='meow') this.squash.vel=-2.5; this.timer=tt+rand(1,2.5); }
        else { const [x,y]=this.free(); this.walkTo(x,y); }
      }
    } else if(this.state==='sleep'){ this.timer-=dt; if(this.timer<=0 && timeState.phase!=='sleep') this.wake(); }
    else if(this.state==='perch'){ this.timer-=dt; if(this.timer<=0){ this.hopDown(); } }
    const gz=this.ground;
    if(this.state!=='hop' && (this.z>gz+.01 || this.zv!==0 || this.z<gz-.01)){ if(this.z<gz-.01&&this.zv===0) this.z=gz; else { this.zv-=900*dt; this.z+=this.zv*dt; if(this.z<=gz){ this.z=gz; this.zv=0; this.squash.vel=RM?0:-4.5; } } }
    this.squash.step(dt);
    if(this.moodT>0){ this.moodT-=dt; if(this.moodT<=0) this.mood=null; }
    if(this.poseT>0) this.poseT-=dt;
    this.setImg(this.pick());
    this.depth=this.dOver!=null?this.dOver:depthAt(this.x,this.y);
    const [sx,sy]=iso(this.x,this.y);
    this.g.setAttribute('transform',`translate(${sx.toFixed(2)} ${sy.toFixed(2)})`);
    const walking=this.state==='walk', sleeping=this.state==='sleep';
    const bob = walking && !RM ? -Math.abs(Math.sin(this.walkPh))*2.6 : 0, breathe = sleeping ? 1+Math.sin(t*2.2)*.025 : 1;
    const sy2=this.squash.v*breathe, sx2=(2-this.squash.v);
    this.body.setAttribute('transform',`translate(0 ${(-this.z+bob).toFixed(2)}) scale(${(this.dir*sx2).toFixed(3)} ${sy2.toFixed(3)})`);
    this.sh.setAttribute('transform',`scale(${(clamp(1-this.z/160,.5,1)*this.scale).toFixed(3)})`);
    this.zzz.setAttribute('opacity', sleeping?(.55+.45*Math.sin(t*2)).toFixed(2):0);
    const dsp=AWAY?'none':''; if(this.L.style.display!==dsp) this.L.style.display=dsp;
  }
}
/* 前後順序：家具照深度排好，每件家具前後各有一個「位置」(slot)。
   寵物換前後只是切換哪一份看得到，不搬動任何圖（iPhone 搬動圖片會閃一下） */
let FD=[];   // 每件家具的深度（由後往前）
function buildSlots(){
  const fu=$('#furn');
  fu.querySelectorAll(':scope > .slot, :scope > .petL').forEach(s=>s.remove());
  const furn=[...fu.children].sort((a,b)=>(+a.dataset.d||0)-(+b.dataset.d||0));
  furn.forEach(c=>fu.appendChild(c));
  const mk=()=>{ const g=document.createElementNS(SVGNS,'g'); g.classList.add('slot'); return g; };
  fu.insertBefore(mk(), fu.firstChild);
  furn.forEach(c=>c.after(mk()));
  FD=furn.map(c=>+c.dataset.d||0);
  pets.forEach(p=>{ p.a=0; p.makeCopies(); p.toSlot(slotOf(p.depth)); });
}
function slotOf(d){ let i=0; while(i<FD.length && FD[i]<=d) i++; return i; }
function sortFurn(){ pets.forEach(p=>p.toSlot(slotOf(p.depth))); }
let cur=null;  // 正在互動的寵物

/* ───────── particles ───────── */
const parts=[];
const HEART='M0 3.2 C -6.4 -1.6,-5.2 -8.4,0 -5.2 C 5.2 -8.4,6.4 -1.6,0 3.2Z';
function spawn(markup,o){ const el=document.createElementNS(SVGNS,'g'); el.innerHTML=markup; $('#fx').appendChild(el); parts.push(Object.assign({el,x:0,y:0,vx:0,vy:0,g:0,life:1,max:1,s:1,ds:0,rot:0,vr:0,fade:true},o)); }
function hearts(n,p){
  p=p||cur||pets[0]; if(!p) return; const [hx,hy]=p.head();
  for(let i=0;i<n;i++) setTimeout(()=>spawn(`<path d="${HEART}" fill="${Math.random()<.5?'#EE7F9C':'#F7A3B7'}"/>`,
    {x:hx+rand(-10,10),y:hy+rand(-4,6),vx:rand(-18,18),vy:rand(-55,-35),life:1.3,max:1.3,s:rand(.8,1.25),ds:.25,rot:rand(-15,15)}), i*70);
}
function confetti(){
  const cs=['#F4B948','#EE8FA8','#8FB3DE','#7DBB86','#B49BE0'];
  for(let i=0;i<36;i++) setTimeout(()=>spawn(`<rect x="-2" y="-3" width="4" height="6" rx="1" fill="${cs[i%5]}"/>`,{x:rand(60,330),y:rand(80,120),vx:rand(-20,20),vy:rand(10,40),g:60,life:2.6,max:2.6,rot:rand(0,180),vr:rand(-200,200)}),i*40);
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
/* 白天、黃昏、晚上（還沒睡：窗外天黑、室內開燈）、熄燈（就寢後：室內變暗、月光照進來） */
const PAL = {
  day:  {ov:'#2E3470',ovA:0,  glow:0,  win:0,  moon:0},
  dusk: {ov:'#E8865A',ovA:.2, glow:.55,win:.45,moon:0},
  night:{ov:'#FFB45C',ovA:.07,glow:1,  win:1,  moon:0},
  sleep:{ov:'#1F2560',ovA:.6, glow:.35,win:1,  moon:1}
};
let BEDTIME=23*60+30;   // 就寢時間（分鐘），設定裡可以改
const hex2=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)), mix=(a,b,t)=>'#'+hex2(a).map((v,i)=>Math.round(lerp(v,hex2(b)[i],t)).toString(16).padStart(2,'0')).join('');
const timeState={mode:'auto',phase:'day',from:PAL.day,to:PAL.day,k:1};
function phaseNow(){
  const d=new Date(), m=d.getHours()*60+d.getMinutes();
  if(m>=390&&m<990) return 'day';                         // 6:30–16:30
  if((m>=990&&m<1140)||(m>=300&&m<390)) return 'dusk';     // 16:30–19:00、5:00–6:30
  const bed=BEDTIME;                                       // 19:00 以後：就寢前開燈，就寢後熄燈（就寢可以過午夜）
  const asleep = bed>=1140 ? (m>=bed||m<300) : (m>=bed&&m<300);
  return asleep?'sleep':'night';
}
function setPhase(ph,instant){
  if(ph===timeState.phase && !instant) return;
  timeState.from=curPal(); timeState.to=PAL[ph]; timeState.phase=ph; timeState.k=instant?1:0; timeState.t0=performance.now();
  if(ph!=='sleep') pets.forEach(p=>{ if(p.state==='sleep' && Math.random()<.7) p.wake(); });
}
function curPal(){ const {from,to,k}=timeState, e=k<.5?2*k*k:1-(-2*k+2)**2/2; const o={}; for(const key in to) o[key]= typeof to[key]==='string' ? mix(from[key],to[key],e) : lerp(from[key],to[key],e); return o; }
let lastTimeKey='';
function updateTime(){
  if(timeState.k<1){ timeState.k=Math.min(1,(performance.now()-timeState.t0)/1600); }
  const p=curPal(), key=p.ov+p.ovA.toFixed(3)+p.glow.toFixed(3)+p.win.toFixed(3)+p.moon.toFixed(3);
  if(key===lastTimeKey) return; lastTimeKey=key;
  const ov=$('#nightOv'); ov.setAttribute('fill',p.ov); ov.setAttribute('opacity',(p.ovA*.92).toFixed(3)); ov.style.display=p.ovA>.005?'':'none';
  const g=$('#glow'); if(g) g.setAttribute('opacity',(p.glow*.42).toFixed(3));
  const ni=$('#nightImg'); ni.setAttribute('opacity',p.win.toFixed(3)); ni.style.display=p.win>.005?'':'none';
  const mi=$('#moonImg'); mi.setAttribute('opacity',p.moon.toFixed(3)); mi.style.display=p.moon>.005?'':'none';
}
const TIME_ICONS={
  day:'<circle cx="12" cy="12" r="4.2" fill="#F4B948"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4" stroke="#F4B948" stroke-width="2" stroke-linecap="round"/>',
  dusk:'<path d="M4 17h16" stroke="#E88A5E" stroke-width="2" stroke-linecap="round"/><path d="M7.5 17a4.5 4.5 0 0 1 9 0z" fill="#F4A26E"/><path d="M12 6v3M5.5 9.5l1.6 1.6M18.5 9.5l-1.6 1.6" stroke="#E88A5E" stroke-width="2" stroke-linecap="round"/>',
  night:'<path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z" fill="#7C83C8"/><circle cx="17.5" cy="6.5" r="2.2" fill="#F4C25E"/>',
  sleep:'<path d="M17 15.5A7 7 0 0 1 8.5 7a7 7 0 1 0 8.5 8.5z" fill="#7C83C8"/><path d="M14 4h4l-4 4h4" stroke="#9AA2E0" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
};
const MODES=['auto','day','dusk','night','sleep'], MODE_LBL={auto:'自動',day:'白天',dusk:'黃昏',night:'晚上',sleep:'熄燈'};
function refreshTimePill(){ const ph=timeState.phase; $('#timeIcon').innerHTML=TIME_ICONS[ph]; $('#timeLbl').textContent = timeState.mode==='auto' ? '自動 · '+MODE_LBL[ph] : MODE_LBL[ph]; }
$('#timePill').addEventListener('click',()=>{ timeState.mode=MODES[(MODES.indexOf(timeState.mode)+1)%MODES.length]; setPhase(timeState.mode==='auto'?phaseNow():timeState.mode); refreshTimePill(); });
function tickClock(){ if(timeState.mode==='auto'){ const ph=phaseNow(); if(ph!==timeState.phase){ setPhase(ph); refreshTimePill(); } } }

/* ───────── zoom into a pet ───────── */
const zoom = new Spring(0,{damping:.92,response:.55});
const petS = new Spring(0,{damping:.86,response:.38});
let zoomed=false, onSelect=null;
function enterZoom(p){ if(zoomed||!p) return; resetUserZoom(); cur=p; zoomed=true; p.wake(); p.state='pose'; p.dir=1; p.afterArrive=null; zoom.to(1); petS.to(1); if(onSelect) onSelect(p.id); zoomFit(p); setTimeout(()=>{ p.moodSet('happy',1.2); p.squash.vel=-3; },260); }
/* 特寫：把整隻寵物放在「回房間」按鈕和下面卡片之間的空間正中間；空間不夠就放小一點 */
let ZF={s:2.45,ay:212,off:26};
function zoomFit(p){
  const b=baseMap(), ps=$('#petSheet'), par=ps.offsetParent; if(!par) return;
  const sheetTop=par.getBoundingClientRect().top+ps.offsetTop, bb=$('#backBtn').getBoundingClientRect();
  const topV=(bb.bottom+6-b.oy)/b.k, botV=(sheetTop-10-b.oy)/b.k;
  const sc=p.scale||1, up=64*sc, down=8;           // 腳底往上 64（含耳朵）、往下 8（影子）
  const s=clamp((botV-topV)/(up+down),1.1,2.45);
  ZF={s, ay:(topV+botV)/2, off:(up-down)/2};
}
addEventListener('resize',()=>{ if(zoomed&&cur) zoomFit(cur); });
function exitZoom(){ if(!zoomed) return; zoomed=false; zoom.to(0); petS.to(0); if(cur){ cur.state='idle'; cur.timer=1.5; } }
$('#backBtn').addEventListener('click',exitZoom);

const world=$('#world'), svg=$('#room');
const UZ={s:new Spring(1,{damping:1,response:.3}),x:new Spring(0,{damping:1,response:.3}),y:new Spring(0,{damping:1,response:.3})};
function clampPan(s,ox,oy){ return [clamp(ox,390*(1-s),0), clamp(oy,452*(1-s),68*(1-s))]; }
function resetUserZoom(){ UZ.s.to(1); UZ.x.to(0); UZ.y.to(0); }
let lastWorld='', lastUi='', lastCss='';
const WT={ax:195,ay:262,s:1,fx:195,fy:262};   // 房間在畫面上的轉換（自己記，換算點擊位置用）
function renderWorld(){
  const z=zoom.v, p=cur||pets[0], [cx,cy]=p?iso(p.x,p.y):[195,262];
  const base=Math.min(1,12/(NX+NY)), c0=iso(NX/2,NY/2), fx0=c0[0], fy0=c0[1]-78*base-(1-base)*40;
  const s=lerp(base,ZF.s,z), fx=lerp(fx0,cx,z), fy=lerp(fy0,cy-ZF.off,z), ax=195, ay=lerp(262,ZF.ay,z);
  WT.ax=ax; WT.ay=ay; WT.s=s; WT.fx=fx; WT.fy=fy;
  const us=UZ.s.v, tf=`translate(${ax.toFixed(2)} ${ay.toFixed(2)}) scale(${s.toFixed(4)}) translate(${(-fx).toFixed(2)} ${(-fy).toFixed(2)})`;
  if(tf!==lastWorld){ world.setAttribute('transform',tf); lastWorld=tf; }   // 沒變就不要動，iPhone 才不會一直重畫
  // 使用者放大：整張 SVG 用 CSS 移動，交給顯示卡，不用重畫裡面的圖
  const bm=baseMap(), css=us>1.0005 ? `translate3d(${(bm.k*UZ.x.v+bm.offx*(1-us)).toFixed(1)}px,${(bm.k*UZ.y.v+bm.offy*(1-us)).toFixed(1)}px,0) scale(${us.toFixed(4)})` : 'translateZ(0)';
  if(css!==lastCss){ svg.style.transformOrigin='0 0'; svg.style.transform=css; lastCss=css; }
  const zb=$('#zoomReset'); if(zb){ const on=us>1.03&&z<.5; if(zb.classList.contains('on')!==on) zb.classList.toggle('on',on); }
  const uz=clamp((us-1)/.12,0,1), hide=Math.max(clamp(z,0,1),uz);   // 看寵物特寫、或兩指放大時，把擋住房間的東西收起來
  const ui=1-clamp(z,0,1), uiKey=ui.toFixed(3)+'|'+hide.toFixed(3);
  if(uiKey===lastUi) return; lastUi=uiKey;
  for(const el of [$('#cards'),$('#playbar')]){ if(!el) continue; el.style.opacity=(1-hide).toFixed(3); el.style.transform=`translateY(${(hide*24).toFixed(1)}px)`; el.style.pointerEvents=hide>.5?'none':''; }
  { const el=$('#nav'); el.style.opacity=ui.toFixed(3); el.style.transform=`translateY(${(z*24).toFixed(1)}px)`; el.style.pointerEvents=z>.5?'none':''; }
  $('#timePill').style.opacity=(1-hide).toFixed(3); $('#timePill').style.pointerEvents=hide>.5?'none':'';
  const b=$('#backBtn'); b.style.opacity=clamp(z,0,1); b.style.pointerEvents=z>.5?'auto':'none'; b.style.transform=`translateX(${((1-z)*-12).toFixed(1)}px)`;
}

/* ───────── pointer: 點寵物放大、點地板走過去、特寫時摸摸、佈置模式拖家具 ───────── */
// 螢幕上的點 → 房間座標：自己算（先去掉使用者放大，再用房間在 SVG 裡的轉換），不依賴瀏覽器把 CSS 放大算進去
const toWorld = e => { const b=baseMap(), us=UZ.s.v, vx=((e.clientX-b.ox)/b.k-UZ.x.v)/us, vy=((e.clientY-b.oy)/b.k-UZ.y.v)/us;
  return { x:(vx-WT.ax)/WT.s+WT.fx, y:(vy-WT.ay)/WT.s+WT.fy }; };
const toGrid = p => { const a=(p.x-CX)/TW, b=(p.y-TOP)/TH; return [(a+b)/2,(b-a)/2]; };
let rub=null, drag=null, onDecor=null, pinch=null, pan=null;
const PTS=new Map(), HAS_TOUCH='ontouchstart' in window;
function cancelOneFinger(){
  if(drag){ const x=drag.x; Object.assign(x,{x:drag.o.x,y:drag.o.y,t:drag.o.t,z:drag.o.z}); moveEl(x); drag=null; document.querySelectorAll('#world .dragging').forEach(el=>el.classList.remove('dragging')); }
  rub=null; pan=null;
}
function baseMap(){ const r=$('#stage').getBoundingClientRect(), k=Math.min(r.width/390,r.height/384); return { k, ox:r.left+(r.width-390*k)/2, oy:r.top+(r.height-384*k)/2-68*k, offx:(r.width-390*k)/2, offy:(r.height-384*k)/2-68*k }; }
// 螢幕座標 → 沒有放大時的 SVG 座標
const toSvg=(x,y)=>{ const b=baseMap(); return { x:(x-b.ox)/b.k, y:(y-b.oy)/b.k }; };
function pinchInfo(){ const [a,b]=[...PTS.values()]; const m=toSvg((a.x+b.x)/2,(a.y+b.y)/2); return { d:Math.hypot(a.x-b.x,a.y-b.y), m }; }
svg.addEventListener('pointerdown',e=>{
  PTS.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(PTS.size>=2){
    if(zoomed) return;
    // 第二根手指：開始兩指縮放；正在拖的家具放回原位
    cancelOneFinger();
    if(HAS_TOUCH) return;   // 手機用 touch 事件縮放（下面），比較穩

    const pi=pinchInfo(), s0=UZ.s.v;
    pinch={ d0:pi.d, s0, q:{x:(pi.m.x-UZ.x.v)/s0, y:(pi.m.y-UZ.y.v)/s0} };
    PTS.forEach((_,id)=>{ try{ svg.setPointerCapture(id); }catch(err){} });
    return;
  }
  if(!DECOR && !zoomed && UZ.s.v>1.03 && !(e.target.closest && e.target.closest('.petL'))){
    // 放大中：一根手指拖曳＝移動畫面；沒拖動就當成點地板
    try{ svg.setPointerCapture(e.pointerId); }catch(err){} pan={x0:e.clientX,y0:e.clientY,s0:toSvg(e.clientX,e.clientY),ox:UZ.x.v,oy:UZ.y.v,moved:false,e:{clientX:e.clientX,clientY:e.clientY}}; return;
  }
  if(DECOR){
    const el=e.target.closest && e.target.closest('[data-u]');
    if(!el){ SEL=null; markSel(); if(onDecor) onDecor(null); return; }
    SEL=el.dataset.u; const x=LAYOUT.items.find(i=>i.u===SEL); markSel(); el.classList.add('dragging'); if(onDecor) onDecor(x);
    const p=toWorld(e); svg.setPointerCapture(e.pointerId);
    drag={x, p0:p, o:{x:x.x,y:x.y,t:x.t,z:x.z}, moved:false};
    return;
  }
  const petEl = e.target.closest && e.target.closest('.petL');
  const p = petEl ? pets.find(q=>q.id===petEl.dataset.pid) : null;
  if(!zoomed){
    if(p){ p.squash.vel=-2.5; enterZoom(p); return; }
    floorTap(e); return;
  }
  if(p===cur){ svg.setPointerCapture(e.pointerId); rub={x:e.clientX,y:e.clientY,dist:0,last:0}; }
  else if(e.clientY < $('#petSheet').getBoundingClientRect().top - 10) exitZoom();
});
svg.addEventListener('pointermove',e=>{
  if(PTS.has(e.pointerId)) PTS.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pinch && PTS.size>=2 && !HAS_TOUCH){
    const pi=pinchInfo(), s=clamp(pinch.s0*pi.d/Math.max(1,pinch.d0),1,3);
    const [ox,oy]=clampPan(s, pi.m.x-s*pinch.q.x, pi.m.y-s*pinch.q.y);
    UZ.s.snap(s); UZ.x.snap(ox); UZ.y.snap(oy); return;
  }
  if(pan){
    if(Math.hypot(e.clientX-pan.x0,e.clientY-pan.y0)>8) pan.moved=true;
    if(pan.moved){ const c=toSvg(e.clientX,e.clientY), [ox,oy]=clampPan(UZ.s.v, pan.ox+c.x-pan.s0.x, pan.oy+c.y-pan.s0.y); UZ.x.snap(ox); UZ.y.snap(oy); }
    return;
  }
  if(drag){
    const p=toWorld(e), it=G().ITEMS[drag.x.k], x=drag.x;
    if(Math.hypot(p.x-drag.p0.x,p.y-drag.p0.y)>4) drag.moved=true;
    if(it.t==='wall'){
      const dx=p.x-drag.p0.x, dz=-(p.y-drag.p0.y);
      const t=drag.o.t+(x.wall==='L'?-dx:dx)/TW, flip=t<0;
      if(flip){ x.wall=x.wall==='L'?'R':'L'; drag.o.t=-drag.o.t; drag.p0=p; x.t=.3; drag.rebuild=true; }
      else x.t=clamp(Math.round(t*4)/4,.3,(x.wall==='L'?NY:NX)-.3);
      x.z=clamp(Math.round((drag.o.z+dz-(x.wall===drag.wall?0:0))/4)*4,60,175);
    } else {
      const [g0x,g0y]=toGrid(drag.p0), [gx,gy]=toGrid(p);
      x.x=clamp(Math.round((drag.o.x+gx-g0x)*4)/4,.3,NX-.3); x.y=clamp(Math.round((drag.o.y+gy-g0y)*4)/4,.3,NY-.3);
    }
    if(drag.rebuild){ drag.rebuild=false; renderItems(); const e2=document.querySelector(`#world [data-u="${x.u}"]`); if(e2) e2.classList.add('dragging'); }
    else moveEl(x);
    return;
  }
  if(!rub) return; const d=Math.hypot(e.clientX-rub.x,e.clientY-rub.y); rub.dist+=d; rub.x=e.clientX; rub.y=e.clientY;
  if(rub.dist-rub.last>38){ rub.last=rub.dist; hearts(1); cur.squash.vel=-1.6; cur.moodSet('happy',1.2); }
});
const endPtr=e=>{
  PTS.delete(e.pointerId);
  if(pinch){ if(PTS.size<2){ pinch=null; if(UZ.s.v<1.08) resetUserZoom(); } return; }
  if(pan){ const p0=pan; pan=null; if(!p0.moved && PTS.size===0) floorTap(p0.e); return; }
  if(drag){ const moved=drag.moved; drag=null; document.querySelectorAll('#world .dragging').forEach(e=>e.classList.remove('dragging')); if(moved){ derive(); buildSlots(); if(onDecor) onDecor(LAYOUT.items.find(i=>i.u===SEL),'moved'); } return; }
  if(!rub) return; const tap=rub.dist<10; rub=null; if(tap) doAct('pet');
};
svg.addEventListener('pointerup',endPtr); svg.addEventListener('pointercancel',endPtr);
function floorTap(e){
  if(Date.now()-pinchDone<400) return;
  if(doubleTap(e)) return;
  const w=toWorld(e), [gx,gy]=toGrid(w);
  if(gx>0&&gx<NX&&gy>0&&gy<NY&&pets.length&&!AWAY){
    // 優先叫醒著的寵物；大家都在睡，才叫醒最近的那隻，讓牠先揉眼睛再走過去
    const awake=pets.filter(p=>p.state!=='sleep'&&p.state!=='perch'&&p.state!=='hop'), pool=awake.length?awake:pets;
    const q=pool.reduce((a,b)=>Math.hypot(a.x-gx,a.y-gy)<Math.hypot(b.x-gx,b.y-gy)?a:b);
    if(q.state==='sleep'){ q.wake(); q.pending={x:gx,y:gy,t:1.3}; } else q.walkTo(gx,gy);
    spawnTapRing(w.x,w.y);
  }
}
$('#zoomReset') && $('#zoomReset').addEventListener('click',resetUserZoom);
let tp=null;
const touchInfo=ts=>{ const a=ts[0], b=ts[1], m=toSvg((a.clientX+b.clientX)/2,(a.clientY+b.clientY)/2); return { d:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY), m }; };
svg.addEventListener('touchstart',e=>{
  if(e.touches.length<2) return;
  e.preventDefault();
  if(zoomed) return;
  cancelOneFinger();
  const ti=touchInfo(e.touches), s0=UZ.s.v;
  tp={ d0:ti.d, s0, q:{x:(ti.m.x-UZ.x.v)/s0, y:(ti.m.y-UZ.y.v)/s0} };
},{passive:false});
svg.addEventListener('touchmove',e=>{
  if(e.touches.length<2 || !tp) return;
  e.preventDefault();
  const ti=touchInfo(e.touches), sc=clamp(tp.s0*ti.d/Math.max(1,tp.d0),1,3);
  const [ox,oy]=clampPan(sc, ti.m.x-sc*tp.q.x, ti.m.y-sc*tp.q.y);
  UZ.s.snap(sc); UZ.x.snap(ox); UZ.y.snap(oy);
},{passive:false});
const touchEnd=e=>{ if(tp && e.touches.length<2){ tp=null; pinchDone=Date.now(); if(UZ.s.v<1.08) resetUserZoom(); } };
svg.addEventListener('touchend',touchEnd); svg.addEventListener('touchcancel',touchEnd);
// Safari 的整頁縮放手勢一律擋掉（房間自己會縮放）
['gesturestart','gesturechange','gestureend'].forEach(t=>document.addEventListener(t,e=>{ if(e.target && e.target.closest && e.target.closest('#room')) e.preventDefault(); },{passive:false}));
// 點兩下：放大到 2 倍（放大中再點兩下就還原）
let lastTap=null, pinchDone=0;
function doubleTap(e){
  const now=Date.now(), pt={x:e.clientX,y:e.clientY};
  if(lastTap && now-lastTap.t<320 && Math.hypot(pt.x-lastTap.x,pt.y-lastTap.y)<30){
    lastTap=null;
    if(UZ.s.v>1.05){ resetUserZoom(); return true; }
    const m=toSvg(pt.x,pt.y), s0=UZ.s.v, q={x:(m.x-UZ.x.v)/s0,y:(m.y-UZ.y.v)/s0}, s=2, [ox,oy]=clampPan(s,m.x-s*q.x,m.y-s*q.y);
    UZ.s.to(s); UZ.x.to(ox); UZ.y.to(oy); return true;
  }
  lastTap={t:now,x:pt.x,y:pt.y}; return false;
}
function spawnTapRing(x,y){ spawn(`<ellipse rx="9" ry="4.5" fill="none" stroke="#fff" stroke-width="2"/>`,{x,y,life:.45,max:.45,s:.6,ds:2.4}); }

/* ───────── pet actions ───────── */
const ACTS=[
  {id:'pet',  name:'摸摸',  hint:'累積記 3 次解鎖',   bg:'#FFE9EE', icon:'<ellipse cx="12" cy="15.5" rx="5" ry="4.2" fill="#EE8FA8"/><circle cx="6.3" cy="10.3" r="2" fill="#EE8FA8"/><circle cx="9.6" cy="7.2" r="2.1" fill="#EE8FA8"/><circle cx="14.4" cy="7.2" r="2.1" fill="#EE8FA8"/><circle cx="17.7" cy="10.3" r="2" fill="#EE8FA8"/>'},
  {id:'hug',  name:'抱抱',  hint:'累積記 8 次解鎖',   bg:'#FFE9EE', icon:'<use href="#i-heart"/>'},
  {id:'snack',name:'零食',  hint:'吃飽飽',        bg:'#E5F0FB', icon:'<path d="M3 12c3.2-5 10-5.8 14-1l4-3.2v8.4l-4-3.2c-4 4.8-10.8 4-14-1z" fill="#8FB3DE"/><circle cx="8" cy="11.2" r="1.2" fill="#3E4F66"/><path d="M11 9.5q1.4 2.5 0 5" stroke="#fff" stroke-width="1.3" fill="none" stroke-linecap="round"/>'},
  {id:'play', name:'一起玩',hint:'兩人今天都記帳', bg:'#FFF3D6', icon:'<circle cx="12" cy="12" r="7.5" fill="#F4B948"/><path d="M6 9.5q6-3.5 12 1M5.5 13.5q6.5-3.5 13 0M8 18q4-5 9.5-4.5" stroke="#fff" stroke-width="1.4" fill="none" stroke-linecap="round"/>'},
  {id:'walk', name:'放風',  hint:'連續記帳 3 天', bg:'#E6F3E6', icon:'<path d="M5 19C5 10 11 5 19 5c0 8-5 14-14 14z" fill="#7DBB86"/><path d="M5 19l8-8" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/>'},
  {id:'dress',name:'洗澡打扮',hint:'7 天沒超支',   bg:'#F1EAFB', icon:'<path d="M12 12L4.5 7.5v9zM12 12l7.5-4.5v9z" fill="#B49BE0"/><circle cx="12" cy="12" r="2.4" fill="#9A7FD0"/>'}
];
let LOCKS={}, onAct=null;
const LOCKSVG='<svg class="lock" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="5" y="11" width="14" height="9" rx="2.5" fill="currentColor" fill-opacity=".15"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
function buildActs(){
  $('#acts').innerHTML = ACTS.map(a=>`<button class="act${LOCKS[a.id]?' locked':''}" data-act="${a.id}">
    ${LOCKS[a.id]?LOCKSVG:''}<span class="ic" style="--bg:${a.bg}"><svg viewBox="0 0 24 24">${a.icon}</svg></span><b>${a.name}</b><small>${a.id==='snack'&&LOCKS.snackHint?LOCKS.snackHint:a.hint}</small></button>`).join('');
}
function doAct(id,btn){
  const c=cur||pets[0]; if(!c) return;
  if(LOCKS[id]){ shake(btn); toast(lockIcon()+LOCKS[id]); return; }
  if(id==='pet'){ c.pose='pet'; c.poseT=1.6; c.squash.vel=-4; c.moodSet('happy',1.5); hearts(3); }
  if(id==='hug'){ c.pose='hug'; c.poseT=2.2; c.jump(230); c.moodSet('happy',2.2); hearts(9); }
  if(id==='snack'){ if(onAct && onAct('snack',c.id)===false) return; feed(c); return; }
  if(id==='play'){ const [sx,sy]=iso(c.x,c.y);
    spawn(`<circle r="6" fill="#F4B948" stroke="#C98A20" stroke-opacity=".4"/><path d="M-4 -2q4-3 8 1M-4 2q4-3 8 0" stroke="#fff" stroke-width="1" fill="none"/>`,
      {x:sx-34,y:sy-6,life:1.5,max:1.5,fade:false,onStep:(p)=>{ const k=1-p.life/p.max; p.x=sx-34+68*k; p.y=sy-6-Math.abs(Math.sin(k*Math.PI*3))*14; p.rot=k*720; }});
    c.dir=1; c.jump(170); setTimeout(()=>{c.dir=-1; c.jump(190);},480); setTimeout(()=>{c.dir=1; c.jump(150); c.moodSet('happy',1.4); hearts(4);},960); }
  if(id==='walk'){ exitZoom(); setTimeout(()=>c.walkTo(2.2,4.9,()=>{ c.pose='play'; c.poseT=2.4; hearts(3,c); }),400); }
  if(id==='dress'){ c.pose='groom'; c.poseT=2.4; hearts(5); }
  if(onAct) onAct(id,c.id);
}
function feed(c,label){
  const [hx,hy]=c.head();
  spawn(`<path d="M-9 0C-5-5.5 4-6 8 0l5-4v8l-5-4c-4 6-13 5.5-17 0z" fill="#8FB3DE" stroke="#5E7FA8" stroke-opacity=".4"/><circle cx="-4" cy="-.8" r="1" fill="#3E4F66"/>`,
    {x:hx+2,y:hy-70,vy:0,g:520,life:.52,max:.52,fade:false,rot:-20,vr:60,onEnd:()=>{ c.pose='eat'; c.poseT=1.8; c.squash.vel=-5; c.moodSet('happy',1.6); hearts(2,c); toast(fishIcon()+c.name+(label?'吃了'+label+'，':'')+'吃得好開心'); }});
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
  zoom.step(dt); petS.step(dt); coinS.step(dt); UZ.s.step(dt); UZ.x.step(dt); UZ.y.step(dt);
  if(!RM) document.querySelectorAll('#twinkles path').forEach(p=>p.setAttribute('opacity',(.25+.75*Math.max(0,Math.sin(t*1.3+p.dataset.i*1.9))).toFixed(2)));
  pets.forEach(p=>p.update(dt,t)); sortFurn(); updateParts(dt); updateTime(); renderWorld(); renderSheets();
  requestAnimationFrame(frame);
}
let toastSoftT=0;
function toastSoft(p){ const now=Date.now(); if(now-toastSoftT<90000) return; toastSoftT=now;
  const L3=[p.name+'抱著空碗，水汪汪地看著你',p.name+'蹭蹭你的腳，想要你陪陪牠',p.name+'趴在旁邊，尾巴輕輕搖'];
  toast(heartIcon()+L3[Math.floor(Math.random()*L3.length)]); }
const lockIcon=()=>'<svg viewBox="0 0 24 24" fill="none" stroke="#FFE3A3" stroke-width="2.2" stroke-linecap="round"><rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
const heartIcon=()=>'<svg viewBox="0 0 24 24"><use href="#i-heart"/></svg>';
const fishIcon=()=>'<svg viewBox="0 0 24 24"><path d="M3 12c3.2-5 10-5.8 14-1l4-3.2v8.4l-4-3.2c-4 4.8-10.8 4-14-1z" fill="#8FB3DE"/></svg>';
const toast=(h)=>window.toast&&window.toast(h);

window.Room = {
  async init(list, layout){
    MAN = await (await fetch('assets/sprites/manifest.json')).json();
    buildRoom(); this.setLayout(layout); this.setPets(list); buildActs();
    $('#acts').addEventListener('click',e=>{ const b=e.target.closest('.act'); if(b) doAct(b.dataset.act,b); });
    setPhase(phaseNow(),true); refreshTimePill(); setInterval(tickClock,1000); setInterval(updateClocks,30000);
    requestAnimationFrame(frame);
  },
  /* list: [{id, species, name, wear, evoWear, scale}] */
  setPets(list){
    const keep={};
    list.forEach((d,i)=>{
      let p=pets.find(q=>q.id===d.id);
      if(p && p.sp!==d.species){ p.remove(); pets.splice(pets.indexOf(p),1); p=null; }
      if(!p){ p=new Pet(d,pets.length); pets.push(p); }
      if(p.name!==d.name||p.wear!==(d.wear||'')||p.evoWear!==(d.evoWear||'')||p.scale!==(d.scale||1)){ p.name=d.name; p.wear=d.wear||''; p.evoWear=d.evoWear||''; p.scale=d.scale||1; p.cur=''; }
      keep[d.id]=1;
    });
    for(let i=pets.length-1;i>=0;i--) if(!keep[pets[i].id]){ if(cur===pets[i]) exitZoom(); pets[i].remove(); pets.splice(i,1); }
    if(!cur || pets.indexOf(cur)<0) cur=pets[0]||null;
  },
  setLayout(l){ LAYOUT=JSON.parse(JSON.stringify(l||{items:[]})); renderPaper(LAYOUT); renderItems(); },
  layout(){ return JSON.parse(JSON.stringify(LAYOUT)); },
  preview(l){ LAYOUT=l; renderPaper(l); renderItems(); },
  resetZoom(){ resetUserZoom(); },
  setDecor(on){ DECOR=!!on; SEL=null; $('#grid').style.display=on?'':'none'; svg.classList.toggle('decor',DECOR); renderItems(); if(on) exitZoom(); },
  selected(){ return SEL; },
  select(u){ SEL=u; markSel(); },
  onDecor(f){ onDecor=f; },
  setFestival(d){ renderFest(d); },
  setBedtime(hm){ const m=/^(\d{1,2}):(\d{2})$/.exec(hm||''); const v=m?(+m[1])*60+(+m[2]):23*60+30; if(v===BEDTIME) return; BEDTIME=v; tickClock(); },
  setRoomArt(src,geom){ const im=$('#roomImg'); if(im && im.getAttribute('href')!==src){ im.setAttribute('href',src); $('#nightImg').setAttribute('href',src.replace(/\.png$/,'-night.png')); $('#moonImg').setAttribute('href',src.replace(/\.png$/,'-moon.png')); } if(geom && JSON.stringify(geom)!==JSON.stringify(GEOM)){ applyGeom(geom); renderPaper(LAYOUT); renderItems(); pets.forEach(p=>{ p.x=clamp(p.x,WALK.x0,WALK.x1); p.y=clamp(p.y,WALK.y0,WALK.y1); p.tx=p.x; p.ty=p.y; p.onF=null; p.dOver=null; p.path=null; p.hop=null; if(p.state==='walk'||p.state==='perch'||p.state==='hop'){ p.state='idle'; p.z=0; } }); fixPets(); } },
  setLocks(l){ LOCKS=l||{}; buildActs(); },
  setLow(v){ LOW=!!v; },
  setBowl(v){ KIB=Math.max(0,Math.min(1,+v||0)); drawKib(); },
  eatAtBowl(){ pets.forEach((p,i)=>{ if(p===cur&&zoomed) return; setTimeout(()=>{ if(p.state==='sleep'){ p.state='idle'; }
    p.walkTo(BOWL[0]-.25+(i?(i%2?.55:-.55):0),BOWL[1]+.35+(i>1?.3:0),()=>{ p.dir=1; p.pose='meal'; p.poseT=4.8; p.timer=5.3; p.squash.vel=-3; hearts(1,p); }); }, i*450); }); },
  setAway(v){ AWAY=!!v; if(v) exitZoom(); },
  onAct(f){ onAct=f; },
  onSelect(f){ onSelect=f; },
  current(){ return cur?cur.id:null; },
  feed(id,label){ const p=pets.find(q=>q.id===id)||cur; if(p) feed(p,label); },
  celebrate(big){ pets.forEach((p,i)=>setTimeout(()=>{ p.wake(); if(p.state==='walk'){ p.state='idle'; p.timer=2; } p.jump(210); p.moodSet('happy',2); hearts(big?8:5,p); },i*160)); if(big) confetti(); },
  confetti(){ confetti(); },
  pulseCoin(){ coinS.vel=RM?0:7; },
  exitZoom(){ exitZoom(); },
  isZoomed(){ return zoomed; },
  zoomPet(){ const p=cur||pets[0]; if(p && !AWAY) enterZoom(p); },
  manifest(){ return MAN; },
  toys(){ return TOYS; },
  _nav(){ return {NAV,findPath,isFree,canStand,pets}; },
  _sim(sec,setPhaseTo){ if(setPhaseTo) setPhase(setPhaseTo,true); const out={perch:0,window:0,sleep:0}; for(let i=0;i<sec*30;i++){ sortFurn(); pets.forEach(p=>{ p.update(1/30,i/30); if(p.state==='perch'&&p.z>40) out.perch++; if(p.pose==='lie-open'&&p.poseT>0&&p.dir===-1) out.window++; if(p.state==='sleep') out.sleep++; }); } return out; }
};

window.Spring=Spring;
})();
