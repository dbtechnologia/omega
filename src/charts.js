/* ================= CHARTS — own engine: bar / stacked / line / area, ticks, grid, legend, tooltips, crosshair,
   zoom (wheel, pinch, drag, double-click to reset), range marks, value labels, PNG / CSV export and data table ================= */
function cssv(n,d){const v=getComputedStyle(document.documentElement).getPropertyValue(n).trim();return v||d}
function chartPalette(){const d=['#c9a55c','#8f2c45','#6fae7a','#6d93c6','#b07cc6','#d98a3d','#4fb3b3','#c7c06a'];return d.map((c,i)=>cssv('--pal'+(i+1),c))}
function niceTicks(min,max,n=5){if(max<=min)max=min+1;const span=max-min,step0=span/n,mag=Math.pow(10,Math.floor(Math.log10(step0))),err=step0/mag;const step=(err>=7.5?10:err>=3.5?5:err>=1.5?2:1)*mag;const lo=Math.floor(min/step)*step,hi=Math.ceil(max/step)*step;const out=[];for(let v=lo;v<=hi+step/2;v+=step)out.push(+v.toFixed(10));return out}
function fmtNum(v){const a=Math.abs(v);return a>=1e9?(v/1e9).toFixed(1)+'G':a>=1e6?(v/1e6).toFixed(1)+'M':a>=1e4?(v/1e3).toFixed(0)+'k':a>=1e3?(v/1e3).toFixed(1)+'k':Number.isInteger(v)?String(v):v.toFixed(a<1?2:1)}
function fmtTick(ms,span){const d=new Date(ms);const utc=S.settings.tz==='utc';const g=k=>utc?d['getUTC'+k]():d['get'+k]();const p=n=>String(n).padStart(2,'0');
  if(span>400*864e5)return g('FullYear')+'-'+p(g('Month')+1);if(span>3*864e5)return p(g('Date'))+'/'+p(g('Month')+1);return p(g('Hours'))+':'+p(g('Minutes'))}
function chart(host,spec){if(!host)return null;host.classList.add('chart');const st=host._ch||(host._ch={});st.spec=spec;st.hidden=st.hidden||new Set();
  if(!st.built){host.innerHTML=`<div class="chhead"><div class="chleg"></div><div class="chtools"><button class="chb" data-ch="reset" title="${esc(t('ch.reset'))}">⤢</button><button class="chb" data-ch="table" title="${esc(t('ch.table'))}">▦</button><button class="chb" data-ch="png" title="PNG">⤓</button><button class="chb" data-ch="csv" title="CSV">CSV</button></div></div><div class="chbody"><canvas></canvas><div class="chtip hide"></div></div><div class="chtable hide"></div>`;st.built=true;
    const cv=$('canvas',host),tip=$('.chtip',host);st.cv=cv;st.tip=tip;st.view=null;
    const idxAt=x=>{const L=st.L;if(!L)return -1;const i=Math.round((x-L.x0)/L.bw-0.5)+L.i0;return clamp(i,L.i0,L.i1)};
    const local=e=>{const b=cv.getBoundingClientRect();return {x:(e.clientX-b.left)*(cv.clientWidth/b.width),y:(e.clientY-b.top)*(cv.clientHeight/b.height)}};
    const ptrs=new Map();let drag=null,pinch=null;
    cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);ptrs.set(e.pointerId,local(e));if(ptrs.size===2){const [a,b]=[...ptrs.values()];pinch={d:Math.abs(a.x-b.x),v:st.cur.slice()}}else drag={x:local(e).x,v:st.cur.slice(),moved:false}});
    cv.addEventListener('pointermove',e=>{const p=local(e);if(ptrs.has(e.pointerId))ptrs.set(e.pointerId,p);
      if(pinch&&ptrs.size===2){const [a,b]=[...ptrs.values()];const d=Math.max(10,Math.abs(a.x-b.x));const len=(pinch.v[1]-pinch.v[0])*pinch.d/d;const mid=(pinch.v[0]+pinch.v[1])/2;setView(mid-len/2,mid+len/2);return}
      if(drag&&ptrs.size===1&&st.spec.zoom!==false){const L=st.L;const dx=p.x-drag.x;if(Math.abs(dx)>4)drag.moved=true;if(drag.moved){const per=(drag.v[1]-drag.v[0])/L.pw;setView(drag.v[0]-dx*per,drag.v[1]-dx*per);return}}
      hover(p)});
    const up=e=>{ptrs.delete(e.pointerId);if(ptrs.size<2)pinch=null;if(drag&&!drag.moved&&e.type==='pointerup'){const p=local(e);hover(p);const i=idxAt(p.x);if(st.spec.onClick&&i>=0&&p.x>st.L.x0)st.spec.onClick(i)}drag=null};
    cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);cv.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'){tip.classList.add('hide');st.hi=-1;draw()}});
    cv.addEventListener('wheel',e=>{if(st.spec.zoom===false)return;e.preventDefault();const p=local(e);const L=st.L;const f=e.deltaY>0?1.25:0.8;const c0=st.cur[0]+(p.x-L.x0)/L.pw*(st.cur[1]-st.cur[0]);setView(c0-(c0-st.cur[0])*f,c0+(st.cur[1]-c0)*f)},{passive:false});
    cv.addEventListener('dblclick',()=>{st.cur=null;draw()});
    const setView=(a,b)=>{const n=st.spec.x.length;const minLen=Math.min(n,4);let len=Math.max(minLen,b-a);if(len>=n){st.cur=null;draw();return}a=clamp(a,0,n-len);st.cur=[a,a+len];draw()};
    const hover=p=>{const L=st.L;if(!L||p.x<L.x0||p.x>L.x0+L.pw){tip.classList.add('hide');return}const i=idxAt(p.x);st.hi=i;draw();const sp=st.spec;
      const rows=sp.series.map((s,k)=>st.hidden.has(k)?'':`<div><i style="background:${s.color||chartPalette()[k%8]}"></i>${esc(s.name||'')}: <b>${esc((sp.fmtY||fmtNum)(s.data[i]??0))}</b></div>`).join('');
      const tot=sp.type==='stack'&&sp.series.length>1?`<div class="tot">${esc(t('ch.total'))}: <b>${esc(fmtNum(sp.series.reduce((a,s,k)=>a+(st.hidden.has(k)?0:(s.data[i]||0)),0)))}</b></div>`:'';
      const mk=(sp.marks||[]).filter(m=>m.i0<=i&&i<=m.i1).map(m=>`<div class="mk">⚑ ${esc(m.label||'')}</div>`).join('');
      tip.innerHTML=`<div class="tt">${esc(sp.xTime?fmtDate(sp.x[i]):String(sp.labels?sp.labels[i]:sp.x[i]))}</div>${rows}${tot}${mk}${sp.tipExtra?sp.tipExtra(i):''}${sp.onClick?`<div class="small muted">${esc(t('ch.clickhint'))}</div>`:''}`;tip.classList.remove('hide');
      const bx=L.x0+(i-L.i0+0.5)*L.bw;const tw=tip.offsetWidth,th=tip.offsetHeight;tip.style.left=clamp(bx+12+tw>cv.clientWidth?bx-tw-12:bx+12,0,Math.max(0,cv.clientWidth-tw))+'px';tip.style.top=clamp(p.y-th/2,0,Math.max(0,cv.clientHeight-th))+'px'};
    host.addEventListener('click',e=>{const b=e.target.closest('[data-ch]');if(b){const a=b.dataset.ch,sp=st.spec;
      if(a==='reset'){st.cur=null;st.hidden.clear();draw()}else if(a==='png'){st.cv.toBlob(bl=>download(safeName(sp.title||'chart')+'.png',bl,'image/png'))}
      else if(a==='csv'){const head=[sp.xLabel||'x',...sp.series.map(s=>s.name||'')];const lines=[head,...sp.x.map((x,i)=>[sp.xTime?new Date(x).toISOString():(sp.labels?sp.labels[i]:x),...sp.series.map(s=>s.data[i]??'')])].map(r=>r.map(v=>/[",;\n]/.test(String(v))?'"'+String(v).replace(/"/g,'""')+'"':v).join(','));download(safeName(sp.title||'chart')+'.csv','﻿'+lines.join('\n'),'text/csv')}
      else if(a==='table'){const tb=$('.chtable',host);tb.classList.toggle('hide');if(!tb.classList.contains('hide'))tb.innerHTML=`<div style="overflow:auto;max-height:260px"><table class="t"><thead><tr><th>${esc(sp.xLabel||'')}</th>${sp.series.map(s=>`<th>${esc(s.name||'')}</th>`).join('')}</tr></thead><tbody>${sp.x.map((x,i)=>`<tr><td class="mono small">${esc(sp.xTime?fmtDate(x):String(sp.labels?sp.labels[i]:x))}</td>${sp.series.map(s=>`<td class="mono">${esc(fmtNum(s.data[i]??0))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`}return}
      const lg=e.target.closest('[data-chs]');if(lg){const k=+lg.dataset.chs;st.hidden.has(k)?st.hidden.delete(k):st.hidden.add(k);draw()}});
    st.ro=new ResizeObserver(()=>draw());st.ro.observe(host)}
  const draw=st.draw=()=>{const sp=st.spec,cv=st.cv;const W=cv.clientWidth,H=sp.height||cv.clientHeight||200;if(!W)return;cv.style.height=H+'px';const dpr=hdDPR();cv.width=W*dpr;cv.height=H*dpr;const g=cv.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);
    const pal=chartPalette(),ink=cssv('--ink3','#8a8078'),line=cssv('--line','#352d3a'),bg=cssv('--chartbg','rgba(0,0,0,0)');g.clearRect(0,0,W,H);if(bg)g.fillStyle=bg,g.fillRect(0,0,W,H);
    const n=sp.x.length;if(!n){g.fillStyle=ink;g.font='12px '+cssv('--sans','sans-serif');g.fillText(t('ch.nodata'),12,24);return}
    const cur=st.cur||[0,n];const i0=Math.max(0,Math.floor(cur[0])),i1=Math.min(n-1,Math.ceil(cur[1])-1);const vis=sp.series.map((s,k)=>st.hidden.has(k)?null:s);
    let ymax=0;for(let i=i0;i<=i1;i++){if(sp.type==='stack'){let s=0;vis.forEach(v=>{if(v)s+=v.data[i]||0});ymax=Math.max(ymax,s)}else vis.forEach(v=>{if(v)ymax=Math.max(ymax,v.data[i]||0)})}
    let ticks=niceTicks(0,ymax||1,H<140?3:5);if(sp.series.every(s=>s.data.every(v=>Number.isInteger(v||0)))&&ticks.length>1&&ticks[1]-ticks[0]<1){const top2=Math.max(1,Math.ceil(ymax));ticks=[...Array(top2+1).keys()]}const yTop=ticks[ticks.length-1];const fs=Math.max(9,Math.min(12,W/60));g.font=fs+'px '+cssv('--mono','monospace');
    const lw=Math.max(...ticks.map(v=>g.measureText((sp.fmtY||fmtNum)(v)).width))+10;const x0=Math.max(28,lw),top=8,bot=H<120?16:24,pw=W-x0-8,ph=H-top-bot;const cnt=i1-i0+1,bw=pw/cnt;st.L={x0,pw,bw,i0,i1};
    const Y=v=>top+ph-(v/yTop)*ph;
    if(S.settings.chartGrid!==false){g.strokeStyle=line;g.lineWidth=1;g.setLineDash([2,3]);ticks.forEach(v=>{const y=Math.round(Y(v))+.5;g.beginPath();g.moveTo(x0,y);g.lineTo(W-8,y);g.stroke()});g.setLineDash([])}
    g.fillStyle=ink;g.textAlign='right';g.textBaseline='middle';ticks.forEach(v=>g.fillText((sp.fmtY||fmtNum)(v),x0-5,Y(v)));
    (sp.marks||[]).forEach(m=>{const a=Math.max(m.i0,i0),b=Math.min(m.i1,i1);if(b<a)return;g.fillStyle=m.color||'rgba(217,83,79,.16)';g.fillRect(x0+(a-i0)*bw,top,(b-a+1)*bw,ph);if(m.label&&bw*(b-a+1)>40){g.fillStyle=cssv('--high','#d9534f');g.textAlign='left';g.textBaseline='top';g.fillText('⚑ '+m.label,x0+(a-i0)*bw+3,top+2)}});
    if(st.hi>=i0&&st.hi<=i1){g.fillStyle='rgba(201,165,92,.12)';g.fillRect(x0+(st.hi-i0)*bw,top,bw,ph)}
    const labels=S.settings.chartLabels!==false&&cnt<=40;
    if(sp.type==='bar'||sp.type==='stack'){const ns=vis.filter(Boolean).length||1;for(let i=i0;i<=i1;i++){let acc=0,k2=0;vis.forEach((s,k)=>{if(!s)return;const v=s.data[i]||0;const col=s.color||pal[k%8];g.fillStyle=col;const gap=Math.min(4,bw*0.15);
        if(sp.type==='stack'){const y1=Y(acc+v),y0=Y(acc);g.fillRect(x0+(i-i0)*bw+gap,y1,Math.max(1,bw-gap*2),y0-y1);acc+=v}else{const w2=Math.max(1,(bw-gap*2)/ns);const y1=Y(v);g.fillRect(x0+(i-i0)*bw+gap+k2*w2,y1,w2-(ns>1?1:0),Y(0)-y1);if(labels&&v&&w2>14){g.fillStyle=cssv('--ink2','#b9afa3');g.textAlign='center';g.textBaseline='bottom';g.fillText(fmtNum(v),x0+(i-i0)*bw+gap+k2*w2+w2/2,y1-1)}k2++}});
      if(sp.type==='stack'&&labels&&acc&&bw>16){g.fillStyle=cssv('--ink2','#b9afa3');g.textAlign='center';g.textBaseline='bottom';g.fillText(fmtNum(acc),x0+(i-i0+.5)*bw,Y(acc)-1)}}}
    else{vis.forEach((s,k)=>{if(!s)return;const col=s.color||pal[k%8];g.strokeStyle=col;g.lineWidth=Math.max(1.4,Math.min(2.4,W/500));g.beginPath();for(let i=i0;i<=i1;i++){const X=x0+(i-i0+.5)*bw,Yv=Y(s.data[i]||0);i===i0?g.moveTo(X,Yv):g.lineTo(X,Yv)}g.stroke();
      if(sp.type==='area'){g.lineTo(x0+(i1-i0+.5)*bw,Y(0));g.lineTo(x0+.5*bw,Y(0));g.closePath();const gr=g.createLinearGradient(0,top,0,top+ph);gr.addColorStop(0,col+'88');gr.addColorStop(1,col+'08');g.fillStyle=gr;g.fill()}
      if(cnt<=80){g.fillStyle=col;for(let i=i0;i<=i1;i++){const v=s.data[i]||0;if(!v&&sp.type!=='line')continue;g.beginPath();g.arc(x0+(i-i0+.5)*bw,Y(v),st.hi===i?4:2,0,7);g.fill()}}})}
    g.fillStyle=ink;g.textBaseline='alphabetic';const nl=Math.max(2,Math.floor(pw/(sp.xTime?78:64)));const stepL=Math.max(1,Math.ceil(cnt/nl));const span=sp.xTime?sp.x[i1]-sp.x[i0]:0;
    for(let i=i0;i<=i1;i+=stepL){const X=x0+(i-i0+.5)*bw;let lb=sp.xTime?fmtTick(sp.x[i],span):String(sp.labels?sp.labels[i]:sp.x[i]);if(lb.length>14)lb=lb.slice(0,13)+'…';g.textAlign=i===i0?'left':'center';g.fillText(lb,i===i0?Math.max(x0,X-bw/2):X,H-6)}
    if(st.cur){g.textAlign='right';g.fillStyle=cssv('--brass','#c9a55c');g.fillText('🔍 '+cnt+'/'+n,W-10,top+10)}
    $('.chleg',host).innerHTML=sp.series.length>1||sp.legend?sp.series.map((s,k)=>`<button class="chl${st.hidden.has(k)?' off':''}" data-chs="${k}"><i style="background:${s.color||pal[k%8]}"></i>${esc(s.name||'')}</button>`).join(''):''};
  draw();return st}
/* time-bucketed series from timestamps */
function timeBuckets(list,key=x=>x,unitHint){const s=list.map(key).filter(Number.isFinite).sort((a,b)=>a-b);if(!s.length)return {x:[],unit:864e5,idx:()=>0};const a=s[0],b=s[s.length-1],span=Math.max(36e5,b-a);
  const unit=unitHint||(span>900*864e5?30*864e5:span>150*864e5?7*864e5:span>4*864e5?864e5:span>6*36e5?36e5:6e5);const start=Math.floor(a/unit)*unit;const nb=Math.min(2000,Math.floor((b-start)/unit)+1);return {x:[...Array(nb)].map((_,i)=>start+i*unit),unit,idx:v=>clamp(Math.floor((v-start)/unit),0,nb-1)}}
/* tooltip for heatmaps (weekday × hour) */
function attachHeatTip(cv,grid,vertGetter){let tip=cv.parentElement.querySelector('.chtip');if(!tip){tip=document.createElement('div');tip.className='chtip hide';cv.parentElement.style.position='relative';cv.parentElement.appendChild(tip)}const wd=weekdayNames();
  const move=e=>{const b=cv.getBoundingClientRect();const x=e.clientX-b.left,y=e.clientY-b.top;const W=b.width,H=b.height;const vert=vertGetter();let w,h;
    if(vert){const L=34,T=22;w=Math.floor((x-L)/((W-L-6)/7));h=Math.floor((y-T)/((H-T-6)/24))}else{const L=48,T=22;h=Math.floor((x-L)/((W-L-6)/24));w=Math.floor((y-T)/((H-T-6)/7))}
    if(w<0||w>6||h<0||h>23){tip.classList.add('hide');return}const n=grid[w][h];const tot=grid.flat().reduce((a,b)=>a+b,0)||1;tip.innerHTML=`<div class="tt">${esc(wd[w])} · ${String(h).padStart(2,'0')}:00–${String(h).padStart(2,'0')}:59</div><div><b>${n}</b> ${esc(t('pl.n').toLowerCase())} · ${(n/tot*100).toFixed(1)}%</div>`;tip.classList.remove('hide');
    tip.style.left=clamp(x/WZ()+14,0,W/WZ()-tip.offsetWidth)+'px';tip.style.top=clamp(y/WZ()-10,0,H/WZ()-tip.offsetHeight)+'px'};
  cv.onpointermove=move;cv.onpointerdown=move;cv.onpointerleave=e=>{if(e.pointerType==='mouse')tip.classList.add('hide')}}
/* time cursor for waveforms / signal canvases */
function attachTimeCursor(cv,dur,extra){let tip=cv.parentElement.querySelector('.chtip');if(!tip){tip=document.createElement('div');tip.className='chtip hide';cv.parentElement.style.position='relative';cv.parentElement.appendChild(tip)}
  const mv=e=>{const b=cv.getBoundingClientRect();const x=e.clientX-b.left;const tt=clamp(x/b.width,0,1)*dur;tip.innerHTML=`<div class="tt">${esc(fmtDur(tt))}</div>${extra?extra(tt):''}`;tip.classList.remove('hide');tip.style.left=clamp(x/WZ()+12,0,b.width/WZ()-tip.offsetWidth)+'px';tip.style.top='4px'};
  cv.addEventListener('pointermove',mv);cv.addEventListener('pointerleave',()=>tip.classList.add('hide'))}

function WZ(){return (S.settings.fz||100)/100}
