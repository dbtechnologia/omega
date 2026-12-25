/* ================= PARSERS ================= */
function newR(){return {groups:{},events:[],ids:[],locs:[],findings:[],dims:null,thumb:null,xmp:0,flags:{},attach:[],sw:[],urls:[],emails:[],phones:[]}}
function put(R,g,k,v){
  if(v===undefined||v===null||v===''||(typeof v==='number'&&!isFinite(v)))return;
  if(typeof v==='string'){v=v.replace(/\u0000+$/,'');if(v.length>4000)v=v.slice(0,4000)+'…';if(!v.trim())return}
  const G=R.groups[g]||(R.groups[g]={});
  if(G[k]!==undefined){if(G[k]===v)return;let i=2;while(G[k+' #'+i]!==undefined){if(G[k+' #'+i]===v)return;i++}G[k+' #'+i]=v}else G[k]=v;
}
function addEv(R,kind,d,label,src,o={}){
  if(!d)return;const ms=typeof d==='number'?d:d.ms;if(ms==null||!isFinite(ms))return;
  const y=new Date(ms).getUTCFullYear();if(y<1971||y>2100)return;
  R.events.push({kind,ts:ms,label,lp:o.lp||null,src,detail:o.detail||'',floating:typeof d==='object'?!!d.floating:!!o.floating,conf:o.conf||'high'});
}
function addId(R,role,value,src){value=String(value==null?'':value).replace(/\s+/g,' ').trim();if(!value||value.length>300||/^[\s\-_.0]*$/.test(value))return;if(R.ids.some(x=>x.role===role&&x.value===value))return;R.ids.push({role,value,src})}
function addLoc(R,lat,lon,src,o={}){lat=+lat;lon=+lon;if(!isFinite(lat)||!isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180||(lat===0&&lon===0))return;if(R.locs.some(l=>Math.abs(l.lat-lat)<1e-7&&Math.abs(l.lon-lon)<1e-7))return;R.locs.push({lat,lon,alt:o.alt,src,ts:o.ts||null})}
function addF(R,sev,key,p={}){const k=key+JSON.stringify(p);if(R.findings.some(f=>f._k===k))return;R.findings.push({sev,key,p,_k:k})}
const EDIT_SW=/photoshop|gimp|lightroom|camera raw|affinity|pixelmator|snapseed|picsart|canva|paint\.net|corel|paintshop|luminar|capture one|darktable|rawtherapee|facetune|meitu|vsco|photopea|krita|illustrator|premiere|final cut|davinci|resolve|imovie|capcut|filmora|vegas pro|after effects|kdenlive|shotcut|openshot|audacity|audition|fl studio|ableton|garageband|reaper|cubase|pro tools|wavepad|ocenaudio|sound forge|acrobat(?!.*(distiller|pdfmaker|paper capture|scan))|foxit|nitro|pdf-?xchange|pdfescape|sejda|ilovepdf|smallpdf|pdfelement|wondershare|pdf24|pdfcandy|pdffiller|dochub|airbrush|remini|faceapp|inshot|lightleap|polarr|fotor|befunky|pixlr/i;
const PROC_SW=/lavf|lavc|ffmpeg|handbrake|x264|x265|libvpx|whatsapp|telegram|instagram|facebook|imagemagick|graphicsmagick|gd-jpeg|libjpeg|mozjpeg|pillow|\bpil\b|skia|ghostscript|quartz pdfcontext|print to pdf|pdfium|itext|tcpdf|fpdf|dompdf|wkhtmltopdf|pdfsharp|reportlab|libreoffice|openoffice|microsoft.{0,4}word|excel|powerpoint|lame|sox|google|picasa|windows photo|photos|gpac|l-smash|mainconcept|bandicam|obs/i;
function checkSw(R,s,src){
  if(!s||typeof s!=='string')return;s=s.trim();if(!s||R.sw.includes(s))return;R.sw.push(s);
  if(EDIT_SW.test(s))addF(R,'med','edit_sw',{sw:s.slice(0,80)});
  else if(PROC_SW.test(s))addF(R,'info','proc_sw',{sw:s.slice(0,80)});
  if(/midjourney|dall.?e|stable.?diffusion|firefly|imagen|novelai|comfyui|automatic1111|flux|sora|runway|leonardo/i.test(s))addF(R,'high','ai_gen',{hint:s.slice(0,80)});
}
function checkOrder(R,c,m,src){if(c&&m&&m.ms<c.ms-120000)addF(R,'high','mod_before_create',{a:fmtDate(c.ms),b:fmtDate(m.ms),src})}

/* ---------- type detection ---------- */
const EXT_OK={jpeg:['jpg','jpeg','jpe','jfif'],png:['png'],gif:['gif'],psd:['psd','psb'],webp:['webp'],bmp:['bmp','dib'],tiff:['tif','tiff','dng','nef','cr2','arw','orf','rw2','pef'],heic:['heic','heif','avif'],pdf:['pdf'],mp3:['mp3'],wav:['wav','wave','bwf'],flac:['flac'],ogg:['ogg','oga','opus','ogv'],aiff:['aif','aiff','aifc'],mp4:['mp4','m4v','m4a','mov','qt','3gp','3g2','m4b','mp4v','f4v'],mkv:['mkv','webm','mka','mk3d'],avi:['avi'],docx:['docx','docm','dotx','dotm'],xlsx:['xlsx','xlsm','xltx','xltm'],pptx:['pptx','pptm','potx','ppsx'],odf:['odt','ods','odp','odg','ott'],zip:['zip','epub','jar','apk','kmz','cbz','xpi'],ole:['doc','xls','ppt','msg','dot','xlt','pps','vsd','pub'],rtf:['rtf','doc'],text:['txt','csv','tsv','log','md','json','xml','html','htm','eml','srt','vtt','ini','cfg','js','css','yml','yaml','sql','kml','gpx','vcf','ics','mbox','url','webloc','har','mhtml','mht','py','sh','bat','php','c','h','java','ts','tex','nfo'],eml:['eml','msg','txt','mbox'],aac:['aac'],amr:['amr']};
function detectType(u8,name=''){
  const a4=ascii(u8,0,4),ext=(name.split('.').pop()||'').toLowerCase();
  const r=(fmt,kind,mime,label)=>({fmt,kind,mime,label:label||fmt.toUpperCase(),ext});
  if(u8[0]===0xFF&&u8[1]===0xD8&&u8[2]===0xFF)return r('jpeg','image','image/jpeg','JPEG');
  if(u8[0]===0x89&&a4.slice(1)==='PNG')return r('png','image','image/png');
  if(a4==='GIF8')return r('gif','image','image/gif');
  if(a4==='8BPS'&&u8[5]<=2)return r('psd','image','image/vnd.adobe.photoshop','Photoshop PSD');
  if(a4==='RIFF'){const t=ascii(u8,8,4);if(t==='WEBP')return r('webp','image','image/webp','WebP');if(t==='WAVE')return r('wav','audio','audio/wav','WAV');if(t==='AVI ')return r('avi','video','video/x-msvideo','AVI')}
  if(a4==='RF64')return r('wav','audio','audio/wav','RF64/WAV');
  if(a4==='%PDF'||indexOfBytes(u8,'%PDF-',0,1024)>=0)return r('pdf','pdf','application/pdf','PDF');
  if(a4==='PK\x03\x04'||a4==='PK\x05\x06'){
    const head=latin1(u8.subarray(0,Math.min(u8.length,200000)));
    if(/^PK[\s\S]{26}mimetype(application\/vnd\.oasis\.opendocument[\w.\-]*)/.test(head))return r('odf','document','application/vnd.oasis.opendocument','OpenDocument');
    if(head.includes('[Content_Types].xml')||head.includes('docProps/')||head.includes('word/')||head.includes('xl/')||head.includes('ppt/')){
      if(head.includes('word/'))return r('docx','document','application/vnd.openxmlformats-officedocument.wordprocessingml.document','Word (OOXML)');
      if(head.includes('xl/'))return r('xlsx','document','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','Excel (OOXML)');
      if(head.includes('ppt/'))return r('pptx','document','application/vnd.openxmlformats-officedocument.presentationml.presentation','PowerPoint (OOXML)');
      return r('docx','document','application/zip','OOXML');
    }
    return r('zip','archive','application/zip','ZIP');
  }
  if(ascii(u8,0,3)==='ID3'||(u8[0]===0xFF&&(u8[1]&0xE6)===0xE2&&ext==='mp3'))return r('mp3','audio','audio/mpeg','MP3');
  if(u8[0]===0xFF&&(u8[1]&0xF6)===0xF0)return r('aac','audio','audio/aac','AAC (ADTS)');
  if(a4==='fLaC')return r('flac','audio','audio/flac','FLAC');
  if(a4==='OggS'){const h=ascii(u8,28,8);return h.startsWith('\x01vorbis')||h.startsWith('OpusHead')||h.startsWith('Speex')||ext==='ogg'||ext==='opus'?r('ogg','audio','audio/ogg','Ogg '+(h.startsWith('OpusHead')?'Opus':h.startsWith('\x01vorbis')?'Vorbis':'')):r('ogg','video','video/ogg','Ogg')}
  if(a4==='FORM'&&/AIF[FC]/.test(ascii(u8,8,4)))return r('aiff','audio','audio/aiff','AIFF');
  if(ascii(u8,0,6)==='#!AMR\n')return r('amr','audio','audio/amr','AMR');
  if(ascii(u8,4,4)==='ftyp'){const b=ascii(u8,8,4);
    if(/hei|mif1|msf1|avif|heix|hevc/.test(b))return r('heic','image','image/heic','HEIF/HEIC');
    if(/M4A|M4B|M4P/.test(b))return r('mp4','audio','audio/mp4','MPEG-4 Audio ('+b.trim()+')');
    return r('mp4','video',b==='qt  '?'video/quicktime':'video/mp4',(b==='qt  '?'QuickTime MOV':'MPEG-4')+' ('+b.trim()+')')}
  if(['moov','mdat','wide','free'].includes(ascii(u8,4,4)))return r('mp4','video','video/quicktime','QuickTime MOV');
  if(u8[0]===0x1A&&u8[1]===0x45&&u8[2]===0xDF&&u8[3]===0xA3){const s=latin1(u8.subarray(0,64));return r('mkv',s.includes('webm')?'video':'video',s.includes('webm')?'video/webm':'video/x-matroska',s.includes('webm')?'WebM':'Matroska')}
  if(a4==='II*\0'||a4==='MM\0*')return r('tiff','image','image/tiff','TIFF/RAW');
  if(u8[0]===0x42&&u8[1]===0x4D&&u32le(u8,2)===u8.length)return r('bmp','image','image/bmp','BMP');
  if(a4==='\xD0\xCF\x11\xE0')return r('ole','document','application/x-ole-storage','MS Office 97-2003 (OLE)');
  if(ascii(u8,0,5)==='{\\rtf')return r('rtf','document','application/rtf','RTF');
  if(a4==='Rar!')return r('rar','archive','application/vnd.rar','RAR');
  if(ascii(u8,0,6)==='7z\xBC\xAF\x27\x1C')return r('7z','archive','application/x-7z-compressed','7-Zip');
  if(u8[0]===0x1F&&u8[1]===0x8B)return r('gz','archive','application/gzip','GZIP');
  if(ascii(u8,0,4)==='MZ\x90\0'||ascii(u8,0,2)==='MZ'&&ext==='exe')return r('exe','other','application/x-msdownload','Windows executable');
  if(ascii(u8,0,4)==='\x7FELF')return r('elf','other','application/x-elf','ELF executable');
  // text?
  const n=Math.min(u8.length,8192);let bin=0,z=0;for(let i=0;i<n;i++){const c=u8[i];if(c===0)z++;else if(c<9||(c>13&&c<32))bin++}
  const bom=(u8[0]===0xEF&&u8[1]===0xBB)||(u8[0]===0xFF&&u8[1]===0xFE)||(u8[0]===0xFE&&u8[1]===0xFF);
  if(bom||(bin<n*0.02&&z<n*0.01)||(z>n*0.3&&z<n*0.6&&bin<n*0.05)){
    const head=latin1(u8.subarray(0,4096));
    if(/^Snapshot-Content-Location:/mi.test(head)||/^From:\s*<Saved by/mi.test(head))return r('text','text','multipart/related','MHTML (web page)');
    if(/^\s*\{/.test(head)&&/"log"\s*:/.test(head))return r('text','text','application/json','HAR (HTTP Archive)');
    if(/BEGIN:VCARD/i.test(head))return r('text','text','text/vcard','vCard');
    if(/BEGIN:VCALENDAR/i.test(head))return r('text','text','text/calendar','iCalendar');
    if(/^\[InternetShortcut\]/m.test(head)||/<key>URL<\/key>/.test(head))return r('text','text','application/internet-shortcut','Internet shortcut');
    if(/^(Received|Return-Path|Delivered-To|From|Message-ID|MIME-Version|X-[\w-]+):/im.test(head)&&(head.match(/^(Received|From|To|Subject|Date|Message-ID|MIME-Version|Return-Path):/gim)||[]).length>=3)return r('eml','text','message/rfc822','E-mail (RFC 822)');
    if(/<html|<!doctype html/i.test(head))return r('text','text','text/html','HTML');
    return r('text','text','text/plain',t('fmt.text'));
  }
  return r('bin','other','application/octet-stream',t('fmt.unknown'));
}

/* ---------- EXIF / TIFF ---------- */
const TAGS_0={0x0100:'ImageWidth',0x0101:'ImageLength',0x0102:'BitsPerSample',0x0103:'Compression',0x0106:'PhotometricInterpretation',0x010E:'ImageDescription',0x010F:'Make',0x0110:'Model',0x0112:'Orientation',0x011A:'XResolution',0x011B:'YResolution',0x0128:'ResolutionUnit',0x0131:'Software',0x0132:'DateTime',0x013B:'Artist',0x013C:'HostComputer',0x0213:'YCbCrPositioning',0x8298:'Copyright',0x9C9B:'XPTitle',0x9C9C:'XPComment',0x9C9D:'XPAuthor',0x9C9E:'XPKeywords',0x9C9F:'XPSubject',0xC4A5:'PrintIM',0xC612:'DNGVersion',0xC614:'UniqueCameraModel',0x4746:'Rating',0xA430:'CameraOwnerName',0xA431:'BodySerialNumber'};
const TAGS_E={0x829A:'ExposureTime',0x829D:'FNumber',0x8822:'ExposureProgram',0x8827:'ISOSpeedRatings',0x8830:'SensitivityType',0x9000:'ExifVersion',0x9003:'DateTimeOriginal',0x9004:'DateTimeDigitized',0x9010:'OffsetTime',0x9011:'OffsetTimeOriginal',0x9012:'OffsetTimeDigitized',0x9101:'ComponentsConfiguration',0x9201:'ShutterSpeedValue',0x9202:'ApertureValue',0x9203:'BrightnessValue',0x9204:'ExposureBiasValue',0x9205:'MaxApertureValue',0x9206:'SubjectDistance',0x9207:'MeteringMode',0x9208:'LightSource',0x9209:'Flash',0x920A:'FocalLength',0x9214:'SubjectArea',0x927C:'MakerNote',0x9286:'UserComment',0x9290:'SubSecTime',0x9291:'SubSecTimeOriginal',0x9292:'SubSecTimeDigitized',0xA000:'FlashpixVersion',0xA001:'ColorSpace',0xA002:'PixelXDimension',0xA003:'PixelYDimension',0xA004:'RelatedSoundFile',0xA20E:'FocalPlaneXResolution',0xA217:'SensingMethod',0xA300:'FileSource',0xA301:'SceneType',0xA401:'CustomRendered',0xA402:'ExposureMode',0xA403:'WhiteBalance',0xA404:'DigitalZoomRatio',0xA405:'FocalLengthIn35mmFilm',0xA406:'SceneCaptureType',0xA408:'Contrast',0xA409:'Saturation',0xA40A:'Sharpness',0xA40C:'SubjectDistanceRange',0xA420:'ImageUniqueID',0xA430:'CameraOwnerName',0xA431:'BodySerialNumber',0xA432:'LensSpecification',0xA433:'LensMake',0xA434:'LensModel',0xA435:'LensSerialNumber',0xA460:'CompositeImage'};
const TAGS_G={0:'GPSVersionID',1:'GPSLatitudeRef',2:'GPSLatitude',3:'GPSLongitudeRef',4:'GPSLongitude',5:'GPSAltitudeRef',6:'GPSAltitude',7:'GPSTimeStamp',8:'GPSSatellites',9:'GPSStatus',10:'GPSMeasureMode',11:'GPSDOP',12:'GPSSpeedRef',13:'GPSSpeed',14:'GPSTrackRef',15:'GPSTrack',16:'GPSImgDirectionRef',17:'GPSImgDirection',18:'GPSMapDatum',23:'GPSDestBearingRef',24:'GPSDestBearing',27:'GPSProcessingMethod',28:'GPSAreaInformation',29:'GPSDateStamp',30:'GPSDifferential',31:'GPSHPositioningError'};
const TAGS_1={0x0103:'Compression',0x011A:'XResolution',0x011B:'YResolution',0x0201:'ThumbnailOffset',0x0202:'ThumbnailLength'};
function parseTIFF(u8,start,end){
  end=Math.min(end||u8.length,u8.length);if(start+8>end)return null;
  const le=u8[start]===0x49;if(!le&&u8[start]!==0x4D)return null;
  const r16=o=>le?u16le(u8,o):u16be(u8,o),r32=o=>le?u32le(u8,o):u32be(u8,o);
  if(r16(start+2)!==42)return null;
  const SZ=[0,1,1,2,4,8,1,1,2,4,8,4,8,4];const out={ifd0:{},exif:{},gps:{},interop:{},ifd1:{}};const seen=new Set();
  const val=(type,count,o)=>{
    if(type===2){let b=[];for(let i=0;i<count&&o+i<end;i++){if(u8[o+i]===0)break;b.push(u8[o+i])}return smartStr(new Uint8Array(b)).trim()}
    if(type===7||type===1||type===6)return u8.subarray(o,Math.min(o+count,end));
    const n=SZ[type]||1,arr=[];const lim=Math.min(count,512);
    for(let i=0;i<lim;i++){const p=o+i*n;if(p+n>end)break;let v;
      switch(type){case 3:v=r16(p);break;case 4:case 13:v=r32(p);break;case 5:{const a=r32(p),b=r32(p+4);v=b?a/b:0;break}
        case 8:v=r16(p);if(v>32767)v-=65536;break;case 9:v=r32(p)|0;break;case 10:{const a=r32(p)|0,b=r32(p+4)|0;v=b?a/b:0;break}
        case 11:v=new DataView(u8.buffer,u8.byteOffset+p,4).getFloat32(0,le);break;case 12:v=new DataView(u8.buffer,u8.byteOffset+p,8).getFloat64(0,le);break;default:v=u8[p]}
      arr.push(v)}
    return arr.length===1?arr[0]:arr};
  const ifd=(off,name)=>{off=start+Number(off);if(!(off>=start&&off+2<=end)||seen.has(off))return 0;seen.add(off);
    const cnt=r16(off);if(cnt>2000)return 0;
    for(let i=0;i<cnt;i++){const e=off+2+i*12;if(e+12>end)break;const tag=r16(e),type=r16(e+2),count=r32(e+4);
      if(type<1||type>13)continue;const size=(SZ[type]||1)*count;const vo=size<=4?e+8:start+r32(e+8);if(vo<start||vo>=end)continue;
      try{out[name][tag]=val(type,count,vo)}catch(x){}}
    const no=off+2+cnt*12;return no+4<=end?r32(no):0};
  const next=ifd(r32(start+4),'ifd0');
  if(out.ifd0[0x8769])ifd(out.ifd0[0x8769],'exif');
  if(out.ifd0[0x8825])ifd(out.ifd0[0x8825],'gps');
  if(out.exif[0xA005])ifd(out.exif[0xA005],'interop');
  if(next)ifd(next,'ifd1');
  if(out.ifd1[0x0201]&&out.ifd1[0x0202]){const o=start+out.ifd1[0x0201];if(o<end)out.thumb=u8.slice(o,Math.min(end,o+out.ifd1[0x0202]))}
  return out;
}
const ucs2=b=>{if(!(b instanceof Uint8Array))return String(b);return dec('utf-16le',b).replace(/\u0000+$/,'')};
function fmtExif(name,v){
  if(v instanceof Uint8Array){
    if(/^XP/.test(name))return ucs2(v);
    if(name==='UserComment'){const id=ascii(v,0,8);const b=v.subarray(8);return (id.startsWith('UNICODE')?dec('utf-16le',b):smartStr(b)).replace(/\u0000/g,'').trim()}
    if(/Version$/.test(name))return ascii(v,0,v.length).replace(/\0/g,'');
    if(name==='MakerNote'||name==='PrintIM')return '['+v.length+' bytes]';
    if(v.length<=8)return Array.from(v).join(' ');return '['+v.length+' bytes]';
  }
  if(Array.isArray(v))return v.map(x=>typeof x==='number'?+x.toFixed(6):x).join(', ');
  if(typeof v==='number'){
    if(name==='ExposureTime'&&v>0&&v<1)return '1/'+Math.round(1/v)+' s';
    if(name==='FNumber')return 'f/'+v.toFixed(1);if(name==='FocalLength')return v.toFixed(1)+' mm';
    if(name==='Orientation')return v+' ('+(['','normal','mirror H','180°','mirror V','mirror H + 270°','90° CW','mirror H + 90°','270° CW'][v]||'?')+')';
    if(name==='Flash')return v+' ('+(v&1?'fired':'not fired')+')';
    return String(+v.toFixed(6));
  }
  return String(v);
}
function dms(v){if(Array.isArray(v))return (v[0]||0)+(v[1]||0)/60+(v[2]||0)/3600;return +v}
function applyExif(R,ex,src='EXIF'){
  const groups=[['ifd0','EXIF · IFD0',TAGS_0],['exif','EXIF · Exif',TAGS_E],['gps','EXIF · GPS',TAGS_G],['ifd1','EXIF · '+t('g.thumb'),TAGS_1],['interop','EXIF · Interop',{1:'InteropIndex',2:'InteropVersion'}]];
  for(const [k,g,T] of groups)for(const tag in ex[k]){const tg=+tag;if(tg===0x8769||tg===0x8825||tg===0xA005)continue;const name=T[tg]||('Tag 0x'+tg.toString(16).padStart(4,'0'));put(R,g,name,fmtExif(name,ex[k][tag]))}
  const I=ex.ifd0,E=ex.exif,G=ex.gps;const s=x=>x instanceof Uint8Array?fmtExif('XP',x):(x==null?'':String(x));
  const make=s(I[0x010F]),model=s(I[0x0110]);
  if(make||model)addId(R,'device',(model.toLowerCase().startsWith(make.toLowerCase())?model:(make+' '+model)).trim(),src);
  if(I[0x0131]){addId(R,'software',s(I[0x0131]),src);checkSw(R,s(I[0x0131]),src)}
  if(I[0x013C])addId(R,'host',s(I[0x013C]),src);
  if(I[0x013B])addId(R,'author',s(I[0x013B]),src);
  if(I[0x9C9D])addId(R,'author',fmtExif('XPAuthor',I[0x9C9D]),src);
  const own=E[0xA430]||I[0xA430];if(own)addId(R,'owner',s(own),src);
  if(I[0x8298])addId(R,'owner',s(I[0x8298]),src+' Copyright');
  const ser=E[0xA431]||I[0xA431];if(ser)addId(R,'serial',s(ser),src+' BodySerialNumber');
  if(E[0xA435])addId(R,'serial',s(E[0xA435]),src+' LensSerialNumber');
  if(E[0xA434])put(R,'EXIF · Exif','Lens',s(E[0xA433]||'')+' '+s(E[0xA434]));
  if(E[0xA420])addId(R,'uid',s(E[0xA420]),src+' ImageUniqueID');
  const dO=parseExifDate(s(E[0x9003]),E[0x9011],E[0x9291]),dD=parseExifDate(s(E[0x9004]),E[0x9012],E[0x9292]),dM=parseExifDate(s(I[0x0132]),E[0x9010],E[0x9290]);
  addEv(R,'capture',dO,'e.captured',src+' DateTimeOriginal');
  addEv(R,'capture',dD,'e.digitized',src+' DateTimeDigitized');
  addEv(R,'modify',dM,'e.modified',src+' DateTime (IFD0)');
  if(dO&&dM&&Math.abs(dM.ms-dO.ms)>2000)addF(R,'med','exif_mod_diff',{a:fmtDate(dO.ms,{noTz:dO.floating}),b:fmtDate(dM.ms,{noTz:dM.floating})});
  checkOrder(R,dO,dM,'EXIF');
  if(G[2]&&G[4]){const lat=dms(G[2])*(String(G[1]).toUpperCase()==='S'?-1:1),lon=dms(G[4])*(String(G[3]).toUpperCase()==='W'?-1:1);
    const ar=G[5] instanceof Uint8Array?G[5][0]:G[5];const alt=G[6]!=null?(+G[6])*(ar===1?-1:1):undefined;
    let gts=null;if(G[29]&&G[7]){const ds=String(G[29]).match(/(\d{4}):(\d{2}):(\d{2})/);const tm=Array.isArray(G[7])?G[7]:[G[7],0,0];if(ds)gts=Date.UTC(+ds[1],+ds[2]-1,+ds[3],tm[0]|0,tm[1]|0,Math.floor(tm[2]||0))}
    addLoc(R,lat,lon,src+' GPS',{alt,ts:gts||(dO&&dO.ms)});
    if(gts)addEv(R,'gps',{ms:gts,floating:false},'e.gps_time',src+' GPSDateStamp/GPSTimeStamp');
    addF(R,'info','gps',{lat:lat.toFixed(6),lon:lon.toFixed(6)});
  }
  const dimX=E[0xA002],dimY=E[0xA003];if(dimX&&dimY)R.exifDims={w:+dimX,h:+dimY};
  if(E[0x9286]){const c=fmtExif('UserComment',E[0x9286]);if(c&&/\w/.test(c))checkSw(R,c,src)}
}
/* ---------- XMP ---------- */
function parseXMP(str){
  const out={props:{},hist:[]};
  const addp=(k,v)=>{v=String(v).trim();if(!v)return;out.props[k]=out.props[k]?(out.props[k].split('; ').includes(v)?out.props[k]:out.props[k]+'; '+v):v};
  let i=str.indexOf('<x:xmpmeta');if(i<0)i=str.indexOf('<rdf:RDF');if(i<0)return out;
  let j=str.indexOf('</x:xmpmeta>',i);j=j<0?str.indexOf('</rdf:RDF>',i)+10:j+12;if(j<i)j=str.length;
  const xml=str.slice(i,j);
  if(typeof DOMParser!=='undefined'){
    let doc=null;try{doc=new DOMParser().parseFromString(xml,'application/xml');if(doc.getElementsByTagName('parsererror').length)doc=null}catch(e){doc=null}
    if(doc){
      const walk=(el)=>{
        const tag=el.tagName;
        const isEvt=tag==='rdf:li'&&(Array.from(el.attributes).some(a=>a.name.startsWith('stEvt:'))||el.querySelector&&Array.from(el.children).some(c=>c.tagName.startsWith('stEvt:')));
        if(isEvt){const h={};for(const a of el.attributes)if(a.name.startsWith('stEvt:'))h[a.name.slice(6)]=a.value;for(const c of el.children)if(c.tagName.startsWith('stEvt:'))h[c.tagName.slice(6)]=c.textContent.trim();out.hist.push(h);return}
        for(const a of el.attributes){const n=a.name;if(n.startsWith('xmlns')||n.startsWith('rdf:')||n==='xml:lang'||n==='x:xmptk'&&false)continue;if(n.includes(':'))addp(n,a.value)}
        const kids=Array.from(el.children);
        if(!kids.length){const txt=el.textContent;if(txt&&txt.trim()){let name=tag,p=el;while(name.startsWith('rdf:')&&p.parentElement){p=p.parentElement;name=p.tagName}if(!name.startsWith('rdf:')&&!name.startsWith('x:'))addp(name,txt)}}
        kids.forEach(walk)};
      walk(doc.documentElement);return out;
    }
  }
  // regex fallback
  const attrRe=/\s([A-Za-z][\w\-]*:[\w\-]+)="([^"]*)"/g;let m;
  while((m=attrRe.exec(xml))){if(/^(xmlns|rdf|xml):/.test(m[1]))continue;if(m[1].startsWith('stEvt:'))continue;addp(m[1],m[2])}
  const elRe=/<([A-Za-z][\w\-]*:[\w\-]+)(?:\s[^>]*)?>([^<]+)<\/\1>/g;
  while((m=elRe.exec(xml))){if(m[1].startsWith('rdf:'))continue;addp(m[1],m[2])}
  const liRe=/<([A-Za-z][\w\-]*:[\w\-]+)>\s*<rdf:(?:Seq|Bag|Alt)>([\s\S]*?)<\/rdf:(?:Seq|Bag|Alt)>/g;
  while((m=liRe.exec(xml))){(m[2].match(/<rdf:li[^>]*>([^<]*)<\/rdf:li>/g)||[]).forEach(x=>addp(m[1],x.replace(/<[^>]+>/g,'')))}
  const evRe=/<rdf:li[^>]*stEvt:action="([^"]*)"[^>]*>/g;while((m=evRe.exec(xml))){const h={};m[0].replace(/stEvt:(\w+)="([^"]*)"/g,(x,k,v)=>h[k]=v);out.hist.push(h)}
  return out;
}
function xmpGPS(s){const m=String(s).match(/^(\d+),(\d+(?:\.\d+)?)(?:,(\d+(?:\.\d+)?))?([NSEW])$/i);if(!m)return parseFloat(s);let v=+m[1]+(+m[2])/60+(+m[3]||0)/3600;return /[SW]/i.test(m[4])?-v:v}
function applyXMP(R,str,src='XMP'){
  const x=parseXMP(str);const P=x.props;const keys=Object.keys(P);if(!keys.length&&!x.hist.length)return;
  R.xmp++;const g=R.xmp>1?'XMP #'+R.xmp:'XMP';
  keys.slice(0,400).forEach(k=>put(R,g,k,P[k].length>800?P[k].slice(0,800)+'…':P[k]));
  const gp=k=>P[k];
  ['dc:creator','xmpRights:Owner','photoshop:AuthorsPosition'].forEach(k=>gp(k)&&gp(k).split('; ').forEach(v=>addId(R,k==='dc:creator'?'author':'owner',v,src+' '+k)));
  ['xmp:CreatorTool','pdf:Producer'].forEach(k=>{if(gp(k)){addId(R,'software',gp(k),src+' '+k);checkSw(R,gp(k),src)}});
  if(gp('tiff:Make')||gp('tiff:Model'))addId(R,'device',((gp('tiff:Make')||'')+' '+(gp('tiff:Model')||'')).trim(),src);
  ['aux:SerialNumber','exifEX:BodySerialNumber','aux:LensSerialNumber'].forEach(k=>gp(k)&&addId(R,'serial',gp(k),src+' '+k));
  ['Iptc4xmpCore:CiEmailWork','Iptc4xmpCore:CreatorContactInfo'].forEach(k=>gp(k)&&/@/.test(gp(k))&&addId(R,'email',gp(k),src));
  if(gp('exifEX:CameraOwnerName'))addId(R,'owner',gp('exifEX:CameraOwnerName'),src);
  const c=parseAnyDate(gp('xmp:CreateDate')),m=parseAnyDate(gp('xmp:ModifyDate'));
  addEv(R,'create',c,'e.created',src+' xmp:CreateDate');addEv(R,'modify',m,'e.modified',src+' xmp:ModifyDate');
  addEv(R,'meta',parseAnyDate(gp('xmp:MetadataDate')),'e.meta_date',src+' xmp:MetadataDate');
  addEv(R,'capture',parseAnyDate(gp('photoshop:DateCreated')||gp('exif:DateTimeOriginal')),'e.captured',src+' photoshop:DateCreated');
  checkOrder(R,c,m,'XMP');
  if(gp('exif:GPSLatitude')&&gp('exif:GPSLongitude'))addLoc(R,xmpGPS(gp('exif:GPSLatitude')),xmpGPS(gp('exif:GPSLongitude')),src+' exif:GPS');
  if(keys.some(k=>k.startsWith('crs:')&&!/RawFileName|Version|ProcessVersion|HasSettings|AlreadyApplied/.test(k)))addF(R,'med','edit_sw',{sw:'Adobe Camera Raw / Lightroom (crs:*)'});
  if(keys.some(k=>/photoshop:History|photoshop:DocumentAncestors/.test(k)))R.flags.adobe=true;
  const dst=gp('Iptc4xmpExt:DigitalSourceType')||gp('Iptc4xmpCore:DigitalSourceType')||'';
  if(/trainedAlgorithmicMedia|compositeSynthetic|algorithmicMedia/i.test(dst))addF(R,'high','ai_gen',{hint:dst.split('/').pop()});
  if(keys.some(k=>/^c2pa|jumbf/i.test(k)))addF(R,'info','c2pa',{});
  if(gp('xmpMM:DocumentID')&&gp('xmpMM:OriginalDocumentID')&&gp('xmpMM:DocumentID')!==gp('xmpMM:OriginalDocumentID'))put(R,g,t('g.derived'),'OriginalDocumentID ≠ DocumentID');
  if(x.hist.length){
    x.hist.forEach((h,i)=>{put(R,g+' · '+t('g.history'),(i+1)+'. '+(h.action||'?'),[h.when,h.softwareAgent,h.changed,h.parameters].filter(Boolean).join(' · '));
      if(h.softwareAgent)checkSw(R,h.softwareAgent,src);
      addEv(R,'modify',parseAnyDate(h.when),'e.hist',src+' xmpMM:History',{lp:{action:h.action||'?'},detail:[h.softwareAgent,h.changed,h.parameters].filter(Boolean).join(' · ')})});
    if(x.hist.some(h=>/saved|derived|converted|edited|produced|cropped|filtered/i.test(h.action||'')))addF(R,'med','xmp_hist',{n:x.hist.length});
  }
}
function scanXMP(u8,R){ // generic packet scan
  let p=0,n=0;while(n<4){const i=indexOfBytes(u8,'<x:xmpmeta',p);if(i<0)break;const j=indexOfBytes(u8,'</x:xmpmeta>',i);if(j<0)break;applyXMP(R,smartStr(u8.subarray(i,j+12)));p=j+12;n++}
}
function scanExif(u8,R){ // generic Exif scan (HEIC, MP4, etc.)
  let p=0,n=0;while(n<3){const i=indexOfBytes(u8,'Exif\0\0',p,Math.min(u8.length,64e6));if(i<0)break;const ex=parseTIFF(u8,i+6,u8.length);if(ex&&Object.keys(ex.ifd0).length){applyExif(R,ex,'EXIF');if(ex.thumb&&!R.thumb)R.thumb=ex.thumb;n++}p=i+6}
}
/* ---------- IPTC / Photoshop IRB / ICC ---------- */
const IPTC2={5:'ObjectName',7:'EditStatus',10:'Urgency',15:'Category',20:'SupplementalCategories',25:'Keywords',40:'SpecialInstructions',55:'DateCreated',60:'TimeCreated',62:'DigitalCreationDate',63:'DigitalCreationTime',65:'OriginatingProgram',70:'ProgramVersion',80:'By-line',85:'By-lineTitle',90:'City',92:'Sub-location',95:'Province-State',100:'Country-Code',101:'Country',103:'OriginalTransmissionReference',105:'Headline',110:'Credit',115:'Source',116:'CopyrightNotice',118:'Contact',120:'Caption-Abstract',122:'Writer-Editor'};
function parseIPTC(u8,s,e,R){
  let p=s;const v={};
  while(p+5<=e){if(u8[p]!==0x1C){p++;continue}const rec=u8[p+1],ds=u8[p+2];let len=u16be(u8,p+3);p+=5;if(len&0x8000)break;
    const val=smartStr(u8.subarray(p,Math.min(p+len,e))).trim();p+=len;
    if(rec===2&&IPTC2[ds]){put(R,'IPTC',IPTC2[ds],val);v[ds]=val}}
  if(v[80])addId(R,'author',v[80],'IPTC By-line');if(v[122])addId(R,'author',v[122],'IPTC Writer');if(v[116])addId(R,'owner',v[116],'IPTC Copyright');
  if(v[65])checkSw(R,v[65],'IPTC');
  const mk=(d,tm)=>{if(!d)return null;const m=d.match(/(\d{4})(\d{2})(\d{2})/);if(!m)return null;const x=(tm||'').match(/(\d{2})(\d{2})(\d{2})([+-]\d{4})?/);
    return parseExifDate(`${m[1]}:${m[2]}:${m[3]} ${x?x[1]+':'+x[2]+':'+x[3]:'00:00:00'}`,x&&x[4]?x[4].slice(0,3)+':'+x[4].slice(3):null)};
  addEv(R,'capture',mk(v[55],v[60]),'e.captured','IPTC DateCreated');addEv(R,'create',mk(v[62],v[63]),'e.digitized','IPTC DigitalCreationDate');
}
function parse8BIM(u8,s,e,R){
  let p=s;const ids=[];
  while(p+12<=e&&ascii(u8,p,4)==='8BIM'){const id=u16be(u8,p+4);let nl=u8[p+6];let q=p+7+nl;if((nl+1)%2)q++;const sz=u32be(u8,q);const d=q+4;ids.push('0x'+id.toString(16));
    if(id===0x0404)parseIPTC(u8,d,Math.min(e,d+sz),R);
    if(id===0x0424)applyXMP(R,smartStr(u8.subarray(d,Math.min(e,d+sz))),'XMP (Photoshop)');
    p=d+sz+(sz%2)}
  put(R,'Photoshop IRB',t('g.resources'),ids.join(' '));
}
function parseICC(u8,s,e,R){
  if(e-s<132)return;const g='ICC';
  put(R,g,'CMM',ascii(u8,s+4,4).trim());put(R,g,'Version',u8[s+8]+'.'+(u8[s+9]>>4));put(R,g,'Class',ascii(u8,s+12,4));put(R,g,'Color space',ascii(u8,s+16,4).trim());
  const y=u16be(u8,s+24);if(y>1980)put(R,g,'Date',`${y}-${pad(u16be(u8,s+26))}-${pad(u16be(u8,s+28))} ${pad(u16be(u8,s+30))}:${pad(u16be(u8,s+32))}`);
  put(R,g,'Platform',ascii(u8,s+40,4).replace(/\0/g,''));put(R,g,'Manufacturer',ascii(u8,s+48,4).replace(/\0/g,''));put(R,g,'Creator',ascii(u8,s+80,4).replace(/\0/g,''));
  const n=u32be(u8,s+128);for(let i=0;i<Math.min(n,64);i++){const o=s+132+i*12;if(o+12>e)break;const sig=ascii(u8,o,4),off=s+u32be(u8,o+4),sz=u32be(u8,o+8);
    if((sig==='desc'||sig==='cprt')&&off+12<e){const ty=ascii(u8,off,4);let v='';
      if(ty==='desc')v=cstr(u8,off+12,Math.min(sz,200));else if(ty==='mluc'){const lo=off+u32be(u8,off+20),ln=u32be(u8,off+16);v=dec('utf-16be',u8.subarray(lo,Math.min(lo+ln,e)))}else if(ty==='text')v=cstr(u8,off+8,200);
      put(R,g,sig==='desc'?'Description':'Copyright',v.trim())}}
}
/* ---------- JPEG ---------- */
const STD_LUM=[16,11,10,16,24,40,51,61,12,12,14,19,26,58,60,55,14,13,16,24,40,57,69,56,14,17,22,29,51,87,80,62,18,22,37,56,68,109,103,77,24,35,55,64,81,104,113,92,49,64,78,87,103,121,120,101,72,92,95,98,112,100,103,99];
function jpegQuality(q){
  if(!q||q.length<64)return null;const sq=q.reduce((a,b)=>a+b,0),ss=STD_LUM.reduce((a,b)=>a+b,0);const S=sq*100/ss;
  let Q=S<=100?(200-S)/2:5000/S;Q=Math.round(clamp(Q,1,100));
  const sorted=[...q].sort((a,b)=>a-b),stdS=[...STD_LUM].sort((a,b)=>a-b);
  let std=false;for(let qq=Math.max(1,Q-2);qq<=Math.min(100,Q+2)&&!std;qq++){const sc=qq<50?5000/qq:200-2*qq;const exp=stdS.map(v=>clamp(Math.floor((v*sc+50)/100),1,255));std=exp.every((v,i)=>v===sorted[i])}
  return {q:Q,std};
}
const JM={0xC0:'SOF0',0xC1:'SOF1',0xC2:'SOF2',0xC3:'SOF3',0xC4:'DHT',0xDB:'DQT',0xDD:'DRI',0xDA:'SOS',0xFE:'COM',0xEB:'APP11'};
async function pJPEG(u8,R){
  const N=u8.length;let o=2,eoi=-1;const segs=['SOI'];let sos=0;
  while(o<N-1){
    if(u8[o]!==0xFF){put(R,'JPEG',t('g.structwarn'),'offset '+o);break}
    const m=u8[o+1];if(m===0xFF){o++;continue}
    if(m===0xD8||m===0x01||(m>=0xD0&&m<=0xD7)){o+=2;continue}
    if(m===0xD9){eoi=o;segs.push('EOI');break}
    const L=u16be(u8,o+2),s=o+4,e=Math.min(N,o+2+L);
    const nm=JM[m]||(m>=0xE0&&m<=0xEF?'APP'+(m-0xE0):'0x'+m.toString(16));
    if(segs[segs.length-1]!==nm||!/SOS|DHT/.test(nm))segs.push(nm);
    if(m===0xE1){
      if(ascii(u8,s,6)==='Exif\0\0'){const ex=parseTIFF(u8,s+6,e);if(ex){applyExif(R,ex,'EXIF');if(ex.thumb)R.thumb=ex.thumb}}
      else if(ascii(u8,s,29)==='http://ns.adobe.com/xap/1.0/\0')applyXMP(R,smartStr(u8.subarray(s+29,e)));
      else if(ascii(u8,s,35).startsWith('http://ns.adobe.com/xmp/extension/'))put(R,'JPEG','Extended XMP','yes');
    }else if(m===0xE0){const id=cstr(u8,s,5);if(id==='JFIF'){put(R,'JPEG','JFIF',u8[s+5]+'.'+pad(u8[s+6]));put(R,'JPEG',t('g.density'),u16be(u8,s+8)+'×'+u16be(u8,s+10)+' ('+['aspect','dpi','dpcm'][u8[s+7]]+')')}else if(id)put(R,'JPEG','APP0',id)}
    else if(m===0xE2){if(ascii(u8,s,12)==='ICC_PROFILE\0'&&u8[s+12]===1)parseICC(u8,s+14,e,R);else if(ascii(u8,s,4)==='MPF\0')put(R,'JPEG','MPF','Multi-Picture Format')}
    else if(m===0xED){if(ascii(u8,s,14)==='Photoshop 3.0\0'){R.flags.adobe=true;parse8BIM(u8,s+14,e,R)}}
    else if(m===0xEE){if(ascii(u8,s,5)==='Adobe'){R.flags.adobe=true;put(R,'JPEG','Adobe APP14','DCT '+u16be(u8,s+5)+', transform '+u8[s+11])}}
    else if(m===0xEB){if(indexOfBytes(u8,'c2pa',s,e)>=0||indexOfBytes(u8,'jumb',s,e)>=0)addF(R,'info','c2pa',{})}
    else if(m===0xFE){const c=smartStr(u8.subarray(s,e)).trim();put(R,'JPEG',t('g.comment'),c);checkSw(R,c,'JPEG COM')}
    else if(m===0xDB){let p=s;while(p<e){const pq=u8[p]>>4,tq=u8[p]&15;p++;const tb=[];for(let i=0;i<64;i++)tb.push(pq?u16be(u8,p+i*2):u8[p+i]);p+=pq?128:64;(R.qt=R.qt||[])[tq]=tb}}
    else if(m>=0xC0&&m<=0xCF&&m!==0xC4&&m!==0xC8&&m!==0xCC){
      const h=u16be(u8,s+1),w=u16be(u8,s+3),nc=u8[s+5];R.dims={w,h};put(R,'JPEG',t('g.dims'),w+' × '+h+' px');put(R,'JPEG',t('g.encoding'),(m===0xC2?'Progressive':m===0xC0?'Baseline':nm)+', '+u8[s]+' bit, '+nc+' comp.');
      if(nc>=3){const hv=u8[s+7];put(R,'JPEG','Chroma subsampling',(hv>>4)+'x'+(hv&15)+' → '+((hv>>4)===2&&(hv&15)===2?'4:2:0':(hv>>4)===2?'4:2:2':'4:4:4'))}
    }
    o=e;
    if(m===0xDA){sos++;while(o<N-1){if(u8[o]===0xFF){const x=u8[o+1];if(x===0||(x>=0xD0&&x<=0xD7)){o+=2;continue}if(x===0xFF){o++;continue}break}o++}}
  }
  put(R,'JPEG',t('g.segments'),segs.join(' '));if(sos>1)put(R,'JPEG','Scans',sos);
  if(eoi>0){const tr=N-(eoi+2);if(tr>32){const sub=u8.subarray(eoi+2,Math.min(N,eoi+2+200000));let info='';
    if(indexOfBytes(sub,'ftyp')>=0)info='MP4 (motion photo?)';else if(indexOfBytes(sub,'SEF')>=0)info='Samsung SEF trailer';else if(indexOfBytes(sub,[0xFF,0xD8,0xFF])>=0)info='JPEG';else if(indexOfBytes(sub,'PK\x03\x04')>=0)info='ZIP';else if(indexOfBytes(sub,'%PDF')>=0)info='PDF';
    addF(R,'med','trailing',{bytes:fmtSize(tr),info:info||'?'})}}
  else put(R,'JPEG',t('g.structwarn'),'EOI not found (truncated?)');
  if(R.qt&&R.qt[0]){const q=jpegQuality(R.qt[0]);if(q){put(R,'JPEG',t('g.quality'),q.q+'% ('+(q.std?'IJG/libjpeg standard tables':'custom tables')+')');addF(R,'info','jpeg_q',{q:q.q,tables:q.std?'IJG':'custom'});R.jq=q}}
  if(R.flags.adobe)addF(R,'low','adobe_marks',{});
}
/* ---------- PNG / GIF / WebP / BMP ---------- */
async function pPNG(u8,R){
  const N=u8.length;let o=8,bad=0,iend=-1;const order=[];
  while(o+12<=N){const len=u32be(u8,o),type=ascii(u8,o+4,4),d=o+8,e=d+len;if(e+4>N){put(R,'PNG',t('g.structwarn'),'truncated chunk '+type);break}
    if(order[order.length-1]!==type)order.push(type);
    if(len<5e6&&crc32(u8.subarray(o+4,e))!==u32be(u8,e))bad++;
    if(type==='IHDR'){const w=u32be(u8,d),h=u32be(u8,d+4);R.dims={w,h};put(R,'PNG',t('g.dims'),w+' × '+h+' px');put(R,'PNG','Bit depth / color type',u8[d+8]+' / '+u8[d+9]+(u8[d+12]?' (interlaced)':''))}
    else if(type==='tEXt'||type==='zTXt'||type==='iTXt'){
      let z=u8.indexOf(0,d);if(z<0||z>e)z=e;const k=latin1(u8.subarray(d,z));let v='';
      try{if(type==='tEXt')v=latin1(u8.subarray(z+1,e));else if(type==='zTXt')v=latin1(await inflate(u8.subarray(z+2,e)));
        else{const cf=u8[z+1];let p=z+3;p=u8.indexOf(0,p)+1;p=u8.indexOf(0,p)+1;const raw=u8.subarray(p,e);v=utf8(cf?await inflate(raw):raw)}}catch(x){v='[?]'}
      if(k==='XML:com.adobe.xmp')applyXMP(R,v);else{put(R,'PNG text',k,v);
        if(/^author$/i.test(k))addId(R,'author',v,'PNG '+k);if(/^software$/i.test(k)){addId(R,'software',v,'PNG Software');checkSw(R,v,'PNG')}
        if(/^creation time$/i.test(k))addEv(R,'create',parseAnyDate(v),'e.created','PNG Creation Time');
        if(/^(parameters|prompt|workflow|dream|sd-metadata|invokeai)/i.test(k))addF(R,'high','ai_gen',{hint:'PNG "'+k+'"'});
        if(/^comment|description$/i.test(k))checkSw(R,v,'PNG')}}
    else if(type==='tIME'){addEv(R,'modify',{ms:Date.UTC(u16be(u8,d),u8[d+2]-1,u8[d+3],u8[d+4],u8[d+5],u8[d+6]),floating:false},'e.png_time','PNG tIME')}
    else if(type==='eXIf'){const ex=parseTIFF(u8,d,e);if(ex)applyExif(R,ex,'EXIF (eXIf)')}
    else if(type==='pHYs'){put(R,'PNG','pHYs',u32be(u8,d)+' × '+u32be(u8,d+4)+(u8[d+8]?' px/m':''))}
    else if(type==='iCCP'){put(R,'PNG','ICC profile',cstr(u8,d,80))}
    else if(type==='acTL'){put(R,'PNG','APNG frames',u32be(u8,d))}
    else if(type==='caBX')addF(R,'info','c2pa',{});
    o=e+4;if(type==='IEND'){iend=o;break}}
  put(R,'PNG',t('g.chunks'),order.join(' '));
  if(bad)addF(R,'med','crc_err',{n:bad});
  if(iend>0&&N-iend>16)addF(R,'med','trailing',{bytes:fmtSize(N-iend),info:'PNG'});
}
function pGIF(u8,R){
  put(R,'GIF','Version',ascii(u8,0,6));const w=u16le(u8,6),h=u16le(u8,8);R.dims={w,h};put(R,'GIF',t('g.dims'),w+' × '+h+' px');
  let p=13;if(u8[10]&0x80)p+=3*(1<<((u8[10]&7)+1));let frames=0;const N=u8.length;
  const sub=q=>{let out=[];while(q<N&&u8[q]){out.push(u8.subarray(q+1,q+1+u8[q]));q+=u8[q]+1}return [q+1,out]};
  while(p<N){const b=u8[p];
    if(b===0x2C){frames++;const f=u8[p+9];p+=10;if(f&0x80)p+=3*(1<<((f&7)+1));p++;[p]=sub(p)}
    else if(b===0x21){const lbl=u8[p+1];let parts;[p,parts]=sub(p+2);
      if(lbl===0xFE)put(R,'GIF',t('g.comment'),latin1(new Uint8Array(parts.flatMap(x=>Array.from(x)))));
      if(lbl===0xFF&&parts[0]){const app=ascii(parts[0],0,11);put(R,'GIF','Application',app);if(app==='XMP DataXMP')scanXMP(u8,R)}}
    else if(b===0x3B){p++;break}else break}
  put(R,'GIF','Frames',frames);if(N-p>16)addF(R,'med','trailing',{bytes:fmtSize(N-p),info:'GIF'});
}
function pWebP(u8,R){
  let p=12;const N=Math.min(u8.length,8+u32le(u8,4));const list=[];
  while(p+8<=N){const id=ascii(u8,p,4),sz=u32le(u8,p+4),d=p+8;list.push(id.trim());
    if(id==='VP8X'){const f=u8[d];put(R,'WebP','Flags',[f&32?'ICC':'',f&16?'alpha':'',f&8?'EXIF':'',f&4?'XMP':'',f&2?'animation':''].filter(Boolean).join(', '));R.dims={w:1+(u8[d+4]|(u8[d+5]<<8)|(u8[d+6]<<16)),h:1+(u8[d+7]|(u8[d+8]<<8)|(u8[d+9]<<16))}}
    if(id==='VP8 '&&!R.dims)R.dims={w:u16le(u8,d+6)&0x3fff,h:u16le(u8,d+8)&0x3fff};
    if(id==='VP8L'&&!R.dims){const b=u32le(u8,d+1);R.dims={w:(b&0x3fff)+1,h:((b>>14)&0x3fff)+1}}
    if(id==='EXIF'){let s=d;if(ascii(u8,d,6)==='Exif\0\0')s+=6;const ex=parseTIFF(u8,s,d+sz);if(ex)applyExif(R,ex)}
    if(id==='XMP ')applyXMP(R,smartStr(u8.subarray(d,d+sz)));
    p=d+sz+(sz&1)}
  put(R,'WebP',t('g.chunks'),list.join(' '));if(R.dims)put(R,'WebP',t('g.dims'),R.dims.w+' × '+R.dims.h+' px');
  if(u8.length-N>16)addF(R,'med','trailing',{bytes:fmtSize(u8.length-N),info:'WebP'});
}
function pBMP(u8,R){const w=u32le(u8,18),h=Math.abs(u32le(u8,22)|0);R.dims={w,h};put(R,'BMP',t('g.dims'),w+' × '+h+' px');put(R,'BMP','Bits per pixel',u16le(u8,28));put(R,'BMP','DIB header',u32le(u8,14)+' bytes')}
/* ---------- PDF ---------- */
function pdfStr(t2,i){
  if(t2[i]==='('){let depth=1,o='',j=i+1;
    while(j<t2.length&&depth>0){const c=t2[j];
      if(c==='\\'){const n=t2[j+1];const map={n:'\n',r:'\r',t:'\t',b:'\b',f:'\f','(':'(',')':')','\\':'\\'};
        if(map[n]!==undefined){o+=map[n];j+=2;continue}
        if(/[0-7]/.test(n)){let oc=n;let k=j+2;while(k<j+4&&/[0-7]/.test(t2[k]))oc+=t2[k++];o+=String.fromCharCode(parseInt(oc,8)&255);j=k;continue}
        if(n==='\r'||n==='\n'){j+=2;if(n==='\r'&&t2[j]==='\n')j++;continue}j+=1;continue}
      if(c==='(')depth++;else if(c===')'){depth--;if(!depth)break}
      o+=c;j++}
    return pdfDecode(o)}
  if(t2[i]==='<'){const j=t2.indexOf('>',i);if(j<0)return null;const h=t2.slice(i+1,j).replace(/[^0-9a-f]/gi,'');let o='';for(let k=0;k<h.length;k+=2)o+=String.fromCharCode(parseInt(h.substr(k,2).padEnd(2,'0'),16));return pdfDecode(o)}
  return null;
}
function pdfDecode(s){
  const b=new Uint8Array(s.length);for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i)&255;
  if(b[0]===0xFE&&b[1]===0xFF)return dec('utf-16be',b.subarray(2)).replace(/\u001b..\u001b/g,'');
  if(b[0]===0xEF&&b[1]===0xBB&&b[2]===0xBF)return utf8(b.subarray(3));
  return s.replace(/[\x00-\x08]/g,'');
}
function derNames(b){ // X.509 names from PKCS#7 blob
  const out={names:[],emails:[],signTime:null};const OIDS={3:'CN',10:'O',11:'OU',6:'C',5:'serialNumber',7:'L',8:'ST'};
  for(let i=0;i<b.length-8;i++){
    if(b[i]===0x06&&b[i+1]===3&&b[i+2]===0x55&&b[i+3]===4&&OIDS[b[i+4]]){const tg=b[i+5];let L=b[i+6],o=i+7;if(L===0x81){L=b[i+7];o++}
      if([0x0C,0x13,0x16,0x14,0x1E].includes(tg)&&L<200){const v=tg===0x1E?dec('utf-16be',b.subarray(o,o+L)):utf8(b.subarray(o,o+L));const s=OIDS[b[i+4]]+'='+v;if(!out.names.includes(s))out.names.push(s)}}
    if(b[i]===0x06&&b[i+1]===9&&b[i+2]===0x2A&&b[i+3]===0x86&&b[i+4]===0x48&&b[i+5]===0x86&&b[i+6]===0xF7&&b[i+7]===0x0D&&b[i+8]===1&&b[i+9]===9){
      if(b[i+10]===1){const tg=b[i+11];let L=b[i+12];if(tg===0x16&&L<120){const v=ascii(b,i+13,L);if(!out.emails.includes(v))out.emails.push(v)}}
      if(b[i+10]===5){let q=i+11;if(b[q]===0x31){q+=2;const tg=b[q],L=b[q+1];if(tg===0x17||tg===0x18){const s=ascii(b,q+2,L);const m=s.match(/^(\d{2,4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?/);if(m){let y=+m[1];if(m[1].length===2)y+=y<50?2000:1900;out.signTime=Date.UTC(y,+m[2]-1,+m[3],+m[4],+m[5],+m[6]||0)}}}}
    }
  }
  return out;
}
async function pPDF(u8,R){
  const N=u8.length;const s=latin1(u8);const g='PDF';
  const ver=(s.slice(0,1100).match(/%PDF-(\d\.\d)/)||[])[1];put(R,g,'Version',ver);
  const eofs=(s.match(/%%EOF/g)||[]).length,lin=/\/Linearized/.test(s.slice(0,2048));
  const revs=Math.max(1,eofs-(lin?1:0));put(R,g,t('g.revisions'),revs+(lin?' (linearized)':''));
  if(revs>1)addF(R,'med','pdf_incr',{n:revs-1});
  // object map (plain + object streams)
  const objs=[];const ore=/(\d+)\s+(\d+)\s+obj\b/g;let m;
  while((m=ore.exec(s))){const st=m.index+m[0].length;let en=s.indexOf('endobj',st);if(en<0)en=Math.min(s.length,st+200000);
    let body=s.slice(st,en);const si=body.indexOf('stream');if(si>=0&&body.slice(si-3,si)!=='end')body=body.slice(0,si+6);
    objs.push({n:+m[1],g:+m[2],off:m.index,body,st});ore.lastIndex=st}
  put(R,g,t('g.objects'),objs.length);
  const texts=[];let ndec=0,tot=0;
  for(const o of objs){if(ndec>500||tot>80e6)break;const d=o.body;const isO=/\/Type\s*\/ObjStm/.test(d),isM=/\/Type\s*\/Metadata/.test(d);if(!isO&&!isM)continue;
    let a=s.indexOf('stream',o.st);if(a<0)continue;a+=6;if(s[a]==='\r')a++;if(s[a]==='\n')a++;const b=s.indexOf('endstream',a);if(b<0)continue;
    let data=u8.subarray(a,b);
    if(/\/FlateDecode/.test(d)){try{data=await inflate(data)}catch(x){continue}}else if(/\/Filter/.test(d))continue;
    ndec++;tot+=data.length;const txt=latin1(data);
    if(isM){texts.push(txt);if(txt.includes('<x:xmpmeta')||txt.includes('<rdf:RDF'))applyXMP(R,smartStr(data),'XMP (PDF)')}
    if(isO){const n=+(d.match(/\/N\s+(\d+)/)||[])[1],first=+(d.match(/\/First\s+(\d+)/)||[])[1];if(!n||isNaN(first))continue;
      const hdr=txt.slice(0,first).trim().split(/\s+/).map(Number);
      for(let i=0;i<n;i++){const on=hdr[i*2],oo=hdr[i*2+1],nx=i+1<n?hdr[i*2+3]:txt.length-first;objs.push({n:on,g:0,off:o.off+0.5,body:txt.slice(first+oo,first+nx),st:-1,inStm:true})}}}
  const all=s.length<120e6?s+texts.join('\n')+objs.filter(o=>o.inStm).map(o=>o.body).join('\n'):s;
  // Info dictionaries
  const infoRefs=[...all.matchAll(/\/Info\s+(\d+)\s+(\d+)\s+R/g)].map(x=>+x[1]);
  const infoObjs=objs.filter(o=>infoRefs.includes(o.n)).sort((a,b)=>a.off-b.off);
  const keys=['Title','Author','Subject','Keywords','Creator','Producer','CreationDate','ModDate','Trapped'];
  const hist={};keys.forEach(k=>hist[k]=[]);
  const readKeys=(txt)=>{const re=/\/(Title|Author|Subject|Keywords|Creator|Producer|CreationDate|ModDate)\s*(\(|<(?!<))/g;let x;while((x=re.exec(txt))){const v=pdfStr(txt,x.index+x[0].length-1);if(v!=null&&v.trim()&&!hist[x[1]].includes(v.trim()))hist[x[1]].push(v.trim())}};
  if(infoObjs.length)infoObjs.forEach(o=>readKeys(o.body));else{const re=/\/(Producer|Creator|CreationDate|ModDate|Author)\s*(\(|<(?!<))/g;let x;while((x=re.exec(all))){const v=pdfStr(all,x.index+x[0].length-1);if(v&&v.trim()&&!hist[x[1]].includes(v.trim()))hist[x[1]].push(v.trim())}}
  keys.forEach(k=>{const h=hist[k];if(!h.length)return;put(R,'PDF Info',k,(k.endsWith('Date')?h.map(v=>v+' → '+fmtDate((parsePdfDate(v)||{}).ms)):h).join('\n'+(h.length>1?'⟶ ':'')))});
  const last=k=>hist[k][hist[k].length-1];
  hist.Author.forEach(a=>addId(R,'author',a,'PDF Info /Author'));
  hist.Creator.forEach(a=>{addId(R,'software',a,'PDF Info /Creator');checkSw(R,a,'PDF')});
  hist.Producer.forEach(a=>{addId(R,'software',a,'PDF Info /Producer');checkSw(R,a,'PDF')});
  const cD=hist.CreationDate.map(parsePdfDate).filter(Boolean),mD=hist.ModDate.map(parsePdfDate).filter(Boolean);
  cD.forEach((d,i)=>addEv(R,'create',d,'e.created','PDF Info /CreationDate'+(cD.length>1?' (rev '+(i+1)+')':'')));
  mD.forEach((d,i)=>addEv(R,'modify',d,'e.modified','PDF Info /ModDate'+(mD.length>1?' (rev '+(i+1)+')':'')));
  checkOrder(R,cD[0],mD[mD.length-1],'PDF Info');
  if(last('Creator')&&last('Producer')&&last('Creator')!==last('Producer'))addF(R,'info','pdf_conv',{creator:last('Creator').slice(0,60),producer:last('Producer').slice(0,60)});
  const xm=R.groups.XMP||R.groups['XMP (PDF)'];
  const xmod=R.events.find(e=>e.src==='XMP (PDF) xmp:ModifyDate'||e.src==='XMP xmp:ModifyDate');
  if(xmod&&mD.length&&Math.abs(xmod.ts-mD[mD.length-1].ms)>90000)addF(R,'med','pdf_dates_diff',{a:fmtDate(mD[mD.length-1].ms),b:fmtDate(xmod.ts)});
  // features
  const F={JavaScript:/\/(JavaScript|JS)\s*[(<\[\d]/,OpenAction:/\/OpenAction/,AA:/\/AA\s*<</,Launch:/\/Launch\b/,EmbeddedFile:/\/EmbeddedFiles?\b/,RichMedia:/\/RichMedia/,SubmitForm:/\/SubmitForm/,XFA:/\/XFA\b/};
  const found=Object.keys(F).filter(k=>F[k].test(all));
  put(R,g,t('g.features'),found.join(', ')||'—');
  const danger=found.filter(k=>['JavaScript','Launch','EmbeddedFile','RichMedia','SubmitForm'].includes(k));if(danger.length)addF(R,'high','pdf_active',{list:danger.join(', ')});
  if(/\/AcroForm/.test(all))put(R,g,'AcroForm',t('ui.yes'));
  if(/\/Encrypt\b/.test(s)){addF(R,'info','pdf_enc',{});put(R,g,t('g.encrypted'),t('ui.yes'))}
  put(R,g,t('g.pages'),(all.match(/\/Type\s*\/Page(?![s\w])/g)||[]).length);
  put(R,g,t('g.images'),(all.match(/\/Subtype\s*\/Image/g)||[]).length);
  const fonts=[...new Set([...all.matchAll(/\/BaseFont\s*\/([^\s\/\[<>(]+)/g)].map(x=>x[1]))];
  if(fonts.length){put(R,g,t('g.fonts')+' ('+fonts.length+')',fonts.slice(0,40).join(', '));const subs=new Set(fonts.map(f=>f.replace(/^[A-Z]{6}\+/,'')));
    if(fonts.filter(f=>/^[A-Z]{6}\+/.test(f)).length>subs.size+2)put(R,g,t('g.fontsubsets'),t('g.fontsubsets_d'))}
  const uris=[...new Set([...all.matchAll(/\/URI\s*\(([^)]{1,300})\)/g)].map(x=>x[1]))];if(uris.length){put(R,'PDF '+t('g.links'),String(uris.length),uris.slice(0,60).join('\n'));R.urls.push(...uris.filter(u=>/^https?:/i.test(u)).slice(0,200))}
  // signatures
  let sigN=0;
  for(const o of objs){const br=o.body.match(/\/ByteRange\s*\[\s*(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s*\]/);if(!br)continue;sigN++;
    const end=+br[3]+(+br[4]);const b=o.body.replace(/\/Contents\s*<[0-9a-fA-F\s]*>/,'');
    const gs=k=>{const x=b.match(new RegExp('\\/'+k+'\\s*([(<])'));return x?pdfStr(b,x.index+x[0].length-1):null};
    const nm=gs('Name'),rs=gs('Reason'),lc=gs('Location'),ci=gs('ContactInfo'),M=gs('M');
    const label='Sig '+sigN;put(R,'PDF '+t('g.signatures'),label,[nm&&('Name: '+nm),rs&&('Reason: '+rs),lc&&('Location: '+lc),ci&&('Contact: '+ci),M&&('M: '+M),(b.match(/\/SubFilter\s*\/([\w.]+)/)||[])[1],'ByteRange end: '+end+' / '+N].filter(Boolean).join('\n'));
    if(nm)addId(R,'signer',nm,'PDF '+label+' /Name');if(ci)addId(R,'email',ci,'PDF '+label+' /ContactInfo');
    const ct=o.body.match(/\/Contents\s*<([0-9a-fA-F\s]+)>/);
    if(ct){const h=ct[1].replace(/\s/g,'');const bb=new Uint8Array(Math.min(h.length/2,200000));for(let i=0;i<bb.length;i++)bb[i]=parseInt(h.substr(i*2,2),16);
      const dn=derNames(bb);if(dn.names.length)put(R,'PDF '+t('g.signatures'),label+' · '+t('g.certnames'),dn.names.join('\n'));
      dn.names.filter(x=>x.startsWith('CN=')).slice(0,2).forEach(x=>addId(R,'signer',x.slice(3),'PDF '+label+' certificate'));dn.emails.forEach(x=>addId(R,'email',x,'PDF '+label+' certificate'));
      if(dn.signTime)addEv(R,'sign',{ms:dn.signTime,floating:false},'e.signed','PDF '+label+' signingTime (CMS)',{detail:nm||''})}
    addEv(R,'sign',parsePdfDate(M),'e.signed','PDF '+label+' /M',{detail:nm||''});
    if(end<N-4&&s.slice(end).replace(/\s|%%EOF/g,'').length>0)addF(R,'high','pdf_sig_after',{bytes:fmtSize(N-end)});
  }
  if(sigN)addF(R,'info','pdf_sig',{n:sigN});
  // annotations
  let an=0;for(const o of objs){if(!/\/Type\s*\/Annot|\/Subtype\s*\/(Text|FreeText|Highlight|Ink|StrikeOut|Underline|Stamp|Square|Circle|Line|Polygon|Caret)\b/.test(o.body)||!/\/T\s*[(<]/.test(o.body))continue;
    const gs=k=>{const x=o.body.match(new RegExp('\\/'+k+'\\s*([(<])'));return x?pdfStr(o.body,x.index+x[0].length-1):null};
    const who=gs('T'),M=gs('M')||gs('CreationDate'),c=gs('Contents');an++;if(an>300)break;
    if(who)addId(R,'annotator',who,'PDF annotation /T');addEv(R,'comment',parsePdfDate(M),'e.annot','PDF annotation',{detail:[who,c&&c.slice(0,120)].filter(Boolean).join(': ')});
    if(an<=40)put(R,'PDF '+t('g.annotations'),String(an),[who,M,c&&c.slice(0,200)].filter(Boolean).join(' · '))}
  // best-effort text from page content streams
  try{let tx='',ns=0;const sre=/stream\r?\n/g;let sm;while((sm=sre.exec(s))&&ns<250&&tx.length<3e6){if(s.slice(sm.index-3,sm.index)==='end')continue;const st=sm.index+sm[0].length;const en=s.indexOf('endstream',st);if(en<0)break;sre.lastIndex=en;const dict=s.slice(Math.max(0,sm.index-400),sm.index);if(/\/Subtype\s*\/Image|\/Type\s*\/(XRef|ObjStm|Metadata|EmbeddedFile)|\/Length1|\/FontFile/.test(dict.slice(dict.lastIndexOf('<<'))))continue;
    let d=u8.subarray(st,en);if(/\/FlateDecode/.test(dict.slice(dict.lastIndexOf('<<')))){try{d=await inflate(d,'deflate',8e6)}catch(e){continue}}const c=latin1(d);if(!/\b(Tj|TJ)\b/.test(c))continue;ns++;
    c.replace(/\((?:\\.|[^\\)])*\)\s*Tj|\[((?:\((?:\\.|[^\\)])*\)|[^\]])*)\]\s*TJ|(T\*|Td|TD|ET)/g,(m,arr,br)=>{if(br){tx+=br==='ET'||br==='T*'?'\n':' ';return ''}if(arr!==undefined){(arr.match(/\((?:\\.|[^\\)])*\)/g)||[]).forEach(p=>tx+=pdfStr(p,0)||'')}else tx+=pdfStr(m,0)||'';return ''})}
    tx=tx.replace(/[ \t]+/g,' ').replace(/\n\s*\n+/g,'\n').trim();if(tx.length>20){R.text=tx;put(R,g,t('g.textchars'),tx.length)}}catch(e){}
  if(!R.xmp)scanXMP(u8.subarray(0,Math.min(N,30e6)),R);
}
/* ---------- ZIP / OOXML / ODF ---------- */
function zipDir(u8){
  const N=u8.length;let e=-1;for(let i=N-22;i>=Math.max(0,N-65600);i--)if(u8[i]===0x50&&u32le(u8,i)===0x06054b50){e=i;break}
  const out=[];
  if(e>=0&&u32le(u8,e+16)!==0xFFFFFFFF){let p=u32le(u8,e+16);const cnt=u16le(u8,e+10);
    for(let k=0;k<cnt&&p+46<=N&&u32le(u8,p)===0x02014b50;k++){const nl=u16le(u8,p+28),xl=u16le(u8,p+30),cl=u16le(u8,p+32);
      const it={name:utf8(u8.subarray(p+46,p+46+nl)),method:u16le(u8,p+10),time:u16le(u8,p+12),date:u16le(u8,p+14),csize:u32le(u8,p+20),size:u32le(u8,p+24),off:u32le(u8,p+42),utc:null};
      let x=p+46+nl;const xe=x+xl;while(x+4<=xe){const id=u16le(u8,x),l=u16le(u8,x+2);if(id===0x5455&&u8[x+4]&1)it.utc=u32le(u8,x+5)*1000;x+=4+l}
      out.push(it);p+=46+nl+xl+cl}}
  if(!out.length){let p=0;while(out.length<5000){p=indexOfBytes(u8,'PK\x03\x04',p);if(p<0)break;const nl=u16le(u8,p+26),xl=u16le(u8,p+28);out.push({name:utf8(u8.subarray(p+30,p+30+nl)),method:u16le(u8,p+8),time:u16le(u8,p+10),date:u16le(u8,p+12),csize:u32le(u8,p+18),size:u32le(u8,p+22),off:p,utc:null});p+=30}}
  return out;
}
async function zipRead(u8,e){const p=e.off;if(u32le(u8,p)!==0x04034b50)return null;const nl=u16le(u8,p+26),xl=u16le(u8,p+28),d=p+30+nl+xl;const raw=u8.subarray(d,d+e.csize);if(e.method===0)return raw;if(e.method===8){try{return await inflate(raw,'deflate-raw')}catch(x){return null}}return null}
const xa=(s,n)=>{const m=s.match(new RegExp('\\b'+n+'="([^"]*)"'));return m?xmlUn(m[1]):null};
const xmlUn=s=>String(s).replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&#(\d+);/g,(m,n)=>String.fromCharCode(+n)).replace(/&#x([0-9a-f]+);/gi,(m,n)=>String.fromCharCode(parseInt(n,16))).replace(/&amp;/g,'&');
function isoDur(s){const m=String(s).match(/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:([\d.]+)S)?/);if(!m)return null;return ((+m[1]||0)*1440+(+m[2]||0)*60+(+m[3]||0)+(+m[4]||0)/60)}
async function pZIP(u8,R,det){
  const ents=zipDir(u8);put(R,'ZIP',t('g.entries'),ents.length);
  const get=async n=>{const e=ents.find(x=>x.name===n);if(!e)return null;const b=await zipRead(u8,e);return b?utf8(b):null};
  const list=ents.slice(0,400).map(e=>{const d=e.utc||dosDT(e.date,e.time);return e.name+'  ·  '+fmtSize(e.size)+'  ·  '+(d?fmtDate(d,{noTz:!e.utc}):'—')});
  put(R,'ZIP '+t('g.contents'),t('g.entries'),list.join('\n'));
  let zev=0;const dates=new Set();
  for(const e of ents){const d=e.utc||dosDT(e.date,e.time);if(!d||new Date(d).getFullYear()<=1980)continue;const key=Math.round(d/60000);if(dates.has(key))continue;dates.add(key);if(zev++>60)break;
    addEv(R,'modify',{ms:d,floating:!e.utc},'e.zip_entry','ZIP entry timestamp',{lp:{name:e.name.slice(0,60)},conf:'medium'})}
  const office=ents.some(e=>e.name==='[Content_Types].xml');
  if(office){
    const core=await get('docProps/core.xml');
    if(core){const C={};core.replace(/<(?:\w+:)?(creator|lastModifiedBy|revision|created|modified|lastPrinted|title|subject|keywords|description|category|contentStatus|identifier|language|version)\b[^>]*>([^<]*)<\//g,(x,k,v)=>{C[k]=xmlUn(v);put(R,'Office · core.xml',k,xmlUn(v))});
      if(C.creator)addId(R,'author',C.creator,'core.xml dc:creator');if(C.lastModifiedBy)addId(R,'lastmod',C.lastModifiedBy,'core.xml cp:lastModifiedBy');
      const c=parseISO(C.created),mo=parseISO(C.modified);addEv(R,'create',c,'e.created','core.xml dcterms:created');addEv(R,'modify',mo,'e.modified','core.xml dcterms:modified');addEv(R,'print',parseISO(C.lastPrinted),'e.printed','core.xml cp:lastPrinted');
      checkOrder(R,c,mo,'Office core.xml');
      if(C.creator&&C.lastModifiedBy&&C.creator.trim()!==C.lastModifiedBy.trim())addF(R,'info','off_lastby',{a:C.creator,b:C.lastModifiedBy});
      R._rev=C.revision}
    const app=await get('docProps/app.xml');
    if(app){const A={};app.replace(/<(Application|AppVersion|TotalTime|Company|Manager|Pages|Words|Characters|CharactersWithSpaces|Lines|Paragraphs|Template|DocSecurity|Slides|Notes|HiddenSlides|MMClips|PresentationFormat|HyperlinkBase)>([^<]*)</g,(x,k,v)=>{A[k]=xmlUn(v);put(R,'Office · app.xml',k,xmlUn(v))});
      if(A.Application){addId(R,'software',A.Application+(A.AppVersion?' '+A.AppVersion:''),'app.xml');checkSw(R,A.Application,'app.xml')}
      if(A.Company)addId(R,'company',A.Company,'app.xml Company');if(A.Manager)addId(R,'author',A.Manager,'app.xml Manager');
      if(A.TotalTime||R._rev)addF(R,'info','off_edit',{min:A.TotalTime||'?',rev:R._rev||'?'});
      if(+A.HiddenSlides>0)put(R,'Office · app.xml',t('g.hidden'),A.HiddenSlides+' slide(s)')}
    const cust=await get('docProps/custom.xml');if(cust)cust.replace(/<property[^>]*name="([^"]*)"[^>]*>\s*<vt:\w+>([^<]*)</g,(x,k,v)=>put(R,'Office · custom.xml',xmlUn(k),xmlUn(v)));
    // Word
    const doc=await get('word/document.xml');
    if(doc){let n=0;const re=/<w:(ins|del|moveFrom|moveTo)\s([^>]*)>/g;let x;const by={};
      while((x=re.exec(doc))){const a=x[2];const au=xa(a,'w:author'),dt=xa(a,'w:date');if(!au&&!dt)continue;n++;by[au||'?']=(by[au||'?']||0)+1;
        if(au)addId(R,'reviser',au,'word/document.xml w:'+x[1]);if(n<=400)addEv(R,'revision',parseISO(dt),'e.revision','word/document.xml w:'+x[1],{detail:(au||'')+' ('+x[1]+')'})}
      if(n){addF(R,'info','off_track',{n});put(R,'Word',t('g.tracked'),Object.entries(by).map(([a,c])=>a+': '+c).join('\n'))}
      const words=(doc.match(/<w:t[ >]/g)||[]).length;put(R,'Word',t('g.textruns'),words);R.text=xmlUn(doc.replace(/<\/w:p>/g,'\n').replace(/<w:tab\/>/g,'\t').replace(/<[^>]+>/g,'')).slice(0,4e6);
      const hid=(doc.match(/<w:vanish\/>/g)||[]).length;if(hid)put(R,'Word',t('g.hidden'),hid+' run(s) w:vanish')}
    const com=await get('word/comments.xml');
    if(com){let n=0;com.replace(/<w:comment\s([^>]*)>([\s\S]*?)<\/w:comment>/g,(x,a,body)=>{n++;const au=xa(a,'w:author'),dt=xa(a,'w:date'),ini=xa(a,'w:initials');const txt=xmlUn((body.match(/<w:t[^>]*>([^<]*)</g)||[]).map(z=>z.replace(/<[^>]+>/g,'')).join('')).slice(0,160);
      if(au)addId(R,'commenter',au+(ini?' ('+ini+')':''),'word/comments.xml');addEv(R,'comment',parseISO(dt),'e.comment','word/comments.xml',{detail:(au||'')+': '+txt});if(n<=60)put(R,'Word · '+t('g.comments'),String(n),(au||'?')+' · '+(dt||'')+' · '+txt)});
      if(n)addF(R,'info','off_comments',{n})}
    const set=await get('word/settings.xml');
    if(set){const rs=(set.match(/<w:rsid\s+w:val=/g)||[]).length;if(rs)put(R,'Word',t('g.rsid'),rs);if(/<w:trackRevisions\b/.test(set))put(R,'Word','trackRevisions',t('ui.yes'));const dp=set.match(/<w:documentProtection\s([^>]*)>/);if(dp)put(R,'Word','documentProtection',xa(dp[1],'w:edit')||'yes')}
    const ppl=await get('word/people.xml');
    if(ppl)ppl.replace(/<w15:person\s([^>]*)>([\s\S]*?)<\/w15:person>/g,(x,a,b)=>{const au=xa(a,'w15:author');const pi=b.match(/<w15:presenceInfo\s([^>]*)\/>/);const uid=pi?xa(pi[1],'w15:userId'):null,prov=pi?xa(pi[1],'w15:providerId'):null;
      if(au)addId(R,'participant',au,'word/people.xml');if(uid)addId(R,/@/.test(uid)?'email':'account',uid+(prov?' ['+prov+']':''),'word/people.xml presenceInfo');put(R,'Word · people.xml',au||'?',[uid,prov].filter(Boolean).join(' · '))});
    const slides=ents.filter(e=>/^ppt\/slides\/slide\d+\.xml$/.test(e.name)).slice(0,300);if(slides.length){let tx='';for(const e of slides){const x=await get(e.name);if(x)tx+=xmlUn((x.match(/<a:t>[^<]*<\/a:t>/g)||[]).map(z=>z.replace(/<[^>]+>/g,'')).join(' '))+'\n'}R.text=tx.slice(0,4e6)}
    const ss=await get('xl/sharedStrings.xml');if(ss)R.text=xmlUn((ss.match(/<t[^>]*>[^<]*<\/t>/g)||[]).map(z=>z.replace(/<[^>]+>/g,'')).join('\n')).slice(0,4e6);
    // Excel
    const wb=await get('xl/workbook.xml');
    if(wb){const fv=wb.match(/<fileVersion\s([^>]*)\/>/);if(fv)put(R,'Excel','fileVersion',fv[1].replace(/\s+/g,' '));
      const sh=[...wb.matchAll(/<sheet\s([^>]*)\/>/g)].map(x=>({n:xa(x[1],'name'),st:xa(x[1],'state')}));put(R,'Excel',t('g.sheets'),sh.map(x=>x.n+(x.st&&x.st!=='visible'?' ['+x.st+']':'')).join(', '));
      if(sh.some(x=>x.st&&x.st!=='visible'))put(R,'Excel',t('g.hidden'),sh.filter(x=>x.st&&x.st!=='visible').map(x=>x.n).join(', '))}
    for(const e of ents.filter(e=>/^xl\/comments\d*\.xml$/.test(e.name))){const c=await get(e.name);if(c)(c.match(/<author>([^<]*)<\/author>/g)||[]).forEach(a=>addId(R,'commenter',xmlUn(a.replace(/<\/?author>/g,'')),e.name))}
    const per=await get('xl/persons/person.xml');if(per)per.replace(/<person\s([^>]*)\/>/g,(x,a)=>{const dn=xa(a,'displayName'),uid=xa(a,'userId');if(dn)addId(R,'participant',dn,'xl/persons');if(uid)addId(R,/@/.test(uid)?'email':'account',uid,'xl/persons')});
    const rh=await get('xl/revisions/revisionHeaders.xml');if(rh){let n=0;rh.replace(/<header\s([^>]*)>/g,(x,a)=>{n++;const un=xa(a,'userName'),dt=xa(a,'dateTime');if(un)addId(R,'reviser',un,'revisionHeaders.xml');addEv(R,'revision',parseISO(dt),'e.revision','xl/revisions',{detail:un||''})});if(n)addF(R,'info','off_track',{n})}
    // PowerPoint
    const ca=await get('ppt/commentAuthors.xml');const amap={};if(ca)ca.replace(/<p:cmAuthor\s([^>]*)>/g,(x,a)=>{amap[xa(a,'id')]=xa(a,'name');addId(R,'commenter',xa(a,'name'),'ppt/commentAuthors.xml')});
    const au2=await get('ppt/authors.xml');if(au2)au2.replace(/<p188:author\s([^>]*)\/?>/g,(x,a)=>{amap[xa(a,'id')]=xa(a,'name');addId(R,'commenter',xa(a,'name'),'ppt/authors.xml');const uid=xa(a,'userId');if(uid)addId(R,/@/.test(uid)?'email':'account',uid,'ppt/authors.xml')});
    let pc=0;for(const e of ents.filter(e=>/^ppt\/comments\/.+\.xml$/.test(e.name))){const c=await get(e.name);if(!c)continue;c.replace(/<p(?:188)?:cm\s([^>]*)>/g,(x,a)=>{pc++;const who=amap[xa(a,'authorId')]||'';addEv(R,'comment',parseISO(xa(a,'dt')||xa(a,'created')),'e.comment',e.name,{detail:who})})}
    if(pc)addF(R,'info','off_comments',{n:pc});
    // relationships / macros / embeddings
    const ext=[];let tpl=false;
    for(const e of ents.filter(e=>e.name.endsWith('.rels'))){const r=await get(e.name);if(!r)continue;r.replace(/<Relationship\s([^>]*)\/?>/g,(x,a)=>{if(/TargetMode="External"/.test(a)){const tg=xa(a,'Target');const ty=(xa(a,'Type')||'').split('/').pop();ext.push(ty+': '+tg);if(/^https?:/i.test(tg||''))R.urls.push(tg);if(/attachedTemplate|oleObject|frame/i.test(ty)&&/^(https?|file|\\\\)/i.test(tg||''))tpl=true}})}
    if(ext.length){put(R,'Office · '+t('g.extlinks'),String(ext.length),ext.slice(0,60).join('\n'));addF(R,tpl?'high':'med',tpl?'off_tpl':'off_extlink',{n:ext.length})}
    if(ents.some(e=>/vbaProject\.bin$/i.test(e.name)))addF(R,'high','off_macro',{});
    const emb=ents.filter(e=>/\/(embeddings|activeX)\//.test(e.name));if(emb.length)put(R,'Office',t('g.embedded'),emb.map(e=>e.name).join('\n'));
  }
  // ODF
  if(det.fmt==='odf'){
    const meta=await get('meta.xml');
    if(meta){const M={};meta.replace(/<meta:(initial-creator|creation-date|editing-cycles|editing-duration|generator|print-date|printed-by|keyword)>([^<]*)</g,(x,k,v)=>{M[k]=xmlUn(v);put(R,'ODF · meta.xml',k,xmlUn(v))});
      meta.replace(/<dc:(creator|date|title|subject|description|language)>([^<]*)</g,(x,k,v)=>{M['dc:'+k]=xmlUn(v);put(R,'ODF · meta.xml','dc:'+k,xmlUn(v))});
      meta.replace(/<meta:document-statistic\s([^>]*)\/>/,(x,a)=>put(R,'ODF · meta.xml','statistics',a.replace(/meta:/g,'').replace(/\s+/g,' ')));
      meta.replace(/<meta:user-defined[^>]*meta:name="([^"]*)"[^>]*>([^<]*)</g,(x,k,v)=>put(R,'ODF · user-defined',xmlUn(k),xmlUn(v)));
      if(M['initial-creator'])addId(R,'author',M['initial-creator'],'meta.xml initial-creator');if(M['dc:creator'])addId(R,'lastmod',M['dc:creator'],'meta.xml dc:creator');if(M['printed-by'])addId(R,'printer',M['printed-by'],'meta.xml printed-by');
      if(M.generator){addId(R,'software',M.generator,'meta.xml generator');checkSw(R,M.generator,'ODF')}
      const c=parseISO(M['creation-date']),mo=parseISO(M['dc:date']);addEv(R,'create',c,'e.created','meta.xml creation-date');addEv(R,'modify',mo,'e.modified','meta.xml dc:date');addEv(R,'print',parseISO(M['print-date']),'e.printed','meta.xml print-date');checkOrder(R,c,mo,'ODF');
      if(M['initial-creator']&&M['dc:creator']&&M['initial-creator']!==M['dc:creator'])addF(R,'info','off_lastby',{a:M['initial-creator'],b:M['dc:creator']});
      if(M['editing-cycles']||M['editing-duration'])addF(R,'info','off_edit',{min:M['editing-duration']?Math.round(isoDur(M['editing-duration'])):'?',rev:M['editing-cycles']||'?'})}
    const ct=await get('content.xml');
    if(ct)R.text=xmlUn(ct.replace(/<\/text:p>/g,'\n').replace(/<[^>]+>/g,' ').replace(/[ \t]+/g,' ')).slice(0,4e6);
    if(ct){let n=0;ct.replace(/<text:changed-region[\s\S]*?<dc:creator>([^<]*)<\/dc:creator>\s*<dc:date>([^<]*)<\/dc:date>/g,(x,a,d)=>{n++;addId(R,'reviser',xmlUn(a),'content.xml tracked change');if(n<=400)addEv(R,'revision',parseISO(d),'e.revision','content.xml',{detail:xmlUn(a)})});if(n)addF(R,'info','off_track',{n});
      let c2=0;ct.replace(/<office:annotation[^>]*>\s*<dc:creator>([^<]*)<\/dc:creator>\s*<dc:date>([^<]*)<\/dc:date>/g,(x,a,d)=>{c2++;addId(R,'commenter',xmlUn(a),'content.xml annotation');addEv(R,'comment',parseISO(d),'e.comment','content.xml',{detail:xmlUn(a)})});if(c2)addF(R,'info','off_comments',{n:c2})}
    if(ents.some(e=>/^Basic\/.+\.xml$/.test(e.name)&&!/script-lc|dialog-lc/.test(e.name)))addF(R,'high','off_macro',{});
  }
  // embedded media metadata
  let em=0;for(const e of ents.filter(e=>/\.(jpe?g|tiff?)$/i.test(e.name)&&e.size<15e6).slice(0,25)){const b=await zipRead(u8,e);if(!b)continue;const r2=newR();try{if(b[0]===0xFF)await pJPEG(b,r2);else{const ex=parseTIFF(b,0);if(ex)applyExif(r2,ex)}}catch(x){continue}
    if(r2.ids.length||r2.locs.length||r2.events.length){em++;const src='⊂ '+e.name.split('/').pop();r2.ids.forEach(i=>addId(R,i.role,i.value,src+' '+i.src));r2.locs.forEach(l=>addLoc(R,l.lat,l.lon,src+' '+l.src,l));r2.events.forEach(v=>R.events.push({...v,src:src+' '+v.src}))}}
  if(em)addF(R,'info','emb_media',{n:em});
}
/* ---------- OLE compound (doc/xls/ppt) ---------- */
function pOLE(u8,R){
  const ss=1<<u16le(u8,0x1E),mss=1<<u16le(u8,0x20),cutoff=u32le(u8,0x38);const sec=s=>(s+1)*ss;const N=u8.length;
  const fatSecs=[];for(let i=0;i<109;i++){const v=u32le(u8,0x4C+i*4);if(v<0xFFFFFFFA)fatSecs.push(v)}
  let di=u32le(u8,0x44),dn=u32le(u8,0x48);while(dn-->0&&di<0xFFFFFFFA&&sec(di)<N){for(let i=0;i<ss/4-1;i++){const v=u32le(u8,sec(di)+i*4);if(v<0xFFFFFFFA)fatSecs.push(v)}di=u32le(u8,sec(di)+ss-4)}
  const fat=[];for(const fs of fatSecs){const o=sec(fs);for(let i=0;i<ss/4&&o+i*4+4<=N;i++)fat.push(u32le(u8,o+i*4))}
  const chain=s=>{const out=[];const seen=new Set();while(s<0xFFFFFFFA&&!seen.has(s)&&out.length<200000){seen.add(s);out.push(s);s=fat[s]}return out};
  const readChain=(s,size)=>{const c=chain(s);const b=new Uint8Array(c.length*ss);c.forEach((x,i)=>{const o=sec(x);b.set(u8.subarray(o,Math.min(N,o+ss)),i*ss)});return size!=null?b.subarray(0,size):b};
  const dir=readChain(u32le(u8,0x30));const ents=[];for(let o=0;o+128<=dir.length;o+=128){const nl=u16le(dir,o+64);if(!nl)continue;ents.push({name:dec('utf-16le',dir.subarray(o,o+Math.max(0,nl-2))),type:dir[o+66],start:u32le(dir,o+116),size:u32le(dir,o+120)})}
  put(R,'OLE',t('g.streams'),ents.filter(e=>e.type===2).map(e=>e.name.replace(/[\x00-\x1f]/g,'·')).slice(0,80).join(', '));
  const root=ents.find(e=>e.type===5);const ministream=root?readChain(root.start,root.size):new Uint8Array(0);
  const mfat=[];{const c=chain(u32le(u8,0x3C));for(const x of c){const o=sec(x);for(let i=0;i<ss/4;i++)mfat.push(u32le(u8,o+i*4))}}
  const readStream=e=>{if(e.size<cutoff){const b=new Uint8Array(e.size);let s=e.start,p=0,g=0;while(s<0xFFFFFFFA&&p<e.size&&g++<100000){b.set(ministream.subarray(s*mss,s*mss+mss).subarray(0,e.size-p),p);p+=mss;s=mfat[s]}return b}return readChain(e.start,e.size)};
  const props=(b,map,grp)=>{if(b.length<48||u16le(b,0)!==0xFFFE)return{};const so=u32le(b,44);const n=u32le(b,so+4);const cp={v:1252};const out={};
    for(let i=0;i<Math.min(n,200);i++){const id=u32le(b,so+8+i*8),off=so+u32le(b,so+12+i*8);const ty=u16le(b,off);let v=null;
      if(id===1&&ty===2)cp.v=u16le(b,off+4);
      if(ty===0x1E){const l=u32le(b,off+4);const bytes=b.subarray(off+8,off+8+l);v=(cp.v===1200?dec('utf-16le',bytes):cp.v===65001?utf8(bytes):dec('windows-1252',bytes)).replace(/\0+$/,'')}
      else if(ty===0x1F){const l=u32le(b,off+4);v=dec('utf-16le',b.subarray(off+8,off+8+l*2)).replace(/\0+$/,'')}
      else if(ty===3)v=u32le(b,off+4)|0;else if(ty===2)v=u16le(b,off+4);
      else if(ty===0x40){const lo=u32le(b,off+4),hi=u32le(b,off+8);v=id===10?Math.round((hi*4294967296+lo)/6e8)+' min':filetime(lo,hi)}
      if(map[id]&&v!=null&&v!==''){out[map[id]]=v;put(R,grp,map[id],typeof v==='number'&&map[id].match(/Time|Printed|Created|Saved/)&&id!==10?fmtDate(v):String(v))}}
    return out};
  const si=ents.find(e=>e.name==='\u0005SummaryInformation');
  if(si){const P=props(readStream(si),{2:'Title',3:'Subject',4:'Author',5:'Keywords',6:'Comments',7:'Template',8:'LastAuthor',9:'RevNumber',10:'EditTime',11:'LastPrinted',12:'Created',13:'LastSaved',14:'Pages',15:'Words',16:'Characters',18:'AppName',19:'Security'},'OLE · SummaryInformation');
    if(P.Author)addId(R,'author',P.Author,'SummaryInformation Author');if(P.LastAuthor)addId(R,'lastmod',P.LastAuthor,'SummaryInformation LastAuthor');if(P.AppName){addId(R,'software',P.AppName,'SummaryInformation');checkSw(R,P.AppName)}
    const c=P.Created?{ms:P.Created,floating:false}:null,m=P.LastSaved?{ms:P.LastSaved,floating:false}:null;addEv(R,'create',c,'e.created','OLE Created');addEv(R,'modify',m,'e.modified','OLE LastSaved');if(P.LastPrinted)addEv(R,'print',{ms:P.LastPrinted,floating:false},'e.printed','OLE LastPrinted');checkOrder(R,c,m,'OLE');
    if(P.Author&&P.LastAuthor&&P.Author!==P.LastAuthor)addF(R,'info','off_lastby',{a:P.Author,b:P.LastAuthor});if(P.EditTime||P.RevNumber)addF(R,'info','off_edit',{min:String(P.EditTime||'?').replace(' min',''),rev:P.RevNumber||'?'})}
  const dsi=ents.find(e=>e.name==='\u0005DocumentSummaryInformation');
  if(dsi){const P=props(readStream(dsi),{2:'Category',14:'Manager',15:'Company',23:'AppVersion'},'OLE · DocumentSummaryInformation');if(P.Company)addId(R,'company',P.Company,'DocumentSummaryInformation');if(P.Manager)addId(R,'author',P.Manager,'DocumentSummaryInformation Manager')}
  if(ents.some(e=>/^(VBA|_VBA_PROJECT|Macros)$/i.test(e.name)))addF(R,'high','off_macro',{});
}
function pRTF(txt,R){
  const g=(k)=>{const m=txt.match(new RegExp('\\{\\\\'+k+'\\s+([^}]*)\\}'));return m?m[1].trim():null};
  const tm=(k)=>{const m=txt.match(new RegExp('\\{\\\\'+k+'((?:\\\\[a-z]+\\d+)+)\\}'));if(!m)return null;const v={};m[1].replace(/\\([a-z]+)(\d+)/g,(x,a,b)=>v[a]=+b);return v.yr?{ms:mkLocal(v.yr,v.mo||1,v.dy||1,v.hr||0,v.min||0,v.sec||0),floating:true}:null};
  ['title','subject','author','operator','keywords','comment','doccomm','company','manager','category'].forEach(k=>put(R,'RTF \\info',k,g(k)));
  const gen=(txt.match(/\{\\\*\\generator\s+([^};]*)/)||[])[1];if(gen){put(R,'RTF \\info','generator',gen);addId(R,'software',gen,'RTF generator');checkSw(R,gen)}
  if(g('author'))addId(R,'author',g('author'),'RTF \\author');if(g('operator'))addId(R,'lastmod',g('operator'),'RTF \\operator');if(g('company'))addId(R,'company',g('company'),'RTF \\company');
  const c=tm('creatim'),m=tm('revtim');addEv(R,'create',c,'e.created','RTF \\creatim');addEv(R,'modify',m,'e.modified','RTF \\revtim');addEv(R,'print',tm('printim'),'e.printed','RTF \\printim');checkOrder(R,c,m,'RTF');
  const ver=(txt.match(/\{\\version(\d+)\}/)||[])[1],ed=(txt.match(/\{\\edmins(\d+)\}/)||[])[1];if(ver||ed){put(R,'RTF \\info','version / edmins',(ver||'?')+' / '+(ed||'?'));addF(R,'info','off_edit',{min:ed||'?',rev:ver||'?'})}
  const rs=(txt.match(/\\rsid\d+/g)||[]).length;if(rs)put(R,'RTF',t('g.rsid'),rs);
}
/* ---------- Audio ---------- */
const ss32=(u,o)=>((u[o]&127)<<21)|((u[o+1]&127)<<14)|((u[o+2]&127)<<7)|(u[o+3]&127);
function id3txt(b){if(!b.length)return'';const e=b[0],d=b.subarray(1);let s;if(e===0)s=latin1(d);else if(e===1)s=dec('utf-16',d);else if(e===2)s=dec('utf-16be',d);else s=utf8(d);return s.replace(/\u0000+$/,'').replace(/\u0000/g,' / ').trim()}
const ID3N={TIT2:'Title',TPE1:'Artist',TPE2:'Album artist',TALB:'Album',TYER:'Year',TDRC:'Recording date',TDOR:'Original release',TDEN:'Encoding time',TDTG:'Tagging time',TENC:'Encoded by',TSSE:'Encoder settings',TCOM:'Composer',TCON:'Genre',TCOP:'Copyright',TOWN:'File owner',TRCK:'Track',TLEN:'Length (ms)',TOFN:'Original filename',TMED:'Media type',TPUB:'Publisher',TDAT:'Date (DDMM)',TIME:'Time (HHMM)',TIT1:'Grouping',TIT3:'Subtitle',TOPE:'Original artist',TEXT:'Lyricist',TLAN:'Language',TSRC:'ISRC',TT2:'Title',TP1:'Artist',TAL:'Album',TYE:'Year',TEN:'Encoded by',TSS:'Encoder settings',TCM:'Composer',TCO:'Genre',TCR:'Copyright'};
function pID3(u8,R,o=0){
  if(ascii(u8,o,3)!=='ID3')return o;const maj=u8[o+3],fl=u8[o+5],size=ss32(u8,o+6);let p=o+10;const end=Math.min(u8.length,o+10+size);
  if(fl&0x40)p+=maj===4?ss32(u8,p):u32be(u8,p)+4;put(R,'ID3v2','Version','2.'+maj+'.'+u8[o+4]);const F={};
  while(p<end-6){let id,fs,fh;if(maj===2){id=ascii(u8,p,3);fs=(u8[p+3]<<16)|(u8[p+4]<<8)|u8[p+5];fh=6}else{id=ascii(u8,p,4);fs=maj===4?ss32(u8,p+4):u32be(u8,p+4);fh=10}
    if(!/^[A-Z0-9]{3,4}$/.test(id)||fs<=0)break;const d=u8.subarray(p+fh,Math.min(end,p+fh+fs));p+=fh+fs;
    if(id[0]==='T'&&id!=='TXXX'&&id!=='TXX'){const v=id3txt(d);F[id]=v;put(R,'ID3v2',ID3N[id]||id,v)}
    else if(id==='TXXX'||id==='TXX'){const s=id3txt(d);const i=s.indexOf(' / ');put(R,'ID3v2','TXXX: '+(i>0?s.slice(0,i):''),i>0?s.slice(i+3):s)}
    else if(id==='COMM'||id==='COM'){const s=id3txt(new Uint8Array([d[0],...d.subarray(4)]));put(R,'ID3v2','Comment ['+ascii(d,1,3)+']',s);checkSw(R,s)}
    else if(id==='WXXX'||id[0]==='W')put(R,'ID3v2',id,latin1(d).replace(/\0/g,' ').trim());
    else if(id==='PRIV'){const z=d.indexOf(0);put(R,'ID3v2','PRIV',latin1(d.subarray(0,z>0?z:d.length))+' ('+d.length+' B)')}
    else if(id==='APIC'||id==='PIC')put(R,'ID3v2',t('g.picture'),fmtSize(d.length));
    else if(id==='GEOB')put(R,'ID3v2','GEOB',fmtSize(d.length));
    else if(id==='USLT')put(R,'ID3v2','USLT',fmtSize(d.length));
    else if(id==='CHAP'||id==='CTOC')put(R,'ID3v2',id,t('ui.yes'))}
  const art=F.TPE1||F.TP1;if(art)addId(R,'author',art,'ID3 TPE1');const enc=F.TENC||F.TEN;if(enc)addId(R,PROC_SW.test(enc)||EDIT_SW.test(enc)?'software':'author',enc,'ID3 TENC');
  const sse=F.TSSE||F.TSS;if(sse){addId(R,'software',sse,'ID3 TSSE');checkSw(R,sse,'ID3')}if(F.TOWN)addId(R,'owner',F.TOWN,'ID3 TOWN');if(F.TCOP)addId(R,'owner',F.TCOP,'ID3 TCOP');
  const rd=parseISO(F.TDRC)||(F.TYER&&F.TDAT?parseExifDate(F.TYER+':'+F.TDAT.slice(2,4)+':'+F.TDAT.slice(0,2)+(F.TIME?' '+F.TIME.slice(0,2)+':'+F.TIME.slice(2,4)+':00':'')):null);
  if(rd&&/\d{4}-\d{2}/.test(F.TDRC||'x-x')||F.TDAT)addEv(R,'capture',rd,'e.recorded','ID3 TDRC/TYER');
  addEv(R,'create',parseISO(F.TDEN),'e.encoded','ID3 TDEN');addEv(R,'meta',parseISO(F.TDTG),'e.tagged','ID3 TDTG');
  return end+(fl&0x10?10:0);
}
function pMP3(u8,R){
  let p=pID3(u8,R,0);const N=u8.length;
  for(let i=p;i<Math.min(N-4,p+200000);i++){if(u8[i]!==0xFF||(u8[i+1]&0xE0)!==0xE0)continue;const vb=(u8[i+1]>>3)&3,lb=(u8[i+1]>>1)&3,bi=u8[i+2]>>4,si=(u8[i+2]>>2)&3;if(vb===1||lb===0||bi===0||bi===15||si===3)continue;
    const v1=vb===3,L=4-lb;const BR1=[0,32,40,48,56,64,80,96,112,128,160,192,224,256,320],BR2=[0,8,16,24,32,40,48,56,64,80,96,112,128,144,160];
    const sr=[[11025,12000,8000],null,[22050,24000,16000],[44100,48000,32000]][vb][si];const br=(v1?BR1:BR2)[bi];const mono=(u8[i+3]>>6)===3;
    put(R,'MPEG audio',t('g.format'),'MPEG-'+(vb===3?'1':vb===2?'2':'2.5')+' Layer '+['','I','II','III'][L]);put(R,'MPEG audio',t('g.samplerate'),sr+' Hz');put(R,'MPEG audio',t('g.channels'),['Stereo','Joint stereo','Dual','Mono'][u8[i+3]>>6]);
    const xo=i+4+(v1?(mono?17:32):(mono?9:17));const tag=ascii(u8,xo,4);let dur=null;
    if(tag==='Xing'||tag==='Info'){put(R,'MPEG audio','VBR header',tag);const fl=u32be(u8,xo+4);if(fl&1){const fr=u32be(u8,xo+8);dur=fr*(v1?1152:576)/sr}
      const ls=latin1(u8.subarray(xo+100,xo+160));const lm=ls.match(/(LAME|Lavc|Lavf|GOGO|L3.99)[\w.]{0,9}/);if(lm){put(R,'MPEG audio',t('g.encoder'),lm[0]);addId(R,'software',lm[0],'LAME/Xing tag');checkSw(R,lm[0])}}
    else{put(R,'MPEG audio',t('g.bitrate'),br+' kbps (CBR?)');dur=(N-i)*8/(br*1000)}
    if(dur)put(R,'MPEG audio',t('g.duration'),fmtDur(dur));break}
  if(N>128&&ascii(u8,N-128,3)==='TAG'){const f=(o,l)=>latin1(u8.subarray(N-128+o,N-128+o+l)).replace(/\0.*$/,'').trim();
    ['Title',3,30,'Artist',33,30,'Album',63,30,'Year',93,4,'Comment',97,28].reduce((a,x,i,arr)=>{if(i%3===0)put(R,'ID3v1',x,f(arr[i+1],arr[i+2]));return a},0);if(f(33,30))addId(R,'author',f(33,30),'ID3v1')}
  if(indexOfBytes(u8,'APETAGEX',Math.max(0,N-300000))>=0)put(R,'MPEG audio','APE tag',t('ui.yes'));
}
const INFO_N={INAM:'Title',IART:'Artist',ICMT:'Comment',ICRD:'Creation date',ISFT:'Software',IENG:'Engineer',ICOP:'Copyright',IGNR:'Genre',ISRC:'Source',ITCH:'Technician',IPRD:'Product',ISBJ:'Subject',IKEY:'Keywords',IDIT:'DateTimeOriginal',ISMP:'SMPTE',IMED:'Medium',ILNG:'Language',ICMS:'Commissioned',IARL:'Archival location',ISRF:'Source form'};
function riff(u8,s,e,cb){let p=s;let g=0;while(p+8<=e&&g++<100000){const id=ascii(u8,p,4),sz=u32le(u8,p+4),d=p+8,en=Math.min(e,d+sz);cb(id,d,en);if(sz===0&&!/\w/.test(id))break;p=en+(sz&1)}}
function riffInfo(u8,d,e,R,grp){riff(u8,d,e,(id,a,b)=>{const v=smartStr(u8.subarray(a,b)).replace(/\0+$/,'').trim();put(R,grp,INFO_N[id]||id,v);
  if(id==='IART'||id==='IENG'||id==='ITCH')addId(R,'author',v,'RIFF INFO '+id);if(id==='ISFT'){addId(R,'software',v,'RIFF INFO ISFT');checkSw(R,v)}if(id==='ICOP')addId(R,'owner',v,'RIFF INFO ICOP');
  if(id==='ICRD'||id==='IDIT')addEv(R,id==='IDIT'?'capture':'create',parseAnyDate(v),id==='IDIT'?'e.captured':'e.created','RIFF INFO '+id)})}
function pWAV(u8,R){
  const order=[];let byteRate=0,dataSz=0,datas=0;
  riff(u8,12,u8.length,(id,d,e)=>{order.push(id.trim());
    if(id==='fmt '){const f=u16le(u8,d);put(R,'WAV',t('g.format'),({1:'PCM',3:'IEEE float',6:'A-law',7:'µ-law',0x11:'IMA ADPCM',0x55:'MPEG Layer 3',0xFFFE:'Extensible'})[f]||('0x'+f.toString(16)));put(R,'WAV',t('g.channels'),u16le(u8,d+2));put(R,'WAV',t('g.samplerate'),u32le(u8,d+4)+' Hz');byteRate=u32le(u8,d+8);put(R,'WAV','Bits',u16le(u8,d+14))}
    else if(id==='data'){datas++;dataSz+=e-d}
    else if(id==='LIST'&&ascii(u8,d,4)==='INFO')riffInfo(u8,d+4,e,R,'RIFF INFO');
    else if(id==='bext'){const s=(o,l)=>latin1(u8.subarray(d+o,d+o+l)).replace(/\0.*$/s,'').trim();const g='BWF bext';
      put(R,g,'Description',s(0,256));put(R,g,'Originator',s(256,32));put(R,g,'OriginatorReference',s(288,32));put(R,g,'OriginationDate',s(320,10));put(R,g,'OriginationTime',s(330,8));
      put(R,g,'TimeReference (samples)',u64le(u8,d+338));put(R,g,'CodingHistory',s(602,Math.max(0,e-d-602)));
      if(s(256,32))addId(R,'device',s(256,32),'bext Originator');addEv(R,'capture',parseExifDate(s(320,10).replace(/[-\/]/g,':')+' '+s(330,8).replace(/[-.]/g,':')),'e.recorded','BWF bext OriginationDate/Time');checkSw(R,s(602,200))}
    else if(id==='iXML'){const x=utf8(u8.subarray(d,e));put(R,'iXML','XML',x.slice(0,2000));const pr=(x.match(/<PROJECT>([^<]*)/)||[])[1];if(pr)put(R,'iXML','PROJECT',pr)}
    else if(id==='_PMX')applyXMP(R,utf8(u8.subarray(d,e)));
    else if(id==='id3 '||id==='ID3 ')pID3(u8,R,d);
    else if(id==='cue ')put(R,'WAV','Cue points',u32le(u8,d));
  });
  put(R,'WAV',t('g.chunks'),order.join(' '));if(byteRate&&dataSz)put(R,'WAV',t('g.duration'),fmtDur(dataSz/byteRate));if(datas>1)put(R,'WAV',t('g.structwarn'),datas+' data chunks');
}
function vorbisC(u8,p,e,R,grp){
  const vl=u32le(u8,p);const vendor=utf8(u8.subarray(p+4,p+4+vl));put(R,grp,'Vendor',vendor);addId(R,'software',vendor,grp+' vendor');checkSw(R,vendor);p+=4+vl;const n=u32le(u8,p);p+=4;
  for(let i=0;i<Math.min(n,500)&&p+4<=e;i++){const l=u32le(u8,p);const s=utf8(u8.subarray(p+4,p+4+l));p+=4+l;const k=s.split('=')[0],v=s.slice(k.length+1);
    if(/^METADATA_BLOCK_PICTURE$/i.test(k)){put(R,grp,t('g.picture'),fmtSize(v.length));continue}
    put(R,grp,k.toUpperCase(),v.slice(0,1000));const K=k.toUpperCase();
    if(/^(ARTIST|AUTHOR|PERFORMER)$/.test(K))addId(R,'author',v,grp+' '+K);if(/^(ENCODER|ENCODED_BY|ENCODED-BY)$/.test(K)){addId(R,'software',v,grp+' '+K);checkSw(R,v)}if(K==='ORGANIZATION')addId(R,'company',v,grp);
    if(K==='DATE'||K==='CREATION_TIME')addEv(R,'capture',parseISO(v),'e.recorded',grp+' '+K);if(K==='LOCATION'){const c=v.match(/(-?\d+\.\d+)[,;\s]+(-?\d+\.\d+)/);if(c)addLoc(R,+c[1],+c[2],grp+' LOCATION')}}
}
function pFLAC(u8,R){let p=4,last=0;while(!last&&p+4<=u8.length){const h=u8[p];last=h&0x80;const ty=h&127,len=(u8[p+1]<<16)|(u8[p+2]<<8)|u8[p+3];const d=p+4;
  if(ty===0){const sr=(u8[d+10]<<12)|(u8[d+11]<<4)|(u8[d+12]>>4),ch=((u8[d+12]>>1)&7)+1,bps=(((u8[d+12]&1)<<4)|(u8[d+13]>>4))+1;const ts=(u8[d+13]&15)*4294967296+u32be(u8,d+14);
    put(R,'FLAC',t('g.samplerate'),sr+' Hz');put(R,'FLAC',t('g.channels'),ch);put(R,'FLAC','Bits',bps);if(sr)put(R,'FLAC',t('g.duration'),fmtDur(ts/sr));put(R,'FLAC','MD5 (audio)',hex(u8,d+18,16))}
  else if(ty===4)vorbisC(u8,d,d+len,R,'Vorbis comment');else if(ty===6)put(R,'FLAC',t('g.picture'),fmtSize(len));else if(ty===2)put(R,'FLAC','APPLICATION',ascii(u8,d,4));
  p=d+len}}
function pOGG(u8,R){
  const h=latin1(u8.subarray(0,Math.min(u8.length,200000)));let i=h.indexOf('OpusTags');let sr=48000;
  if(i>=0)vorbisC(u8,i+8,u8.length,R,'OpusTags');else{i=h.indexOf('\x03vorbis');if(i>=0)vorbisC(u8,i+7,u8.length,R,'Vorbis comment')}
  const vi=h.indexOf('\x01vorbis');if(vi>=0){sr=u32le(u8,vi+12);put(R,'Ogg',t('g.channels'),u8[vi+11])}const oi=h.indexOf('OpusHead');if(oi>=0)put(R,'Ogg',t('g.channels'),u8[oi+9]);put(R,'Ogg',t('g.samplerate'),(oi>=0?u32le(u8,oi+12):sr)+' Hz');
  for(let j=u8.length-14;j>Math.max(0,u8.length-70000);j--){if(u8[j]===0x4F&&ascii(u8,j,4)==='OggS'){const g=u64le(u8,j+6);if(g>0)put(R,'Ogg',t('g.duration'),fmtDur(g/sr));break}}
}
function pAIFF(u8,R){const be=(o)=>u32be(u8,o);let p=12;while(p+8<=u8.length){const id=ascii(u8,p,4),sz=be(p+4),d=p+8;
  if(id==='COMM'){put(R,'AIFF',t('g.channels'),u16be(u8,d));const fr=be(d+2);put(R,'AIFF','Bits',u16be(u8,d+6));const ex=u16be(u8,d+8)&0x7fff,mant=be(d+10);const sr=mant*Math.pow(2,ex-16383-31);put(R,'AIFF',t('g.samplerate'),Math.round(sr)+' Hz');if(sr)put(R,'AIFF',t('g.duration'),fmtDur(fr/sr))}
  else if(['NAME','AUTH','(c) ','ANNO'].includes(id)){const v=latin1(u8.subarray(d,d+sz)).replace(/\0/g,'');put(R,'AIFF',id.trim(),v);if(id==='AUTH')addId(R,'author',v,'AIFF AUTH');checkSw(R,v)}
  else if(id==='ID3 ')pID3(u8,R,d);p=d+sz+(sz&1)}}
/* ---------- MP4 / MOV / HEIF ---------- */
const MP4C=new Set(['moov','trak','mdia','minf','stbl','udta','edts','dinf','mvex','moof','traf','ilst','iprp','ipco','sinf','schi','tref','gmhd','tapt','meco']);
const QTN={'©xyz':'Location (ISO 6709)','©day':'Date','©mak':'Make','©mod':'Model','©swr':'Software','©too':'Encoder','©nam':'Title','©ART':'Artist','©cmt':'Comment','©des':'Description','©enc':'Encoded by','©aut':'Author','©cpy':'Copyright','©inf':'Information','©fmt':'Format','©wrt':'Composer','©alb':'Album','©gen':'Genre','©req':'Requirements','©src':'Source','©dir':'Director','©prd':'Producer','©prf':'Performers'};
function iso6709(s){const m=String(s).match(/([+-]\d+(?:\.\d+)?)([+-]\d+(?:\.\d+)?)([+-]\d+(?:\.\d+)?)?/);return m?{lat:+m[1],lon:+m[2],alt:m[3]?+m[3]:undefined}:null}
function mp4Meta(R,name,v,src){
  if(v==null||v==='')return;const s=String(v);const n=name.replace(/^com\.apple\.quicktime\./,'apple.').replace(/^com\.android\./,'android.');
  put(R,'MP4 metadata',QTN[name]||n,s);
  if(/xyz|location\.ISO6709|^location$/i.test(name)){const l=iso6709(s);if(l){addLoc(R,l.lat,l.lon,src+' '+name,{alt:l.alt});addF(R,'info','gps',{lat:l.lat.toFixed(6),lon:l.lon.toFixed(6)})}}
  if(/©mak|\.make$/i.test(name))R._make=s;if(/©mod|\.model$/i.test(name))R._model=s;
  if(/©swr|©too|\.software$|android\.version|©enc/i.test(name)){addId(R,'software',(/android\.version/.test(name)?'Android ':'')+s,src+' '+name);checkSw(R,s)}
  if(/©ART|©aut|\.author$|\.artist$/i.test(name))addId(R,'author',s,src+' '+name);if(/©cpy|copyright/i.test(name))addId(R,'owner',s,src+' '+name);
  if(/creationdate|©day/i.test(name))addEv(R,'capture',parseISO(s),'e.captured',src+' '+name);
}
function pMP4(u8,R){
  const N=u8.length;const tracks=[];let cur=null,keys={},mdats=0,moovPos=-1,mdatPos=-1,mvC=null,mvM=null;const g='MP4';
  const ver=d=>u8[d];
  const walk=(s,e,path,depth)=>{if(depth>12)return;let p=s,gd=0;
    while(p+8<=e&&gd++<20000){let sz=u32be(u8,p),h=8;const ty=ascii(u8,p+4,4);if(sz===1){sz=u64be(u8,p+8);h=16}else if(sz===0)sz=e-p;if(sz<h)break;const d=p+h,en=Math.min(e,p+sz);
      handle(ty,d,en,path,depth);p+=sz}};
  const handle=(ty,d,e,path,depth)=>{
    const P=path+'/'+ty;
    if(ty==='ftyp'){const comp=[];for(let i=d+8;i+4<=e;i+=4)comp.push(ascii(u8,i,4));put(R,g,'Major brand',ascii(u8,d,4));put(R,g,'Compatible brands',comp.join(', '))}
    else if(ty==='mdat'){mdats++;if(mdatPos<0)mdatPos=d;put(R,g,'mdat',fmtSize(e-d))}
    else if(ty==='moov'){moovPos=d;walk(d,e,P,depth+1)}
    else if(ty==='trak'){cur={};tracks.push(cur);walk(d,e,P,depth+1);cur=null}
    else if(ty==='mvhd'||ty==='tkhd'||ty==='mdhd'){const v=ver(d);const c=v?u64be(u8,d+4):u32be(u8,d+4),m=v?u64be(u8,d+12):u32be(u8,d+8);
      const cm=mac1904(c),mm=mac1904(m);
      if(ty==='mvhd'){const ts=v?u32be(u8,d+20):u32be(u8,d+12),du=v?u64be(u8,d+24):u32be(u8,d+16);put(R,g,'Movie created (mvhd)',cm?fmtDate(cm,{tz:'utc'}):'0 / '+t('g.unset'));put(R,g,'Movie modified (mvhd)',mm?fmtDate(mm,{tz:'utc'}):'0 / '+t('g.unset'));if(ts)put(R,g,t('g.duration'),fmtDur(du/ts));
        mvC=cm?{ms:cm,floating:false}:null;mvM=mm?{ms:mm,floating:false}:null;addEv(R,'create',mvC,'e.created','MP4 mvhd creation_time');addEv(R,'modify',mvM,'e.modified','MP4 mvhd modification_time');if(!c)addF(R,'low','media_zero',{})}
      else if(cur){if(ty==='tkhd'){cur.id=v?u32be(u8,d+20):u32be(u8,d+12);cur.w=u32be(u8,e-8)/65536;cur.h=u32be(u8,e-4)/65536;cur.c=cm;cur.m=mm}
        else{cur.ts=v?u32be(u8,d+20):u32be(u8,d+12);cur.dur=v?u64be(u8,d+24):u32be(u8,d+16);const l=u16be(u8,v?d+32:d+20);cur.lang=String.fromCharCode(((l>>10)&31)+96,((l>>5)&31)+96,(l&31)+96)}}}
    else if(ty==='hdlr'){const ht=ascii(u8,d+8,4);let nm=cstr(u8,d+24,e-d-24);if(nm&&nm.charCodeAt(0)===nm.length-1)nm=nm.slice(1);if(cur&&path.endsWith('mdia')){cur.type=ht;cur.hname=fixStr(nm)}else if(nm)put(R,g,'Handler '+ht,fixStr(nm))}
    else if(ty==='stsd'&&cur){const en=d+8;cur.fmt=ascii(u8,en+4,4);if(cur.type==='vide'){cur.vw=u16be(u8,en+32);cur.vh=u16be(u8,en+34);const cl=u8[en+50];if(cl&&cl<32)cur.comp=fixStr(ascii(u8,en+51,cl))}else if(cur.type==='soun'){cur.ch=u16be(u8,en+24);cur.sr=u32be(u8,en+32)>>>16}}
    else if(ty==='stts'&&cur){let n=u32be(u8,d+4),s=0;for(let i=0;i<Math.min(n,100000);i++)s+=u32be(u8,d+8+i*8);cur.samples=s}
    else if(ty==='elst'&&cur){cur.elst=u32be(u8,d+4)}
    else if(ty==='meta'){const qt=ascii(u8,d+4,4)==='hdlr'||ascii(u8,d+4,4)==='keys';walk(qt?d:d+4,e,P,depth+1)}
    else if(ty==='keys'){keys={};let p=d+8;const n=u32be(u8,d+4);for(let i=1;i<=n&&p+8<=e;i++){const sz=u32be(u8,p);keys[i]=utf8(u8.subarray(p+8,p+sz));p+=sz}}
    else if(path.endsWith('/ilst')){const name=/^[\x00-\x05]/.test(ty)?(keys[u32be(u8,d-4)]||ty):ty;
      let p=d;while(p+16<=e){const sz=u32be(u8,p),bt=ascii(u8,p+4,4);if(bt==='data'){const wt=u32be(u8,p+8)&0xFFFFFF,vd=p+16,ve=p+sz;let v;
        if(wt===1)v=utf8(u8.subarray(vd,ve));else if(wt===21){const l=ve-vd;v=l===1?(u8[vd]<<24>>24):l===2?(u16be(u8,vd)<<16>>16):l===4?s32be(u8,vd):u64be(u8,vd)}else if(wt===22)v=ve-vd===4?u32be(u8,vd):u8[vd];else if(wt===23)v=new DataView(u8.buffer,u8.byteOffset+vd,4).getFloat32(0);else if(wt===24)v=new DataView(u8.buffer,u8.byteOffset+vd,8).getFloat64(0);else v='['+fmtSize(ve-vd)+']';
        mp4Meta(R,name,v,'MP4 meta')}if(sz<8)break;p+=sz}}
    else if(ty.charCodeAt(0)===0xA9&&path.endsWith('udta')){const L=u16be(u8,d);const v=L>0&&L<=e-d-4?utf8(u8.subarray(d+4,d+4+L)):utf8(u8.subarray(d,e)).replace(/^[\s\S]{0,2}data[\s\S]{8}/,'');mp4Meta(R,ty,v.replace(/\0/g,''),'MP4 udta')}
    else if(ty==='loci'){let p=d+6;const nm=cstr(u8,p,200);p+=nm.length+2;const lon=s32be(u8,p)/65536,lat=s32be(u8,p+4)/65536;put(R,'MP4 metadata','loci',nm+' '+lat+','+lon);addLoc(R,lat,lon,'3GPP loci')}
    else if(['auth','titl','dscp','cprt','perf','gnre','albm'].includes(ty)&&path.endsWith('udta')){const v=utf8(u8.subarray(d+6,e)).replace(/\0/g,'');put(R,'MP4 metadata','3GPP '+ty,v);if(ty==='auth')addId(R,'author',v,'3GPP auth')}
    else if(ty==='XMP_'){applyXMP(R,utf8(u8.subarray(d,e)))}
    else if(ty==='uuid'){const id=hex(u8,d,16);if(id==='be7acfcb97a942e89c71999491e3afac')applyXMP(R,utf8(u8.subarray(d+16,e)));else put(R,g,'uuid '+id.slice(0,8),fmtSize(e-d))}
    else if(MP4C.has(ty))walk(d,e,P,depth+1);
  };
  walk(0,N,'',0);
  if(moovPos>=0&&mdatPos>=0)put(R,g,'Layout',moovPos<mdatPos?'moov → mdat (fast-start)':'mdat → moov');if(mdats>1)put(R,g,t('g.structwarn'),mdats+' mdat boxes');
  tracks.forEach((tr,i)=>{const kind=tr.type==='vide'?'video':tr.type==='soun'?'audio':tr.type||'?';const sec=tr.ts?tr.dur/tr.ts:null;
    const desc=[kind,tr.fmt,tr.vw?tr.vw+'×'+tr.vh:'',tr.samples&&sec&&tr.type==='vide'?(tr.samples/sec).toFixed(2)+' fps':'',tr.sr?tr.sr+' Hz':'',tr.ch?tr.ch+' ch':'',sec?fmtDur(sec):'',tr.lang&&tr.lang!=='und'?tr.lang:'',tr.comp?'"'+tr.comp+'"':'',tr.hname?'handler "'+tr.hname+'"':''].filter(Boolean).join(' · ');
    put(R,'MP4 '+t('g.tracks'),'#'+(tr.id||i+1),desc);if(tr.type==='vide'&&tr.vw&&!R.dims)R.dims={w:tr.vw,h:tr.vh};
    if(tr.c&&(!mvC||Math.abs(tr.c-mvC.ms)>2000))addEv(R,'create',{ms:tr.c,floating:false},'e.track_created','MP4 tkhd #'+(tr.id||i+1));
    if(tr.m&&(!mvM||Math.abs(tr.m-mvM.ms)>2000))addEv(R,'modify',{ms:tr.m,floating:false},'e.track_mod','MP4 tkhd #'+(tr.id||i+1));
    if(tr.elst>1)addF(R,'med','media_elst',{n:tr.elst,track:tr.id||i+1});if(tr.comp)checkSw(R,tr.comp);if(tr.hname)checkSw(R,tr.hname)});
  if(R._make||R._model)addId(R,'device',((R._model||'').toLowerCase().startsWith((R._make||'').toLowerCase())?R._model:((R._make||'')+' '+(R._model||''))).trim(),'MP4 metadata');
  checkOrder(R,mvC,mvM,'MP4 mvhd');
  if(!R.xmp)scanXMP(u8.subarray(0,Math.min(N,8e6)),R);scanExif(u8,R);
}
/* ---------- Matroska / WebM ---------- */
const EBN={0x1A45DFA3:'EBML',0x4282:'DocType',0x4287:'DocTypeVersion',0x18538067:'Segment',0x1549A966:'Info',0x4461:'DateUTC',0x4D80:'MuxingApp',0x5741:'WritingApp',0x7BA9:'Title',0x4489:'Duration',0x2AD7B1:'TimecodeScale',0x1654AE6B:'Tracks',0xAE:'TrackEntry',0x86:'CodecID',0x83:'TrackType',0x536E:'Name',0x22B59C:'Language',0xE0:'Video',0xB0:'PixelWidth',0xBA:'PixelHeight',0xE1:'Audio',0xB5:'SamplingFrequency',0x9F:'Channels',0x1254C367:'Tags',0x7373:'Tag',0x67C8:'SimpleTag',0x45A3:'TagName',0x4487:'TagString',0x1F43B675:'Cluster',0x1941A469:'Attachments',0x61A7:'AttachedFile',0x466E:'FileName',0x4660:'FileMimeType',0x1C53BB6B:'Cues',0x114D9B74:'SeekHead',0x1043A770:'Chapters',0x73A4:'SegmentUID'};
const EBC=new Set(['EBML','Segment','Info','Tracks','TrackEntry','Video','Audio','Tags','Tag','SimpleTag','Attachments','AttachedFile']);
function vint(u8,p,id){const b=u8[p];if(b===undefined)return null;let len=1,mask=0x80;while(len<=8&&!(b&mask)){mask>>=1;len++}if(len>8)return null;let v=id?b:(b&(mask-1));let ones=(b&(mask-1))===mask-1;for(let i=1;i<len;i++){v=v*256+u8[p+i];if(u8[p+i]!==255)ones=false}return{v,len,unk:!id&&ones}}
function pMKV(u8,R){
  let scale=1e6,dur=null,tn=0;let lastTag='';const g='Matroska';
  const walk=(s,e,depth)=>{let p=s,gd=0;while(p<e&&gd++<200000){const id=vint(u8,p,true);if(!id)break;const sz=vint(u8,p+id.len,false);if(!sz)break;const d=p+id.len+sz.len;const en=sz.unk?e:Math.min(e,d+sz.v);const nm=EBN[id.v];
    if(nm==='Cluster'){if(sz.unk)break;p=en;continue}
    if(nm&&EBC.has(nm)){if(nm==='TrackEntry')tn++;walk(d,en,depth+1)}
    else if(nm){const L=en-d;let v;
      if(['DocType','MuxingApp','WritingApp','Title','CodecID','Name','Language','TagName','TagString','FileName','FileMimeType'].includes(nm))v=utf8(u8.subarray(d,en)).replace(/\0+$/,'');
      else if(nm==='Duration'||nm==='SamplingFrequency')v=L===4?new DataView(u8.buffer,u8.byteOffset+d,4).getFloat32(0):new DataView(u8.buffer,u8.byteOffset+d,8).getFloat64(0);
      else if(nm==='DateUTC'){const ns=new DataView(u8.buffer,u8.byteOffset+d,8).getBigInt64(0);v=Date.UTC(2001,0,1)+Number(ns/1000000n)}
      else if(nm==='SegmentUID')v=hex(u8,d,L);else{v=0;for(let i=d;i<en&&i<d+8;i++)v=v*256+u8[i]}
      if(nm==='TimecodeScale')scale=v;else if(nm==='Duration')dur=v;
      else if(nm==='DateUTC'){put(R,g,'DateUTC',fmtDate(v,{tz:'utc'}));addEv(R,'create',{ms:v,floating:false},'e.created','Matroska DateUTC')}
      else if(nm==='MuxingApp'||nm==='WritingApp'){put(R,g,nm,v);addId(R,'software',v,'Matroska '+nm);checkSw(R,v)}
      else if(nm==='TagName')lastTag=v;else if(nm==='TagString'){put(R,'Matroska tags',lastTag||'?',v);if(/^(ARTIST|DIRECTOR|ENCODED_BY)$/i.test(lastTag))addId(R,'author',v,'Matroska tag '+lastTag);if(/^ENCODER$/i.test(lastTag)){addId(R,'software',v,'Matroska tag');checkSw(R,v)}if(/DATE/i.test(lastTag))addEv(R,'create',parseISO(v),'e.created','Matroska tag '+lastTag)}
      else put(R,nm==='DocType'||nm==='Title'||nm==='SegmentUID'?g:'Matroska '+t('g.tracks')+' #'+tn,nm,typeof v==='number'?+v.toFixed(3):v)}
    p=en}};
  walk(0,u8.length,0);if(dur)put(R,g,t('g.duration'),fmtDur(dur*scale/1e9));
}
function pAVI(u8,R){
  const walk=(s,e)=>riff(u8,s,e,(id,d,en)=>{
    if(id==='LIST'){const ty=ascii(u8,d,4);if(ty==='INFO')riffInfo(u8,d+4,en,R,'AVI INFO');else if(ty!=='movi')walk(d+4,en)}
    else if(id==='avih'){const us=u32le(u8,d);put(R,'AVI','fps',us?(1e6/us).toFixed(3):'?');put(R,'AVI','Frames',u32le(u8,d+16));const w=u32le(u8,d+32),h=u32le(u8,d+36);R.dims={w,h};put(R,'AVI',t('g.dims'),w+'×'+h);if(us)put(R,'AVI',t('g.duration'),fmtDur(u32le(u8,d+16)*us/1e6))}
    else if(id==='strh')put(R,'AVI','Stream '+ascii(u8,d,4),ascii(u8,d+4,4).replace(/\0/g,''));
    else if(id==='IDIT'){const v=latin1(u8.subarray(d,en)).replace(/\0/g,'').trim();put(R,'AVI','IDIT',v);addEv(R,'capture',parseAnyDate(v),'e.captured','AVI IDIT')}
    else if(id==='ISFT'){const v=latin1(u8.subarray(d,en)).replace(/\0/g,'');addId(R,'software',v,'AVI ISFT');checkSw(R,v)}});
  walk(12,u8.length);
}
/* ---------- Text / e-mail / chats / logs ---------- */
function decodeTextAuto(u8){
  if(u8[0]===0xEF&&u8[1]===0xBB&&u8[2]===0xBF)return{text:utf8(u8.subarray(3)),enc:'UTF-8 (BOM)'};
  if(u8[0]===0xFF&&u8[1]===0xFE)return{text:dec('utf-16le',u8.subarray(2)),enc:'UTF-16LE (BOM)'};
  if(u8[0]===0xFE&&u8[1]===0xFF)return{text:dec('utf-16be',u8.subarray(2)),enc:'UTF-16BE (BOM)'};
  let z0=0,z1=0;const n=Math.min(u8.length,4000);for(let i=0;i<n;i+=2){if(!u8[i])z0++;if(!u8[i+1])z1++}
  if(z1>n/4&&z0<n/40)return{text:dec('utf-16le',u8),enc:'UTF-16LE'};if(z0>n/4&&z1<n/40)return{text:dec('utf-16be',u8),enc:'UTF-16BE'};
  try{return{text:dec('utf-8',u8,true),enc:/[\x80-\xff]/.test(latin1(u8.subarray(0,20000)))?'UTF-8':'ASCII / UTF-8'}}catch(e){return{text:dec('windows-1252',u8),enc:'Windows-1252 / ISO-8859-1'}}
}
function decodeMime(s){
  return String(s).replace(/\?=\s+=\?/g,'?==?').replace(/=\?([^?]+)\?([BbQq])\?([^?]*)\?=/g,(m,cs,en,tx)=>{try{let bytes;
    if(/b/i.test(en)){const bin=atob(tx);bytes=Uint8Array.from(bin,c=>c.charCodeAt(0))}else{const q=tx.replace(/_/g,' ').replace(/=([0-9a-f]{2})/gi,(x,h)=>String.fromCharCode(parseInt(h,16)));bytes=Uint8Array.from(q,c=>c.charCodeAt(0))}
    return new TextDecoder(cs.toLowerCase()).decode(bytes)}catch(e){return m}});
}
const dom=a=>((String(a).match(/@([\w.\-]+)/)||[])[1]||'').toLowerCase();
function pEmail(text,R){
  const hb=text.search(/\r?\n\r?\n/);const head=text.slice(0,hb>0?hb:Math.min(text.length,100000)).replace(/\r?\n[ \t]+/g,' ');
  const H=[];head.split(/\r?\n/).forEach(l=>{const m=l.match(/^([\w-]+):\s*(.*)$/);if(m)H.push([m[1],m[2]])});
  const get=n=>H.filter(h=>h[0].toLowerCase()===n.toLowerCase()).map(h=>decodeMime(h[1]).trim());const g='E-mail';
  ['From','Sender','Reply-To','Return-Path','To','Cc','Bcc','Subject','Date','Message-ID','In-Reply-To','X-Mailer','User-Agent','X-Originating-IP','X-Sender-IP','Organization','Authentication-Results','Received-SPF','ARC-Authentication-Results','X-Priority','Content-Type','MIME-Version','X-MS-Exchange-Organization-AuthAs','X-Google-Smtp-Source'].forEach(k=>get(k).forEach(v=>put(R,g,k,v)));
  const refs=get('References')[0];if(refs)put(R,g,'References',(refs.match(/<[^>]+>/g)||[]).length+' message(s)');
  const from=get('From')[0]||'',rt=get('Reply-To')[0],rp=get('Return-Path')[0];
  if(from)addId(R,'sender',from,'E-mail From');get('Sender').forEach(v=>addId(R,'sender',v,'E-mail Sender'));
  ['To','Cc','Bcc'].forEach(k=>get(k).forEach(v=>v.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).forEach(a=>addId(R,'recipient',a.trim(),'E-mail '+k))));
  if(rt)addId(R,'replyto',rt,'E-mail Reply-To');[...get('X-Mailer'),...get('User-Agent')].forEach(v=>{addId(R,'software',v,'E-mail X-Mailer/User-Agent');checkSw(R,v)});
  [...get('X-Originating-IP'),...get('X-Sender-IP')].forEach(v=>addId(R,'ip',v.replace(/[\[\]]/g,''),'E-mail X-Originating-IP'));get('Organization').forEach(v=>addId(R,'company',v,'E-mail Organization'));
  get('Message-ID').forEach(v=>addId(R,'uid',v,'E-mail Message-ID'));
  const dt=parseAnyDate(get('Date')[0]);addEv(R,'comm',dt,'e.mail_date','E-mail Date',{detail:(get('Subject')[0]||'').slice(0,120)});
  if(rt&&from&&dom(rt)&&dom(from)&&dom(rt)!==dom(from))addF(R,'med','mail_reply',{a:dom(from),b:dom(rt)});
  if(rp&&from&&dom(rp)&&dom(from)&&dom(rp)!==dom(from))put(R,g,t('g.note'),'Return-Path domain ('+dom(rp)+') ≠ From ('+dom(from)+')');
  const auth=[...get('Authentication-Results'),...get('ARC-Authentication-Results'),...get('Received-SPF').map(x=>'spf='+x.split(/\s/)[0])].join(' ');
  const res=[];['spf','dkim','dmarc'].forEach(k=>{const m=auth.match(new RegExp('\\b'+k+'=(\\w+)','i'));if(m){put(R,g,k.toUpperCase(),m[1]);if(/fail|softfail|permerror|temperror/i.test(m[1]))res.push(k.toUpperCase()+'='+m[1])}});
  if(res.length)addF(R,'high','mail_auth',{res:res.join(', ')});
  const dk=get('DKIM-Signature')[0];if(dk)put(R,g,'DKIM d= / s=',((dk.match(/\bd=([^;\s]+)/)||[])[1]||'?')+' / '+((dk.match(/\bs=([^;\s]+)/)||[])[1]||'?'));
  const rec=get('Received').reverse();let prev=null,anom=0;
  rec.forEach((r,i)=>{const fr=(r.match(/from\s+([^\s;]+)(?:\s+\(([^)]*)\))?/i)||[]);const by=(r.match(/\bby\s+([^\s;]+)/i)||[])[1]||'?';const w=(r.match(/\bwith\s+([^\s;]+)/i)||[])[1]||'';
    const ip=((fr[2]||'')+' '+(fr[1]||'')).match(/\[?((?:\d{1,3}\.){3}\d{1,3}|[0-9a-f]{1,4}(?::[0-9a-f]{0,4}){2,7})\]?/i);const d=parseAnyDate(r.slice(r.lastIndexOf(';')+1));
    put(R,'E-mail · '+t('g.route'),t('g.hop')+' '+(i+1),'from '+(fr[1]||'?')+(ip?' ['+ip[1]+']':'')+' by '+by+(w?' with '+w:'')+(d?' — '+fmtDate(d.ms):''));
    if(ip&&!/^(10\.|127\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip[1]))addId(R,'ip',ip[1],'E-mail Received hop '+(i+1));
    addEv(R,'comm',d,'e.mail_hop','E-mail Received',{lp:{n:i+1,by:by.slice(0,50)},detail:'from '+(fr[1]||'?')+(ip?' ['+ip[1]+']':'')});
    if(d&&prev&&d.ms<prev-5*60000)anom++;if(d)prev=d.ms});
  if(dt&&prev&&rec.length){const first=parseAnyDate(rec[0].slice(rec[0].lastIndexOf(';')+1));if(first&&Math.abs(first.ms-dt.ms)>24*3600000)anom++}
  if(anom)addF(R,'med','mail_hops',{n:anom});
  const att=new Set();text.replace(/Content-Disposition:\s*(?:attachment|inline);[^\n]*(?:\n[ \t][^\n]*)*/gi,x=>{const m=x.match(/filename\*?=(?:"([^"]+)"|([^;\s]+))/i);if(m)att.add(decodeMime(m[1]||m[2]))});
  text.replace(/Content-Type:[^\n]*name="([^"]+)"/gi,(x,n)=>att.add(decodeMime(n)));
  if(att.size){put(R,'E-mail · '+t('g.attachments'),String(att.size),[...att].join('\n'));R.attach.push(...att)}
}
const WA_RE=/^‎?\[?(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4}),?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([AaPp]\.?\s?[Mm]\.?)?\]?\s*(?:-|–)?\s*([^:\n]{1,60}?):\s(.*)$/;
function pChat(lines,R){R.flags.chat=true;
  const ms=[];let dmy=0,mdy=0;
  for(const l of lines){const m=l.match(WA_RE);if(m){ms.push(m);if(+m[1]>12)dmy++;if(+m[2]>12)mdy++}}
  const order=mdy>dmy?'mdy':'dmy';put(R,'Chat',t('g.chatfmt'),'WhatsApp-style export · '+order.toUpperCase()+(dmy||mdy?'':' ('+t('g.assumed')+')'));
  const cnt={};let n=0;
  for(const m of ms){let d=+m[1],mo=+m[2];if(order==='mdy'){[d,mo]=[mo,d]}let y=+m[3];if(y<100)y+=2000;let h=+m[4];const ap=(m[7]||'').toLowerCase();if(ap.startsWith('p')&&h<12)h+=12;if(ap.startsWith('a')&&h===12)h=0;
    const who=m[8].replace(/^‎/,'').trim(),msg=m[9];cnt[who]=(cnt[who]||0)+1;
    const att=msg.match(/<(?:attached|anexado|adjunto|joint|allegato|załączono|angehängt)?:?\s*([^>]+\.\w{2,4})>|([\w\-]+\.(?:jpe?g|png|mp4|opus|ogg|pdf|webp|mp3|m4a|docx?|xlsx?|vcf|3gp))\s*\((?:file attached|arquivo anexado|archivo adjunto|fichier joint|file allegato|plik załączony|Datei angehängt)\)/i);
    if(att)R.attach.push((att[1]||att[2]).trim());
    if(n++<5000)addEv(R,'comm',{ms:mkLocal(y,mo,d,h,+m[5],+m[6]||0),floating:true},'e.message','Chat',{lp:{who:who.slice(0,40)},detail:msg.slice(0,160),conf:'medium'})}
  Object.keys(cnt).forEach(w=>addId(R,'participant',w,'Chat'));put(R,'Chat',t('g.messages'),ms.length);put(R,'Chat',t('g.participants'),Object.entries(cnt).map(([a,b])=>a+': '+b).join('\n'));
  if(R.attach.length)put(R,'Chat',t('g.attachments'),R.attach.slice(0,200).join('\n'));
}
const HOMO=/[A-Za-z][Ѐ-ӿͰ-Ͽ]|[Ѐ-ӿͰ-Ͽ][A-Za-z]/;
function pText(u8,R,det){
  const {text,enc}=decodeTextAuto(u8.length>25e6?u8.subarray(0,25e6):u8);const g=t('g.text');R.text=text.slice(0,4e6);
  put(R,g,t('g.encoding'),enc);const lines=text.split(/\r\n|\n|\r/);put(R,g,t('g.lines'),lines.length);put(R,g,t('g.chars'),text.length);put(R,g,t('g.words'),(text.match(/\S+/g)||[]).length);
  const crlf=(text.match(/\r\n/g)||[]).length,lf=(text.match(/(?<!\r)\n/g)||[]).length,cr=(text.match(/\r(?!\n)/g)||[]).length;
  put(R,g,t('g.eol'),`CRLF ${crlf} · LF ${lf} · CR ${cr}`);if([crlf,lf,cr].filter(x=>x>0).length>1)addF(R,'low','mixed_eol',{a:crlf,b:lf,c:cr});
  const zw=(text.slice(1).match(/[​-‍⁠﻿᠎⁡-⁤]/g)||[]).length;if(zw)addF(R,'med','hidden_chars',{n:zw});
  const bidi=(text.match(/[‪-‮⁦-⁩]/g)||[]).length;if(bidi)addF(R,'high','bidi',{n:bidi});
  const words=text.match(/[\p{L}]{3,}/gu)||[];const hg=words.filter(w=>HOMO.test(w));if(hg.length)addF(R,'med','homoglyph',{n:hg.length,ex:hg.slice(0,3).join(', ')});
  const ctl=(text.match(/[\x00-\x08\x0B\x0E-\x1F\x7F]/g)||[]).length;if(ctl)put(R,g,t('g.control'),ctl);
  const hk=webHooks(text,R);if(hk==='har')return;
  if(hk!=='mhtml'&&(det.fmt==='eml'||/^(Received|Return-Path|Delivered-To|Message-ID):/im.test(text.slice(0,4000))))pEmail(text,R);
  if(/^\{\\rtf/.test(text))pRTF(text,R);
  const chatN=lines.slice(0,400).filter(l=>WA_RE.test(l)).length;if(chatN>=3)pChat(lines,R);
  // indicators
  const IOC={email:/[\w.+\-]+@[\w\-]+(?:\.[\w\-]+)+/g,url:/\bhttps?:\/\/[^\s<>"')\]]+/gi,ipv4:/\b(?:25[0-5]|2[0-4]\d|1?\d?\d)(?:\.(?:25[0-5]|2[0-4]\d|1?\d?\d)){3}\b/g,phone:/(?<![\w.])(?:\+\d{1,3}[\s.\-]?)?\(?\d{2,3}\)?[\s.\-]?\d{4,5}[\s.\-]\d{4}(?![\w])/g,hash:/\b(?:[a-f0-9]{64}|[a-f0-9]{40}|[a-f0-9]{32})\b/gi};
  const sample=text.length>5e6?text.slice(0,5e6):text;
  for(const k in IOC){const v=[...new Set(sample.match(IOC[k])||[])];if(!v.length)continue;put(R,t('g.indicators'),t('ioc.'+k)+' ('+v.length+')',v.slice(0,80).join('\n'));
    if(k==='url')R.urls.push(...v.slice(0,200));if(k==='email')R.emails.push(...v.slice(0,100));if(k==='phone')R.phones.push(...v.slice(0,100).map(x=>x.trim()));
    if(k==='email')v.slice(0,40).forEach(x=>addId(R,'email',x,t('g.content')));if(k==='ipv4')v.slice(0,40).forEach(x=>addId(R,'ip',x,t('g.content')));if(k==='phone')v.slice(0,40).forEach(x=>addId(R,'phone',x.trim(),t('g.content')))}
  [...sample.matchAll(/(?<![\d.])(-?\d{1,2}\.\d{4,})\s*,\s*(-?\d{1,3}\.\d{4,})(?![\d.])/g)].slice(0,50).forEach(m=>addLoc(R,+m[1],+m[2],t('g.content')));
  // log lines / dated lines
  if(chatN<3){let n=0,logs=0;const isoL=/^\s*\[?(\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:[.,]\d+)?(?:Z|[+-]\d{2}:?\d{2})?)\]?\s*(.*)$/;
    for(const l of lines){const m=l.match(isoL);if(m){logs++;if(n++<3000)addEv(R,'content',parseISO(m[1]),'e.log_line',t('g.content'),{detail:m[2].slice(0,160),conf:'medium'})}}
    if(logs<5){R.events=R.events.filter(e=>e.label!=='e.log_line');
      const dm=[...sample.matchAll(/\b(\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2})?)?)\b|\b(\d{1,2})\/(\d{1,2})\/(\d{4})(?:,?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?\b/g)].slice(0,300);
      dm.forEach(m=>{let d=null;if(m[1])d=parseISO(m[1]);else if(+m[2]<=31&&+m[3]<=12)d={ms:mkLocal(+m[4],+m[3],+m[2],+m[5]||0,+m[6]||0,+m[7]||0),floating:true};
        const ctx=sample.slice(Math.max(0,m.index-50),m.index+70).replace(/\s+/g,' ');addEv(R,'content',d,'e.mention',t('g.content'),{detail:ctx,conf:'low'})})}
    else put(R,g,t('g.loglines'),logs)}
}
/* ---------- filename patterns ---------- */
const NAMEP=[
  [/(?:IMG|VID|AUD|PTT|DOC|STK)-(\d{4})(\d{2})(\d{2})-WA\d+/i,'WhatsApp'],
  [/WhatsApp (?:Image|Video|Audio|Ptt|Imagem|Vídeo|Áudio|Imagen) (\d{4})-(\d{2})-(\d{2}) (?:at|às|a las|à|alle|o|um) (\d{1,2})\.(\d{2})\.(\d{2})/i,'WhatsApp'],
  [/Screenshot[_ \-](\d{4})-?(\d{2})-?(\d{2})[_ \-](\d{2})-?(\d{2})-?(\d{2})/i,'Screenshot'],
  [/(?:Captura de (?:tela|pantalla)|Capture d.écran|Zrzut ekranu|Bildschirmfoto)[ _\-]?(\d{4})-(\d{2})-(\d{2})[^\d]{1,12}(\d{1,2})[.:\-h](\d{2})[.:\-m](\d{2})/i,'Screenshot'],
  [/Screen Shot (\d{4})-(\d{2})-(\d{2}) at (\d{1,2})\.(\d{2})\.(\d{2})/i,'Screenshot'],
  [/photo_(\d{4})-(\d{2})-(\d{2})_(\d{2})-(\d{2})-(\d{2})/i,'Telegram'],
  [/signal-(\d{4})-(\d{2})-(\d{2})-(\d{2})(\d{2})(\d{2})/i,'Signal'],
  [/(?:IMG|VID|PXL|MVIMG|PANO|BURST\d*)_(\d{4})(\d{2})(\d{2})_(\d{2})(\d{2})(\d{2})/i,'Camera'],
  [/(?:Recording|Gravação|Grabación|Voice)[_ ](\d{4})(\d{2})(\d{2})[_ ](\d{2})(\d{2})(\d{2})/i,'Recorder'],
  [/(?:^|[^\d])(\d{4})(\d{2})(\d{2})_(\d{2})(\d{2})(\d{2})(?:[^\d]|$)/,'Camera']];
function nameInfo(name,R){
  for(const [re,ch] of NAMEP){const m=name.match(re);if(!m)continue;const y=+m[1];if(!validYear(y)||+m[2]>12||+m[3]>31)continue;
    const d={ms:mkLocal(y,+m[2],+m[3],+m[4]||0,+m[5]||0,+m[6]||0),floating:true};addEv(R,'fs',d,'e.name_date',t('g.filename'),{detail:ch+(m[4]?'':' ('+t('g.dateonly')+')'),conf:'medium'});
    put(R,t('g.file'),t('g.namepattern'),ch);if(ch!=='Camera'&&ch!=='Recorder')addF(R,'info','src_channel',{ch});return}
}
