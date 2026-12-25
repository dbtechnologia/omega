/* ================= PERF — detects what this device can do and tunes resolution, effects and workload =================
   Tier comes from CPU cores, memory, screen pixels and a 40 ms micro-benchmark. The user can override it in Settings. */
const PERF={tier:'mid',detected:'mid',score:0,dprCap:2,specW:2400,frames:16,videoN:120,effects:true,conc:2};
function perfDetect(){const cores=navigator.hardwareConcurrency||4,mem=navigator.deviceMemory||4,dpr=devicePixelRatio||1,px=screen.width*screen.height*dpr*dpr;
  let ops=0;const t0=performance.now();let x=0;while(performance.now()-t0<40){for(let i=0;i<20000;i++)x+=Math.sqrt(i*x+1)%7;ops++}
  const coarse=matchMedia('(pointer:coarse)').matches;let s=0;s+=cores>=8?3:cores>=4?2:1;s+=mem>=8?3:mem>=4?2:1;s+=ops>=60?3:ops>=25?2:1;if(coarse&&px>4e6)s-=1;
  PERF.score=s;PERF.bench=ops;PERF.cores=cores;PERF.mem=mem;return s>=8?'high':s>=5?'mid':'low'}
function perfApply(){const m=(S.settings&&S.settings.perf)||'auto';const tier=m==='auto'?PERF.detected:m==='eco'?'low':m==='max'?'high':'mid';PERF.tier=tier;
  Object.assign(PERF,tier==='low'?{dprCap:1,specW:900,frames:8,videoN:60,effects:false,conc:1}:tier==='high'?{dprCap:3,specW:3200,frames:24,videoN:200,effects:true,conc:Math.min(4,(navigator.hardwareConcurrency||4)>>1)}:{dprCap:2,specW:2000,frames:16,videoN:120,effects:true,conc:2});
  const d=document.documentElement;d.dataset.perf=tier;if(!PERF.effects&&!S.settings.motion)d.dataset.motion='reduced'}
/* every canvas asks for its pixel ratio here, so the whole site follows the performance tier */
function hdDPR(){return Math.max(1,Math.min(devicePixelRatio||1,PERF.dprCap))}
PERF.detected=perfDetect();
