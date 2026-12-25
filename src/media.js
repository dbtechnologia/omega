/* ================= MEDIA — automatic detection, naming, classification and indexing of audio/video events; voice enhancement =================
   Audio: speech, silence, cuts, digital gaps, clipping, impulsive sounds (bangs, impacts), DTMF keypad tones (decoded),
          mains hum 50/60 Hz with ENF tracking (useful for dating recordings).
   Video: scene cuts, frozen frames, black frames, flashes, intense motion.
   Every event can be marked, indexed (markers, Spotlight, cross-references, report) and jumped to.
   Voice enhancement (offline): noise reduction by spectral subtraction, rumble and hum removal, de-essing, presence EQ,
   compression and loudness normalisation — with presets, A/B listening and export as derived evidence. */
const MEV_CLASS={speech:'voice',sil:'quiet',disc:'edit',zero:'edit',clip:'quality',burst:'impact',dtmf:'tone',hum:'electric',cut:'edit',frozen:'edit',black:'visual',flash:'visual',motion:'visual'};
function labevOf(id){S.labev=S.labev||{};return S.labev[id]||null}
/* ---------- audio detectors ---------- */
function goertzel(x,s0,n,sr,f){const k=2*Math.cos(2*Math.PI*f/sr);let a=0,b=0;for(let i=s0;i<s0+n;i++){const c=x[i]+k*a-b;b=a;a=c}return a*a+b*b-k*a*b}
function detectDTMF(x,sr){const LO=[697,770,852,941],HI=[1209,1336,1477,1633],KEY=['123A','456B','789C','*0#D'];const N=Math.round(sr*.04),out=[];let cur=null;
  for(let s=0;s+N<x.length;s+=N){let e=0;for(let i=s;i<s+N;i++)e+=x[i]*x[i];if(e/N<1e-5){cur=null;continue}const pl=LO.map(f=>goertzel(x,s,N,sr,f)),ph=HI.map(f=>goertzel(x,s,N,sr,f));
    const il=pl.indexOf(Math.max(...pl)),ih=ph.indexOf(Math.max(...ph));const sl=[...pl].sort((a,b)=>b-a),sh=[...ph].sort((a,b)=>b-a);const tot=pl.reduce((a,b)=>a+b,0)+ph.reduce((a,b)=>a+b,0);
    if(sl[0]>sl[1]*8&&sh[0]>sh[1]*8&&(sl[0]+sh[0])/tot>.6&&(sl[0]+sh[0])>e*N*.05){const k=KEY[il][ih];if(!cur||cur.k!==k){cur={k,t:s/sr};out.push(cur)}}else cur=null}
  return out}
function detectHum(x,sr){const W=Math.min(x.length,Math.round(sr*2)),out={};for(const base of [50,60]){let pw=0,nb=0,cnt=0;for(let s=0;s+W<=x.length&&cnt<30;s+=Math.max(W,Math.floor(x.length/30)),cnt++){pw+=goertzel(x,s,W,sr,base)+goertzel(x,s,W,sr,base*2)*.5+goertzel(x,s,W,sr,base*3)*.3;nb+=goertzel(x,s,W,sr,base+7)+goertzel(x,s,W,sr,base-6)}out[base]=pw/(nb+1e-12)}
  const best=out[60]>out[50]?60:50;if(out[best]<20)return null;
  /* ENF: fine frequency per 2 s window around the nominal value */
  const enf=[];const stepW=Math.max(W,Math.floor((x.length-W)/60));for(let s=0;s+W<=x.length&&enf.length<61;s+=stepW){let bf=best,bp=0;for(let f=best-.6;f<=best+.6;f+=.04){const p=goertzel(x,s,W,sr,f);if(p>bp){bp=p;bf=f}}enf.push({t:s/sr,f:+bf.toFixed(3)})}
  const fs=enf.map(e=>e.f);const mean=fs.reduce((a,b)=>a+b,0)/fs.length,sd=Math.sqrt(fs.reduce((a,b)=>a+(b-mean)**2,0)/fs.length);return {base:best,ratio:out[best],enf,mean,sd}}
function detectBursts(x,sr){const F=Math.round(sr*.02),n=Math.floor(x.length/F);const db=new Float32Array(n);for(let f=0;f<n;f++){let s=0;for(let i=f*F;i<(f+1)*F;i++)s+=x[i]*x[i];db[f]=10*Math.log10(s/F+1e-12)}
  const srt=[...db].sort((a,b)=>a-b);const med=srt[n>>1]||-60;const out=[];for(let f=2;f<n-2;f++){if(db[f]>med+22&&db[f]>-28&&db[f]-db[f-2]>14){let e=f;while(e<n-1&&db[e]>med+10&&e-f<15)e++;if(e-f<=15){out.push({t:f*F/sr,dur:(e-f)*F/sr,db:db[f]});f=e+5}}if(out.length>200)break}return out}
function clipRuns(x,sr){const out=[];let s=-1;for(let i=0;i<x.length;i++){if(Math.abs(x[i])>=.999){if(s<0)s=i}else{if(s>=0&&i-s>=4){const t0=s/sr;if(!out.length||t0-out[out.length-1].t>.25)out.push({t:t0,dur:(i-s)/sr});else out[out.length-1].dur=(i/sr)-out[out.length-1].t}s=-1}}return out.slice(0,200)}
function audioEvents(ev,r){const E=[];const add=(kind,t,o={})=>E.push({kind,t,cls:MEV_CLASS[kind],...o});
  r.sil.forEach(s=>add('sil',s[0],{dur:s[1]-s[0]}));r.disc.forEach(tt=>add('disc',tt));r.zr.forEach(z=>add('zero',z[0],{dur:z[1]}));
  clipRuns(r.x,r.sr).forEach(c=>add('clip',c.t,{dur:c.dur}));detectBursts(r.x,r.sr).forEach(b=>add('burst',b.t,{dur:b.dur,info:b.db.toFixed(0)+' dB'}));
  const dt=detectDTMF(r.x,r.sr);if(dt.length){let grp=[];const flush=()=>{if(grp.length)add('dtmf',grp[0].t,{info:grp.map(g=>g.k).join(''),dur:grp[grp.length-1].t-grp[0].t+.1});grp=[]};dt.forEach(d=>{if(grp.length&&d.t-grp[grp.length-1].t>1.5)flush();grp.push(d)});flush()}
  const hum=detectHum(r.x,r.sr);if(hum)add('hum',0,{dur:r.dur,info:t('me.humi',{f:hum.base,m:hum.mean.toFixed(3),s:hum.sd.toFixed(3)}),hum});
  const T=(S.tr||{})[ev.id];if(T&&T.segs){for(const b of trBlocks(T))add('speech',b.a,{dur:b.b-b.a,info:b.voices.map(v=>spkName(T,v)).join(', ')+(b.kw.length?' · '+b.kw.join(', '):'')})}
  return E.sort((a,b)=>a.t-b.t)}
function evName(e){return t('me.k.'+e.kind)+(e.info?' — '+e.info:'')}
function storeLabev(ev,E,src){S.labev=S.labev||{};S.labev[ev.id]={src,ts:Date.now(),events:E.map(e=>({kind:e.kind,t:+e.t.toFixed(3),dur:e.dur!=null?+(+e.dur).toFixed(3):null,info:e.info||'',cls:e.cls}))};saveCase();BUS.emit('labev')}
function eventsTableHTML(ev,E,tag){if(!E.length)return `<p class="muted small">${esc(t('al.noevents'))}</p>`;const cls=[...new Set(E.map(e=>e.cls))];
  return `<div class="chips mevf">${cls.map(c=>`<button class="chip on" data-mcls="${c}">${esc(t('me.c.'+c))} (${E.filter(e=>e.cls===c).length})</button>`).join('')}</div><div class="mevlist"><table class="t"><tbody>${E.slice(0,400).map((e,i)=>`<tr class="click mev mev-${e.cls}" data-mi="${i}" data-cls="${e.cls}"><td class="mono">${fmtDur(e.t)}</td><td><span class="mevdot"></span>${esc(evName(e))}${e.dur?` <span class="muted small">· ${e.dur.toFixed(2)} s</span>`:''}</td><td><button class="btn sm" data-mmark="${i}" title="${esc(t('tg2.tag'))}">☆</button></td></tr>`).join('')}</tbody></table></div>
   <div class="row" style="margin-top:6px"><button class="btn sm gold" id="${tag}idx">${icon('mark')} ${esc(t('me.index'))}</button><span class="small muted">${esc(t('me.indexd'))}</span></div>`}
function bindEventsTable(host,ev,E,seek,tag){$$('[data-mcls]',host).forEach(b=>b.onclick=()=>{b.classList.toggle('on');const on=new Set($$('[data-mcls].on',host).map(x=>x.dataset.mcls));$$('tr[data-cls]',host).forEach(tr=>tr.hidden=!on.has(tr.dataset.cls))});
  $$('tr[data-mi]',host).forEach(tr=>tr.onclick=e=>{if(e.target.closest('[data-mmark]'))return;seek(E[+tr.dataset.mi].t)});
  $$('[data-mmark]',host).forEach(b=>b.onclick=()=>{const e=E[+b.dataset.mmark];if(addTag({kind:'note',ref:'mev:'+ev.id+':'+e.kind+':'+e.t.toFixed(2),evId:ev.id,evName:ev.name,label:fmtDur(e.t)+' · '+evName(e),text:t('me.c.'+e.cls),cat:['edit','impact'].includes(e.cls)?'suspect':'follow'})){b.textContent='★';toast(t('tg2.tagged'))}});
  const ix=$('#'+tag+'idx',host);if(ix)ix.onclick=()=>{storeLabev(ev,E,tag);toast(t('me.indexed',{n:E.length}))}}
/* audio lab: classified event list + voice enhancement */
{const _sh=APPS.audiolab.show;APPS.audiolab.show=function(c,w,ev){_sh.call(this,c,w,ev);const r=w.res;const el=$('#ale',c);if(!el)return;const E=w.aev&&w.aevId===ev.id?w.aev:(w.aev=audioEvents(ev,r),w.aevId=ev.id,w.aev);
  const keep=[...el.querySelectorAll('.row')].pop();el.innerHTML=eventsTableHTML(ev,E,'al');if(keep)el.appendChild(keep);
  const seek=tt=>{const p=$('#alp',c);if(p){p.currentTime=tt;p.play().catch(()=>{})}};bindEventsTable(el,ev,E,seek,'al');
  const hum=E.find(e=>e.kind==='hum');if(hum&&hum.hum.enf.length>3){const d=document.createElement('div');d.innerHTML=`<h4 class="h">${esc(t('me.enf'))}</h4><div class="chart" id="alenf" style="height:160px"></div><p class="small muted">${esc(t('me.enfd'))}</p>`;el.appendChild(d);chart($('#alenf',d),{type:'line',labels:hum.hum.enf.map(e=>fmtDur(e.t)),series:[{name:'ENF (Hz)',data:hum.hum.enf.map(e=>e.f)}]})}
  if(!c.querySelector('#venh')){const v=document.createElement('section');v.id='venh';v.className='card venh';v.innerHTML=venhHTML();el.insertAdjacentElement('afterend',v);bindVenh(v,ev,w)}}}
const VPRE={clear:{nr:.55,hp:90,pres:4,warm:1.5,deess:3,comp:3,norm:-16},noise:{nr:.95,hp:120,pres:3,warm:0,deess:3,comp:3,norm:-16},phone:{nr:.7,hp:300,lp:3600,pres:5,warm:0,deess:2,comp:4,norm:-15},room:{nr:.8,hp:110,pres:5,warm:-1,deess:4,comp:5,norm:-16,gate:.5},soft:{nr:.35,hp:70,pres:2,warm:1,deess:1,comp:2,norm:-18}};
function venhHTML(){return `<div class="row"><b class="grow">🎙 ${esc(t('ve.title'))}</b><select class="in sm" id="vepre" aria-label="${esc(t('ve.preset'))}">${Object.keys(VPRE).map(k=>`<option value="${k}">${esc(t('ve.p.'+k))}</option>`).join('')}</select></div><p class="small muted" style="margin:4px 0 8px">${esc(t('ve.d'))}</p>
  <div class="vegrid">${[['nr',0,1,.05],['hp',20,400,10],['pres',-6,10,.5],['warm',-6,6,.5],['deess',0,10,.5],['comp',1,8,.5],['norm',-24,-9,1]].map(([k,a,b,s])=>`<label class="f">${esc(t('ve.'+k))} <span class="mono" id="vev_${k}"></span><input type="range" data-ve="${k}" min="${a}" max="${b}" step="${s}"></label>`).join('')}<label class="row small"><input type="checkbox" id="vehum" checked> ${esc(t('ve.hum'))}</label></div>
  <div class="row"><button class="btn pri" id="vego">✨ ${esc(t('ve.go'))}</button><span class="small muted" id="vest"></span></div><div id="veout"></div>`}
function bindVenh(v,ev,w){const P=Object.assign({},VPRE.clear);const sync=()=>$$('[data-ve]',v).forEach(i=>{i.value=P[i.dataset.ve];$('#vev_'+i.dataset.ve,v).textContent=(+P[i.dataset.ve]).toFixed(i.step<1?2:0)});sync();
  $('#vepre',v).onchange=e=>{Object.assign(P,{lp:null,gate:0},VPRE[e.target.value]);sync()};$$('[data-ve]',v).forEach(i=>i.oninput=()=>{P[i.dataset.ve]=+i.value;$('#vev_'+i.dataset.ve,v).textContent=(+i.value).toFixed(i.step<1?2:0)});
  $('#vego',v).onclick=async()=>{const b=$('#vego',v),st=$('#vest',v);b.disabled=true;st.textContent=t('ve.working');try{const hum=$('#vehum',v).checked&&(w.aev||[]).find(e=>e.kind==='hum');const buf=await decodeAudio(ev.file,0);const out=await voiceEnhance(buf,{...P,hum:hum?hum.hum.base:0},p=>st.textContent=t('ve.working')+' '+Math.round(p*100)+'%');
    const wav=wavEncode(out);w.venh={wav,url:URL.createObjectURL(wav),P:{...P}};const o=$('#veout',v);o.innerHTML=`<div class="veab"><div><b class="small">${esc(t('ve.orig'))}</b><audio controls src="${evURL(ev)}"></audio></div><div><b class="small">${esc(t('ve.new'))}</b><audio controls src="${w.venh.url}"></audio></div></div><div class="row"><button class="btn sm gold" id="vesave">${icon('plus')} ${esc(t('ve.save'))}</button><button class="btn sm" id="vedl">${icon('dl')} WAV</button></div>`;
    $('#vedl',o).onclick=()=>download(baseName(ev.name)+'_voz_aprimorada.wav',wav,'audio/wav');$('#vesave',o).onclick=async()=>{const f=new File([wav],baseName(ev.name)+'_voz_aprimorada.wav',{type:'audio/wav',lastModified:Date.now()});await addFiles([f],{parent:ev.id,poff:0,layer:t('ve.layer',{p:$('#vepre',v).selectedOptions[0].textContent})});logC('c.venh',ev.name,JSON.stringify(P));toast(t('ve.saved'))};st.textContent=t('ve.done')}catch(e){console.error(e);st.textContent=t('ve.fail')}b.disabled=false}}
async function voiceEnhance(buf,P,prog){const sr=buf.sampleRate,n=buf.length,ch=buf.numberOfChannels;const x=new Float32Array(n);for(let c=0;c<ch;c++){const d=buf.getChannelData(c);for(let i=0;i<n;i++)x[i]+=d[i]/ch}
  /* 1. spectral subtraction (STFT 2048 / hop 512, Hann), noise profile from the quietest 10 % of frames */
  let y=x;if(P.nr>0){const N=2048,H=512,win=new Float32Array(N);for(let i=0;i<N;i++)win[i]=.5-.5*Math.cos(2*Math.PI*i/N);const nf=Math.max(1,Math.floor((n-N)/H)+1);const E=new Float32Array(nf);
    for(let f=0;f<nf;f++){let s=0;for(let i=0;i<N;i+=4)s+=x[f*H+i]*x[f*H+i];E[f]=s}const order=[...E.keys()].sort((a,b)=>E[a]-E[b]).slice(0,Math.max(3,Math.floor(nf*.1)));const noise=new Float32Array(N/2+1);const re=new Float32Array(N),im=new Float32Array(N);
    for(const f of order){for(let i=0;i<N;i++){re[i]=(x[f*H+i]||0)*win[i];im[i]=0}fft(re,im);for(let k=0;k<=N/2;k++)noise[k]+=Math.hypot(re[k],im[k])/order.length}
    y=new Float32Array(n);const norm=new Float32Array(n);const prevG=new Float32Array(N/2+1).fill(1);const a=1+P.nr*2.2,floor=.06+(1-P.nr)*.2;
    for(let f=0;f<nf;f++){const o=f*H;for(let i=0;i<N;i++){re[i]=(x[o+i]||0)*win[i];im[i]=0}fft(re,im);
      for(let k=0;k<=N/2;k++){const m=Math.hypot(re[k],im[k])+1e-12;let g=Math.max(floor,1-a*noise[k]/m);if(P.gate&&m<noise[k]*2)g*=1-P.gate*.8;g=.6*g+.4*prevG[k];prevG[k]=g;re[k]*=g;im[k]*=g;if(k&&k<N/2){re[N-k]=re[k];im[N-k]=-im[k]}}
      for(let i=0;i<N;i++)im[i]=-im[i];fft(re,im);for(let i=0;i<N;i++){const v=re[i]/N;if(o+i<n){y[o+i]+=v*win[i];norm[o+i]+=win[i]*win[i]}}if(prog&&f%200===0){prog(f/nf*.7);await new Promise(r=>setTimeout(r,0))}}
    for(let i=0;i<n;i++)if(norm[i]>1e-3)y[i]/=norm[i]}
  /* 2. filters and dynamics in an offline audio graph */
  const OC=window.OfflineAudioContext||window.webkitOfflineAudioContext;const ctx=new OC(1,n,sr);const b=ctx.createBuffer(1,n,sr);b.copyToChannel?b.copyToChannel(y,0):b.getChannelData(0).set(y);const src=ctx.createBufferSource();src.buffer=b;let node=src;
  const biq=(type,f,q,g)=>{const z=ctx.createBiquadFilter();z.type=type;z.frequency.value=f;if(q!=null)z.Q.value=q;if(g!=null)z.gain.value=g;node.connect(z);node=z};
  biq('highpass',P.hp||80,.707);if(P.lp)biq('lowpass',P.lp,.707);if(P.hum)for(const h of [1,2,3])biq('notch',P.hum*h,30);
  if(P.warm)biq('peaking',220,.9,P.warm);if(P.pres)biq('peaking',3200,1,P.pres);if(P.deess)biq('peaking',7000,2,-P.deess);
  const cmp=ctx.createDynamicsCompressor();cmp.threshold.value=-30+ (8-P.comp)*2;cmp.ratio.value=P.comp;cmp.knee.value=8;cmp.attack.value=.006;cmp.release.value=.18;node.connect(cmp);node=cmp;node.connect(ctx.destination);src.start();
  const out=await ctx.startRendering();prog&&prog(.95);
  /* 3. loudness normalisation (RMS of voiced frames → target), true-peak ceiling −1 dBFS */
  const d=out.getChannelData(0);let s=0,c2=0;const F=Math.round(sr*.4);for(let i=0;i+F<d.length;i+=F){let e=0;for(let j=i;j<i+F;j++)e+=d[j]*d[j];e/=F;if(e>1e-5){s+=e;c2++}}const rms=Math.sqrt(s/Math.max(1,c2))||1e-4;let g=Math.pow(10,(P.norm||-16)/20)/rms;
  let pk=0;for(let i=0;i<d.length;i++)pk=Math.max(pk,Math.abs(d[i]));if(pk*g>.89)g=.89/pk;for(let i=0;i<d.length;i++)d[i]*=g;prog&&prog(1);return out}
/* ---------- video: more event types, classified and indexable ---------- */
{const _vs=APPS.videolab.show;APPS.videolab.show=function(c,w,v){_vs.call(this,c,w,v);const r=w.res,el=$('#vlr',c);if(!el||!r)return;const ev=getEv(w.arg);const E=[];const D=r.diffs;
  r.cuts.forEach(x=>E.push({kind:'cut',t:x.t,cls:'edit',thumb:r.thumbs[x.i]}));r.frozen.forEach(f=>E.push({kind:'frozen',t:f[0],dur:f[1]-f[0],cls:'edit'}));
  const L=r.luma||[];let bs=-1;for(let i=0;i<L.length;i++){if(L[i]<14){if(bs<0)bs=i}else{if(bs>=0)E.push({kind:'black',t:D[bs].t,dur:D[i-1].t-D[bs].t+r.step,cls:'visual',thumb:r.thumbs[bs]});bs=-1}}if(bs>=0)E.push({kind:'black',t:D[bs].t,dur:r.d-D[bs].t,cls:'visual'});
  for(let i=1;i<L.length-1;i++)if(L[i]-L[i-1]>55&&L[i]-L[i+1]>40)E.push({kind:'flash',t:D[i].t,cls:'visual',thumb:r.thumbs[i]});
  const vals=D.slice(1).map(x=>x.d);const mu=vals.reduce((a,b)=>a+b,0)/Math.max(1,vals.length);let ms=-1;for(let i=1;i<D.length;i++){const hi=D[i].d>Math.max(6,mu*2)&&!r.cuts.some(cu=>cu.i===i);if(hi){if(ms<0)ms=i}else{if(ms>=0&&i-ms>=3)E.push({kind:'motion',t:D[ms].t,dur:D[i-1].t-D[ms].t,cls:'visual',thumb:r.thumbs[ms]});ms=-1}}
  E.sort((a,b)=>a.t-b.t);w.vev=E;const box=document.createElement('div');box.innerHTML=`<h4 class="h">${esc(t('me.vtitle'))}</h4>`+eventsTableHTML(ev,E,'vl')+`<div class="row" style="margin-top:6px"><button class="btn sm" id="vlaud">🔊 ${esc(t('me.vaudio'))}</button></div><div id="vlaudo"></div>`;el.appendChild(box);
  bindEventsTable(box,ev,E,tt=>{v.currentTime=tt},'vl');
  $('#vlaud',box).onclick=async()=>{const o=$('#vlaudo',box);o.innerHTML=`<p class="small muted">${esc(t('lz.working'))}</p>`;try{const buf=await decodeAudio(ev.file,16000);const ra=APPS.audiolab.analyze(buf);const AE=audioEvents(ev,ra);o.innerHTML=eventsTableHTML(ev,AE,'vla');bindEventsTable(o,ev,AE,tt=>{v.currentTime=tt;v.muted=false;v.play().catch(()=>{})},'vla')}catch(e){o.innerHTML=`<p class="small muted">${esc(t('ts.decodefail'))}</p>`}}}}
/* indexed media events become automatic markers and searchable */
{const _am=autoMarks;autoMarks=function(){const base=_am();return xc('am+m',()=>{const ex=[];const dis=new Set(S.mdis||[]);for(const [id,X] of Object.entries(S.labev||{})){const ev=getEv(id);if(!ev||!X)continue;for(const e of X.events){if(e.kind==='sil')continue;const mid='a:media:'+id+'|'+e.kind+'|'+e.t;ex.push({id:mid,rule:'media',kind:'note',sev:['disc','zero','cut','frozen','burst'].includes(e.kind)?'med':'info',ref:id+'|'+e.kind+'|'+e.t,evId:id,evName:ev.name,auto:true,cat:'auto',dismissed:dis.has(mid),label:fmtDur(e.t)+' · '+t('me.k.'+e.kind)+(e.info?' — '+e.info:''),text:t('me.c.'+(e.cls||MEV_CLASS[e.kind])),src:'media',mt:e.t})}}return [...base,...ex]})}}
BUS.on('labev',()=>{XREV++;refreshAll('tags')});
