/* ================= SENSITIVE — personal and secret data detection, masking, and automatic image interpretation =================
   Detects (validated where a check digit exists): CPF, CNPJ, payment cards (Luhn), IBAN, e-mail, phone, IP, credentials,
   API keys / tokens, private keys and crypto wallets — in file text, Lens readings, OCR of images and transcripts. */
const SENS_RX=[
 ['cpf',/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g,v=>cpfOK(v)],
 ['cnpj',/\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b/g,v=>cnpjOK(v)],
 ['card',/\b(?:\d[ -]?){13,19}\b/g,v=>{const d=v.replace(/\D/g,'');return d.length>=13&&d.length<=19&&/^[2-6]/.test(d)&&luhn(d)}],
 ['iban',/\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){3,7}\s?[A-Z0-9]{1,4}\b/g,v=>ibanOK(v)],
 ['email',/[\w.+\-]+@[\w\-]+(?:\.[\w\-]+)+/g,()=>true],
 ['phone',/(?:\+?55\s?)?\(?\b[1-9]{2}\)?\s?9?\d{4}[-\s]?\d{4}\b/g,v=>v.replace(/\D/g,'').length>=10],
 ['ip',/\b(?:25[0-5]|2[0-4]\d|1?\d?\d)(?:\.(?:25[0-5]|2[0-4]\d|1?\d?\d)){3}\b/g,v=>!/^(0|255)\./.test(v)],
 ['cred',/\b(?:senha|password|passwd|pwd|pin|login|usu[aá]rio|user(?:name)?)\s*[:=]\s*\S{3,}/gi,()=>true],
 ['key',/\b(?:AKIA[0-9A-Z]{16}|sk_(?:live|test)_[0-9a-zA-Z]{16,}|ghp_[0-9A-Za-z]{36}|xox[baprs]-[0-9A-Za-z-]{10,}|AIza[0-9A-Za-z\-_]{35}|eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,})\b/g,()=>true],
 ['pkey',/-----BEGIN (?:RSA |EC |OPENSSH |PGP )?PRIVATE KEY-----/g,()=>true],
 ['wallet',/\b(?:bc1[ac-hj-np-z02-9]{25,59}|[13][a-km-zA-HJ-NP-Z1-9]{25,34}|0x[a-fA-F0-9]{40})\b/g,v=>!/^0x0{40}$/.test(v)]];
const SENS_SEV={cpf:'high',cnpj:'med',card:'high',iban:'high',email:'low',phone:'low',ip:'low',cred:'high',key:'high',pkey:'high',wallet:'med'};
function cpfOK(v){const d=v.replace(/\D/g,'');if(d.length!==11||/^(\d)\1+$/.test(d))return false;const c=k=>{let s=0;for(let i=0;i<k;i++)s+=+d[i]*(k+1-i);const r=s*10%11;return r===10?0:r};return c(9)===+d[9]&&c(10)===+d[10]}
function cnpjOK(v){const d=v.replace(/\D/g,'');if(d.length!==14||/^(\d)\1+$/.test(d))return false;const c=k=>{const w=k===12?[5,4,3,2,9,8,7,6,5,4,3,2]:[6,5,4,3,2,9,8,7,6,5,4,3,2];let s=0;for(let i=0;i<k;i++)s+=+d[i]*w[i];const r=s%11;return r<2?0:11-r};return c(12)===+d[12]&&c(13)===+d[13]}
function luhn(d){let s=0,alt=false;for(let i=d.length-1;i>=0;i--){let n=+d[i];if(alt){n*=2;if(n>9)n-=9}s+=n;alt=!alt}return s%10===0}
function ibanOK(v){const s=v.replace(/\s/g,'');if(s.length<15||s.length>34)return false;const r=(s.slice(4)+s.slice(0,4)).replace(/[A-Z]/g,c=>c.charCodeAt(0)-55);let m=0;for(const ch of r)m=(m*10+ +ch)%97;return m===1}
function maskVal(type,v){const s=String(v);if(type==='email'){const [a,b]=s.split('@');return a.slice(0,2)+'•••@'+b}if(type==='cred')return s.replace(/([:=]\s*)\S+/,'$1••••••');if(['key','pkey','wallet'].includes(type))return s.slice(0,6)+'…'+'•'.repeat(6);const d=s.replace(/\S/g,'•');return s.slice(0,3)+d.slice(3,-2)+s.slice(-2)}
function sensitiveScan(text,lim=200){const out=[];if(!text)return out;const seen=new Set();const T=String(text).slice(0,2e6);
  for(const [type,re,ok] of SENS_RX){re.lastIndex=0;let m;while((m=re.exec(T))&&out.length<lim){const v=m[0].trim();const k=type+'|'+v;if(seen.has(k)||!ok(v))continue;if(type==='phone'&&seen.has('cpf|'+v))continue;seen.add(k);out.push({type,value:v,masked:maskVal(type,v),at:m.index,sev:SENS_SEV[type]})}}
  return out}
function evSensitive(ev){return xc('sens:'+ev.id,()=>{const parts=[ev.R&&ev.R.text||'',...((S.lens&&S.lens[ev.id])||[]).map(a=>a.text||''),...(((S.tr||{})[ev.id]||{segs:[]}).segs.map(s=>s.text||'')),ev.notes||''];return sensitiveScan(parts.join('\n'))})}
function maskSensitiveText(s){let out=String(s);for(const [type,re,ok] of SENS_RX){re.lastIndex=0;out=out.replace(re,v=>ok(v.trim())?maskVal(type,v):v)}return out}
/* automatic markers and cross-references for sensitive data */
{const _am=autoMarks;autoMarks=function(){const base=_am();return xc('am+s',()=>{const extra=[];const dis=new Set(S.mdis||[]);for(const ev of S.evidence){if(!ev.R)continue;const L=evSensitive(ev);if(!L.length)continue;const by={};L.forEach(x=>{(by[x.type]=by[x.type]||[]).push(x)});
    for(const [type,arr] of Object.entries(by)){const id='a:sens:'+ev.id+'|'+type;extra.push({id,rule:'sens',kind:'finding',sev:SENS_SEV[type],ref:ev.id+'|sens|'+type,evId:ev.id,evName:ev.name,auto:true,cat:'auto',dismissed:dis.has(id),label:t('sd.found',{t:t('sd.t.'+type),n:arr.length}),text:arr.slice(0,4).map(x=>x.masked).join(' · '),src:'inspector'})}}
    return [...base,...extra]})}}
{const _xi=xindex;xindex=function(){const K=_xi();return xc('xi+s',()=>{for(const ev of S.evidence){if(!ev.R)continue;for(const x of evSensitive(ev)){if(!['cpf','cnpj','card','iban','wallet','key'].includes(x.type))continue;const key='sens:'+x.type+':'+x.value.replace(/\W/g,'');let n=K.get(key);if(!n)K.set(key,n={key,type:x.type,label:x.masked,refs:[]});if(!n.refs.some(r=>r.k==='ev'&&r.id===ev.id))n.refs.push({k:'ev',id:ev.id,why:x.type})}}return K})}}
/* Inspector: a “Sensitive data” card on the summary tab */
{const _ir=APPS.inspector.render;APPS.inspector.render=function(c,w){_ir.call(this,c,w);const ev=getEv(w.arg);if(!ev||!ev.R||w.tab!=='sum')return;const L=evSensitive(ev);if(!L.length)return;
  const box=document.createElement('div');box.className='card senscard';box.innerHTML=`<div class="row"><b class="grow">🔒 ${esc(t('sd.title'))} (${L.length})</b><button class="btn sm" id="sdshow">${esc(t(w.sdShow?'sd.hide':'sd.show'))}</button></div><p class="small muted" style="margin:4px 0">${esc(t('sd.note'))}</p><div class="chips">${L.slice(0,40).map(x=>`<span class="chip sev-${x.sev}" title="${esc(t('sd.t.'+x.type))}">${esc(t('sd.t.'+x.type))}: <span class="mono">${esc(w.sdShow?x.value:x.masked)}</span></span>`).join('')}</div>`;
  const anchor=c.querySelector('.tabs');anchor?anchor.insertAdjacentElement('afterend',box):c.appendChild(box);$('#sdshow',box).onclick=()=>{w.sdShow=!w.sdShow;if(w.sdShow)logC('c.sensview',ev.name,L.length+' item(s)');renderWin('inspector')}}}
/* --- automatic image interpretation (Image lab) --- */
async function imgCanvasOf(ev,max=1600){const im=new Image();im.decoding='async';im.src=evURL(ev);await im.decode();const sc=Math.min(1,max/Math.max(im.naturalWidth,im.naturalHeight));const c=mkCanvas(Math.round(im.naturalWidth*sc),Math.round(im.naturalHeight*sc));ctx2(c).drawImage(im,0,0,c.width,c.height);return {c,w:im.naturalWidth,h:im.naturalHeight}}
const SCREEN_W=new Set([640,720,750,768,800,828,1024,1080,1125,1170,1179,1242,1280,1284,1290,1366,1440,1536,1600,1920,2048,2160,2532,2560,2688,2778,2796,3840]);
async function imageInterpret(ev){return xc('img:'+ev.id,()=>null)||(XC['img:'+ev.id]={r:XREV,v:await (async()=>{const g=ev.R.groups||{};const flat=Object.values(g).map(o=>Object.entries(o).map(([k,v])=>k+': '+v).join('\n')).join('\n');
  const make=(flat.match(/(?:Make|Fabricante)[^:\n]*:\s*([^\n]+)/i)||[])[1],model=(flat.match(/(?:Model|Modelo)[^:\n]*:\s*([^\n]+)/i)||[])[1];const {c,w,h}=await imgCanvasOf(ev,PERF.tier==='low'?1000:1600);
  const out={w,h,mp:(w*h/1e6).toFixed(1),kind:'photo',notes:[],text:'',faces:0,codes:[],colors:dominantColors(c,5),sens:[]};
  if(!make&&!model&&(SCREEN_W.has(w)||SCREEN_W.has(h))&&/png|webp/.test(ev.det.fmt))out.kind='screenshot';else if(make||model)out.kind='camera';else if(ev.det.fmt==='png'&&w*h<400000)out.kind='graphic';
  out.camera=[make,model].filter(Boolean).join(' ').trim();
  try{const f=await detectFaces(c);out.faces=(f.faces||f||[]).length||0}catch(e){}try{const q=await detectCodes(c);out.codes=(q.codes||[]).map(x=>x.text||x.rawValue||x.value).filter(Boolean)}catch(e){}
  try{const R=findTextRegions(c).slice(0,PERF.tier==='low'?4:10);const txt=[];for(const r of R){const cr=cropCanvas(c,r.x,r.y,r.w,r.h,1);const o=OCR.read(cr);if(o.text&&o.text.replace(/\W/g,'').length>=3&&o.conf>.45)txt.push(o.text.trim())}out.text=txt.join('\n');if(txt.length>=4)out.kind=out.kind==='screenshot'?'screenshot':'document'}catch(e){}
  out.sens=sensitiveScan(out.text+'\n'+out.codes.join('\n'));const L=ev.R.locs[0];if(L)out.place=geoLabel(L.lat,L.lon);
  const F=allFindings(ev).filter(f=>f.sev==='high'||f.sev==='med');out.edited=F.map(f=>t('f.'+f.key,f.p));const sun=F.find(f=>/^sun_/.test(f.key));if(sun)out.sun=t('f.'+sun.key,sun.p);return out})()}).v}
{const _il=APPS.imagelab.render;APPS.imagelab.render=function(c,w){_il.call(this,c,w);const ev=getEv(w.arg);if(!ev||!ev.R||!isImg(ev))return;const host=document.createElement('div');host.className='card interp';host.innerHTML=`<b>🧠 ${esc(t('ii.title'))}</b><p class="small muted">${esc(t('lz.working'))}</p>`;const after=c.querySelector('.lab-sel')?.closest('.row')||c.firstElementChild;after?after.insertAdjacentElement('afterend',host):c.prepend(host);
  imageInterpret(ev).then(r=>{if(!host.isConnected||!r)return;const L=[t('ii.k.'+r.kind)+(r.camera?' — '+r.camera:''),t('ii.size',{w:r.w,h:r.h,m:r.mp}),r.place?t('ii.place',{p:r.place}):'',r.faces?t('ii.faces',{n:r.faces}):'',r.codes.length?t('ii.codes',{n:r.codes.length}):'',r.text?t('ii.text',{n:r.text.split('\n').length}):'',r.sun||''].filter(Boolean);
    host.innerHTML=`<div class="row"><b class="grow">🧠 ${esc(t('ii.title'))}</b><span class="chips">${r.colors.map(col=>`<span class="swatch" title="${esc(t('col.'+col.name))}" style="background:${col.hex||col.css||col.c}"></span>`).join('')}</span></div><ul class="small iil">${L.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>
     ${r.edited.length?`<p class="small"><b>${esc(t('ii.edit'))}</b> ${r.edited.slice(0,3).map(esc).join(' · ')}</p>`:`<p class="small muted">${esc(t('ii.noedit'))}</p>`}
     ${r.text?`<details class="grp"><summary>${esc(t('ii.readtext'))}</summary><pre class="small iitext">${esc(r.text)}</pre><button class="btn sm" id="iitr">${esc(t('tr.short'))}</button></details>`:''}
     ${r.sens.length?`<p class="small sev-high">🔒 ${esc(t('ii.sens',{n:r.sens.length}))}: ${r.sens.slice(0,5).map(x=>esc(t('sd.t.'+x.type)+' '+x.masked)).join(' · ')}</p>`:''}
     <div class="row"><button class="btn sm" data-open="lens" data-arg="${ev.id}">${icon('lens')} ${esc(t('app.lens'))}</button><button class="btn sm" id="iiobs">${esc(t('al.addfind'))}</button></div>`;
    const tr=$('#iitr',host);if(tr)tr.onclick=()=>openTranslate(r.text);$('#iiobs',host).onclick=()=>{(ev.obs=ev.obs||[]).push({ts:Date.now(),tool:t('ii.title'),text:L.join(' · ')+(r.edited.length?' · '+r.edited.join(' · '):''),sev:r.edited.length?'med':'info'});saveCase();toast(t('lab.saved'));BUS.emit('change')}}).catch(()=>{host.remove()})}}
