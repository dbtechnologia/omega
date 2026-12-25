/* ================= CONCLUDE — the system draws its own conclusions by crossing every tool =================
   Each conclusion states what was observed, how confident the system is (words of estimative probability),
   which items support it and what to do next. They are indicators for the examiner to verify, never verdicts. */
const WEP=['wep.1','wep.2','wep.3','wep.4','wep.5'];   /* remote · unlikely · roughly even · likely · very likely */
function conclusions(){return xc('concl',()=>{const out=[];const E=S.evidence.filter(e=>e.R);if(!E.length)return out;
  const add=(key,sev,conf,p,refs,next)=>out.push({key,sev,conf,p,text:t('cc.'+key,p),refs:[...new Set(refs)].filter(getEv),next,score:({high:3,med:2,low:1,info:.5}[sev])*conf});
  /* 1. central people / entities */
  const P=pivots().filter(p=>['person','email','phone','account','device'].includes(p.type));for(const p of P.slice(0,4)){const evs=[...new Set(p.refs.filter(r=>r.k==='ev').map(r=>r.id))];if(evs.length<3)continue;
    const flagged=evs.filter(id=>allFindings(getEv(id)).some(f=>f.sev==='high'||f.sev==='med'));add(flagged.length?'central_flag':'central',flagged.length?'high':'med',flagged.length>=2?4:3,{v:p.label,n:evs.length,k:flagged.length,ty:t('xr.ty.'+p.type)},flagged.length?flagged:evs,{app:'graph',arg:p.key})}
  /* 2. same place and time, one of them edited → probable later edit of an original */
  for(const pr of nearLocs(80).slice(0,40)){const a=pr.a.ev,b=pr.b.ev;const ea=allFindings(a).some(f=>f.sev==='high'),eb=allFindings(b).some(f=>f.sev==='high');const ta=pr.a.ts,tb=pr.b.ts;
    if(ea!==eb&&ta&&tb&&Math.abs(ta-tb)<10*60000){const ed=ea?a:b,or=ea?b:a;add('edited_copy','high',4,{a:ed.name,b:or.name,d:fmtDist(pr.d)},[ed.id,or.id],{app:'compare',arg:ed.id});break}}
  /* 3. identical files under different names */
  const byH={};E.forEach(e=>{if(e.hashes)(byH[e.hashes.sha256]=byH[e.hashes.sha256]||[]).push(e)});for(const g of Object.values(byH))if(g.length>1&&new Set(g.map(e=>e.name)).size>1)add('dup','med',5,{n:g.length,a:g.map(e=>e.name).join(', ')},g.map(e=>e.id));
  /* 4. phishing chain: authentication failure + risky link that reappears elsewhere */
  for(const e of E){const keys=allFindings(e).map(f=>f.key);if(keys.some(k=>/spf|dmarc|dkim|auth/.test(k))&&keys.some(k=>/link|url|phish|form/.test(k))){const other=E.filter(o=>o!==e&&allFindings(o).some(f=>/link|url|phish|form/.test(f.key)));add('phish','high',other.length?4:3,{a:e.name,n:other.length},[e.id,...other.map(o=>o.id)],{app:'targets'})}}
  /* 5. author associated with several manipulated files */
  const auth={};E.forEach(e=>e.R.ids.filter(i=>['author','lastmod','owner'].includes(i.role)).forEach(i=>{const k=nrm(i.value).trim();if(k.length<3)return;(auth[k]=auth[k]||{v:i.value,e:new Set()}).e.add(e)}));
  for(const a of Object.values(auth)){const fl=[...a.e].filter(e=>allFindings(e).some(f=>['mod_before_create','future','exif_mod_diff','pdf_dates_diff','edit_sw','thumb_diff','pdf_incr','layer_of'].includes(f.key)));if(fl.length>=2)add('author_edits','high',4,{v:a.v,n:fl.length},fl.map(e=>e.id),{app:'layers',arg:fl[0].id})}
  /* 6. pattern of life: activity window */
  const hrs=new Array(24).fill(0);let tot=0;allEvents().forEach(ev=>{if(['fs','content','case'].includes(ev.kind)||ev.floating)return;hrs[new Date(ev.ts).getHours()]++;tot++});if(tot>=12){let best=0,bi=0;for(let h=0;h<24;h++){const s=hrs[h]+hrs[(h+1)%24]+hrs[(h+2)%24]+hrs[(h+3)%24];if(s>best){best=s;bi=h}}if(best/tot>=.45)add('window','info',best/tot>.7?4:3,{a:String(bi).padStart(2,'0'),b:String((bi+4)%24).padStart(2,'0'),p:Math.round(best/tot*100)},[],{app:'pattern'})
    const night=hrs.slice(0,5).reduce((a,b)=>a+b,0);if(night/tot>.25)add('night','med',3,{p:Math.round(night/tot*100)},[],{app:'pattern'})}
  /* 7. same plate or text read in several media */
  for(const m of autoMarks().filter(m=>m.rule==='lensx'))add('plate','high',4,{v:m.value,n:m.evIds.length},m.evIds,{app:'lens',arg:m.evIds[0]});
  /* 8. sensitive personal data */
  const sens=E.filter(e=>evSensitive(e).some(x=>x.sev==='high'));if(sens.length)add('sens','med',5,{n:sens.length},sens.map(e=>e.id),{app:'inspector',arg:sens[0].id});
  /* 9. coordinated activity */
  const cl=timeClusters().filter(x=>x.files.size>=3)[0];if(cl)add('cluster','med',3,{n:cl.files.size,d:fmtDate(cl.a).slice(0,16)},[...cl.files].map(e=>e.id),{app:'timeline',arg:(cl.a-6e4)+'|'+(cl.b+6e4)});
  /* 10. edited media */
  for(const [id,X] of Object.entries(S.labev||{})){const ev=getEv(id);if(!ev)continue;const cuts=X.events.filter(e=>['disc','zero','cut','frozen'].includes(e.kind)).length;if(cuts>=3)add('media_edit','med',3,{a:ev.name,n:cuts},[id],{app:ev.det.kind==='video'?'videolab':'audiolab',arg:id});
    const dt=X.events.filter(e=>e.kind==='dtmf');if(dt.length)add('dtmf','info',5,{a:ev.name,v:dt.map(e=>e.info).join(' / ')},[id],{app:'audiolab',arg:id});const hm=X.events.find(e=>e.kind==='hum');if(hm)add('enf','info',4,{a:ev.name,v:hm.info},[id],{app:'audiolab',arg:id})}
  /* 11. watch list and known-bad hashes */
  const wh=E.filter(e=>watchHits(e).length);if(wh.length)add('watch','high',5,{n:wh.length,v:[...new Set(wh.flatMap(e=>watchHits(e).map(x=>x.w)))].slice(0,4).join(', ')},wh.map(e=>e.id),{app:'search'});
  const bad=E.filter(e=>{const h=hashMatch(e);return h&&h.kind==='bad'});if(bad.length)add('badhash','high',5,{n:bad.length},bad.map(e=>e.id),{app:'search'});
  /* 12. leading hypothesis */
  if(S.ach.hyps.length>1){const sc=achScores();if(sc[0]&&sc[1]&&sc[1].inc-sc[0].inc>=1)add('ach','info',sc[1].inc-sc[0].inc>=3?4:3,{v:sc[0].h.text,d:(sc[1].inc-sc[0].inc).toFixed(1)},[],{app:'ach'})}
  /* 13. files with several independent warning signs */
  for(const e of E){const F=allFindings(e).filter(f=>f.sev==='high');if(F.length>=3)add('multi','high',4,{a:e.name,n:F.length},[e.id],{app:'inspector',arg:e.id})}
  return out.sort((a,b)=>b.score-a.score).slice(0,24)})}
function conclusionsHTML(lim=8){const C=conclusions();if(!C.length)return `<p class="small muted">${esc(t('cc.none'))}</p>`;
  return `<div class="ccl">${C.slice(0,lim).map((x,i)=>`<div class="cci sev-${x.sev}"><div class="ccn">${i+1}</div><div class="grow"><p>${esc(x.text)}</p><div class="small muted">${esc(t('cc.conf'))}: <b>${esc(t(WEP[x.conf-1]))}</b>${x.refs.length?' · '+x.refs.slice(0,5).map(id=>`<button class="lnk" data-open="inspector" data-arg="${id}">${esc(getEv(id).name.slice(0,34))}</button>`).join(', '):''}</div></div>${x.next?`<button class="btn sm" data-open="${x.next.app}"${x.next.arg?` data-arg="${esc(x.next.arg)}"`:''}>${esc(t('cc.go'))} ›</button>`:''}</div>`).join('')}</div>${C.length>lim?`<p class="small muted">${esc(t('cc.more',{n:C.length-lim}))}</p>`:''}`}
/* overview: conclusions on top */
{const _o=APPS.overview.render;APPS.overview.render=function(c,w){_o.call(this,c,w);if(!S.evidence.some(e=>e.R))return;const box=document.createElement('section');box.className='card cconcl';box.innerHTML=`<div class="row"><h4 class="h grow" style="margin:0;border:0">🧭 ${esc(t('cc.title'))}</h4><span class="small muted">${esc(t('cc.sub'))}</span></div>${conclusionsHTML(6)}`;const intro=c.querySelector(':scope>.intro');intro?intro.insertAdjacentElement('afterend',box):c.prepend(box)}}
APPS.overview.on.push('tags','intel','labev','tr');
/* report section */
function reportAuto(o,E,T,N,e8){if(!o.auto)return '';const C=conclusions();if(!C.length)return '';return `<h2>${N()}. ${e8(T('cc.title'))}</h2><p class="muted">${e8(T('cc.rpintro'))}</p><table><thead><tr><th>#</th><th>${e8(T('cc.what'))}</th><th>${e8(T('cc.conf'))}</th><th>${e8(T('rp.items'))}</th></tr></thead><tbody>${C.map((x,i)=>`<tr><td>${i+1}</td><td class="f ${x.sev}" style="margin:0">${e8(tl(o.lang,'cc.'+x.key,x.p))}</td><td>${e8(T(WEP[x.conf-1]))}</td><td>${x.refs.map(id=>'E'+(E.findIndex(e=>e.id===id)+1)).filter(s=>s!=='E0').join(', ')}</td></tr>`).join('')}</tbody></table>`}
function reportSens(o,E,T,N,e8){if(!o.sens)return '';const L=E.map(e=>({e,s:evSensitive(e)})).filter(x=>x.s.length);if(!L.length)return '';return `<h2>${N()}. ${e8(T('sd.title'))}</h2><p class="muted">${e8(T('sd.rpintro'))}</p><table><thead><tr><th>${e8(T('col.name'))}</th><th>${e8(T('col.type'))}</th><th>${e8(T('col.value'))}</th></tr></thead><tbody>${L.flatMap(x=>x.s.slice(0,30).map(s=>`<tr><td>E${E.indexOf(x.e)+1} ${e8(x.e.name)}</td><td>${e8(T('sd.t.'+s.type))}</td><td class="mono">${e8(o.redact===false?s.value:s.masked)}</td></tr>`)).join('')}</tbody></table>`}
/* Spotlight: conclusions are searchable */
{const _d=spDocs;spDocs=function(){const D=_d();if(D._cc===XREV)return D;D._cc=XREV;for(const x of conclusions()){const d={type:'finding',id:'cc:'+x.key+x.refs.join(),title:x.text,sub:'🧭 '+t('cc.title')+' · '+t(WEP[x.conf-1]),icon:'overview',sev:x.sev,run:()=>x.next?openApp(x.next.app,x.next.arg):openApp('overview')};d.n=nrm(d.title);d.h=nrm(d.title+' '+d.sub);D.push(d)}return D}}
