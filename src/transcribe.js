/* ================= TRANSCRIBE — automatic transcription of audio and video, organised by context =================
   1. Always, offline: the speech is located (voice-activity detection), split into utterances, grouped into blocks
      separated by long pauses, and each utterance gets an estimated voice (pitch + timbre clustering).
   2. Text: the browser's on-device speech recognition (SpeechRecognition with processLocally) listens to the file and
      writes each utterance. If this browser has no on-device engine the user may allow the browser's online engine,
      or type over the segments (each one plays on its own). Nothing is sent anywhere without an explicit choice. */
IC.transcribe='<path d="M9 3h6v8a3 3 0 0 1-6 0z"/><path d="M5 10a7 7 0 0 0 14 0M12 17v4"/><path d="M15 21h-6"/>';
const TRS={job:null};
function trOf(evId){S.tr=S.tr||{};return S.tr[evId]||null}
const SR_CLS=()=>window.SpeechRecognition||window.webkitSpeechRecognition||null;
const SR_LANG={en:'en-US',pt:'pt-BR',fr:'fr-FR',it:'it-IT',pl:'pl-PL',de:'de-DE',es:'es-ES'};
async function srLocal(lang){const C=SR_CLS();if(!C)return 'none';if(typeof C.available!=='function')return 'cloud';try{return await C.available({langs:[SR_LANG[lang]],processLocally:true})}catch(e){try{return await C.available({langs:[SR_LANG[lang]],processLocally:true})}catch(x){return 'cloud'}}}
/* ---------- 1. segmentation ---------- */
async function trSegment(ev){const buf=await decodeAudio(ev.file,16000);const sr=buf.sampleRate,ch=buf.numberOfChannels,N=buf.length;const x=new Float32Array(N);
  for(let c=0;c<ch;c++){const d=buf.getChannelData(c);for(let i=0;i<N;i++)x[i]+=d[i]/ch}
  const F=Math.round(sr*.03),nf=Math.floor(N/F);const db=new Float32Array(nf);for(let f=0;f<nf;f++){let s=0;for(let i=f*F;i<(f+1)*F;i++)s+=x[i]*x[i];db[f]=10*Math.log10(s/F+1e-12)}
  const sorted=[...db].sort((a,b)=>a-b);const floor=sorted[Math.floor(nf*.15)]||-80,peak=sorted[Math.floor(nf*.98)]||-20;const thr=Math.max(floor+9,Math.min(peak-24,floor+(peak-floor)*.35));
  let segs=[],on=-1,hang=0;for(let f=0;f<nf;f++){if(db[f]>thr){if(on<0)on=f;hang=10}else if(on>=0&&--hang<=0){segs.push([on,f]);on=-1}}if(on>=0)segs.push([on,nf]);
  segs=segs.map(([a,b])=>[a*F/sr,b*F/sr]).filter(s=>s[1]-s[0]>=.25);const merged=[];for(const s of segs){const l=merged[merged.length-1];if(l&&s[0]-l[1]<.35)l[1]=s[1];else merged.push([...s])}
  if(!merged.length&&peak>-60){const D=N/sr;for(let t0=0;t0<D;t0+=8)merged.push([t0,Math.min(D,t0+8)])}
  const out=[];for(const [a,b] of merged){if(b-a<=14){out.push([a,b]);continue}let s0=a;while(b-s0>14){const fa=Math.floor((s0+6)/ (F/sr)),fb=Math.floor((s0+14)/(F/sr));let mi=fa,mv=1e9;for(let f=fa;f<fb&&f<nf;f++)if(db[f]<mv){mv=db[f];mi=f}const cut=mi*F/sr;out.push([s0,cut]);s0=cut}out.push([s0,b])}
  /* voice features: pitch (autocorrelation) and spectral centroid */
  const feats=out.map(([a,b])=>{const i0=Math.floor(a*sr),i1=Math.min(N,Math.floor(b*sr));const P=[];let cen=0,cn=0;
    for(let i=i0;i+640<i1;i+=1600){let best=0,bl=0,e0=0;for(let k=0;k<640;k++)e0+=x[i+k]*x[i+k];if(e0<1e-4)continue;for(let lag=40;lag<=266;lag++){let s=0;for(let k=0;k<640-lag;k+=2)s+=x[i+k]*x[i+k+lag];if(s>best){best=s;bl=lag}}if(best/e0>.3&&bl)P.push(sr/bl);
      let zc=0;for(let k=1;k<640;k++)if((x[i+k]>=0)!==(x[i+k-1]>=0))zc++;cen+=zc*sr/1280;cn++}
    P.sort((p,q)=>p-q);return [P.length?P[P.length>>1]:0,cn?cen/cn:0]});
  const spk=trCluster(feats);const segsOut=out.map(([a,b],i)=>({a:+a.toFixed(2),b:+b.toFixed(2),spk:spk[i],text:''}));
  return {segs:segsOut,dur:N/sr,engine:'vad',voices:Math.max(1,...spk.map(s=>s+1)),updated:Date.now()}}
function trCluster(F){const V=F.map((f,i)=>({f,i})).filter(o=>o.f[0]>0);if(V.length<4)return F.map(()=>0);const m=[0,1].map(j=>V.reduce((s,o)=>s+o.f[j],0)/V.length),sd=[0,1].map(j=>Math.sqrt(V.reduce((s,o)=>s+(o.f[j]-m[j])**2,0)/V.length)||1);
  const Z=V.map(o=>[(o.f[0]-m[0])/sd[0],(o.f[1]-m[1])/sd[1]*.5]);const run=k=>{let C=Z.slice(0,k).map(z=>[...z]);C=[Z.reduce((a,z)=>a[0]<z[0]?a:z),Z.reduce((a,z)=>a[0]>z[0]?a:z),Z[Z.length>>1]].slice(0,k).map(z=>[...z]);let lab=[];
    for(let it=0;it<25;it++){lab=Z.map(z=>{let b=0,bd=1e9;C.forEach((c,j)=>{const d=(z[0]-c[0])**2+(z[1]-c[1])**2;if(d<bd){bd=d;b=j}});return b});C=C.map((c,j)=>{const P=Z.filter((z,i)=>lab[i]===j);return P.length?[P.reduce((s,z)=>s+z[0],0)/P.length,P.reduce((s,z)=>s+z[1],0)/P.length]:c})}
    const W=Z.reduce((s,z,i)=>s+(z[0]-C[lab[i]][0])**2+(z[1]-C[lab[i]][1])**2,0);return {lab,W,C}};
  const r1=run(1),r2=run(2),r3=run(3);let best=r1;if(r2.W<r1.W*.45)best=r2;if(r3.W<r2.W*.6&&best===r2)best=r3;
  const order=[...new Set(best.lab)];const out=F.map(()=>0);V.forEach((o,i)=>{out[o.i]=order.indexOf(best.lab[i])});
  for(let i=0;i<F.length;i++)if(!(F[i][0]>0))out[i]=i?out[i-1]:0;return out}
/* blocks: groups of utterances separated by long pauses, labelled by the words that characterise them */
const TR_STOPALL=new Set(Object.values(TR_STOP).join(' ').split(' ').concat(['eu','ele','ela','você','vai','tá','né','então','aí','já','isso','aqui','foi','tem','ter','mais','muito','bem','sim','ok','um','uma']));
function trBlocks(T){const B=[];for(const s of T.segs){const l=B[B.length-1];if(!l||s.a-l.b>2.0)B.push({a:s.a,b:s.b,segs:[s]});else{l.b=s.b;l.segs.push(s)}}
  for(const b of B){const words=nrm(b.segs.map(s=>s.text).join(' ')).match(/[a-z0-9à-ÿ]{4,}/g)||[];const c={};words.forEach(w=>{if(!TR_STOPALL.has(w))c[w]=(c[w]||0)+1});b.kw=Object.entries(c).sort((x,y)=>y[1]-x[1]).slice(0,3).map(x=>x[0]);b.voices=[...new Set(b.segs.map(s=>s.spk))]}return B}
function spkName(T,i){return (T.names&&T.names[i])||t('ts.voice',{n:i+1})}
/* ---------- 2. recognition ---------- */
async function trRecognize(ev,lang,o={}){const C=SR_CLS();if(!C)throw new Error('nosr');const T=trOf(ev.id)||await trSegment(ev);S.tr[ev.id]=T;
  const buf=await decodeAudio(ev.file,0);const AC=window.AudioContext||window.webkitAudioContext;const ctx=new AC();if(ctx.state==='suspended')await ctx.resume();
  const src=ctx.createBufferSource();src.buffer=buf;const dest=ctx.createMediaStreamDestination();src.connect(dest);const track=dest.stream.getAudioTracks()[0];
  const rec=new C();rec.lang=SR_LANG[lang]||lang;rec.continuous=true;rec.interimResults=false;rec.maxAlternatives=1;if(o.local!==false)try{rec.processLocally=true}catch(e){}
  let t0=0,got=0,stopped=false;const job={ev,stop(){stopped=true;try{src.stop()}catch(e){}try{rec.stop()}catch(e){}ctx.close()},progress:()=>t0?Math.min(1,(ctx.currentTime-t0)/buf.duration):0};TRS.job=job;
  rec.onresult=e=>{for(let i=e.resultIndex;i<e.results.length;i++){const r=e.results[i];if(!r.isFinal)continue;const txt=r[0].transcript.trim();if(!txt)continue;got++;const te=ctx.currentTime-t0;
    let s=T.segs.filter(x=>x.a<=te+.6).pop()||T.segs[0];if(!s){s={a:Math.max(0,te-3),b:te,spk:0,text:''};T.segs.push(s)}s.text=(s.text?s.text+' ':'')+txt;s.conf=r[0].confidence||null;T.updated=Date.now();BUS.emit('tr')}};
  const done=new Promise((res,rej)=>{rec.onerror=e=>{if(e.error==='no-speech'||e.error==='aborted')return;rej(new Error(e.error||'sr'))};rec.onend=()=>res()});
  try{rec.start(track)}catch(e){ctx.close();throw new Error('notrack')}
  t0=ctx.currentTime;src.start();src.onended=()=>setTimeout(()=>{try{rec.stop()}catch(e){}},1500);
  try{await done}finally{TRS.job=null;try{ctx.close()}catch(e){}}
  T.engine=o.local===false?'cloud':'local';T.lang=lang;T.updated=Date.now();if(!stopped)logC('c.transcribe',ev.name,t('ts.log',{n:T.segs.filter(s=>s.text).length,e:t('ts.e.'+T.engine)}));saveCase();BUS.emit('tr');return got}
/* background: every audio/video gets its structure (segments, voices, blocks) automatically */
const TRQ={q:[],run:false,async push(ev){if(!['audio','video'].includes(ev.det&&ev.det.kind)||trOf(ev.id)||ev.size>300e6)return;this.q.push(ev);if(this.run)return;this.run=true;
  while(this.q.length){const e=this.q.shift();try{S.tr=S.tr||{};S.tr[e.id]=await trSegment(e);saveCase();BUS.emit('tr')}catch(x){}await new Promise(r=>setTimeout(r,50))}this.run=false}};
{const _p=AUTO.push.bind(AUTO);AUTO.push=function(ev){TRQ.push(ev);return _p(ev)}}
/* ---------- exports ---------- */
function fmtTC(s,sep=','){const h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return String(h).padStart(2,'0')+':'+String(m).padStart(2,'0')+':'+x.toFixed(3).padStart(6,'0').replace('.',sep)}
function trExport(ev,fmt){const T=trOf(ev.id);if(!T)return;const S2=T.segs.filter(s=>s.text||fmt==='json');const base=baseName(ev.name)+'_transcricao';
  if(fmt==='txt'){const B=trBlocks(T);download(base+'.txt',`${ev.name}\n${t('ts.engine')}: ${t('ts.e.'+(T.engine||'vad'))}${T.lang?' · '+LANG_NAMES[T.lang]:''}\n\n`+B.map((b,i)=>`== ${t('ts.block')} ${i+1} · ${fmtDur(b.a)}–${fmtDur(b.b)}${b.kw.length?' · '+b.kw.join(', '):''} ==\n`+b.segs.map(s=>`[${fmtDur(s.a)}] ${spkName(T,s.spk)}: ${s.text||'…'}`).join('\n')).join('\n\n'),'text/plain')}
  else if(fmt==='srt')download(base+'.srt',S2.map((s,i)=>`${i+1}\n${fmtTC(s.a)} --> ${fmtTC(s.b)}\n${spkName(T,s.spk)}: ${s.text}\n`).join('\n'),'text/plain');
  else if(fmt==='vtt')download(base+'.vtt','WEBVTT\n\n'+S2.map(s=>`${fmtTC(s.a,'.')} --> ${fmtTC(s.b,'.')}\n<v ${spkName(T,s.spk)}>${s.text}\n`).join('\n'),'text/vtt');
  else download(base+'.json',JSON.stringify({file:ev.name,sha256:ev.hashes&&ev.hashes.sha256,...T},null,1),'application/json')}
/* ---------- the tool ---------- */
APPS.transcribe={icon:'transcribe',w:1000,h:760,on:['change','lang','tr'],render(c,w){const E=S.evidence.filter(e=>e.R&&['audio','video'].includes(e.det.kind));
  if(!E.length){c.innerHTML=`<div class="empty"><b>${esc(t('ts.none'))}</b>${esc(t('ts.none2'))}</div>`+dropZone();return}
  const ev=getEv(w.arg)&&E.includes(getEv(w.arg))?getEv(w.arg):E[0];w.arg=ev.id;const T=trOf(ev.id);w.lang=w.lang||(T&&T.lang)||S.settings.lang;
  const B=T?trBlocks(T):[];const busy=TRS.job&&TRS.job.ev===ev;const q=nrm(w.q||'');const nTxt=T?T.segs.filter(s=>s.text).length:0;
  c.innerHTML=`<div class="row tshead"><select class="in grow" id="tsev" aria-label="${esc(t('col.name'))}">${E.map(e=>`<option value="${e.id}"${e===ev?' selected':''}>${esc(e.name)}${trOf(e.id)&&trOf(e.id).segs.some(s=>s.text)?' ✓':''}</option>`).join('')}</select>
    <select class="in" id="tslang" aria-label="${esc(t('ts.lang'))}">${LANGS.map(l=>`<option value="${l}"${l===w.lang?' selected':''}>${LANG_NAMES[l]}</option>`).join('')}</select>
    ${busy?`<button class="btn" id="tsstop">■ ${esc(t('ts.stop'))}</button>`:`<button class="btn pri" id="tsgo">${icon('transcribe')} ${esc(t(nTxt?'ts.again':'ts.go'))}</button>`}</div>
   <div class="ts-status small" id="tsst"></div>${busy?`<div class="prog"><i id="tsprog" style="width:0"></i></div>`:''}
   ${ev.det.kind==='video'?`<video id="tsplay" class="tsmedia" src="${evURL(ev)}" controls playsinline preload="metadata"></video>`:`<audio id="tsplay" class="tsmedia" src="${evURL(ev)}" controls preload="metadata"></audio>`}
   ${T?`<div class="row tsbar"><input class="in grow" id="tsq" placeholder="${esc(t('ts.find'))}" value="${esc(w.q||'')}"><span class="small muted">${esc(t('ts.summary',{s:T.segs.length,b:B.length,v:T.voices||1,t:nTxt}))}</span>
     <button class="btn sm" id="tstr">${esc(t('tr.short'))}</button><select class="in sm" id="tsexp" aria-label="${esc(t('ts.export'))}"><option value="">${esc(t('ts.export'))}…</option><option value="txt">TXT</option><option value="srt">SRT</option><option value="vtt">WebVTT</option><option value="json">JSON</option></select></div>
     <div class="tsvoices small">${Array.from({length:T.voices||1},(_,i)=>`<label class="tsv tsv${i%4}">● <input class="in" data-vn="${i}" value="${esc(spkName(T,i))}" aria-label="${esc(t('ts.voice',{n:i+1}))}"></label>`).join('')}<span class="muted">${esc(t('ts.voicehelp'))}</span></div>
     <div class="tsblocks">${B.map((b,bi)=>{const segs=b.segs.filter(s=>!q||nrm(s.text+' '+spkName(T,s.spk)).includes(q));if(!segs.length)return '';return `<section class="tsblk"><h4 class="h">${esc(t('ts.block'))} ${bi+1} <span class="small muted">${fmtDur(b.a)}–${fmtDur(b.b)} · ${b.voices.map(v=>esc(spkName(T,v))).join(', ')}${b.kw.length?' · '+b.kw.map(esc).join(', '):''}</span></h4>
       ${segs.map(s=>{const i=T.segs.indexOf(s);return `<div class="tsseg tsv${s.spk%4}" data-si="${i}"><button class="btn sm tsplay" data-play="${i}" aria-label="${esc(t('ts.play'))}">▶</button><span class="mono small tst">${fmtDur(s.a)}</span><b class="small tsn">${esc(spkName(T,s.spk))}</b><textarea class="in tstx" rows="1" data-tx="${i}" placeholder="${esc(t('ts.typeph'))}">${esc(s.text||'')}</textarea><button class="btn sm" data-tmark="${i}" title="${esc(t('tg2.tag'))}">☆</button></div>`}).join('')}</section>`}).join('')}</div>`
   :`<div class="empty"><b>${esc(t('ts.preparing'))}</b>${esc(t('ts.preparing2'))}</div>`}`;
  const st=$('#tsst',c);(async()=>{const a=await srLocal(w.lang);if(!st.isConnected)return;st.innerHTML=a==='available'?`✓ ${esc(t('ts.local'))}`:a==='downloadable'||a==='downloading'?`⤓ ${esc(t('ts.downloadable'))}`:a==='cloud'||a==='unavailable'?`<span class="sev-med">${esc(t('ts.onlyonline'))}</span>`:`<span class="sev-med">${esc(t('ts.noengine'))}</span>`;w.av=a})();
  $('#tsev',c).onchange=e=>{w.arg=e.target.value;w.q='';renderWin('transcribe')};$('#tslang',c).onchange=e=>{w.lang=e.target.value;renderWin('transcribe')};
  if(!T){trSegment(ev).then(r=>{S.tr=S.tr||{};S.tr[ev.id]=r;saveCase();renderWin('transcribe')}).catch(()=>{const s=$('#tsst',c);if(s)s.textContent=t('ts.decodefail')});return}
  const pl=$('#tsplay',c);let stopAt=null;pl.ontimeupdate=()=>{if(stopAt!=null&&pl.currentTime>=stopAt){pl.pause();stopAt=null}const i=T.segs.findIndex(s=>pl.currentTime>=s.a&&pl.currentTime<=s.b);$$('.tsseg',c).forEach(x=>x.classList.toggle('on',+x.dataset.si===i))};
  const playSeg=i=>{const s=T.segs[i];pl.currentTime=s.a;stopAt=s.b+.15;pl.play().catch(()=>{})};
  $$('[data-play]',c).forEach(b=>b.onclick=()=>playSeg(+b.dataset.play));
  $$('[data-tx]',c).forEach(x=>{const fit=()=>{x.style.height='auto';x.style.height=x.scrollHeight+'px'};fit();x.oninput=()=>{T.segs[+x.dataset.tx].text=x.value;T.updated=Date.now();T.engine=T.engine==='vad'?'manual':T.engine;saveCase();fit()};
    x.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();const n=$(`[data-tx="${+x.dataset.tx+1}"]`,c);if(n){n.focus();playSeg(+n.dataset.tx)}}else if(e.key==='Tab'&&e.altKey){e.preventDefault();playSeg(+x.dataset.tx)}};x.onfocus=()=>{if(w.autoplay!==false&&!x.value)playSeg(+x.dataset.tx)}});
  $$('[data-vn]',c).forEach(x=>x.onchange=()=>{T.names=T.names||{};T.names[+x.dataset.vn]=x.value.trim();saveCase();renderWin('transcribe')});
  $$('[data-tmark]',c).forEach(b=>b.onclick=()=>{const s=T.segs[+b.dataset.tmark];if(addTag({kind:'note',ref:'ts:'+ev.id+':'+s.a,evId:ev.id,evName:ev.name,label:fmtDur(s.a)+' · '+spkName(T,s.spk)+': '+(s.text||'…').slice(0,140),text:t('app.transcribe'),cat:'key'}))toast(t('tg2.tagged'))});
  const tq=$('#tsq',c);if(tq)tq.oninput=debounce(()=>{w.q=tq.value;renderWin('transcribe');const n=$('#tsq',c);n.focus();n.setSelectionRange(n.value.length,n.value.length)},250);
  $('#tsexp',c).onchange=e=>{if(e.target.value)trExport(ev,e.target.value);e.target.value=''};
  $('#tstr',c).onclick=()=>{const txt=T.segs.filter(s=>s.text).map(s=>spkName(T,s.spk)+': '+s.text).join('\n');openTranslate(txt||'',{onSave:(res,l)=>{(ev.obs=ev.obs||[]).push({ts:Date.now(),tool:t('app.transcribe'),text:t('ts.trans',{l:LANG_NAMES[l]})+'\n'+res,sev:'info'});saveCase();BUS.emit('change')}})};
  const go=$('#tsgo',c);if(go)go.onclick=async()=>{let local=true;if(w.av==='none'){toast(t('ts.noengine'));$$('[data-tx]',c)[0]&&$$('[data-tx]',c)[0].focus();return}
    if(w.av==='downloadable'||w.av==='downloading'){try{toast(t('ts.installing'));await SR_CLS().install({langs:[SR_LANG[w.lang]],processLocally:true})}catch(e){}}
    if(w.av==='cloud'||w.av==='unavailable'){if(!(await vConfirm(t('ts.cloudwarn'),t('app.transcribe'),t('ts.cloudok'))))return;local=false}
    if(T.segs.some(s=>s.text)&&!(await vConfirm(t('ts.replace'),t('app.transcribe'),t('ts.go'))))return;T.segs.forEach(s=>{s.text=''});
    const run=trRecognize(ev,w.lang,{local});setTimeout(()=>renderWin('transcribe'),50);const tick=setInterval(()=>{const p=$('#tsprog');if(p&&TRS.job)p.style.width=(TRS.job.progress()*100).toFixed(1)+'%';if(!TRS.job)clearInterval(tick)},500);
    try{const n=await run;toast(n?t('ts.done',{n}):t('ts.nothing'))}catch(e){console.error(e);toast(t(e.message==='notrack'?'ts.notrack':'ts.fail'))}clearInterval(tick);renderWin('transcribe')};
  const sp=$('#tsstop',c);if(sp)sp.onclick=()=>{TRS.job&&TRS.job.stop()}},
update(c,w,kind){if(kind==='tr'){const a=document.activeElement;if(a&&a.matches&&a.matches('.tstx'))return;}renderWin('transcribe')}};
BUS.on('tr',()=>refreshAll('tr'));
MENU_GROUPS[1][1].splice(MENU_GROUPS[1][1].indexOf('videolab')+1,0,'transcribe');DESK.push('transcribe');
DROP_TO.transcribe=(w,ids)=>{const i=ids.find(x=>['audio','video'].includes((getEv(x).det||{}).kind));if(i)w.arg=i};HELP_MAP.transcribe='transcribe';HELP_MAP.vault='vault';HELP_MAP.settings='access';
/* report section */
function reportTr(o,E,T,N,e8){if(!o.tr||!S.tr)return '';const L=E.filter(e=>S.tr[e.id]&&S.tr[e.id].segs.some(s=>s.text));if(!L.length)return '';let h=`<h2>${N()}. ${e8(T('ts.section'))}</h2><p class="muted">${e8(T('ts.sectionintro'))}</p>`;
  for(const ev of L){const X=S.tr[ev.id];const B=trBlocks(X);h+=`<h3>E${E.indexOf(ev)+1} ${e8(ev.name)}</h3><p class="muted">${e8(T('ts.engine'))}: ${e8(T('ts.e.'+(X.engine||'vad')))}${X.lang?' · '+e8(LANG_NAMES[X.lang]):''}</p>`+B.map((b,i)=>`<h4>${e8(T('ts.block'))} ${i+1} · ${fmtDur(b.a)}–${fmtDur(b.b)}${b.kw.length?' · '+e8(b.kw.join(', ')):''}</h4><table><tbody>${b.segs.filter(s=>s.text).map(s=>`<tr><td class="mono" style="width:70px">${fmtDur(s.a)}</td><td style="width:110px"><b>${e8(spkName(X,s.spk))}</b></td><td>${e8(s.text)}</td></tr>`).join('')}</tbody></table>`).join('')}return h}
