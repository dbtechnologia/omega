/* ================= AUTOSAVE — real-time case saving, workspace restore, Esc to close windows ================= */
const AS={ready:false,keepTold:false,dirty:false,saving:false,last:0,err:false,timer:null,ws:null};
/* every write of the case metadata goes through here, so the indicator always tells the truth */
{const _put=DB.put.bind(DB);DB.put=async function(store,k,v){const isCase=store==='kv'&&typeof k==='string'&&(k==='case'||k.startsWith('case:'));if(!isCase)return _put(store,k,v);
  AS.saving=true;asPaint();try{const r=await _put(store,k,v);AS.err=r===null;if(!AS.err){AS.dirty=false;AS.last=Date.now()}return r}catch(e){AS.err=true;throw e}finally{AS.saving=false;asPaint()}}}
function asMark(){AS.dirty=true;asPaint();clearTimeout(AS.timer);AS.timer=setTimeout(asFlush,1500)}
async function asFlush(){clearTimeout(AS.timer);if(!CASES.cur||CASES.busy)return;if(!AS.dirty&&Date.now()-AS.last<60000)return;try{await saveCaseNow()}catch(e){AS.err=true;asPaint()}}
function asPaint(){const el=$('#savest');if(!el)return;const st=AS.err?'err':AS.saving?'saving':AS.dirty?'dirty':'ok';el.dataset.st=st;
  const tm=AS.last?new Date(AS.last).toLocaleTimeString(S.settings.lang,{hour:'2-digit',minute:'2-digit',second:'2-digit'}):'';
  el.title=st==='ok'?t('as2.saved',{t:tm}):st==='saving'?t('as2.saving'):st==='dirty'?t('as2.dirty'):t('as2.err');$('#savelbl').textContent=st==='ok'?(tm?t('as2.savedshort',{t:tm.slice(0,5)}):t('as2.on')):st==='saving'||st==='dirty'?t('as2.saving'):t('as2.errshort')}
/* any case change marks the case dirty: evidence analysed, markers, links, targets, lens, custody, notes typed */
['change','tags','intel','lens','targets','links','custody','vault'].forEach(k=>BUS.on(k,()=>{if(CASES.cur&&!CASES.busy)asMark()}));
/* text typed anywhere in a window is kept live, without waiting for the field to lose focus */
document.addEventListener('input',e=>{const el=e.target;if(!el.closest||!el.closest('.win'))return;
  if(el.matches('[data-mnote]')){const m=S.tags.find(x=>x.id===el.dataset.mnote);if(m){m.note=el.value;saveCase();asMark()}return}
  if(el.matches('[data-kjt]')){const k=S.kj[+el.dataset.kjt];if(k){k.text=el.value;saveCase();asMark()}return}
  if(el.matches('textarea,input[type=text],input:not([type])'))asMark()},true);
/* leaving or hiding the page flushes immediately */
addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'){wsSave(true);if(AS.dirty||AS.saving===false)saveCaseNow()}});
addEventListener('pagehide',()=>{wsSave(true);saveCaseNow()});
addEventListener('beforeunload',()=>{if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();wsSave(true);saveCaseNow()});
setInterval(()=>{if(AS.dirty&&!AS.saving)asFlush()},5000);
/* workspace: open windows, position, size, tab and selection are saved per case and restored */
const WS_KEY=()=>'omega.ws.'+(CASES.cur||'');
function wsSnapshot(){return Object.values(WM.wins).map(w=>{const el=w.el;return {id:w.id,arg:typeof w.arg==='string'?w.arg:undefined,tab:typeof w.tab==='string'?w.tab:undefined,x:el.offsetLeft,y:el.offsetTop,w:el.offsetWidth,h:el.offsetHeight,max:el.classList.contains('max')&&!w.auto,min:!!w.min,z:+el.style.zIndex||0,focus:WM.focus===w.id}})}
function wsSave(now){if(AS.ws)return;const go=()=>{AS.ws=null;if(!AS.ready||!CASES.cur||CASES.busy||AS.restoring)return;try{localStorage.setItem(WS_KEY(),JSON.stringify({ts:Date.now(),wins:wsSnapshot()}))}catch(e){}};if(now){go();return}AS.ws=setTimeout(go,600)}
async function wsRestore(){let d=null;try{d=JSON.parse(localStorage.getItem(WS_KEY())||'null')}catch(e){}if(!d||!Array.isArray(d.wins)||!d.wins.length)return false;AS.restoring=true;
  try{const L=d.wins.filter(x=>APPS[x.id]).sort((a,b)=>a.z-b.z);const compact=isCompact();
    for(const x of L){const w=openApp(x.id,x.arg&&(!x.arg.startsWith('e')||getEv(x.arg)||x.arg.includes('|')||x.arg.includes(':'))?x.arg:undefined);if(!w)continue;if(x.tab){w.tab=x.tab;renderWin(x.id)}
      if(!compact){const el=w.el;if(x.max){el.classList.add('max');w.maxed=true;w.auto=false}else{el.classList.remove('max');el.style.width=x.w+'px';el.style.height=x.h+'px';el.style.left=x.x+'px';el.style.top=x.y+'px'}}
      if(x.min&&!compact){w.min=true;w.el.classList.add('hide')}wmLabels(w)}
    fitWindows();const f=L.find(x=>x.focus&&!x.min);if(f&&WM.wins[f.id])focusWin(f.id);renderTasks();return true}finally{AS.restoring=false}}
/* hook window lifecycle so the workspace is saved as you work */
{const _o=openApp;openApp=function(id,arg){const w=_o(id,arg);wsSave();return w}}
{const _c=closeWin;closeWin=function(id){const w=WM.wins[id];if(w){const a=document.activeElement;if(a&&w.el.contains(a)&&a.blur)a.blur()}_c(id);wsSave()}}
{const _m=minWin;minWin=function(id){_m(id);wsSave()}}
{const _f=focusWin;focusWin=function(id){const was=WM.focus;_f(id);if(was!==id)wsSave()}}
document.addEventListener('pointerup',e=>{if(e.target.closest&&e.target.closest('.win .tb,.win .rs,.win .wb'))wsSave()},true);
/* Esc: closes the top layer — dialog, Spotlight, menu, a text field (keeps what you typed), then the focused window.
   The case dashboard (the main system window) is never closed by Esc. */
const ESC_KEEP=new Set(['overview']);
function topWindow(){let best=null,z=-1;for(const w of Object.values(WM.wins)){if(w.min||w.el.classList.contains('hide'))continue;const zz=+w.el.style.zIndex||0;if(zz>z){z=zz;best=w}}return best}
addEventListener('keydown',e=>{if(e.key!=='Escape'||e.defaultPrevented||document.getElementById('ql'))return;
  const ov=[...document.querySelectorAll('.overlay:not(.ovmin)')].pop();if(ov){e.preventDefault();e.stopImmediatePropagation();const x=ov.querySelector('.tb .x,.x');if(x)x.click();else ov.remove();return}
  if(typeof SPOT!=='undefined'&&SPOT.open)return;
  if($('#start').classList.contains('on')){e.preventDefault();e.stopImmediatePropagation();closeStart();$('#startbtn').focus();return}
  $$('.tip').forEach(x=>x.classList.add('hide'));
  const ae=document.activeElement;if(ae&&ae.closest&&ae.closest('.win')&&/^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)&&ae.type!=='checkbox'&&ae.type!=='radio'&&ae.type!=='range'){e.preventDefault();e.stopImmediatePropagation();ae.blur();ae.closest('.win').focus&&ae.closest('.win').focus();return}
  if(S.settings.escClose===false)return;
  const w=WM.wins[WM.focus]&&!WM.wins[WM.focus].min?WM.wins[WM.focus]:topWindow();if(!w)return;e.preventDefault();e.stopImmediatePropagation();
  if(ESC_KEEP.has(w.id)){const el=w.el;el.classList.remove('escno');void el.offsetWidth;el.classList.add('escno');if(!AS.keepTold){AS.keepTold=true;toast(t('as2.keep'))}return}
  closeWin(w.id);const n=topWindow();if(n)focusWin(n.id)},true);

{const _s=switchCase;switchCase=async function(id,keep){AS.ready=false;wsSave(true);try{await _s(id,keep)}finally{try{await wsRestore()}catch(e){}AS.ready=true;asPaint()}}}
document.addEventListener('click',e=>{if(e.target.closest('#savest')){saveCaseNow().then(()=>toast(t('as2.saved',{t:new Date().toLocaleTimeString(S.settings.lang)})))}});
