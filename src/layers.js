/* ================= EDIT LAYERS & VERSIONS — engine =================
   Identifies layers (revisions, tracked changes, frames, channels, tracks, overlays, embedded parts)
   in every supported format, isolates each one as an independent version and compares any two sources. */

/* ---------- small writers ---------- */
function zipWrite(entries){ // stored (no compression) ZIP — enough to rebuild OOXML/ODF packages
  const parts=[],cent=[];let off=0;const enc=new TextEncoder();const d=new Date();
  const dt=((d.getFullYear()-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate(),tm=(d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1);
  for(const e of entries){const nm=enc.encode(e.name),data=e.data,crc=crc32(data);
    const h=new Uint8Array(30+nm.length),v=new DataView(h.buffer);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x0800,true);v.setUint16(8,0,true);v.setUint16(10,tm,true);v.setUint16(12,dt,true);v.setUint32(14,crc,true);v.setUint32(18,data.length,true);v.setUint32(22,data.length,true);v.setUint16(26,nm.length,true);h.set(nm,30);
    const c=new Uint8Array(46+nm.length),w=new DataView(c.buffer);w.setUint32(0,0x02014b50,true);w.setUint16(4,20,true);w.setUint16(6,20,true);w.setUint16(8,0x0800,true);w.setUint16(12,tm,true);w.setUint16(14,dt,true);w.setUint32(16,crc,true);w.setUint32(20,data.length,true);w.setUint32(24,data.length,true);w.setUint16(28,nm.length,true);w.setUint32(42,off,true);c.set(nm,46);
    parts.push(h,data);cent.push(c);off+=h.length+data.length}
  const cs=cent.reduce((a,b)=>a+b.length,0);const end=new Uint8Array(22),z=new DataView(end.buffer);z.setUint32(0,0x06054b50,true);z.setUint16(8,entries.length,true);z.setUint16(10,entries.length,true);z.setUint32(12,cs,true);z.setUint32(16,off,true);
  return new Blob([...parts,...cent,end])}
function wavEncode(buf){const ch=buf.numberOfChannels,n=buf.length,sr=buf.sampleRate;const out=new ArrayBuffer(44+n*ch*2),v=new DataView(out);const ws=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i))};
  ws(0,'RIFF');v.setUint32(4,36+n*ch*2,true);ws(8,'WAVE');ws(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,ch,true);v.setUint32(24,sr,true);v.setUint32(28,sr*ch*2,true);v.setUint16(32,ch*2,true);v.setUint16(34,16,true);ws(36,'data');v.setUint32(40,n*ch*2,true);
  const cd=[];for(let c=0;c<ch;c++)cd.push(buf.getChannelData(c));let o=44;for(let i=0;i<n;i++)for(let c=0;c<ch;c++){const s=Math.max(-1,Math.min(1,cd[c][i]));v.setInt16(o,s<0?s*32768:s*32767,true);o+=2}
  return new Blob([out],{type:'audio/wav'})}
const baseName=n=>String(n||'file').replace(/\.[^.]+$/,'');
const safeName=s=>String(s).replace(/[\\/:*?"<>|\s]+/g,'_').replace(/_+/g,'_').slice(0,80);
function canvasBlob(cv,type='image/png',q){return new Promise(r=>cv.toBlob(b=>r(b),type,q))}

/* ---------- token diff (LCS) ---------- */
function lcsOps(a,b,eq=(x,y)=>x===y){const n=a.length,m=b.length;if(n*m>8e6)return null;const W=m+1;const D=new Uint32Array((n+1)*W);
  for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--)D[i*W+j]=eq(a[i],b[j])?D[(i+1)*W+j+1]+1:Math.max(D[(i+1)*W+j],D[i*W+j+1]);
  const out=[];let i=0,j=0;while(i<n&&j<m){if(eq(a[i],b[j])){out.push(['=',a[i]]);i++;j++}else if(D[(i+1)*W+j]>=D[i*W+j+1]){out.push(['-',a[i]]);i++}else{out.push(['+',b[j]]);j++}}
  while(i<n)out.push(['-',a[i++]]);while(j<m)out.push(['+',b[j++]]);return out}
function mergeOps(ops){const o=[];for(const [k,v] of ops){const l=o[o.length-1];if(l&&l[0]===k)l[1]+=v;else o.push([k,v])}return o}
function tokenize(s){return String(s).match(/\s+|[\p{L}\p{N}_]+|[^\s\p{L}\p{N}_]/gu)||[]}
function textDiff(A,B){ // returns merged ops [['=',s],['-',s],['+',s]]
  A=String(A);B=String(B);if(A===B)return [['=',A]];
  let ta=tokenize(A),tb=tokenize(B);let p=0;while(p<ta.length&&p<tb.length&&ta[p]===tb[p])p++;let q=0;while(q<ta.length-p&&q<tb.length-p&&ta[ta.length-1-q]===tb[tb.length-1-q])q++;
  const pre=ta.slice(0,p).join(''),suf=q?ta.slice(ta.length-q).join(''):'';const ma=ta.slice(p,ta.length-q),mb=tb.slice(p,tb.length-q);
  let mid=lcsOps(ma,mb);
  if(!mid){const la=ma.join('').split(/(?<=\n)/),lb=mb.join('').split(/(?<=\n)/);const lo=lcsOps(la,lb);
    if(!lo)mid=[['-',ma.join('')],['+',mb.join('')]];else{mid=[];for(let i=0;i<lo.length;){if(lo[i][0]==='='){mid.push(lo[i]);i++;continue}let d='',a='';while(i<lo.length&&lo[i][0]!=='='){if(lo[i][0]==='-')d+=lo[i][1];else a+=lo[i][1];i++}
      const sub=d&&a?lcsOps(tokenize(d),tokenize(a)):null;if(sub)mid.push(...sub);else{if(d)mid.push(['-',d]);if(a)mid.push(['+',a])}}}}
  return mergeOps([...(pre?[['=',pre]]:[]),...mid,...(suf?[['=',suf]]:[])])}
function diffStats(ops){let ins=0,del=0,hunks=0,prev='=';for(const [k,v] of ops){if(k==='+')ins+=v.length;if(k==='-')del+=v.length;if(k!=='='&&prev==='=')hunks++;prev=k}return{ins,del,hunks}}
function diffHTML(ops,ctx=240){return ops.map(([k,v])=>{if(k==='+')return `<ins class="dI">${esc(v)}</ins>`;if(k==='-')return `<del class="dD">${esc(v)}</del>`;if(ctx&&v.length>ctx*2+40)return esc(v.slice(0,ctx))+`<span class="dS">… ${v.length-ctx*2} …</span>`+esc(v.slice(-ctx));return esc(v)}).join('')}
function diffHunks(ops){const h=[];for(let i=0;i<ops.length;i++){if(ops[i][0]==='=')continue;let d='',a='',j=i;while(j<ops.length&&ops[j][0]!=='='){if(ops[j][0]==='-')d+=ops[j][1];else a+=ops[j][1];j++}
  const before=(ops[i-1]&&ops[i-1][0]==='=')?ops[i-1][1].slice(-60):'',after=(ops[j]&&ops[j][0]==='=')?ops[j][1].slice(0,60):'';h.push({i0:i,i1:j,del:d,ins:a,before,after});i=j-1}return h}
function applyHunks(ops,keep){ // keep[h]=true → use B (the change), false → use A (revert)
  const H=diffHunks(ops);let out='',hi=0;for(let i=0;i<ops.length;i++){const [k,v]=ops[i];if(k==='='){out+=v;continue}const h=H[hi];if(h&&i===h.i0){out+=keep[hi]!==false?h.ins:h.del;i=h.i1-1;hi++}}return out}

/* ---------- image diff ---------- */
async function srcBitmap(blob){return await bitmap(blob)}
function imgData(img,W,H){const cv=document.createElement('canvas');cv.width=W;cv.height=H;const x=cv.getContext('2d',{willReadFrequently:true});x.drawImage(img,0,0,W,H);return x.getImageData(0,0,W,H)}
function imageDiff(ia,ib,o={}){const T=o.thr||24;const maxW=o.maxW||1600;const sc=Math.min(1,maxW/ia.width);const W=Math.max(1,Math.round(ia.width*sc)),H=Math.max(1,Math.round(ia.height*sc));
  const da=imgData(ia,W,H),db=imgData(ib,W,H);const N=W*H;const mask=new Uint8Array(N),mag=new Uint8Array(N);let n=0;
  for(let i=0,p=0;i<N;i++,p+=4){const d=Math.max(Math.abs(da.data[p]-db.data[p]),Math.abs(da.data[p+1]-db.data[p+1]),Math.abs(da.data[p+2]-db.data[p+2]),Math.abs(da.data[p+3]-db.data[p+3]));mag[i]=d;if(d>T){mask[i]=1;n++}}
  // regions on an 8 px grid (connected components)
  const C=Math.max(4,Math.round(Math.max(W,H)/150)),gw=Math.ceil(W/C),gh=Math.ceil(H/C);const g=new Uint16Array(gw*gh);for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(mask[y*W+x])g[((y/C)|0)*gw+((x/C)|0)]++;
  const on=new Uint8Array(gw*gh);const minPx=Math.max(2,C*C*0.06);for(let i=0;i<on.length;i++)on[i]=g[i]>=minPx?1:0;
  const lab=new Int32Array(gw*gh).fill(-1);const regions=[];for(let i=0;i<on.length;i++){if(!on[i]||lab[i]>=0)continue;const st=[i];lab[i]=regions.length;let x0=1e9,y0=1e9,x1=-1,y1=-1,px=0;
    while(st.length){const k=st.pop();const gx=k%gw,gy=(k/gw)|0;x0=Math.min(x0,gx);y0=Math.min(y0,gy);x1=Math.max(x1,gx);y1=Math.max(y1,gy);px+=g[k];
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]]){const nx=gx+dx,ny=gy+dy;if(nx<0||ny<0||nx>=gw||ny>=gh)continue;const kk=ny*gw+nx;if(on[kk]&&lab[kk]<0){lab[kk]=regions.length;st.push(kk)}}}
    regions.push({x:x0*C,y:y0*C,w:Math.min(W,(x1+1)*C)-x0*C,h:Math.min(H,(y1+1)*C)-y0*C,px})}
  regions.sort((a,b)=>b.px-a.px);
  return {W,H,da,db,mask,mag,n,pct:n/N*100,regions:regions.slice(0,60),scaled:ia.width!==ib.width||ia.height!==ib.height,sa:[ia.width,ia.height],sb:[ib.width,ib.height],thr:T}}
function regMask(D,sel){const m=new Uint8Array(D.W*D.H);D.regions.forEach((r,i)=>{if(sel&&!sel[i])return;for(let y=r.y;y<r.y+r.h;y++)for(let x=r.x;x<r.x+r.w;x++){const k=y*D.W+x;if(D.mask[k]||D.mag[k]>D.thr*0.5)m[k]=1}});
  // dilate 2 px so edges of overlays go too
  const o=new Uint8Array(m);for(let y=0;y<D.H;y++)for(let x=0;x<D.W;x++){if(!m[y*D.W+x])continue;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){const X=x+dx,Y=y+dy;if(X>=0&&Y>=0&&X<D.W&&Y<D.H)o[Y*D.W+X]=1}}return o}
function imgCompose(D,mode,sel){const out=new ImageData(D.W,D.H);const a=D.da.data,b=D.db.data,o=out.data;const m=(mode==='removed'||mode==='overlay')?regMask(D,sel):null;
  for(let i=0,p=0;i<D.W*D.H;i++,p+=4){
    if(mode==='diff'){const v=Math.min(255,D.mag[i]*4);o[p]=v;o[p+1]=v*0.62;o[p+2]=v*0.28;o[p+3]=255}
    else if(mode==='marked'){const g=(b[p]*.3+b[p+1]*.59+b[p+2]*.11)*0.55;if(D.mask[i]){o[p]=255;o[p+1]=Math.min(255,g*0.4+40);o[p+2]=Math.min(255,g*0.4+60)}else{o[p]=o[p+1]=o[p+2]=g}o[p+3]=255}
    else if(mode==='removed'){const s=m[i]?a:b;o[p]=s[p];o[p+1]=s[p+1];o[p+2]=s[p+2];o[p+3]=s[p+3]}
    else if(mode==='overlay'){if(m[i]){o[p]=b[p];o[p+1]=b[p+1];o[p+2]=b[p+2];o[p+3]=b[p+3]}else o[p+3]=0}
    else if(mode==='a'){o[p]=a[p];o[p+1]=a[p+1];o[p+2]=a[p+2];o[p+3]=a[p+3]}
    else {o[p]=b[p];o[p+1]=b[p+1];o[p+2]=b[p+2];o[p+3]=b[p+3]}}
  return out}
function imgToCanvas(id){const cv=document.createElement('canvas');cv.width=id.width;cv.height=id.height;cv.getContext('2d').putImageData(id,0,0);return cv}

/* ---------- audio ---------- */
const ACACHE=new Map();
async function decodeAudio(blob,sr){const k=(blob.__k||(blob.__k=uid()))+'|'+(sr||0);if(ACACHE.has(k))return ACACHE.get(k);
  const p=(async()=>{const ab=await blob.arrayBuffer();const OC=window.OfflineAudioContext||window.webkitOfflineAudioContext;const ctx=new OC(2,1,sr||48000);return await ctx.decodeAudioData(ab.slice(0))})();
  ACACHE.set(k,p);if(ACACHE.size>12)ACACHE.delete(ACACHE.keys().next().value);try{return await p}catch(e){ACACHE.delete(k);throw e}}
async function renderAudio(buf,o={}){const sr=buf.sampleRate,ch=buf.numberOfChannels;const s0=Math.max(0,Math.floor((o.t0||0)*sr)),s1=Math.min(buf.length,Math.ceil((o.t1==null?buf.length/sr:o.t1)*sr));const n=Math.max(1,s1-s0);
  const mode=o.ch||'all';const L=buf.getChannelData(0),R=ch>1?buf.getChannelData(1):L;const outCh=mode==='all'?ch:(mode==='stereo'?2:1);
  const OC=window.OfflineAudioContext||window.webkitOfflineAudioContext;const ctx=new OC(outCh,n,sr);const src=ctx.createBuffer(outCh,n,sr);
  if(mode==='all'){for(let c=0;c<ch;c++)src.getChannelData(c).set(buf.getChannelData(c).subarray(s0,s1))}
  else{const d=src.getChannelData(0);for(let i=0;i<n;i++){const l=L[s0+i],r=R[s0+i];d[i]=mode==='L'?l:mode==='R'?r:mode==='S'?(l-r)/2:(l+r)/2}}
  const g=o.gain||1;const bs=ctx.createBufferSource();bs.buffer=src;let node=bs;
  const lo=o.lo||0,hi=o.hi||0;if(lo>10){for(let k=0;k<2;k++){const f=ctx.createBiquadFilter();f.type='highpass';f.frequency.value=lo;f.Q.value=0.707;node.connect(f);node=f}}
  if(hi&&hi<sr/2-50){for(let k=0;k<2;k++){const f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=hi;f.Q.value=0.707;node.connect(f);node=f}}
  if(o.notch){const f=ctx.createBiquadFilter();f.type='notch';f.frequency.value=o.notch;f.Q.value=30;node.connect(f);node=f}
  const gn=ctx.createGain();gn.gain.value=g;node.connect(gn);gn.connect(ctx.destination);bs.start();return await ctx.startRendering()}
function monoOf(buf){const n=buf.length,ch=buf.numberOfChannels;if(ch===1)return buf.getChannelData(0);const x=new Float32Array(n);for(let c=0;c<ch;c++){const d=buf.getChannelData(c);for(let i=0;i<n;i++)x[i]+=d[i]/ch}return x}
function envelope(x,sr,ms=10){const w=Math.max(1,Math.round(sr*ms/1000)),n=Math.floor(x.length/w);const e=new Float32Array(n);for(let b=0;b<n;b++){let s=0;for(let i=b*w;i<(b+1)*w;i++)s+=x[i]*x[i];e[b]=Math.sqrt(s/w)}return e}
function xcorrLag(a,b,maxLag){ // lag (in frames) that best aligns b to a: a[i] ≈ b[i+lag]
  let best=0,bv=-Infinity;const ma=a.reduce((s,v)=>s+v,0)/a.length,mb=b.reduce((s,v)=>s+v,0)/b.length;
  for(let L=-maxLag;L<=maxLag;L++){let s=0,c=0;for(let i=Math.max(0,-L);i<a.length&&i+L<b.length;i+=1){s+=(a[i]-ma)*(b[i+L]-mb);c++}if(c>a.length*0.3){const v=s/c;if(v>bv){bv=v;best=L}}}return best}
function xcorrFFT(a,b,maxLag){ // lag maximising sum a[i]*b[i+lag]
  const n=1<<Math.ceil(Math.log2(a.length+b.length+1));const ar=new Float32Array(n),ai=new Float32Array(n),br=new Float32Array(n),bi=new Float32Array(n);ar.set(a);br.set(b);fft(ar,ai);fft(br,bi);
  // conj(A)*B
  const cr=new Float32Array(n),ci=new Float32Array(n);for(let k=0;k<n;k++){cr[k]=ar[k]*br[k]+ai[k]*bi[k];ci[k]=ar[k]*bi[k]-ai[k]*br[k]}
  // inverse FFT via conjugation
  for(let k=0;k<n;k++)ci[k]=-ci[k];fft(cr,ci);let best=0,bv=-Infinity;
  const sc=[];for(let L=-maxLag;L<=maxLag;L++){const idx=(L+n)%n;const v=cr[idx]/n;const ov=Math.min(a.length,b.length-L)-Math.max(0,-L);if(ov<Math.min(a.length,b.length)*0.25)continue;sc.push([L,v/Math.sqrt(ov)])}
  const peaks=sc.filter((x,i)=>(!sc[i-1]||sc[i-1][1]<=x[1])&&(!sc[i+1]||sc[i+1][1]<=x[1])).sort((x,y)=>y[1]-x[1]).slice(0,8).map(x=>x[0]);return peaks.length?peaks:[0]}
async function audioDiff(blobA,blobB){const sr=22050;const A=await decodeAudio(blobA,sr),B=await decodeAudio(blobB,sr);const a=monoOf(A),b=monoOf(B);
  // coarse alignment at 2756 Hz (factor 8) by FFT cross-correlation, then sample-level refinement
  const f=8,ds=x=>{const o=new Float32Array(Math.floor(x.length/f));for(let i=0;i<o.length;i++){let s=0;for(let k=0;k<f;k++)s+=x[i*f+k];o[i]=s/f}return o};const lim=sr*120;
  const da=ds(a.subarray(0,Math.min(a.length,lim))),db=ds(b.subarray(0,Math.min(b.length,lim)));const cands=xcorrFFT(da,db,Math.floor(Math.max(da.length,db.length)*0.5)).map(x=>x*f);
  const resid=L=>{let ab=0,aa=0,bb=0;for(let i=0;i<a.length;i+=3){const j=i+L;if(j>=0&&j<b.length){ab+=a[i]*b[j];aa+=a[i]*a[i];bb+=b[j]*b[j]}}const g=aa>0?ab/aa:0;return (bb-2*g*ab+g*g*aa)/(bb||1)};
  let lag=0,bestR=Infinity;for(const c of cands){let bl=c,bv=-Infinity;for(let L=c-2*f;L<=c+2*f;L++){let s=0;for(let i=0;i<a.length;i+=2){const j=i+L;if(j>=0&&j<b.length)s+=a[i]*b[j]}if(s>bv){bv=s;bl=L}}const r=resid(bl);if(r<bestR){bestR=r;lag=bl}}
  let num=0,den=0;for(let i=0;i<a.length;i+=2){const j=i+lag;if(j>=0&&j<b.length){num+=a[i]*b[j];den+=a[i]*a[i]}}const gain=den>0?num/den:1;
  const n=b.length;const d=new Float32Array(n);for(let j=0;j<n;j++){const i=j-lag;d[j]=b[j]-(i>=0&&i<a.length?gain*a[i]:0)}
  const fw=Math.round(sr*0.05);const nf=Math.ceil(n/fw);const fr=new Float32Array(nf),fb=new Float32Array(nf);let tb=0;for(let k=0;k<nf;k++){let s=0,s2=0;for(let j=k*fw;j<Math.min(n,(k+1)*fw);j++){s+=d[j]*d[j];s2+=b[j]*b[j]}fr[k]=Math.sqrt(s/fw);fb[k]=Math.sqrt(s2/fw);tb+=s2}
  const rmsB=Math.sqrt(tb/n)||1e-9;const sorted=[...fr].sort((x,y)=>x-y);const floor=sorted[Math.floor(sorted.length*0.5)]||0;const thr=Math.max(rmsB*0.08,floor*4,0.002);const ranges=[];let rs=-1;for(let k=0;k<=nf;k++){const on=k<nf&&fr[k]>thr;if(on&&rs<0)rs=k;if(!on&&rs>=0){if(k-rs>=2)ranges.push([rs*fw/sr,k*fw/sr]);rs=-1}}
  const merged=[];for(const r of ranges){const l=merged[merged.length-1];if(l&&r[0]-l[1]<0.25)l[1]=r[1];else merged.push([...r])}
  let te=0;for(let j=0;j<n;j++)te+=d[j]*d[j];const snr=10*Math.log10(tb/(te+1e-12));
  return {sr,a,b,d,lag:lag/sr,gain,ranges:merged,snr,durA:a.length/sr,durB:n/sr,fr}}
function pdfObjMap(u8){const s=latin1(u8);const m=new Map();const re=/(\d+)\s+(\d+)\s+obj\b([\s\S]*?)endobj/g;let x;while((x=re.exec(s))){const body=x[3];m.set(x[1]+' '+x[2],{body,type:(body.match(/\/Type\s*\/(\w+)/)||body.match(/\/Subtype\s*\/(\w+)/)||[])[1]||(/stream/.test(body)?'stream':'—'),len:body.length})}return m}
function pdfObjDiff(ua,ub){const A=pdfObjMap(ua),B=pdfObjMap(ub);const add=[],chg=[],del=[];for(const [k,v] of B){const o=A.get(k);if(!o)add.push([k,v.type,v.len]);else if(o.body!==v.body)chg.push([k,v.type,o.len+' → '+v.len])}for(const [k,v] of A)if(!B.has(k))del.push([k,v.type,v.len]);return {add,chg,del}}
function bufFrom(x,sr){const OC=window.OfflineAudioContext||window.webkitOfflineAudioContext;const c=new OC(1,Math.max(1,x.length),sr);const b=c.createBuffer(1,Math.max(1,x.length),sr);b.getChannelData(0).set(x);return b}
function audioRemoveRanges(AD,sel,mode){ // mode 'removed': B with selected ranges replaced by aligned A; 'overlay': B−gA only in selected ranges
  const {a,b,sr,gain}=AD,lag=Math.round(AD.lag*sr);const out=new Float32Array(b.length);if(mode==='overlay'){for(const [i,r] of AD.ranges.entries()){if(sel&&!sel[i])continue;for(let j=Math.floor(r[0]*sr);j<Math.min(b.length,Math.ceil(r[1]*sr));j++)out[j]=AD.d[j]}return out}
  out.set(b);for(const [i,r] of AD.ranges.entries()){if(sel&&!sel[i])continue;const j0=Math.floor(r[0]*sr),j1=Math.min(b.length,Math.ceil(r[1]*sr)),f=Math.round(sr*0.01);for(let j=j0;j<j1;j++){const k=j-lag;const av=k>=0&&k<a.length?gain*a[k]:0;const w=Math.min(1,(j-j0)/f,(j1-j)/f);out[j]=b[j]*(1-w)+av*w}}return out}
function drawWave(cv,x,o={}){const dpr=hdDPR(),W=cv.clientWidth,H=cv.clientHeight;if(!W)return;cv.width=W*dpr;cv.height=H*dpr;const g=cv.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.fillStyle='#0b0a0c';g.fillRect(0,0,W,H);
  const dur=o.dur||1;(o.ranges||[]).forEach((r,i)=>{g.fillStyle=o.sel&&!o.sel[i]?'rgba(140,140,140,.12)':'rgba(255,77,77,.22)';g.fillRect(r[0]/dur*W,0,Math.max(2,(r[1]-r[0])/dur*W),H)});
  const len=o.len||x.length,per=len/W;g.strokeStyle=o.color||'#c9a55c';g.beginPath();for(let i=0;i<W;i++){let mn=1,mx=-1;const a=Math.floor(i*per),b=Math.min(x.length,Math.floor((i+1)*per));for(let j=a;j<b;j+=Math.max(1,Math.floor((b-a)/300))){const v=x[j];if(v<mn)mn=v;if(v>mx)mx=v}if(mx<mn)continue;g.moveTo(i+.5,H/2-mx*H/2*.92);g.lineTo(i+.5,H/2-mn*H/2*.92)}g.stroke();
  if(o.label){g.fillStyle='rgba(236,230,220,.85)';g.font='11px system-ui,sans-serif';g.fillText(o.label,6,13)}
  g.fillStyle='#8a8078';g.font='10px monospace';for(let k=1;k<6;k++)g.fillText(fmtDur(k/6*dur),k/6*W+2,H-3)}

/* ---------- video ---------- */
async function vidOpen(blob){const v=document.createElement('video');v.muted=true;v.playsInline=true;v.preload='auto';v.crossOrigin='anonymous';v.src=URL.createObjectURL(blob);
  await new Promise(r=>{v.onloadeddata=r;v.onerror=r;setTimeout(r,9000)});if(!v.videoWidth)throw new Error('video');return v}
function vidSeek(v,t){return new Promise(r=>{const d=()=>{v.removeEventListener('seeked',d);r()};v.addEventListener('seeked',d);v.currentTime=Math.min(Math.max(0,t),Math.max(0,(v.duration||0)-0.02));setTimeout(d,3000)})}
async function vidSample(v,times,cw=96){const ch=Math.max(16,Math.round(cw*v.videoHeight/v.videoWidth));const cv=document.createElement('canvas');cv.width=cw;cv.height=ch;const x=cv.getContext('2d',{willReadFrequently:true});const out=[];
  for(const t of times){await vidSeek(v,t);x.drawImage(v,0,0,cw,ch);const d=x.getImageData(0,0,cw,ch).data;const g=new Float32Array(cw*ch);for(let k=0;k<g.length;k++)g[k]=d[k*4]*.299+d[k*4+1]*.587+d[k*4+2]*.114;out.push(g)}return out}
async function videoDiff(blobA,blobB,o={}){const va=await vidOpen(blobA),vb=await vidOpen(blobB);const off=o.off||0;const dur=Math.min(va.duration,vb.duration-off);const n=Math.min(o.n||120,Math.max(10,Math.ceil(dur/0.5)));const times=[...Array(n)].map((_,i)=>i*dur/n);
  const sa=await vidSample(va,times),sb=await vidSample(vb,times.map(t=>t+off));const d=times.map((t,i)=>{let s=0;const A=sa[i],B=sb[i];for(let k=0;k<A.length;k++)s+=Math.abs(A[k]-B[k]);return {t,d:s/A.length}});
  const thr=o.thr||10;const ranges=[];let rs=-1;d.forEach((x,i)=>{const on=x.d>thr;if(on&&rs<0)rs=i;if(!on&&rs>=0){ranges.push([d[rs].t,x.t]);rs=-1}});if(rs>=0)ranges.push([d[rs].t,dur]);
  URL.revokeObjectURL(va.src);URL.revokeObjectURL(vb.src);return {d,ranges,dur,durA:va.duration,durB:vb.duration,off,wA:va.videoWidth,hA:va.videoHeight,wB:vb.videoWidth,hB:vb.videoHeight}}
async function vidFrameBlob(blob,t){const v=await vidOpen(blob);await vidSeek(v,t);const cv=document.createElement('canvas');cv.width=v.videoWidth;cv.height=v.videoHeight;cv.getContext('2d').drawImage(v,0,0);URL.revokeObjectURL(v.src);return canvasBlob(cv)}
async function vidRecord(blob,t0,t1,onp,cancel){ // re-encodes a time range to WebM using only browser APIs
  const v=document.createElement('video');v.playsInline=true;v.src=URL.createObjectURL(blob);await new Promise(r=>{v.onloadeddata=r;setTimeout(r,9000)});
  const cv=document.createElement('canvas');cv.width=v.videoWidth;cv.height=v.videoHeight;const g=cv.getContext('2d');const tracks=[...cv.captureStream(30).getVideoTracks()];
  let ac=null;try{const AC=window.AudioContext||window.webkitAudioContext;ac=new AC();const srcN=ac.createMediaElementSource(v);const dst=ac.createMediaStreamDestination();srcN.connect(dst);tracks.push(...dst.stream.getAudioTracks())}catch(e){}
  const mime=['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(m=>window.MediaRecorder&&MediaRecorder.isTypeSupported(m))||'video/webm';
  const rec=new MediaRecorder(new MediaStream(tracks),{mimeType:mime,videoBitsPerSecond:6e6});const chunks=[];rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
  await vidSeek(v,t0);let raf;const draw=()=>{g.drawImage(v,0,0);if(onp)onp((v.currentTime-t0)/Math.max(0.01,t1-t0));if(v.currentTime>=t1||cancel&&cancel()){v.pause();rec.state!=='inactive'&&rec.stop();return}raf=requestAnimationFrame(draw)};
  const done=new Promise(r=>rec.onstop=r);rec.start(250);await v.play().catch(()=>{});draw();await done;cancelAnimationFrame(raf);URL.revokeObjectURL(v.src);ac&&ac.close();return new Blob(chunks,{type:'video/webm'})}

/* ---------- binary diff ---------- */
function binDiff(a,b){const out=[];const n=Math.min(a.length,b.length);let p=0;while(p<n&&a[p]===b[p])p++;let s=0;while(s<n-p&&a[a.length-1-s]===b[b.length-1-s])s++;
  if(a.length===b.length){let i=p,end=a.length-s;while(i<end){if(a[i]!==b[i]){let j=i;let gap=0;while(j<end&&(a[j]!==b[j]||gap<16)){if(a[j]===b[j])gap++;else gap=0;j++}j-=gap;out.push({oa:i,la:j-i,ob:i,lb:j-i});i=j}else i++;if(out.length>500)break}}
  else if(p<a.length-s||p<b.length-s)out.push({oa:p,la:a.length-s-p,ob:p,lb:b.length-s-p});
  return {ranges:out,prefix:p,suffix:s,same:a.length===b.length&&!out.length}}

/* ---------- MP4 tracks & edit lists ---------- */
function mp4Walk(u8,s,e,cb){let p=s,g=0;while(p+8<=e&&g++<5000){let sz=u32be(u8,p),h=8;const ty=ascii(u8,p+4,4);if(sz===1){sz=u64be(u8,p+8);h=16}else if(sz===0)sz=e-p;if(sz<h||p+sz>e)break;cb(ty,p+h,p+sz);p+=sz}}
function mp4Tracks(u8){const out={tracks:[],mts:0,mdur:0};mp4Walk(u8,0,u8.length,(ty,d,e)=>{if(ty!=='moov')return;mp4Walk(u8,d,e,(t2,d2,e2)=>{
  if(t2==='mvhd'){const v=u8[d2];out.mts=v?u32be(u8,d2+20):u32be(u8,d2+12);out.mdur=v?u64be(u8,d2+24):u32be(u8,d2+16)}
  if(t2!=='trak')return;const tr={id:0,type:'',name:'',codec:'',ts:0,dur:0,lang:'',edits:[],w:0,h:0};
  const walk=(a,b)=>mp4Walk(u8,a,b,(t3,d3,e3)=>{
    if(t3==='tkhd'){const v=u8[d3];tr.id=v?u32be(u8,d3+20):u32be(u8,d3+12);const o=v?d3+88:d3+76;tr.w=u32be(u8,o)/65536;tr.h=u32be(u8,o+4)/65536}
    else if(t3==='mdhd'){const v=u8[d3];tr.ts=v?u32be(u8,d3+20):u32be(u8,d3+12);tr.dur=v?u64be(u8,d3+24):u32be(u8,d3+16);const l=u16be(u8,v?d3+32:d3+20);tr.lang=String.fromCharCode(((l>>10)&31)+96,((l>>5)&31)+96,(l&31)+96)}
    else if(t3==='hdlr'){tr.type=ascii(u8,d3+8,4);tr.name=cstr(u8,d3+24,200).trim()}
    else if(t3==='stsd'){tr.codec=ascii(u8,d3+12,4)}
    else if(t3==='elst'){const v=u8[d3],n=u32be(u8,d3+4);let p=d3+8;for(let i=0;i<Math.min(n,500);i++){if(v){tr.edits.push({sd:u64be(u8,p),mt:u32be(u8,p+8)===0xFFFFFFFF?-1:u64be(u8,p+8),rate:u16be(u8,p+16)});p+=20}else{const mt=u32be(u8,p+4);tr.edits.push({sd:u32be(u8,p),mt:mt===0xFFFFFFFF?-1:mt,rate:u16be(u8,p+8)});p+=12}}}
    else if(['mdia','minf','stbl','edts'].includes(t3))walk(d3,e3)});
  walk(d2,e2);out.tracks.push(tr)})});return out}

/* ---------- PSD (Photoshop) layers ---------- */
function psdParse(u8){if(ascii(u8,0,4)!=='8BPS'||u16be(u8,4)!==1)return null;const nch=u16be(u8,12),H=u32be(u8,14),W=u32be(u8,18),depth=u16be(u8,22),mode=u16be(u8,24);if(depth!==8||![1,3].includes(mode))return {W,H,depth,mode,layers:[],unsupported:true};
  let p=26;p+=4+u32be(u8,p);p+=4+u32be(u8,p);const lmEnd=p+4+u32be(u8,p);p+=4;const layers=[];
  if(lmEnd>p+4){const liLen=u32be(u8,p);p+=4;const liEnd=p+liLen;if(liLen>2){let cnt=u16be(u8,p);if(cnt&0x8000)cnt=65536-cnt;p+=2;
    for(let i=0;i<cnt&&p<liEnd;i++){const L={top:s32be(u8,p),left:s32be(u8,p+4),bottom:s32be(u8,p+8),right:s32be(u8,p+12),ch:[]};p+=16;const nc=u16be(u8,p);p+=2;for(let c=0;c<nc;c++){L.ch.push({id:(u16be(u8,p)<<16)>>16,len:u32be(u8,p+2)});p+=6}
      L.blend=ascii(u8,p+4,4);L.opacity=u8[p+8];L.clip=u8[p+9];L.flags=u8[p+10];L.hidden=!!(L.flags&2);p+=12;const xl=u32be(u8,p);p+=4;const xe=p+xl;
      const mk=u32be(u8,p);L.mask=mk>=16?{top:s32be(u8,p+4),left:s32be(u8,p+8),bottom:s32be(u8,p+12),right:s32be(u8,p+16)}:null;p+=4+mk;p+=4+u32be(u8,p);const nl=u8[p];L.name=fixStr(ascii(u8,p+1,nl));p+=Math.ceil((nl+1)/4)*4;
      while(p+12<=xe){if(ascii(u8,p,4)!=='8BIM'&&ascii(u8,p,4)!=='8B64')break;const key=ascii(u8,p+4,4),len=u32be(u8,p+8),d=p+12;if(key==='luni'){const n=u32be(u8,d);let s='';for(let k=0;k<n;k++)s+=String.fromCharCode(u16be(u8,d+4+k*2));L.name=s}if(key==='lsct'||key==='lsdk')L.section=u32be(u8,d);p=d+len+(len&1)}
      p=xe;layers.push(L)}
    for(const L of layers){L.w=L.right-L.left;L.h=L.bottom-L.top;L.data={};for(const c of L.ch){const st=p;const comp=u16be(u8,p);const rect=c.id===-2&&L.mask?{w:L.mask.right-L.mask.left,h:L.mask.bottom-L.mask.top}:{w:L.w,h:L.h};
      if(rect.w>0&&rect.h>0&&c.len>2){try{L.data[c.id]=psdChan(u8,p+2,comp,rect.w,rect.h,st+c.len)}catch(e){}}p=st+c.len}}}}
  p=lmEnd;const comp=u16be(u8,p);let merged=null;try{merged={};const chs=Math.min(nch,mode===3?4:2);if(comp===1){let q=p+2;const counts=[];for(let i=0;i<H*nch;i++){counts.push(u16be(u8,q));q+=2}let ci=0;for(let c=0;c<chs;c++){const out=new Uint8Array(W*H);let o=0;for(let y=0;y<H;y++){const end=q+counts[ci++];o=packbits(u8,q,end,out,o);q=end}merged[c]=out}}else if(comp===0){let q=p+2;for(let c=0;c<chs;c++){merged[c]=u8.slice(q,q+W*H);q+=W*H}}else merged=null}catch(e){merged=null}
  return {W,H,mode,layers:layers.filter(L=>!(L.section===3||(L.w<=0&&L.section))),groups:layers.filter(L=>L.section===1||L.section===2).map(L=>L.name),merged}}
function packbits(u8,p,end,out,o){while(p<end){const n=u8[p++];if(n<128){for(let i=0;i<=n;i++)out[o++]=u8[p++]}else if(n>128){const v=u8[p++];for(let i=0;i<257-n;i++)out[o++]=v}}return o}
function psdChan(u8,p,comp,w,h,end){const out=new Uint8Array(w*h);if(comp===0){out.set(u8.subarray(p,p+w*h));return out}if(comp!==1)throw new Error('zip');const counts=[];for(let i=0;i<h;i++)counts.push(u16be(u8,p+i*2));let q=p+h*2,o=0;for(let y=0;y<h;y++){const e=q+counts[y];o=y*w;packbits(u8,q,e,out,o);q=e}return out}
function psdLayerCanvas(P,L){const cv=document.createElement('canvas');cv.width=Math.max(1,L.w);cv.height=Math.max(1,L.h);if(L.w<=0||L.h<=0)return cv;const id=new ImageData(L.w,L.h);const d=id.data,D=L.data;const gray=P.mode===1;
  for(let i=0;i<L.w*L.h;i++){const r=D[0]?D[0][i]:0;d[i*4]=r;d[i*4+1]=gray?r:(D[1]?D[1][i]:0);d[i*4+2]=gray?r:(D[2]?D[2][i]:0);d[i*4+3]=D[-1]?D[-1][i]:255}
  cv.getContext('2d').putImageData(id,0,0);return cv}
function psdComposite(P,vis){const cv=document.createElement('canvas');cv.width=P.W;cv.height=P.H;const g=cv.getContext('2d');P.layers.forEach((L,i)=>{if(!(vis?vis[i]:!L.hidden)||L.w<=0)return;g.globalAlpha=L.opacity/255;g.globalCompositeOperation=({mul:'multiply',scrn:'screen',over:'overlay',dark:'darken',lite:'lighten',diff:'difference',lum:'luminosity',colr:'color',hue:'hue',sat:'saturation'}[L.blend])||'source-over';g.drawImage(psdLayerCanvas(P,L),L.left,L.top)});g.globalAlpha=1;g.globalCompositeOperation='source-over';return cv}
function psdMergedCanvas(P){if(!P.merged||!P.merged[0])return null;const cv=document.createElement('canvas');cv.width=P.W;cv.height=P.H;const id=new ImageData(P.W,P.H);const M=P.merged,g=P.mode===1;for(let i=0;i<P.W*P.H;i++){id.data[i*4]=M[0][i];id.data[i*4+1]=g?M[0][i]:M[1][i];id.data[i*4+2]=g?M[0][i]:M[2][i];id.data[i*4+3]=255}cv.getContext('2d').putImageData(id,0,0);return cv}

/* ---------- DOCX tracked changes ---------- */
const RX_OPEN=(tag)=>new RegExp('<w:'+tag+'\\b[^>]*?(?<!/)>','g');
function docxResolve(xml,keepAuthor){ // keepAuthor(author,type) → true accept / false reject
  const auth=s=>(s.match(/w:author="([^"]*)"/)||[])[1]||'';
  const proc=(src,tag,type)=>src.replace(new RegExp('<w:'+tag+'\\b([^>]*?)(?<!/)>([\\s\\S]*?)</w:'+tag+'>','g'),(m,attrs,inner)=>{const acc=keepAuthor(xmlUn(auth(attrs)),type);
    if(type==='ins')return acc?inner:'';return acc?'':inner.replace(/<w:delText\b/g,'<w:t').replace(/<\/w:delText>/g,'</w:t>').replace(/<w:delInstrText\b/g,'<w:instrText').replace(/<\/w:delInstrText>/g,'</w:instrText>')});
  let x=proc(xml,'ins','ins');x=proc(x,'moveTo','ins');x=proc(x,'del','del');x=proc(x,'moveFrom','del');
  x=x.replace(/<w:(ins|del|moveFrom|moveTo)\b[^>]*\/>/g,'').replace(/<w:(rPrChange|pPrChange|sectPrChange|tblPrChange|tcPrChange|trPrChange|tblGridChange|numberingChange)\b[\s\S]*?<\/w:\1>/g,'').replace(/<w:(moveFromRangeStart|moveFromRangeEnd|moveToRangeStart|moveToRangeEnd)\b[^>]*\/>/g,'');
  return x}
function docxMarked(xml){ // HTML with tracked insertions/deletions marked + plain texts
  const re=/<w:(ins|del|moveFrom|moveTo)\b([^>]*?)(?<!\/)>|<\/w:(ins|del|moveFrom|moveTo)>|<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<w:delText(?:\s[^>]*)?>([^<]*)<\/w:delText>|<w:tab\/>|<w:br\b[^>]*\/>|<\/w:p>/g;
  let m,html='',st=[];const changes=[];
  while((m=re.exec(xml))){if(m[1]){const a=m[2];st.push({type:/ins|moveTo/.test(m[1])?'ins':'del',author:xmlUn((a.match(/w:author="([^"]*)"/)||[])[1]||''),date:(a.match(/w:date="([^"]*)"/)||[])[1]||'',text:''});continue}
    if(m[3]){const c=st.pop();if(c&&c.text)changes.push(c);continue}
    let s=m[4]!=null?xmlUn(m[4]):m[5]!=null?xmlUn(m[5]):m[0]==='<w:tab/>'?'\t':'\n';const top=st[st.length-1];
    if(top){top.text+=s;const tt=esc(top.author+(top.date?' · '+top.date.replace('T',' ').replace('Z',' UTC'):''));html+=top.type==='ins'?`<ins class="dI" title="${tt}">${esc(s)}</ins>`:`<del class="dD" title="${tt}">${esc(s)}</del>`}else html+=esc(s)}
  return {html,changes}}
function docxText(xml){return xmlUn(xml.replace(/<\/w:p>/g,'\n').replace(/<w:tab\/>/g,'\t').replace(/<w:br\b[^>]*\/>/g,'\n').replace(/<w:delText\b[\s\S]*?<\/w:delText>/g,'').replace(/<[^>]+>/g,'')).replace(/\n{3,}/g,'\n\n').trim()}
async function zipLoad(u8){const ents=zipDir(u8);const files=[];for(const e of ents){if(e.name.endsWith('/'))continue;const d=await zipRead(u8,e);files.push({name:e.name,data:d||new Uint8Array(0)})}return files}

/* ---------- ODT tracked changes (text level) ---------- */
function odtResolve(xml,accept){const regions={};xml.replace(/<text:changed-region\b[^>]*?text:id="([^"]+)"[^>]*>([\s\S]*?)<\/text:changed-region>/g,(m,id,b)=>{const type=/<text:insertion/.test(b)?'ins':/<text:deletion/.test(b)?'del':'fmt';
  const del=type==='del'?(b.match(/<\/office:change-info>([\s\S]*?)<\/text:deletion>/)||[])[1]||'':'';regions[id]={type,author:xmlUn((b.match(/<dc:creator>([^<]*)/)||[])[1]||''),date:(b.match(/<dc:date>([^<]*)/)||[])[1]||'',del}});
  let x=xml.replace(/<text:tracked-changes\b[\s\S]*?<\/text:tracked-changes>/,'');
  x=x.replace(/<text:change-start\b[^>]*text:change-id="([^"]+)"[^>]*\/>([\s\S]*?)<text:change-end\b[^>]*text:change-id="\1"[^>]*\/>/g,(m,id,inner)=>{const r=regions[id];if(!r||r.type!=='ins')return inner;return accept(r)?inner:''});
  x=x.replace(/<text:change\b[^>]*text:change-id="([^"]+)"[^>]*\/>/g,(m,id)=>{const r=regions[id];if(!r||r.type!=='del')return '';return accept(r)?'':r.del.replace(/<\/?text:p\b[^>]*>/g,'')});
  return {xml:x,regions}}
function odtText(xml){const b=(xml.match(/<office:body>([\s\S]*)<\/office:body>/)||[])[1]||xml;return xmlUn(b.replace(/<text:tracked-changes\b[\s\S]*?<\/text:tracked-changes>/,'').replace(/<\/text:(p|h)>/g,'\n').replace(/<text:tab\/>/g,'\t').replace(/<text:line-break\/>/g,'\n').replace(/<text:s\/>/g,' ').replace(/<[^>]+>/g,'')).replace(/\n{3,}/g,'\n\n').trim()}

/* ---------- MIME (e-mail) ---------- */
function mimeSplit(raw){const i=raw.search(/\r?\n\r?\n/);const head=i<0?raw:raw.slice(0,i),body=i<0?'':raw.slice(i).replace(/^\r?\n\r?\n/,'');const H={};head.replace(/\r?\n[ \t]+/g,' ').split(/\r?\n/).forEach(l=>{const k=l.indexOf(':');if(k>0){const n=l.slice(0,k).toLowerCase().trim();H[n]=H[n]?H[n]+'\n'+l.slice(k+1).trim():l.slice(k+1).trim()}});return {H,body}}
function mimeParts(raw,depth=0,out=[]){const {H,body}=mimeSplit(raw);const ct=H['content-type']||'text/plain';const bd=(ct.match(/boundary="?([^";]+)"?/i)||[])[1];
  if(/^multipart\//i.test(ct)&&bd&&depth<8){const segs=body.split(new RegExp('\\r?\\n?--'+bd.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?:--)?[ \\t]*\\r?\\n?'));segs.slice(1).forEach(s=>{if(s.trim())mimeParts(s,depth+1,out)});return out}
  const cte=(H['content-transfer-encoding']||'').toLowerCase();let bytes;if(cte==='base64'){try{const b=atob(body.replace(/[^A-Za-z0-9+/=]/g,''));bytes=new Uint8Array(b.length);for(let i=0;i<b.length;i++)bytes[i]=b.charCodeAt(i)}catch(e){bytes=new TextEncoder().encode(body)}}
  else if(cte==='quoted-printable'){const s=body.replace(/=\r?\n/g,'');const a=[];for(let i=0;i<s.length;i++){if(s[i]==='='&&/[0-9A-F]{2}/i.test(s.substr(i+1,2))){a.push(parseInt(s.substr(i+1,2),16));i+=2}else a.push(s.charCodeAt(i)&255)}bytes=new Uint8Array(a)}else bytes=new Uint8Array([...body].map(c=>c.charCodeAt(0)&255));
  const cs=(ct.match(/charset="?([\w-]+)/i)||[])[1]||'utf-8';const disp=H['content-disposition']||'';const fn=decodeMime((disp.match(/filename\*?="?([^";]+)"?/i)||ct.match(/name="?([^";]+)"?/i)||[])[1]||'');
  out.push({ct:ct.split(';')[0].trim().toLowerCase(),cs,fn,bytes,attach:/attachment/i.test(disp)||(!!fn&&!/^text\//i.test(ct)),H});return out}
function htmlToText(h){const d=new DOMParser().parseFromString(h,'text/html');d.querySelectorAll('script,style,noscript,template').forEach(e=>e.remove());return (d.body?d.body.innerText||d.body.textContent:'').replace(/\n{3,}/g,'\n\n').trim()}
function htmlLayers(h){const d=new DOMParser().parseFromString(h,'text/html');const hidden=[],scripts=[],comments=[];
  d.querySelectorAll('[hidden],[style*="display:none"],[style*="display: none"],[style*="visibility:hidden"],[style*="visibility: hidden"],[style*="font-size:0"],[style*="opacity:0"],input[type=hidden]').forEach(e=>{const tx=(e.tagName==='INPUT'?e.name+'='+e.value:e.textContent).trim();if(tx)hidden.push(tx.slice(0,2000))});
  d.querySelectorAll('script').forEach(e=>{const tx=e.src?'src: '+e.getAttribute('src'):e.textContent.trim();if(tx)scripts.push(tx.slice(0,4000))});
  const w=d.createTreeWalker(d,NodeFilter.SHOW_COMMENT);let n;while((n=w.nextNode())){const tx=n.nodeValue.trim();if(tx)comments.push(tx.slice(0,2000))}
  return {visible:htmlToText(h),hidden,scripts,comments}}

/* ---------- XMP edit history ---------- */
function xmpHistory(s){const out=[];const re=/<rdf:li\b[^>]*?stEvt:action="([^"]*)"[^>]*?>|<rdf:li[^>]*>\s*<stEvt:action>([^<]*)<\/stEvt:action>[\s\S]*?<\/rdf:li>/g;let m;
  while((m=re.exec(s))){const blk=m[0];const g=k=>(blk.match(new RegExp('stEvt:'+k+'="([^"]*)"'))||blk.match(new RegExp('<stEvt:'+k+'>([^<]*)<'))||[])[1]||'';out.push({action:m[1]||m[2],when:g('when'),sw:xmlUn(g('softwareAgent')),changed:g('changed'),id:g('instanceID'),params:xmlUn(g('parameters'))});if(out.length>400)break}
  const anc=(s.match(/<photoshop:DocumentAncestors>[\s\S]*?<\/photoshop:DocumentAncestors>/)||[''])[0];const ancN=(anc.match(/<rdf:li>/g)||[]).length;
  const der=(s.match(/<xmpMM:DerivedFrom\b[^>]*?stRef:documentID="([^"]*)"/)||[])[1]||'';return {events:out,ancestors:ancN,derived:der}}

/* ---------- layer catalogue ---------- */
const LYKIND=['revision','version','tracked','author','comment','frame','layer','channel','band','segment','track','edits','history','thumbnail','embedded','part','quote','participant','hidden','composite','trailing','overlay'];
function L(o){return Object.assign({id:o.kind+':'+(o.key??o.label),overlay:false,author:'',ts:null,desc:''},o)}
const txtBlob=(s,name)=>({blob:new Blob([s],{type:'text/plain;charset=utf-8'}),name,mime:'text/plain',text:s});
async function extractLayers(ev,force){if(ev._layers&&!force)return ev._layers;if(ev._lyP&&!force)return ev._lyP;
  ev._lyP=(async()=>{const out=[];if(!ev.det||!ev.file)return out;const u8=new Uint8Array(await ev.file.arrayBuffer());const fmt=ev.det.fmt,kind=ev.det.kind,bn=baseName(ev.name);
  const tryRun=async fn=>{try{await fn()}catch(e){console.warn('layers',e)}};
  if(fmt==='pdf')await tryRun(()=>lyPDF(ev,u8,out,bn));
  if(fmt==='docx')await tryRun(()=>lyDOCX(ev,u8,out,bn));
  if(fmt==='odf')await tryRun(()=>lyODF(ev,u8,out,bn));
  if(['docx','xlsx','pptx','odf','zip'].includes(fmt))await tryRun(()=>lyZipEmbedded(ev,u8,out,bn));
  if(kind==='image'||fmt==='psd')await tryRun(()=>lyImage(ev,u8,out,bn));
  if(kind==='audio')await tryRun(()=>lyAudio(ev,u8,out,bn));
  if(kind==='video')await tryRun(()=>lyVideo(ev,u8,out,bn));
  if(ev.R&&ev.R.flags&&ev.R.flags.chat)await tryRun(()=>lyChat(ev,u8,out,bn));
  if(fmt==='eml'||/\.(eml|mbox)$/i.test(ev.name))await tryRun(()=>lyMail(ev,u8,out,bn));
  if(/\.(html?|mhtml?)$/i.test(ev.name)&&fmt!=='eml')await tryRun(()=>lyHTML(ev,u8,out,bn));
  if(!['docx','xlsx','pptx','odf','zip'].includes(fmt)&&!(kind==='video'||kind==='audio'))await tryRun(()=>lyCarved(ev,u8,out,bn));
  out.forEach((l,i)=>{l.n=i+1;l.ev=ev.id;if(out.filter(x=>x.id===l.id).length>1)l.id+='#'+i});ev._layers=out;return out})();
  return ev._lyP}
function layerById(ev,id){return (ev._layers||[]).find(l=>l.id===id)}
async function makeLayer(l){if(l._made)return l._made;const r=await l.make();if(r&&r.blob&&!r.sha){r.sha=await sha('SHA-256',new Uint8Array(await r.blob.arrayBuffer()))}l._made=r;return r}

/* PDF */
async function lyPDF(ev,u8,out,bn){const s=latin1(u8);const ends=[];const re=/%%EOF[ \t]*(\r\n|\r|\n)?/g;let m;while((m=re.exec(s)))ends.push(m.index+m[0].length);if(!ends.length)return;
  if(/\/Linearized/.test(s.slice(0,2048))&&ends.length>1&&ends[0]<s.length*0.5)ends.shift();
  const known=new Set();const annRe=/\/Subtype\s*\/(Text|FreeText|Line|Square|Circle|Polygon|PolyLine|Highlight|Underline|Squiggly|StrikeOut|Stamp|Caret|Ink|Popup|FileAttachment|Sound|Redact|Watermark)\b/;
  const allAnn=[];
  ends.forEach((end,i)=>{const start=i?ends[i-1]:0;const inc=s.slice(start,end);const ore=/(\d+)\s+(\d+)\s+obj\b([\s\S]*?)endobj/g;let o,nw=0,md=0,ann=0,sig=0,pages=0,streams=0;const types={};let au='',ts=null;
    while((o=ore.exec(inc))){const k=o[1]+' '+o[2];const b=o[3].slice(0,4000);if(known.has(k))md++;else nw++;known.add(k);const ty=(b.match(/\/Type\s*\/(\w+)/)||[])[1];if(ty)types[ty]=(types[ty]||0)+1;if(/stream/.test(b))streams++;
      const am=b.match(annRe);if(am){ann++;const a={rev:i+1,sub:am[1],author:pdfStrField(b,'T'),date:pdfStrField(b,'M'),text:pdfStrField(b,'Contents')};allAnn.push(a);if(a.author)au=a.author;const d=parsePdfDate(a.date);if(d&&d.ms)ts=d.ms}
      if(ty==='Sig'||/\/Type\s*\/Sig\b/.test(b)){sig++;au=pdfStrField(b,'Name')||au;const d=parsePdfDate(pdfStrField(b,'M'));if(d&&d.ms)ts=d.ms}if(ty==='Page')pages++;
      const md2=b.match(/\/ModDate\s*\(([^)]*)\)/);if(md2){const d=parsePdfDate(md2[1]);if(d&&d.ms)ts=d.ms}}
    const desc=t('ly.pdfrev',{n:nw,m:md,a:ann,s:sig,b:fmtSize(end-start)})+(Object.keys(types).length?' · '+Object.entries(types).slice(0,6).map(([k,v])=>k+'×'+v).join(', '):'');
    out.push(L({kind:'revision',key:i,label:t('ly.revn',{i:i+1,n:ends.length}),desc,author:au,ts,overlay:i>0,fmt:'pdf',stats:{nw,md,ann,sig,pages,streams,start,end},
      make:async()=>({blob:new Blob([u8.subarray(0,end)],{type:'application/pdf'}),name:bn+'_rev'+(i+1)+'.pdf',mime:'application/pdf'})}))});
  if(ends[ends.length-1]<u8.length-2&&s.slice(ends[ends.length-1]).replace(/\s/g,'').length)out.push(L({kind:'trailing',key:'pdf',label:t('ly.trailing'),desc:fmtSize(u8.length-ends[ends.length-1]),overlay:true,fmt:'binary',make:async()=>({blob:new Blob([u8.subarray(ends[ends.length-1])]),name:bn+'_after_eof.bin',mime:'application/octet-stream'})}));
  if(allAnn.length){const txt=allAnn.map(a=>`[${t('ly.revn',{i:a.rev,n:ends.length})}] ${a.sub}${a.author?' · '+a.author:''}${a.date?' · '+(parsePdfDate(a.date)?fmtDate(parsePdfDate(a.date).ms):a.date):''}${a.text?'\n  '+a.text:''}`).join('\n');
    out.push(L({kind:'comment',key:'pdfannots',label:t('ly.annots',{n:allAnn.length}),desc:[...new Set(allAnn.map(a=>a.author).filter(Boolean))].join(', '),overlay:true,fmt:'text',make:async()=>txtBlob(txt,bn+'_annotations.txt')}))}}
function pdfStrField(b,k){const i=b.search(new RegExp('/'+k+'\\s*[(<]'));if(i<0)return '';const j=b.indexOf(b.slice(i).match(/[(<]/)[0],i);try{const r=pdfStr(b,j);return r?String(r).trim():''}catch(e){return ''}}

/* DOCX */
async function lyDOCX(ev,u8,out,bn){const files=await zipLoad(u8);const get=n=>{const f=files.find(x=>x.name===n);return f?utf8(f.data):null};const doc=get('word/document.xml');if(!doc)return;
  const parts=files.filter(f=>/^word\/(document|header\d*|footer\d*|footnotes|endnotes|comments)\.xml$/.test(f.name));
  const mk=(name,keep)=>async()=>{const nf=files.map(f=>parts.includes(f)?{name:f.name,data:new TextEncoder().encode(docxResolve(utf8(f.data),keep))}:f);const blob=zipWrite(nf);const txt=docxText(docxResolve(doc,keep));return {blob:new Blob([blob],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}),name,mime:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',text:txt}};
  const mk2=docxMarked(doc);const ch=mk2.changes;const authors=[...new Set(ch.map(c=>c.author||'?'))];
  if(ch.length){
    out.push(L({kind:'version',key:'orig',label:t('ly.original'),desc:t('ly.origd'),fmt:'docx',make:mk(bn+'_original.docx',()=>false)}));
    out.push(L({kind:'version',key:'final',label:t('ly.final'),desc:t('ly.finald'),fmt:'docx',make:mk(bn+'_final.docx',()=>true)}));
    out.push(L({kind:'tracked',key:'marked',label:t('ly.marked',{n:ch.length}),desc:authors.join(', '),overlay:true,fmt:'text',html:mk2.html,make:async()=>({...txtBlob(ch.map(c=>`[${c.type==='ins'?'+':'−'}] ${c.author}${c.date?' · '+c.date:''}\n${c.text}`).join('\n\n'),bn+'_tracked_changes.txt'),html:mk2.html})}));
    authors.forEach(a=>{const mine=ch.filter(c=>(c.author||'?')===a);const dates=mine.map(c=>Date.parse(c.date)).filter(isFinite);
      out.push(L({kind:'author',key:a,label:t('ly.byauthor',{a}),desc:t('ly.authord',{i:mine.filter(c=>c.type==='ins').length,d:mine.filter(c=>c.type==='del').length}),author:a,ts:dates.length?Math.max(...dates):null,overlay:true,fmt:'docx',make:mk(bn+'_only_'+safeName(a)+'.docx',au=>au===a)}))})}
  const cm=get('word/comments.xml');if(cm){const cs=[];cm.replace(/<w:comment\b([^>]*)>([\s\S]*?)<\/w:comment>/g,(m,a,b)=>{cs.push({author:xmlUn((a.match(/w:author="([^"]*)"/)||[])[1]||''),date:(a.match(/w:date="([^"]*)"/)||[])[1]||'',text:docxText(b)})});
    if(cs.length)out.push(L({kind:'comment',key:'comments',label:t('ly.comments',{n:cs.length}),desc:[...new Set(cs.map(c=>c.author))].join(', '),overlay:true,fmt:'text',make:async()=>txtBlob(cs.map(c=>`${c.author}${c.date?' · '+c.date:''}\n${c.text}`).join('\n\n'),bn+'_comments.txt')}))}
  const rs=(get('word/settings.xml')||'').match(/<w:rsid\s+w:val="([0-9A-F]+)"/gi)||[];if(rs.length>1){const ids=rs.map(x=>x.match(/"([0-9A-F]+)"/i)[1]);const cnt={};(doc.match(/w:rsidR="([0-9A-F]+)"/gi)||[]).forEach(x=>{const k=x.match(/"([0-9A-F]+)"/i)[1];cnt[k]=(cnt[k]||0)+1});
    out.push(L({kind:'history',key:'rsid',label:t('ly.sessions',{n:ids.length}),desc:t('ly.sessionsd'),fmt:'text',make:async()=>txtBlob(ids.map((k,i)=>`${i+1}. rsid ${k} — ${cnt[k]||0} ${t('ly.paras')}`).join('\n'),bn+'_edit_sessions.txt')}))}}
/* ODF */
async function lyODF(ev,u8,out,bn){const files=await zipLoad(u8);const f=files.find(x=>x.name==='content.xml');if(!f)return;const xml=utf8(f.data);if(!/<text:tracked-changes/.test(xml))return;
  const regs=odtResolve(xml,()=>true).regions;const list=Object.values(regs);const authors=[...new Set(list.map(r=>r.author||'?'))];
  const mk=(name,acc)=>async()=>{const r=odtResolve(xml,acc);const nf=files.map(x=>x.name==='content.xml'?{name:x.name,data:new TextEncoder().encode(r.xml)}:x);const mt=files.find(x=>x.name==='mimetype');const ordered=mt?[mt,...nf.filter(x=>x.name!=='mimetype')]:nf;return {blob:zipWrite(ordered),name,mime:'application/vnd.oasis.opendocument.text',text:odtText(r.xml)}};
  const ext=(ev.name.match(/\.(\w+)$/)||['','odt'])[1];
  out.push(L({kind:'version',key:'orig',label:t('ly.original'),desc:t('ly.origd'),fmt:'odf',make:mk(bn+'_original.'+ext,()=>false)}));
  out.push(L({kind:'version',key:'final',label:t('ly.final'),desc:t('ly.finald'),fmt:'odf',make:mk(bn+'_final.'+ext,()=>true)}));
  authors.forEach(a=>out.push(L({kind:'author',key:a,label:t('ly.byauthor',{a}),desc:t('ly.authord',{i:list.filter(r=>r.author===a&&r.type==='ins').length,d:list.filter(r=>r.author===a&&r.type==='del').length}),author:a,overlay:true,fmt:'odf',make:mk(bn+'_only_'+safeName(a)+'.'+ext,r=>r.author===a)})))}
/* embedded parts of packages */
async function lyZipEmbedded(ev,u8,out,bn){const ents=zipDir(u8).filter(e=>!e.name.endsWith('/')&&/\.(png|jpe?g|gif|bmp|tiff?|webp|emf|wmf|svg|mp3|wav|m4a|mp4|mov|avi|wmv|pdf|bin|xlsx|docx|pptx|odt|ods|zip)$/i.test(e.name)&&!/^(\[Content_Types\]|_rels)/.test(e.name)).slice(0,200);
  for(const e of ents){out.push(L({kind:'embedded',key:e.name,label:e.name.split('/').pop(),desc:e.name+' · '+fmtSize(e.size),fmt:'file',make:async()=>{const d=await zipRead(u8,e);return {blob:new Blob([d||new Uint8Array(0)]),name:e.name.split('/').pop(),mime:''}}}))}}
/* images */
async function lyImage(ev,u8,out,bn){const R=ev.R||{};
  if(ev.det.fmt==='psd'||ascii(u8,0,4)==='8BPS'){const P=psdParse(u8);if(P){ev._psd=P;
    if(P.layers.length){out.push(L({kind:'composite',key:'psd',label:t('ly.composite'),desc:t('ly.psdd',{n:P.layers.length,h:P.layers.filter(l=>l.hidden).length}),fmt:'image',psd:true,make:async()=>({blob:await canvasBlob(psdComposite(P)),name:bn+'_composite.png',mime:'image/png'})}));
      P.layers.forEach((Ly,i)=>out.push(L({kind:'layer',key:i,label:Ly.name||('#'+(i+1)),desc:`${Ly.w}×${Ly.h} @ ${Ly.left},${Ly.top} · ${Math.round(Ly.opacity/2.55)}% · ${Ly.blend}${Ly.hidden?' · '+t('ly.hiddenl'):''}`,overlay:i>0,hidden:Ly.hidden,fmt:'image',psdIndex:i,make:async()=>{const cv=document.createElement('canvas');cv.width=P.W;cv.height=P.H;cv.getContext('2d').drawImage(psdLayerCanvas(P,Ly),Ly.left,Ly.top);return {blob:await canvasBlob(cv),name:bn+'_layer'+(i+1)+'_'+safeName(Ly.name||'')+'.png',mime:'image/png'}}})))}
    const mc=psdMergedCanvas(P);if(mc)out.push(L({kind:'version',key:'merged',label:t('ly.merged'),desc:t('ly.mergedd'),fmt:'image',make:async()=>({blob:await canvasBlob(mc),name:bn+'_saved_composite.png',mime:'image/png'})}))}}
  if(R.thumb&&R.thumb.length>300)out.push(L({kind:'thumbnail',key:'exif',label:t('ly.thumb'),desc:t('ly.thumbd'),fmt:'image',make:async()=>({blob:new Blob([R.thumb],{type:'image/jpeg'}),name:bn+'_exif_thumbnail.jpg',mime:'image/jpeg'})}));
  if(window.ImageDecoder&&['gif','webp','png'].includes(ev.det.fmt)){try{const type={gif:'image/gif',webp:'image/webp',png:'image/png'}[ev.det.fmt];if(await ImageDecoder.isTypeSupported(type)){const dc=new ImageDecoder({data:u8.slice(0).buffer,type});await dc.tracks.ready;const n=dc.tracks.selectedTrack.frameCount;
    if(n>1){const lim=Math.min(n,200);ev._frames={dc,n};for(let i=0;i<lim;i++)out.push(L({kind:'frame',key:i,label:t('ly.frame',{i:i+1,n}),desc:i?t('ly.framed'):t('ly.frame0'),overlay:i>0,fmt:'image',frame:i,make:async()=>{const f=(await dc.decode({frameIndex:i})).image;const cv=document.createElement('canvas');cv.width=f.displayWidth;cv.height=f.displayHeight;cv.getContext('2d').drawImage(f,0,0);f.close();return {blob:await canvasBlob(cv),name:bn+'_frame'+(i+1)+'.png',mime:'image/png'}}}))
      for(let i=1;i<lim;i++)out.push(L({kind:'overlay',key:'f'+i,label:t('ly.frameov',{i:i+1}),desc:t('ly.frameovd'),overlay:true,fmt:'image',make:async()=>{const g=async k=>{const f=(await dc.decode({frameIndex:k})).image;const cv=document.createElement('canvas');cv.width=f.displayWidth;cv.height=f.displayHeight;cv.getContext('2d').drawImage(f,0,0);f.close();return cv};const a=await g(i-1),b=await g(i);const D=imageDiff(a,b,{thr:4,maxW:4000});return {blob:await canvasBlob(imgToCanvas(imgCompose(D,'overlay'))),name:bn+'_frame'+(i+1)+'_overlay.png',mime:'image/png'}}}))}}}catch(e){}}
  const img=await bitmap(ev.file);if(img&&!ev._psd){const chans=[['R',t('ly.chR')],['G',t('ly.chG')],['B',t('ly.chB')]];let alpha=false;if(ev.det.fmt==='png'){const ct=u8[25];alpha=ct===4||ct===6||indexOfBytes(u8,'tRNS',8,Math.min(u8.length,1e6))>0}else if(ev.det.fmt==='webp')alpha=indexOfBytes(u8,'ALPH',12,4096)>0||(ascii(u8,12,4)==='VP8X'&&(u8[20]&16));
    if(alpha)chans.push(['A',t('ly.chA')]);
    chans.forEach(([c,lab])=>out.push(L({kind:'channel',key:c,label:lab,desc:c==='A'?t('ly.alphad'):t('ly.chd'),overlay:c==='A',fmt:'image',make:async()=>{const sc=Math.min(1,6000/img.width);const W=Math.round(img.width*sc),H=Math.round(img.height*sc);const id=imgData(img,W,H);const k={R:0,G:1,B:2,A:3}[c];for(let i=0;i<id.data.length;i+=4){const v=id.data[i+k];id.data[i]=id.data[i+1]=id.data[i+2]=v;id.data[i+3]=255}return {blob:await canvasBlob(imgToCanvas(id)),name:bn+'_channel_'+c+'.png',mime:'image/png'}}})))}
  const xs=latin1(u8.subarray(0,Math.min(u8.length,8e6)));const xi=xs.indexOf('<x:xmpmeta');if(xi>=0){const xe=xs.indexOf('</x:xmpmeta>',xi);const H=xmpHistory(fixStr(xs.slice(xi,xe>0?xe:xi+400000)));
    if(H.events.length||H.ancestors){const txt=H.events.map((e,i)=>`${i+1}. ${e.action}${e.when?' · '+e.when:''}${e.sw?' · '+e.sw:''}${e.changed?' · '+t('ly.changed')+': '+e.changed:''}${e.params?' · '+e.params:''}`).join('\n')+(H.ancestors?`\n\n${t('ly.ancestors',{n:H.ancestors})}`:'')+(H.derived?`\nDerivedFrom: ${H.derived}`:'');
      out.push(L({kind:'history',key:'xmp',label:t('ly.xmphist',{n:H.events.length}),desc:[...new Set(H.events.map(e=>e.sw).filter(Boolean))].slice(0,3).join(', '),ts:H.events.length?(parseISO(H.events[H.events.length-1].when)||{}).ms||null:null,fmt:'text',make:async()=>txtBlob(txt,bn+'_xmp_history.txt')}))}}}
/* audio */
async function lyAudio(ev,u8,out,bn){let buf;try{buf=await decodeAudio(ev.file,audioRate(ev))}catch(e){return}ev._abuf=buf;const ch=buf.numberOfChannels,dur=buf.duration,sr=buf.sampleRate;const ext='.wav';
  const A=(key,label,desc,opt,ov,kind='channel')=>out.push(L({kind,key,label,desc,overlay:!!ov,fmt:'audio',aopt:opt,make:async()=>({blob:wavEncode(await renderAudio(buf,opt)),name:bn+'_'+safeName(key)+ext,mime:'audio/wav'})}));
  if(ch>1){A('L',t('ly.left'),t('ly.leftd'),{ch:'L'});A('R',t('ly.right'),t('ly.rightd'),{ch:'R'});A('mid',t('ly.mid'),t('ly.midd'),{ch:'M'});A('side',t('ly.side'),t('ly.sided'),{ch:'S'},true)}
  A('low',t('ly.bandlow'),t('ly.bandlowd'),{ch:'M',hi:250},false,'band');A('voice',t('ly.bandvoice'),t('ly.bandvoiced'),{ch:'M',lo:300,hi:3400},false,'band');A('high',t('ly.bandhigh'),t('ly.bandhighd'),{ch:'M',lo:4000},true,'band');A('nohum',t('ly.nohum'),t('ly.nohumd'),{ch:'all',lo:120},false,'band');
  // segments between edit points (discontinuities and gaps)
  const an=APPS.audiolab.analyze(buf);const cuts=[...an.disc,...an.sil.map(s=>s[0]),...an.sil.map(s=>s[1])].filter(x=>x>0.3&&x<dur-0.3).sort((a,b)=>a-b);const pts=[0];cuts.forEach(c=>{if(c-pts[pts.length-1]>0.5)pts.push(c)});pts.push(dur);
  if(pts.length>2){for(let i=0;i<pts.length-1&&i<80;i++){const a=pts[i],b=pts[i+1];const isSil=an.sil.some(s=>Math.abs(s[0]-a)<0.06&&Math.abs(s[1]-b)<0.06);A('seg'+(i+1),t('ly.segment',{i:i+1,a:fmtDur(a),b:fmtDur(b)}),isSil?t('ly.silence'):an.disc.some(d=>Math.abs(d-a)<0.06)?t('ly.segcut'):t('ly.segd'),{ch:'all',t0:a,t1:b},false,'segment')}}
  ev._aedits=an}
function audioRate(ev){const srs=Object.values((ev.R&&ev.R.groups)||{}).flatMap(g=>Object.entries(g).filter(([k,v])=>/Hz$/.test(String(v))&&/sample|amostr|échant|campion|próbk|Abtast|muestr/i.test(k)).map(([k,v])=>parseInt(v))).filter(v=>v>=3000&&v<=384000);return srs[0]||48000}
/* video */
async function lyVideo(ev,u8,out,bn){if(['mp4'].includes(ev.det.fmt)){const T=mp4Tracks(u8);ev._mp4=T;const hn={vide:t('ly.tvideo'),soun:t('ly.taudio'),text:t('ly.ttext'),sbtl:t('ly.ttext'),subt:t('ly.ttext'),tmcd:'timecode',meta:'metadata',hint:'hint'};
    T.tracks.forEach((tr,i)=>{const d=tr.ts?tr.dur/tr.ts:0;out.push(L({kind:'track',key:'t'+tr.id,label:`#${tr.id} ${hn[tr.type]||tr.type} · ${tr.codec}`,desc:`${fmtDur(d)}${tr.w?' · '+tr.w+'×'+tr.h:''}${tr.lang&&tr.lang!=='und'?' · '+tr.lang:''}${tr.name?' · '+tr.name:''}`,fmt:'text',make:async()=>txtBlob(JSON.stringify(tr,null,2),bn+'_track'+tr.id+'.json')}));
      if(tr.edits.length&&(tr.edits.length>1||tr.edits[0].mt>0||tr.edits[0].mt===-1)){const lines=tr.edits.map((e,k)=>`${k+1}. ${e.mt===-1?t('ly.emptyedit'):t('ly.editseg',{s:fmtDur(e.mt/(tr.ts||1))})} · ${t('ly.dur')} ${fmtDur(e.sd/(T.mts||1))}${e.rate!==1?' · rate '+e.rate:''}`);
        out.push(L({kind:'edits',key:'e'+tr.id,label:t('ly.editlist',{id:tr.id,n:tr.edits.length}),desc:t('ly.editlistd'),overlay:true,fmt:'text',make:async()=>txtBlob(lines.join('\n'),bn+'_editlist_track'+tr.id+'.txt')}))}})}
  out.push(L({kind:'track',key:'audio',label:t('ly.audiotrack'),desc:t('ly.audiotrackd'),fmt:'audio',make:async()=>{const b=await decodeAudio(ev.file,48000);return {blob:wavEncode(b),name:bn+'_audio.wav',mime:'audio/wav'}}}));
  out.push(L({kind:'segment',key:'detect',label:t('ly.vsegdetect'),desc:t('ly.vsegdetectd'),fmt:'video',detect:true,make:async()=>({blob:ev.file,name:ev.name,mime:ev.file.type})}));
  (ev._vseg||[]).forEach((s,i)=>out.push(L({kind:'segment',key:'v'+i,label:t('ly.segment',{i:i+1,a:fmtDur(s[0]),b:fmtDur(s[1])}),desc:t('ly.vsegd'),fmt:'video',vrange:s,make:async()=>({blob:await vidRecord(ev.file,s[0],s[1]),name:bn+'_seg'+(i+1)+'.webm',mime:'video/webm',derived:true})})))}
/* chats */
async function lyChat(ev,u8,out,bn){const txt=decodeTextAuto(u8).text;const lines=txt.split(/\r?\n/);const msgs=[];let cur=null;for(const l of lines){const m=l.match(WA_RE);if(m){cur={who:m[8].trim(),text:m[9],line:l};msgs.push(cur)}else if(cur){cur.text+='\n'+l;cur.line+='\n'+l}}
  if(!msgs.length)return;const who=[...new Set(msgs.map(m=>m.who))];
  who.forEach(w=>{const mine=msgs.filter(m=>m.who===w);out.push(L({kind:'participant',key:w,label:t('ly.only',{w}),desc:t('ly.msgs',{n:mine.length}),author:w,fmt:'text',make:async()=>txtBlob(mine.map(m=>m.line).join('\n'),bn+'_only_'+safeName(w)+'.txt')}));
    if(who.length>1)out.push(L({kind:'participant',key:'no:'+w,label:t('ly.without',{w}),desc:t('ly.msgs',{n:msgs.length-mine.length}),fmt:'text',make:async()=>txtBlob(msgs.filter(m=>m.who!==w).map(m=>m.line).join('\n'),bn+'_without_'+safeName(w)+'.txt')}))});
  const ed=msgs.filter(m=>/<?(esta mensagem foi editada|this message was edited|mensaje editado|message modifié|nachricht bearbeitet|editada|edited)>?/i.test(m.text)),dl=msgs.filter(m=>/(mensagem apagada|this message was deleted|you deleted this message|você apagou esta mensagem|se eliminó este mensaje|ce message a été supprimé|diese nachricht wurde gelöscht|mensagem foi apagada)/i.test(m.text)),md=msgs.filter(m=>/<(m[íi]dia oculta|media omitted|multimedia omitido|médias omis|medien ausgeschlossen)>|\(arquivo anexado\)|\(file attached\)/i.test(m.text));
  if(ed.length)out.push(L({kind:'overlay',key:'edited',label:t('ly.edited',{n:ed.length}),desc:t('ly.editedd'),overlay:true,fmt:'text',make:async()=>txtBlob(ed.map(m=>m.line).join('\n'),bn+'_edited_messages.txt')}));
  if(dl.length)out.push(L({kind:'overlay',key:'deleted',label:t('ly.deleted',{n:dl.length}),desc:t('ly.deletedd'),overlay:true,fmt:'text',make:async()=>txtBlob(dl.map(m=>m.line).join('\n'),bn+'_deleted_messages.txt')}));
  if(md.length)out.push(L({kind:'embedded',key:'media',label:t('ly.media',{n:md.length}),desc:t('ly.mediad'),fmt:'text',make:async()=>txtBlob(md.map(m=>m.line).join('\n'),bn+'_media_references.txt')}))}
/* e-mail */
async function lyMail(ev,u8,out,bn){const raw=latin1(u8);if(!/^[\w-]+:/m.test(raw.slice(0,2000)))return;const parts=mimeParts(raw);let plain=null,html=null;
  parts.forEach((p,i)=>{const isTxt=/^text\//.test(p.ct)&&!p.attach;const txt=isTxt?decodeTextAuto(p.bytes).text:null;if(p.ct==='text/plain'&&!p.attach&&plain==null)plain=dec(p.cs,p.bytes)||txt;if(p.ct==='text/html'&&!p.attach&&html==null)html=dec(p.cs,p.bytes)||txt;
    out.push(L({kind:p.attach?'embedded':'part',key:'p'+i,label:p.attach?(p.fn||('attachment'+(i+1))):p.ct,desc:`${p.ct} · ${fmtSize(p.bytes.length)}${p.fn&&!p.attach?' · '+p.fn:''}`,fmt:p.attach?'file':'text',make:async()=>p.attach?{blob:new Blob([p.bytes],{type:p.ct}),name:p.fn||('attachment'+(i+1)),mime:p.ct}:txtBlob(p.ct==='text/html'?htmlToText(dec(p.cs,p.bytes)):dec(p.cs,p.bytes),bn+'_part'+(i+1)+(p.ct==='text/html'?'_html.txt':'.txt'))}))});
  const body=plain!=null?plain:(html?htmlToText(html):'');if(body){const ls=body.split(/\r?\n/);const depth=l=>{const m=l.match(/^((?:\s*>)+)/);return m?(m[1].match(/>/g)||[]).length:0};let mx=0;ls.forEach(l=>mx=Math.max(mx,depth(l)));
    const hdrRe=/^(on .{4,120}wrote:|em .{4,120}escreveu:|el .{4,120}escribió:|le .{4,120}a écrit|am .{4,120}schrieb|-{2,} ?(original message|mensagem original|forwarded message|mensagem encaminhada|mensaje original)|de: .+|from: .+)$/i;let cut=ls.findIndex(l=>hdrRe.test(l.trim()));if(cut<0)cut=ls.length;
    const own=ls.slice(0,cut).filter(l=>!depth(l)).join('\n').trim();if(mx||cut<ls.length){out.push(L({kind:'quote',key:'own',label:t('ly.newtext'),desc:t('ly.newtextd'),fmt:'text',make:async()=>txtBlob(own,bn+'_new_text.txt')}));
      if(cut<ls.length)out.push(L({kind:'quote',key:'hist',label:t('ly.history'),desc:t('ly.historyd'),overlay:true,fmt:'text',make:async()=>txtBlob(ls.slice(cut).join('\n'),bn+'_quoted_history.txt')}));
      for(let d=1;d<=Math.min(mx,6);d++){const q=ls.filter(l=>depth(l)===d).map(l=>l.replace(/^(\s*>){1,}\s?/,'')).join('\n');if(q.trim())out.push(L({kind:'quote',key:'q'+d,label:t('ly.quote',{d}),desc:t('ly.quoted'),overlay:true,fmt:'text',make:async()=>txtBlob(q,bn+'_quote'+d+'.txt')}))}}}
  if(plain!=null&&html){const ht=htmlToText(html);if(ht.replace(/\s+/g,' ').trim()!==plain.replace(/\s+/g,' ').trim())out.push(L({kind:'overlay',key:'altdiff',label:t('ly.altdiff'),desc:t('ly.altdiffd'),overlay:true,fmt:'text',make:async()=>{const ops=textDiff(plain,ht);return {...txtBlob(ops.map(([k,v])=>k==='='?v:k==='+'?'[+'+v+'+]':'[-'+v+'-]').join(''),bn+'_plain_vs_html.txt'),html:diffHTML(ops)}}}));
    const hl=htmlLayers(html);if(hl.hidden.length)out.push(L({kind:'hidden',key:'mailhidden',label:t('ly.hidden',{n:hl.hidden.length}),desc:t('ly.hiddend'),overlay:true,fmt:'text',make:async()=>txtBlob(hl.hidden.join('\n\n'),bn+'_hidden_text.txt')}))}}
/* html */
async function lyHTML(ev,u8,out,bn){let h=decodeTextAuto(u8).text;if(/\.mht/i.test(ev.name)){const p=mimeParts(latin1(u8)).find(x=>x.ct==='text/html');if(p)h=dec(p.cs,p.bytes)}const hl=htmlLayers(h);
  out.push(L({kind:'version',key:'visible',label:t('ly.visible'),desc:t('ly.visibled'),fmt:'text',make:async()=>txtBlob(hl.visible,bn+'_visible_text.txt')}));
  if(hl.hidden.length)out.push(L({kind:'hidden',key:'hidden',label:t('ly.hidden',{n:hl.hidden.length}),desc:t('ly.hiddend'),overlay:true,fmt:'text',make:async()=>txtBlob(hl.hidden.join('\n\n'),bn+'_hidden_text.txt')}));
  if(hl.scripts.length)out.push(L({kind:'hidden',key:'scripts',label:t('ly.scripts',{n:hl.scripts.length}),desc:t('ly.scriptsd'),overlay:true,fmt:'text',make:async()=>txtBlob(hl.scripts.join('\n\n/* ---- */\n\n'),bn+'_scripts.txt')}));
  if(hl.comments.length)out.push(L({kind:'comment',key:'hcomments',label:t('ly.hcomments',{n:hl.comments.length}),desc:t('ly.hcommentsd'),overlay:true,fmt:'text',make:async()=>txtBlob(hl.comments.join('\n\n'),bn+'_html_comments.txt')}))}
/* carved / appended */
async function lyCarved(ev,u8,out,bn){const c=carve(u8).filter(x=>x.s>0||x.e<u8.length-16).slice(0,60);c.forEach((x,i)=>out.push(L({kind:'embedded',key:'c'+x.s,label:`${x.type} @ 0x${x.s.toString(16)}`,desc:fmtSize(x.e-x.s)+(x.s>u8.length*0.5?' · '+t('ly.appended'):''),overlay:x.s>0,fmt:x.type==='JPEG'||x.type==='PNG'||x.type==='GIF'?'image':'file',poff:x.s,make:async()=>({blob:new Blob([u8.slice(x.s,x.e)]),name:bn+'_0x'+x.s.toString(16)+'.'+x.ext,mime:''})})))}

/* ---------- comparison sources ---------- */
function srcKey(evId,layerId){return layerId?evId+'::'+layerId:evId}
function srcParse(k){const [e,l]=String(k||'').split('::');return {ev:getEv(e),lid:l||null}}
function srcLabel(k){const {ev,lid}=srcParse(k);if(!ev)return '?';if(!lid)return ev.name;const l=layerById(ev,lid);return ev.name+' › '+(l?l.label:lid)}
async function srcContent(k){const {ev,lid}=srcParse(k);if(!ev)throw new Error('src');let blob,name,mime,text=null,fmt;
  if(lid){const l=layerById(ev,lid)||(await extractLayers(ev)).find(x=>x.id===lid);if(!l)throw new Error('layer');const r=await makeLayer(l);blob=r.blob;name=r.name;mime=r.mime||'';text=r.text??null;fmt=l.fmt}else{blob=ev.file;name=ev.name;mime=ev.file.type;fmt=ev.det.kind==='image'?'image':ev.det.kind==='audio'?'audio':ev.det.kind==='video'?'video':ev.det.fmt}
  const u8=new Uint8Array(await blob.arrayBuffer());const det=detectType(u8,name);
  if(fmt==='file'||!fmt)fmt=det.kind==='image'?'image':det.kind==='audio'?'audio':det.kind==='video'?'video':det.fmt;
  if(['docx','odf'].includes(fmt)||['docx','odf'].includes(det.fmt)){if(text==null){const files=await zipLoad(u8);const d=files.find(f=>f.name==='word/document.xml'),c=files.find(f=>f.name==='content.xml');text=d?docxText(docxResolve(utf8(d.data),()=>true)):c?odtText(utf8(c.data)):''}fmt='text'}
  else if(fmt==='pdf'||det.fmt==='pdf'){const R=newR();try{await pPDF(u8,R)}catch(e){}text=R.text||'';fmt='pdf'}
  else if(fmt==='text'||(det.kind==='text'||det.kind==='document')&&!['image','audio','video'].includes(fmt)){if(text==null)text=decodeTextAuto(u8).text;if(/\.(html?|mhtml?)$/i.test(name))text=htmlToText(text);fmt='text'}
  else if(!['image','audio','video'].includes(fmt))fmt='binary';
  return {k,blob,name,mime,u8,fmt,text,label:srcLabel(k)}}
async function ensureLayers(list){for(const ev of list){try{await extractLayers(ev)}catch(e){}}}

function pPSD(u8,R){const P=psdParse(u8);if(!P)return;R.dims={w:P.W,h:P.H};const g='Photoshop';put(R,g,t('g.dims'),P.W+' × '+P.H+' px');put(R,g,'Color mode',{1:'Grayscale',3:'RGB',4:'CMYK'}[P.mode]||P.mode);
  if(P.layers.length){put(R,g,t('ly.psdlayers'),P.layers.map((L,i)=>`${i+1}. ${L.name||'—'}${L.hidden?' ('+t('ly.hiddenl')+')':''}`).join('\n'));addF(R,'info','psd_layers',{n:P.layers.length});if(P.layers.some(L=>L.hidden))addF(R,'med','psd_hidden',{n:P.layers.filter(L=>L.hidden).length})}
  const s=latin1(u8.subarray(0,Math.min(u8.length,4e6)));const xi=s.indexOf('<x:xmpmeta');if(xi>=0)applyXMP(R,fixStr(s.slice(xi,s.indexOf('</x:xmpmeta>',xi)+12)),'XMP (PSD)');R.flags.adobe=true;checkSw(R,'Adobe Photoshop','PSD')}
