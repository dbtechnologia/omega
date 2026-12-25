/* ================= WEB CAPTURES, HAR, CONTACTS, CALENDARS, SHORTCUTS ================= */
const TRACKERS=[['Google Analytics / Tag Manager',/google-analytics\.com|googletagmanager\.com|gtag\(|\bga\(\s*['"]create/],['Meta Pixel',/connect\.facebook\.net|fbq\(/],['Hotjar',/hotjar\.com/],['Microsoft Clarity',/clarity\.ms/],['DoubleClick',/doubleclick\.net/],['TikTok Pixel',/analytics\.tiktok\.com|ttq\.load/],['LinkedIn Insight',/snap\.licdn\.com/],['Yandex Metrica',/mc\.yandex\.ru/],['Matomo / Piwik',/matomo|piwik/],['Segment',/cdn\.segment\.com/],['Mixpanel',/mixpanel/],['Amplitude',/amplitude\.com/],['New Relic',/newrelic|nr-data\.net/],['Sentry',/sentry\.io|sentry-cdn/],['Twitter/X Pixel',/static\.ads-twitter\.com/],['Pinterest Tag',/pintrk\(/]];
function absURL(h,base){try{return new URL(h,base||undefined).href}catch(e){return null}}
function pHTML(text,R,base){
  const g='HTML';const T=text.length>8e6?text.slice(0,8e6):text;
  const sv=T.match(/<!--\s*saved from url=\(\d+\)(\S+?)\s*-->/i);if(sv){base=base||sv[1];put(R,g,t('w.savedfrom'),sv[1]);addId(R,'url',sv[1],'HTML saved-from');addF(R,'info','web_saved',{url:sv[1].slice(0,120)})}
  const ti=T.match(/<title[^>]*>([^<]*)<\/title>/i);if(ti)put(R,g,'title',xmlUn(ti[1]).trim());
  [...T.slice(0,300000).matchAll(/<meta\s+[^>]*(?:name|property|http-equiv)=["']([^"']+)["'][^>]*content=["']([^"']*)["']/gi)].slice(0,80).forEach(m=>{const k=m[1],v=xmlUn(m[2]);put(R,'HTML meta',k,v);
    if(/author/i.test(k))addId(R,'author',v,'HTML meta author');if(/generator/i.test(k)){addId(R,'software',v,'HTML meta generator');checkSw(R,v)}if(/og:url/i.test(k)){addId(R,'url',v,'HTML og:url');base=base||v}
    if(/article:(published|modified)_time/i.test(k))addEv(R,/published/i.test(k)?'create':'modify',parseISO(v),/published/i.test(k)?'e.created':'e.modified','HTML meta '+k)});
  const can=T.match(/<link[^>]+rel=["']canonical["'][^>]*href=["']([^"']+)["']/i)||T.match(/<link[^>]+href=["']([^"']+)["'][^>]*rel=["']canonical["']/i);if(can){addId(R,'url',can[1],'HTML canonical');base=base||can[1]}
  const bh=T.match(/<base[^>]+href=["']([^"']+)["']/i);if(bh)base=absURL(bh[1],base)||base;
  let pageHost='';try{pageHost=new URL(base).hostname}catch(e){}
  if(pageHost)addId(R,'domain',pageHost,'HTML page host');
  const forms=[...T.matchAll(/<form\b([^>]*)>([\s\S]*?)<\/form>/gi)].slice(0,40);
  forms.forEach((f,i)=>{const act=(f[1].match(/action=["']([^"']*)["']/i)||[])[1]||'';const meth=((f[1].match(/method=["']?(\w+)/i)||[])[1]||'get').toUpperCase();const pw=/type=["']?password/i.test(f[2]);const inputs=(f[2].match(/<input\b/gi)||[]).length;
    const abs=absURL(act||'',base);put(R,'HTML · '+t('w.forms'),'#'+(i+1),meth+' '+(abs||act||'—')+' · '+inputs+' input(s)'+(pw?' · password':''));
    if(pw&&abs){let h='';try{h=new URL(abs).hostname}catch(e){}if((pageHost&&h&&registrable(h)!==registrable(pageHost))||/^http:/i.test(abs)||/^data:|^mailto:/i.test(act))addF(R,'high','web_pwform',{action:abs.slice(0,120)})}
    else if(pw&&/^(mailto:|data:|https?:\/\/)/i.test(act)&&!pageHost)addF(R,'high','web_pwform',{action:act.slice(0,120)})});
  const scripts=[...T.matchAll(/<script\b[^>]*src=["']([^"']+)["']/gi)].map(m=>absURL(m[1],base)||m[1]);
  const sh=[...new Set(scripts.map(s=>{try{return new URL(s).hostname}catch(e){return ''}}).filter(Boolean))];if(sh.length)put(R,'HTML',t('w.scripthosts')+' ('+sh.length+')',sh.join('\n'));
  const tr=TRACKERS.filter(([n,re])=>re.test(T)).map(x=>x[0]);if(tr.length){addF(R,'info','web_trackers',{list:tr.join(', ')});put(R,'HTML',t('w.trackers'),tr.join('\n'))}
  const inl=[...T.matchAll(/<script\b(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/gi)].map(m=>m[1]).join('\n');
  if(/\beval\s*\(|\batob\s*\(|unescape\s*\(|String\.fromCharCode\s*\(|document\.write\s*\(\s*unescape|(\\x[0-9a-f]{2}){24}|_0x[0-9a-f]{4,}/i.test(inl))addF(R,'med','web_obf',{});
  if(/<iframe\b[^>]*(width=["']?0["'\s>]|height=["']?0["'\s>]|display\s*:\s*none|visibility\s*:\s*hidden)/i.test(T))addF(R,'med','web_iframe',{});
  const mr=T.match(/<meta[^>]*http-equiv=["']?refresh["']?[^>]*content=["']?\s*\d+\s*;\s*url=([^"'>\s]+)/i);if(mr)addF(R,'med','web_refresh',{url:mr[1].slice(0,120)});
  const loc=T.match(/(?:window\.)?location(?:\.href)?\s*=\s*["'](https?:\/\/[^"']+)["']/i);if(loc)R.urls.push(loc[1]);
  const links=[...new Set([...T.matchAll(/<a\b[^>]*href=["']([^"'#][^"']*)["']/gi)].map(m=>absURL(xmlUn(m[1]),base)).filter(x=>x&&/^https?:/i.test(x)))];
  if(links.length){put(R,'HTML · '+t('g.links'),String(links.length),links.slice(0,150).join('\n'));R.urls.push(...links.slice(0,200));
    const ext=new Set(links.map(l=>{try{return new URL(l).hostname}catch(e){return ''}}).filter(h=>h&&h!==pageHost));put(R,'HTML',t('w.extdomains'),ext.size)}
  const mt=[...T.matchAll(/href=["']mailto:([^"'?]+)/gi)].map(m=>decodeURIComponentSafe(m[1]));R.emails.push(...mt);
  const tel=[...T.matchAll(/href=["']tel:([^"']+)/gi)].map(m=>decodeURIComponentSafe(m[1]));R.phones.push(...tel);
  const wa=[...T.matchAll(/(?:wa\.me\/|api\.whatsapp\.com\/send\?phone=)(\d{8,15})/gi)].map(m=>'+'+m[1]);R.phones.push(...wa);
}
function qpDecode(s){return s.replace(/=\r?\n/g,'').replace(/=([0-9A-F]{2})/gi,(m,h)=>String.fromCharCode(parseInt(h,16)))}
function pMHTML(text,R){
  const hb=text.search(/\r?\n\r?\n/);const head=text.slice(0,hb>0?hb:4000).replace(/\r?\n[ \t]+/g,' ');const hv=n=>{const m=head.match(new RegExp('^'+n+':\\s*(.*)$','mi'));return m?decodeMime(m[1].trim()):''};
  const url=hv('Snapshot-Content-Location')||hv('Content-Location');const g='MHTML';put(R,g,t('w.snapurl'),url);put(R,g,'Subject',hv('Subject'));put(R,g,'From',hv('From'));put(R,g,'Date',hv('Date'));put(R,g,'MIME-Version',hv('MIME-Version'));
  if(url){addId(R,'url',url,'MHTML Snapshot-Content-Location');R.urls.push(url);addF(R,'info','web_saved',{url:url.slice(0,120)})}
  addEv(R,'capture',parseAnyDate(hv('Date')),'e.saved_page','MHTML Date',{detail:url});
  const sw=hv('From');if(sw)addId(R,'software',sw.replace(/[<>]/g,''),'MHTML From');
  const parts=text.split(/\r?\n--[^\r\n]+\r?\n/);const htm=parts.find(p=>/^Content-Type:\s*text\/html/im.test(p.slice(0,600)));
  put(R,g,t('w.parts'),parts.length-1);
  if(htm){const pb=htm.search(/\r?\n\r?\n/);let body=htm.slice(pb+2);const ph=htm.slice(0,pb);if(/quoted-printable/i.test(ph))body=qpDecode(body);try{body=new TextDecoder('utf-8').decode(Uint8Array.from(body,c=>c.charCodeAt(0)&255))}catch(e){}pHTML(body,R,url)}
}
function pHAR(text,R){
  let j;try{j=JSON.parse(text)}catch(e){put(R,'HAR',t('g.parseerr'),e.message);return}
  const L=j.log||{};const g='HAR';put(R,g,'Version',L.version);if(L.creator){const c=(L.creator.name||'')+' '+(L.creator.version||'');put(R,g,'Creator',c);addId(R,'software',c.trim(),'HAR creator')}if(L.browser)put(R,g,'Browser',(L.browser.name||'')+' '+(L.browser.version||''));
  (L.pages||[]).slice(0,200).forEach(p=>{addEv(R,'comm',parseISO(p.startedDateTime),'e.page_load','HAR page',{detail:p.title||p.id});if(/^https?:/i.test(p.title||''))R.urls.push(p.title)});
  const E=L.entries||[];const hosts={};let http=0,red=0,err=0,bytes=0;const ips=new Set(),uas=new Set(),cookies=new Set();
  E.forEach((e,i)=>{const rq=e.request||{},rs=e.response||{};let host='';try{const u=new URL(rq.url);host=u.hostname;if(u.protocol==='http:'&&!/^(localhost|127\.)/.test(host))http++}catch(x){}
    hosts[host]=(hosts[host]||0)+1;if(rs.status>=300&&rs.status<400)red++;if(rs.status>=400||rs.status===0)err++;bytes+=Math.max(0,(rs.content&&rs.content.size)||rs.bodySize||0);if(e.serverIPAddress)ips.add(e.serverIPAddress.replace(/[\[\]]/g,''));
    (rq.headers||[]).forEach(h=>{if(/^user-agent$/i.test(h.name))uas.add(h.value)});(rs.headers||[]).forEach(h=>{if(/^set-cookie$/i.test(h.name))cookies.add(host)});
    if(i<3000)addEv(R,'comm',parseISO(e.startedDateTime),'e.http','HAR',{lp:{method:rq.method||'GET',host:host.slice(0,60)},detail:(rs.status||'')+' '+(rq.url||'').slice(0,160)+(rs.redirectURL?' → '+rs.redirectURL.slice(0,100):''),conf:'high'})});
  const top=Object.entries(hosts).sort((a,b)=>b[1]-a[1]);
  put(R,g,t('w.requests'),E.length);put(R,g,t('w.domains')+' ('+top.length+')',top.slice(0,80).map(([h,n])=>h+' · '+n).join('\n'));put(R,g,t('w.redirects'),red);put(R,g,t('w.errors'),err);put(R,g,t('w.transferred'),fmtSize(bytes));
  if(cookies.size)put(R,g,t('w.cookies'),[...cookies].join('\n'));top.slice(0,40).forEach(([h])=>h&&addId(R,'domain',h,'HAR request host'));ips.forEach(ip=>addId(R,'ip',ip,'HAR serverIPAddress'));uas.forEach(u=>addId(R,'software',u,'HAR User-Agent'));
  top.slice(0,30).forEach(([h])=>h&&R.urls.push('https://'+h+'/'));
  addF(R,'info','har_summary',{n:E.length,d:top.length});if(http)addF(R,'low','har_http',{n:http});
}
function unfoldV(text){return text.replace(/\r?\n[ \t]/g,'').split(/\r?\n/)}
function vParam(line){const i=line.indexOf(':');const head=line.slice(0,i),val=line.slice(i+1);const [name,...params]=head.split(';');return {name:name.toUpperCase().replace(/^ITEM\d+\./,''),params:params.join(';'),val}}
function vDate(v,params){if(!v)return null;const m=v.match(/^(\d{4})-?(\d{2})-?(\d{2})(?:T(\d{2}):?(\d{2}):?(\d{2})?(Z)?)?/);if(!m)return null;const a=[+m[1],+m[2],+m[3],+m[4]||0,+m[5]||0,+m[6]||0];return m[7]?{ms:Date.UTC(a[0],a[1]-1,a[2],a[3],a[4],a[5]),floating:false}:{ms:mkLocal(...a),floating:true}}
function pVCF(text,R){
  let n=0,cur=null;const g='vCard';
  for(const line of unfoldV(text)){const L=vParam(line);
    if(L.name==='BEGIN'&&/VCARD/i.test(L.val)){cur={tel:[],email:[],other:[]};continue}
    if(!cur)continue;
    if(L.name==='END'){n++;const nm=cur.fn||cur.n||('#'+n);if(n<=500)put(R,g,nm,[cur.org,...cur.tel.map(x=>'☎ '+x),...cur.email.map(x=>'✉ '+x),...cur.other].filter(Boolean).join('\n'));addId(R,'contact',nm,'vCard FN');
      cur.tel.forEach(x=>{addId(R,'phone',x,'vCard TEL · '+nm);R.phones.push(x)});cur.email.forEach(x=>{addId(R,'email',x,'vCard EMAIL · '+nm);R.emails.push(x)});if(cur.org)addId(R,'company',cur.org,'vCard ORG');
      if(cur.rev)addEv(R,'modify',vDate(cur.rev),'e.modified','vCard REV',{detail:nm});cur=null;continue}
    const v=L.val.replace(/\\,/g,',').replace(/\\;/g,';').replace(/\\n/gi,' ');
    if(L.name==='FN')cur.fn=v;else if(L.name==='N')cur.n=v.split(';').filter(Boolean).reverse().join(' ');else if(L.name==='TEL')cur.tel.push(v.replace(/^tel:/i,''));else if(L.name==='EMAIL')cur.email.push(v);else if(L.name==='ORG')cur.org=v.replace(/;+$/,'');else if(L.name==='REV')cur.rev=v;
    else if(L.name==='URL'){cur.other.push('URL '+v);R.urls.push(v);addId(R,'url',v,'vCard URL')}else if(L.name==='GEO'){const c=v.replace(/^geo:/i,'').split(/[;,]/);addLoc(R,+c[0],+c[1],'vCard GEO')}
    else if(['TITLE','BDAY','NOTE','ADR','X-SOCIALPROFILE','NICKNAME','ROLE'].includes(L.name)&&v.replace(/;/g,'').trim())cur.other.push(L.name+' '+v.replace(/;+/g,' ').trim())}
  if(n)addF(R,'info','vcf_contacts',{n});
}
function pICS(text,R){
  let n=0,cur=null;const g='iCalendar';
  for(const line of unfoldV(text)){const L=vParam(line);
    if(L.name==='BEGIN'&&L.val==='VEVENT'){cur={att:[]};continue}if(!cur)continue;
    if(L.name==='END'&&L.val==='VEVENT'){n++;const s=cur.sum||'(—)';if(n<=1000){addEv(R,'comm',cur.start,'e.cal','iCalendar DTSTART',{lp:{s:s.slice(0,60)},detail:[cur.loc,cur.org].filter(Boolean).join(' · ')});addEv(R,'create',cur.created,'e.created','iCalendar CREATED',{detail:s});addEv(R,'modify',cur.mod,'e.modified','iCalendar LAST-MODIFIED',{detail:s})}
      if(n<=300)put(R,g,(cur.start?fmtDate(cur.start.ms,{noTz:cur.start.floating}):'?')+' · '+s.slice(0,60),[cur.loc,cur.org&&('ORGANIZER '+cur.org),cur.att.length?cur.att.length+' attendee(s)':''].filter(Boolean).join(' · '));cur=null;continue}
    const v=L.val.replace(/\\,/g,',').replace(/\\;/g,';').replace(/\\n/gi,' ');
    if(L.name==='SUMMARY')cur.sum=v;else if(L.name==='DTSTART')cur.start=vDate(v,L.params);else if(L.name==='CREATED')cur.created=vDate(v);else if(L.name==='LAST-MODIFIED')cur.mod=vDate(v);else if(L.name==='LOCATION')cur.loc=v;
    else if(L.name==='GEO'){const c=v.split(/[;,]/);addLoc(R,+c[0],+c[1],'iCalendar GEO')}
    else if(L.name==='ORGANIZER'||L.name==='ATTENDEE'){const cn=(L.params.match(/CN="?([^";:]+)/i)||[])[1];const em=v.replace(/^mailto:/i,'');if(L.name==='ORGANIZER')cur.org=cn||em;else cur.att.push(em);if(cn)addId(R,'participant',cn,'iCalendar '+L.name);if(/@/.test(em)){addId(R,'email',em,'iCalendar '+L.name);R.emails.push(em)}}
    else if(L.name==='URL'){R.urls.push(v)}}
  const pid=(text.match(/^PRODID:(.*)$/m)||[])[1];if(pid){put(R,g,'PRODID',pid.trim());addId(R,'software',pid.trim(),'iCalendar PRODID')}
  if(n)addF(R,'info','ics_events',{n});
}
function pShortcut(text,R){
  const u=(text.match(/^URL=(.+)$/m)||text.match(/<key>URL<\/key>\s*<string>([^<]+)<\/string>/)||[])[1];if(!u)return;
  put(R,t('w.shortcut'),'URL',u.trim());addId(R,'url',u.trim(),t('w.shortcut'));R.urls.push(u.trim());
  const ic=(text.match(/^IconFile=(.+)$/m)||[])[1];if(ic)put(R,t('w.shortcut'),'IconFile',ic.trim());
}
/* returns true when the content was handled as a special text format */
function webHooks(text,R){
  const head=text.slice(0,4000);
  if(/^\s*\{/.test(head)&&/"log"\s*:/.test(head)&&/"entries"\s*:/.test(text.slice(0,200000))){pHAR(text,R);return 'har'}
  if(/^Snapshot-Content-Location:/mi.test(head)||/^From:\s*<Saved by/mi.test(head)){pMHTML(text,R);return 'mhtml'}
  if(/BEGIN:VCARD/i.test(head)){pVCF(text,R);return 'vcf'}
  if(/BEGIN:VCALENDAR/i.test(head)){pICS(text,R);return 'ics'}
  if(/^\[(InternetShortcut|\{000214A0)/m.test(head)||/<key>URL<\/key>/.test(head)){pShortcut(text,R);return 'url'}
  if(/<html|<!doctype html|<head|<body/i.test(head)){pHTML(text,R);return 'html'}
  return null;
}
