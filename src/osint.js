/* ================= TARGET INVESTIGATION: URLs, phones, e-mails ================= */
const TFIND={u_invalid:'high',u_userinfo:'high',u_idn_mixed:'high',u_lookalike:'high',u_typo:'high',u_data:'high',u_govspoof:'high',
  u_ip:'med',u_shortener:'med',u_tld:'med',u_redirect:'med',u_dga:'med',u_file:'med',u_brandword:'med',
  u_http:'low',u_port:'low',u_keywords:'low',u_long:'low',u_encoded:'low',
  u_idn:'info',u_private:'info',u_tracking:'info',u_email:'info',u_b64:'info',
  p_invalid:'high',p_premium:'med',p_oldmobile:'low',p_pattern:'low',p_tollfree:'info',p_shared:'info',p_service:'info',p_foreign:'info',p_telemkt:'info',p_voip:'info',
  m_invalid:'high',m_disposable:'high',m_lookalike:'high',m_idn:'high',m_typo:'med',m_display:'med',m_tld:'med',m_random:'low',m_free:'info',m_role:'info',m_plus:'info'};
const BRANDS=['google','gmail','youtube','facebook','instagram','whatsapp','apple','icloud','microsoft','outlook','hotmail','office','paypal','amazon','netflix','mercadolivre','mercadopago','nubank','itau','bradesco','santander','caixa','bancodobrasil','picpay','receita','correios','serasa','linkedin','twitter','tiktok','telegram','binance','coinbase','dropbox','adobe','yahoo','magalu','americanas','shopee','aliexpress','ebay','fedex','visa','mastercard','steam','discord','spotify','github','docusign','wetransfer','booking','airbnb','uber','ifood','sicoob','sicredi','banrisul','safra','btgpactual','xpinvestimentos'];
const BRAND_OK=new Set(['google.com','googleusercontent.com','googleapis.com','gstatic.com','googlemail.com','google.com.br','gmail.com','youtube.com','youtu.be','facebook.com','facebookmail.com','fbcdn.net','fb.com','instagram.com','cdninstagram.com','whatsapp.com','whatsapp.net','apple.com','icloud.com','icloud-content.com','microsoft.com','microsoftonline.com','outlook.com','hotmail.com','office.com','office365.com','live.com','paypal.com','paypal-objects.com','amazon.com','amazon.com.br','amazonaws.com','netflix.com','nflxext.com','mercadolivre.com.br','mercadolibre.com','mercadopago.com.br','mercadopago.com','nubank.com.br','itau.com.br','bradesco.com.br','santander.com.br','caixa.gov.br','bb.com.br','bancodobrasil.com.br','picpay.com','correios.com.br','serasa.com.br','serasaexperian.com.br','linkedin.com','twitter.com','x.com','tiktok.com','telegram.org','t.me','binance.com','coinbase.com','dropbox.com','adobe.com','yahoo.com','magazineluiza.com.br','magalu.com','americanas.com.br','shopee.com.br','aliexpress.com','ebay.com','fedex.com','visa.com','mastercard.com','steampowered.com','steamcommunity.com','discord.com','discord.gg','spotify.com','github.com','githubusercontent.com','docusign.net','docusign.com','wetransfer.com','booking.com','airbnb.com','uber.com','ifood.com.br','sicoob.com.br','sicredi.com.br','banrisul.com.br','safra.com.br','btgpactual.com','xpi.com.br']);
const SHORTENERS=new Set(['bit.ly','tinyurl.com','t.co','goo.gl','ow.ly','is.gd','buff.ly','rebrand.ly','cutt.ly','shorturl.at','tiny.cc','rb.gy','bl.ink','s.id','v.gd','t.ly','encurtador.com.br','abre.ai','l.ead.me','lnkd.in','fb.me','tr.im','x.co','bitly.com','shorte.st','adf.ly','qrco.de','linktr.ee','encr.pw','urless.in','tiny.one']);
const SUSP_TLD=new Set(['zip','mov','xyz','top','click','link','work','gq','tk','ml','cf','ga','cam','rest','country','kim','loan','men','date','win','review','stream','download','racing','icu','buzz','monster','cyou','sbs','cfd','lol','quest','support','live','online','site','website','shop','store','vip','pw','su','ru.com']);
const PSL2=new Set(['com.br','net.br','org.br','gov.br','edu.br','mil.br','art.br','blog.br','app.br','adv.br','eng.br','jus.br','leg.br','mp.br','ind.br','tv.br','co.uk','org.uk','ac.uk','gov.uk','com.au','net.au','org.au','co.jp','ne.jp','com.mx','gob.mx','com.ar','gob.ar','com.co','com.pe','com.uy','com.py','com.pt','co.za','co.in','com.es','com.pl','net.pl','org.pl','com.tr','com.cn','co.kr','gouv.fr','com.de','co.nz','com.sg','com.hk']);
const FREE_MAIL=new Set(['gmail.com','googlemail.com','outlook.com','outlook.com.br','hotmail.com','hotmail.com.br','live.com','msn.com','yahoo.com','yahoo.com.br','icloud.com','me.com','mac.com','aol.com','proton.me','protonmail.com','gmx.com','gmx.de','web.de','mail.ru','yandex.ru','yandex.com','zoho.com','uol.com.br','bol.com.br','terra.com.br','ig.com.br','globo.com','r7.com','tutanota.com','tuta.io','fastmail.com','orange.fr','free.fr','laposte.net','libero.it','virgilio.it','wp.pl','o2.pl','onet.pl','interia.pl','t-online.de','yahoo.es','hotmail.es','hotmail.fr','hotmail.it']);
const DISPOSABLE=new Set(['mailinator.com','guerrillamail.com','guerrillamail.info','sharklasers.com','10minutemail.com','temp-mail.org','tempmail.com','yopmail.com','throwawaymail.com','trashmail.com','getnada.com','dispostable.com','maildrop.cc','mohmal.com','fakeinbox.com','emailondeck.com','mintemail.com','tempail.com','mailnesia.com','mytemp.email','tmpmail.org','1secmail.com','burnermail.io','spamgourmet.com','mailcatch.com','inboxkitten.com','tempr.email','discard.email','moakt.com','minuteinbox.com','tempmailo.com','emailfake.com','grr.la','guerrillamailblock.com','spam4.me','mailpoof.com','temp-mail.io','tempmail.dev','cryptogmail.com','33mail.com']);
const TRACK_P=/^(utm_\w+|fbclid|gclid|dclid|gbraid|wbraid|msclkid|mc_eid|mc_cid|igshid|yclid|_hsenc|_hsmi|mkt_tok|ttclid|twclid|li_fat_id|epik|s_cid|cmpid|trk|ref_src|ref_url|spm|scid|vero_id|oly_\w+|_ga|_gl)$/i;
const REDIR_P=/^(url|u|uri|redirect|redirect_uri|redirect_url|redir|next|target|dest|destination|continue|return|returnurl|return_to|returnto|goto|link|out|r|q|to|forward|ref|site|page|go|l)$/i;
const SUSP_WORDS=/(login|log-in|signin|sign-in|verify|verifica|validar|valida|secure|seguro|update|atualiza|account|conta|confirm|confirmar|senha|password|banking|bank|wallet|recover|recupera|unlock|desbloq|suporte|support|billing|fatura|boleto|pagamento|payment|premio|prêmio|bonus|gift|reward|resgate|sorteio|limite|cadastro|regulariz|token|2fa|webmail)/i;
const DANGER_EXT=/\.(exe|scr|msi|bat|cmd|ps1|vbs|vbe|js|jse|jar|apk|dmg|pkg|iso|img|lnk|hta|zip|rar|7z|cab|docm|xlsm|pptm)$/i;
const CC_RAW='1:US,7:RU,20:EG,27:ZA,30:GR,31:NL,32:BE,33:FR,34:ES,36:HU,39:IT,40:RO,41:CH,43:AT,44:GB,45:DK,46:SE,47:NO,48:PL,49:DE,51:PE,52:MX,53:CU,54:AR,55:BR,56:CL,57:CO,58:VE,60:MY,61:AU,62:ID,63:PH,64:NZ,65:SG,66:TH,81:JP,82:KR,84:VN,86:CN,90:TR,91:IN,92:PK,93:AF,94:LK,95:MM,98:IR,211:SS,212:MA,213:DZ,216:TN,218:LY,220:GM,221:SN,222:MR,223:ML,224:GN,225:CI,226:BF,227:NE,228:TG,229:BJ,230:MU,231:LR,232:SL,233:GH,234:NG,235:TD,236:CF,237:CM,238:CV,239:ST,240:GQ,241:GA,242:CG,243:CD,244:AO,245:GW,248:SC,249:SD,250:RW,251:ET,252:SO,253:DJ,254:KE,255:TZ,256:UG,257:BI,258:MZ,260:ZM,261:MG,262:RE,263:ZW,264:NA,265:MW,266:LS,267:BW,268:SZ,269:KM,290:SH,291:ER,297:AW,298:FO,299:GL,350:GI,351:PT,352:LU,353:IE,354:IS,355:AL,356:MT,357:CY,358:FI,359:BG,370:LT,371:LV,372:EE,373:MD,374:AM,375:BY,376:AD,377:MC,378:SM,380:UA,381:RS,382:ME,383:XK,385:HR,386:SI,387:BA,389:MK,420:CZ,421:SK,423:LI,500:FK,501:BZ,502:GT,503:SV,504:HN,505:NI,506:CR,507:PA,509:HT,590:GP,591:BO,592:GY,593:EC,594:GF,595:PY,596:MQ,597:SR,598:UY,599:CW,670:TL,673:BN,674:NR,675:PG,676:TO,677:SB,678:VU,679:FJ,680:PW,685:WS,686:KI,687:NC,689:PF,691:FM,692:MH,850:KP,852:HK,853:MO,855:KH,856:LA,880:BD,886:TW,960:MV,961:LB,962:JO,963:SY,964:IQ,965:KW,966:SA,967:YE,968:OM,970:PS,971:AE,972:IL,973:BH,974:QA,975:BT,976:MN,977:NP,992:TJ,993:TM,994:AZ,995:GE,996:KG,998:UZ';
const CC=Object.fromEntries(CC_RAW.split(',').map(x=>x.split(':')));
const DDD={11:'SP · São Paulo',12:'SP · São José dos Campos / Vale do Paraíba',13:'SP · Santos / Baixada Santista',14:'SP · Bauru / Marília',15:'SP · Sorocaba',16:'SP · Ribeirão Preto / Franca',17:'SP · São José do Rio Preto',18:'SP · Presidente Prudente',19:'SP · Campinas / Piracicaba',21:'RJ · Rio de Janeiro',22:'RJ · Campos dos Goytacazes / Região dos Lagos',24:'RJ · Volta Redonda / Petrópolis',27:'ES · Vitória',28:'ES · Cachoeiro de Itapemirim',31:'MG · Belo Horizonte',32:'MG · Juiz de Fora',33:'MG · Governador Valadares',34:'MG · Uberlândia / Uberaba / Triângulo Mineiro',35:'MG · Poços de Caldas / Varginha / Sul de Minas',37:'MG · Divinópolis',38:'MG · Montes Claros',41:'PR · Curitiba',42:'PR · Ponta Grossa',43:'PR · Londrina',44:'PR · Maringá',45:'PR · Cascavel / Foz do Iguaçu',46:'PR · Francisco Beltrão / Pato Branco',47:'SC · Joinville / Blumenau',48:'SC · Florianópolis',49:'SC · Chapecó / Lages',51:'RS · Porto Alegre',53:'RS · Pelotas',54:'RS · Caxias do Sul',55:'RS · Santa Maria',61:'DF · Brasília',62:'GO · Goiânia',63:'TO · Palmas',64:'GO · Rio Verde',65:'MT · Cuiabá',66:'MT · Rondonópolis',67:'MS · Campo Grande',68:'AC · Rio Branco',69:'RO · Porto Velho',71:'BA · Salvador',73:'BA · Ilhéus / Itabuna',74:'BA · Juazeiro',75:'BA · Feira de Santana',77:'BA · Vitória da Conquista / Barreiras',79:'SE · Aracaju',81:'PE · Recife',82:'AL · Maceió',83:'PB · João Pessoa',84:'RN · Natal',85:'CE · Fortaleza',86:'PI · Teresina',87:'PE · Petrolina',88:'CE · Juazeiro do Norte',89:'PI · Picos',91:'PA · Belém',92:'AM · Manaus',93:'PA · Santarém',94:'PA · Marabá',95:'RR · Boa Vista',96:'AP · Macapá',97:'AM · Tefé',98:'MA · São Luís',99:'MA · Imperatriz'};
const BR_SERVICE={100:'Disque Direitos Humanos',128:'Emergência (Mercosul)',153:'Guarda Municipal',156:'Serviços municipais',180:'Central de Atendimento à Mulher',181:'Disque Denúncia',188:'CVV',190:'Polícia Militar',191:'Polícia Rodoviária Federal',192:'SAMU',193:'Corpo de Bombeiros',194:'Polícia Federal',197:'Polícia Civil',198:'Polícia Rodoviária Estadual',199:'Defesa Civil'};
const NSN_LEN={BR:[10,11],US:[10,10],PT:[9,9],ES:[9,9],FR:[9,9],IT:[6,11],PL:[9,9],DE:[5,13],GB:[9,10],AR:[10,10],MX:[10,10],CL:[9,9],CO:[10,10],PE:[8,9],UY:[8,8],PY:[9,9]};
function regionName(iso,L){try{return new Intl.DisplayNames([L||S.settings.lang],{type:'region'}).of(iso)||iso}catch(e){return iso}}
function lev(a,b){if(a===b)return 0;const m=a.length,n=b.length;if(!m)return n;if(!n)return m;let p=Array.from({length:n+1},(x,i)=>i);for(let i=1;i<=m;i++){const c=[i];for(let j=1;j<=n;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=c}return p[n]}
function punyDecode(input){
  const base=36,tMin=1,tMax=26,skew=38,damp=700;const out=[];let i=0,n=128,bias=72;let b=input.lastIndexOf('-');if(b<0)b=0;for(let j=0;j<b;j++)out.push(input.charCodeAt(j));
  const adapt=(d,num,first)=>{let k=0;d=first?Math.floor(d/damp):d>>1;d+=Math.floor(d/num);for(;d>((base-tMin)*tMax)>>1;k+=base)d=Math.floor(d/(base-tMin));return Math.floor(k+(base-tMin+1)*d/(d+skew))};
  for(let idx=b>0?b+1:0;idx<input.length;){const oi=i;for(let w=1,k=base;;k+=base){if(idx>=input.length)throw new Error('puny');const c=input.charCodeAt(idx++);const d=c-48<10?c-22:c-65<26?c-65:c-97<26?c-97:base;if(d>=base)throw new Error('puny');i+=d*w;const tt=k<=bias?tMin:k>=bias+tMax?tMax:k-bias;if(d<tt)break;w*=base-tt}
    const L=out.length+1;bias=adapt(i-oi,L,oi===0);n+=Math.floor(i/L);i%=L;out.splice(i++,0,n)}
  return String.fromCodePoint(...out);
}
const toUnicodeHost=h=>h.split('.').map(l=>{if(!/^xn--/i.test(l))return l;try{return punyDecode(l.slice(4).toLowerCase())}catch(e){return l}}).join('.');
function registrable(host){const p=host.split('.');if(p.length<=2)return host;const l2=p.slice(-2).join('.');return PSL2.has(l2)?p.slice(-3).join('.'):l2}
function strEntropy(s){const c={};for(const ch of s)c[ch]=(c[ch]||0)+1;let h=0;for(const k in c){const p=c[k]/s.length;h-=p*Math.log2(p)}return h}
function scripts(s){const o=[];if(/\p{Script=Latin}/u.test(s))o.push('Latin');if(/\p{Script=Cyrillic}/u.test(s))o.push('Cyrillic');if(/\p{Script=Greek}/u.test(s))o.push('Greek');if(/\p{Script=Armenian}/u.test(s))o.push('Armenian');if(/\p{Script=Han}/u.test(s))o.push('Han');if(/\p{Script=Arabic}/u.test(s))o.push('Arabic');if(/\p{Script=Hebrew}/u.test(s))o.push('Hebrew');return o}
const deconfuse=s=>s.replace(/rn/g,'m').replace(/vv/g,'w').replace(/0/g,'o').replace(/1/g,'l').replace(/3/g,'e').replace(/5/g,'s').replace(/4/g,'a').replace(/7/g,'t').replace(/8/g,'b').replace(/[-_.]/g,'');
function brandCheck(host,F,pref){
  const reg=registrable(host),label=reg.split('.')[0],asciiHost=host.toLowerCase();if(BRAND_OK.has(reg)||reg.endsWith('.gov.br'))return;
  for(const b of BRANDS){
    const sub=asciiHost.slice(0,Math.max(0,asciiHost.length-reg.length));
    if(sub.split(/[.\-]/).includes(b)||(sub.includes(b+'.')&&b.length>=5)){F.push({k:pref+'lookalike',p:{brand:b,host}});return}
    if(label!==b&&label.includes(b)&&b.length>=4){F.push({k:/[-_]/.test(label)||SUSP_WORDS.test(label)?pref+'lookalike':(pref==='u_'?'u_brandword':pref+'lookalike'),p:{brand:b,host}});return}
    const dl=deconfuse(label);if(label!==b&&(dl===b||(b.length>=6&&lev(label,b)<=2)||(b.length>=4&&b.length<6&&lev(label,b)===1&&label.length===b.length))){F.push({k:pref==='u_'?'u_typo':'m_lookalike',p:{brand:b,host}});return}
  }
  if(/(^|\.)gov\.br\./.test(asciiHost)||/(^|[.\-])govbr[.\-]/.test(asciiHost))F.push({k:'u_govspoof',p:{host}});
}
function tryB64(v){if(!/^[A-Za-z0-9+/_\-]{16,}={0,2}$/.test(v))return null;try{const s=atob(v.replace(/-/g,'+').replace(/_/g,'/'));const pr=(s.match(/[\x20-\x7e\n\r\t]/g)||[]).length/s.length;return pr>0.9?s:null}catch(e){return null}}
function analyzeURL(raw,depth=0){
  let s=String(raw).trim().replace(/^["'<(]+|[>"')\].,;]+$/g,'');const F=[],R={kind:'url',input:raw,params:[],nested:[],links:[]};
  if(/^(javascript|data|vbscript):/i.test(s)){F.push({k:'u_data',p:{scheme:s.split(':')[0]}});R.href=s.slice(0,300);R.findings=F;return R}
  if(!/^[a-z][a-z0-9+.\-]*:\/\//i.test(s))s=(s.startsWith('//')?'https:':'https://')+s;
  let u;try{u=new URL(s)}catch(e){F.push({k:'u_invalid',p:{}});R.findings=F;R.href=s;return R}
  R.href=u.href;R.scheme=u.protocol.replace(':','');R.host=u.hostname.toLowerCase();R.hostU=toUnicodeHost(R.host);R.port=u.port;R.path=decodeURIComponentSafe(u.pathname);R.fragment=u.hash;
  R.isIP=/^\d{1,3}(\.\d{1,3}){3}$/.test(R.host)||R.host.startsWith('[');R.reg=R.isIP?R.host:registrable(R.host);R.tld=R.isIP?'':R.host.split('.').pop();R.subs=R.isIP?[]:R.host.slice(0,Math.max(0,R.host.length-R.reg.length-1)).split('.').filter(Boolean);
  if(u.username||u.password||/@/.test(s.split('/')[2]||''))F.push({k:'u_userinfo',p:{user:decodeURIComponentSafe(u.username)}});
  if(R.isIP){F.push({k:'u_ip',p:{ip:R.host}});if(/^(10\.|127\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/.test(R.host))F.push({k:'u_private',p:{}})}
  if(R.hostU!==R.host){const sc=scripts(R.hostU.replace(/[.\-0-9]/g,''));F.push(sc.length>1||(sc.length===1&&sc[0]!=='Latin'&&/[a-z]/.test(R.host.replace(/xn--[a-z0-9\-]+/g,'')))?{k:'u_idn_mixed',p:{u:R.hostU,sc:sc.join('+')}}:{k:'u_idn',p:{u:R.hostU}})}
  if(!R.isIP){const dc=deconfuseIDN(R.hostU);if(R.hostU!==R.host&&dc!==R.host&&(BRAND_OK.has(registrable(dc))||BRANDS.includes(registrable(dc).split('.')[0])))F.push({k:'u_lookalike',p:{brand:registrable(dc),host:R.hostU}});else brandCheck(dc,F,'u_')}
  if(SHORTENERS.has(R.host)||SHORTENERS.has(R.reg))F.push({k:'u_shortener',p:{host:R.host}});
  if(R.scheme==='http')F.push({k:'u_http',p:{}});
  if(R.port&&!['80','443'].includes(R.port))F.push({k:'u_port',p:{port:R.port}});
  if(SUSP_TLD.has(R.tld))F.push({k:'u_tld',p:{tld:'.'+R.tld}});
  const kw=((R.subs.join('.')+' '+R.path).match(SUSP_WORDS)||[]);if(kw.length)F.push({k:'u_keywords',p:{w:kw[0]}});
  if(R.href.length>200||R.subs.length>=4)F.push({k:'u_long',p:{n:R.href.length,s:R.subs.length}});
  const lbl=(R.reg||'').split('.')[0];if(!R.isIP&&lbl.length>=10&&strEntropy(lbl)>=3.4&&((lbl.match(/[aeiou]/g)||[]).length/lbl.length<0.28||/\d.*[a-z].*\d/.test(lbl)))F.push({k:'u_dga',p:{l:lbl}});
  if(DANGER_EXT.test(u.pathname))F.push({k:'u_file',p:{ext:u.pathname.split('.').pop()}});
  if((u.href.match(/%[0-9a-f]{2}/gi)||[]).length>12)F.push({k:'u_encoded',p:{}});
  const track=[];
  for(const [k,v] of u.searchParams.entries()){let dec=null;const b=tryB64(v);if(b)dec=b;R.params.push([k,v,dec]);if(TRACK_P.test(k))track.push(k);
    const cand=[v,b].filter(Boolean).find(x=>/^(https?:)?\/\//i.test(x.trim())||/^https?%3a/i.test(x));
    if(cand&&(REDIR_P.test(k)||/^https?:/i.test(cand))){const tgt=decodeURIComponentSafe(cand.trim());F.push({k:'u_redirect',p:{param:k,target:tgt.slice(0,120)}});if(depth<2)R.nested.push(analyzeURL(tgt,depth+1))}
    if(b&&!cand)F.push({k:'u_b64',p:{param:k}});
    if(/[\w.+\-]+@[\w\-]+\.[\w.\-]+/.test(decodeURIComponentSafe(v)))F.push({k:'u_email',p:{param:k}})}
  if(track.length)F.push({k:'u_tracking',p:{list:[...new Set(track)].join(', ')}});
  const enc=encodeURIComponent(R.href),host=encodeURIComponent(R.host);
  R.links=[['Wayback Machine','https://web.archive.org/web/*/'+enc],['urlscan.io','https://urlscan.io/search/#'+host],['VirusTotal','https://www.virustotal.com/gui/search/'+enc],['RDAP / WHOIS','https://rdap.org/domain/'+encodeURIComponent(R.reg||R.host)],['crt.sh (certificates)','https://crt.sh/?q='+encodeURIComponent(R.reg||R.host)]];
  R.findings=uniqF(F);return R;
}
function deconfuseIDN(h){return h.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[аạ]/g,'a').replace(/[еẹ]/g,'e').replace(/[оο]/g,'o').replace(/[рρ]/g,'p').replace(/[сϲ]/g,'c').replace(/[хχ]/g,'x').replace(/[іı]/g,'i').replace(/[ѕ]/g,'s').replace(/[ԁ]/g,'d').replace(/[ɡ]/g,'g').replace(/[ⅼӏ]/g,'l').replace(/[у]/g,'y').replace(/[ᴠ]/g,'v').replace(/[ԝ]/g,'w')}
function decodeURIComponentSafe(s){try{return decodeURIComponent(s)}catch(e){return s}}
function uniqF(F){const seen=new Set();return F.filter(f=>{const k=f.k+JSON.stringify(f.p);if(seen.has(k))return false;seen.add(k);return true}).map(f=>({sev:TFIND[f.k]||'info',key:f.k,p:f.p}))}
function fmtBR(nsn){const d=nsn.slice(0,2),r=nsn.slice(2);return '('+d+') '+(r.length===9?r.slice(0,5)+'-'+r.slice(5):r.slice(0,4)+'-'+r.slice(4))}
function analyzePhone(raw){
  const F=[],R={kind:'phone',input:raw,links:[]};let s=String(raw).trim();let d=s.replace(/[^\d+]/g,'');let intl=false;
  if(d.startsWith('+')){intl=true;d=d.slice(1)}else if(/^00[1-9]/.test(d)){intl=true;d=d.slice(2)}d=d.replace(/\D/g,'');
  const def=String(S.settings.cc||'55').replace(/\D/g,'')||'55';let cc,nsn;
  if(!intl&&def==='55'&&BR_SERVICE[d]){R.valid=true;R.cc='55';R.iso='BR';R.type='service';R.region=BR_SERVICE[d];R.e164=d;R.national=d;F.push({k:'p_service',p:{name:BR_SERVICE[d]}});return fin()}
  if(!intl&&def==='55'&&/^0(800|300|303|500|900)\d{6,7}$/.test(d)){const pre=d.slice(1,4);R.valid=true;R.cc='55';R.iso='BR';R.national=d.slice(0,4)+' '+d.slice(4,7)+' '+d.slice(7);R.e164='+55'+d.slice(1);
    R.type=pre==='800'?'tollfree':pre==='900'?'premium':pre==='303'?'telemkt':'shared';F.push({k:{tollfree:'p_tollfree',premium:'p_premium',telemkt:'p_telemkt',shared:'p_shared'}[R.type],p:{}});return fin()}
  if(!intl&&def==='55'&&/^[34]00\d\d{4}$/.test(d)){R.valid=true;R.cc='55';R.iso='BR';R.type='shared';R.national=d.slice(0,4)+'-'+d.slice(4);R.e164=d;F.push({k:'p_shared',p:{}});return fin()}
  if(intl){for(let l=3;l>=1;l--){if(CC[d.slice(0,l)]){cc=d.slice(0,l);break}}if(!cc){F.push({k:'p_invalid',p:{why:'country code'}});R.valid=false;return fin()}nsn=d.slice(cc.length)}
  else{cc=def;nsn=d;if(def==='55'){if(nsn.length>=12&&nsn[0]==='0')nsn=nsn.slice(3);else if(nsn[0]==='0')nsn=nsn.slice(1)}else if(def!=='39')nsn=nsn.replace(/^0/,'')}
  if(cc==='55'&&intl&&nsn.length>=12&&nsn[0]==='0')nsn=nsn.slice(3);
  R.cc=cc;R.iso=CC[cc];R.nsn=nsn;const len=NSN_LEN[R.iso]||[4,14];
  R.valid=nsn.length>=len[0]&&nsn.length<=len[1];
  if(R.iso==='BR'){const ddd=nsn.slice(0,2),rest=nsn.slice(2);
    if(!DDD[ddd]){R.valid=false;F.push({k:'p_invalid',p:{why:'DDD '+ddd}})}else R.region='DDD '+ddd+' · '+DDD[ddd];
    if(rest.length===9&&rest[0]==='9')R.type='mobile';else if(rest.length===8&&/[2-5]/.test(rest[0]))R.type='landline';else if(rest.length===8&&/[6-9]/.test(rest[0])){R.type='mobile';F.push({k:'p_oldmobile',p:{fixed:fmtBR(ddd+'9'+rest)}})}else{R.valid=false;R.type='unknown'}
    R.national=fmtBR(nsn)}
  else{R.national=nsn.replace(/(\d{3})(?=\d{4,})/g,'$1 ');const f=nsn[0],f2=nsn.slice(0,2);
    R.type=({PT:f==='9'?'mobile':f==='2'?'landline':f==='8'?'tollfree':'unknown',ES:/[67]/.test(f)?'mobile':/[89]/.test(f)?'landline':'unknown',FR:/[67]/.test(f)?'mobile':/[1-5]/.test(f)?'landline':f==='9'?'voip':f==='8'?'shared':'unknown',IT:f==='3'?'mobile':f==='0'?'landline':'unknown',DE:/^1[567]/.test(f2)?'mobile':f==='0'||/[2-9]/.test(f)?'landline':'unknown',GB:f==='7'?'mobile':/[123]/.test(f)?'landline':'unknown',PL:/^(45|5|6|7|8)/.test(nsn)&&!/^(58|52|56|55|54|59|61|62|63|65|67|68|71|74|75|76|77|81|82|83|84|85|86|87|89)/.test(nsn)?'mobile':'landline',US:'unknown'})[R.iso]||'unknown';
    if(R.type==='voip')F.push({k:'p_voip',p:{}})}
  if(!R.valid&&!F.some(f=>f.k==='p_invalid'))F.push({k:'p_invalid',p:{why:nsn.length+' digits'}});
  R.e164='+'+cc+nsn;R.intl='+'+cc+' '+(R.iso==='BR'?R.national.replace(/[()]/g,''):R.national);
  if(/(\d)\1{5,}/.test(nsn)||/0123456|1234567/.test(nsn))F.push({k:'p_pattern',p:{}});
  if(cc!==def)F.push({k:'p_foreign',p:{c:regionName(R.iso)}});
  function fin(){R.country=R.iso?regionName(R.iso):'';R.findings=uniqF(F);const e=(R.e164||'').replace(/\D/g,'');
    if(e.length>=8)R.links=[['WhatsApp (wa.me)','https://wa.me/'+e],['Telegram','https://t.me/+'+e]];return R}
  return fin();
}
function normEmail(s){let [l,dm]=s.toLowerCase().split('@');if(!dm)return s.toLowerCase();if(dm==='googlemail.com')dm='gmail.com';l=l.replace(/\+.*$/,'');if(dm==='gmail.com')l=l.replace(/\./g,'');return l+'@'+dm}
function analyzeEmail(raw){
  const F=[],R={kind:'email',input:raw,links:[]};let s=String(raw).trim();const m=s.match(/^(.*?)<([^>]+)>/);const disp=m?m[1].replace(/["']/g,'').trim():'';if(m)s=m[2];s=s.replace(/^mailto:/i,'').trim();
  R.address=s;R.display=disp;const at=s.lastIndexOf('@');const local=at>0?s.slice(0,at):'',dom=at>0?s.slice(at+1).toLowerCase():'';R.local=local;R.domain=dom;
  const ok=at>0&&local.length<=64&&s.length<=254&&!/\.\./.test(s)&&!/^\.|\.@/.test(s)&&/^[^\s@"(),:;<>\[\]\\]+$/.test(local)&&/^[a-z0-9\u00a1-\uffff]([a-z0-9\u00a1-\uffff\-]{0,62}[a-z0-9\u00a1-\uffff])?(\.[a-z0-9\u00a1-\uffff]([a-z0-9\u00a1-\uffff\-]{0,62}[a-z0-9\u00a1-\uffff])?)+$/i.test(dom);
  R.valid=ok;if(!ok){F.push({k:'m_invalid',p:{}});R.findings=uniqF(F);return R}
  R.norm=normEmail(s);const dU=toUnicodeHost(dom);R.domainU=dU;R.reg=registrable(dom);R.tld=dom.split('.').pop();
  if(dU!==dom||/[^\x00-\x7f]/.test(dom))F.push({k:'m_idn',p:{u:dU}});
  if(DISPOSABLE.has(dom)||DISPOSABLE.has(R.reg))F.push({k:'m_disposable',p:{d:dom}});
  if(FREE_MAIL.has(dom))F.push({k:'m_free',p:{d:dom}});
  else{const lab=dom;let best=null;for(const f of FREE_MAIL){const dd=lev(lab,f);if(dd>0&&dd<=2&&(!best||dd<best[1]))best=[f,dd]}if(best&&!BRAND_OK.has(R.reg))F.push({k:'m_typo',p:{d:dom,s:best[0]}})}
  if(!FREE_MAIL.has(dom)){const dc=deconfuseIDN(dU);if(dU!==dom&&dc!==dom&&(BRAND_OK.has(registrable(dc))||FREE_MAIL.has(dc)))F.push({k:'m_lookalike',p:{brand:dc,host:dU}});else brandCheck(dc,F,'m_')}
  if(/^(admin|administrator|root|noreply|no-reply|donotreply|support|suporte|info|contato|contact|sales|vendas|billing|financeiro|security|seguranca|abuse|postmaster|webmaster|hostmaster|help|atendimento|sac|rh|hr)$/i.test(local))F.push({k:'m_role',p:{l:local}});
  if(/\+/.test(local))F.push({k:'m_plus',p:{tag:local.split('+')[1]}});
  const lc=local.replace(/[.\-_+]/g,'');if(lc.length>=10&&(strEntropy(lc)>=3.5&&(lc.match(/\d/g)||[]).length>=3||/^[a-z]{1,3}\d{6,}$/i.test(lc)))F.push({k:'m_random',p:{}});
  if(SUSP_TLD.has(R.tld))F.push({k:'m_tld',p:{tld:'.'+R.tld}});
  if(disp){const dl=disp.toLowerCase().replace(/\s+/g,'');const em=disp.match(/[\w.+\-]+@[\w.\-]+/);
    if(em&&em[0].toLowerCase()!==s.toLowerCase())F.push({k:'m_display',p:{name:disp}});
    else for(const b of BRANDS){if(b.length>=4&&dl.includes(b)&&!dom.includes(b)&&!BRAND_OK.has(R.reg)){F.push({k:'m_display',p:{name:disp}});break}}}
  R.gravatar=md5(new TextEncoder().encode(s.trim().toLowerCase()));
  R.links=[['Gravatar','https://gravatar.com/avatar/'+R.gravatar+'?d=404&s=200'],['Have I Been Pwned','https://haveibeenpwned.com/'],['DNS MX (dns.google)','https://dns.google/query?name='+encodeURIComponent(dom)+'&rr_type=MX'],['RDAP / WHOIS','https://rdap.org/domain/'+encodeURIComponent(R.reg)]];
  R.findings=uniqF(F);return R;
}
function detectTargetType(v){v=String(v).trim();if(/^(https?|ftp|javascript|data|vbscript):|^www\./i.test(v))return 'url';if(/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(v.replace(/^mailto:/i,'').replace(/^.*<([^>]+)>.*$/,'$1')))return 'email';
  if(/^(https?:|ftp:|javascript:|data:|www\.)/i.test(v)||/^[a-z0-9\-]+(\.[a-z0-9\-]+)+(\/|:\d|$)/i.test(v)&&!/^[\d\s().+\-]+$/.test(v))return 'url';
  const dg=v.replace(/\D/g,'');if(dg.length>=3&&/^[\d\s().+\-\/]+$/.test(v))return 'phone';return null}
const TCACHE=new Map();
function analyzeTarget(type,v){const k=type+'|'+v+'|'+S.settings.cc+'|'+S.settings.lang;if(TCACHE.has(k))return TCACHE.get(k);const r=type==='url'?analyzeURL(v):type==='phone'?analyzePhone(v):analyzeEmail(v);TCACHE.set(k,r);return r}
function targetKey(type,v){try{if(type==='email')return normEmail(analyzeEmail(v).address||v);if(type==='phone'){const p=analyzePhone(v);return (p.e164||v).replace(/\D/g,'')}const u=new URL(/^[a-z]+:\/\//i.test(v)?v:'https://'+v);return u.href.replace(/\/$/,'').toLowerCase()}catch(e){return String(v).toLowerCase()}}
function collectIndicators(){
  const m=new Map();const add=(type,raw,ev,where)=>{if(!raw)return;raw=String(raw).trim();if(!raw||raw.length>600)return;const k=type+':'+targetKey(type,raw);let x=m.get(k);if(!x){x={type,value:raw,occ:[]};m.set(k,x)}if(!x.occ.some(o=>o.ev===ev&&o.where===where))x.occ.push({ev,where})};
  const mails=s=>(String(s).match(/[\w.+\-]+@[\w\-]+(?:\.[\w\-]+)+/g)||[]);
  for(const ev of S.evidence){if(!ev.R)continue;const R=ev.R;
    for(const i of R.ids){if(['email','sender','recipient','replyto'].includes(i.role))mails(i.value).forEach(e=>add('email',e,ev,t('role.'+i.role)));
      if(i.role==='phone')add('phone',i.value,ev,t('role.phone'));if(i.role==='url')add('url',i.value,ev,t('role.url'));if(i.role==='domain')add('url','https://'+i.value,ev,t('role.domain'))}
    (R.urls||[]).forEach(u=>add('url',u,ev,t('g.links')));(R.emails||[]).forEach(e=>add('email',e,ev,t('g.content')));(R.phones||[]).forEach(p=>add('phone',p,ev,t('g.content')))}
  return [...m.values()].sort((a,b)=>b.occ.length-a.occ.length||a.type.localeCompare(b.type));
}
function targetOccurrences(type,v){const k=type+':'+targetKey(type,v);const it=collectIndicators().find(x=>x.type+':'+targetKey(x.type,x.value)===k);return it?it.occ:[]}
function targetScore(r){return Math.min(scoreOf(r.findings||[]),...(r.nested||[]).map(targetScore))}
const TVCLS={ok:'sev-ok',some:'sev-med',strong:'sev-high'};
function addTarget(type,v,silent){v=String(v).trim();if(!v)return null;type=type||detectTargetType(v);if(!type)return null;
  const key=targetKey(type,v);let tg=S.targets.find(x=>x.type===type&&targetKey(x.type,x.value)===key);
  if(!tg){tg={id:uid(),type,value:v,ts:Date.now(),notes:''};S.targets.push(tg);const r=analyzeTarget(type,v);logC('c.target',t('tg.t.'+type)+': '+v.slice(0,120),t('tg.risk')+' '+targetScore(r)+'/100');saveCase();if(!silent)BUS.emit('targets')}
  return tg}
/* evidence-level integration: risky links / mailboxes found inside files */
function evidenceIndicatorChecks(ev,R){
  const urls=[...new Set([...R.ids.filter(i=>i.role==='url').map(i=>i.value),...(R.urls||[])])].slice(0,60);let n=0;
  for(const u of urls){const a=analyzeURL(u);const sc=targetScore(a);if(sc<80&&n<8){const all=[...a.findings,...(a.nested||[]).flatMap(n=>n.findings)];const top=all.filter(f=>f.sev!=='info').sort((x,y)=>SEV_ORDER[x.sev]-SEV_ORDER[y.sev])[0];addF(R,sc<50||all.some(f=>f.sev==='high')?'high':'med','url_risk',{url:(a.href||u).slice(0,120),why:top?t('f.'+top.key,top.p):''});n++}}
  const mails=[...new Set([...(R.emails||[]),...R.ids.filter(i=>['email','sender','replyto','recipient'].includes(i.role)).map(i=>i.value)])].slice(0,40);let k=0;
  for(const m of mails){const a=analyzeEmail(m);if(!a.valid)continue;const bad=a.findings.filter(f=>['m_disposable','m_lookalike','m_idn','m_typo','m_display'].includes(f.key));if(bad.length&&k<6){addF(R,'med','mail_risk',{mail:a.address,why:t('f.'+bad[0].key,bad[0].p)});k++}}
}
