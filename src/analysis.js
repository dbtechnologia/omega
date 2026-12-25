/* ================= ANALYSIS ENGINE ================= */
const FINDINGS={sun_night:'med',sun_dark:'low',sun_ok:'info',psd_layers:'info',psd_hidden:'med',layer_of:'info',ext_mismatch:'high',mod_before_create:'high',thumb_diff:'high',pdf_sig_after:'high',pdf_active:'high',off_macro:'high',off_tpl:'high',mail_auth:'high',bidi:'high',ai_gen:'high',
  trailing:'med',edit_sw:'med',exif_mod_diff:'med',future:'med',xmp_hist:'med',dims_diff:'med',pdf_incr:'med',pdf_dates_diff:'med',off_extlink:'med',media_elst:'med',audio_disc:'med',hidden_chars:'med',homoglyph:'med',mail_reply:'med',mail_hops:'med',crc_err:'med',clone:'med',frozen:'med',fs_before:'med',
  no_meta:'low',adobe_marks:'low',media_zero:'low',audio_clip:'low',mixed_eol:'low',
  proc_sw:'info',src_channel:'info',gps:'info',jpeg_q:'info',pdf_conv:'info',pdf_sig:'info',pdf_enc:'info',off_lastby:'info',off_track:'info',off_comments:'info',off_edit:'info',scene:'info',hash_dup:'info',chat_link:'info',emb_media:'info',c2pa:'info',lab_obs:'info',watch_hit:'med',hash_bad:'high',hash_good:'info',carved_from:'info',url_risk:'high',mail_risk:'med',web_pwform:'high',web_obf:'med',web_iframe:'med',web_refresh:'med',har_http:'low',web_saved:'info',web_trackers:'info',har_summary:'info',vcf_contacts:'info',ics_events:'info'};
const SEV_ORDER={high:0,med:1,low:2,info:3};
const KINDS=['create','modify','capture','meta','print','sign','comment','revision','comm','gps','fs','content','case'];
const KCOL={fs:'#8a8f98',create:'#6fae7a',modify:'#e08a3c',capture:'#c9a55c',meta:'#9b87c9',print:'#5fa8b3',sign:'#f0d58a',comment:'#6d93c6',revision:'#cf6d90',comm:'#4fb3a0',content:'#9c8f84',case:'#b07fd1',gps:'#e07b5f'};
const ROLES=['domain','url','contact','author','lastmod','owner','device','serial','software','host','company','signer','annotator','reviser','commenter','participant','sender','recipient','replyto','email','phone','ip','account','printer','uid'];
async function bitmap(blob){try{return await createImageBitmap(blob,{imageOrientation:'none'})}catch(e){try{return await createImageBitmap(blob)}catch(x){return null}}}
function lumGrid(img,sx,sy,sw,sh,S){const c=document.createElement('canvas');c.width=S;c.height=S;const x=c.getContext('2d');x.drawImage(img,sx,sy,sw,sh,0,0,S,S);const d=x.getImageData(0,0,S,S).data;const o=new Float32Array(S*S);let m=0;for(let i=0;i<S*S;i++){o[i]=d[i*4]*.299+d[i*4+1]*.587+d[i*4+2]*.114;m+=o[i]}m/=S*S;for(let i=0;i<S*S;i++)o[i]-=m;return o}
function thumbDiff(main,th){
  const c=document.createElement('canvas');c.width=th.width;c.height=th.height;const x=c.getContext('2d');x.drawImage(th,0,0);const d=x.getImageData(0,0,th.width,th.height).data;
  const row=y=>{let s=0;for(let i=0;i<th.width;i++){const p=(y*th.width+i)*4;s+=d[p]+d[p+1]+d[p+2]}return s/(3*th.width)};
  const col=xx=>{let s=0;for(let i=0;i<th.height;i++){const p=(i*th.width+xx)*4;s+=d[p]+d[p+1]+d[p+2]}return s/(3*th.height)};
  let t0=0,b0=th.height-1,l0=0,r0=th.width-1;while(t0<b0&&row(t0)<10)t0++;while(b0>t0&&row(b0)<10)b0--;while(l0<r0&&col(l0)<10)l0++;while(r0>l0&&col(r0)<10)r0--;
  const tw=r0-l0+1,thh=b0-t0+1;if(tw<8||thh<8)return 0;
  const a1=main.width/main.height,a2=tw/thh;if(Math.abs(a1-a2)/a1>0.07&&Math.abs(1/a1-a2)/a2>0.07)return 99;
  const S=48;const A=lumGrid(main,0,0,main.width,main.height,S),B=lumGrid(th,l0,t0,tw,thh,S);
  let best=1e9;let cur=A;
  for(let r=0;r<4;r++){let mx=0;for(let cy=0;cy<S;cy+=8)for(let cx=0;cx<S;cx+=8){let s=0;for(let y=cy;y<cy+8;y++)for(let x2=cx;x2<cx+8;x2++){const i=y*S+x2;s+=Math.abs(cur[i]-B[i])}mx=Math.max(mx,s/64)}best=Math.min(best,mx);const n=new Float32Array(S*S);for(let y=0;y<S;y++)for(let xx=0;xx<S;xx++)n[xx*S+(S-1-y)]=cur[y*S+xx];cur=n}
  return best;
}
async function imageChecks(ev,R){
  const b=await bitmap(ev.file);if(!b)return;ev.natural={w:b.width,h:b.height};
  const ed=R.exifDims;if(ed&&ed.w>0&&!((ed.w===b.width&&ed.h===b.height)||(ed.w===b.height&&ed.h===b.width)))addF(R,'med','dims_diff',{a:ed.w+'×'+ed.h,b:b.width+'×'+b.height});
  if(R.thumb&&R.thumb.length>300&&R.thumb[0]===0xFF){const blob=new Blob([R.thumb],{type:'image/jpeg'});const tb=await bitmap(blob);
    if(tb){ev.thumbURL=URL.createObjectURL(blob);const d=thumbDiff(b,tb);put(R,'EXIF · '+t('g.thumb'),t('g.thumbcmp'),(d>=99?t('g.aspect'):d.toFixed(1)+' / 255'));if(d>20)addF(R,'high','thumb_diff',{pct:d>=99?t('g.aspect'):Math.round(d)+'/255'});tb.close&&tb.close()}}
  b.close&&b.close();
}
const PARSE={psd:pPSD,jpeg:pJPEG,png:pPNG,gif:pGIF,webp:pWebP,bmp:pBMP,tiff:(u,R)=>{const ex=parseTIFF(u,0);if(ex){applyExif(R,ex);if(ex.thumb)R.thumb=ex.thumb}scanXMP(u,R)},heic:pMP4,
  mp4:pMP4,mkv:pMKV,avi:pAVI,wav:pWAV,mp3:pMP3,flac:pFLAC,ogg:pOGG,aiff:pAIFF,pdf:pPDF,docx:pZIP,xlsx:pZIP,pptx:pZIP,odf:pZIP,zip:pZIP,ole:pOLE,rtf:pText,text:pText,eml:pText};
async function analyzeEvidence(ev){
  ev.status='run';BUS.emit('change');
  try{
    const buf=await ev.file.arrayBuffer();const u8=new Uint8Array(buf);
    ev.det=detectType(u8,ev.name);
    if(!ev.hashes)ev.hashes={md5:md5(u8),sha1:await sha('SHA-1',buf),sha256:await sha('SHA-256',buf),crc32:crc32(u8).toString(16).padStart(8,'0')};
    const R=newR(),G=t('g.file');
    put(R,G,t('g.name'),ev.name);put(R,G,t('g.size'),fmtSize(ev.size)+' ('+ev.size.toLocaleString()+' bytes)');put(R,G,t('g.mime'),ev.file.type||'—');put(R,G,t('g.detected'),ev.det.label+' · '+ev.det.mime);
    put(R,G,t('g.fsdate'),fmtDate(ev.file.lastModified));put(R,G,t('g.entropy'),entropy(u8,0,Math.min(u8.length,16e6)).toFixed(3)+' bits/byte');
    addEv(R,'fs',{ms:ev.file.lastModified,floating:false},'e.fs_mod',t('g.fs'),{conf:'medium'});
    nameInfo(ev.name,R);
    const fn=PARSE[ev.det.fmt];
    if(fn){try{await fn(u8,R,ev.det)}catch(e){console.warn(e);put(R,G,t('g.parseerr'),String(e&&e.message||e))}}
    if(!R.xmp&&!['text','eml','pdf','mp4','heic','tiff','jpeg','png'].includes(ev.det.fmt)&&u8.length<60e6)scanXMP(u8,R);
    if(ev.det.kind==='image')await imageChecks(ev,R);
    finalize(ev,R);ev.R=R;ev.status='done';ev.err=null;
  }catch(e){console.error(e);ev.status='error';ev.err=String(e&&e.message||e);ev.R=ev.R||newR();if(!ev.det)ev.det={fmt:'bin',kind:'other',label:'?',mime:'?'}}
}
function finalize(ev,R){
  const now=Date.now();try{evidenceIndicatorChecks(ev,R)}catch(e){console.warn(e)}
  const fut=R.events.filter(e=>!['content','comm','case'].includes(e.kind)&&e.ts>now+86400000);if(fut.length)addF(R,'med','future',{date:fmtDate(fut[0].ts)});
  const ext=ev.name.includes('.')?ev.name.split('.').pop().toLowerCase():'';const f=ev.det.fmt;
  if(ext){const own=f==='text'||f==='eml'?EXT_OK.text.concat(EXT_OK.eml):(EXT_OK[f]||[]);const known=Object.entries(EXT_OK).some(([k,v])=>k!==f&&v.includes(ext));
    if(!own.includes(ext)&&(known||(EXT_OK[f]&&f!=='text'&&f!=='eml'))&&!(f==='bin'&&!known))addF(R,'high','ext_mismatch',{ext:'.'+ext,fmt:ev.det.label})}
  const intl=R.events.filter(e=>e.kind==='create'||e.kind==='capture');
  if(intl.length){const first=Math.min(...intl.map(e=>e.ts));if(ev.file.lastModified<first-1.2*86400000)addF(R,'med','fs_before',{a:fmtDate(ev.file.lastModified),b:fmtDate(first)})}
  if(['image','audio','video','pdf','document'].includes(ev.det.kind)&&!R.events.some(e=>e.kind!=='fs')&&!R.ids.length)addF(R,'low','no_meta',{});
  R.events.sort((a,b)=>a.ts-b.ts);
}
function allFindings(ev){
  if(!ev.R)return [];
  const extra=[];const wh=watchHits(ev);if(wh.length)extra.push({sev:'med',key:'watch_hit',p:{terms:wh.map(x=>x.w+' ('+x.n+')').join(', ')}});const hm=hashMatch(ev);if(hm)extra.push({sev:hm.kind==='bad'?'high':'info',key:hm.kind==='bad'?'hash_bad':'hash_good',p:{label:hm.label}});if(ev.parent){const p=getEv(ev.parent);if(ev.layer)extra.push({sev:'info',key:'layer_of',p:{name:p?p.name:'?',layer:ev.layer}});else extra.push({sev:'info',key:'carved_from',p:{name:p?p.name:'?',off:'0x'+(ev.poff||0).toString(16)}})}
  return [...extra,...ev.R.findings,...(ev.cross||[]),...(ev.obs||[]).map(o=>({sev:o.sev,key:'lab_obs',p:{text:o.text,tool:o.tool}}))].sort((a,b)=>SEV_ORDER[a.sev]-SEV_ORDER[b.sev]);
}
function scoreOf(F){let s=100;for(const f of F)s-=f.sev==='high'?30:f.sev==='med'?12:f.sev==='low'?4:0;return clamp(s,0,100)}
const verdictOf=s=>s>=80?'ok':s>=50?'some':'strong';
const VCLS={ok:'sev-ok',some:'sev-med',strong:'sev-high'};
function evScore(ev){return scoreOf(allFindings(ev))}
function crossCheck(){
  const E=S.evidence.filter(e=>e.R);E.forEach(e=>e.cross=[]);
  const by={};E.forEach(e=>{if(e.hashes&&e.hashes.sha256)(by[e.hashes.sha256]=by[e.hashes.sha256]||[]).push(e)});
  Object.values(by).forEach(g=>{if(g.length>1)g.forEach(e=>e.cross.push({sev:'info',key:'hash_dup',p:{name:g.filter(x=>x!==e).map(x=>x.name).join(', ')}}))});
  E.forEach(c=>{if(!c.R.attach||!c.R.attach.length)return;const A=c.R.attach.map(a=>a.toLowerCase());
    E.forEach(o=>{if(o===c)return;if(A.includes(o.name.toLowerCase())){o.cross.push({sev:'info',key:'chat_link',p:{name:o.name,chat:c.name}});c.cross.push({sev:'info',key:'chat_link',p:{name:o.name,chat:c.name}})}})});
}
function allEvents(opts={}){
  const out=[];
  for(const ev of S.evidence){if(!ev.R)continue;for(const e of ev.R.events)out.push({...e,ev});
    out.push({kind:'case',ts:ev.added,label:'e.added',src:t('app.custody'),detail:'SHA-256 '+(ev.hashes?ev.hashes.sha256.slice(0,16)+'…':''),floating:false,conf:'high',ev});
    (ev.obs||[]).forEach(o=>out.push({kind:'case',ts:o.ts,label:'e.observ',src:o.tool,detail:o.text,floating:false,conf:'high',ev}))}
  return out.sort((a,b)=>a.ts-b.ts);
}
function evLabel(e,L){return tl(L||S.settings.lang,e.label,e.lp)}
function sharedIds(){
  const m={};
  for(const ev of S.evidence){if(!ev.R)continue;for(const i of ev.R.ids){if(i.role==='uid')continue;const k=i.value.toLowerCase().replace(/\s+/g,' ');const x=m[k]||(m[k]={value:i.value,roles:new Set(),evs:new Set()});x.roles.add(i.role);x.evs.add(ev)}}
  const pri=r=>['author','lastmod','owner','signer','sender','participant','email','phone','device','serial','ip','account'].includes(r)?0:1;
  return Object.values(m).filter(x=>x.evs.size>1).sort((a,b)=>Math.min(...[...a.roles].map(pri))-Math.min(...[...b.roles].map(pri))||b.evs.size-a.evs.size);
}
function haversine(a,b){const R=6371008.8,r=Math.PI/180;const dl=(b.lat-a.lat)*r,dn=(b.lon-a.lon)*r;const h=Math.sin(dl/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin(dn/2)**2;return 2*R*Math.asin(Math.min(1,Math.sqrt(h)))}
function fmtDist(m){return m<1000?Math.round(m)+' m':(m/1000).toFixed(m<10000?2:1)+' km'}
function allLocs(){const out=[];for(const ev of S.evidence){if(!ev.R)continue;for(const l of ev.R.locs)out.push({...l,ev})}return out}
function nearLocs(maxM=250){const L=allLocs(),out=[];for(let i=0;i<L.length;i++)for(let j=i+1;j<L.length;j++){if(L[i].ev===L[j].ev)continue;const d=haversine(L[i],L[j]);if(d<=maxM)out.push({a:L[i],b:L[j],d})}return out.sort((a,b)=>a.d-b.d)}
function timeClusters(min){
  const win=(min||S.settings.ctxMin||10)*60000;const ev=allEvents().filter(e=>!['fs','content','case'].includes(e.kind));const out=[];let i=0;
  while(i<ev.length){let j=i;while(j+1<ev.length&&ev[j+1].ts-ev[j].ts<=win)j++;const grp=ev.slice(i,j+1);const files=new Set(grp.map(e=>e.ev));if(files.size>1)out.push({a:grp[0].ts,b:grp[grp.length-1].ts,events:grp,files});i=j+1}
  return out.sort((a,b)=>b.files.size-a.files.size||b.events.length-a.events.length);
}
function conclude(ev,L){
  L=L||S.settings.lang;const T=(k,p)=>tl(L,k,p);const R=ev.R;if(!R)return [];const out=[];
  out.push(T('cc.fmt',{fmt:ev.det.label,size:fmtSize(ev.size)}));
  const dev=[...new Set(R.ids.filter(i=>i.role==='device'&&!i.src.startsWith('⊂')).map(i=>i.value))];if(dev.length)out.push(T('cc.device',{v:dev.join('; ')}));
  const sw=[...new Set(R.ids.filter(i=>i.role==='software'&&!i.src.startsWith('⊂')).map(i=>i.value))];if(sw.length)out.push(T('cc.sw',{v:sw.slice(0,4).join('; ')}));
  const ch=R.findings.find(f=>f.key==='src_channel');if(ch)out.push(T('cc.channel',{v:ch.p.ch}));
  const ie=R.events.filter(e=>!['fs','content'].includes(e.kind));
  if(ie.length){const a=ie[0],b=ie[ie.length-1];out.push(T(ie.length>1?'cc.dates':'cc.date1',{a:fmtDate(a.ts),al:evLabel(a,L),b:fmtDate(b.ts),bl:evLabel(b,L),n:ie.length}))}else out.push(T('cc.nodates',{d:fmtDate(ev.file.lastModified)}));
  if(ie.some(e=>e.floating))out.push(T('cc.floating'));
  const ppl=R.ids.filter(i=>!['software','device','uid','host'].includes(i.role));
  out.push(ppl.length?T('cc.ids',{v:ppl.slice(0,8).map(i=>i.value+' ('+T('role.'+i.role)+')').join('; ')+(ppl.length>8?' …':'')}):T('cc.noids'));
  if(R.locs.length)out.push(T('cc.locs',{n:R.locs.length,lat:R.locs[0].lat.toFixed(5),lon:R.locs[0].lon.toFixed(5)}));
  const F=allFindings(ev),rel=F.filter(f=>f.sev!=='info'),sc=scoreOf(F);
  out.push(T('v.'+verdictOf(sc)+'.c',{s:sc,n:rel.length,top:rel.length?tl(L,'f.'+rel[0].key,rel[0].p):''}));
  return out;
}
function caseSummary(L){
  L=L||S.settings.lang;const T=(k,p)=>tl(L,k,p);const E=S.evidence.filter(e=>e.R);if(!E.length)return '';
  const v={ok:0,some:0,strong:0};E.forEach(e=>v[verdictOf(evScore(e))]++);
  const ev=allEvents().filter(e=>!['fs','content','case'].includes(e.kind));
  const span=ev.length?T('cc.span',{a:fmtDate(ev[0].ts),b:fmtDate(ev[ev.length-1].ts)}):T('cc.nospan');
  return T('cc.case',{n:E.length,ok:v.ok,some:v.some,strong:v.strong})+' '+span+' '+T('cc.corr',{ids:sharedIds().length,cl:timeClusters().length,loc:nearLocs().length})+' '+T('cc.targets',{n:collectIndicators().length,t:S.targets.length,h:S.targets.filter(x=>targetScore(analyzeTarget(x.type,x.value))<50).length});
}
