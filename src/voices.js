/* ================= VOICES — who speaks when, in every recording: voice fingerprints, speaker separation, the same voice across files, visual context of videos =================
   Each speech segment gets a voice fingerprint (cepstral coefficients and pitch). Segments are grouped into voices inside a recording,
   then voices are compared across all recordings: similar voices share a label (Voice A, Voice B…) in every file.
   These are acoustic similarities for the examiner to confirm — never an identification. Names come only from the examiner. */
const VOX={rev:-1,groups:null};
const MEL=(()=>{const n=512,sr=16000,nb=26,lo=80,hi=7600;const m=f=>1127*Math.log(1+f/700),im=v=>700*(Math.exp(v/1127)-1);const pts=[];for(let i=0;i<nb+2;i++)pts.push(Math.floor((n+1)*im(m(lo)+(m(hi)-m(lo))*i/(nb+1))/sr));
  const F=[];for(let b=1;b<=nb;b++){const w=new Float32Array(n/2+1);for(let k=pts[b-1];k<pts[b];k++)w[k]=(k-pts[b-1])/Math.max(1,pts[b]-pts[b-1]);for(let k=pts[b];k<pts[b+1];k++)w[k]=(pts[b+1]-k)/Math.max(1,pts[b+1]-pts[b]);F.push(w)}
  const D=[];for(let c=1;c<=12;c++){const r=new Float32Array(nb);for(let b=0;b<nb;b++)r[b]=Math.cos(Math.PI*c*(b+.5)/nb);D.push(r)}const H=new Float32Array(400);for(let i=0;i<400;i++)H[i]=.54-.46*Math.cos(2*Math.PI*i/399);return {F,D,H}})();
function voiceEmb(x,sr,a,b){const i0=Math.floor(a*sr),i1=Math.min(x.length,Math.floor(b*sr));const hop=Math.max(160,Math.floor((i1-i0-400)/300));const C=[];const re=new Float32Array(512),im=new Float32Array(512),P=[];
  for(let i=i0;i+400<=i1;i+=hop){let e=0;for(let k=0;k<400;k++)e+=x[i+k]*x[i+k];if(e<4e-4)continue;re.fill(0);im.fill(0);for(let k=0;k<400;k++)re[k]=(x[i+k]-(k?.97*x[i+k-1]:0))*MEL.H[k];fft(re,im);
    const ps=new Float32Array(257);for(let k=0;k<257;k++)ps[k]=re[k]*re[k]+im[k]*im[k];const lm=MEL.F.map(w=>{let s=0;for(let k=0;k<257;k++)if(w[k])s+=w[k]*ps[k];return Math.log(s+1e-9)});C.push(MEL.D.map(r=>{let s=0;for(let q=0;q<26;q++)s+=r[q]*lm[q];return s}));
    if(C.length%3===1){let best=0,bl=0,e0=0;for(let k=0;k<400;k++)e0+=x[i+k]*x[i+k];for(let lag=32;lag<=200;lag++){let s=0;for(let k=0;k<400-lag;k+=2)s+=x[i+k]*x[i+k+lag];if(s>best){best=s;bl=lag}}if(best/e0>.3&&bl)P.push(Math.log(sr/bl))}}
  if(C.length<5)return null;const m=new Array(12).fill(0),s=new Array(12).fill(0);for(const c of C)for(let j=0;j<12;j++)m[j]+=c[j]/C.length;for(const c of C)for(let j=0;j<12;j++)s[j]+=(c[j]-m[j])**2/C.length;
  P.sort((p,q)=>p-q);const pm=P.length?P[P.length>>1]:Math.log(150),ps=P.length>2?P[Math.floor(P.length*.85)]-P[Math.floor(P.length*.15)]:0;return [...m,...s.map(Math.sqrt),pm*8,ps*4]}
function vDist(a,b,sd){const w=VX_REF.w;let d=0,W=0;for(let j=0;j<a.length;j++){const k=w[j]||1;d+=k*((a[j]-b[j])/(sd[j]||1))**2;W+=k}return Math.sqrt(d/W)}
function agglo(V,sd,thr,maxK=8){let C=V.map((v,i)=>({m:v.slice(),n:1,ids:[i]}));const D=()=>{let best=[1e9,-1,-1];for(let i=0;i<C.length;i++)for(let j=i+1;j<C.length;j++){const d=vDist(C[i].m,C[j].m,sd);if(d<best[0])best=[d,i,j]}return best};
  while(C.length>1){const [d,i,j]=D();if(d>thr&&C.length<=maxK)break;const A=C[i],B=C[j];const n=A.n+B.n;A.m=A.m.map((x,k)=>(x*A.n+B.m[k]*B.n)/n);A.n=n;A.ids.push(...B.ids);C.splice(j,1)}return C}
/* better speaker separation inside each recording */
{const _s=trSegment;trSegment=async function(ev){const T=await _s(ev);try{await vxRefine(ev,T)}catch(e){console.warn('voices',e)}return T}}
async function vxRefine(ev,T){if(!T.segs.length)return T;const buf=await decodeAudio(ev.file,16000);const sr=buf.sampleRate,N=buf.length,ch=buf.numberOfChannels;const x=new Float32Array(N);for(let c=0;c<ch;c++){const d=buf.getChannelData(c);for(let i=0;i<N;i++)x[i]+=d[i]/ch}
  const NS=[];for(const s of T.segs){if(s.b-s.a<3.2){NS.push(s);continue}const win=[];for(let t0=s.a;t0+1.5<=s.b;t0+=.5)win.push([t0,voiceEmb(x,sr,t0,t0+1.5)]);let a=s.a;for(let k=1;k+2<win.length;k++){const p=win[k-1][1],q=win[k+2]&&win[k+2][1];if(!p||!q)continue;const t1=win[k+1][0];if(t1-a<1.2||s.b-t1<1.2)continue;
      if(vDist(p,q,VX_REF.sd)>VX_REF.change){let mi=t1,mv=1e9;for(let u=Math.floor((t1-.3)*sr);u<(t1+.7)*sr;u+=160){let e=0;for(let q2=0;q2<320;q2++)e+=x[u+q2]*x[u+q2];if(e<mv){mv=e;mi=u/sr}}NS.push({...s,a:+a.toFixed(2),b:+mi.toFixed(2),text:''});a=mi}}NS.push({...s,a:+a.toFixed(2)})}
  if(NS.length!==T.segs.length&&!T.segs.some(s=>s.text))T.segs=NS;
  const E=T.segs.map(s=>s.b-s.a>=.6?voiceEmb(x,sr,s.a,s.b):null);const idx=E.map((e,i)=>e?i:-1).filter(i=>i>=0);T.evId=ev.id;if(idx.length<2){T.vemb=idx.length?[{m:E[idx[0]],sd:E[idx[0]].map(()=>1),n:1,dur:T.segs[idx[0]].b-T.segs[idx[0]].a}]:[];T.vver=2;return T}
  const dims=E[idx[0]].length;const mu=new Array(dims).fill(0),sd=new Array(dims).fill(0);for(const i of idx)for(let j=0;j<dims;j++)mu[j]+=E[i][j]/idx.length;for(const i of idx)for(let j=0;j<dims;j++)sd[j]+=(E[i][j]-mu[j])**2/idx.length;const sdd=sd.map(v=>Math.sqrt(v)||1);
  const sample=idx.length>260?idx.filter((_,k)=>k%Math.ceil(idx.length/260)===0):idx;const K=agglo(sample.map(i=>E[i]),VX_REF.sd,VX_REF.within);
  const cen=K.filter(k=>k.n>=2||K.length===1).map(k=>k.m);const lab=E.map(e=>{if(!e)return -1;let b=0,bd=1e9;cen.forEach((c,j)=>{const d=vDist(e,c,VX_REF.sd);if(d<bd){bd=d;b=j}});return b});
  for(let i=0;i<lab.length;i++)if(lab[i]<0){let j=i-1;while(j>=0&&lab[j]<0)j--;lab[i]=j>=0?lab[j]:(lab.find(v=>v>=0)??0)}
  const dur=cen.map((_,j)=>T.segs.reduce((s,g,i)=>s+(lab[i]===j?g.b-g.a:0),0));const order=dur.map((d,j)=>[d,j]).sort((a,b)=>b[0]-a[0]).map(x=>x[1]);const re=new Map(order.map((j,k)=>[j,k]));
  T.segs.forEach((s,i)=>s.spk=re.get(lab[i])??0);T.voices=Math.max(1,cen.length);
  T.vemb=order.map(j=>{const mem=idx.filter(i=>lab[i]===j);const m=new Array(dims).fill(0),s=new Array(dims).fill(0);mem.forEach(i=>{for(let q=0;q<dims;q++)m[q]+=E[i][q]/mem.length});mem.forEach(i=>{for(let q=0;q<dims;q++)s[q]+=(E[i][q]-m[q])**2/mem.length});return {m:m.map(v=>+v.toFixed(4)),sd:s.map(v=>+Math.sqrt(v).toFixed(4)),n:mem.length,dur:+dur[j].toFixed(1)}});
  T.vver=2;T.updated=Date.now();return T}
/* reference spread of each fingerprint dimension (from varied speech), so distances mean the same in every file */
const VX_REF={sd:[2,1.8,2.4,2.2,1.8,1.6,1.5,1.6,1.4,1,1,1,1,1,1.4,1,.9,1.1,.9,.9,.8,.7,.6,.6,.7,.8],w:[1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,3,1],within:1.45,across:1.15,change:1.7};
/* the same voice across recordings */
function voiceGroups(){const key=Object.entries(S.tr||{}).map(([k,T])=>k+':'+(T&&T.updated)).join('|')+S.evidence.length;if(VOX.groups&&VOX.rev===key)return VOX.groups;
  const L=[];for(const [id,T] of Object.entries(S.tr||{})){if(!T||!T.vemb||!getEv(id))continue;T.vemb.forEach((v,i)=>{if(v&&v.m&&v.dur>=1.5)L.push({evId:id,i,m:v.m,dur:v.dur,name:T.names&&T.names[i]||''})})}
  const C=agglo(L.map(x=>x.m),VX_REF.sd,VX_REF.across,999);const G=new Map();let gi=0;const sorted=C.map(c=>({c,files:new Set(c.ids.map(i=>L[i].evId)).size,dur:c.ids.reduce((s,i)=>s+L[i].dur,0)})).sort((a,b)=>b.files-a.files||b.dur-a.dur);
  for(const {c} of sorted){const lab=vxLabel(gi++);const names=c.ids.map(i=>L[i].name).filter(Boolean);const nm=names.length?Object.entries(names.reduce((a,n)=>(a[n]=(a[n]||0)+1,a),{})).sort((a,b)=>b[1]-a[1])[0][0]:'';
    for(const i of c.ids){const x=L[i];const sim=c.ids.length>1?Math.max(0,Math.min(1,1-vDist(x.m,c.m,VX_REF.sd)/(VX_REF.across*1.6))):1;G.set(x.evId+':'+x.i,{g:lab,name:nm,sim:+sim.toFixed(2),size:c.ids.length,files:new Set(c.ids.map(j=>L[j].evId)).size})}}
  VOX.groups=G;VOX.rev=key;return G}
function vxLabel(i){const A='ABCDEFGHIJKLMNOPQRSTUVWXYZ';return t('vx.voice',{l:i<26?A[i]:A[Math.floor(i/26)-1]+A[i%26]})}
function vxOf(evId,i){return voiceGroups().get(evId+':'+i)}
/* voice names: an examiner's name wins; otherwise the voice group label is the same in every recording */
{const _n=spkName;spkName=function(T,i){if(T&&T.names&&T.names[i])return T.names[i];const g=T&&T.evId&&vxOf(T.evId,i);if(g)return g.name?g.name+' ≈':g.g;return _n(T,i)}}
/* ---------- visual context of a video: shots, faces visible (counted only), which voice speaks in which shot ---------- */
async function vxVisual(ev){const T=trOf(ev.id);if(!T||ev.det.kind!=='video')return null;const v=await vidOpen(ev.file);const d=v.duration||0;if(!d){URL.revokeObjectURL(v.src);return null}
  const n=Math.min(150,Math.max(8,Math.round(d*1.5)));const prev={g:null};const cuts=[0];const c=mkCanvas(64,36),g=ctx2(c);
  for(let k=0;k<n;k++){const tt=d*k/n;await vidSeek(v,tt);g.drawImage(v,0,0,64,36);const p=g.getImageData(0,0,64,36).data;if(prev.g){let s=0;for(let i=0;i<p.length;i+=16)s+=Math.abs(p[i]-prev.g[i])+Math.abs(p[i+1]-prev.g[i+1]);s/=p.length/16*2;if(s>38&&tt-cuts[cuts.length-1]>.8)cuts.push(+tt.toFixed(2))}prev.g=p}
  cuts.push(+d.toFixed(2));const shots=[];for(let k=0;k+1<cuts.length&&shots.length<40;k++){const a=cuts[k],b=cuts[k+1];await vidSeek(v,(a+b)/2);const fc=mkCanvas(Math.min(640,v.videoWidth||640),Math.round(Math.min(640,v.videoWidth||640)*(v.videoHeight||360)/(v.videoWidth||640)));ctx2(fc).drawImage(v,0,0,fc.width,fc.height);let faces=0;try{faces=(await detectFaces(fc)).faces.length}catch(e){}shots.push({a,b,faces})}
  URL.revokeObjectURL(v.src);const by={};T.segs.forEach(s=>{shots.forEach((sh,k)=>{const o=Math.min(s.b,sh.b)-Math.max(s.a,sh.a);if(o>0){by[s.spk]=by[s.spk]||{};by[s.spk][k]=(by[s.spk][k]||0)+o}})});
  T.visual={shots,by,ts:Date.now()};saveCase();BUS.emit('tr');return T.visual}
function vxVisualText(T,i){const V=T&&T.visual;if(!V||!V.by[i])return '';const E=Object.entries(V.by[i]).sort((a,b)=>b[1]-a[1]);const one=E.filter(([k])=>V.shots[k]&&V.shots[k].faces===1);
  return t('vx.vis',{n:E.length,s:E.slice(0,3).map(([k])=>fmtDur(V.shots[k].a)+'–'+fmtDur(V.shots[k].b)).join(', ')})+(one.length?' · '+t('vx.oneface',{n:one.length}):'')}
/* ---------- correlation: the same voice in several recordings ---------- */
{const _xi=xindex;xindex=function(){const K=_xi();return xc('xi+vox',()=>{for(const [k,v] of voiceGroups()){if(v.files<2)continue;const [id,i]=k.split(':');const key='vox:'+v.g;let n=K.get(key);if(!n)K.set(key,n={key,type:'voice',label:v.name?v.name+' ('+v.g+')':v.g,refs:[]});if(!n.refs.some(r=>r.id===id))n.refs.push({k:'ev',id,why:t('vx.why',{p:Math.round(v.sim*100)})})}return K})}}
{const _c=conclusions;conclusions=function(){const out=_c().filter(x=>x.key!=='voice_group');const seen=new Set();for(const [k,v] of voiceGroups()){if(v.files<2||seen.has(v.g))continue;seen.add(v.g);const ids=[...new Set([...voiceGroups()].filter(([,x])=>x.g===v.g).map(([kk])=>kk.split(':')[0]))].filter(getEv);
  if(ids.length<2)continue;const p={v:v.name?v.name+' ('+v.g+')':v.g,n:ids.length};out.push({key:'voice_group',sev:'med',conf:2,p,text:t('cc.voice_group',p),refs:ids,next:{app:'catalog'},score:4})}return out.sort((a,b)=>b.score-a.score)}}
/* catalogue: voices tab shows the voice group, the visual context and lets one name the whole group */
{const _b=APPS.catalog.body;APPS.catalog.body=function(c,w){_b.call(this,c,w);if(w.tab!=='voices')return;const tb=$('#ctb table',c);if(!tb)return;const V=catVoices();
  tb.querySelector('thead tr').insertAdjacentHTML('beforeend',`<th>${esc(t('vx.group'))}</th><th>${esc(t('vx.context'))}</th>`);
  [...tb.querySelectorAll('tbody tr')].forEach((tr,k)=>{const v=V[k];if(!v)return;const g=vxOf(v.evId,v.i);const T=S.tr[v.evId];tr.insertAdjacentHTML('beforeend',`<td>${g?`<b>${esc(g.g)}</b>${g.files>1?` <span class="muted small">· ${esc(t('vx.infiles',{n:g.files}))} · ${Math.round(g.sim*100)}%</span>`:''}${g.size>1&&v.name?` <button class="btn sm" data-vxg="${k}">${esc(t('vx.nameall'))}</button>`:''}`:'—'}</td><td class="small">${esc(vxVisualText(T,v.i))||(v.ev.det.kind==='video'?`<button class="btn sm" data-vxv="${k}">${esc(t('vx.analyse'))}</button>`:'—')}</td>`)});
  $$('[data-vxg]',tb).forEach(b=>b.onclick=()=>{const v=V[+b.dataset.vxg];const g=vxOf(v.evId,v.i);for(const [k,x] of voiceGroups()){if(x.g!==g.g)continue;const [id,i]=k.split(':');const T=S.tr[id];if(!T)continue;T.names=T.names||{};if(!T.names[i])T.names[i]=v.name}VOX.rev=-1;saveCase();BUS.emit('change');logC('c.cat',g.g,v.name)});
  $$('[data-vxv]',tb).forEach(b=>b.onclick=async()=>{b.disabled=true;b.textContent=t('lz.working');await vxVisual(V[+b.dataset.vxv].ev);VOX.rev=-1;renderWin('catalog')})}}
BUS.on('tr',()=>{VOX.rev=-1;XREV++});
