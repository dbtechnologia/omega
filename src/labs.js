/* ================= LABS: image, audio, video ================= */
function labHead(id,ev,filter){return `<div class="row" style="margin-bottom:8px"><select class="in grow lab-sel">${evOptions(ev&&ev.id,filter)}</select></div>`}
function labUpdate(id,filter){return function(c,w,kind){if(kind==='lang')return renderWin(id);const s=$('.lab-sel',c);if(!s){renderWin(id);return}const v=s.value;s.innerHTML=evOptions(v,filter);if(!S.evidence.some(e=>e.id===v))renderWin(id)}}
/* ---------- IMAGE LAB ---------- */
const isImg=e=>e.det&&e.det.kind==='image';
APPS.imagelab={icon:'imagelab',w:980,h:720,on:['change','lang'],update:labUpdate('imagelab',isImg),render(c,w){
  const ev=(getEv(w.arg)&&isImg(getEv(w.arg)))?getEv(w.arg):S.evidence.find(e=>e.R&&isImg(e));
  if(!ev){c.innerHTML=`<div class="empty"><b>${esc(t('lab.noimg'))}</b>${esc(t('lab.noimg2'))}</div>`+dropZone();return}
  w.arg=ev.id;w.mode=w.mode||'orig';w.p=w.p||{q:90,amp:20,namp:12,blk:8};
  const modes=['orig','ela','noise','edges','hist','clone','lsb','thumb'];
  c.innerHTML=labHead('imagelab',ev,isImg)+`<div class="chips" style="margin-bottom:8px">${modes.map(m=>`<button class="chip${w.mode===m?' on':''}" data-m="${m}">${esc(t('il.'+m))}</button>`).join('')}<button class="chip gold" data-open="lens" data-arg="${ev.id}">${icon('lens')} ${esc(t('app.lens'))}</button></div>
  <div class="row small" id="ilp" style="margin-bottom:8px"></div><div class="canvasbox"><canvas id="ilc"></canvas></div><p class="small" id="ils" style="color:var(--ink2)"></p><p class="small muted" id="ilh"></p>${obsForm('imagelab')}`;
  $('.lab-sel',c).onchange=e=>{w.arg=e.target.value;w.base=null;renderWin('imagelab')};
  $$('[data-m]',c).forEach(b=>b.onclick=()=>{w.mode=b.dataset.m;$$('[data-m]',c).forEach(x=>x.classList.toggle('on',x===b));this.run(c,w,ev)});
  bindObs(c,ev,()=>$('#ilc',c));this.run(c,w,ev);
},
async load(w,ev){if(w.base&&w.bid===ev.id)return w.base;let b=null;try{b=await createImageBitmap(ev.file)}catch(e){}
  if(!b){try{const img=new Image();img.src=evURL(ev);await img.decode();b=img}catch(e){return null}}
  const sc=Math.min(1,1400/Math.max(b.width,b.height));const cv=document.createElement('canvas');cv.width=Math.round(b.width*sc);cv.height=Math.round(b.height*sc);cv.getContext('2d').drawImage(b,0,0,cv.width,cv.height);
  w.base=cv;w.bid=ev.id;w.scale=sc;w.nat={w:b.width,h:b.height};return cv},
params(c,w){const p=w.p,el=$('#ilp',c);const rng=(k,min,max,lbl)=>`<label class="row">${esc(lbl)} <input type="range" min="${min}" max="${max}" value="${p[k]}" data-p="${k}" style="width:130px"> <span class="mono">${p[k]}</span></label>`;
  el.innerHTML=w.mode==='ela'?rng('q',50,99,t('il.quality'))+rng('amp',1,60,t('il.amp')):w.mode==='noise'?rng('namp',1,40,t('il.amp')):w.mode==='clone'?rng('blk',6,16,t('il.block')):'';
  $$('[data-p]',el).forEach(r=>r.oninput=()=>{r.nextElementSibling.textContent=r.value}),$$('[data-p]',el).forEach(r=>r.onchange=()=>{p[r.dataset.p]=+r.value;this.run(c,w,getEv(w.arg))})},
async run(c,w,ev){
  this.params(c,w);const cv=$('#ilc',c),stx=$('#ils',c),help=$('#ilh',c);if(!cv)return;help.textContent=t('il.h.'+w.mode);stx.textContent=t('ui.loading');
  const base=await this.load(w,ev);if(!base){stx.textContent=t('lab.nodecode');return}if(!cv.isConnected)return;
  const W=base.width,H=base.height;const bx=base.getContext('2d');const src=bx.getImageData(0,0,W,H);const x=cv.getContext('2d');
  const setSize=(a,b)=>{cv.width=a;cv.height=b};
  if(w.mode==='orig'){setSize(W,H);x.drawImage(base,0,0);stx.textContent=`${w.nat.w} × ${w.nat.h} px`+(w.scale<1?` · ${t('il.scaled',{p:Math.round(w.scale*100)})}`:'')}
  else if(w.mode==='ela'){const url=base.toDataURL('image/jpeg',w.p.q/100);const im=new Image();im.src=url;await im.decode();const t2=document.createElement('canvas');t2.width=W;t2.height=H;const tx=t2.getContext('2d');tx.drawImage(im,0,0);const re=tx.getImageData(0,0,W,H);
    const out=x.createImageData(W,H);const a=w.p.amp;const B=32,bw=Math.ceil(W/B),bh=Math.ceil(H/B),bs=new Float64Array(bw*bh),bc=new Uint32Array(bw*bh);let mx=0,sum=0;
    for(let i=0,p=0;i<src.data.length;i+=4,p++){const d=(Math.abs(src.data[i]-re.data[i])+Math.abs(src.data[i+1]-re.data[i+1])+Math.abs(src.data[i+2]-re.data[i+2]))/3;sum+=d;if(d>mx)mx=d;
      out.data[i]=Math.min(255,Math.abs(src.data[i]-re.data[i])*a);out.data[i+1]=Math.min(255,Math.abs(src.data[i+1]-re.data[i+1])*a);out.data[i+2]=Math.min(255,Math.abs(src.data[i+2]-re.data[i+2])*a);out.data[i+3]=255;
      const bi=Math.floor((p%W)/B)+Math.floor(Math.floor(p/W)/B)*bw;bs[bi]+=d;bc[bi]++}
    setSize(W,H);x.putImageData(out,0,0);const m=[];for(let i=0;i<bs.length;i++)m.push(bc[i]?bs[i]/bc[i]:0);const mu=m.reduce((s,v)=>s+v,0)/m.length;const sd=Math.sqrt(m.reduce((s,v)=>s+(v-mu)**2,0)/m.length);
    let fl=0;x.strokeStyle='#ff4d4d';x.lineWidth=2;m.forEach((v,i)=>{if(v>mu+3*sd&&v>mu*1.8){fl++;x.strokeRect((i%bw)*B+1,Math.floor(i/bw)*B+1,B-2,B-2)}});
    stx.textContent=t('il.elastat',{m:(sum/(W*H)).toFixed(2),x:mx.toFixed(0),f:fl,cv:mu?(sd/mu).toFixed(2):'0'})}
  else if(w.mode==='noise'||w.mode==='edges'){const g=new Float32Array(W*H);for(let i=0,p=0;p<W*H;i+=4,p++)g[p]=src.data[i]*.299+src.data[i+1]*.587+src.data[i+2]*.114;const out=x.createImageData(W,H);let tot=0;
    for(let y=1;y<H-1;y++)for(let xx=1;xx<W-1;xx++){const p=y*W+xx;let v;
      if(w.mode==='noise'){const av=(g[p-W-1]+g[p-W]+g[p-W+1]+g[p-1]+g[p+1]+g[p+W-1]+g[p+W]+g[p+W+1])/8;v=Math.abs(g[p]-av)*w.p.namp}
      else{const gx=-g[p-W-1]-2*g[p-1]-g[p+W-1]+g[p-W+1]+2*g[p+1]+g[p+W+1],gy=-g[p-W-1]-2*g[p-W]-g[p-W+1]+g[p+W-1]+2*g[p+W]+g[p+W+1];v=Math.sqrt(gx*gx+gy*gy)/2}
      tot+=v;v=Math.min(255,v);const o=p*4;out.data[o]=v;out.data[o+1]=w.mode==='noise'?v:v*.8;out.data[o+2]=w.mode==='noise'?v:v*.5;out.data[o+3]=255}
    setSize(W,H);x.putImageData(out,0,0);stx.textContent=t('il.meanval',{v:(tot/(W*H)).toFixed(2)})}
  else if(w.mode==='hist'){const hR=new Uint32Array(256),hG=new Uint32Array(256),hB=new Uint32Array(256),hL=new Uint32Array(256);for(let i=0;i<src.data.length;i+=4){hR[src.data[i]]++;hG[src.data[i+1]]++;hB[src.data[i+2]]++;hL[Math.round(src.data[i]*.299+src.data[i+1]*.587+src.data[i+2]*.114)]++}
    const CW=1024,CH=420;setSize(CW,CH);x.fillStyle=CP().bg;x.fillRect(0,0,CW,CH);const mx=Math.max(...hL,...hR,...hG,...hB)||1;
    [[hR,'rgba(230,80,80,.55)'],[hG,'rgba(90,200,110,.55)'],[hB,'rgba(90,140,240,.55)'],[hL,'rgba(236,230,220,.9)']].forEach(([h,col],k)=>{x.beginPath();x.moveTo(0,CH-10);for(let i=0;i<256;i++)x.lineTo(i*4,CH-10-Math.sqrt(h[i]/mx)*(CH-30));x.lineTo(CW,CH-10);if(k<3){x.fillStyle=col;x.fill()}else{x.strokeStyle=col;x.lineWidth=1.5;x.stroke()}});
    let gaps=0,first=0,last=255;while(first<255&&!hL[first])first++;while(last>0&&!hL[last])last--;for(let i=first+1;i<last;i++)if(!hL[i]&&hL[i-1]&&hL[i+1])gaps++;
    const clipL=hL[0]/(W*H)*100,clipH=hL[255]/(W*H)*100;stx.textContent=t('il.histstat',{g:gaps,a:clipL.toFixed(2),b:clipH.toFixed(2),r:first+'–'+last})}
  else if(w.mode==='clone'){stx.textContent=t('il.working');await sleep(20);const r=this.clone(base,w.p.blk);setSize(W,H);x.drawImage(base,0,0);x.globalAlpha=.85;const pal=['#ff4d4d','#4dd2ff','#ffd24d','#7dff6e','#ff6ef3','#ffa24d'];
    r.groups.forEach((g,gi)=>{x.strokeStyle=pal[gi%pal.length];x.lineWidth=1.5;g.forEach(([a,b])=>{x.strokeRect(a[0],a[1],r.bs,r.bs);x.strokeRect(b[0],b[1],r.bs,r.bs);x.beginPath();x.moveTo(a[0]+r.bs/2,a[1]+r.bs/2);x.lineTo(b[0]+r.bs/2,b[1]+r.bs/2);x.stroke()})});x.globalAlpha=1;
    stx.textContent=t('il.clonestat',{n:r.groups.length,b:r.groups.reduce((s,g)=>s+g.length,0)})}
  else if(w.mode==='lsb'){stx.textContent=t('il.working');await sleep(20);let b=null;try{b=await createImageBitmap(ev.file,{colorSpaceConversion:'none',premultiplyAlpha:'none'})}catch(e){try{b=await createImageBitmap(ev.file)}catch(x){}}if(!b){stx.textContent=t('lab.nodecode');return}
    const MW=Math.min(b.width,3000),MH=Math.min(b.height,3000);const sx=Math.floor((b.width-MW)/2),sy=Math.floor((b.height-MH)/2);const t2=document.createElement('canvas');t2.width=MW;t2.height=MH;const tx=t2.getContext('2d',{willReadFrequently:true});tx.drawImage(b,sx,sy,MW,MH,0,0,MW,MH);const d=tx.getImageData(0,0,MW,MH).data;
    const out=new ImageData(MW,MH);for(let i=0;i<d.length;i+=4){out.data[i]=(d[i]&1)*255;out.data[i+1]=(d[i+1]&1)*255;out.data[i+2]=(d[i+2]&1)*255;out.data[i+3]=255}setSize(MW,MH);x.putImageData(out,0,0);
    const ch=lsbChi(d,10);const first=ch.map(c=>c[0]),full=ch.map(c=>c[9]);const hi=first.filter(p=>p>0.95).length,mid=first.filter(p=>p>0.5).length;
    const lossy=ev.det.fmt==='jpeg'||ev.det.fmt==='webp'||ev.det.fmt==='heic';
    stx.textContent=t('lsb.stat',{r:(first[0]*100).toFixed(1),g:(first[1]*100).toFixed(1),b:(first[2]*100).toFixed(1),rf:(full[0]*100).toFixed(1),gf:(full[1]*100).toFixed(1),bf:(full[2]*100).toFixed(1)})+' '+t(lossy?'lsb.lossy':hi>=2?'lsb.high':mid>=2?'lsb.mid':'lsb.low')+(b.width>MW||b.height>MH?' '+t('lsb.crop',{w:MW,h:MH}):'')}
  else if(w.mode==='thumb'){if(!ev.thumbURL){setSize(W,H);x.drawImage(base,0,0);stx.textContent=t('il.nothumb');return}const im=new Image();im.src=ev.thumbURL;await im.decode();const th=Math.min(H,480),mw=Math.round(W*th/H),tw=Math.round(im.width*th/im.height);setSize(mw+tw+20,th);x.fillStyle=CP().bg;x.fillRect(0,0,cv.width,th);x.drawImage(base,0,0,mw,th);x.drawImage(im,mw+20,0,tw,th);
    const g=ev.R.groups['EXIF · '+t('g.thumb')]||{};stx.textContent=t('il.thumbstat',{a:im.width+'×'+im.height,d:g[t('g.thumbcmp')]||'—'})}
},
clone(base,B){const S0=Math.min(1,420/Math.max(base.width,base.height));const W=Math.round(base.width*S0),H=Math.round(base.height*S0);const cv=document.createElement('canvas');cv.width=W;cv.height=H;const x=cv.getContext('2d');x.drawImage(base,0,0,W,H);const d=x.getImageData(0,0,W,H).data;
  const g=new Float32Array(W*H);for(let i=0;i<W*H;i++)g[i]=d[i*4]*.299+d[i*4+1]*.587+d[i*4+2]*.114;const step=2,feat=[];const h=B>>1;
  for(let y=0;y+B<=H;y+=step)for(let xx=0;xx+B<=W;xx+=step){let m=0,s2=0;const q=[];for(let by=0;by<4;by++)for(let bx=0;bx<4;bx++){let s=0;const y0=y+Math.floor(by*B/4),x0=xx+Math.floor(bx*B/4),y1=y+Math.floor((by+1)*B/4),x1=xx+Math.floor((bx+1)*B/4);let n=0;for(let yy=y0;yy<y1;yy++)for(let x2=x0;x2<x1;x2++){s+=g[yy*W+x2];n++}q.push(s/n)}
    q.forEach(v=>m+=v);m/=16;q.forEach(v=>s2+=(v-m)**2);const sd=Math.sqrt(s2/16);if(sd<5)continue;feat.push({k:Math.round(m/6)+':'+q.map(v=>Math.round((v-m)/4)).join(','),x:xx,y})}
  const map=new Map();feat.forEach(f=>{const a=map.get(f.k);if(a){if(a.length<12)a.push(f)}else map.set(f.k,[f])});const vec=new Map();
  for(const a of map.values()){if(a.length<2)continue;for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++){let dx=a[j].x-a[i].x,dy=a[j].y-a[i].y;if(dx*dx+dy*dy<(B*2)**2)continue;let p=a[i],q=a[j];if(dx<0||(dx===0&&dy<0)){dx=-dx;dy=-dy;[p,q]=[q,p]}const k=Math.round(dx/2)+','+Math.round(dy/2);const v=vec.get(k)||[];v.push([p,q]);vec.set(k,v)}}
  const inv=1/S0;const groups=[...vec.values()].filter(v=>v.length>=6).sort((a,b)=>b.length-a.length).slice(0,6).map(v=>v.slice(0,80).map(([p,q])=>[[p.x*inv,p.y*inv],[q.x*inv,q.y*inv]]));
  return {groups,bs:B*inv}}};
/* ---------- AUDIO LAB ---------- */
const isAV=e=>e.det&&(e.det.kind==='audio'||e.det.kind==='video');
function fft(re,im){const n=re.length;for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]]}}
  for(let len=2;len<=n;len<<=1){const a=-2*Math.PI/len,wr=Math.cos(a),wi=Math.sin(a);for(let i=0;i<n;i+=len){let cr=1,ci=0;for(let j=0;j<len/2;j++){const ur=re[i+j],ui=im[i+j],vr=re[i+j+len/2]*cr-im[i+j+len/2]*ci,vi=re[i+j+len/2]*ci+im[i+j+len/2]*cr;re[i+j]=ur+vr;im[i+j]=ui+vi;re[i+j+len/2]=ur-vr;im[i+j+len/2]=ui-vi;const t2=cr*wr-ci*wi;ci=cr*wi+ci*wr;cr=t2}}}}
function heat(v){v=clamp(v,0,1);const s=[[11,10,12],[72,18,40],[143,44,69],[201,120,60],[227,200,134],[255,250,235]];const p=v*(s.length-1),i=Math.floor(p),f=p-i;const a=s[i],b=s[Math.min(s.length-1,i+1)];return [a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,a[2]+(b[2]-a[2])*f]}
APPS.audiolab={icon:'audiolab',w:980,h:700,on:['change','lang'],update:labUpdate('audiolab',isAV),render(c,w){
  const ev=(getEv(w.arg)&&isAV(getEv(w.arg)))?getEv(w.arg):S.evidence.find(e=>e.R&&isAV(e));
  if(!ev){c.innerHTML=`<div class="empty"><b>${esc(t('lab.noaudio'))}</b></div>`+dropZone();return}w.arg=ev.id;
  c.innerHTML=labHead('audiolab',ev,isAV)+`<audio controls src="${evURL(ev)}" style="width:100%" id="alp"></audio><div id="alb" style="margin-top:8px"><div class="empty">${esc(t('al.decoding'))}</div></div>${obsForm('audiolab')}`;
  $('.lab-sel',c).onchange=e=>{w.arg=e.target.value;w.res=null;renderWin('audiolab')};bindObs(c,ev,()=>$('#alw',c));
  (async()=>{try{if(!w.res||w.rid!==ev.id){const AC=window.AudioContext||window.webkitAudioContext;const srs=Object.values(ev.R.groups).flatMap(g=>Object.entries(g).filter(([k,v])=>/Hz$/.test(String(v))&&/sample|amostr|échant|campion|próbk|Abtast|muestr/i.test(k)).map(([k,v])=>parseInt(v))).filter(v=>v>=3000&&v<=384000);let ctx;try{ctx=srs.length?new AC({sampleRate:srs[0]}):new AC()}catch(x){ctx=new AC()}const buf=await ctx.decodeAudioData((await ev.file.arrayBuffer()).slice(0));ctx.close&&ctx.close();w.res=this.analyze(buf);w.rid=ev.id}
    if($('#alb',c))this.show(c,w,ev)}catch(e){const b=$('#alb',c);if(b)b.innerHTML=`<div class="empty"><b>${esc(t('al.fail'))}</b>${esc(e.message||'')}</div>`}})();
},
analyze(buf){const sr=buf.sampleRate,n=buf.length,ch=buf.numberOfChannels;const x=new Float32Array(n);for(let c=0;c<ch;c++){const d=buf.getChannelData(c);for(let i=0;i<n;i++)x[i]+=d[i]/ch}
  let peak=0,sq=0,clip=0,dc=0;for(let i=0;i<n;i++){const v=x[i],a=Math.abs(v);if(a>peak)peak=a;sq+=v*v;dc+=v;if(a>=0.999)clip++}const rms=Math.sqrt(sq/n);
  const win=Math.round(sr*0.05),sil=[];let st=-1;for(let i=0;i+win<=n;i+=win){let s=0;for(let j=i;j<i+win;j++)s+=x[j]*x[j];const db=10*Math.log10(s/win+1e-12);if(db<-60){if(st<0)st=i}else if(st>=0){if(i-st>=sr*0.3)sil.push([st/sr,i/sr]);st=-1}}if(st>=0&&n-st>=sr*0.3)sil.push([st/sr,n/sr]);
  const zr=[];let zs=-1;for(let i=0;i<n;i++){if(x[i]===0){if(zs<0)zs=i}else{if(zs>=0&&i-zs>=Math.max(32,sr*0.002)&&zs>sr*0.05&&i<n-sr*0.05)zr.push([zs/sr,(i-zs)/sr]);zs=-1}}
  const disc=[];const B=256;const e=new Float32Array(Math.floor(n/B));for(let b=0;b<e.length;b++){let m=0;for(let i=Math.max(2,b*B);i<(b+1)*B;i++){const v=Math.abs(x[i]-2*x[i-1]+x[i-2]);if(v>m)m=v}e[b]=m}
  for(let b=1;b<e.length-1;b++){const nb=[];for(let k=-16;k<=16;k++)if(k&&b+k>=0&&b+k<e.length)nb.push(e[b+k]);nb.sort((a,c)=>a-c);const med=nb[nb.length>>1]||0;if(e[b]>Math.max(0.06,med*8)){const tt=b*B/sr;if(!disc.length||tt-disc[disc.length-1]>0.08)disc.push(tt)}if(disc.length>=60)break}
  return {x,sr,n,ch,peak,rms,clip,dc:dc/n,sil,zr,disc,dur:n/sr}},
show(c,w,ev){const r=w.res;const b=$('#alb',c);const db=v=>(20*Math.log10(v+1e-12)).toFixed(1)+' dBFS';
  b.innerHTML=`<div class="cards" style="margin-bottom:8px">${[[fmtDur(r.dur),t('g.duration')],[r.sr+' Hz',t('g.samplerate')],[r.ch,t('g.channels')],[db(r.peak),t('al.peak')],[db(r.rms),t('al.rms')],[(r.clip/r.n*100).toFixed(3)+'%',t('al.clip')]].map(([a,l])=>`<div class="card stat"><b style="font-size:18px">${esc(a)}</b><span>${esc(l)}</span></div>`).join('')}</div>
  <h4 class="h">${esc(t('al.wave'))}</h4><div class="canvasbox"><canvas id="alw" style="height:170px;cursor:crosshair"></canvas></div>
  <h4 class="h">${esc(t('al.spec'))}</h4><div class="canvasbox"><canvas id="als" style="height:240px;cursor:crosshair"></canvas></div><p class="small muted">${esc(t('al.help'))}</p>
  <h4 class="h">${esc(t('al.events'))}</h4><div id="ale"></div>`;
  const wc=$('#alw',c),sc=$('#als',c);const draw=()=>{this.wave(wc,r);this.spec(sc,r)};requestAnimationFrame(draw);if(w.ro)w.ro.disconnect();w.ro=new ResizeObserver(debounce(draw,150));w.ro.observe(wc);
  const seek=e=>{const bb=e.target.getBoundingClientRect();const tt=(e.clientX-bb.left)/bb.width*r.dur;const p=$('#alp',c);if(p){p.currentTime=tt;p.play().catch(()=>{})}};wc.onclick=seek;sc.onclick=seek;
  const list=[...r.disc.map(tt=>[tt,'disc']),...r.zr.map(z=>[z[0],'zero',z[1]]),...r.sil.map(s=>[s[0],'sil',s[1]-s[0]])].sort((a,b)=>a[0]-b[0]);
  $('#ale',c).innerHTML=(list.length?`<table class="t"><tbody>${list.slice(0,120).map(l=>`<tr class="click" data-t="${l[0]}"><td class="mono">${fmtDur(l[0])}</td><td>${esc(t('al.k.'+l[1]))}${l[2]?' · '+l[2].toFixed(3)+' s':''}</td></tr>`).join('')}</tbody></table>`:`<p class="muted">${esc(t('al.noevents'))}</p>`)+
   `<div class="row" style="margin-top:8px"><button class="btn" data-open="transcribe" data-arg="${ev.id}">${icon('transcribe')} ${esc(t('app.transcribe'))}</button><button class="btn gold" id="alf">${esc(t('al.addfind'))}</button></div>`;
  $$('#ale tr[data-t]',c).forEach(tr=>tr.onclick=()=>{const p=$('#alp',c);if(p){p.currentTime=+tr.dataset.t;p.play().catch(()=>{})}});
  $('#alf',c).onclick=()=>{const txt=t('al.summary',{d:r.disc.length,z:r.zr.length,s:r.sil.length,c:(r.clip/r.n*100).toFixed(3)});(ev.obs=ev.obs||[]).push({ts:Date.now(),tool:t('app.audiolab'),text:txt+(r.disc.length?' — '+r.disc.slice(0,15).map(fmtDur).join(', '):''),sev:r.disc.length>3||r.zr.length?'med':r.clip/r.n>0.001?'low':'info',img:(()=>{try{return wc.toDataURL('image/jpeg',0.8)}catch(e){return null}})()});logC('c.lab',ev.name,txt);saveCase();toast(t('lab.saved'));BUS.emit('change')}},
wave(cv,r){const dpr=hdDPR(),W=cv.clientWidth,H=cv.clientHeight;if(!W)return;cv.width=W*dpr;cv.height=H*dpr;const x=cv.getContext('2d');x.setTransform(dpr,0,0,dpr,0,0);x.fillStyle=CP().bg;x.fillRect(0,0,W,H);
  r.sil.forEach(s=>{x.fillStyle='rgba(109,147,198,.18)';x.fillRect(s[0]/r.dur*W,0,Math.max(1,(s[1]-s[0])/r.dur*W),H)});
  const per=r.n/W;x.strokeStyle='#c9a55c';x.beginPath();for(let i=0;i<W;i++){let mn=1,mx=-1;const a=Math.floor(i*per),b=Math.min(r.n,Math.floor((i+1)*per));for(let j=a;j<b;j+=Math.max(1,Math.floor((b-a)/400))){const v=r.x[j];if(v<mn)mn=v;if(v>mx)mx=v}x.moveTo(i+.5,H/2-mx*H/2*.95);x.lineTo(i+.5,H/2-mn*H/2*.95)}x.stroke();
  x.strokeStyle='#ff4d4d';r.disc.forEach(tt=>{const X=tt/r.dur*W;x.beginPath();x.moveTo(X,0);x.lineTo(X,H);x.stroke()});x.strokeStyle='#ff6ef3';r.zr.forEach(z=>{const X=z[0]/r.dur*W;x.beginPath();x.moveTo(X,0);x.lineTo(X,H);x.stroke()});
  x.fillStyle=CP().ink3;x.font='10px monospace';for(let k=0;k<=8;k++){const X=k/8*W;x.fillText(fmtDur(k/8*r.dur),Math.min(W-40,X+2),H-4)}},
spec(cv,r){const dpr=Math.min(2,hdDPR()),W=Math.min(PERF.specW,Math.round(cv.clientWidth*dpr)),H=Math.round(cv.clientHeight*dpr);if(!W)return;cv.width=W;cv.height=H;const x=cv.getContext('2d');const N=1024,half=N/2;const img=x.createImageData(W,H);const re=new Float32Array(N),im=new Float32Array(N);const han=new Float32Array(N);for(let i=0;i<N;i++)han[i]=0.5-0.5*Math.cos(2*Math.PI*i/(N-1));
  const cols=[];let gmax=-200;for(let c=0;c<W;c++){const p=Math.floor(c*(r.n-N)/Math.max(1,W-1));re.fill(0);im.fill(0);for(let i=0;i<N;i++)re[i]=(r.x[p+i]||0)*han[i];fft(re,im);const col=new Float32Array(half);for(let k=0;k<half;k++){col[k]=10*Math.log10(re[k]*re[k]+im[k]*im[k]+1e-12);if(col[k]>gmax)gmax=col[k]}cols.push(col)}
  for(let c=0;c<W;c++){const col=cols[c];for(let y=0;y<H;y++){const k=Math.floor((1-y/H)*(half-1));const v=(col[k]-(gmax-90))/90;const [R,G,B]=heat(v);const o=(y*W+c)*4;img.data[o]=R;img.data[o+1]=G;img.data[o+2]=B;img.data[o+3]=255}}
  x.putImageData(img,0,0);x.fillStyle='rgba(236,230,220,.85)';x.font=Math.round(10*dpr)+'px monospace';[0.25,0.5,0.75].forEach(f=>x.fillText(Math.round(f*r.sr/2/100)/10+' kHz',4*dpr,H-f*H+10*dpr))},
close(w){if(w.ro)w.ro.disconnect()}};
/* ---------- VIDEO LAB ---------- */
const isVid=e=>e.det&&e.det.kind==='video';
APPS.videolab={icon:'videolab',w:980,h:720,on:['change','lang'],update:labUpdate('videolab',isVid),render(c,w){
  const ev=(getEv(w.arg)&&isVid(getEv(w.arg)))?getEv(w.arg):S.evidence.find(e=>e.R&&isVid(e));
  if(!ev){c.innerHTML=`<div class="empty"><b>${esc(t('lab.novideo'))}</b></div>`+dropZone();return}w.arg=ev.id;
  c.innerHTML=labHead('videolab',ev,isVid)+`<video id="vlv" controls playsinline preload="auto" muted src="${evURL(ev)}" style="width:100%;max-height:46vh;background:#000;border-radius:8px"></video>
  <div class="row" style="margin:8px 0"><button class="btn" id="vlb">◀ ${esc(t('vl.frame'))}</button><button class="btn" id="vlf">${esc(t('vl.frame'))} ▶</button><button class="btn" id="vlc">${icon('imagelab')} ${esc(t('vl.capture'))}</button><button class="btn gold" id="vllens">${icon('lens')} ${esc(t('lz.thisframe'))}</button><button class="btn" data-open="transcribe" data-arg="${ev.id}">${icon('transcribe')} ${esc(t('app.transcribe'))}</button><button class="btn gold" id="vla">${esc(t('vl.analyze'))}</button><span class="small mono" id="vlt"></span></div>
  <div class="prog hide" id="vlp"><i></i></div><div id="vlr"></div><canvas id="vlcap" class="hide"></canvas>${obsForm('videolab')}`;
  {const vb=$('#vllens',c);if(vb)vb.onclick=()=>{const v=$('#vlv',c);const lw=openApp('lens',ev.id);lw.t=v?v.currentTime:0;lw.src=null;lw.det=[];renderWin('lens')}}
  const v=$('#vlv',c);$('.lab-sel',c).onchange=e=>{w.arg=e.target.value;w.res=null;renderWin('videolab')};
  const fps=()=>{const g=ev.R.groups['MP4 '+t('g.tracks')]||{};const m=Object.values(g).join(' ').match(/([\d.]+) fps/);return m?+m[1]:30};
  v.ontimeupdate=()=>{$('#vlt',c).textContent=fmtDur(v.currentTime)+' / '+fmtDur(v.duration||0)};
  $('#vlb',c).onclick=()=>{v.pause();v.currentTime=Math.max(0,v.currentTime-1/fps())};$('#vlf',c).onclick=()=>{v.pause();v.currentTime=Math.min(v.duration||0,v.currentTime+1/fps())};
  const cap=$('#vlcap',c);$('#vlc',c).onclick=()=>{if(!v.videoWidth)return;cap.width=v.videoWidth;cap.height=v.videoHeight;cap.getContext('2d').drawImage(v,0,0);cap.classList.remove('hide');cap.style.cssText='width:100%;border-radius:8px;margin-top:8px';toast(t('vl.captured',{t:fmtDur(v.currentTime)}))};
  bindObs(c,ev,()=>cap.classList.contains('hide')?null:cap);
  $('#vla',c).onclick=()=>this.analyze(c,w,v);if(w.res&&w.rid===ev.id)this.show(c,w,v);
},
async analyze(c,w,v){if(w.busy){w.cancel=true;return}w.busy=true;w.cancel=false;const btn=$('#vla',c);btn.textContent=t('ui.cancel');const pg=$('#vlp',c);pg.classList.remove('hide');
  try{if(!isFinite(v.duration)||!v.duration)await new Promise(r=>{v.onloadedmetadata=r;setTimeout(r,4000)});const d=v.duration;if(!d||!isFinite(d))throw new Error('duration');
    const n=Math.min(PERF.videoN*2,Math.max(20,Math.ceil(d/0.5))),step=d/n;const cw=96,ch=Math.max(16,Math.round(96*(v.videoHeight||9)/(v.videoWidth||16)));const cv=document.createElement('canvas');cv.width=cw;cv.height=ch;const x=cv.getContext('2d',{willReadFrequently:true});
    let prev=null;const diffs=[],thumbs=[],luma=[];v.pause();
    for(let i=0;i<n&&!w.cancel;i++){const tt=Math.min(d-0.01,i*step);await new Promise(r=>{const done=()=>{v.removeEventListener('seeked',done);r()};v.addEventListener('seeked',done);v.currentTime=tt;setTimeout(done,2500)});
      x.drawImage(v,0,0,cw,ch);const dd=x.getImageData(0,0,cw,ch).data;const g=new Float32Array(cw*ch);let L=0;for(let k=0;k<g.length;k++){g[k]=dd[k*4]*.299+dd[k*4+1]*.587+dd[k*4+2]*.114;L+=g[k]}luma.push(L/g.length);
      let df=0;if(prev){for(let k=0;k<g.length;k++)df+=Math.abs(g[k]-prev[k]);df/=g.length}diffs.push({t:tt,d:prev?df:0});prev=g;thumbs.push(cv.toDataURL('image/jpeg',0.6));$('i',pg).style.width=((i+1)/n*100)+'%'}
    const vals=diffs.slice(1).map(x=>x.d);const mu=vals.reduce((a,b)=>a+b,0)/Math.max(1,vals.length);const sd=Math.sqrt(vals.reduce((a,b)=>a+(b-mu)**2,0)/Math.max(1,vals.length));
    const cuts=diffs.map((x,i)=>({...x,i})).filter((x,i)=>i>0&&x.d>Math.max(12,mu+3*sd));const frozen=[];let fs=-1;for(let i=1;i<diffs.length;i++){if(diffs[i].d<0.25&&luma[i]>12){if(fs<0)fs=i-1}else{if(fs>=0&&i-fs>=4)frozen.push([diffs[fs].t,diffs[i-1].t]);fs=-1}}if(fs>=0&&diffs.length-fs>=4)frozen.push([diffs[fs].t,diffs[diffs.length-1].t]);
    w.res={diffs,cuts,frozen,thumbs,d,step,luma};w.rid=w.arg;this.show(c,w,v)}catch(e){toast(t('vl.fail'))}
  w.busy=false;if(btn.isConnected)btn.textContent=t('vl.analyze');pg.classList.add('hide')},
show(c,w,v){const r=w.res,el=$('#vlr',c);if(!el)return;const ev=getEv(w.arg);
  el.innerHTML=`<h4 class="h">${esc(t('vl.graph'))}</h4><div class="canvasbox"><canvas id="vlg" style="height:150px;cursor:crosshair"></canvas></div><p class="small" style="color:var(--ink2)">${esc(t('vl.stat',{n:r.diffs.length,s:r.step.toFixed(2),c:r.cuts.length,f:r.frozen.length}))}</p><p class="small muted">${esc(t('vl.help'))}</p>
  ${r.cuts.length?`<h4 class="h">${esc(t('vl.cuts'))}</h4><div style="display:flex;gap:6px;overflow-x:auto;padding-bottom:6px">${r.cuts.slice(0,40).map(x=>`<button class="card" data-t="${x.t}" style="flex:none;padding:4px;cursor:pointer"><img src="${r.thumbs[x.i]}" alt="" style="display:block;height:60px"><span class="mono small">${fmtDur(x.t)}</span></button>`).join('')}</div>`:''}
  ${r.frozen.length?`<h4 class="h">${esc(t('vl.frozen'))}</h4><table class="t"><tbody>${r.frozen.map(f=>`<tr class="click" data-t="${f[0]}"><td class="mono">${fmtDur(f[0])} – ${fmtDur(f[1])}</td><td>${(f[1]-f[0]).toFixed(1)} s</td></tr>`).join('')}</tbody></table>`:''}
  <div class="row" style="margin-top:8px"><button class="btn gold" id="vlad">${esc(t('al.addfind'))}</button></div>`;
  const g=$('#vlg',el);const draw=()=>{const dpr=hdDPR(),W=g.clientWidth,H=g.clientHeight;if(!W)return;g.width=W*dpr;g.height=H*dpr;const x=g.getContext('2d');x.setTransform(dpr,0,0,dpr,0,0);x.fillStyle=CP().bg;x.fillRect(0,0,W,H);
    const mx=Math.max(20,...r.diffs.map(d=>d.d));r.frozen.forEach(f=>{x.fillStyle='rgba(255,110,243,.18)';x.fillRect(f[0]/r.d*W,0,Math.max(2,(f[1]-f[0])/r.d*W),H)});
    x.strokeStyle='#c9a55c';x.beginPath();r.diffs.forEach((d,i)=>{const X=d.t/r.d*W,Y=H-8-d.d/mx*(H-16);i?x.lineTo(X,Y):x.moveTo(X,Y)});x.stroke();x.fillStyle='#ff4d4d';r.cuts.forEach(cu=>{x.beginPath();x.arc(cu.t/r.d*W,H-8-cu.d/mx*(H-16),3.5,0,7);x.fill()})};requestAnimationFrame(draw);
  g.onclick=e=>{const b=g.getBoundingClientRect();v.currentTime=(e.clientX-b.left)/b.width*r.d};$$('[data-t]',el).forEach(b=>b.onclick=()=>{v.currentTime=+b.dataset.t});
  $('#vlad',el).onclick=()=>{const txt=t('vl.summary',{c:r.cuts.length,f:r.frozen.length});(ev.obs=ev.obs||[]).push({ts:Date.now(),tool:t('app.videolab'),text:txt+(r.cuts.length?' — '+r.cuts.slice(0,15).map(x=>fmtDur(x.t)).join(', '):''),sev:r.frozen.length?'med':'info',img:(()=>{try{return g.toDataURL('image/jpeg',0.8)}catch(e){return null}})()});logC('c.lab',ev.name,txt);saveCase();toast(t('lab.saved'));BUS.emit('change')}}};
