/* ================= VISION — reliable face counting, scene reading, items and people, on-device image AI, narration, visual search, similar images =================
   Faces are only detected, counted and anonymised: nothing here compares faces or says who a person is.
   People are catalogued by what the examiner writes (name, role) or by a neutral description (clothing, position).
   Item search ("find this object in the other files") compares the picture of an object, never a face. */
IC.catalog='<rect x="3.5" y="4.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="4.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><path d="M14 17h6M17 14v6"/>';
IC.extract='<path d="M12 3v11m0 0-4-4m4 4 4-4"/><path d="M4 15v3.5A2.5 2.5 0 0 0 6.5 21h11a2.5 2.5 0 0 0 2.5-2.5V15"/>';
const shaOf=e=>(e.hashes&&e.hashes.sha256)||e.id;
const VIS={sim:null,simRev:-1,simBusy:false,ai:null};
/* ---------- 1. faces: a candidate is kept only if it really looks like a face (two eyes, symmetry, texture) ---------- */
function faceVerify(src,b){const S=64;const c=cropCanvas(src,b.x,b.y,b.w,b.h,S/Math.max(b.w,b.h,1));const W=c.width,H=c.height;if(W<14||H<14)return 0;const g=grayOf(ctx2(c).getImageData(0,0,W,H));
  let s=0,s2=0;for(const v of g){s+=v;s2+=v*v}const mu=s/g.length,sd=Math.sqrt(Math.max(1,s2/g.length-mu*mu));if(sd<9)return 0;
  const thr=mu-0.75*sd,m=new Uint8Array(W*H),y0=Math.floor(H*.16),y1=Math.floor(H*.6),x0=Math.floor(W*.06),x1=Math.ceil(W*.94);for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)m[y*W+x]=g[y*W+x]<thr?1:0;
  const C=components(m,W,H,3).list.filter(k=>k.w<W*.42&&k.h<H*.28&&k.w>=2&&k.h>=1);let eyes=0;
  for(let i=0;i<C.length;i++)for(let j=i+1;j<C.length;j++){const a=C[i],q=C[j];const ca=[a.x+a.w/2,a.y+a.h/2],cb=[q.x+q.w/2,q.y+q.h/2];const dy=Math.abs(ca[1]-cb[1])/H,dx=Math.abs(ca[0]-cb[0])/W,mid=(ca[0]+cb[0])/2/W;
    if(dy<.11&&dx>.2&&dx<.66&&Math.abs(mid-.5)<.16){const sim=Math.min(a.a,q.a)/Math.max(a.a,q.a);eyes=Math.max(eyes,.45+.35*sim+.2*(1-dy/.11))}}
  let d=0;const hw=W>>1;for(let y=0;y<H;y++)for(let x=0;x<hw;x++)d+=Math.abs(g[y*W+x]-g[y*W+W-1-x]);const sym=Math.max(0,1-d/(H*hw)/(1.6*sd));
  let mouth=0;{let a=0,n=0,r=0,rn=0;for(let y=Math.floor(H*.66);y<H*.86;y++)for(let x=Math.floor(W*.3);x<W*.7;x++){a+=g[y*W+x];n++}for(let y=Math.floor(H*.45);y<H*.62;y++)for(let x=Math.floor(W*.35);x<W*.65;x++){r+=g[y*W+x];rn++}if(n&&rn&&a/n<r/rn-4)mouth=1}
  return eyes?Math.min(1,eyes*.65+sym*.25+mouth*.1):0}
{const _df=detectFaces;detectFaces=async function(src,opt={}){const r=await _df(src);const L=r.faces||[];const minS=Math.max(12,Math.min(src.width,src.height)*.025);const out=[];let rej=0;
  for(const f of L){if(f.w<minS||f.h<minS||f.w/f.h>1.6||f.h/f.w>1.9){rej++;continue}const v=faceVerify(src,f);
    if(r.method==='api'){f.score=+Math.min(.99,.62+v*.33+(f.lm?.04:0)).toFixed(2);f.check=+v.toFixed(2);out.push(f);continue}
    const sc=v*.8+(f.score||0)*.2;if(v<.5||sc<(opt.min||.52)){rej++;continue}f.score=+sc.toFixed(2);f.check=+v.toFixed(2);out.push(f)}
  const kept=nms(out.sort((a,b)=>b.score-a.score),.3);return {method:r.method,faces:kept,rejected:rej+out.length-kept.length}}}
/* ---------- 2. scene reading (offline estimate from the pixels) ---------- */
function sceneAnalyze(src){const sc=Math.min(1,192/Math.max(src.width,src.height));const c=cropCanvas(src,0,0,src.width,src.height,sc);const W=c.width,H=c.height,d=ctx2(c).getImageData(0,0,W,H).data,N=W*H;
  let sky=0,veg=0,skin=0,dark=0,white=0,flat=0,lum=0,sat=0,warm=0,water=0;const g=new Float32Array(N);
  for(let i=0;i<N;i++){const r=d[i*4],gg=d[i*4+1],b=d[i*4+2];const y=.299*r+.587*gg+.114*b;g[i]=y;lum+=y;const mx=Math.max(r,gg,b),mn=Math.min(r,gg,b);const s=mx?(mx-mn)/mx:0;sat+=s;const row=(i/W)|0;
    if(row<H*.45&&b>r+8&&b>=gg-4&&y>95)sky++;if(row>H*.45&&b>r+15&&b>gg&&y<150&&s>.25)water++;if(gg>r+8&&gg>b+4&&s>.18)veg++;const cb=128-.168736*r-.331264*gg+.5*b,cr=128+.5*r-.418688*gg-.081312*b;if(cb>=80&&cb<=125&&cr>=138&&cr<=170&&y>50&&r>gg&&r>b)skin++;
    if(y<45)dark++;if(y>225&&s<.08)white++;if(r>gg+25&&r>b+40)warm++;if(i%W<W-1){const j=i+1;if(Math.abs(r-d[j*4])+Math.abs(gg-d[j*4+1])+Math.abs(b-d[j*4+2])<3)flat++}}
  lum/=N;sat/=N;let lap=0,ed=0;for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){const i=y*W+x;const l=4*g[i]-g[i-1]-g[i+1]-g[i-W]-g[i+W];lap+=l*l;if(Math.abs(l)>30)ed++}lap/=Math.max(1,(W-2)*(H-2));
  const hb=new Uint32Array(4096);for(let i=0;i<N;i++)hb[((d[i*4]>>4)<<8)|((d[i*4+1]>>4)<<4)|(d[i*4+2]>>4)]++;const hs=Array.from(hb).sort((a,b)=>b-a);let cov=0;for(let i=0;i<24;i++)cov+=hs[i];const graphic=cov/N>.93&&lap<400;
  const f=x=>x/N;const T=[];const add=(k,p)=>{if(p>=.35)T.push([k,+Math.min(.99,p).toFixed(2)])};
  const tr=findTextRegions(c,'text').length;if(graphic){sky=veg=water=skin=0}const outdoor=f(sky)*3+f(veg)*1.6+f(water);
  add('outdoor',Math.min(1,outdoor*2.2));add('indoor',!graphic&&outdoor<.12&&f(flat)<.45?.55+(.12-outdoor)*2:0);add('sky',f(sky)*4);add('vegetation',f(veg)*3);add('water',f(water)*4);
  add('night',lum<55?.5+(55-lum)/90:0);add('document',f(white)>.45&&tr>=3?.55+f(white)*.4:0);add('screen',graphic?.85:f(flat)>.6?.45+f(flat)*.4:0);add('text',tr>=2?.4+Math.min(.5,tr/20):0);
  add('skin',f(skin)>.06?.4+f(skin)*2:0);add('blurry',!graphic&&lap<40?.5+(40-lap)/80:0);add('lowlight',lum<85&&lum>=55?.45:0);add('warmlight',f(warm)>.35?.45+f(warm)*.4:0);add('mono',sat<.06?.6:0);
  return {tags:T.sort((a,b)=>b[1]-a[1]),m:{lum:+lum.toFixed(0),sat:+sat.toFixed(2),sharp:+lap.toFixed(0),edges:+(ed/N).toFixed(3),flat:+f(flat).toFixed(2),textRegions:tr,graphic}}}
/* ---------- 3. item proposals: regions that stand out from the background (each can be named and catalogued) ---------- */
function proposeObjects(src,max=8){const sc=Math.min(1,160/Math.max(src.width,src.height));const c=cropCanvas(src,0,0,src.width,src.height,sc);const W=c.width,H=c.height,d=ctx2(c).getImageData(0,0,W,H).data,N=W*H;
  let mr=0,mg=0,mb=0;for(let i=0;i<N;i++){mr+=d[i*4];mg+=d[i*4+1];mb+=d[i*4+2]}mr/=N;mg/=N;mb/=N;
  const sal=new Float32Array(N);for(let i=0;i<N;i++){const r=d[i*4],g=d[i*4+1],b=d[i*4+2];sal[i]=Math.sqrt((r-mr)**2+(g-mg)**2+(b-mb)**2)}
  const bl=new Float32Array(N);const R=2;for(let y=0;y<H;y++)for(let x=0;x<W;x++){let s=0,n=0;for(let dy=-R;dy<=R;dy++){const yy=y+dy;if(yy<0||yy>=H)continue;for(let dx=-R;dx<=R;dx++){const xx=x+dx;if(xx<0||xx>=W)continue;s+=sal[yy*W+xx];n++}}bl[y*W+x]=s/n}
  const th=Math.max(otsu(Array.from(bl,v=>Math.min(255,v))),28);const m=new Uint8Array(N);for(let i=0;i<N;i++)m[i]=bl[i]>th?1:0;
  const C=components(m,W,H,Math.max(12,N*.008)).list.filter(k=>k.w*k.h<N*.6&&!(k.w>W*.95&&k.h>H*.95));
  return nms(C.map(k=>({kind:'object',x:k.x/sc,y:k.y/sc,w:k.w/sc,h:k.h/sc,conf:+Math.min(.9,.35+k.a/(k.w*k.h)*.4+Math.min(.15,k.a/N)).toFixed(2),auto:true})).sort((a,b)=>b.conf-a.conf),.4).slice(0,max)}
/* ---------- 4. on-device image AI (the browser's built-in model: downloaded once, then runs offline; nothing is sent) ---------- */
const AI_IN=[{type:'image'},{type:'text',languages:['en']}];
async function aiStatus(){const L=self.LanguageModel;if(!L||!L.availability)return 'none';try{return await L.availability({expectedInputs:AI_IN,expectedOutputs:[{type:'text',languages:['en']}]})}catch(e){return 'none'}}
async function aiSession(onProg){if(VIS.ai)return VIS.ai;const sys='You describe images for a forensic examiner. Describe only what is visible. Never say who a person is, never guess names, age, ethnicity, religion or health; call people "person 1", "person 2" and describe only clothing, position and action. Reply with JSON only.';
  VIS.ai=await LanguageModel.create({expectedInputs:AI_IN,expectedOutputs:[{type:'text',languages:['en']}],initialPrompts:[{role:'system',content:sys}],monitor(m){m.addEventListener('downloadprogress',e=>onProg&&onProg(e.loaded))}});return VIS.ai}
async function aiDescribe(src,onProg){const s=await aiSession(onProg);const sc=Math.min(1,1024/Math.max(src.width,src.height));const c=cropCanvas(src,0,0,src.width,src.height,sc);
  const P='Return JSON: {"scene":"one or two sentences","setting":"indoor|outdoor|unknown","people":0,"persons":[{"desc":"clothing, position, action","box":[x,y,w,h]}],"items":[{"label":"short name","box":[x,y,w,h]}],"vehicles":[{"label":"type and colour","box":[x,y,w,h]}],"text":"visible text","flags":["weapon","money","drugs","document","screen","vehicle","animal","child"]}. Boxes are fractions 0-1 of the image. Keep labels short.';
  const raw=await s.prompt([{role:'user',content:[{type:'text',value:P},{type:'image',value:c}]}]);const j=JSON.parse(raw.slice(raw.indexOf('{'),raw.lastIndexOf('}')+1));
  const box=b=>Array.isArray(b)&&b.length===4?{x:clamp(+b[0],0,1)*src.width,y:clamp(+b[1],0,1)*src.height,w:clamp(+b[2],0,1)*src.width,h:clamp(+b[3],0,1)*src.height}:null;
  const det=[...(j.persons||[]).map((p,i)=>({kind:'person',read:t('vi.person',{n:i+1}),desc:String(p.desc||''),b:box(p.box)})),...(j.items||[]).map(o=>({kind:'object',read:String(o.label||''),b:box(o.box)})),...(j.vehicles||[]).map(o=>({kind:'object',read:String(o.label||''),b:box(o.box)}))].filter(x=>x.b&&x.b.w>4&&x.b.h>4).map(x=>({kind:x.kind,...x.b,read:x.read,desc:x.desc,conf:.6,auto:true,ai:true}));
  return {scene:String(j.scene||''),setting:j.setting||'',people:+j.people||0,text:String(j.text||''),flags:(j.flags||[]).map(String),det}}
/* stored per file: scene tags, AI description, proposals (kept in the case and in backups) */
function visOf(id){S.vis=S.vis||{};return S.vis[id]}
async function visAnalyze(ev,src,useAI,onProg,tt){const sc=sceneAnalyze(src);const faces=await detectFaces(src);const props=proposeObjects(src).filter(p=>!faces.faces.some(f=>iou(f,p)>.35));const o={ts:Date.now(),scene:sc,faces:faces.faces.length,rejected:faces.rejected||0,props:props.length,desc:'',ai:null};
  if(useAI&&await aiStatus()!=='none'){try{o.ai=await aiDescribe(src,onProg);o.desc=o.ai.scene}catch(e){o.aiErr=String(e&&e.message||e).slice(0,120)}}
  if(!o.desc)o.desc=visSentence(o);S.vis=S.vis||{};S.vis[ev.id]=Object.assign({},S.vis[ev.id]||{},o,{t:tt??null,dets:[...(o.ai?o.ai.det:[]),...props].map(d=>({kind:d.kind,read:d.read||'',desc:d.desc||'',conf:d.conf,box:{x:d.x/src.width,y:d.y/src.height,w:d.w/src.width,h:d.h/src.height},ai:!!d.ai}))});
  saveCase();BUS.emit('vis');return {o,faces,props}}
function visSentence(o){const k=o.scene.tags.map(x=>x[0]);const parts=[];const main=['document','screen','outdoor','indoor'].find(x=>k.includes(x));if(main)parts.push(t('sc.'+main));
  const ex=k.filter(x=>!['document','screen','outdoor','indoor','skin'].includes(x)).slice(0,4).map(x=>t('sc.'+x).toLowerCase());if(ex.length)parts.push(ex.join(', '));if(o.faces)parts.push(t('ii.faces',{n:o.faces}));if(o.props)parts.push(t('vi.props',{n:o.props}));return parts.join(' · ')}
/* ---------- 5. Lookout-style narration ---------- */
function narrate(ev,extra){const v=visOf(ev.id)||{};const L=S.settings.lang;const parts=[v.desc||'',extra||''];const T=((S.lens||{})[ev.id]||[]).filter(a=>a.text).map(a=>t('lk.'+a.type)+': '+a.text);if(T.length)parts.push(T.slice(0,8).join('. '));if(v.ai&&v.ai.text)parts.push(t('vi.saystext')+' '+v.ai.text);const s=parts.filter(Boolean).join('. ');if(!s){toast(t('vi.nothing'));return}speak(s,L);return s}
/* ---------- 6. visual fingerprints and similar images (photos and video frames) ---------- */
function sigOf(src){const c=mkCanvas(9,8),g=ctx2(c);g.drawImage(src,0,0,9,8);const d=g.getImageData(0,0,9,8).data;const bits=new Uint8Array(64);for(let y=0;y<8;y++)for(let x=0;x<8;x++){const i=(y*9+x)*4,j=i+4;bits[y*8+x]=(d[i]*.3+d[i+1]*.59+d[i+2]*.11)<(d[j]*.3+d[j+1]*.59+d[j+2]*.11)?1:0}
  const c2=mkCanvas(32,32),g2=ctx2(c2);g2.drawImage(src,0,0,32,32);const e=g2.getImageData(0,0,32,32).data;const h=new Float32Array(64);for(let i=0;i<e.length;i+=4)h[(e[i]>>6)*16+(e[i+1]>>6)*4+(e[i+2]>>6)]++;for(let i=0;i<64;i++)h[i]/=1024;return {bits,h}}
function sigSim(a,b){let ham=0;for(let i=0;i<64;i++)if(a.bits[i]!==b.bits[i])ham++;let hi=0;for(let i=0;i<64;i++)hi+=Math.min(a.h[i],b.h[i]);return {ham,hist:+hi.toFixed(2),score:+((1-ham/64)*.6+hi*.4).toFixed(2)}}
async function evFrames(ev,n=5,w=160){if(ev.det.kind==='image'){const b=await bitmap(ev.file);return b?[{t:null,c:b}]:[]}if(ev.det.kind!=='video')return [];const v=await vidOpen(ev.file);const d=v.duration||0;const out=[];
  for(let i=0;i<n;i++){const tt=d*(i+.5)/n;await vidSeek(v,tt);const c=mkCanvas(w,Math.max(16,Math.round(w*v.videoHeight/(v.videoWidth||1))));ctx2(c).drawImage(v,0,0,c.width,c.height);out.push({t:+tt.toFixed(2),c})}URL.revokeObjectURL(v.src);return out}
async function evSig(ev){if(ev._sig)return ev._sig;const F=await evFrames(ev,5);ev._sig=F.map(f=>({t:f.t,...sigOf(f.c)}));return ev._sig}
async function similarImages(force){if(!force&&VIS.sim&&VIS.simRev===S.evidence.length)return VIS.sim;if(VIS.simBusy)return VIS.sim||[];VIS.simBusy=true;
  try{const E=S.evidence.filter(e=>e.R&&(e.det.kind==='image'||e.det.kind==='video'));const sig=[];for(const e of E){try{for(const s of await evSig(e))sig.push({e,s})}catch(x){}}
    const P=new Map();for(let i=0;i<sig.length;i++)for(let j=i+1;j<sig.length;j++){const A=sig[i],B=sig[j];if(A.e===B.e||shaOf(A.e)===shaOf(B.e))continue;const r=sigSim(A.s,B.s);if(r.ham<=14&&r.score>=.8){const k=[A.e.id,B.e.id].sort().join('|');const p=P.get(k);if(!p||p.score<r.score)P.set(k,{a:A.e.id,b:B.e.id,ta:A.s.t,tb:B.s.t,...r})}}
    VIS.sim=[...P.values()].sort((a,b)=>b.score-a.score);VIS.simRev=S.evidence.length;BUS.emit('vis');return VIS.sim}finally{VIS.simBusy=false}}
/* ---------- 7. Lens-style visual search: find an object (never a face) in every image and video of the case ---------- */
function tplPrep(c){const s=24/Math.max(c.width,c.height);const k=cropCanvas(c,0,0,c.width,c.height,s);const W=k.width,H=k.height,d=ctx2(k).getImageData(0,0,W,H).data;const g=new Float32Array(W*H);let mu=0,cr=0,cg=0,cb=0;
  for(let i=0;i<W*H;i++){g[i]=d[i*4]*.299+d[i*4+1]*.587+d[i*4+2]*.114;mu+=g[i];cr+=d[i*4];cg+=d[i*4+1];cb+=d[i*4+2]}mu/=W*H;let v=0;for(let i=0;i<g.length;i++){g[i]-=mu;v+=g[i]*g[i]}return {W,H,g,n:Math.sqrt(v)||1,col:[cr/(W*H),cg/(W*H),cb/(W*H)],asp:c.width/c.height}}
function tplMatch(src,T){let best={score:0};for(const f of [.07,.11,.16,.24,.35,.5,.7]){const sw=Math.round(T.W/f);if(sw<T.W+2||sw>520)continue;const s=sw/src.width;const c=cropCanvas(src,0,0,src.width,src.height,s);const W=c.width,H=c.height;if(H<T.H+2)continue;
    const d=ctx2(c).getImageData(0,0,W,H).data;const g=new Float32Array(W*H);for(let i=0;i<W*H;i++)g[i]=d[i*4]*.299+d[i*4+1]*.587+d[i*4+2]*.114;
    const step=W*H>60000?2:1;for(let y=0;y+T.H<=H;y+=step)for(let x=0;x+T.W<=W;x+=step){let m=0;for(let yy=0;yy<T.H;yy++){const o=(y+yy)*W+x;for(let xx=0;xx<T.W;xx++)m+=g[o+xx]}m/=T.W*T.H;let num=0,den=0;
      for(let yy=0;yy<T.H;yy++){const o=(y+yy)*W+x,to=yy*T.W;for(let xx=0;xx<T.W;xx++){const v=g[o+xx]-m;num+=v*T.g[to+xx];den+=v*v}}const ncc=num/(Math.sqrt(den)||1)/T.n;if(ncc>best.score-.02){
        let r=0,gg=0,b=0;for(let yy=0;yy<T.H;yy+=2)for(let xx=0;xx<T.W;xx+=2){const i=((y+yy)*W+x+xx)*4;r+=d[i];gg+=d[i+1];b+=d[i+2]}const n=Math.ceil(T.H/2)*Math.ceil(T.W/2);const cd=Math.sqrt((r/n-T.col[0])**2+(gg/n-T.col[1])**2+(b/n-T.col[2])**2)/441;const sc=ncc-cd*.6;
        if(sc>best.score)best={score:+sc.toFixed(3),ncc:+ncc.toFixed(3),x:x/s,y:y/s,w:T.W/s,h:T.H/s}}}}return best}
async function findInCase(crop,opt={}){const T=tplPrep(crop);const out=[];const E=S.evidence.filter(e=>e.R&&(e.det.kind==='image'||e.det.kind==='video')&&e.id!==opt.skip);let i=0;
  for(const e of E){opt.onProg&&opt.onProg(++i,E.length);let F=[];try{F=await evFrames(e,e.det.kind==='video'?8:1,e.det.kind==='video'?480:2000)}catch(x){}
    let full=null;for(const f of F){const src=f.c.width>900?cropCanvas(f.c,0,0,f.c.width,f.c.height,900/f.c.width):f.c;const m=tplMatch(src,T);if(m.score>=(opt.min||.62)){const k=f.c.width/src.width;const r={evId:e.id,evName:e.name,t:f.t,score:m.score,box:{x:m.x*k/f.c.width,y:m.y*k/f.c.height,w:m.w*k/f.c.width,h:m.h*k/f.c.height}};if(!full||r.score>full.score)full=r}}if(full)out.push(full);await sleep(0)}
  return out.sort((a,b)=>b.score-a.score)}
function dataUrlCanvas(u){return new Promise(r=>{const im=new Image();im.onload=()=>{const c=mkCanvas(im.width,im.height);ctx2(c).drawImage(im,0,0);r(c)};im.onerror=()=>r(null);im.src=u})}
/* ---------- Lens: new tools — read the scene, describe with on-device AI, narrate, find in case, similar ---------- */
{const _r=APPS.lens.render;APPS.lens.render=function(c,w){_r.call(this,c,w);const bar=$('.lztools',c);if(!bar)return;const ev=getEv(w.arg);if(!ev)return;
  bar.insertAdjacentHTML('afterbegin',`<button class="chip gold" data-vis="scene" title="${esc(t('vi.sceneh'))}">🧠 ${esc(t('vi.scene'))}</button><button class="chip" data-vis="ai" title="${esc(t('vi.aih'))}">✨ ${esc(t('vi.ai'))}</button><button class="chip" data-vis="say" title="${esc(t('vi.sayh'))}">🗣 ${esc(t('vi.say'))}</button><button class="chip" data-vis="find" title="${esc(t('vi.findh'))}">🔎 ${esc(t('vi.find'))}</button><span class="sep"></span>`);
  const v=visOf(ev.id);const box=document.createElement('div');box.className='vibar small';box.id='vibar';bar.insertAdjacentElement('afterend',box);const draw=()=>{const v=visOf(ev.id);if(!v){box.innerHTML='';box.hidden=true;return}box.hidden=false;
    box.innerHTML=`<b>${esc(v.desc||'')}</b> ${v.scene.tags.slice(0,8).map(([k,p])=>`<span class="chip sm" title="${Math.round(p*100)}%">${esc(t('sc.'+k))}</span>`).join('')}${v.rejected?`<span class="muted"> · ${esc(t('vi.rejected',{n:v.rejected}))}</span>`:''}${v.ai&&v.ai.flags.length?`<span class="chip sm warn">⚑ ${v.ai.flags.map(esc).join(', ')}</span>`:''}${v.aiErr?`<span class="muted"> · ${esc(t('vi.aifail'))}</span>`:''}`};draw();
  const st=$('#lzst',c);const run=async(useAI)=>{if(!w.src)return;st.textContent=t('lz.working');try{const r=await visAnalyze(ev,w.src,useAI,p=>{st.textContent=t('vi.aidl',{p:Math.round(p*100)})},ev.det.kind==='video'?+(w.t||0).toFixed(2):null);
      w.det=w.det.filter(b=>b.manual||!b.auto);r.faces.faces.forEach(f=>w.det.push({kind:'face',...f,conf:f.score,auto:true}));(visOf(ev.id).dets||[]).forEach(d=>w.det.push({kind:d.kind,x:d.box.x*w.src.width,y:d.box.y*w.src.height,w:d.box.w*w.src.width,h:d.box.h*w.src.height,read:d.read,desc:d.desc,conf:d.conf,auto:true}));
      st.textContent=t('vi.found',{n:w.det.length});draw();this.draw(c,w);logC('c.vis',ev.name,visOf(ev.id).desc)}catch(e){st.textContent=t('lz.fail')}};
  $('[data-vis=scene]',c).onclick=()=>run(false);
  $('[data-vis=ai]',c).onclick=async()=>{const s=await aiStatus();if(s==='none'||s==='unavailable'){showOverlay(`<div class="col" style="padding:18px;gap:10px;max-width:520px"><b>✨ ${esc(t('vi.ai'))}</b><p class="small">${esc(t('vi.aina'))}</p><button class="btn pri" id="vaio">${esc(t('vi.useoff'))}</button></div>`,t('vi.ai'));$('#vaio').onclick=()=>{$('.overlay')?.remove();run(false)};return}
    if(s!=='available'&&navigator.onLine===false){toast(t('sy.needonline'));return}run(true)};
  $('[data-vis=say]',c).onclick=async()=>{if(!visOf(ev.id)&&w.src)await run(false);narrate(ev)};
  $('[data-vis=find]',c).onclick=()=>{const b=w.sel!=null?w.det[w.sel]:null;if(!b||!w.src){toast(t('vi.selfirst'));return}if(b.kind==='face'){toast(t('vi.noface'));return}visSearchUI(cropCanvas(w.src,b.x,b.y,b.w,b.h,1),b.read||t('lk.'+b.kind),ev.id)}}}
/* results window for a visual search */
async function visSearchUI(crop,label,skip){const ov=showOverlay(`<div class="col" style="padding:14px;gap:10px"><div class="row"><canvas id="vsq" style="max-width:96px;max-height:96px;border-radius:6px"></canvas><div class="grow"><b>🔎 ${esc(t('vi.find'))}: ${esc(label)}</b><p class="small muted" id="vsst">${esc(t('lz.working'))}</p><p class="small muted">${esc(t('vi.findnote'))}</p></div></div><div id="vsr" class="vsgrid"></div></div>`,t('vi.find'));
  const q=$('#vsq',ov);q.width=crop.width;q.height=crop.height;ctx2(q).drawImage(crop,0,0);const R=await findInCase(crop,{skip,onProg:(i,n)=>{const s=$('#vsst',ov);if(s)s.textContent=t('vi.searching',{i,n})}});if(!ov.isConnected)return;
  $('#vsst',ov).textContent=t('vi.results',{n:R.length});$('#vsr',ov).innerHTML=R.length?R.map((r,i)=>`<div class="card vsitem"><b class="small">${esc(r.evName)}</b><span class="small muted">${r.t!=null?fmtDur(r.t)+' · ':''}${Math.round(r.score*100)}%</span><div class="row"><button class="btn sm" data-vso="${i}">${esc(t('cc.go'))}</button><button class="btn sm gold" data-vsa="${i}">${icon('star')} ${esc(t('vi.addocc'))}</button></div></div>`).join(''):`<p class="muted">${esc(t('vi.noresults'))}</p>`;
  $$('[data-vso]',ov).forEach(b=>b.onclick=()=>{const r=R[+b.dataset.vso];ov.remove();const w=openApp('lens',r.evId);if(w&&r.t!=null){w.t=r.t;renderWin('lens')}});
  $$('[data-vsa]',ov).forEach(b=>b.onclick=()=>{const r=R[+b.dataset.vsa];const sc=Math.min(1,240/Math.max(crop.width,crop.height));lensList(r.evId).push({id:uid(),type:'object',text:label,note:t('vi.foundby',{p:Math.round(r.score*100)}),conf:r.score,box:r.box,t:r.t,ts:Date.now(),by:S.settings.investigator||'',crop:cropCanvas(crop,0,0,crop.width,crop.height,sc).toDataURL('image/jpeg',.8),auto:'visual'});saveCase();BUS.emit('lens');b.disabled=true;b.textContent='★';logC('c.vis',r.evName,label)})}
/* image lab: the interpretation card gains the scene reading and item count */
{const _ii=imageInterpret;imageInterpret=function(ev){const p=_ii(ev);return p&&p.then?p.then(async r=>{if(!r||r._vis)return r;r._vis=true;try{const b=await bitmap(ev.file);if(b){const s=sceneAnalyze(b);r.scene=s.tags.slice(0,6);r.items=proposeObjects(b).length}}catch(e){}return r}):p}}
{const _il=APPS.imagelab.render;APPS.imagelab.render=function(c,w){_il.call(this,c,w);const ev=getEv(w.arg);if(!ev||!ev.R||!isImg(ev))return;imageInterpret(ev).then(r=>{const ul=c.querySelector('.interp .iil');if(!r||!ul||ul.dataset.vis)return;ul.dataset.vis=1;
  if(r.scene&&r.scene.length)ul.insertAdjacentHTML('beforeend',`<li>${esc(t('vi.scenel'))}: ${r.scene.map(([k,p])=>esc(t('sc.'+k))+' '+Math.round(p*100)+'%').join(' · ')}</li>`);if(r.items)ul.insertAdjacentHTML('beforeend',`<li>${esc(t('vi.props',{n:r.items}))} — <a href="#" data-lensgo>${esc(t('vi.openlens'))}</a></li>`);
  const a=ul.querySelector('[data-lensgo]');if(a)a.onclick=e=>{e.preventDefault();openApp('lens',ev.id)}})}}
/* scene results become searchable and part of cross-references */
{const _d=spDocs;spDocs=function(){const D=_d();if(D._vis===XREV)return D;D._vis=XREV;for(const [id,v] of Object.entries(S.vis||{})){const ev=getEv(id);if(!ev||!v)continue;D.push({type:'finding',id:'vis:'+id,title:v.desc||ev.name,sub:'🧠 '+ev.name,text:[v.desc,(v.scene&&v.scene.tags||[]).map(x=>t('sc.'+x[0])).join(' '),(v.dets||[]).map(d=>d.read+' '+d.desc).join(' '),v.ai&&v.ai.text||''].join(' '),icon:'lens',run:()=>openApp('lens',id)});const d=D[D.length-1];d.n=nrm(d.title);d.h=nrm(d.title+' '+d.sub+' '+d.text)}return D}}
BUS.on&&BUS.on('vis',()=>{XREV++});
