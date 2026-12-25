/* ================= OS SHELL ================= */
const IC={
  overview:'<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
  evidence:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M8 13h8M8 16h5"/>',
  inspector:'<circle cx="11" cy="11" r="6"/><path d="m20 20-4.5-4.5M8.5 11h5M11 8.5v5"/>',
  timeline:'<path d="M3 12h18"/><circle cx="6" cy="12" r="2"/><circle cx="13" cy="12" r="2"/><circle cx="19" cy="12" r="2"/><path d="M6 6v4M13 14v4M19 6v4"/>',
  map:'<path d="M12 21s-6-5.5-6-11a6 6 0 0 1 12 0c0 5.5-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/>',
  imagelab:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
  audiolab:'<path d="M3 12h2M7 8v8M11 5v14M15 9v6M19 7v10"/>',
  videolab:'<rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3z"/>',
  hex:'<path d="M8 4 4 12l4 8M16 4l4 8-4 8M13.5 5l-3 14"/>',
  compare:'<rect x="3" y="4" width="7" height="16" rx="1"/><rect x="14" y="4" width="7" height="16" rx="1"/><path d="M10 12h4"/>',
  report:'<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 12h7M9 15h7M9 18h4"/>',
  custody:'<path d="M10 14a4 4 0 0 1 0-5.66l2.83-2.83a4 4 0 0 1 5.66 5.66l-1.41 1.41"/><path d="M14 10a4 4 0 0 1 0 5.66l-2.83 2.83a4 4 0 0 1-5.66-5.66l1.41-1.41"/>',
  manual:'<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5M8 7h7M8 10h5"/>',
  settings:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
  about:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  logo:'<path d="M4 20h5.2v-2.3a7 7 0 1 1 5.6 0V20H20"/>',
  min:'<path d="M5 12h14"/>',max:'<rect x="5" y="5" width="14" height="14" rx="1"/>',restore:'<rect x="4" y="8" width="12" height="12" rx="1"/><path d="M8 8V5a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-3"/>',close:'<path d="M6 6l12 12M18 6 6 18"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',dl:'<path d="M12 4v11m-5-5 5 5 5-5M5 20h14"/>',copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  trash:'<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',eye:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',play:'<path d="M7 4v16l13-8z"/>',
  zin:'<circle cx="11" cy="11" r="6"/><path d="m20 20-4.5-4.5M8.5 11h5M11 8.5v5"/>',zout:'<circle cx="11" cy="11" r="6"/><path d="m20 20-4.5-4.5M8.5 11h5"/>',fit:'<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',refresh:'<path d="M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6"/>'
};
const icon=(n,cls='')=>`<svg viewBox="0 0 24 24" class="${cls}" aria-hidden="true">${IC[n]||''}</svg>`;
const APPS={};
const DESK=['overview','cases','evidence','inspector','timeline','map','imagelab','audiolab','videolab','hex','compare','report','custody','manual','settings','about'];
const WM={wins:{},z:100,focus:null,ovn:0};
let lastPtr='mouse',w0auto=false;
const isCompact=()=>innerWidth<760||innerHeight<520||(innerWidth<1024&&innerHeight>innerWidth);
function fitWindows(){const desk=$('#desk');const DW=desk.clientWidth,DH=desk.clientHeight;for(const w of Object.values(WM.wins)){const el=w.el;
  if(isCompact()){if(!el.classList.contains('max')&&!w.manual){el.classList.add('max');w.auto=true}}else{if(w.auto&&!w.maxed){el.classList.remove('max');w.auto=false}
    el.style.width=Math.min(el.offsetWidth,DW-16)+'px';el.style.height=Math.min(el.offsetHeight,DH-8)+'px';el.style.left=clamp(el.offsetLeft,0,Math.max(0,DW-el.offsetWidth))+'px';el.style.top=clamp(el.offsetTop,0,Math.max(0,DH-el.offsetHeight))+'px'}}}
function openApp(id,arg){
  closeStart();let w=WM.wins[id];
  if(w){if(arg!==undefined)w.arg=arg;restoreWin(id);renderWin(id);renderTasks();return w}
  const A=APPS[id];const desk=$('#desk');const DW=desk.clientWidth,DH=desk.clientHeight;const n=Object.keys(WM.wins).length;
  const big=DW>=1700?Math.min(DW>=3200?1.9:1.45,DW/1500):1;const W=Math.round(Math.min((A.w||820)*big,DW-24)),H=Math.round(Math.min((A.h||600)*Math.min(big,DH/800),DH-16));
  const el=document.createElement('div');el.className='win';el.dataset.app=id;
  const x0=Math.max(8,Math.round((DW-W)/2)-75);el.style.left=Math.max(8,Math.min(DW-W-8,x0+(n%6)*30))+'px';el.style.top=Math.max(6,Math.min(DH-H-6,16+(n%6)*26))+'px';el.style.width=W+'px';el.style.height=H+'px';
  if(isCompact()){el.classList.add('max');w0auto=true}else{w0auto=false;if(S.settings.winMode==='focus')el.classList.add('max')}
  el.innerHTML=`<div class="tb"><span class="ti">${icon(A.icon||id)}<span class="tt"></span></span><div class="wb"><button class="hp" title="?" aria-label="help">?</button><button class="mn">${icon('min')}</button><button class="mx">${icon('max')}</button><button class="x">${icon('close')}</button></div></div><div class="wc${A.nopad?' nopad':''}"></div><div class="rs"></div>`;
  desk.appendChild(el);w={id,el,arg,min:false,auto:w0auto};WM.wins[id]=w;
  el.addEventListener('pointerdown',()=>focusWin(id),true);
  $('.hp',el).onclick=e=>{e.stopPropagation();openHelp(id)};$('.hp',el).title=t('ui.help');$('.mn',el).onclick=e=>{e.stopPropagation();minWin(id)};$('.mx',el).onclick=e=>{e.stopPropagation();maxWin(id)};$('.x',el).onclick=e=>{e.stopPropagation();closeWin(id)};
  const tb=$('.tb',el);tb.addEventListener('dblclick',e=>{if(e.target.closest('.wb'))return;maxWin(id)});
  tb.addEventListener('pointerdown',e=>wmDrag(e,id));
  const rs=$('.rs',el);rs.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();rs.setPointerCapture(e.pointerId);const sx=e.clientX,sy=e.clientY,ow=el.offsetWidth,oh=el.offsetHeight;
    const mv=ev=>{el.style.width=Math.min(innerWidth,Math.max(Math.min(300,innerWidth),ow+ev.clientX-sx))+'px';el.style.height=Math.max(200,oh+ev.clientY-sy)+'px'};
    const up=()=>{rs.removeEventListener('pointermove',mv);rs.removeEventListener('pointerup',up);BUS.emit('resize',id)};rs.addEventListener('pointermove',mv);rs.addEventListener('pointerup',up)});
  wmLabels(w);focusWin(id);renderWin(id);renderTasks();return w;
}
/* ---- window behaviour, as in a desktop OS: maximise/restore, minimise to the taskbar, drag a maximised window to restore it, snap to edges ---- */
function wmLabels(w){const el=w.el,mx=el.classList.contains('max');const set=(sel,k)=>{const b=$(sel,el);if(b){b.title=t(k);b.setAttribute('aria-label',t(k))}};set('.mn','wm.min');set('.mx',mx?'wm.restore':'wm.max');set('.x','wm.close');const b=$('.mx',el);if(b)b.innerHTML=icon(mx?'restore':'max')}
function maxWin(id,on){const w=WM.wins[id];if(!w)return;const el=w.el;const v=on===undefined?!el.classList.contains('max'):on;el.classList.remove('snapl','snapr');el.classList.toggle('max',v);w.auto=false;w.maxed=v;w.manual=true;if(!v&&isCompact()){const d=$('#desk');el.style.width=Math.round(d.clientWidth*.94)+'px';el.style.height=Math.round(d.clientHeight*.78)+'px';el.style.left=Math.round(d.clientWidth*.03)+'px';el.style.top='6px'}wmLabels(w);focusWin(id);BUS.emit('resize',id)}
function topWin(){return Object.values(WM.wins).filter(w=>!w.min).sort((a,b)=>(+b.el.style.zIndex||0)-(+a.el.style.zIndex||0))[0]}
function wmDrag(e,id){const w=WM.wins[id];if(!w||e.target.closest('.wb')||e.button>0)return;const el=w.el,tb=e.currentTarget,desk=$('#desk');e.preventDefault();tb.setPointerCapture(e.pointerId);
  const sx=e.clientX,sy=e.clientY;let ox=el.offsetLeft,oy=el.offsetTop,moved=false,snap=null;const dr=desk.getBoundingClientRect();let pv=null;
  const mv=ev=>{const dx=ev.clientX-sx,dy=ev.clientY-sy;if(!moved&&Math.hypot(dx,dy)<5)return;
    if(!moved){moved=true;el.classList.add('dragging');if(el.classList.contains('max')||el.classList.contains('snapl')||el.classList.contains('snapr')){if(isCompact()&&el.classList.contains('max')){moved=false;return}const r=el.getBoundingClientRect();const fx=(sx-r.left)/r.width;el.classList.remove('max','snapl','snapr');w.maxed=false;wmLabels(w);ox=clamp(sx-dr.left-el.offsetWidth*fx,0,desk.clientWidth-el.offsetWidth);oy=0;BUS.emit('resize',id)}}
    el.style.left=clamp(ox+dx,-el.offsetWidth+80,desk.clientWidth-60)+'px';el.style.top=clamp(oy+dy,0,desk.clientHeight-40)+'px';
    const x=ev.clientX-dr.left,y=ev.clientY-dr.top;const ns=isCompact()?null:y<=4?'max':x<=4?'l':x>=desk.clientWidth-4?'r':null;
    if(ns!==snap){snap=ns;if(pv){pv.remove();pv=null}if(snap){pv=document.createElement('div');pv.className='snappv snap-'+snap;desk.appendChild(pv)}}};
  const up=()=>{el.classList.remove('dragging');tb.removeEventListener('pointermove',mv);tb.removeEventListener('pointerup',up);tb.removeEventListener('pointercancel',up);if(pv)pv.remove();
    if(snap==='max')maxWin(id,true);else if(snap){el.classList.remove('max');el.classList.add(snap==='l'?'snapl':'snapr');w.maxed=false;wmLabels(w);BUS.emit('resize',id)}};
  tb.addEventListener('pointermove',mv);tb.addEventListener('pointerup',up);tb.addEventListener('pointercancel',up)}
function renderWin(id){const w=WM.wins[id];if(!w)return;$('.tt',w.el).textContent=t('app.'+id);const c=$('.wc',w.el);const st=c.scrollTop;
  try{APPS[id].render(c,w)}catch(e){console.error(e);c.innerHTML='<div class="empty"><b>'+esc(t('ui.error'))+'</b>'+esc(e.message)+'</div>'}c.scrollTop=st}
function focusWin(id){const w=WM.wins[id];if(!w)return;if(WM.focus===id&&+w.el.style.zIndex===WM.z&&!w.min)return;WM.z++;w.el.style.zIndex=WM.z;$$('.win').forEach(x=>x.classList.toggle('focus',x===w.el));WM.focus=id;renderTasks()}
function minWin(id){const w=WM.wins[id];if(!w||w.min)return;w.min=true;const el=w.el;const tk=document.querySelector(`[data-task="${id}"]`);
  if(tk&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&document.documentElement.dataset.perf!=='low'){const a=el.getBoundingClientRect(),b=tk.getBoundingClientRect();el.style.transformOrigin='0 0';el.animate([{transform:'none',opacity:1},{transform:`translate(${b.left-a.left}px,${b.top-a.top}px) scale(${Math.max(.05,b.width/a.width)},${Math.max(.05,b.height/a.height)})`,opacity:.2}],{duration:200,easing:'ease-in'}).onfinish=()=>{if(w.min)el.classList.add('hide')}}else el.classList.add('hide');
  WM.focus=null;const n=topWin();if(n)focusWin(n.id);else renderTasks()}
function restoreWin(id){const w=WM.wins[id];if(!w)return;const was=w.min;w.min=false;w.el.classList.remove('hide');focusWin(id);if(w.dirty){w.dirty=false;renderWin(id)}const tk=document.querySelector(`[data-task="${id}"]`);
  if(was&&tk&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&document.documentElement.dataset.perf!=='low'){const a=w.el.getBoundingClientRect(),b=tk.getBoundingClientRect();w.el.style.transformOrigin='0 0';w.el.animate([{transform:`translate(${b.left-a.left}px,${b.top-a.top}px) scale(${Math.max(.05,b.width/a.width)},${Math.max(.05,b.height/a.height)})`,opacity:.2},{transform:'none',opacity:1}],{duration:180,easing:'ease-out'})}}
function closeWin(id){const w=WM.wins[id];if(!w)return;if(APPS[id].close)try{APPS[id].close(w)}catch(e){}w.el.remove();delete WM.wins[id];if(WM.focus===id){WM.focus=null;const n=topWin();if(n){focusWin(n.id);return}}renderTasks()}
/* refresh after data changes: one render per window per frame, never while a finger or button is pressed (so a tap always hits what it touched),
   and minimised windows wait until they are shown again */
const RQ={ids:new Set(),raf:0,down:false,last:{}};
function refreshAll(kind){for(const id in WM.wins){const A=APPS[id],w=WM.wins[id];if(A.on&&!A.on.includes(kind))continue;if(A.update){try{A.update($('.wc',w.el),w,kind)}catch(e){console.error(e)}continue}if(w.min){w.dirty=true;continue}RQ.ids.add(id)}rqFlush()}
function rqFlush(){if(RQ.raf||!RQ.ids.size)return;RQ.raf=requestAnimationFrame(()=>{RQ.raf=0;if(RQ.down){setTimeout(rqFlush,120);return}const now=performance.now();const later=[];
  for(const id of RQ.ids){if(!WM.wins[id])continue;if(now-(RQ.last[id]||0)<250){later.push(id);continue}RQ.last[id]=now;renderWin(id)}RQ.ids=new Set(later);if(later.length)setTimeout(rqFlush,260)})}
addEventListener('pointerdown',()=>{RQ.down=true},true);addEventListener('pointerup',()=>{setTimeout(()=>{RQ.down=false;rqFlush()},60)},true);addEventListener('pointercancel',()=>{RQ.down=false;rqFlush()},true);
function renderTasks(){$('#tasks').innerHTML=[...document.querySelectorAll('.overlay.ovmin')].map(o=>`<button class="task min ovtask" data-ovtask="${o.dataset.ov}" title="${esc(o.dataset.title)}" aria-label="${esc(o.dataset.title)}">${icon('manual')}<span>${esc(o.dataset.title||'…')}</span></button>`).join('')+Object.values(WM.wins).map(w=>`<button class="task${WM.focus===w.id&&!w.min?' on':''}${w.min?' min':''}" data-task="${w.id}" title="${esc(t('app.'+w.id))}" aria-label="${esc(t('app.'+w.id))}">${icon(APPS[w.id].icon||w.id)}<span>${esc(t('app.'+w.id))}</span></button>`).join('')}
const SEAL_CROSS='M10.3 10.3Q9.1 5.4 6.9 2.6H17.1Q14.9 5.4 13.7 10.3Q18.6 9.1 21.4 6.9V17.1Q18.6 14.9 13.7 13.7Q14.9 18.6 17.1 21.4H6.9Q9.1 18.6 10.3 13.7Q5.4 14.9 2.6 17.1V6.9Q5.4 9.1 10.3 10.3Z';
function sealSVG(cls=''){return `<svg class="seal ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path class="cp" d="${SEAL_CROSS}"/><circle class="cr" cx="12" cy="12" r="4.9"/><path class="om" d="M9.2 15.4h1.9v-.9a2.6 2.6 0 1 1 1.8 0v.9h1.9"/></svg>`}
/* the single Omega logo — cross pattée with Ω — as a standalone SVG with fixed colours (favicon, reports, preview) */
function logoStandalone(px=64){return `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 24 24"><path d="${SEAL_CROSS}" fill="#c9a24a" stroke="#5b3f10" stroke-width=".35"/><circle cx="12" cy="12" r="4.9" fill="#6b1119" stroke="#f3dc93" stroke-width=".45"/><path d="M9.2 15.4h1.9v-.9a2.6 2.6 0 1 1 1.8 0v.9h1.9" fill="none" stroke="#f6e7c4" stroke-width=".95" stroke-linecap="round" stroke-linejoin="round"/></svg>`}
const LOGO_URI='data:image/svg+xml,'+encodeURIComponent(logoStandalone(64));
const MENU_GROUPS=[['case',['overview','cases','evidence','inspector','custody','vault','report']],['analysis',['timeline','map','layers','compare','imagelab','audiolab','videolab','hex']],['intel',['graph','pattern','search','ach','targets','intel']],['system',['settings','manual','about']]];
function applyDisplay(){const s=S.settings,d=document.documentElement;perfApply();if(!s.theme)s.theme=s.ui==='light'?'parchment':'templar';const lit=s.liturgical?liturgicalToday(new Date(),s.calendar||'new'):null;const th=(lit&&lit.theme)||s.theme;
  s.ui=LIGHT_THEMES.includes(th)?'light':'dark';d.dataset.theme=th;d.dataset.ui=s.ui;d.dataset.density=s.density||'normal';d.dataset.motion=s.motion||(PERF.effects?'full':'reduced');d.dataset.orn=s.orn===false?'off':'on';d.dataset.typo=s.typo||'classic';
  d.style.setProperty('--cross',JSON.stringify(({maltese:'✠ ',orthodox:'☦ ',latin:'✝ ',jerusalem:'☩ ',none:''})[s.cross||'maltese']));d.style.setProperty('--fz',String((s.fz||100)/100));
  let mt=document.querySelector('meta[name=theme-color]');if(mt)mt.content=getComputedStyle(d).getPropertyValue('--bg').trim();let fav=document.querySelector('link[rel=icon]');if(fav&&fav.href!==LOGO_URI)fav.href=LOGO_URI}
function renderDesk(){applyDisplay();{const sb=$('#spotbtn');if(sb){sb.title=t('sp.ph')+' (Ctrl/⌘ + K)';$('#spotlbl').textContent=t('sp.btn');$('#spotkbd').textContent=/Mac|iPhone|iPad/.test(navigator.platform)?'⌘K':'Ctrl K';sb.onclick=()=>openSpot('')}}
  const cc=typeof curCase==='function'&&CASES.list.length?curCase():null;const lit=S.settings.liturgical?liturgicalToday(new Date(),S.settings.calendar||'new'):null;
  $('#brand').innerHTML=`<button class="mark" id="brandmark" aria-label="${esc(t('ui.menuhint'))}" title="${esc(t('ui.menuhint'))}">${sealSVG('brandlogo')}</button><h1>Omega OS</h1><p>${esc(t('ui.tagline'))}</p><p class="motto">${esc(t('ui.motto'))}</p><p class="vulg">Cognoscetis veritatem, et veritas liberabit vos</p>${cc?`<button class="casepill" data-open="cases"><span class="casedot" style="--cc:${CASE_COLORS[cc.color||0]}"></span>${esc(caseName(cc))}</button>`:''}${lit?`<p class="lit small">☦ ${esc(t('lit.'+lit.key))}</p>`:''}<p class="dhint small">${esc(t('ui.menuhint'))}</p>`;const bm=$('#brandmark');if(bm)bm.onclick=e=>{e.stopPropagation();toggleStart()};
  $('#startlbl').textContent=t('ui.menu');const sb=$('#startbtn');sb.setAttribute('aria-label',t('ui.menu'));sb.title=t('ui.menu');
  const ls=$('#langsel');ls.innerHTML=LANGS.map(l=>`<option value="${l}"${l===S.settings.lang?' selected':''}>${l.toUpperCase()}</option>`).join('');
  document.documentElement.lang=S.settings.lang;renderStart();renderTasks();
}
function renderStart(q=''){
  const st=$('#start');const qq=q.toLowerCase();const all=[...new Set(MENU_GROUPS.flatMap(g=>g[1]))].filter(id=>APPS[id]);
  const match=id=>!qq||(t('app.'+id)+' '+t('appd.'+id)+' '+id).toLowerCase().includes(qq);
  const item=(id,mini)=>`<button class="sapp${mini?' mini':''}" data-open="${id}" title="${esc(t('appd.'+id))}"><span class="ic">${icon(id)}</span><span><b>${esc(t('app.'+id))}</b>${mini?'':`<small>${esc(t('appd.'+id))}</small>`}</span></button>`;
  const freq=(typeof LEARN!=='undefined'?LEARN.frequent(6):[]).filter(id=>APPS[id]);const cc=typeof curCase==='function'&&CASES.list.length?curCase():null;
  st.innerHTML=`<div class="shead">${sealSVG('big')}<div class="grow"><h2>Omega OS</h2><div class="small muted">${esc(t('ui.tagline'))} · v${APP_VERSION}</div></div>${cc?`<button class="casepill" data-open="cases" title="${esc(t('app.cases'))}"><span class="casedot" style="--cc:${CASE_COLORS[cc.color||0]}"></span>${esc(caseName(cc))} ▾</button>`:''}</div>
  <div class="row sqrow"><input id="startq" placeholder="${esc(t('ui.searchapps'))}" value="${esc(q)}" aria-label="${esc(t('ui.searchapps'))}"><button class="btn" id="startspot" title="Ctrl/⌘ + K">${icon('search')} ${esc(t('sp.everything'))}</button></div>
  ${qq?`<div class="sgrid">${all.filter(match).map(id=>item(id)).join('')||`<div class="muted">${esc(t('ui.nores'))} — <button class="btn sm" data-spq>${icon('search')} ${esc(t('sp.everything'))}</button></div>`}</div>`:`
  ${typeof assistHTML==='function'&&S.evidence.length?`<div class="sgrp"><h5>${esc(t('as.title'))}</h5>${assistHTML(3,true)}</div>`:''}
  ${freq.length?`<div class="sgrp"><h5>${esc(t('mn.frequent'))}</h5><div class="sfreq">${freq.map(id=>item(id,true)).join('')}</div></div>`:''}
  <div class="sgroups">${MENU_GROUPS.map(([g,ids])=>`<div class="sgrp"><h5>${esc(t('mn.'+g))}</h5><div class="sgrid">${ids.filter(id=>APPS[id]).map(id=>item(id)).join('')}</div></div>`).join('')}</div>`}
  <div class="sfoot"><button class="btn pri" data-act="add">${icon('plus')} ${esc(t('ui.addfiles'))}</button><button class="btn" data-open="cases">${icon('cases')} ${esc(t('cs.new'))}</button><span class="grow"></span>
  <select class="in" id="startlang" aria-label="${esc(t('set.lang'))}">${LANGS.map(l=>`<option value="${l}"${l===S.settings.lang?' selected':''}>${LANG_NAMES[l]}</option>`).join('')}</select>
  <select class="in" id="starttheme" aria-label="${esc(t('set.theme'))}"><option value="__lit"${S.settings.liturgical?' selected':''}>☦ ${esc(t('st3.litshort'))}</option><optgroup label="${esc(t('st3.chr'))}">${THEMES_CHR.map(k=>`<option value="${k}"${!S.settings.liturgical&&k===S.settings.theme?' selected':''}>${esc(t('th.'+k))}</option>`).join('')}</optgroup><optgroup label="${esc(t('st3.neu'))}">${THEMES_NEU.map(k=>`<option value="${k}"${!S.settings.liturgical&&k===S.settings.theme?' selected':''}>${esc(t('th.'+k))}</option>`).join('')}</optgroup></select><button class="btn sm" data-help="start" title="${esc(t('ui.help'))}">?</button></div>`;
  const inp=$('#startq');inp.oninput=()=>{const v=inp.value,pos=inp.selectionStart;renderStart(v);const n=$('#startq');n.focus();n.setSelectionRange(pos,pos)};
  inp.onkeydown=e=>{if(e.key==='Enter'){const b=$('#start .sapp');if(b)b.click();else openSpot(inp.value)}};$('#startspot').onclick=()=>openSpot(inp.value);
  $('#startlang').onchange=e=>setLang(e.target.value);$('#starttheme').onchange=e=>{const v=e.target.value;if(v==='__lit')S.settings.liturgical=true;else{S.settings.liturgical=false;S.settings.theme=v}saveSettings();renderDesk();refreshAll('settings')};
  const spq=$('[data-spq]',st);if(spq)spq.onclick=()=>openSpot(q);
  const hb=$('[data-help]',st);if(hb)hb.onclick=()=>{st.classList.remove('on');openHelp('manual')};
  if(typeof bindAssist==='function')bindAssist(st);
}
let _CP=null,_CPk='';function CP(){const d=document.documentElement,k=d.dataset.theme+'|'+d.dataset.ui;if(_CP&&_CPk===k)return _CP;const cs=getComputedStyle(d);const g=(n,f)=>cs.getPropertyValue('--cv-'+n).trim()||f;
  const bg=g('bg','#0b0a0c');const hex=bg.replace('#','');const rgb=hex.length===6?[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16)):[11,10,12];
  _CP={bg,bgA:`rgba(${rgb.join(',')},.8)`,l1:g('l1','rgba(255,255,255,.045)'),l2:g('l2','rgba(255,255,255,.02)'),grid:g('grid','rgba(201,165,92,.14)'),grid2:g('grid2','rgba(201,165,92,.5)'),ink:g('ink','#ece6dc'),ink2:g('ink2','#b9afa3'),ink3:g('ink3','#8a8078'),line:g('line','#4a3f50'),sel:g('sel','#fff'),land:g('land','#221e26'),landb:g('landb','rgba(201,165,92,.3)'),sea:g('sea','#0d1013'),light:d.dataset.ui==='light'};_CPk=k;return _CP}
const THEMES_CHR=['templar','byzantine','icon','cathedral','bethlehem','resurrection','passion','athos','pentecost','monastery','marble','parchment'],THEMES_NEU=['graphite','contrast'],THEMES=[...THEMES_CHR,...THEMES_NEU],LIGHT_THEMES=['parchment','marble','resurrection'];
/* Orthodox liturgical calendar: Pascha by the Julian computus (Meeus), fixed feasts on the New (Revised Julian) or Old (Julian) calendar */
function orthodoxPascha(Y){const a=Y%4,b=Y%7,c=Y%19,d=(19*c+15)%30,e=(2*a+4*b-d+34)%7;const m=Math.floor((d+e+114)/31),day=((d+e+114)%31)+1;const diff=Math.floor(Y/100)-Math.floor(Y/400)-2;return new Date(Y,m-1,day+diff)}
function liturgicalToday(now,cal){const Y=now.getFullYear();const day=new Date(Y,now.getMonth(),now.getDate());const D=x=>Math.round((day-x)/864e5);const P=orthodoxPascha(Y);const dp=D(P);const sh=cal==='old'?13:0;const fx=(m,d)=>D(new Date(Y,m-1,d+sh));
  if(dp>=-48&&dp<=-9)return {key:'lent',theme:'byzantine'};if(dp===-8||dp===-7)return {key:'palm',theme:'pentecost'};if(dp>=-6&&dp<=-1)return {key:'holyweek',theme:'passion'};if(dp>=0&&dp<=7)return {key:'pascha',theme:'resurrection'};if(dp>=8&&dp<=38)return {key:'pascha',theme:'templar'};if(dp>=39&&dp<=48)return {key:'ascension',theme:'marble'};if(dp>=49&&dp<=56)return {key:'pentecost',theme:'pentecost'};
  if(fx(1,6)>=0&&fx(1,6)<=8)return {key:'theophany',theme:'marble'};for(const b of [Y-1,Y]){const n=D(new Date(b,11,25+sh));if(n>=0&&n<=11)return {key:'nativity',theme:'bethlehem'};if(b===Y&&n>=-40&&n<0)return {key:'nativityfast',theme:'templar'}}
  if(fx(8,6)===0)return {key:'transfiguration',theme:'marble'};if(fx(8,1)>=0&&fx(8,15)<=0)return {key:fx(8,15)===0?'dormition':'dormitionfast',theme:'icon'};
  for(const [m,d,k] of [[3,25,'annunciation'],[9,8,'nativitytheotokos'],[11,21,'entry'],[2,2,'meeting']])if(fx(m,d)===0)return {key:k,theme:'icon'};
  return {key:'ordinary',theme:null}}
function toggleStart(){const st=$('#start');st.classList.toggle('on');if(st.classList.contains('on')){renderStart();setTimeout(()=>{if(innerWidth>760)$('#startq').focus()},30)}}
function closeStart(){$('#start').classList.remove('on')}
function setLang(l){if(!LANGS.includes(l))return;S.settings.lang=l;saveSettings();renderDesk();refreshAll('lang');
  // re-run analysis so labels and messages follow the new language
  (async()=>{for(const ev of S.evidence){if(ev.status==='done'){await analyzeEvidence(ev)}}crossCheck();BUS.emit('change')})()}
function tick(){const d=new Date();$('#clock').innerHTML=`${pad(d.getHours())}:${pad(d.getMinutes())}<br><span class="muted">${d.getUTCFullYear()}-${pad(d.getUTCMonth()+1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} UTC</span>`}
/* ---------- shared widgets ---------- */
function dropZone(){return `<div class="dz" data-dz tabindex="0"><b>${esc(t('ui.drop'))}</b>${esc(t('ui.dropsub'))}<div style="margin-top:12px"><button class="btn pri" data-act="add">${icon('plus')} ${esc(t('ui.addfiles'))}</button></div></div>`}
function sevTag(s){return `<span class="tag sev-${s}">${esc(t('sev.'+s))}</span>`}
function scoreBadge(ev){if(!ev.R)return `<span class="muted small">${esc(t('st.'+ev.status))}</span>`;const s=evScore(ev),v=verdictOf(s);return `<span class="tag ${VCLS[v]}" title="${esc(t('v.'+v))}">${s} · ${esc(t('v.'+v+'.s'))}</span>`}
function findingHTML(f,L){L=L||S.settings.lang;return `<div class="finding sev-${f.sev}"><div class="row">${sevTag(f.sev)}<b>${esc(tl(L,'f.'+f.key,f.p))}</b></div><p>${esc(tl(L,'fd.'+f.key,f.p))}</p></div>`}
function evOptions(sel,filter){const E=S.evidence.filter(e=>e.R&&(!filter||filter(e)));return E.map(e=>`<option value="${e.id}"${e.id===sel?' selected':''}>${esc(e.name)}</option>`).join('')}
function getEv(id){return S.evidence.find(e=>e.id===id)}
function evURL(ev){if(!ev.url)ev.url=URL.createObjectURL(ev.file);return ev.url}
function kvTable(obj){return `<table class="t kv"><tbody>${Object.entries(obj).map(([k,v])=>`<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</tbody></table>`}
function obsForm(tool){return `<details class="grp"><summary>${esc(t('lab.addobs'))}</summary><div class="col" style="padding:8px"><textarea class="in obs-text" placeholder="${esc(t('lab.obsph'))}"></textarea><div class="row"><select class="in obs-sev">${['info','low','med','high'].map(s=>`<option value="${s}">${esc(t('sev.'+s))}</option>`).join('')}</select><label class="row small"><input type="checkbox" class="obs-img" checked> ${esc(t('lab.attachimg'))}</label><span class="grow"></span><button class="btn gold obs-add" data-tool="${esc(tool)}">${esc(t('lab.save'))}</button></div></div></details>`}
function bindObs(c,ev,getCanvas){const b=$('.obs-add',c);if(!b)return;b.onclick=()=>{const txt=$('.obs-text',c).value.trim();if(!txt){toast(t('lab.needtext'));return}
  let img=null;const cv=getCanvas&&getCanvas();if(cv&&$('.obs-img',c).checked){try{const s=Math.min(1,640/cv.width);const o=document.createElement('canvas');o.width=Math.round(cv.width*s);o.height=Math.round(cv.height*s);o.getContext('2d').drawImage(cv,0,0,o.width,o.height);img=o.toDataURL('image/jpeg',0.82)}catch(e){}}
  (ev.obs=ev.obs||[]).push({ts:Date.now(),tool:t('app.'+b.dataset.tool),text:txt,sev:$('.obs-sev',c).value,img});logC('c.lab',ev.name,t('app.'+b.dataset.tool)+': '+txt.slice(0,120));saveCase();$('.obs-text',c).value='';toast(t('lab.saved'));BUS.emit('change')}}
function showOverlay(html,title){const o=document.createElement('div');o.className='overlay';o.dataset.ov=++WM.ovn;o.dataset.title=title||'';o.innerHTML=`<div class="box" role="dialog" aria-modal="true" aria-label="${esc(title||'')}"><div class="tb" style="cursor:default"><span class="ti">${esc(title||'')}</span><div class="wb"><button class="mn" title="${esc(t('wm.min'))}" aria-label="${esc(t('wm.min'))}">${icon('min')}</button><button class="mx" title="${esc(t('wm.max'))}" aria-label="${esc(t('wm.max'))}">${icon('max')}</button><button class="x" title="${esc(t('wm.close'))}" aria-label="${esc(t('wm.close'))}">${icon('close')}</button></div></div><div class="ov-body" style="flex:1;display:flex;flex-direction:column;min-height:0">${html}</div></div>`;document.body.appendChild(o);
  $('.x',o).onclick=()=>o.remove();o.addEventListener('click',e=>{if(e.target===o)o.remove()});$('.mn',o).onclick=()=>{o.classList.add('ovmin');renderTasks()};
  const mx=()=>{const on=o.classList.toggle('ovmax');const b=$('.mx',o);b.innerHTML=icon(on?'restore':'max');b.title=t(on?'wm.restore':'wm.max');b.setAttribute('aria-label',b.title)};$('.mx',o).onclick=mx;$('.tb',o).addEventListener('dblclick',e=>{if(!e.target.closest('.wb'))mx()});return o}
function ovRestore(n){const o=document.querySelector(`.overlay[data-ov="${n}"]`);if(o){o.classList.remove('ovmin');renderTasks()}}
new MutationObserver(m=>{if(m.some(r=>[...r.removedNodes].some(n=>n.classList&&n.classList.contains('overlay'))))renderTasks()}).observe(document.body,{childList:true});
