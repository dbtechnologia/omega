/* ================= LENS — recognition engine written from scratch (no external libraries or services)
   · text and licence-plate region detection (gradient density + morphology + component analysis)
   · OCR: glyph templates rendered from the fonts installed on this device, nearest-neighbour classification
     on normalised density grids, holes and aspect; plate grammar constraints (Brazil old / Mercosul)
   · perspective rectification (4-point homography), enhancement (levels, equalisation, unsharp, gamma, median, Otsu)
   · faces: detection and redaction only (browser FaceDetector when present, otherwise a skin-tone heuristic) — no identification
   · codes: browser BarcodeDetector when present
   · context: EXIF camera / field of view, GPS, solar position at capture time, day-night consistency, multi-frame integration */

/* ---------- canvas helpers ---------- */
function mkCanvas(w,h){const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c}
function ctx2(c){return c.getContext('2d',{willReadFrequently:true})}
function grayOf(id){const n=id.width*id.height,g=new Float32Array(n),d=id.data;for(let i=0;i<n;i++)g[i]=d[i*4]*.299+d[i*4+1]*.587+d[i*4+2]*.114;return g}
function cropCanvas(src,x,y,w,h,sc=1){x=Math.max(0,Math.floor(x));y=Math.max(0,Math.floor(y));w=Math.min(src.width-x,Math.ceil(w));h=Math.min(src.height-y,Math.ceil(h));const c=mkCanvas(w*sc,h*sc);const g=ctx2(c);g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.drawImage(src,x,y,w,h,0,0,c.width,c.height);return c}
function otsu(g){const h=new Float64Array(256);for(const v of g)h[Math.max(0,Math.min(255,v|0))]++;const n=g.length;let sum=0;for(let i=0;i<256;i++)sum+=i*h[i];let sB=0,wB=0,best=0,th=127;for(let i=0;i<256;i++){wB+=h[i];if(!wB)continue;const wF=n-wB;if(!wF)break;sB+=i*h[i];const mB=sB/wB,mF=(sum-sB)/wF;const v=wB*wF*(mB-mF)**2;if(v>best){best=v;th=i}}return th}
/* ---------- enhancement ---------- */
function enhanceCanvas(src,o={}){let c=src;if(o.scale&&o.scale!==1)c=cropCanvas(src,0,0,src.width,src.height,o.scale);else{c=mkCanvas(src.width,src.height);ctx2(c).drawImage(src,0,0)}
  const g=ctx2(c);const id=g.getImageData(0,0,c.width,c.height),d=id.data,W=c.width,H=c.height,N=W*H;
  if(o.denoise){const cp=new Uint8ClampedArray(d);for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++)for(let k=0;k<3;k++){const a=[];for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)a.push(cp[((y+dy)*W+x+dx)*4+k]);a.sort((p,q)=>p-q);d[(y*W+x)*4+k]=a[4]}}
  if(o.levels||o.equalize){const lum=new Uint32Array(256);for(let i=0;i<N;i++)lum[(d[i*4]*.299+d[i*4+1]*.587+d[i*4+2]*.114)|0]++;
    if(o.equalize){const cdf=new Float32Array(256);let s=0;for(let i=0;i<256;i++){s+=lum[i];cdf[i]=s/N}for(let i=0;i<N;i++)for(let k=0;k<3;k++)d[i*4+k]=cdf[d[i*4+k]]*255}
    else{let lo=0,hi=255,acc=0;for(let i=0;i<256;i++){acc+=lum[i];if(acc>N*0.01){lo=i;break}}acc=0;for(let i=255;i>=0;i--){acc+=lum[i];if(acc>N*0.01){hi=i;break}}const r=Math.max(1,hi-lo);for(let i=0;i<N*4;i++){if(i%4===3)continue;d[i]=(d[i]-lo)*255/r}}}
  if(o.gamma&&o.gamma!==1){const lut=new Uint8ClampedArray(256);for(let i=0;i<256;i++)lut[i]=255*Math.pow(i/255,1/o.gamma);for(let i=0;i<N*4;i++)if(i%4!==3)d[i]=lut[d[i]]}
  if(o.sharpen){const a=o.sharpen,cp=new Uint8ClampedArray(d);for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++)for(let k=0;k<3;k++){const p=(y*W+x)*4+k;let s=0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)s+=cp[((y+dy)*W+x+dx)*4+k];d[p]=cp[p]+a*(cp[p]-s/9)}}
  if(o.gray||o.binarize){for(let i=0;i<N;i++){const v=d[i*4]*.299+d[i*4+1]*.587+d[i*4+2]*.114;d[i*4]=d[i*4+1]=d[i*4+2]=v}}
  if(o.binarize){const gg=new Float32Array(N);for(let i=0;i<N;i++)gg[i]=d[i*4];const th=otsu(gg);for(let i=0;i<N;i++){const v=gg[i]>th?255:0;d[i*4]=d[i*4+1]=d[i*4+2]=v}}
  if(o.invert)for(let i=0;i<N*4;i++)if(i%4!==3)d[i]=255-d[i];
  g.putImageData(id,0,0);return c}
/* ---------- perspective rectification ---------- */
function solveLin(A,b){const n=b.length;const M=A.map((r,i)=>[...r,b[i]]);for(let c=0;c<n;c++){let p=c;for(let r=c+1;r<n;r++)if(Math.abs(M[r][c])>Math.abs(M[p][c]))p=r;[M[c],M[p]]=[M[p],M[c]];const v=M[c][c]||1e-12;for(let k=c;k<=n;k++)M[c][k]/=v;for(let r=0;r<n;r++){if(r===c)continue;const f=M[r][c];for(let k=c;k<=n;k++)M[r][k]-=f*M[c][k]}}return M.map(r=>r[n])}
function homography(src,dst){const A=[],b=[];for(let i=0;i<4;i++){const [x,y]=src[i],[u,v]=dst[i];A.push([x,y,1,0,0,0,-u*x,-u*y]);b.push(u);A.push([0,0,0,x,y,1,-v*x,-v*y]);b.push(v)}const h=solveLin(A,b);return [...h,1]}
function rectify(src,pts,outW,outH){const dst=[[0,0],[outW,0],[outW,outH],[0,outH]];const H=homography(dst,pts);const si=ctx2(src).getImageData(0,0,src.width,src.height),sd=si.data,SW=src.width,SH=src.height;const c=mkCanvas(outW,outH),g=ctx2(c);const o=g.createImageData(c.width,c.height),od=o.data;
  for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){const w=H[6]*x+H[7]*y+H[8];const sx=(H[0]*x+H[1]*y+H[2])/w,sy=(H[3]*x+H[4]*y+H[5])/w;if(sx<0||sy<0||sx>=SW-1||sy>=SH-1)continue;const x0=sx|0,y0=sy|0,fx=sx-x0,fy=sy-y0;const p=(y*c.width+x)*4;
    for(let k=0;k<4;k++){const a=sd[(y0*SW+x0)*4+k],b2=sd[(y0*SW+x0+1)*4+k],c2=sd[((y0+1)*SW+x0)*4+k],d2=sd[((y0+1)*SW+x0+1)*4+k];od[p+k]=a*(1-fx)*(1-fy)+b2*fx*(1-fy)+c2*(1-fx)*fy+d2*fx*fy}}
  g.putImageData(o,0,0);return c}
/* ---------- connected components ---------- */
function components(bin,W,H,minA=1){const lab=new Int32Array(W*H).fill(-1);const out=[];const st=new Int32Array(W*H);
  for(let i=0;i<W*H;i++){if(!bin[i]||lab[i]>=0)continue;let sp=0;st[sp++]=i;lab[i]=out.length;let x0=W,y0=H,x1=-1,y1=-1,a=0;
    while(sp){const k=st[--sp];const x=k%W,y=(k/W)|0;a++;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;
      for(let dy=-1;dy<=1;dy++){const yy=y+dy;if(yy<0||yy>=H)continue;for(let dx=-1;dx<=1;dx++){const xx=x+dx;if(xx<0||xx>=W)continue;const kk=yy*W+xx;if(bin[kk]&&lab[kk]<0){lab[kk]=out.length;st[sp++]=kk}}}}
    if(a>=minA)out.push({id:out.length,x:x0,y:y0,w:x1-x0+1,h:y1-y0+1,a});else out.push(null)}
  return {list:out.filter(Boolean),lab}}
/* ---------- text / plate region detection ---------- */
function findTextRegions(src,mode='text'){const sc=Math.min(1,1400/src.width);const c=cropCanvas(src,0,0,src.width,src.height,sc);const W=c.width,H=c.height;const g=grayOf(ctx2(c).getImageData(0,0,W,H));
  const gx=new Float32Array(W*H);let s=0,s2=0;for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){const i=y*W+x;const v=Math.abs((g[i-W+1]+2*g[i+1]+g[i+W+1])-(g[i-W-1]+2*g[i-1]+g[i+W-1]));gx[i]=v;s+=v;s2+=v*v}
  const n=W*H,mu=s/n,sd=Math.sqrt(Math.max(0,s2/n-mu*mu));const th=mu+1.4*sd;const e=new Uint8Array(n);for(let i=0;i<n;i++)e[i]=gx[i]>th?1:0;
  const rx=Math.max(4,Math.round(W/60)),ry=1;const dil=new Uint8Array(n);for(let y=0;y<H;y++){let run=0;for(let x=0;x<W;x++){if(e[y*W+x])run=rx;if(run>0){dil[y*W+x]=1;run--}}let run2=0;for(let x=W-1;x>=0;x--){if(e[y*W+x])run2=rx;if(run2>0){dil[y*W+x]=1;run2--}}}
  const er=new Uint8Array(n);for(let y=ry;y<H-ry;y++)for(let x=1;x<W-1;x++){const i=y*W+x;er[i]=dil[i]&&dil[i-1]&&dil[i+1]?1:0}
  const C=components(er,W,H,30).list;const out=[];
  for(const b of C){if(b.h<7||b.h>H*0.35||b.w<b.h*1.2)continue;let ed=0;for(let y=b.y;y<b.y+b.h;y++)for(let x=b.x;x<b.x+b.w;x++)ed+=e[y*W+x];const dens=ed/(b.w*b.h);if(dens<0.08||dens>0.75)continue;
    const asp=b.w/b.h;let kind='text',score=Math.min(1,dens*2)*Math.min(1,asp/3);
    if(asp>=2&&asp<=6.5&&b.h>=10){const sub=cropCanvas(c,b.x,b.y,b.w,b.h,1);const k=charCount(sub);if(k>=5&&k<=9){kind='plate';score=0.6+Math.min(0.4,(1-Math.abs(k-7)/7)*0.4)}}
    if(mode==='plate'&&kind!=='plate')continue;const pad=Math.round(b.h*0.25);out.push({x:(b.x-pad)/sc,y:(b.y-pad)/sc,w:(b.w+pad*2)/sc,h:(b.h+pad*2)/sc,kind,score})}
  out.forEach(b=>{b.x=Math.max(0,b.x);b.y=Math.max(0,b.y);b.w=Math.min(src.width-b.x,b.w);b.h=Math.min(src.height-b.y,b.h)});
  return nms(out.sort((a,b)=>b.score-a.score),0.4).slice(0,80)}
function iou(a,b){const x0=Math.max(a.x,b.x),y0=Math.max(a.y,b.y),x1=Math.min(a.x+a.w,b.x+b.w),y1=Math.min(a.y+a.h,b.y+b.h);const i=Math.max(0,x1-x0)*Math.max(0,y1-y0);return i/(a.w*a.h+b.w*b.h-i||1)}
function nms(L,t){const o=[];for(const b of L)if(!o.some(x=>iou(x,b)>t))o.push(b);return o}
function binOf(c,pol){const W=c.width,H=c.height;const g=grayOf(ctx2(c).getImageData(0,0,W,H));const th=otsu(g);let dark=0;for(const v of g)if(v<=th)dark++;const darkText=pol==null?dark<g.length*0.5:pol;const b=new Uint8Array(W*H);for(let i=0;i<g.length;i++)b[i]=(darkText?g[i]<=th:g[i]>th)?1:0;return {b,W,H,darkText}}
function rowScore(C,H,mf=0.15){C=C.filter(k=>k.h>H*mf&&k.h<H*0.95&&k.w>1&&k.h>=8);if(!C.length)return {n:0,C:[]};let best={n:0,C:[]};for(const ref of C){const S=C.filter(k=>Math.abs(k.h-ref.h)<ref.h*0.25&&Math.abs((k.y+k.h/2)-(ref.y+ref.h/2))<ref.h*0.35&&k.w<ref.h*1.3);if(S.length>best.n)best={n:S.length,C:S}}return best}
function charCount(c){let m=0;for(const pol of [true,false]){const {b,W,H}=binOf(c,pol);const C=components(b,W,H,4).list.filter(k=>k.x>0&&k.y>0&&k.x+k.w<W&&k.y+k.h<H);m=Math.max(m,rowScore(C,H).n)}return m}

/* ---------- OCR ---------- */
const GW=12,GH=16;
function glyphFeat(bin,W,x0,y0,w,h){const f=new Float32Array(GW*GH+2);const s=Math.max(w/GW*0+h/GH,w/GW);const scale=Math.max(h/GH,w/GW);const ox=(GW*scale-w)/2,oy=(GH*scale-h)/2;
  for(let gy=0;gy<GH;gy++)for(let gx=0;gx<GW;gx++){const sx0=gx*scale-ox,sy0=gy*scale-oy;let on=0,tot=0;for(let yy=Math.floor(sy0);yy<Math.ceil(sy0+scale);yy++)for(let xx=Math.floor(sx0);xx<Math.ceil(sx0+scale);xx++){if(xx<0||yy<0||xx>=w||yy>=h){tot++;continue}tot++;on+=bin[(y0+yy)*W+x0+xx]}f[gy*GW+gx]=tot?on/tot:0}
  f[GW*GH]=Math.log(w/h);f[GW*GH+1]=holes(bin,W,x0,y0,w,h);return f}
function holes(bin,W,x0,y0,w,h){const B=new Uint8Array((w+2)*(h+2));for(let y=0;y<h;y++)for(let x=0;x<w;x++)B[(y+1)*(w+2)+x+1]=bin[(y0+y)*W+x0+x]?0:1;const inv=B;const C=components(inv,w+2,h+2,Math.max(2,(w*h)*0.015)).list;return Math.max(0,C.length-1)}
const OCR={tpl:null,fonts:['sans-serif','serif','monospace','Arial','Helvetica','Verdana','Tahoma','Trebuchet MS','Segoe UI','Roboto','DejaVu Sans','Liberation Sans','Noto Sans','Times New Roman','Georgia','Courier New','DejaVu Sans Mono','Liberation Mono','Arial Narrow','Impact'],
  set:{upper:'ABCDEFGHIJKLMNOPQRSTUVWXYZ',lower:'abcdefghijklmnopqrstuvwxyz',digit:'0123456789',punct:'-/:().,@#&+%'},
  build(){if(this.tpl)return this.tpl;const c=mkCanvas(96,112),g=ctx2(c);const tpl=[];const seen=new Set();const chars=this.set.upper+this.set.lower+this.set.digit+this.set.punct;
    for(const f of this.fonts)for(const wt of ['400','700'])for(const ch of chars){g.fillStyle='#fff';g.fillRect(0,0,96,112);g.fillStyle='#000';g.font=`${wt} 72px "${f}"`;g.textBaseline='alphabetic';g.fillText(ch,12,84);
      const id=g.getImageData(0,0,96,112);const b=new Uint8Array(96*112);for(let i=0;i<b.length;i++)b[i]=id.data[i*4]<128?1:0;const C=components(b,96,112,3).list;if(!C.length)continue;
      let x0=96,y0=112,x1=0,y1=0;for(const k of C){if(k.a<6&&C.length>1&&!'.,:'.includes(ch))continue;x0=Math.min(x0,k.x);y0=Math.min(y0,k.y);x1=Math.max(x1,k.x+k.w);y1=Math.max(y1,k.y+k.h)}const w=x1-x0,h=y1-y0;if(w<1||h<1)continue;
      const feat=glyphFeat(b,96,x0,y0,w,h);const key=ch+Array.from(feat.slice(0,GW*GH)).map(v=>v>0.5?1:0).join('');if(seen.has(key))continue;seen.add(key);tpl.push({ch,feat,top:y0,bot:y1,hgt:h})}
    this.tpl=tpl;return tpl},
  classify(feat,allowed){const T=this.build();let best=[];for(const t of T){if(allowed&&!allowed.includes(t.ch))continue;let d=0;for(let i=0;i<GW*GH;i++){const q=feat[i]-t.feat[i];d+=q*q}d/=GW*GH;d+=Math.abs(feat[GW*GH]-t.feat[GW*GH])*0.06+Math.abs(feat[GW*GH+1]-t.feat[GW*GH+1])*0.05;best.push([t.ch,d])}
    best.sort((a,b)=>a[1]-b[1]);const out=[];for(const [ch,d] of best){if(!out.find(o=>o.ch===ch))out.push({ch,d,conf:Math.max(0,Math.min(1,1-d*4.5))});if(out.length>=4)break}return out},
  read(src,o={}){const minH=40,maxH=110;let c=src;
    {const pre=binOf(src);const C0=components(pre.b,pre.W,pre.H,3).list.filter(k=>k.h>3&&k.h<pre.H*0.95);const hs=C0.map(k=>k.h).sort((a,b)=>a-b);const mh=hs.length?hs[hs.length>>1]:src.height;const sc=mh<minH?Math.min(6,minH/mh):mh>maxH?maxH/mh:1;if(sc!==1)c=cropCanvas(src,0,0,src.width,src.height,sc)}
    if(o.enhance!==false)c=enhanceCanvas(c,{levels:true,denoise:c.width*c.height<1.5e6});
    let pick=null;for(const pol of [true,false]){const bb=binOf(c,pol);let CC=components(bb.b,bb.W,bb.H,6).list.filter(k=>k.h>=6&&k.h<bb.H*0.97&&!(k.w>bb.W*0.6&&k.h>bb.H*0.6));
      if(o.mode==='plate')CC=CC.filter(k=>k.x>0&&k.y>0&&k.x+k.w<bb.W&&k.y+k.h<bb.H);const rs=rowScore(CC,o.mode==='plate'?bb.H:Math.min(bb.H,(CC.map(k=>k.h).sort((a,b)=>a-b)[CC.length>>1]||10)*3.2));
      const sc2=o.mode==='plate'?rs.n:rs.n+CC.filter(k=>k.h>8).length*0.2;if(!pick||sc2>pick.s)pick={s:sc2,bb,CC,rs}}
    const {b,W,H}=pick.bb;let C=pick.CC;
    if(o.mode==='plate'){C=pick.rs.C.sort((a,b)=>a.x-b.x)}
    {const hs=C.filter(k=>k.h>8).map(k=>k.h).sort((a,b)=>a-b);const md=hs[hs.length>>1]||0;if(md)C=C.filter(k=>!(k.h>md*2.2||k.w>md*4))}
    // lines
    C.sort((a,b)=>(a.y+a.h/2)-(b.y+b.h/2));const lines=[];for(const k of C){const cy=k.y+k.h/2;let L=lines.find(l=>cy>l.y0-l.mh*0.15&&cy<l.y1+l.mh*0.15);if(!L){L={y0:k.y,y1:k.y+k.h,mh:k.h,ks:[]};lines.push(L)}L.ks.push(k);L.y0=Math.min(L.y0,k.y);L.y1=Math.max(L.y1,k.y+k.h);L.mh=Math.max(L.mh,k.h*0.8)}
    const res={lines:[],chars:[],text:''};
    for(const L of lines.sort((a,b)=>a.y0-b.y0)){let ks=L.ks.sort((a,b)=>a.x-b.x);const merged=[];for(const k of ks){const p=merged[merged.length-1];if(p){const ov=Math.min(p.x+p.w,k.x+k.w)-Math.max(p.x,k.x);if(ov>Math.min(p.w,k.w)*0.6){const x0=Math.min(p.x,k.x),y0=Math.min(p.y,k.y);p.w=Math.max(p.x+p.w,k.x+k.w)-x0;p.h=Math.max(p.y+p.h,k.y+k.h)-y0;p.x=x0;p.y=y0;p.a+=k.a;continue}}merged.push({...k})}
      const hs=merged.map(k=>k.h).sort((a,b)=>a-b);const mh=hs[Math.floor(hs.length*0.6)]||1;let line='';const lc=[];let prev=null;const base=Math.max(...merged.map(k=>k.y+k.h));
      for(const k of merged){if(prev&&k.x-(prev.x+prev.w)>mh*0.3){line+=' ';lc.push({ch:' ',conf:1})}let cand;
        if(k.h<mh*0.38){cand=[{ch:k.w>k.h*1.8?'-':(k.y+k.h<base-mh*0.5?'’':'.'),conf:0.6,d:0}]}
        else{const allowed=o.allowed||(o.mode==='plate'?OCR.set.upper+OCR.set.digit:null);cand=OCR.classify(glyphFeat(b,W,k.x,k.y,k.w,k.h),allowed);
          if(!o.allowed&&o.mode!=='plate'&&cand[0]){const ch=cand[0].ch;const tall=k.h>mh*0.85;if('cosuvwxz'.includes(ch.toLowerCase())){cand[0].ch=tall&&k.h>mh*0.95?ch.toUpperCase():ch.toLowerCase()}}}
        const top=cand[0]||{ch:'?',conf:0};line+=top.ch;lc.push({ch:top.ch,conf:top.conf,alts:cand.slice(1,3).map(a=>a.ch),box:{x:k.x/W,y:k.y/H,w:k.w/W,h:k.h/H},cands:cand});prev=k}
      res.lines.push(line);res.chars.push(...lc,{ch:'\n',conf:1})}
    res.chars.pop();res.lines=res.lines.map(l=>l.split(' ').map(w=>{const dg=(w.match(/\d/g)||[]).length,lt=(w.match(/[A-Za-z]/g)||[]).length;if(dg&&dg>=lt)return w.replace(/[Oo]/g,'0').replace(/[Il|]/g,'1');if(lt>dg*2&&dg)return w.replace(/0/g,'O');return w}).join(' '));res.text=res.lines.join('\n');const cs=res.chars.filter(x=>x.ch.trim());res.conf=cs.length?cs.reduce((a,x)=>a+x.conf,0)/cs.length:0;res.bin={b,W,H};return res}};
/* ---------- plates ---------- */
const PLATE_PATTERNS=[['BR-old','LLLNNNN'],['BR-mercosul','LLLNLNN'],['AR-mercosul','LLNNNLL'],['UY-mercosul','LLLNNNN'],['PY-mercosul','LLLLNNN']];
function plateRead(src){const r=OCR.read(src,{mode:'plate'});const ks=r.chars.filter(c=>c.ch.trim()&&c.cands);if(ks.length<6)return {raw:r.text.replace(/\s/g,''),best:null,r};
  const take=ks.length>7?ks.slice(0,7):ks;const opts=[];for(const [name,pat] of PLATE_PATTERNS){if(pat.length!==take.length)continue;let s=0,str='';for(let i=0;i<pat.length;i++){const allowed=pat[i]==='L'?OCR.set.upper:OCR.set.digit;const c=take[i].cands.find(x=>allowed.includes(x.ch))||OCR.classify(null,allowed)[0];
    const best=c&&c.ch?c:{ch:'?',conf:0};str+=best.ch;s+=best.conf}opts.push({name,plate:str,conf:s/pat.length})}
  opts.sort((a,b)=>b.conf-a.conf);{const seen=new Set();for(let i=opts.length-1;i>=0;i--){}const u=[];for(const o of opts){if(!seen.has(o.plate)){seen.add(o.plate);u.push(o)}}opts.length=0;opts.push(...u)}return {raw:r.text.replace(/\s/g,''),best:opts[0]||null,opts,r}}
OCR.classifyNull=OCR.classify;OCR.classify=function(feat,allowed){if(!feat)return [];return OCR.classifyNull(feat,allowed)};
function plateInfo(s){const p=String(s||'').toUpperCase().replace(/[^A-Z0-9]/g,'');const L='ABCDEFGHIJ';const o={norm:p,valid:false};
  if(/^[A-Z]{3}\d{4}$/.test(p)){Object.assign(o,{valid:true,country:'BR',format:'BR-old',fmt:p.slice(0,3)+'-'+p.slice(3),converted:p.slice(0,4)+L[+p[4]]+p.slice(5)})}
  else if(/^[A-Z]{3}\d[A-Z]\d{2}$/.test(p)){Object.assign(o,{valid:true,country:'BR',format:'BR-mercosul',fmt:p,converted:L.includes(p[4])?p.slice(0,3)+'-'+p[3]+L.indexOf(p[4])+p.slice(5):null})}
  else if(/^[A-Z]{2}\d{3}[A-Z]{2}$/.test(p))Object.assign(o,{valid:true,country:'AR',format:'AR-mercosul',fmt:p.slice(0,2)+' '+p.slice(2,5)+' '+p.slice(5)});
  else if(/^[A-Z]{4}\d{3}$/.test(p))Object.assign(o,{valid:true,country:'PY',format:'PY-mercosul',fmt:p});
  return o}
/* ---------- faces (detection & redaction only) ---------- */
async function detectFaces(src){if('FaceDetector' in window){try{const fd=new FaceDetector({fastMode:false,maxDetectedFaces:60});const r=await fd.detect(src);return {method:'api',faces:r.map(f=>({x:f.boundingBox.x,y:f.boundingBox.y,w:f.boundingBox.width,h:f.boundingBox.height,score:0.9,lm:(f.landmarks||[]).length}))}}catch(e){}}
  const sc=Math.min(1,360/src.width);const c=cropCanvas(src,0,0,src.width,src.height,sc);const W=c.width,H=c.height;const d=ctx2(c).getImageData(0,0,W,H).data;const m=new Uint8Array(W*H);
  for(let i=0;i<W*H;i++){const r=d[i*4],g=d[i*4+1],b=d[i*4+2];const y=.299*r+.587*g+.114*b,cb=128-.168736*r-.331264*g+.5*b,cr=128+.5*r-.418688*g-.081312*b;m[i]=(cb>=77&&cb<=127&&cr>=137&&cr<=173&&y>40&&r>g&&r>b&&Math.abs(r-g)>12)?1:0}
  const op=new Uint8Array(W*H);for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){let s=0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)s+=m[(y+dy)*W+x+dx];op[y*W+x]=s>=6?1:0}
  const C=components(op,W,H,Math.max(30,W*H*0.0025)).list;const g=grayOf(ctx2(c).getImageData(0,0,W,H));const faces=[];
  for(const k of C){const asp=k.w/k.h;if(asp<0.5||asp>1.25||k.a/(k.w*k.h)<0.45)continue;let n=0,s=0,s2=0;for(let y=k.y;y<k.y+k.h*0.55;y++)for(let x=k.x;x<k.x+k.w;x++){const v=g[y*W+x];s+=v;s2+=v*v;n++}const sd=Math.sqrt(Math.max(0,s2/n-(s/n)**2));
    let holesN=0;{const hb=new Uint8Array(k.w*k.h);for(let y=0;y<k.h;y++)for(let x=0;x<k.w;x++)hb[y*k.w+x]=op[(k.y+y)*W+k.x+x]?0:1;holesN=components(hb,k.w,k.h,2).list.filter(q=>q.x>0&&q.y>0&&q.x+q.w<k.w&&q.y+q.h<k.h*0.7).length}
    if(sd<14&&holesN<1)continue;faces.push({x:k.x/sc,y:k.y/sc,w:k.w/sc,h:k.h/sc,score:Math.min(0.75,0.3+holesN*0.15+sd/120)})}
  return {method:'heuristic',faces:faces.sort((a,b)=>b.score-a.score).slice(0,40)}}
function redact(src,boxes,mode='pixel'){const c=mkCanvas(src.width,src.height),g=ctx2(c);g.drawImage(src,0,0);for(const b of boxes){if(mode==='black'){g.fillStyle='#000';g.fillRect(b.x,b.y,b.w,b.h);continue}const k=Math.max(6,Math.round(Math.min(b.w,b.h)/8));const t=cropCanvas(src,b.x,b.y,b.w,b.h,1/k);g.imageSmoothingEnabled=false;g.drawImage(t,0,0,t.width,t.height,b.x,b.y,b.w,b.h);g.imageSmoothingEnabled=true}return c}
/* ---------- barcodes / QR (browser built-in detector when available) ---------- */
async function detectCodes(src){if(!('BarcodeDetector' in window))return {supported:false,codes:[]};try{const fm=await BarcodeDetector.getSupportedFormats();const bd=new BarcodeDetector({formats:fm});const r=await bd.detect(src);return {supported:true,codes:r.map(c=>({text:c.rawValue,format:c.format,x:c.boundingBox.x,y:c.boundingBox.y,w:c.boundingBox.width,h:c.boundingBox.height}))}}catch(e){return {supported:false,codes:[]}}}
/* ---------- colours of a region ---------- */
function dominantColors(src,k=5){const c=cropCanvas(src,0,0,src.width,src.height,Math.min(1,80/Math.max(src.width,src.height)));const d=ctx2(c).getImageData(0,0,c.width,c.height).data;const bins={};for(let i=0;i<d.length;i+=4){if(d[i+3]<128)continue;const key=(d[i]>>5)+','+(d[i+1]>>5)+','+(d[i+2]>>5);const b=bins[key]=bins[key]||{n:0,r:0,g:0,b:0};b.n++;b.r+=d[i];b.g+=d[i+1];b.b+=d[i+2]}
  const tot=Object.values(bins).reduce((a,b)=>a+b.n,0)||1;const byN={};for(const b of Object.values(bins)){const r=b.r/b.n|0,g=b.g/b.n|0,bl=b.b/b.n|0;const nm=colorName(r,g,bl);const o=byN[nm]=byN[nm]||{n:0,r:0,g:0,b:0,name:nm};o.n+=b.n;o.r+=b.r;o.g+=b.g;o.b+=b.b}return Object.values(byN).sort((a,b)=>b.n-a.n).slice(0,k).map(o=>({hex:'#'+[o.r/o.n|0,o.g/o.n|0,o.b/o.n|0].map(v=>v.toString(16).padStart(2,'0')).join(''),pct:o.n/tot*100,name:o.name}))}
function colorName(r,g,b){const mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/510,s=mx===mn?0:(mx-mn)/(255-Math.abs(mx+mn-255));if(l<0.12)return 'black';if(l>0.9&&s<0.2)return 'white';if(s<0.13)return l<0.45?'darkgray':'gray';let h=0;const d=mx-mn;h=mx===r?((g-b)/d)%6:mx===g?(b-r)/d+2:(r-g)/d+4;h=(h*60+360)%360;
  if(h<15||h>=345)return l<0.35?'darkred':'red';if(h<40)return l<0.4?'brown':'orange';if(h<65)return 'yellow';if(h<160)return l<0.3?'darkgreen':'green';if(h<200)return 'cyan';if(h<255)return l<0.3?'navy':'blue';if(h<290)return 'purple';return 'pink'}
/* ---------- solar position (NOAA-style approximation, ±0.5°) ---------- */
function sunPosition(ms,lat,lon){const rad=Math.PI/180;const d=ms/864e5+2440587.5-2451545.0;const g=(357.529+0.98560028*d)*rad,q=280.459+0.98564736*d;const L=(q+1.915*Math.sin(g)+0.020*Math.sin(2*g))*rad;const e=(23.439-0.00000036*d)*rad;
  const ra=Math.atan2(Math.cos(e)*Math.sin(L),Math.cos(L)),dec=Math.asin(Math.sin(e)*Math.sin(L));const gmst=((18.697374558+24.06570982441908*d)%24+24)%24;const lst=gmst*15+lon;const H=((lst-ra/rad)%360+540)%360-180;const h=H*rad,la=lat*rad;
  const el=Math.asin(Math.sin(la)*Math.sin(dec)+Math.cos(la)*Math.cos(dec)*Math.cos(h));const az=(Math.atan2(-Math.sin(h),Math.tan(dec)*Math.cos(la)-Math.sin(la)*Math.cos(h))/rad+360)%360;return {el:el/rad,az}}
function sunPhase(el){return el>6?'day':el>-0.83?'golden':el>-6?'civil':el>-12?'nautical':el>-18?'astro':'night'}
function captureContext(ev){const R=ev.R||{};const flat={};for(const g of Object.values(R.groups||{}))for(const [k,v] of Object.entries(g))flat[k]=v;const cap=(R.events||[]).find(e=>e.kind==='capture')||(R.events||[]).find(e=>e.kind==='gps');const loc=(R.locs||[])[0];
  const o={camera:[flat.Make,flat.Model].filter(Boolean).join(' '),lens:flat.LensModel||'',focal:parseFloat(flat.FocalLength)||null,f35:parseFloat(flat.FocalLengthIn35mmFilm)||null,dir:parseFloat(flat.GPSImgDirection)||null,ms:cap?cap.ts:null,floating:cap?cap.floating:false,loc};
  if(o.f35)o.fovH=2*Math.atan(36/(2*o.f35))*180/Math.PI;
  if(o.ms&&loc){let ms=o.ms,approx=false;if(o.floating){ms=o.ms-Math.round(loc.lon/15)*36e5;approx=true}o.sun=sunPosition(ms,loc.lat,loc.lon);o.sun.approx=approx;o.sun.phase=sunPhase(o.sun.el);o.sun.shadow=o.sun.el>0.5?1/Math.tan(o.sun.el*Math.PI/180):null}
  return o}
async function meanLuma(ev){const img=await bitmap(ev.file);if(!img)return null;const c=cropCanvas(img,0,0,img.width,img.height,Math.min(1,64/img.width));const g=grayOf(ctx2(c).getImageData(0,0,c.width,c.height));return g.reduce((a,b)=>a+b,0)/g.length}
async function sunCheck(ev){if(!ev.R||ev.det.kind!=='image'||ev._sunChecked)return;ev._sunChecked=true;const cx=captureContext(ev);if(!cx.sun)return;const L=await meanLuma(ev);if(L==null)return;const R=ev.R;ev._lux=L;
  const flash=Object.values(R.groups||{}).some(g=>Object.entries(g).some(([k,v])=>/^Flash$/i.test(k)&&/fired|disparado|1$/i.test(String(v))&&!/not|não|did not/i.test(String(v))));
  if(cx.sun.el<-12&&L>115&&!flash)addF(R,'med','sun_night',{el:cx.sun.el.toFixed(1),l:Math.round(L)});else if(cx.sun.el>12&&L<28&&!flash)addF(R,'low','sun_dark',{el:cx.sun.el.toFixed(1),l:Math.round(L)});else addF(R,'info','sun_ok',{el:cx.sun.el.toFixed(1),az:cx.sun.az.toFixed(0),p:t('sun.'+cx.sun.phase)})}
/* ---------- multi-frame integration (video) ---------- */
async function integrateFrames(blob,t,box,n=16,step=1/25){const v=await vidOpen(blob);const sc=Math.min(4,Math.max(1,160/box.h));const W=Math.round(box.w*sc),H=Math.round(box.h*sc);const R=Math.max(4,Math.round(Math.min(box.w,box.h)*0.35));
  const grab=async tt=>{await vidSeek(v,tt);const c=mkCanvas(v.videoWidth,v.videoHeight);ctx2(c).drawImage(v,0,0);return c};const ref=cropCanvas(await grab(t),box.x,box.y,box.w,box.h,1);const rg=grayOf(ctx2(ref).getImageData(0,0,ref.width,ref.height));
  const sad=(fr,dx,dy)=>{const cc=cropCanvas(fr,box.x+dx,box.y+dy,box.w,box.h,1);if(cc.width!==ref.width||cc.height!==ref.height)return Infinity;const g=grayOf(ctx2(cc).getImageData(0,0,cc.width,cc.height));let s=0;for(let k=0;k<g.length;k+=2)s+=Math.abs(g[k]-rg[k]);return s};
  const acc=new Float32Array(W*H*3);let used=0;const shifts=[];const order=[0];for(let k=1;k<=n;k++){order.push(k,-k)}const known={0:[0,0]};
  for(const i of order){if(used>=n)break;const tt=t+i*step;if(tt<0||tt>v.duration)continue;const fr=await grab(tt);const nb=known[i>0?i-1:i+1]||[0,0];let best=nb,bv=Infinity;
    if(i!==0){for(let dy=-R;dy<=R;dy+=2)for(let dx=-R;dx<=R;dx+=2){const s2=sad(fr,nb[0]+dx,nb[1]+dy);if(s2<bv){bv=s2;best=[nb[0]+dx,nb[1]+dy]}}const c0=best;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const s2=sad(fr,c0[0]+dx,c0[1]+dy);if(s2<bv){bv=s2;best=[c0[0]+dx,c0[1]+dy]}}}
    known[i]=best;const cc=cropCanvas(fr,box.x+best[0],box.y+best[1],box.w,box.h,sc);if(cc.width!==W||cc.height!==H)continue;const d=ctx2(cc).getImageData(0,0,W,H).data;for(let k=0;k<W*H;k++){acc[k*3]+=d[k*4];acc[k*3+1]+=d[k*4+1];acc[k*3+2]+=d[k*4+2]}used++;shifts.push(best)}
  URL.revokeObjectURL(v.src);const out=mkCanvas(W,H),g=ctx2(out),id=g.createImageData(W,H);for(let k=0;k<W*H;k++){id.data[k*4]=acc[k*3]/used;id.data[k*4+1]=acc[k*3+1]/used;id.data[k*4+2]=acc[k*3+2]/used;id.data[k*4+3]=255}g.putImageData(id,0,0);return {canvas:out,used,shifts}}
