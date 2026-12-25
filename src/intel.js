/* ================= INTELLIGENCE ENGINE: link analysis, pattern of life, search, ACH, carving, steganalysis ================= */
/* ---------- source grading (Admiralty / NATO) ---------- */
const GRADE_SRC=['A','B','C','D','E','F'],GRADE_INF=['1','2','3','4','5','6'];
const CRED_W={'1':1,'2':.9,'3':.7,'4':.5,'5':.3,'6':.6};
function gradeOf(ev){return ev.grade||{s:'F',i:'6'}}
/* ---------- entity graph ---------- */
const NT={file:'#c9a55c',person:'#e07b5f',email:'#6d93c6',phone:'#4fb3a0',device:'#9b87c9',org:'#cf6d90',ip:'#9aa0a8',domain:'#5fa8b3',place:'#6fae7a',software:'#8a7f76',account:'#b07fd1'};
const PERSON_R=new Set(['author','lastmod','owner','signer','annotator','reviser','commenter','participant','contact','printer']);
function idToEntities(i){
  const v=String(i.value).trim();const out=[];const em=v.match(/[\w.+\-]+@[\w\-]+(?:\.[\w\-]+)+/);
  if(['sender','recipient','replyto','email','account'].includes(i.role)){if(em){out.push(['email',em[0]]);const nm=v.replace(/<[^>]*>/,'').replace(em[0],'').replace(/["'<>]/g,'').trim();if(nm&&nm.length>1&&!/@/.test(nm))out.push(['person',nm])}else if(i.role==='account')out.push(['account',v]);else if(v)out.push(['person',v]);return out}
  if(PERSON_R.has(i.role)){if(em){out.push(['email',em[0]])}const nm=v.replace(/\s*\([^)]*\)\s*$/,'').replace(em?em[0]:'#','').trim();if(nm)out.push(['person',nm]);return out}
  if(i.role==='phone')return [['phone',v]];if(i.role==='ip')return [['ip',v]];if(i.role==='domain')return [['domain',v.toLowerCase()]];
  if(i.role==='url'){try{return [['domain',new URL(/^[a-z]+:/i.test(v)?v:'https://'+v).hostname.toLowerCase()]]}catch(e){return []}}
  if(i.role==='device'||i.role==='serial'||i.role==='host')return [['device',v]];if(i.role==='company')return [['org',v]];if(i.role==='software')return [['software',v]];
  return [];
}
function entKey(type,v){v=String(v).trim();if(type==='email')return 'email:'+normEmail(v);if(type==='phone'){const p=analyzePhone(v);return 'phone:'+((p.e164||v).replace(/\D/g,''))}if(type==='person'||type==='org')return type+':'+v.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g,'').replace(/\s+/g,' ');return type+':'+v.toLowerCase()}
function buildGraph(o={}){
  const N=new Map(),E=new Map();
  const node=(key,type,label,extra)=>{let n=N.get(key);if(!n){n={key,type,label,files:new Set(),roles:new Set(),...extra};N.set(key,n)}return n};
  const edge=(a,b,role)=>{if(a===b)return;const k=a.key<b.key?a.key+'|'+b.key:b.key+'|'+a.key;let e=E.get(k);if(!e){e={a:a.key,b:b.key,roles:new Set(),w:0};E.set(k,e)}e.roles.add(role);e.w++};
  for(const ev of S.evidence){if(!ev.R)continue;const f=node('file:'+ev.id,'file',ev.name,{ev});
    for(const i of ev.R.ids){const ents=idToEntities(i).filter(([ty])=>o.software||ty!=='software');const ns=ents.map(([ty,v])=>{const n=node(entKey(ty,v),ty,v);n.files.add(ev);n.roles.add(i.role);return n});
      ns.forEach(n=>edge(f,n,i.role));if(ns.length>1)for(let a=1;a<ns.length;a++)edge(ns[0],ns[a],'alias')}
    if(o.places!==false)for(const l of ev.R.locs){const k='place:'+l.lat.toFixed(3)+','+l.lon.toFixed(3);const n=node(k,'place',l.lat.toFixed(4)+', '+l.lon.toFixed(4),{lat:l.lat,lon:l.lon});n.files.add(ev);edge(f,n,'gps')}
    if(ev.parent){const p=getEv(ev.parent);if(p)edge(node('file:'+p.id,'file',p.name,{ev:p}),f,'carved')}}
  for(const tg of S.targets){const ty=tg.type==='url'?'domain':tg.type;let v=tg.value;if(ty==='domain'){try{v=new URL(/^[a-z]+:/i.test(v)?v:'https://'+v).hostname}catch(e){}}const n=node(entKey(ty,v),ty,v);n.target=tg;n.risk=targetScore(analyzeTarget(tg.type,tg.value))}
  let nodes=[...N.values()];
  if(o.minFiles>1)nodes=nodes.filter(n=>n.type==='file'||n.files.size>=o.minFiles||n.target);
  if(o.types)nodes=nodes.filter(n=>o.types.has(n.type));
  const raw=[...E.values()];
  const index=(nodes)=>{const idx=new Map(nodes.map((n,i)=>[n.key,i]));const edges=raw.filter(e=>idx.has(e.a)&&idx.has(e.b)).map(e=>({s:idx.get(e.a),t:idx.get(e.b),roles:[...e.roles],w:e.w}));
    nodes.forEach(n=>{n.deg=0;n.adj=[]});edges.forEach(e=>{nodes[e.s].deg++;nodes[e.t].deg++;nodes[e.s].adj.push(e.t);nodes[e.t].adj.push(e.s)});return edges};
  let edges=index(nodes);
  if(o.dropIsolated!==false&&nodes.some(n=>!n.deg&&!n.target)){nodes=nodes.filter(n=>n.deg||n.target);edges=index(nodes)}
  if(nodes.length>o.max){const keep=new Set(nodes.slice().sort((x,y)=>(y.type==='file')-(x.type==='file')||y.deg-x.deg).slice(0,o.max).map(n=>n.key));nodes=nodes.filter(n=>keep.has(n.key));edges=index(nodes)}
  return finishGraph(nodes,edges);
}
function finishGraph(nodes,edges){
  const n=nodes.length;const bc=new Float64Array(n);
  if(n<=900){for(let s=0;s<n;s++){const S2=[],P=Array.from({length:n},()=>[]),sig=new Float64Array(n),d=new Int32Array(n).fill(-1);sig[s]=1;d[s]=0;const Q=[s];let qi=0;
    while(qi<Q.length){const v=Q[qi++];S2.push(v);for(const w of nodes[v].adj){if(d[w]<0){d[w]=d[v]+1;Q.push(w)}if(d[w]===d[v]+1){sig[w]+=sig[v];P[w].push(v)}}}
    const dl=new Float64Array(n);while(S2.length){const w=S2.pop();for(const v of P[w])dl[v]+=sig[v]/sig[w]*(1+dl[w]);if(w!==s)bc[w]+=dl[w]}}}
  const mx=Math.max(1e-9,...bc);nodes.forEach((x,i)=>x.bc=bc[i]/2/(mx/2||1));
  // connected components
  const comp=new Int32Array(n).fill(-1);let c=0;for(let i=0;i<n;i++){if(comp[i]>=0)continue;const st=[i];comp[i]=c;while(st.length){const v=st.pop();for(const w of nodes[v].adj)if(comp[w]<0){comp[w]=c;st.push(w)}}c++}
  nodes.forEach((x,i)=>x.comp=comp[i]);
  return {nodes,edges,components:c};
}
function shortestPath(g,a,b){const prev=new Int32Array(g.nodes.length).fill(-1);const seen=new Uint8Array(g.nodes.length);const Q=[a];seen[a]=1;let qi=0;
  while(qi<Q.length){const v=Q[qi++];if(v===b)break;for(const w of g.nodes[v].adj)if(!seen[w]){seen[w]=1;prev[w]=v;Q.push(w)}}
  if(!seen[b])return null;const p=[b];while(p[p.length-1]!==a)p.push(prev[p[p.length-1]]);return p.reverse()}
function keyEntities(g,k=15){return g.nodes.filter(n=>n.type!=='file').map(n=>({n,sc:n.bc*0.6+Math.min(1,n.files.size/Math.max(2,S.evidence.length))*0.4})).sort((a,b)=>b.sc-a.sc||b.n.deg-a.n.deg).slice(0,k).map(x=>x.n)}
/* ---------- pattern of life ---------- */
function polEvents(filter){
  let ev=allEvents().filter(e=>!['fs','content','case'].includes(e.kind));
  if(filter&&filter.ev)ev=ev.filter(e=>e.ev.id===filter.ev);
  if(filter&&filter.who)ev=ev.filter(e=>actorOf(e)===filter.who);
  return ev;
}
function actorOf(e){if(e.label==='e.message'&&e.lp)return e.lp.who;if(e.label==='e.mail_date'){const s=e.ev.R.ids.find(i=>i.role==='sender');return s?s.value.replace(/<[^>]*>/,'').replace(/["']/g,'').trim()||s.value:null}if(e.label==='e.revision'||e.label==='e.comment'||e.label==='e.annot')return (e.detail||'').split(/[:(]/)[0].trim()||null;return null}
function hd(ms){const d=new Date(ms);const utc=S.settings.tz==='utc';return {h:utc?d.getUTCHours():d.getHours(),w:((utc?d.getUTCDay():d.getDay())+6)%7}}
function heatGrid(evs){const g=Array.from({length:7},()=>new Array(24).fill(0));for(const e of evs){const {h,w}=hd(e.ts);g[w][h]++}return g}
function actorStats(evs){const m={};for(const e of evs){const a=actorOf(e);if(!a)continue;const x=m[a]||(m[a]={who:a,n:0,first:e.ts,last:e.ts,h:new Array(24).fill(0),w:new Array(7).fill(0),days:new Set(),files:new Set()});x.n++;x.first=Math.min(x.first,e.ts);x.last=Math.max(x.last,e.ts);const {h,w}=hd(e.ts);x.h[h]++;x.w[w]++;x.days.add(new Date(e.ts).toDateString());x.files.add(e.ev.name)}
  return Object.values(m).map(x=>({...x,peakH:x.h.indexOf(Math.max(...x.h)),peakW:x.w.indexOf(Math.max(...x.w)),night:Math.round(x.h.slice(0,6).reduce((a,b)=>a+b,0)/x.n*100),days:x.days.size,files:[...x.files]})).sort((a,b)=>b.n-a.n)}
function gaps(evs,k=6){const s=evs.slice().sort((a,b)=>a.ts-b.ts);const g=[];for(let i=1;i<s.length;i++)g.push({a:s[i-1],b:s[i],d:s[i].ts-s[i-1].ts});return g.sort((x,y)=>y.d-x.d).slice(0,k)}
function fmtSpan(ms){const d=ms/864e5;if(d>=2)return Math.round(d)+' d';const h=ms/36e5;if(h>=1)return h.toFixed(1)+' h';return Math.round(ms/6e4)+' min'}
function weekdayNames(L){const f=new Intl.DateTimeFormat(L||S.settings.lang,{weekday:'short'});return [...Array(7)].map((x,i)=>f.format(new Date(Date.UTC(2024,0,1+i,12))))}
function drawHeatV(cv,grid,light){const W=cv.width,H=cv.height,x=cv.getContext('2d');const L=34,T=22;const cw=(W-L-6)/7,ch=(H-T-6)/24;const mx=Math.max(1,...grid.flat());const s=W/(cv.clientWidth||W);
  x.fillStyle=light?'#ffffff':'#0b0a0c';x.fillRect(0,0,W,H);x.font=(11*s)+'px system-ui,Arial,sans-serif';x.textBaseline='middle';const wd=weekdayNames();
  for(let w=0;w<7;w++){x.fillStyle=light?'#333':'#b9afa3';x.textAlign='center';x.fillText(wd[w].replace('.',''),L+w*cw+cw/2,T/2)}
  for(let h=0;h<24;h++){x.fillStyle=light?'#555':'#8a8078';x.textAlign='right';x.fillText(String(h).padStart(2,'0')+'h',L-5,T+h*ch+ch/2);
    for(let w=0;w<7;w++){const v=grid[w][h]/mx;const [R,G,B]=light?[255-v*155,255-v*200,255-v*180]:heat(v*0.92);x.fillStyle=grid[w][h]?`rgb(${R|0},${G|0},${B|0})`:(light?'#f4f1ec':'#151317');x.fillRect(L+w*cw+1,T+h*ch+1,cw-2,ch-2);
      if(grid[w][h]&&ch>12*s){x.fillStyle=v>.55&&!light?'#1b1408':(light?'#333':'#ece6dc');x.textAlign='center';x.fillText(grid[w][h],L+w*cw+cw/2,T+h*ch+ch/2)}}}x.textAlign='left'}
function drawHeat(cv,grid,light){const W=cv.width,H=cv.height,x=cv.getContext('2d');const L=48,T=22;const cw=(W-L-6)/24,ch=(H-T-6)/7;const mx=Math.max(1,...grid.flat());
  x.fillStyle=light?'#ffffff':'#0b0a0c';x.fillRect(0,0,W,H);x.font='11px system-ui,Arial,sans-serif';x.textBaseline='middle';const wd=weekdayNames();
  for(let h=0;h<24;h++){if(h%2===0||cw>22){x.fillStyle=light?'#555':'#8a8078';x.textAlign='center';x.fillText(String(h).padStart(2,'0'),L+h*cw+cw/2,10)}}
  for(let w=0;w<7;w++){x.fillStyle=light?'#333':'#b9afa3';x.textAlign='right';x.fillText(wd[w],L-6,T+w*ch+ch/2);
    for(let h=0;h<24;h++){const v=grid[w][h]/mx;const [R,G,B]=light?[255-v*155,255-v*200,255-v*180]:heat(v*0.92);x.fillStyle=grid[w][h]?`rgb(${R|0},${G|0},${B|0})`:(light?'#f4f1ec':'#151317');x.fillRect(L+h*cw+1,T+w*ch+1,cw-2,ch-2);
      if(grid[w][h]&&cw>20&&ch>16){x.fillStyle=v>.55&&!light?'#1b1408':(light&&v>.6?'#fff':(light?'#333':'#ece6dc'));x.textAlign='center';x.fillText(grid[w][h],L+h*cw+cw/2,T+w*ch+ch/2)}}}x.textAlign='left'}
function drawHeatScaled(cv,grid,light,dpr,fn){const x=cv.getContext('2d');x.setTransform(dpr,0,0,dpr,0,0);(fn||drawHeat)({width:cv.width/dpr,height:cv.height/dpr,clientWidth:cv.width/dpr,getContext:()=>x},grid,light);x.setTransform(1,0,0,1,0,0)}
function heatDataURL(evs){const c=document.createElement('canvas');c.width=900;c.height=250;drawHeat(c,heatGrid(evs),true);return c.toDataURL('image/png')}
/* ---------- global search, watchlist, hash sets, tags ---------- */
function mkRegex(q){if(!q)return null;const m=q.match(/^\/(.+)\/([gimsuy]*)$/);try{return m?new RegExp(m[1],m[2].includes('g')?m[2]:m[2]+'g'):new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'gi')}catch(e){return null}}
function searchAll(q,scope={meta:true,ids:true,events:true,text:true,targets:true},limit=2000){
  const re=mkRegex(q);if(!re)return [];const out=[];const hit=(ev,area,where,s,i,len)=>{out.push({ev,area,where,snip:s.slice(Math.max(0,i-60),i).replace(/\s+/g,' '),m:s.substr(i,len),post:s.slice(i+len,i+len+80).replace(/\s+/g,' ')})};
  const test=(ev,area,where,s)=>{s=String(s);re.lastIndex=0;let m,c=0;while((m=re.exec(s))&&c<20&&out.length<limit){hit(ev,area,where,s,m.index,m[0].length||1);c++;if(!m[0].length)re.lastIndex++}};
  for(const ev of S.evidence){if(!ev.R)continue;test(ev,'name',t('col.name'),ev.name);
    if(scope.meta)for(const [g,kv] of Object.entries(ev.R.groups))for(const [k,v] of Object.entries(kv))test(ev,'meta',g+' › '+k,v);
    if(scope.ids)ev.R.ids.forEach(i=>test(ev,'ids',t('role.'+i.role),i.value));
    if(scope.events)ev.R.events.forEach(e=>test(ev,'events',fmtDate(e.ts,{noTz:e.floating})+' · '+evLabel(e),e.detail+' '+evLabel(e)));
    if(scope.text&&ev.R.text)test(ev,'text',t('g.text'),ev.R.text);
    (ev.notes)&&test(ev,'notes',t('ins.notes'),ev.notes);if(out.length>=limit)break}
  if(scope.targets)S.targets.forEach(tg=>{re.lastIndex=0;const m=re.exec(tg.value);if(m)out.push({tg,area:'targets',where:t('tg.t.'+tg.type),snip:'',m:tg.value,post:''})});
  return out;
}
const WCACHE=new Map();
function watchHits(ev){if(!S.watch.length||!ev.R)return [];const k=ev.id+'|'+S.watch.join('\u0001');if(WCACHE.has(k))return WCACHE.get(k);
  const hay=[ev.name,ev.R.text||'',...Object.values(ev.R.groups).flatMap(o=>Object.values(o)),...ev.R.ids.map(i=>i.value),...ev.R.events.map(e=>e.detail)].join('\n');
  const r=S.watch.map(w=>{const re=mkRegex(w);if(!re)return null;const n=(hay.match(re)||[]).length;return n?{w,n}:null}).filter(Boolean);WCACHE.set(k,r);return r}
function hashMatch(ev){if(!ev.hashes||!S.hashset.length)return null;const H=[ev.hashes.md5,ev.hashes.sha1,ev.hashes.sha256];return S.hashset.find(x=>H.includes(x.h))||null}
function parseHashList(text,kind,src){const out=[];for(const line of text.split(/\r?\n/)){const m=line.match(/\b([a-f0-9]{64}|[a-f0-9]{40}|[a-f0-9]{32})\b/i);if(!m)continue;const label=line.replace(m[0],'').replace(/^[\s,;:\t"]+|[\s,;:\t"]+$/g,'').slice(0,120)||src;out.push({h:m[1].toLowerCase(),label,kind})}return out}
function addTag(o){if(S.tags.some(x=>x.kind===o.kind&&x.ref===o.ref))return false;S.tags.push({id:uid(),created:Date.now(),note:'',...o});logC('c.tag',o.evName||'',o.label.slice(0,120));saveCase();BUS.emit('tags');return true}
/* ---------- ACH (Analysis of Competing Hypotheses) ---------- */
const ACH_V={'CC':2,'C':1,'N':0,'NA':0,'I':-1,'II':-2};
function achRows(){return S.evidence.filter(e=>e.R&&(!S.ach.rows||S.ach.rows.includes(e.id)))}
function achScores(){const H=S.ach.hyps,rows=achRows();return H.map(h=>{let inc=0,cons=0;for(const ev of rows){const r=S.ach.cells[ev.id+'|'+h.id]||'NA';const v=ACH_V[r]||0;const w=CRED_W[gradeOf(ev).i]||.6;if(v<0)inc+=-v*w;else cons+=v*w}return {h,inc:+inc.toFixed(2),cons:+cons.toFixed(2)}}).sort((a,b)=>a.inc-b.inc||b.cons-a.cons)}
function achDiag(ev){const vals=S.ach.hyps.map(h=>ACH_V[S.ach.cells[ev.id+'|'+h.id]||'NA']||0);return vals.length?Math.max(...vals)-Math.min(...vals):0}
/* ---------- file carving ---------- */
function jpegEnd(u8,s){let o=s+2;const N=u8.length;let g=0;while(o<N-1&&g++<100000){if(u8[o]!==0xFF)return -1;const m=u8[o+1];if(m===0xFF){o++;continue}if(m===0xD8||m===0x01||(m>=0xD0&&m<=0xD7)){o+=2;continue}if(m===0xD9)return o+2;const L=u16be(u8,o+2);if(L<2)return -1;o+=2+L;if(m===0xDA){while(o<N-1){if(u8[o]===0xFF){const x=u8[o+1];if(x===0||(x>=0xD0&&x<=0xD7)){o+=2;continue}if(x===0xFF){o++;continue}break}o++}}}return -1}
function pngEnd(u8,s){let o=s+8;let g=0;while(o+12<=u8.length&&g++<100000){const len=u32be(u8,o);const ty=ascii(u8,o+4,4);if(!/^[A-Za-z]{4}$/.test(ty))return -1;o+=12+len;if(ty==='IEND')return o}return -1}
function gifEnd(u8,s){let p=s+13;if(u8[s+10]&0x80)p+=3*(1<<((u8[s+10]&7)+1));const N=u8.length;const sub=q=>{while(q<N&&u8[q])q+=u8[q]+1;return q+1};let g=0;while(p<N&&g++<100000){const b=u8[p];if(b===0x2C){const f=u8[p+9];p+=10;if(f&0x80)p+=3*(1<<((f&7)+1));p=sub(p+1)}else if(b===0x21)p=sub(p+2);else if(b===0x3B)return p+1;else return -1}return -1}
function mp4End(u8,s){let p=s,g=0,ok=0;while(p+8<=u8.length&&g++<10000){let sz=u32be(u8,p);const ty=ascii(u8,p+4,4);if(!/^[a-z0-9 ©A-Z]{4}$/.test(ty))break;if(sz===1)sz=u64be(u8,p+8);if(sz<8)break;p+=sz;ok++}return ok>=2?Math.min(p,u8.length):-1}
function carve(u8){
  const out=[];const N=u8.length,lim=Math.min(N,256e6);const push=(type,ext,s,e)=>{if(e>s+64&&e<=N&&!(s===0&&e>=N-16))out.push({type,ext,s,e})};
  const scan=(pat,fn)=>{let i=0,g=0;while(g++<400&&out.length<300){i=indexOfBytes(u8,pat,i,lim);if(i<0)break;fn(i);i++}};
  scan([0xFF,0xD8,0xFF],i=>{const e=jpegEnd(u8,i);if(e>0)push('JPEG','jpg',i,e)});
  scan([0x89,0x50,0x4E,0x47,0x0D,0x0A,0x1A,0x0A],i=>{const e=pngEnd(u8,i);if(e>0)push('PNG','png',i,e)});
  scan('GIF8',i=>{if(u8[i+5]!==0x61)return;const e=gifEnd(u8,i);if(e>0)push('GIF','gif',i,e)});
  scan('%PDF-',i=>{const nx=indexOfBytes(u8,'%PDF-',i+5,lim);const lim2=nx>0?nx:lim;let e=-1,j=i;while(true){const k=indexOfBytes(u8,'%%EOF',j,lim2);if(k<0)break;e=k+5;j=k+5}if(e>0){while(e<N&&(u8[e]===13||u8[e]===10))e++;push('PDF','pdf',i,e)}});
  scan('PK\x03\x04',i=>{if(out.some(o=>o.ext==='zip'&&i>=o.s&&i<o.e))return;const k=indexOfBytes(u8,'PK\x05\x06',i,lim);if(k<0)return;const cl=u16le(u8,k+20);push('ZIP / OOXML','zip',i,k+22+cl)});
  scan('ftyp',i=>{if(i<4)return;const s=i-4;const sz=u32be(u8,s);if(sz<8||sz>64)return;const e=mp4End(u8,s);if(e>0)push('MP4 / MOV','mp4',s,e)});
  scan('RIFF',i=>{const sz=u32le(u8,i+4);const ty=ascii(u8,i+8,4);if(!/WAVE|AVI |WEBP/.test(ty))return;push('RIFF '+ty.trim(),ty==='WAVE'?'wav':ty==='WEBP'?'webp':'avi',i,Math.min(N,i+8+sz))});
  scan('OggS',i=>{if(out.some(o=>o.ext==='ogg'&&i>=o.s&&i<o.e))return;let p=i,g=0;while(p+27<=N&&ascii(u8,p,4)==='OggS'&&g++<200000){const ns=u8[p+26];let L=27+ns;for(let k=0;k<ns;k++)L+=u8[p+27+k];p+=L}push('Ogg','ogg',i,p)});
  return out.sort((a,b)=>a.s-b.s);
}
/* ---------- LSB steganalysis (chi-square attack, Westfeld & Pfitzmann) ---------- */
function normCdf(z){const t2=1/(1+0.2316419*Math.abs(z));const d=0.3989423*Math.exp(-z*z/2);const p=d*t2*(0.3193815+t2*(-0.3565638+t2*(1.781478+t2*(-1.821256+t2*1.330274))));return z>0?1-p:p}
function chiP(chi,df){if(df<1)return 0;const z=(Math.pow(chi/df,1/3)-(1-2/(9*df)))/Math.sqrt(2/(9*df));return 1-normCdf(z)}
function lsbChi(data,steps=10){const n=data.length/4;const res=[[],[],[]];
  for(let c=0;c<3;c++){const h=new Float64Array(256);let k=0;for(let s=1;s<=steps;s++){const end=Math.floor(n*s/steps);for(;k<end;k++)h[data[k*4+c]]++;let chi=0,df=-1;for(let j=0;j<128;j++){const e=(h[2*j]+h[2*j+1])/2;if(e>4){chi+=(h[2*j]-e)**2/e;df++}}res[c].push(chiP(chi,df))}}
  return res}
