/* ================= APP: target investigation (URLs, phones, e-mails) ================= */
IC.targets='<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>';
DESK.splice(DESK.indexOf('map')+1,0,'targets');
function riskBadge(sc){const v=verdictOf(sc);return `<span class="tag ${TVCLS[v]}">${sc} · ${esc(t('tr.'+v))}</span>`}
function tgTypeTag(type){return `<span class="tag" style="color:var(--ink2)">${esc(t('tg.t.'+type))}</span>`}
function extLinks(r){return r.links&&r.links.length?`<h4 class="h">${esc(t('tg.ext'))}</h4><p class="small muted" style="margin:0 0 6px">${esc(t('tg.extnote'))}</p><div class="row">${r.links.map(([l,h])=>`<a class="btn sm" href="${esc(h)}" target="_blank" rel="noopener noreferrer">${esc(l)} ↗</a>`).join('')}</div>`:''}
function targetDetailRows(r){
  const K=k=>t('tg.k.'+k);
  if(r.kind==='url')return {[K('href')]:r.href,[K('scheme')]:r.scheme,[K('host')]:r.host,[K('hostu')]:r.hostU!==r.host?r.hostU:'',[K('reg')]:r.reg,[K('tld')]:r.tld?'.'+r.tld:'',[K('subs')]:(r.subs||[]).join(' · '),[K('port')]:r.port,[K('path')]:r.path,[K('frag')]:r.fragment};
  if(r.kind==='phone')return {[K('valid')]:t(r.valid?'ui.yes':'tg.no'),[K('e164')]:r.e164,[K('intl')]:r.intl,[K('national')]:r.national,[K('country')]:r.country?(r.country+' ('+r.iso+', +'+r.cc+')'):'',[K('type')]:t('ptype.'+(r.type||'unknown')),[K('region')]:r.region};
  return {[K('address')]:r.address,[K('display')]:r.display,[K('valid')]:t(r.valid?'ui.yes':'tg.no'),[K('normalized')]:r.norm,[K('local')]:r.local,[K('domain')]:r.domain,[K('domainu')]:r.domainU!==r.domain?r.domainU:'',[K('reg')]:r.reg,[K('gravatar')]:r.gravatar};
}
function cleanKV(o){return Object.fromEntries(Object.entries(o).filter(([k,v])=>v!==undefined&&v!==null&&v!==''))}
APPS.targets={icon:'targets',w:1000,h:700,on:['change','lang','settings','targets'],render(c,w){
  if(typeof w.arg==='string'&&w.arg.startsWith('q:')){const tg=addTarget(null,w.arg.slice(2),true);if(tg){w.sel=tg.id;w.tab='list';BUS.emit('targets')}else toast(t('tg.unknown'));w.arg=null}
  w.tab=w.tab||'list';w.ft=w.ft||'';const inds=collectIndicators();const T=S.targets;
  if(!getTg(w.sel)&&T.length)w.sel=T[T.length-1].id;
  c.innerHTML=`<div class="card" style="margin-bottom:10px"><div class="col"><textarea class="in" id="tgin" rows="2" style="min-height:58px" placeholder="${esc(t('tg.ph'))}"></textarea>
    <div class="row"><select class="in" id="tgtype"><option value="">${esc(t('tg.auto'))}</option>${['url','phone','email'].map(k=>`<option value="${k}">${esc(t('tg.t.'+k))}</option>`).join('')}</select><button class="btn pri" id="tgadd">${icon('targets')} ${esc(t('tg.analyze'))}</button></div><div class="small muted">${esc(t('tg.offline'))}</div></div></div>
  <div class="tabs"><button data-tab="list" class="${w.tab==='list'?'on':''}">${esc(t('tg.list'))} (${T.length})</button><button data-tab="found" class="${w.tab==='found'?'on':''}">${esc(t('tg.found'))} (${inds.length})</button></div><div id="tgb"></div>`;
  const add=()=>{const lines=$('#tgin',c).value.split(/[\n,;]+/).map(x=>x.trim()).filter(Boolean);let last=null,bad=0;lines.slice(0,200).forEach(v=>{const tg=addTarget($('#tgtype',c).value||null,v,true);if(tg)last=tg;else bad++});
    if(bad)toast(t('tg.unknown'));if(last){w.sel=last.id;w.tab='list';toast(t('tg.added',{n:lines.length-bad}));BUS.emit('targets')}};
  $('#tgadd',c).onclick=add;$('#tgin',c).onkeydown=e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();add()}};
  $$('[data-tab]',c).forEach(b=>b.onclick=()=>{w.tab=b.dataset.tab;renderWin('targets')});
  const B=$('#tgb',c);
  if(w.tab==='found'){
    const L=inds.filter(x=>!w.ft||x.type===w.ft);
    B.innerHTML=`<div class="chips" style="margin-bottom:8px">${['','url','phone','email'].map(k=>`<button class="chip${w.ft===k?' on':''}" data-ft="${k}">${esc(k?t('tg.t.'+k):t('ui.alltypes'))} (${k?inds.filter(x=>x.type===k).length:inds.length})</button>`).join('')}<button class="chip" id="tgall">${esc(t('tg.investall'))}</button></div>
     ${L.length?`<div style="overflow-x:auto"><table class="t stack"><thead><tr><th>${esc(t('col.type'))}</th><th>${esc(t('col.value'))}</th><th>${esc(t('tr.col'))}</th><th>${esc(t('tg.occ'))}</th><th></th></tr></thead><tbody>${L.slice(0,800).map((x,i)=>{const sc=targetScore(analyzeTarget(x.type,x.value));return `<tr><td>${tgTypeTag(x.type)}</td><td class="mono small" style="overflow-wrap:anywhere">${esc(x.value.slice(0,200))}</td><td>${riskBadge(sc)}</td><td class="small">${x.occ.length} · ${esc([...new Set(x.occ.map(o=>o.ev.name))].slice(0,3).join(', '))}</td><td><button class="btn sm" data-inv="${i}">${icon('targets')} ${esc(t('tg.investigate'))}</button></td></tr>`}).join('')}</tbody></table></div>`:`<div class="empty"><b>${esc(t('tg.nofound'))}</b>${esc(t('tg.nofound2'))}</div>`}`;
    $$('[data-ft]',B).forEach(b=>b.onclick=()=>{w.ft=b.dataset.ft;renderWin('targets')});
    $$('[data-inv]',B).forEach(b=>b.onclick=()=>{const x=L[+b.dataset.inv];const tg=addTarget(x.type,x.value,true);w.sel=tg.id;w.tab='list';BUS.emit('targets')});
    const ia=$('#tgall',B);if(ia)ia.onclick=()=>{L.slice(0,300).forEach(x=>addTarget(x.type,x.value,true));w.tab='list';toast(t('tg.added',{n:Math.min(300,L.length)}));BUS.emit('targets')};
    return}
  if(!T.length){B.innerHTML=`<div class="empty"><b>${esc(t('tg.empty'))}</b>${esc(t('tg.empty2'))}</div>`;return}
  const sorted=T.slice().sort((a,b)=>targetScore(analyzeTarget(a.type,a.value))-targetScore(analyzeTarget(b.type,b.value)));
  const tg=getTg(w.sel);const r=analyzeTarget(tg.type,tg.value),sc=targetScore(r),v=verdictOf(sc);const occ=targetOccurrences(tg.type,tg.value);
  B.innerHTML=`<div class="tsplit"><div class="col tlist" style="gap:4px">${sorted.map(x=>{const s2=targetScore(analyzeTarget(x.type,x.value));return `<button class="sapp${x.id===tg.id?' on':''}" data-sel="${x.id}" style="${x.id===tg.id?'background:var(--panel2);border-color:var(--brass)':''}"><span class="ic">${icon(x.type==='url'?'map':x.type==='phone'?'audiolab':'report')}</span><span style="min-width:0"><b class="mono small" style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(x.value)}</b><small>${esc(t('tg.t.'+x.type))} · ${s2}/100 ${esc(t('tr.'+verdictOf(s2)))}</small></span></button>`}).join('')}</div>
   <div><div class="row" style="align-items:center;margin-bottom:8px"><span class="score ${TVCLS[v]}">${sc}</span><div class="grow"><div class="mono" style="overflow-wrap:anywhere;font-weight:600">${esc(tg.value)}</div><div class="small"><span class="${TVCLS[v]}">${esc(t('tr.'+v+'.d'))}</span> · ${esc(t('tg.t.'+tg.type))}</div></div><button class="btn sm" id="tgcp">${icon('copy')}</button><button class="btn sm" id="tgdel">${icon('trash')}</button></div>
   <h4 class="h">${esc(t('tg.struct'))}</h4>${kvTable(cleanKV(targetDetailRows(r)))}${r.kind==='phone'?`<p class="small muted">${esc(t('tg.carriernote'))}</p>`:''}
   ${r.kind==='url'&&r.params&&r.params.length?`<h4 class="h">${esc(t('tg.params'))} (${r.params.length})</h4><table class="t stack"><thead><tr><th>${esc(t('cmp.field'))}</th><th>${esc(t('col.value'))}</th><th>${esc(t('tg.k.decoded'))}</th></tr></thead><tbody>${r.params.slice(0,60).map(p=>`<tr><td class="mono small">${esc(p[0])}</td><td class="mono small" style="overflow-wrap:anywhere">${esc(decodeURIComponentSafe(p[1]).slice(0,300))}</td><td class="mono small" style="overflow-wrap:anywhere">${esc((p[2]||'').slice(0,300))}</td></tr>`).join('')}</tbody></table>`:''}
   ${r.nested&&r.nested.length?`<h4 class="h">${esc(t('tg.nested'))}</h4>${r.nested.map(n=>`<div class="card" style="margin:4px 0"><div class="row"><span class="mono small grow" style="overflow-wrap:anywhere">${esc(n.href||n.input)}</span>${riskBadge(targetScore(n))}<button class="btn sm" data-open="targets" data-arg="q:${esc(n.href||n.input)}">${esc(t('tg.investigate'))}</button></div></div>`).join('')}`:''}
   <h4 class="h">${esc(t('ins.find'))} (${r.findings.length})</h4>${r.findings.length?r.findings.slice().sort((a,b)=>SEV_ORDER[a.sev]-SEV_ORDER[b.sev]).map(f=>findingHTML(f)).join(''):`<p class="muted small">${esc(t('tg.nofind'))}</p>`}
   <h4 class="h">${esc(t('tg.occ'))} (${occ.length})</h4>${occ.length?`<table class="t stack"><thead><tr><th>${esc(t('col.name'))}</th><th>${esc(t('col.source'))}</th></tr></thead><tbody>${occ.map(o=>`<tr class="click" data-open="inspector" data-arg="${o.ev.id}"><td>${esc(o.ev.name)}</td><td class="small muted">${esc(o.where)}</td></tr>`).join('')}</tbody></table>`:`<p class="muted small">${esc(t('tg.noocc'))}</p>`}
   ${extLinks(r)}
   <h4 class="h">${esc(t('ins.notes'))}</h4><textarea class="in" id="tgnotes" placeholder="${esc(t('ins.notesph'))}">${esc(tg.notes||'')}</textarea></div></div>`;
  $$('[data-sel]',B).forEach(b=>b.onclick=()=>{w.sel=b.dataset.sel;renderWin('targets')});
  $('#tgcp',B).onclick=()=>copyText(tg.value);
  const del=$('#tgdel',B);del.onclick=()=>{if(!del.dataset.armed){del.dataset.armed=1;del.classList.add('pri');del.textContent=t('ui.confirm');return}S.targets=S.targets.filter(x=>x.id!==tg.id);logC('c.targetdel',tg.value.slice(0,120),'');saveCase();w.sel=null;BUS.emit('targets')};
  const nt=$('#tgnotes',B);nt.oninput=debounce(()=>{tg.notes=nt.value;saveCase()},300);nt.onchange=()=>logC('c.note',tg.value.slice(0,80),nt.value.slice(0,120));
}};
function getTg(id){return S.targets.find(x=>x.id===id)}
