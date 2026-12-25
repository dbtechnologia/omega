'use strict';
/* the program's own source, captured before anything changes the page — used for the offline copy */
const SELF_HTML=(()=>{try{return '<!DOCTYPE html>\n'+document.documentElement.outerHTML}catch(e){return null}})();
/* ================= CORE ================= */
const LANGS=['en','pt','fr','it','pl','de','es'];
const LANG_NAMES={en:'English',pt:'Português',fr:'Français',it:'Italiano',pl:'Polski',de:'Deutsch',es:'Español'};
const APP_VERSION="2.5.0";
const BUILD_DATE='2026-11-24';
const S={
  settings:{cc:'55',lang:(()=>{const l=(navigator.language||'en').slice(0,2).toLowerCase();return LANGS.includes(l)?l:'en'})(),ui:'dark',tz:'local',investigator:'',org:'',caseNo:'',caseTitle:'',ctxMin:10},
  evidence:[],custody:[],targets:[],tags:[],watch:[],hashset:[],ach:{hyps:[],cells:{},rows:null},bluf:'',kj:[],graphImg:null,cmps:[],assist:{dismissed:[],done:[]},lens:{},links:[],mdis:[],tr:{},labev:{},vis:{},lang:{},web:{},intel:[],sel:null
};
/* ---------- i18n ---------- */
function tl(lang,key,p){
  const row=(typeof I18N!=='undefined')&&I18N[key];
  let s=row?(row[LANGS.indexOf(lang)]||row[0]):key;
  if(p)s=s.replace(/\{(\w+)\}/g,(m,k)=>p[k]!==undefined&&p[k]!==null?p[k]:'');
  return s;
}
function t(key,p){return tl(S.settings.lang,key,p)}
/* ---------- utils ---------- */
const $=(sel,el=document)=>el.querySelector(sel);
const $$=(sel,el=document)=>Array.from(el.querySelectorAll(sel));
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function uid(){return 'e'+Date.now().toString(36)+Math.random().toString(36).slice(2,8)}
function fmtSize(b){if(b==null)return'';const u=['B','KB','MB','GB','TB'];let i=0;while(b>=1024&&i<4){b/=1024;i++}return (i?b.toFixed(b<10?2:1):b)+' '+u[i]}
function pad(n,l=2){return String(n).padStart(l,'0')}
function fmtDate(ms,opt={}){
  if(ms==null||!isFinite(ms))return'—';
  const d=new Date(ms);const utc=(opt.tz||S.settings.tz)==='utc';
  const Y=utc?d.getUTCFullYear():d.getFullYear(),M=(utc?d.getUTCMonth():d.getMonth())+1,D=utc?d.getUTCDate():d.getDate();
  const h=utc?d.getUTCHours():d.getHours(),mi=utc?d.getUTCMinutes():d.getMinutes(),se=utc?d.getUTCSeconds():d.getSeconds();
  let s=`${Y}-${pad(M)}-${pad(D)} ${pad(h)}:${pad(mi)}:${pad(se)}`;
  if(opt.noTz)return s;
  if(utc)return s+' UTC';
  const off=-d.getTimezoneOffset();return s+' UTC'+(off>=0?'+':'-')+pad(Math.floor(Math.abs(off)/60))+':'+pad(Math.abs(off)%60);
}
function fmtDur(sec){if(!isFinite(sec))return'—';const h=Math.floor(sec/3600),m=Math.floor(sec%3600/60),s=sec%60;return (h?h+':'+pad(m):m)+':'+(s<10?'0':'')+s.toFixed(s%1?2:0)}
function sleep(ms){return new Promise(r=>setTimeout(r,ms))}
function clamp(v,a,b){return Math.max(a,Math.min(b,v))}
function debounce(fn,ms){let tm;return(...a)=>{clearTimeout(tm);tm=setTimeout(()=>fn(...a),ms)}}
/* ---------- bytes ---------- */
function ascii(u8,o,n){let s='';const e=Math.min(u8.length,o+n);for(let i=o;i<e;i++)s+=String.fromCharCode(u8[i]);return s}
function cstr(u8,o,max){let s='';const e=Math.min(u8.length,o+(max||1e6));for(let i=o;i<e&&u8[i];i++)s+=String.fromCharCode(u8[i]);return s}
const u16be=(u,o)=>(u[o]<<8)|u[o+1];
const u16le=(u,o)=>u[o]|(u[o+1]<<8);
const u32be=(u,o)=>u[o]*16777216+((u[o+1]<<16)|(u[o+2]<<8)|u[o+3]);
const u32le=(u,o)=>(u[o]|(u[o+1]<<8)|(u[o+2]<<16))+u[o+3]*16777216;
const u64be=(u,o)=>u32be(u,o)*4294967296+u32be(u,o+4);
const u64le=(u,o)=>u32le(u,o)+u32le(u,o+4)*4294967296;
const s32be=(u,o)=>u32be(u,o)|0;
const TD={};
function dec(enc,u8,fatal){const k=enc+(fatal?'!':'');try{if(!TD[k])TD[k]=new TextDecoder(enc,{fatal:!!fatal});return TD[k].decode(u8)}catch(e){if(fatal)throw e;return ''}}
const utf8=u8=>dec('utf-8',u8);
const latin1=u8=>dec('latin1',u8);
function smartStr(u8){try{return dec('utf-8',u8,true)}catch(e){return dec('windows-1252',u8)}}
function fixStr(s){ // latin1-decoded string that may really be UTF-8
  if(!/[\x80-\xff]/.test(s))return s;
  const b=new Uint8Array(s.length);for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i)&255;
  try{return dec('utf-8',b,true)}catch(e){return s}
}
function indexOfBytes(u8,pat,from=0,to){
  if(typeof pat==='string')pat=Array.from(pat,c=>c.charCodeAt(0));
  const n=pat.length,e=Math.min(to||u8.length,u8.length)-n,f=pat[0];
  for(let i=from;i<=e;i++){if(u8[i]!==f)continue;let j=1;while(j<n&&u8[i+j]===pat[j])j++;if(j===n)return i}
  return -1;
}
function hex(u8,o=0,n){n=n==null?u8.length:n;let s='';for(let i=o;i<o+n&&i<u8.length;i++)s+=u8[i].toString(16).padStart(2,'0');return s}
async function inflate(u8,mode='deflate',max=60e6){
  if(typeof DecompressionStream==='undefined')throw new Error('DecompressionStream unsupported');
  const ds=new DecompressionStream(mode);const w=ds.writable.getWriter();
  w.write(u8).catch(()=>{});w.close().catch(()=>{});
  const r=ds.readable.getReader();const parts=[];let tot=0;
  try{for(;;){const {done,value}=await r.read();if(done)break;parts.push(value);tot+=value.length;if(tot>max){r.cancel().catch(()=>{});break}}}
  catch(e){if(!tot)throw e}
  const out=new Uint8Array(tot);let p=0;for(const x of parts){out.set(x,p);p+=x.length}return out;
}
function entropy(u8,o=0,n){n=n==null?u8.length-o:n;if(n<=0)return 0;const c=new Uint32Array(256);const e=o+n;for(let i=o;i<e;i++)c[u8[i]]++;let h=0;for(let i=0;i<256;i++){if(c[i]){const p=c[i]/n;h-=p*Math.log2(p)}}return h}
/* ---------- hashing ---------- */
const CRC_T=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
function crc32(u8){let c=0xFFFFFFFF;for(let i=0;i<u8.length;i++)c=CRC_T[(c^u8[i])&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0}
const MD5K=(()=>{const k=new Uint32Array(64);for(let i=0;i<64;i++)k[i]=Math.floor(Math.abs(Math.sin(i+1))*4294967296);return k})();
const MD5R=[7,12,17,22,7,12,17,22,7,12,17,22,7,12,17,22,5,9,14,20,5,9,14,20,5,9,14,20,5,9,14,20,4,11,16,23,4,11,16,23,4,11,16,23,4,11,16,23,6,10,15,21,6,10,15,21,6,10,15,21,6,10,15,21];
function md5(u8){
  let a0=0x67452301,b0=0xefcdab89|0,c0=0x98badcfe|0,d0=0x10325476;const M=new Int32Array(16);
  const block=(src,off)=>{for(let i=0;i<16;i++){const j=off+i*4;M[i]=src[j]|(src[j+1]<<8)|(src[j+2]<<16)|(src[j+3]<<24)}
    let A=a0,B=b0,C=c0,D=d0;
    for(let i=0;i<64;i++){let F,g;
      if(i<16){F=(B&C)|(~B&D);g=i}else if(i<32){F=(D&B)|(~D&C);g=(5*i+1)&15}else if(i<48){F=B^C^D;g=(3*i+5)&15}else{F=C^(B|~D);g=(7*i)&15}
      F=(F+A+MD5K[i]+M[g])|0;A=D;D=C;C=B;B=(B+((F<<MD5R[i])|(F>>>(32-MD5R[i]))))|0}
    a0=(a0+A)|0;b0=(b0+B)|0;c0=(c0+C)|0;d0=(d0+D)|0};
  const len=u8.length,full=len-(len%64);for(let o=0;o<full;o+=64)block(u8,o);
  const rem=len-full,tail=new Uint8Array(rem<56?64:128);tail.set(u8.subarray(full));tail[rem]=0x80;
  const bits=len*8,lo=bits>>>0,hi=Math.floor(bits/4294967296),tl=tail.length;
  for(let i=0;i<4;i++){tail[tl-8+i]=(lo>>>(8*i))&255;tail[tl-4+i]=(hi>>>(8*i))&255}
  for(let o=0;o<tl;o+=64)block(tail,o);
  return [a0,b0,c0,d0].map(x=>{let s='';for(let i=0;i<4;i++)s+=((x>>>(i*8))&255).toString(16).padStart(2,'0');return s}).join('');
}
async function sha(algo,data){
  if(!(window.crypto&&crypto.subtle))return 'n/a';
  const h=await crypto.subtle.digest(algo,data);return hex(new Uint8Array(h));
}
async function shaText(s){return sha('SHA-256',new TextEncoder().encode(s))}
/* ---------- dates ---------- */
function mkLocal(y,mo,d,h=0,mi=0,s=0,ms=0){const t=new Date(y,mo-1,d,h,mi,s,ms).getTime();return isFinite(t)?t:null}
function tzOffMin(str){ // "+03:00" / "-0300" / "Z"
  if(!str)return null;str=String(str).trim();if(/^z$/i.test(str))return 0;
  const m=str.match(/^([+-])(\d{2}):?(\d{2})?$/);if(!m)return null;return (m[1]==='-'?-1:1)*(+m[2]*60+(+m[3]||0));
}
function validYear(y){return y>=1971&&y<=2100}
function parseExifDate(s,off,sub){ // "YYYY:MM:DD HH:MM:SS"
  if(!s||typeof s!=='string')return null;
  const m=s.trim().match(/^(\d{4})[:\-\/](\d{2})[:\-\/](\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/);if(!m||!validYear(+m[1])||+m[2]<1)return null;
  const ms=sub?Math.round(parseFloat('0.'+String(sub).replace(/\D/g,''))*1000)||0:0;
  const tz=tzOffMin(off);
  if(tz!=null)return {ms:Date.UTC(+m[1],+m[2]-1,+m[3],+m[4]||0,+m[5]||0,+m[6]||0,ms)-tz*60000,floating:false};
  return {ms:mkLocal(+m[1],+m[2],+m[3],+m[4]||0,+m[5]||0,+m[6]||0,ms),floating:true};
}
function parseISO(s){ // ISO 8601 with or without timezone
  if(!s)return null;s=String(s).trim();
  const m=s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:[.,](\d+))?)?)?\s*(Z|[+-]\d{2}:?\d{2})?/i);
  if(!m||!validYear(+m[1]))return null;
  const ms=m[7]?Math.round(parseFloat('0.'+m[7])*1000):0;const tz=tzOffMin(m[8]);
  if(tz!=null)return {ms:Date.UTC(+m[1],+m[2]-1,+m[3],+m[4]||0,+m[5]||0,+m[6]||0,ms)-tz*60000,floating:false};
  return {ms:mkLocal(+m[1],+m[2],+m[3],+m[4]||0,+m[5]||0,+m[6]||0,ms),floating:true};
}
function parseAnyDate(s){
  if(!s)return null;s=String(s).trim();
  return parseISO(s)||parseExifDate(s)||(()=>{const v=Date.parse(s);return isFinite(v)&&validYear(new Date(v).getUTCFullYear())?{ms:v,floating:!/(GMT|UTC|[+-]\d{4}|Z\b)/i.test(s)}:null})();
}
function parsePdfDate(s){
  if(!s)return null;const m=String(s).match(/(?:D:)?(\d{4})(\d{2})?(\d{2})?(\d{2})?(\d{2})?(\d{2})?\s*([Zz+\-])?\s*(\d{2})?'?(\d{2})?'?/);
  if(!m||!validYear(+m[1]))return null;
  const a=[+m[1],(+m[2]||1),(+m[3]||1),+m[4]||0,+m[5]||0,+m[6]||0];
  if(m[7]){const sign=m[7]==='-'?-1:1;const off=m[7].toUpperCase()==='Z'?0:sign*((+m[8]||0)*60+(+m[9]||0));
    return {ms:Date.UTC(a[0],a[1]-1,a[2],a[3],a[4],a[5])-off*60000,floating:false}}
  return {ms:mkLocal(...a),floating:true};
}
const mac1904=sec=>sec>0?(sec-2082844800)*1000:null;
const filetime=(lo,hi)=>{const v=hi*4294967296+lo;return v>0?v/10000-11644473600000:null};
function dosDT(date,time){const y=((date>>9)&127)+1980,mo=(date>>5)&15,d=date&31;if(mo<1||d<1)return null;return mkLocal(y,mo,d,(time>>11)&31,(time>>5)&63,(time&31)*2)}
/* ---------- event bus / toast ---------- */
const BUS={h:{},on(e,f){(this.h[e]=this.h[e]||[]).push(f)},emit(e,d){(this.h[e]||[]).forEach(f=>{try{f(d)}catch(x){console.error(x)}})}};
function toast(msg){const el=document.createElement('div');el.className='toast';el.textContent=msg;$('#toasts').appendChild(el);setTimeout(()=>el.remove(),4200)}
/* ---------- downloads / clipboard ---------- */
async function download(name,data,mime='application/octet-stream'){
  if(window.claude&&typeof claude.use==='function'){let ns=null;try{ns=await claude.use('downloads')}catch(e){}
    if(ns){try{const d=typeof data==='string'?data:new Uint8Array(await (data instanceof Blob?data:new Blob([data])).arrayBuffer());await ns.save({filename:name,data:d});toast(t('ui.downloaded',{name}))}catch(e){toast(t('ui.dlfail'))}return}}
  try{const b=data instanceof Blob?data:new Blob([data],{type:mime});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000);toast(t('ui.downloaded',{name}))}
  catch(e){toast(t('ui.dlfail'))}
}
async function copyText(s){try{await navigator.clipboard.writeText(s);toast(t('ui.copied'))}catch(e){
  const ta=document.createElement('textarea');ta.value=s;document.body.appendChild(ta);ta.select();try{document.execCommand('copy');toast(t('ui.copied'))}catch(x){toast(t('ui.copyfail'))}ta.remove()}}
/* ---------- persistence (IndexedDB + localStorage) ---------- */
const DB={db:null,
  async open(){if(this.db)return this.db;return this.db=await new Promise((res,rej)=>{try{const r=indexedDB.open('omega-forensics',1);r.onupgradeneeded=()=>{r.result.createObjectStore('files');r.result.createObjectStore('kv')};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}catch(e){rej(e)}})},
  async op(store,mode,fn){try{const db=await this.open();return await new Promise((res,rej)=>{const tx=db.transaction(store,mode);const st=tx.objectStore(store);const r=fn(st);tx.oncomplete=()=>res(r&&r.result);tx.onerror=()=>rej(tx.error)})}catch(e){return null}},
  put(store,k,v){return this.op(store,'readwrite',s=>s.put(v,k))},
  del(store,k){return this.op(store,'readwrite',s=>s.delete(k))},
  clear(store){return this.op(store,'readwrite',s=>s.clear())},
  async all(store){try{const db=await this.open();return await new Promise((res,rej)=>{const out=[];const tx=db.transaction(store,'readonly');const c=tx.objectStore(store).openCursor();c.onsuccess=()=>{const x=c.result;if(x){out.push([x.key,x.value]);x.continue()}else res(out)};c.onerror=()=>rej(c.error)})}catch(e){return []}},
  async get(store,k){try{const db=await this.open();return await new Promise((res)=>{const r=db.transaction(store,'readonly').objectStore(store).get(k);r.onsuccess=()=>res(r.result);r.onerror=()=>res(null)})}catch(e){return null}}
};
function saveSettings(){try{localStorage.setItem('omega.settings',JSON.stringify(S.settings))}catch(e){}}
function loadSettings(){try{const s=JSON.parse(localStorage.getItem('omega.settings')||'null');if(s)Object.assign(S.settings,s)}catch(e){}}
const saveCase=debounce(()=>{DB.put('kv',caseMetaKey(CASES.cur),caseMeta());syncCaseInfo()},400);
/* ---------- chain of custody (hash-chained log) ---------- */
let custodyQ=Promise.resolve();
function logC(action,evName,detail){
  custodyQ=custodyQ.then(async()=>{
    const prev=S.custody.length?S.custody[S.custody.length-1].hash:'0'.repeat(64);
    const e={i:S.custody.length+1,ts:Date.now(),actor:S.settings.investigator||'—',action,ev:evName||'',detail:detail||'',prev};
    e.hash=await shaText(prev+JSON.stringify([e.i,e.ts,e.actor,e.action,e.ev,e.detail]));
    S.custody.push(e);saveCase();BUS.emit('custody');
  });
  return custodyQ;
}
async function verifyCustody(){
  let prev='0'.repeat(64);
  for(const e of S.custody){const h=await shaText(prev+JSON.stringify([e.i,e.ts,e.actor,e.action,e.ev,e.detail]));if(h!==e.hash||e.prev!==prev)return e.i;prev=e.hash}
  return 0;
}
