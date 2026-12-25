/* ================= INTELLIGENCE HUB — enrichment launcher + importers.
   Studies the public intelligence services and brings their *compatible* capabilities into Omega OS:
   for every indicator already in the case (IP, domain, host, URL, e-mail, hash, ASN) it offers an
   organised, categorised launcher of external look-ups, and it imports the results the investigator
   exported from those services (Shodan, urlscan.io, AbuseIPDB, GreyNoise, IPinfo, Cisco Talos, VirusTotal…),
   cataloguing, tagging, indexing and cross-referencing them with the rest of the case.
   Everything stays offline: a look-up only opens when the user clicks and confirms; nothing is sent
   automatically. Deliberately NOT included: AI photo-geolocation of people, device-compromise/spyware,
   and automated profiling / account-enumeration of a private individual. ================= */

/* ---------- indicator collection (extends the url/email/phone set with IP, domain, host, hash, ASN) ---------- */
function ihNormIP(v){v=String(v).trim().replace(/^\[|\]$/g,'');return v}
function ihIsIP(v){return /^(\d{1,3}\.){3}\d{1,3}$/.test(v)&&v.split('.').every(o=>+o<256)||/^[0-9a-f:]+:[0-9a-f:]*$/i.test(v)&&(v.match(/:/g)||[]).length>=2}
function ihIsHash(v){return /^[a-f0-9]{32}$|^[a-f0-9]{40}$|^[a-f0-9]{64}$/i.test(v)}
function ihIsASN(v){return /^as\d{1,10}$/i.test(v)}
function ihHashAlg(h){return {32:'MD5',40:'SHA-1',64:'SHA-256'}[h.length]||'hash'}
function ihDomainOf(u){try{return new URL(/^[a-z]+:/i.test(u)?u:'https://'+u).hostname.toLowerCase().replace(/^www\./,'')}catch(e){return null}}
function ihPrivateIP(ip){return /^(10\.|127\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1$|f[cde])/i.test(ip)}
function ihClassify(v){v=String(v).trim();if(!v)return null;if(/^[\w.+\-]+@[\w\-]+(?:\.[\w\-]+)+$/.test(v))return 'email';if(ihIsASN(v))return 'asn';if(ihIsHash(v))return 'hash';if(/^https?:\/\//i.test(v))return 'url';const bare=v.replace(/^https?:\/\//i,'').replace(/\/.*$/,'');if(ihIsIP(bare))return 'ip';if(/^\+?[\d ()\-]{7,}$/.test(v))return 'phone';if(/^(?:[a-z0-9\-]+\.)+[a-z]{2,}$/i.test(bare))return 'domain';return 'url'}
function intelIndicators(){return xc('ihInd',()=>{
  const m=new Map();const add=(type,raw,ev,where)=>{if(!raw)return;raw=String(raw).trim();if(!raw)return;const key=type+':'+raw.toLowerCase();let x=m.get(key);if(!x){x={type,value:raw,occ:[],priv:type==='ip'&&ihPrivateIP(raw)};m.set(key,x)}if(ev&&!x.occ.some(o=>o.ev===ev&&o.where===where))x.occ.push({ev,where})};
  // reuse url/email/phone from the OSINT collector
  for(const i of collectIndicators()){if(i.type==='url'){add('url',i.value,null);const d=ihDomainOf(i.value);if(d)i.occ.forEach(o=>add('domain',d,o.ev,o.where))}else i.occ.forEach(o=>add(i.type,i.value,o.ev,o.where));if(!i.occ.length)add(i.type,i.value,null)}
  for(const ev of S.evidence){const R=ev.R;if(!R)continue;
    for(const i of R.ids){if(i.role==='ip')add('ip',ihNormIP(i.value),ev,t('role.ip'));else if(i.role==='domain')add('domain',String(i.value).toLowerCase(),ev,t('role.domain'));else if(i.role==='host'||i.role==='device')add('host',i.value,ev,t('role.'+i.role));else if(i.role==='asn'||/^AS\d+$/i.test(i.value))add('asn',i.value.toUpperCase(),ev,t('role.'+i.role))}
    for(const g of Object.values(R.groups||{}))for(const v of Object.values(g)){const s=String(v);(s.match(/\bAS\d{2,7}\b/g)||[]).forEach(a=>add('asn',a.toUpperCase(),ev,t('ih.meta')))}
    if(ev.hashes){['sha256','sha1','md5'].forEach(a=>{if(ev.hashes[a])add('hash',ev.hashes[a].toLowerCase(),ev,ihHashAlg(ev.hashes[a])+' · '+ev.name)})}}
  for(const tg of S.targets){const ty=ihClassify(tg.value)||(tg.type==='email'?'email':tg.type==='phone'?'phone':'url');const val=ty==='ip'||ty==='domain'||ty==='hash'?tg.value.replace(/^https?:\/\//i,'').replace(/\/$/,''):tg.value;add(ty,val,null,t('app.targets'))}
  for(const r of S.intel){if(r.ind&&r.ind.value)add(r.ind.type,r.ind.value,null,t('ih.imported'))}
  const order={ip:0,domain:1,host:2,url:3,hash:4,email:5,asn:6,phone:7};
  return [...m.values()].sort((a,b)=>(order[a.type]-order[b.type])||b.occ.length-a.occ.length||a.value.localeCompare(b.value));
})}
function intelIndFor(type,value){return intelIndicators().find(x=>x.type===type&&x.value.toLowerCase()===String(value).toLowerCase())}

/* ---------- external service registry (studied from each tool's public look-up endpoints) ---------- */
const IH_CATS=['reputation','infra','web','source','certs','archive','dns','directory'];
const IH_SVC=[
 // IP / host reputation & threat intel
 {id:'abuseipdb',name:'AbuseIPDB',cat:'reputation',types:['ip'],note:'ih.s.abuseipdb',u:v=>'https://www.abuseipdb.com/check/'+encodeURIComponent(v)},
 {id:'greynoise',name:'GreyNoise',cat:'reputation',types:['ip'],note:'ih.s.greynoise',u:v=>'https://viz.greynoise.io/ip/'+encodeURIComponent(v)},
 {id:'talos',name:'Cisco Talos',cat:'reputation',types:['ip','domain'],note:'ih.s.talos',u:v=>'https://talosintelligence.com/reputation_center/lookup?search='+encodeURIComponent(v)},
 {id:'criminalip',name:'Criminal IP',cat:'reputation',types:['ip','domain'],note:'ih.s.criminalip',u:(v,ty)=>ty==='domain'?'https://www.criminalip.io/domain/report?query='+encodeURIComponent(v):'https://www.criminalip.io/asset/report/'+encodeURIComponent(v)},
 {id:'vt',name:'VirusTotal',cat:'reputation',types:['ip','domain','url','hash'],note:'ih.s.vt',u:(v,ty)=>ty==='ip'?'https://www.virustotal.com/gui/ip-address/'+encodeURIComponent(v):ty==='domain'?'https://www.virustotal.com/gui/domain/'+encodeURIComponent(v):ty==='hash'?'https://www.virustotal.com/gui/file/'+encodeURIComponent(v):'https://www.virustotal.com/gui/search/'+encodeURIComponent(v)},
 // exposed services / attack surface
 {id:'shodan',name:'Shodan',cat:'infra',types:['ip','domain','asn'],note:'ih.s.shodan',u:(v,ty)=>ty==='ip'?'https://www.shodan.io/host/'+encodeURIComponent(v):ty==='asn'?'https://www.shodan.io/search?query='+encodeURIComponent('asn:'+v):'https://www.shodan.io/search?query='+encodeURIComponent('hostname:'+v)},
 {id:'leakix',name:'LeakIX',cat:'infra',types:['ip','domain'],note:'ih.s.leakix',u:(v,ty)=>ty==='domain'?'https://leakix.net/domain/'+encodeURIComponent(v):'https://leakix.net/host/'+encodeURIComponent(v)},
 {id:'ipinfo',name:'IPinfo',cat:'infra',types:['ip','asn'],note:'ih.s.ipinfo',u:v=>'https://ipinfo.io/'+encodeURIComponent(v.replace(/^AS/i,'AS'))},
 {id:'bgphe',name:'bgp.he.net',cat:'infra',types:['ip','asn'],note:'ih.s.bgphe',u:v=>'https://bgp.he.net/'+(/^AS/i.test(v)?v.toUpperCase():'ip/'+v)},
 {id:'censys',name:'Censys Search',cat:'infra',types:['ip','domain'],note:'ih.s.censys',u:(v,ty)=>ty==='ip'?'https://search.censys.io/hosts/'+encodeURIComponent(v):'https://search.censys.io/search?resource=hosts&q='+encodeURIComponent(v)},
 // web page / URL analysis
 {id:'urlscan',name:'urlscan.io',cat:'web',types:['url','domain','ip'],note:'ih.s.urlscan',u:(v,ty)=>ty==='url'?'https://urlscan.io/search/#'+encodeURIComponent('page.url:"'+v+'"'):ty==='ip'?'https://urlscan.io/search/#'+encodeURIComponent('page.ip:'+v):'https://urlscan.io/domain/'+encodeURIComponent(v)},
 {id:'publicwww',name:'PublicWWW',cat:'source',types:['domain','url'],note:'ih.s.publicwww',u:(v,ty)=>'https://publicwww.com/websites/%22'+encodeURIComponent(ty==='url'?v:v)+'%22/'},
 {id:'wayback',name:'Wayback Machine',cat:'archive',types:['url','domain'],note:'ih.s.wayback',u:(v,ty)=>ty==='domain'?'https://web.archive.org/web/*/'+encodeURIComponent(v)+'/*':'https://web.archive.org/web/*/'+encodeURIComponent(v)},
 {id:'urlhaus',name:'URLhaus',cat:'reputation',types:['url','domain'],note:'ih.s.urlhaus',u:v=>'https://urlhaus.abuse.ch/browse.php?search='+encodeURIComponent(v)},
 // certificates / DNS / passive
 {id:'crtsh',name:'crt.sh',cat:'certs',types:['domain'],note:'ih.s.crtsh',u:v=>'https://crt.sh/?q='+encodeURIComponent(v)},
 {id:'securitytrails',name:'SecurityTrails',cat:'dns',types:['domain','ip'],note:'ih.s.securitytrails',u:(v,ty)=>ty==='ip'?'https://securitytrails.com/list/ip/'+encodeURIComponent(v):'https://securitytrails.com/domain/'+encodeURIComponent(v)+'/dns'},
 {id:'viewdns',name:'ViewDNS',cat:'dns',types:['domain','ip'],note:'ih.s.viewdns',u:(v,ty)=>ty==='ip'?'https://viewdns.info/reverseip/?host='+encodeURIComponent(v)+'&t=1':'https://viewdns.info/iphistory/?domain='+encodeURIComponent(v)},
 {id:'rdap',name:'RDAP / WHOIS',cat:'dns',types:['domain','ip','asn'],note:'ih.s.rdap',u:(v,ty)=>ty==='ip'?'https://rdap.org/ip/'+encodeURIComponent(v):ty==='asn'?'https://rdap.org/autnum/'+encodeURIComponent(v.replace(/^AS/i,'')):'https://rdap.org/domain/'+encodeURIComponent(v)},
 {id:'dnsgoogle',name:'Google DNS',cat:'dns',types:['domain'],note:'ih.s.dnsgoogle',u:v=>'https://dns.google/query?name='+encodeURIComponent(v)},
 // file / malware
 {id:'bazaar',name:'MalwareBazaar',cat:'reputation',types:['hash'],note:'ih.s.bazaar',u:v=>'https://bazaar.abuse.ch/browse.php?search='+encodeURIComponent(v)},
 // breach exposure (email) — kept conservative: no profiling, just a breach check and the mail domain
 {id:'hibp',name:'Have I Been Pwned',cat:'reputation',types:['email'],note:'ih.s.hibp',u:v=>'https://haveibeenpwned.com/account/'+encodeURIComponent(v)},
 // OSINT Framework + general search (directory)
 {id:'osintfw',name:'OSINT Framework',cat:'directory',types:['ip','domain','url','email','host','hash','asn','phone'],note:'ih.s.osintfw',u:()=>'https://osintframework.com/'},
 {id:'gsearch',name:'Google',cat:'directory',types:['ip','domain','url','email','host','hash','asn','phone'],note:'ih.s.gsearch',u:v=>'https://www.google.com/search?q='+encodeURIComponent('"'+v+'"')},
];
const IH_CAT_IC={reputation:'🛡',infra:'🌐',web:'🔎',source:'</>',certs:'🔐',archive:'🕰',dns:'🧭',directory:'🗂'};
function ihServicesFor(type){return IH_SVC.filter(s=>s.types.includes(type))}

/* ---------- confirmed opener (nothing is sent until the user confirms) ---------- */
function ihOpen(url,label){if(!/^https?:/i.test(url)){toast(t('ih.badurl'));return}
  if(confirm(t('ih.openq',{s:label,u:url}))){window.open(url,'_blank','noopener,noreferrer');try{logC('c.intel_open',label,url.slice(0,160))}catch(e){}}}
function ihOpenMany(list){if(!list.length)return;if(!confirm(t('ih.openmanyq',{n:list.length})))return;
  list.forEach(([label,url],i)=>setTimeout(()=>{window.open(url,'_blank','noopener,noreferrer')},i*250));try{logC('c.intel_open',t('ih.batch'),list.length+' ×')}catch(e){}}

/* ---------- imported intelligence records ---------- */
function ihRec(o){return Object.assign({id:uid(),ts:Date.now(),fields:[],tags:[],summary:'',sev:'info'},o)}
function ihAdd(rec){S.intel.push(rec);return rec}
function ihFor(type,value){const v=String(value).toLowerCase();return S.intel.filter(r=>r.ind&&r.ind.type===type&&String(r.ind.value).toLowerCase()===v)}
function ihSevOf(score){return score>=75?'high':score>=40?'med':score>=1?'low':'info'}
function ihReindex(){try{XREV++}catch(e){}BUS.emit('intel');BUS.emit('change')}

/* ---------- importers: normalise provider exports into records ---------- */
function ihNum(x){return typeof x==='number'?x:(x!=null&&!isNaN(+x)?+x:null)}
function ihProvider(j){
  if(j==null||typeof j!=='object')return null;
  if(j.ip_str!==undefined&&(j.ports!==undefined||j.data!==undefined))return 'shodan';
  if(j.data&&j.data.abuseConfidenceScore!==undefined)return 'abuseipdb';
  if(j.abuseConfidenceScore!==undefined)return 'abuseipdb2';
  if(j.noise!==undefined&&(j.classification!==undefined||j.riot!==undefined))return 'greynoise';
  if(j.page&&j.page.url&&(j.verdicts!==undefined||j.task!==undefined))return 'urlscan';
  if(j.ip!==undefined&&(j.org!==undefined||j.asn!==undefined||j.loc!==undefined)&&j.abuseConfidenceScore===undefined&&j.noise===undefined)return 'ipinfo';
  return null;
}
function ihParse(json,fname){const recs=[];const items=Array.isArray(json)?json:(json&&Array.isArray(json.results)?json.results:(json&&Array.isArray(json.data)&&json.data[0]&&typeof json.data[0]==='object'&&(json.data[0].ipAddress||json.data[0].ip)?json.data:[json]));
  for(const j of items){const p=ihProvider(j);if(!p){continue}recs.push(...ihOne(p,j,fname))}
  return recs;
}
function ihOne(p,j,fname){const F=[];const push=(k,v)=>{if(v!=null&&v!=='')F.push([k,String(v)])};
  if(p==='shodan'){const ip=j.ip_str;const ports=j.ports||(j.data||[]).map(d=>d.port);const prods=[...new Set((j.data||[]).map(d=>d.product).filter(Boolean))];
    push(t('ih.f.org'),j.org);push('ASN',j.asn);push(t('ih.f.isp'),j.isp);push(t('ih.f.country'),j.country_name||j.country_code);push(t('ih.f.os'),j.os);push(t('ih.f.ports'),(ports||[]).join(', '));push(t('ih.f.products'),prods.join(', '));push(t('ih.f.host'),(j.hostnames||[]).join(', '));push(t('ih.f.vulns'),(j.vulns||[]).join(', '));
    const nv=(j.vulns||[]).length;return [ihRec({ind:{type:'ip',value:ip},svc:'shodan',title:'Shodan · '+ip,summary:(ports||[]).length+' '+t('ih.ports')+(prods.length?' · '+prods.slice(0,3).join(', '):''),sev:nv?'high':(ports||[]).length>5?'med':'low',fields:F,src:fname,raw:j})]}
  if(p==='abuseipdb'||p==='abuseipdb2'){const d=p==='abuseipdb'?j.data:j;const sc=ihNum(d.abuseConfidenceScore)||0;
    push(t('ih.f.score'),sc+' / 100');push(t('ih.f.country'),d.countryCode);push(t('ih.f.isp'),d.isp);push(t('ih.f.usage'),d.usageType);push(t('ih.f.domain'),d.domain);push(t('ih.f.reports'),d.totalReports);push(t('ih.f.lastreport'),d.lastReportedAt);push('Tor',d.isTor);
    return [ihRec({ind:{type:'ip',value:d.ipAddress},svc:'abuseipdb',title:'AbuseIPDB · '+d.ipAddress,summary:t('ih.f.score')+' '+sc+'/100 · '+(d.totalReports||0)+' '+t('ih.reports'),sev:ihSevOf(sc),fields:F,src:fname,raw:j})]}
  if(p==='greynoise'){push(t('ih.f.class'),j.classification);push(t('ih.f.noise'),j.noise);push('RIOT',j.riot);push(t('ih.f.actor'),j.name);push(t('ih.f.lastseen'),j.last_seen);push(t('ih.f.org'),j.metadata&&j.metadata.organization);
    return [ihRec({ind:{type:'ip',value:j.ip},svc:'greynoise',title:'GreyNoise · '+j.ip,summary:(j.classification||'—')+(j.name?' · '+j.name:''),sev:j.classification==='malicious'?'high':j.classification==='benign'?'low':'med',fields:F,src:fname,raw:j})]}
  if(p==='urlscan'){const pg=j.page||{};push('URL',pg.url);push(t('ih.f.domain'),pg.domain);push('IP',pg.ip);push(t('ih.f.server'),pg.server);push(t('ih.f.country'),pg.country);push('ASN',pg.asn);const vr=j.verdicts&&j.verdicts.overall;push(t('ih.f.malicious'),vr?vr.malicious:null);push(t('ih.f.score'),vr?vr.score:null);
    const mal=vr&&vr.malicious;return [ihRec({ind:{type:'url',value:pg.url},svc:'urlscan',title:'urlscan · '+(pg.domain||pg.url),summary:(mal?t('ih.malicious'):t('ih.clean'))+(pg.ip?' · '+pg.ip:''),sev:mal?'high':'low',fields:F,src:fname,raw:j})]}
  if(p==='ipinfo'){push(t('ih.f.host'),j.hostname);push(t('ih.f.org'),j.org);push('ASN',(j.asn&&(j.asn.asn||j.asn))||null);push(t('ih.f.city'),[j.city,j.region].filter(Boolean).join(', '));push(t('ih.f.country'),j.country);push(t('ih.f.loc'),j.loc);push(t('ih.f.company'),j.company&&j.company.name);push('VPN/Proxy',j.privacy&&(j.privacy.vpn||j.privacy.proxy||j.privacy.hosting)?t('ui.yes'):null);
    return [ihRec({ind:{type:'ip',value:j.ip},svc:'ipinfo',title:'IPinfo · '+j.ip,summary:[j.city,j.country,j.org].filter(Boolean).slice(0,3).join(' · '),sev:'info',fields:F,src:fname,raw:j,loc:j.loc})]}
  return [];
}
/* generic IOC extractor (plain text / CSV) → new indicators as targets */
function ihExtractIOC(text){const out={ip:new Set(),domain:new Set(),hash:new Set(),url:new Set(),email:new Set()};
  (text.match(/https?:\/\/[^\s"'<>)]+/gi)||[]).forEach(u=>out.url.add(u));
  (text.match(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g)||[]).forEach(v=>{if(ihIsIP(v)&&!ihPrivateIP(v))out.ip.add(v)});
  (text.match(/\b[a-f0-9]{64}\b|\b[a-f0-9]{40}\b|\b[a-f0-9]{32}\b/gi)||[]).forEach(h=>out.hash.add(h.toLowerCase()));
  (text.match(/[\w.+\-]+@[\w\-]+(?:\.[\w\-]+)+/g)||[]).forEach(e=>out.email.add(e.toLowerCase()));
  const noUrls=text.replace(/https?:\/\/[^\s"'<>)]+/gi,' ');(noUrls.match(/\b(?:[a-z0-9\-]+\.)+[a-z]{2,}\b/gi)||[]).forEach(d=>{d=d.toLowerCase();if(!/\.(png|jpe?g|gif|svg|webp|ico|css|js|mjs|txt|pdf|docx?|xlsx?|pptx?|zip|rar|7z|gz|exe|dll|msi|bin|dat|bat|cmd|ps1|scr|apk|dmg|iso|html?|php|aspx?)$/i.test(d)&&!out.ip.has(d)&&!/^\d+\.\d+$/.test(d))out.domain.add(d)});
  return out;
}
async function ihImportFiles(files,w){let n=0,ioc=0;const added=[];
  for(const f of files){let txt='';try{txt=await f.text()}catch(e){continue}let json=null;try{json=JSON.parse(txt)}catch(e){}
    if(json){const recs=ihParse(json,f.name);recs.forEach(r=>{ihAdd(r);added.push(r);n++;if(r.ind)addTarget(ihTargetType(r.ind.type),r.ind.value,true)})}
    if(!json||!ihParse(json,f.name).length){const io=ihExtractIOC(txt);for(const ty of ['ip','domain','hash','url','email']){for(const v of io[ty]){if(addTarget(ihTargetType(ty),v,true))ioc++}}}}
  if(n||ioc){logC('c.intel_import',(w&&w._src)||t('ih.import'),t('ih.importlog',{n,i:ioc}));saveCase();ihReindex()}
  return {n,ioc,added};
}
function ihTargetType(ty){return ty==='ip'||ty==='hash'||ty==='domain'||ty==='host'||ty==='asn'?'url':ty==='email'?'email':ty==='phone'?'phone':'url'}

/* ---------- app ---------- */
const IH_TYPE_IC={ip:'🌐',domain:'🔗',host:'🖥',url:'🔗',email:'@',hash:'#',asn:'🛰',phone:'☎'};
APPS.intel={icon:'graph',w:1080,h:760,on:['change','lang','intel','targets','settings'],render(c,w){
  w.tab=w.tab||'ind';w.q=w.q||'';w.ft=w.ft||'';
  c.innerHTML=`<div class="intro"><div class="intro-ic">${icon('graph')}</div><div><b>${esc(t('ih.title'))}</b><p>${esc(t('ih.intro'))}</p></div><button class="btn sm intro-act" data-x>${esc(t('ui.ok'))}</button></div>
   <div class="tabs">${[['ind','ih.tab.ind'],['res','ih.tab.res'],['imp','ih.tab.imp'],['svc','ih.tab.svc']].map(([k,l])=>`<button data-tab="${k}" class="${w.tab===k?'on':''}">${esc(t(l))}${k==='res'&&S.intel.length?' ('+S.intel.length+')':''}</button>`).join('')}</div>
   <div id="ihb"></div>`;
  const intro=$('.intro [data-x]',c);intro&&(intro.onclick=()=>$('.intro',c).remove());
  $$('[data-tab]',c).forEach(b=>b.onclick=()=>{w.tab=b.dataset.tab;renderWin('intel')});
  const B=$('#ihb',c);
  if(w.tab==='ind')ihTabInd(B,w);else if(w.tab==='res')ihTabRes(B,w);else if(w.tab==='imp')ihTabImp(B,w);else ihTabSvc(B,w);
}};
function ihTabInd(B,w){const inds=intelIndicators();const types=[...new Set(inds.map(i=>i.type))];
  const L=inds.filter(i=>(!w.ft||i.type===w.ft)&&(!w.q||i.value.toLowerCase().includes(w.q.toLowerCase())));
  if(!w.selk&&L.length)w.selk=L[0].type+':'+L[0].value;
  const sel=inds.find(i=>i.type+':'+i.value===w.selk)||L[0];
  B.innerHTML=`<div class="row" style="margin-bottom:8px"><input class="in grow" id="ihq" placeholder="${esc(t('ih.find'))}" value="${esc(w.q)}"></div>
   <div class="chips" style="margin-bottom:8px"><button class="chip${!w.ft?' on':''}" data-ft="">${esc(t('ui.alltypes'))} (${inds.length})</button>${types.map(ty=>`<button class="chip${w.ft===ty?' on':''}" data-ft="${ty}">${IH_TYPE_IC[ty]||''} ${esc(t('ih.t.'+ty))} (${inds.filter(i=>i.type===ty).length})</button>`).join('')}</div>
   ${!inds.length?`<div class="empty"><b>${esc(t('ih.noind'))}</b>${esc(t('ih.noind2'))}</div>`:`<div class="tsplit"><div class="col tlist" style="gap:3px">${L.slice(0,500).map(i=>{const nr=ihFor(i.type,i.value).length;return `<button class="sapp${sel&&i.value===sel.value&&i.type===sel.type?' on':''}" data-k="${esc(i.type+':'+i.value)}"><span class="ic">${IH_TYPE_IC[i.type]||'•'}</span><span class="grow" style="min-width:0"><b class="mono" style="overflow-wrap:anywhere">${esc(i.value)}</b><small>${esc(t('ih.t.'+i.type))}${i.occ.length?' · '+i.occ.length+' '+t('ih.infiles'):''}${nr?' · '+nr+' '+t('ih.recs'):''}${i.priv?' · '+t('ih.private'):''}</small></span></button>`}).join('')}</div><div id="ihd"></div></div>`}`;
  $('#ihq',B).oninput=debounce(()=>{w.q=$('#ihq',B).value;w.selk=null;ihTabInd(B,w);const n=$('#ihq',B);n&&n.focus()},250);
  $$('[data-ft]',B).forEach(b=>b.onclick=()=>{w.ft=b.dataset.ft;w.selk=null;ihTabInd(B,w)});
  $$('[data-k]',B).forEach(b=>b.onclick=()=>{w.selk=b.dataset.k;ihTabInd(B,w)});
  if(sel)ihDetail($('#ihd',B),sel,w);
}
function ihDetail(d,ind,w){if(!d)return;const svcs=ihServicesFor(ind.type);const cats=IH_CATS.filter(cat=>svcs.some(s=>s.cat===cat));const recs=ihFor(ind.type,ind.value);
  const allLinks=svcs.map(s=>[s.name,s.u(ind.value,ind.type)]);
  d.innerHTML=`<div class="row" style="align-items:center;gap:8px;margin-bottom:6px"><span class="ic" style="font-size:20px">${IH_TYPE_IC[ind.type]||'•'}</span><div class="grow"><div class="mono" style="font-weight:600;overflow-wrap:anywhere">${esc(ind.value)}</div><small class="muted">${esc(t('ih.t.'+ind.type))}${ind.occ.length?' · '+ind.occ.length+' '+t('ih.infiles'):''}</small></div><button class="btn sm" id="ihcp">${esc(t('ctx.copy'))}</button><button class="btn sm" id="ihtg">★ ${esc(t('tg2.tag'))}</button></div>
   ${ind.priv?`<p class="small muted">${esc(t('ih.privnote'))}</p>`:''}
   <h4 class="h">${esc(t('ih.lookups'))} <span class="muted small">${svcs.length}</span></h4><p class="small muted" style="margin:0 0 6px">${esc(t('ih.lookupnote'))}</p>
   ${cats.map(cat=>`<div class="ihcat"><div class="ihcath">${IH_CAT_IC[cat]} ${esc(t('ih.c.'+cat))}</div><div class="row wrap">${svcs.filter(s=>s.cat===cat).map(s=>`<button class="btn sm ihlk" data-u="${esc(s.u(ind.value,ind.type))}" data-n="${esc(s.name)}" title="${esc(t(s.note))}">${esc(s.name)} ↗</button>`).join('')}</div></div>`).join('')}
   <div class="row" style="margin-top:8px"><button class="btn sm" id="ihall">↗ ${esc(t('ih.openall',{n:allLinks.length}))}</button></div>
   <h4 class="h" style="margin-top:14px">${esc(t('ih.imported'))} <span class="muted small">${recs.length}</span></h4>
   ${recs.length?recs.map(r=>ihRecCard(r)).join(''):`<p class="small muted">${esc(t('ih.norec'))} <button class="lnk" id="ihgoimp">${esc(t('ih.goimp'))}</button></p>`}
   ${ind.occ.length?`<h4 class="h" style="margin-top:12px">${esc(t('tg.occ'))} (${ind.occ.length})</h4><div class="col" style="gap:3px">${ind.occ.slice(0,40).map(o=>`<button class="wxlk" data-ev="${o.ev.id}"><span class="grow"><b>${esc(o.ev.name)}</b><small>${esc(o.where||'')}</small></span></button>`).join('')}</div>`:''}`;
  $('#ihcp',d).onclick=()=>copyText(ind.value);
  $('#ihtg',d).onclick=()=>{const occ=ind.occ[0];if(addTag({kind:occ?'ev':'target',ref:occ?occ.ev.id:(addTarget(ihTargetType(ind.type),ind.value,true)||{}).id,evId:occ&&occ.ev.id,evName:occ&&occ.ev.name,label:ind.value,cat:'key'}))toast(t('tg2.tagged'));else toast(t('sp.already'))};
  $$('.ihlk',d).forEach(b=>b.onclick=()=>ihOpen(b.dataset.u,b.dataset.n));
  $('#ihall',d).onclick=()=>ihOpenMany(allLinks);
  const gi=$('#ihgoimp',d);gi&&(gi.onclick=()=>{w.tab='imp';renderWin('intel')});
  $$('[data-ev]',d).forEach(b=>b.onclick=()=>openApp('inspector',b.dataset.ev));
  $$('[data-rdel]',d).forEach(b=>b.onclick=()=>{S.intel=S.intel.filter(r=>r.id!==b.dataset.rdel);saveCase();ihReindex();ihTabInd(d.closest('#ihb'),w)});
}
const IH_SEVCLS={high:'sev-high',med:'sev-med',low:'sev-ok',info:''};
function ihRecCard(r){return `<div class="card ihrec" style="margin:4px 0"><div class="row" style="align-items:center;gap:8px"><span class="ihbadge ${IH_SEVCLS[r.sev]||''}">${esc(ihSvcName(r.svc))}</span><div class="grow"><b>${esc(r.title||'')}</b>${r.summary?`<div class="small">${esc(r.summary)}</div>`:''}</div><span class="muted small">${esc(fmtDate?fmtDate(r.ts):'')}</span><button class="tkx" data-rdel="${r.id}" title="${esc(t('ui.delete'))}" aria-label="${esc(t('ui.delete'))}">${icon('close')}</button></div>
   ${r.fields&&r.fields.length?`<table class="t stack small" style="margin-top:6px">${r.fields.map(([k,v])=>`<tr><th>${esc(k)}</th><td class="mono" style="overflow-wrap:anywhere">${esc(v)}</td></tr>`).join('')}</table>`:''}
   ${r.src?`<p class="small muted" style="margin:4px 0 0">${esc(t('ih.from',{s:r.src}))}</p>`:''}</div>`}
function ihSvcName(id){const s=IH_SVC.find(x=>x.id===id);return s?s.name:id}
function ihTabRes(B,w){const L=S.intel.slice().sort((a,b)=>b.ts-a.ts).filter(r=>!w.rf||r.svc===w.rf);const svcs=[...new Set(S.intel.map(r=>r.svc))];
  B.innerHTML=`${!S.intel.length?`<div class="empty"><b>${esc(t('ih.nores'))}</b>${esc(t('ih.nores2'))} <button class="lnk" id="ihgoimp2">${esc(t('ih.goimp'))}</button></div>`:`<div class="row" style="justify-content:space-between;margin-bottom:8px"><div class="chips"><button class="chip${!w.rf?' on':''}" data-rf="">${esc(t('ui.all'))} (${S.intel.length})</button>${svcs.map(s=>`<button class="chip${w.rf===s?' on':''}" data-rf="${s}">${esc(ihSvcName(s))} (${S.intel.filter(r=>r.svc===s).length})</button>`).join('')}</div><button class="btn sm" id="ihexp">${icon('dl')} ${esc(t('ih.export'))}</button></div>
   <div class="col" style="gap:4px">${L.map(r=>`<div class="ihrw"><button class="wxlk grow" data-go="${esc(r.ind.type+':'+r.ind.value)}"><span class="ihbadge ${IH_SEVCLS[r.sev]||''}">${esc(ihSvcName(r.svc))}</span><span class="grow" style="min-width:0"><b>${esc(r.title)}</b><small>${esc(r.summary||'')}</small></span><span class="mono small muted">${esc(r.ind.value)}</span></button><button class="tkx" data-rdel="${r.id}" aria-label="${esc(t('ui.delete'))}">${icon('close')}</button></div>`).join('')}</div>`}`;
  const g2=$('#ihgoimp2',B);g2&&(g2.onclick=()=>{w.tab='imp';renderWin('intel')});
  $$('[data-rf]',B).forEach(b=>b.onclick=()=>{w.rf=b.dataset.rf;ihTabRes(B,w)});
  $$('[data-go]',B).forEach(b=>b.onclick=()=>{w.selk=b.dataset.go;w.tab='ind';w.ft='';renderWin('intel')});
  $$('[data-rdel]',B).forEach(b=>b.onclick=()=>{S.intel=S.intel.filter(r=>r.id!==b.dataset.rdel);saveCase();ihReindex();ihTabRes(B,w)});
  const xp=$('#ihexp',B);xp&&(xp.onclick=()=>ihExport());
}
function ihExport(){const rows=S.intel.map(r=>({service:ihSvcName(r.svc),indicator_type:r.ind.type,indicator:r.ind.value,title:r.title,summary:r.summary,severity:r.sev,when:new Date(r.ts).toISOString(),source:r.src||'',fields:(r.fields||[]).map(f=>f[0]+'='+f[1]).join(' | ')}));
  const stamp=new Date().toISOString().slice(0,10);download('inteligencia_'+stamp+'.json',JSON.stringify({app:'Omega OS',version:APP_VERSION,exported:new Date().toISOString(),records:rows},null,2),'application/json')}
function ihTabImp(B,w){B.innerHTML=`<div class="card"><h4 class="h">${esc(t('ih.imp.title'))}</h4><p class="small">${esc(t('ih.imp.desc'))}</p>
   <div class="ihdrop" id="ihdrop"><p>${esc(t('ih.imp.drop'))}</p><button class="btn" id="ihpick">${icon('plus')} ${esc(t('ih.imp.pick'))}</button></div>
   <details style="margin-top:8px"><summary><b>${esc(t('ih.imp.paste'))}</b></summary><textarea class="in" id="ihpaste" rows="6" placeholder="${esc(t('ih.imp.pasteph'))}" style="margin-top:6px;font-family:var(--mono)"></textarea><div class="row" style="margin-top:6px"><button class="btn sm" id="ihpb">${esc(t('ih.imp.parse'))}</button></div></details>
   <h4 class="h" style="margin-top:12px">${esc(t('ih.imp.supp'))}</h4><div class="albs">${['Shodan','AbuseIPDB','GreyNoise','urlscan.io','IPinfo','VirusTotal'].map(s=>`<span class="alb">${esc(s)} JSON</span>`).join('')}<span class="alb">IOC / CSV</span></div>
   <p class="small muted" style="margin-top:8px">${esc(t('ih.imp.note'))}</p><div id="ihres"></div></div>`;
  const pick=()=>{const i=document.createElement('input');i.type='file';i.multiple=true;i.accept='.json,.csv,.txt,.ioc,application/json,text/csv,text/plain';i.onchange=async()=>{w._src=[...i.files].map(f=>f.name).join(', ');const r=await ihImportFiles([...i.files],w);ihImpResult(B,r,w)};i.click()};
  $('#ihpick',B).onclick=pick;
  const dz=$('#ihdrop',B);dz.ondragover=e=>{e.preventDefault();dz.classList.add('over')};dz.ondragleave=()=>dz.classList.remove('over');
  dz.ondrop=async e=>{e.preventDefault();dz.classList.remove('over');const fs=[...(e.dataTransfer.files||[])];if(fs.length){w._src=fs.map(f=>f.name).join(', ');const r=await ihImportFiles(fs,w);ihImpResult(B,r,w)}};
  $('#ihpb',B).onclick=async()=>{const txt=$('#ihpaste',B).value.trim();if(!txt)return;w._src=t('ih.pasted');let json=null;try{json=JSON.parse(txt)}catch(e){}let n=0,ioc=0;
    if(json){ihParse(json,t('ih.pasted')).forEach(r=>{ihAdd(r);n++;addTarget(ihTargetType(r.ind.type),r.ind.value,true)})}
    if(!n){const io=ihExtractIOC(txt);for(const ty of ['ip','domain','hash','url','email'])for(const v of io[ty])if(addTarget(ihTargetType(ty),v,true))ioc++}
    if(n||ioc){logC('c.intel_import',t('ih.pasted'),t('ih.importlog',{n,i:ioc}));saveCase();ihReindex()}ihImpResult(B,{n,ioc},w)};
}
function ihImpResult(B,r,w){const d=$('#ihres',B);if(!d)return;if(!r.n&&!r.ioc){d.innerHTML=`<p class="small warn" style="margin-top:8px">${esc(t('ih.imp.none'))}</p>`;return}
  d.innerHTML=`<div class="card" style="margin-top:10px;border-color:var(--ok,#5a8)"><b>✓ ${esc(t('ih.imp.ok'))}</b><p class="small">${esc(t('ih.imp.okd',{n:r.n,i:r.ioc}))}</p><div class="row">${r.n?`<button class="btn sm" id="ihseeres">${esc(t('ih.tab.res'))}</button>`:''}${r.ioc?`<button class="btn sm" id="ihseeind">${esc(t('ih.tab.ind'))}</button>`:''}</div></div>`;
  const a=$('#ihseeres',d);a&&(a.onclick=()=>{w.tab='res';renderWin('intel')});const b=$('#ihseeind',d);b&&(b.onclick=()=>{w.tab='ind';w.selk=null;renderWin('intel')})}
function ihTabSvc(B,w){const byCat={};IH_SVC.forEach(s=>(byCat[s.cat]=byCat[s.cat]||[]).push(s));
  B.innerHTML=`<p class="small muted">${esc(t('ih.svc.note'))}</p>${IH_CATS.filter(c=>byCat[c]).map(cat=>`<h4 class="h">${IH_CAT_IC[cat]} ${esc(t('ih.c.'+cat))}</h4><div class="col" style="gap:4px">${byCat[cat].map(s=>`<div class="ihrw"><div class="grow"><b>${esc(s.name)}</b> <span class="small muted">${esc(s.note?t(s.note):'')}</span><div class="albs" style="margin-top:3px">${s.types.map(ty=>`<span class="alb">${IH_TYPE_IC[ty]||''} ${esc(t('ih.t.'+ty))}</span>`).join('')}</div></div></div>`).join('')}</div>`).join('')}
   <div class="card" style="margin-top:14px"><b>${esc(t('ih.svc.outtitle'))}</b><p class="small">${esc(t('ih.svc.out'))}</p></div>`;
}
/* ---------- integrate the expanded look-ups into the Targets panel too ---------- */
{const _el=extLinks;extLinks=function(r){const base=_el(r);const type=r.kind==='url'?(ihDomainOf(r.href||r.host||'')?'domain':'url'):r.kind;const val=r.kind==='phone'?(r.e164||r.value):r.kind==='email'?(r.address||r.value):r.kind==='url'?(ihDomainOf(r.href||r.host)||r.href):r.value;
  if(!val)return base;const dtype=r.kind==='url'?'domain':r.kind;const svcs=ihServicesFor(dtype);if(!svcs.length)return base;
  const extra=`<h4 class="h">${esc(t('ih.morelookups'))}</h4><p class="small muted" style="margin:0 0 6px">${esc(t('ih.lookupnote'))}</p><div class="row wrap">${svcs.map(s=>`<button class="btn sm ihtlk" data-u="${esc(s.u(val,dtype))}" data-n="${esc(s.name)}" title="${esc(t(s.note))}">${esc(s.name)} ↗</button>`).join('')}<button class="btn sm" data-ihopen="${esc(dtype+'|'+val)}">${esc(t('app.intel'))} →</button></div>`;
  setTimeout(()=>{$$('.ihtlk').forEach(b=>{if(b._ih)return;b._ih=1;b.onclick=()=>ihOpen(b.dataset.u,b.dataset.n)});$$('[data-ihopen]').forEach(b=>{if(b._ih)return;b._ih=1;b.onclick=()=>{const [ty,v]=b.dataset.ihopen.split('|');const wn=openApp('intel');wn.tab='ind';wn.selk=ty+':'+v;wn.ft='';renderWin('intel')}})},0);
  return base+extra}}
/* spotlight: let the hub be searched/opened by indicator too is handled via the Targets integration */
