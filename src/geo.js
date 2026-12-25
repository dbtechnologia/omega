/* ================= GEO — offline basemap and reverse geocoding (no network) ================= */
const GEO={polys:null,cities:null,grid:null};
function geoLoad(){if(GEO.polys)return;const T=JSON.parse(GEO_TOPO_SRC),[sx,sy]=T.transform.scale,[tx,ty]=T.transform.translate;
  const arcs=T.arcs.map(a=>{let x=0,y=0;return a.map(([dx,dy])=>{x+=dx;y+=dy;return [x*sx+tx,y*sy+ty]})});
  const ring=r=>{let out=[];for(const i of r){const p=i>=0?arcs[i]:arcs[~i].slice().reverse();out.push(...(out.length?p.slice(1):p))}let a=180,b=-180;for(const q of out){if(q[0]<a)a=q[0];if(q[0]>b)b=q[0]}if(b-a>180)out=out.map(([x,y])=>[x<0?x+360:x,y]);return out};
  GEO.polys=T.objects.countries.geometries.map(g=>{const P=g.type==='Polygon'?[g.arcs.map(ring)]:g.type==='MultiPolygon'?g.arcs.map(p=>p.map(ring)):[];
    let x0=180,y0=90,x1=-180,y1=-90;P.forEach(p=>p[0].forEach(([x,y])=>{if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}));return {cc:g.properties.cc,name:g.properties.name,P,bb:[x0,y0,x1,y1]}});
  GEO.cities=GEO_CITIES.split('\n').map(l=>{const [n,a,b,cc,ad,br]=l.split('|');return {n,lat:parseInt(a,36)/1e4,lon:parseInt(b,36)/1e4,cc,ad,br:br==='1'}});
  GEO.grid=new Map();GEO.cities.forEach((c,i)=>{const k=Math.floor(c.lat)+','+Math.floor(c.lon);let a=GEO.grid.get(k);if(!a)GEO.grid.set(k,a=[]);a.push(i)})}
function geoInRing(x,y,r){let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const [xi,yi]=r[i],[xj,yj]=r[j];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi||1e-15)+xi)c=!c}return c}
function geoCountry(lat,lon){geoLoad();for(const L of [lon,lon+360])for(const g of GEO.polys){const b=g.bb;if(L<b[0]||L>b[2]||lat<b[1]||lat>b[3])continue;for(const p of g.P)if(geoInRing(L,lat,p[0])&&!p.slice(1).some(h=>geoInRing(L,lat,h)))return g}return null}
function ccName(cc){if(!cc)return '';try{return new Intl.DisplayNames([S.settings.lang],{type:'region'}).of(cc)||cc}catch(e){return cc}}
const GEOC=new Map();
function geoNear(lat,lon){if(!isFinite(lat)||!isFinite(lon))return null;const key=lat.toFixed(4)+','+lon.toFixed(4);if(GEOC.has(key))return GEOC.get(key);geoLoad();
  let best=null,bd=Infinity;for(let r=0;r<=6&&(!best||r<=Math.ceil(bd/111000)+1);r++){for(let a=-r;a<=r;a++)for(let b=-r;b<=r;b++){if(Math.max(Math.abs(a),Math.abs(b))!==r)continue;const L=GEO.grid.get((Math.floor(lat)+a)+','+(Math.floor(lon)+b));if(!L)continue;
    for(const i of L){const c=GEO.cities[i];const d=haversine({lat,lon},c);if(d<bd){bd=d;best=c}}}}
  const ctry=geoCountry(lat,lon);const cc=(ctry&&ctry.cc)||(best&&bd<60000?best.cc:'');const res={city:best&&bd<(best.br?80000:400000)?best:null,d:bd,cc,country:ccName(cc),sea:!ctry&&!(best&&bd<15000)};GEOC.set(key,res);return res}
function geoLabel(lat,lon,o={}){const g=geoNear(lat,lon);if(!g)return '';const c=g.city;const L=[];
  if(c&&c.br&&g.cc==='BR'){L.push((g.d<1500?t('geo.in',{c:c.n}):t('geo.near',{d:fmtDist(g.d),c:c.n}))+(c.ad?' – '+c.ad:''))}
  else if(c&&!c.br){L.push(t('geo.region',{r:c.ad||c.n}))}
  if(g.country)L.push(g.country);else if(g.sea)L.push(t('geo.sea'));
  return L.join(', ')+(o.note&&c&&!c.br?' ('+t('geo.approx')+')':'')}
/* basemap for the Map tool: land, borders and places, coloured by the current theme */
function geoDraw(x,w,W,H,sc){geoLoad();const P=CP();const lonA=w.px?(-W/2)/sc:0;x.save();
  x.fillStyle=P.land;x.strokeStyle=P.landb;x.lineWidth=Math.max(.6,Math.min(1.4,sc/6));x.lineJoin='round';
  const vb=[w.lon0,w.lat0,w.lon1,w.lat1];
  for(const g of GEO.polys)for(const off of g.bb[2]>180?[0,-360]:[0]){const b=g.bb;if(b[2]+off<vb[0]||b[0]+off>vb[2]||b[3]<vb[1]||b[1]>vb[3])continue;x.beginPath();
    for(const p of g.P)for(const r of p){r.forEach(([lo,la],i)=>{const X=w.px(lo+off),Y=w.py(la);i?x.lineTo(X,Y):x.moveTo(X,Y)});x.closePath()}
    x.fill('evenodd');x.stroke()}
  /* country labels when the view is wide, cities when zoomed in */
  const span=vb[2]-vb[0];x.font='600 11px system-ui,sans-serif';x.textAlign='center';x.textBaseline='middle';
  if(span>25){x.fillStyle=P.ink3;for(const g of GEO.polys){const b=g.bb;if((b[2]-b[0])*sc<60||b[2]-b[0]>200)continue;const cx=(b[0]+b[2])/2,cy=(b[1]+b[3])/2;if(cx<vb[0]||cx>vb[2]||cy<vb[1]||cy>vb[3])continue;x.fillText(ccName(g.cc)||g.name,w.px(cx),w.py(cy))}}
  else{const placed=[];const lim=span<1.5?400:span<6?220:120;let n=0;x.textAlign='left';x.font='11px system-ui,sans-serif';
    for(const c of GEO.cities){if(c.lon<vb[0]||c.lon>vb[2]||c.lat<vb[1]||c.lat>vb[3])continue;if(!c.br&&span<3)continue;if(c.br&&span>12)continue;const X=w.px(c.lon),Y=w.py(c.lat);
      const tw=x.measureText(c.n).width+8;if(placed.some(q=>Math.abs(q[0]-X)<(q[2]+tw)/2+4&&Math.abs(q[1]-Y)<14))continue;placed.push([X,Y,tw]);
      x.fillStyle=P.ink3;x.beginPath();x.arc(X,Y,2,0,7);x.fill();x.fillStyle=P.ink2;x.fillText(c.n,X+5,Y);if(++n>=lim)break}}
  x.restore()}
