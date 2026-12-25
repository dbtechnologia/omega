/* ================= TRANSLATE — translate any text in any tool into the 7 languages of the system =================
   Engine: the browser's built-in on-device translator (Translator API) when present — after its language pack is
   installed it works offline and nothing leaves the device. Language detection: browser LanguageDetector, or a
   built-in stop-word detector that always works offline. If no on-device engine exists, the user may choose to open
   an online translator; nothing is ever sent automatically. */
const TR_STOP={en:'the and of to is in that it was for you with on are this be have not',pt:'que de não é um uma para com os as do da em você no na mas por',fr:'le la les de des et est un une pas que vous dans pour sur ce qui',it:'il la di che non è un una per con sono del della gli ma questo',pl:'nie się jest to że na w z do co jak ale tak już czy jestem',de:'der die das und ist nicht ich ein eine zu mit den sie es von auf',es:'que de no el la los es un una por con para las del se lo'};
const TR_SET=Object.fromEntries(Object.entries(TR_STOP).map(([k,v])=>[k,new Set(v.split(' '))]));
function trDetectLocal(text){const w=nrm(text).match(/[a-ząćęłńóśźżßàâçéèêëîïôûùüÿñ]+/g)||[];if(w.length<2)return null;const sc={};for(const l in TR_SET){sc[l]=0;for(const x of w.slice(0,600))if(TR_SET[l].has(x))sc[l]++}
  const s=Object.entries(sc).sort((a,b)=>b[1]-a[1]);if(!s[0][1])return null;return {lang:s[0][0],conf:Math.min(.99,s[0][1]/Math.max(3,w.length*.25))}}
const TRX={cache:new Map(),det:null};
function trSupported(){return typeof self.Translator!=='undefined'&&typeof Translator.create==='function'}
async function trDetect(text){try{if(typeof self.LanguageDetector!=='undefined'){TRX.det=TRX.det||await LanguageDetector.create();const r=await TRX.det.detect(text.slice(0,2000));const b=r&&r[0];if(b&&LANGS.includes(b.detectedLanguage)&&b.confidence>.4)return {lang:b.detectedLanguage,conf:b.confidence}}}catch(e){}return trDetectLocal(text)}
async function trAvailability(src,dst){if(!trSupported())return 'none';try{return await Translator.availability({sourceLanguage:src,targetLanguage:dst})}catch(e){return 'none'}}
async function trTranslate(text,src,dst,onProg){if(src===dst)return text;const k=src+'>'+dst;let tr=TRX.cache.get(k);
  if(!tr){tr=await Translator.create({sourceLanguage:src,targetLanguage:dst,monitor(m){m.addEventListener('downloadprogress',e=>onProg&&onProg(e.loaded))}});TRX.cache.set(k,tr)}
  const parts=text.split(/(\n{2,})/);const out=[];for(const p of parts){if(!p.trim()){out.push(p);continue}out.push(await tr.translate(p))}return out.join('')}
/* the translation panel — used from the selection bar, Inspector, transcripts, Lens, notes */
async function openTranslate(text,o={}){text=String(text||'').trim();if(!text){toast(t('tr.empty'));return}const det0=trDetectLocal(text);const ui=S.settings.lang;const pref=LEARN.data&&LEARN.data.trTo;
  const dst0=o.to||(pref&&(!det0||pref!==det0.lang)?pref:det0&&det0.lang===ui?(ui==='en'?'pt':'en'):ui);
  const ov=showOverlay(`<div class="col trbox"><div class="row"><label class="f grow">${esc(t('tr.from'))}<select class="in" id="trs"><option value="">${esc(t('tr.auto'))}</option>${LANGS.map(l=>`<option value="${l}">${LANG_NAMES[l]}</option>`).join('')}</select></label><span class="trarrow">→</span><label class="f grow">${esc(t('tr.to'))}<select class="in" id="trd">${LANGS.map(l=>`<option value="${l}"${l===dst0?' selected':''}>${LANG_NAMES[l]}</option>`).join('')}</select></label></div>
    <div class="trcols"><div><b class="small">${esc(t('tr.orig'))}</b><div class="trtxt" id="tro">${esc(text.slice(0,20000))}</div></div><div><b class="small">${esc(t('tr.result'))}</b><div class="trtxt" id="trr" aria-live="polite"></div></div></div>
    <p class="small muted" id="trst" style="margin:0"></p><div class="row"><button class="btn sm" id="trspk">🔊 ${esc(t('tr.listen'))}</button><button class="btn sm" id="trcp">${icon('copy')} ${esc(t('tr.copy'))}</button>${o.onSave?`<button class="btn sm" id="trsv">${icon('plus')} ${esc(t('tr.save'))}</button>`:''}<span class="grow"></span><button class="btn sm" id="tronl" hidden>${esc(t('tr.online'))} ↗</button><button class="btn pri" id="trgo">${esc(t('tr.go'))}</button></div></div>`,t('tr.title'));
  const st=$('#trst',ov),res=$('#trr',ov);let last='';
  const det=await trDetect(text);if(det){$('#trs',ov).value=det.lang;st.textContent=t('tr.detected',{l:LANG_NAMES[det.lang],p:Math.round(det.conf*100)})}
  const go=async()=>{const src=$('#trs',ov).value||(det&&det.lang)||'en',dst=$('#trd',ov).value;if(src===dst){res.textContent=text;last=text;st.textContent=t('tr.same');return}
    const av=await trAvailability(src,dst);if(av==='none'||av==='unavailable'){st.textContent=av==='none'?t('tr.noengine'):t('tr.nopair');$('#tronl',ov).hidden=false;res.innerHTML=`<span class="muted">${esc(t('tr.fallback'))}</span>`;return}
    st.textContent=av==='available'?t('tr.working'):t('tr.downloading');res.textContent='…';
    try{last=await trTranslate(text,src,dst,p=>{st.textContent=t('tr.downloading')+' '+Math.round(p*100)+'%'});res.textContent=last;st.textContent=t('tr.done',{a:LANG_NAMES[src],b:LANG_NAMES[dst]});LEARN&&LEARN.data&&(LEARN.data.trTo=dst)}catch(e){console.error(e);st.textContent=t('tr.fail');$('#tronl',ov).hidden=false}};
  $('#trgo',ov).onclick=go;$('#trd',ov).onchange=go;$('#trs',ov).onchange=go;
  $('#trcp',ov).onclick=()=>copyText(last||text);$('#trspk',ov).onclick=()=>speak(last||text,last?$('#trd',ov).value:($('#trs',ov).value||S.settings.lang));
  if(o.onSave)$('#trsv',ov).onclick=()=>{if(last){o.onSave(last,$('#trd',ov).value);toast(t('tr.saved'))}};
  $('#tronl',ov).onclick=async()=>{if(!(await vConfirm(t('tr.onlinewarn'),t('tr.title'),t('tr.online'))))return;const src=$('#trs',ov).value||'auto',dst=$('#trd',ov).value;open('https://translate.google.com/?sl='+src+'&tl='+dst+'&op=translate&text='+encodeURIComponent(text.slice(0,4500)),'_blank','noopener')};
  if(trSupported())go();else{st.textContent=t('tr.noengine');$('#tronl',ov).hidden=false}}
/* read aloud with the system's voices (offline on most systems) */
function speak(text,lang){try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(String(text).slice(0,5000));u.lang=({en:'en-US',pt:'pt-BR',fr:'fr-FR',it:'it-IT',pl:'pl-PL',de:'de-DE',es:'es-ES'})[lang]||lang;const v=speechSynthesis.getVoices().find(v=>v.lang&&v.lang.toLowerCase().startsWith(lang));if(v)u.voice=v;speechSynthesis.speak(u)}catch(e){toast(t('tr.nospeak'))}}
/* selection bar: select text anywhere in a window → translate · search · copy · listen */
(()=>{let bar=null,tm=null;const hide=()=>{if(bar){bar.remove();bar=null}};
  document.addEventListener('selectionchange',()=>{clearTimeout(tm);tm=setTimeout(()=>{const sel=getSelection();const s=sel&&String(sel).trim();if(!s||s.length<2||!sel.rangeCount){hide();return}
    const a=sel.anchorNode&&(sel.anchorNode.nodeType===1?sel.anchorNode:sel.anchorNode.parentElement);if(!a||!a.closest('.win .wc,.trtxt,.man')||a.closest('input,textarea'))return hide();
    const r=sel.getRangeAt(0).getBoundingClientRect();if(!r.width&&!r.height)return hide();if(!bar){bar=document.createElement('div');bar.id='selbar';bar.setAttribute('role','toolbar');document.body.appendChild(bar)}
    bar.innerHTML=`<button data-sb="tr">${esc(t('tr.short'))}</button><button data-sb="sp">${icon('search')}</button><button data-sb="cp">${icon('copy')}</button><button data-sb="say" aria-label="${esc(t('tr.listen'))}">🔊</button>`;bar.dataset.text=s.slice(0,20000);
    $$('[data-sb]',bar).forEach(b=>b.title=b.dataset.sb==='sp'?t('sp.open2'):b.dataset.sb==='cp'?t('tr.copy'):b.dataset.sb==='say'?t('tr.listen'):t('tr.title'));
    const x=Math.max(6,Math.min(innerWidth-190,r.left+r.width/2-90)),y=r.top>52?r.top-44:r.bottom+8;bar.style.left=x+'px';bar.style.top=y+'px'},220)});
  document.addEventListener('mousedown',e=>{if(bar&&!e.target.closest('#selbar'))setTimeout(()=>{const s=String(getSelection()||'').trim();if(!s)hide()},10)},true);
  document.addEventListener('click',e=>{const b=e.target.closest('#selbar [data-sb]');if(!b)return;const s=bar.dataset.text;hide();const k=b.dataset.sb;if(k==='tr')openTranslate(s);else if(k==='sp')openSpot(s.slice(0,80));else if(k==='cp')copyText(s);else{const d=trDetectLocal(s);speak(s,d?d.lang:S.settings.lang)}})})();
