/* ================= BOOT ================= */
async function addFiles(list,meta){
  const arr=Array.from(list||[]).filter(f=>f&&f.size>=0);if(!arr.length)return;
  const fresh=[];
  for(const f of arr){const ev={id:uid(),file:f,name:f.name,size:f.size,added:Date.now(),status:'queue',notes:'',obs:[],...(meta&&meta.parent?{parent:meta.parent,poff:meta.poff,layer:meta.layer||null}:{})};S.evidence.push(ev);fresh.push(ev);DB.put('files',ev.id,{name:f.name,type:f.type,lastModified:f.lastModified,blob:f,case:CASES.cur})}
  BUS.emit('change');if(!WM.wins.evidence&&!WM.wins.overview)openApp('evidence');toast(t('ui.analyzing',{n:arr.length}));
  for(const ev of fresh){await analyzeEvidence(ev);crossCheck();await logC(ev.layer?'c.layer':ev.parent?'c.carved':'c.added',ev.name,ev.hashes?'SHA-256 '+ev.hashes.sha256+' · '+ev.size+' bytes · '+(ev.det?ev.det.label:'')+' · '+t('cat.'+catOf(ev)):(ev.err||''));BUS.emit('change');if(ev.R)AUTO.push(ev)}
  saveCase();toast(t('ui.analyzed',{n:arr.length}));
}
function removeEvidence(id){const i=S.evidence.findIndex(e=>e.id===id);if(i<0)return;const ev=S.evidence[i];S.evidence.splice(i,1);if(ev.url)URL.revokeObjectURL(ev.url);if(ev.thumbURL)URL.revokeObjectURL(ev.thumbURL);DB.del('files',id);
  logC('c.removed',ev.name,ev.hashes?'SHA-256 '+ev.hashes.sha256:'');crossCheck();saveCase();BUS.emit('change')}
async function restore(){
  const meta=await DB.get('kv',caseMetaKey(CASES.cur));const files=(await DB.all('files')).filter(([k,v])=>fileBelongs(v,CASES.cur));if(meta&&Array.isArray(meta.custody))S.custody=meta.custody;if(meta&&Array.isArray(meta.targets))S.targets=meta.targets;if(meta){['tags','watch','hashset','kj'].forEach(k=>{if(Array.isArray(meta[k]))S[k]=meta[k]});if(meta.ach&&meta.ach.hyps)S.ach=meta.ach;if(typeof meta.bluf==='string')S.bluf=meta.bluf;if(meta.graphImg)S.graphImg=meta.graphImg;if(Array.isArray(meta.cmps))S.cmps=meta.cmps;if(meta.assist&&Array.isArray(meta.assist.dismissed))S.assist=meta.assist;if(meta.lens&&typeof meta.lens==='object')S.lens=meta.lens;if(Array.isArray(meta.links))S.links=meta.links;if(Array.isArray(meta.mdis))S.mdis=meta.mdis;if(meta.tr&&typeof meta.tr==='object')S.tr=meta.tr;if(meta.labev&&typeof meta.labev==='object')S.labev=meta.labev;if(meta.vis&&typeof meta.vis==='object')S.vis=meta.vis;if(meta.lang&&typeof meta.lang==='object')S.lang=meta.lang;if(meta.web&&typeof meta.web==='object')S.web=meta.web;if(Array.isArray(meta.intel))S.intel=meta.intel}
  for(const [id,v] of files){if(!v||!v.blob)continue;const f=v.blob instanceof File?v.blob:new File([v.blob],v.name,{type:v.type,lastModified:v.lastModified});const m=((meta&&meta.ev)||[]).find(x=>x.id===id)||{};
    S.evidence.push({id,file:f,name:v.name,size:f.size,added:m.added||Date.now(),status:'queue',notes:m.notes||'',obs:m.obs||[],grade:m.grade||null,parent:m.parent||null,poff:m.poff,layer:m.layer||null,viewed:!!m.viewed,tools:m.tools||[]})}
  S.evidence.sort((a,b)=>a.added-b.added);BUS.emit('change');
  for(const ev of S.evidence)await analyzeEvidence(ev);crossCheck();BUS.emit('change');S.evidence.forEach(e=>{if(e.R)AUTO.push(e)});
  if(S.evidence.length){logC('c.session','',t('ui.restored',{n:S.evidence.length}));toast(t('ui.restored',{n:S.evidence.length}))}
}
let rafPending=false;
BUS.on('change',()=>{if(rafPending)return;rafPending=true;requestAnimationFrame(()=>{rafPending=false;refreshAll('change')})});
BUS.on('custody',()=>refreshAll('custody'));BUS.on('targets',()=>refreshAll('targets'));BUS.on('tags',()=>refreshAll('tags'));BUS.on('intel',()=>refreshAll('intel'));
function boot(){
  loadSettings();
  $('#startbtn').insertAdjacentHTML('afterbegin',sealSVG());
  renderDesk();tick();setInterval(tick,15000);
  document.addEventListener('pointerdown',e=>{lastPtr=e.pointerType||'mouse';if(!e.target.closest('#start')&&!e.target.closest('#startbtn'))closeStart()},true);
  document.addEventListener('click',e=>{
    const op=e.target.closest('[data-open]');if(op){e.preventDefault();const a=op.dataset.arg;openApp(op.dataset.open,a===undefined?undefined:a);return}
    if(e.target.closest('[data-act="add"]')){e.preventDefault();$('#fi').click();return}
    const tk=e.target.closest('[data-task]');if(tk){const id=tk.dataset.task,w=WM.wins[id];if(w){if(w.min||WM.focus!==id)restoreWin(id);else minWin(id)}return}const ot=e.target.closest('[data-ovtask]');if(ot){ovRestore(ot.dataset.ovtask);return}
  });
  $('#startbtn').onclick=toggleStart;$('#langsel').onchange=e=>setLang(e.target.value);
  $('#fi').onchange=e=>{addFiles(e.target.files);e.target.value=''};
  bindDrops();
  addEventListener('keydown',e=>{
    if((e.ctrlKey||e.metaKey)&&e.shiftKey){const k=e.key.toLowerCase();const map={o:null,e:'evidence',t:'timeline',r:'report',h:'manual',m:'map',i:'inspector',d:'overview'};if(k in map){e.preventDefault();if(k==='o')$('#fi').click();else openApp(map[k])}}
    if(e.key==='F1'){e.preventDefault();openHelp(WM.focus)}
  });
  addEventListener('resize',debounce(fitWindows,150));
  new MutationObserver(()=>{for(const c of document.querySelectorAll('.stack td:not([data-l])')){let i=0,p=c;while(p=p.previousElementSibling)i+=p.colSpan;const tb=c.closest('table');const hr=tb.tHead&&tb.tHead.rows[0];c.dataset.l=hr&&hr.cells[i]?hr.cells[i].textContent.trim():''}}).observe(document.body,{childList:true,subtree:true});
  (async()=>{await casesInit();await LEARN.load();renderDesk();if(!isCompact())openApp('overview');await restore();let ws=false;try{ws=await wsRestore()}catch(e){}if(isCompact()&&!Object.keys(WM.wins).length)openApp('overview');AS.ready=true;AS.last=Date.now();asPaint()})();
}
document.addEventListener('DOMContentLoaded',boot);
