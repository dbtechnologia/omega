/* ================= AUTO — everything runs by itself in the background, with a visible activity indicator =================
   When a file finishes its basic analysis: images get a scene reading (and the on-device AI description if enabled and present),
   audio and video get speech segments and voices (voices.js), videos get their visual context, and speech is transcribed to text
   automatically when the browser has an on-device recogniser for the chosen language. Similar images and voice groups are refreshed. */
const AUTOX={q:[],run:false,done:[],cur:null,total:0,
  on(k){return S.settings['auto_'+k]!==false},
  push(ev){if(!ev||this.q.includes(ev)||this.done.some(d=>d.id===ev.id&&d.ok))return;this.q.push(ev);this.total++;this.ui();if(!this.run)this.loop()},
  async loop(){this.run=true;while(this.q.length){const ev=this.q.shift();if(!S.evidence.includes(ev))continue;this.cur={ev,step:''};this.ui();let ok=true;try{await this.one(ev)}catch(e){ok=false;console.warn('auto',ev.name,e)}this.done.unshift({id:ev.id,name:ev.name,ok,ts:Date.now(),steps:this.cur.steps||[]});this.done=this.done.slice(0,80);await sleep(30)}
    this.cur=null;this.run=false;try{await similarImages(true)}catch(e){}XREV++;BUS.emit('change');this.ui();if(this.total){const n=this.total;this.total=0;toast(t('au.finished',{n}))}},
  step(k){this.cur.step=k;(this.cur.steps=this.cur.steps||[]).push(k);this.ui()},
  async one(ev){const k=ev.det&&ev.det.kind;
    if(k==='image'&&this.on('scene')&&!visOf(ev.id)){this.step('scene');const b=await bitmap(ev.file);if(b){const c=mkCanvas(b.width,b.height);ctx2(c).drawImage(b,0,0);const ai=this.on('ai')&&(await aiStatus())==='available';await visAnalyze(ev,c,ai)}}
    if(k==='audio'||k==='video'){if(ev.size>600e6)return;this.step('voices');let T=trOf(ev.id);if(!T||T.vver!==2){T=await trSegment(ev);S.tr=S.tr||{};S.tr[ev.id]=T;saveCase();BUS.emit('tr')}
      if(k==='video'&&this.on('visual')&&!T.visual){this.step('visual');try{await vxVisual(ev)}catch(e){}}
      if(this.on('text')&&!T.segs.some(s=>s.text)){const lang=S.settings.trLang||S.settings.lang;if((await srLocal(lang))==='available'){this.step('text');try{await trRecognize(ev,lang)}catch(e){}}}}},
  busy(){return this.run||(typeof TRQ!=='undefined'&&TRQ.run)||(typeof AUTO!=='undefined'&&AUTO.run)},
  ui(){const b=$('#autost');if(!b)return;const n=this.q.length+(this.cur?1:0)+((typeof TRQ!=='undefined'&&TRQ.q.length)||0);b.hidden=!this.busy()&&!n;b.classList.toggle('spin',this.busy());b.querySelector('span').textContent=n?String(n):'';
    b.title=this.cur?t('au.now',{f:this.cur.ev.name,s:t('au.s.'+(this.cur.step||'start'))}):t('au.idle')}};
/* every analysed file enters the automatic queue (segmentation is done here, so the older queue stands down) */
TRQ.push=async()=>{};
{const _p=AUTO.push.bind(AUTO);AUTO.push=function(ev){const r=_p(ev);AUTOX.push(ev);return r}}
/* activity indicator in the tray and its panel */
(function(){const tray=$('#tray');if(!tray||$('#autost'))return;tray.insertAdjacentHTML('afterbegin',`<button id="autost" class="autost" hidden aria-label="${esc(t('au.title'))}">${icon('refresh')}<span></span></button>`);$('#autost').onclick=()=>auPanel()})();
function auPanel(){const row=d=>`<tr><td>${d.ok?'✓':'⚠'}</td><td>${esc(d.name)}</td><td class="small muted">${d.steps.map(s=>esc(t('au.s.'+s))).join(' · ')||'—'}</td><td class="small muted">${new Date(d.ts).toLocaleTimeString()}</td></tr>`;
  const ov=showOverlay(`<div class="col" style="padding:14px;gap:8px"><p class="small muted">${esc(t('au.help'))}</p><div id="aunow"></div><table class="t"><tbody>${AUTOX.done.map(row).join('')||`<tr><td class="muted">${esc(t('au.none'))}</td></tr>`}</tbody></table><div class="row"><span class="grow"></span><button class="btn sm" id="auset">${icon('settings')} ${esc(t('au.tab'))}</button><button class="btn sm gold" id="auall">${icon('refresh')} ${esc(t('au.rerun'))}</button></div></div>`,t('au.title'));
  const now=()=>{const n=$('#aunow',ov);if(!n)return;n.innerHTML=AUTOX.cur?`<div class="card small">⏳ ${esc(t('au.now',{f:AUTOX.cur.ev.name,s:t('au.s.'+(AUTOX.cur.step||'start'))}))} · ${esc(t('au.queue',{n:AUTOX.q.length}))}</div>`:'';if(ov.isConnected)setTimeout(now,800)};now();
  $('#auset',ov).onclick=()=>{ov.remove();const w=openApp('settings');w.tab='auto';renderWin('settings')};$('#auall',ov).onclick=()=>{S.evidence.filter(e=>e.R).forEach(e=>{AUTOX.done=AUTOX.done.filter(d=>d.id!==e.id);AUTOX.push(e)});ov.remove()}}
/* Settings → Automation */
{const _r=APPS.settings.render;APPS.settings.render=function(c,w){if(w.tab!=='auto'){_r.call(this,c,w);const tb=$('.tabs',c);if(tb&&!tb.querySelector('[data-st=auto]')){const L=tb.querySelector('[data-st=langs]');(L||tb.lastElementChild).insertAdjacentHTML(L?'afterend':'beforebegin',`<button data-st="auto">${esc(t('au.tab'))}</button>`);tb.querySelector('[data-st=auto]').onclick=()=>{w.tab='auto';renderWin('settings')}}return}
  this.langs(c,w);const tabs=$('.tabs',c);$$('button',tabs).forEach(b=>b.classList.toggle('on',b.dataset.st==='auto'));[...c.children].forEach(x=>{if(x!==tabs)x.remove()});
  const K=[['scene','au.k.scene'],['ai','au.k.ai'],['visual','au.k.visual'],['text','au.k.text'],['deep','au.k.deep']];
  c.insertAdjacentHTML('beforeend',`<div class="card col" style="gap:8px"><h4 class="h">⚙ ${esc(t('au.tab'))}</h4><p class="small muted">${esc(t('au.d'))}</p>${K.map(([k,l])=>`<label class="row"><input type="checkbox" data-au="${k}"${(k==='deep'?S.settings.autoDeep!==false:AUTOX.on(k))?' checked':''}> <span>${esc(t(l))}<br><span class="small muted">${esc(t(l+'d'))}</span></span></label>`).join('')}
    <label class="f">${esc(t('au.lang'))}<select class="in" id="aulang">${LANGS.map(l=>`<option value="${l}"${(S.settings.trLang||S.settings.lang)===l?' selected':''}>${esc(LANG_NAMES[l])}</option>`).join('')}</select></label><div class="row"><span class="small muted grow" id="austat"></span><button class="btn sm gold" id="aurun">${icon('refresh')} ${esc(t('au.rerun'))}</button></div></div>`);
  $$('[data-au]',c).forEach(x=>x.onchange=()=>{const k=x.dataset.au;if(k==='deep')S.settings.autoDeep=x.checked;else S.settings['auto_'+k]=x.checked;saveSettings()});$('#aulang',c).onchange=e=>{S.settings.trLang=e.target.value;saveSettings();st()};
  const st=async()=>{const el=$('#austat',c);if(!el)return;const l=S.settings.trLang||S.settings.lang;const s=await srLocal(l);const a=await aiStatus();el.textContent=t('au.stat',{t:s==='available'?'✓':s==='downloadable'?'⤓':'✗',a:a==='available'?'✓':a==='downloadable'?'⤓':'✗'})};st();
  $('#aurun',c).onclick=()=>{S.evidence.filter(e=>e.R).forEach(e=>{AUTOX.done=AUTOX.done.filter(d=>d.id!==e.id);AUTOX.push(e)});toast(t('au.started'))}}}
/* ---------- window menus (right click / long press on a title bar or a taskbar button) and keyboard shortcuts ---------- */
function wmMenu(id,x,y){closeCtx();const w=WM.wins[id];if(!w)return;const mx=w.el.classList.contains('max');const items=[[w.min?'restore':'min',t(w.min?'wm.restore':'wm.min'),()=>w.min?restoreWin(id):minWin(id)],[mx?'restore':'max',t(mx?'wm.restore':'wm.max'),()=>{if(w.min)restoreWin(id);maxWin(id)}],null,['help',t('ui.help'),()=>openHelp(id)],null,['close',t('wm.close'),()=>closeWin(id)],['close',t('wm.closeothers'),()=>Object.keys(WM.wins).filter(k=>k!==id).forEach(closeWin)],['min',t('wm.minall'),()=>Object.keys(WM.wins).forEach(minWin)]];
  const m=document.createElement('div');m.id='ctx';m.setAttribute('role','menu');m.innerHTML=`<div class="ctxh">${esc(t('app.'+id))}</div>`+items.map((i,n)=>i?`<button role="menuitem" data-wi="${n}">${icon(i[0])}<span>${esc(i[1])}</span></button>`:'<hr>').join('');document.body.appendChild(m);
  const r=m.getBoundingClientRect();m.style.left=Math.max(4,Math.min(innerWidth-r.width-4,x))+'px';m.style.top=Math.max(4,Math.min(innerHeight-r.height-4,y-(y>innerHeight/2?r.height:0)))+'px';$$('[data-wi]',m).forEach(b=>b.onclick=()=>{closeCtx();items[+b.dataset.wi][2]()});$('[data-wi]',m).focus()}
document.addEventListener('contextmenu',e=>{const tk=e.target.closest&&e.target.closest('[data-task]');const tb=e.target.closest&&e.target.closest('.win > .tb');const id=tk?tk.dataset.task:tb?tb.parentElement.dataset.app:null;if(!id||!WM.wins[id])return;e.preventDefault();e.stopPropagation();wmMenu(id,e.clientX,e.clientY)},true);
addEventListener('keydown',e=>{if(!e.altKey||e.ctrlKey||e.metaKey)return;const id=WM.focus;if(!id||!WM.wins[id])return;const w=WM.wins[id];
  if(e.key==='ArrowDown'){e.preventDefault();if(w.el.classList.contains('max'))maxWin(id,false);else minWin(id)}else if(e.key==='ArrowUp'){e.preventDefault();maxWin(id,true)}
  else if((e.key==='ArrowLeft'||e.key==='ArrowRight')&&!isCompact()){e.preventDefault();w.el.classList.remove('max','snapl','snapr');w.el.classList.add(e.key==='ArrowLeft'?'snapl':'snapr');w.maxed=false;wmLabels(w);BUS.emit('resize',id)}
  else if(e.key==='F4'||e.key.toLowerCase()==='w'&&e.shiftKey){e.preventDefault();closeWin(id)}});
{const _f=fitWindows;fitWindows=function(){_f();Object.values(WM.wins).forEach(wmLabels)}}
