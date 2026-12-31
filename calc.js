/* Modelo del plano y cálculo de materiales. Sin interfaz: solo funciones. Medidas en metros, a eje de muro. */
const TP={af:'Agua fría',ac:'Agua caliente',de:'Desagüe',to:'Tomacorriente',t2:'Toma especial',in:'Interruptor',lu:'Luz',ta:'Tablero'};
const AGUA=['af','ac','de'],HDEF={af:.5,ac:.5,de:.4,to:.4,t2:1.2,in:1.1,lu:2.4,ta:1.6};
const MAT={concreto:'Concreto',bloque:'Bloque'};
/* Lee "2,5", "2.5", "1.234,5" y "1,234.5": el último separador es el decimal. */
const n2=(v,d=0)=>{if(typeof v==='string'){v=v.trim();const c=v.lastIndexOf(','),p=v.lastIndexOf('.');if(c>p)v=typeof LANG!=='undefined'&&LANG==='en'&&/^\d{1,3}(,\d{3})+$/.test(v)?v.replace(/,/g,''):v.replace(/\./g,'').replace(',','.');else if(c>=0)v=v.replace(/,/g,'')}const n=v===''||v==null?NaN:Number(v);return Number.isFinite(n)?n:d};
const r2=v=>Math.round(v*100)/100,clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const PAR={altura:2.5,piso:.1,techo:0,cimAncho:0,cimAlto:0,desperdicio:5,bolsa:50,cemM3:413,arenaM3:.52,gravaM3:.53,acero:70,bloqueM2:12.5,pegaM2:.012,frisoEsp:.015,mAgua:4,mDes:3,mElec:6,cables:3,ceramica:true,pintura:true,encofrado:true,imprevistos:5,manoObra:0};
const PARMAX={altura:12,piso:1,techo:1,cimAncho:5,cimAlto:5,desperdicio:100,bolsa:100,cemM3:1000,arenaM3:3,gravaM3:3,acero:500,bloqueM2:200,pegaM2:1,frisoEsp:.2,mAgua:200,mDes:200,mElec:200,cables:20,imprevistos:100,manoObra:500};
const FALTA=['altura','piso','techo','cimientos'];
const largo=m=>Math.hypot(m.x2-m.x1,m.y2-m.y1);
const areaPol=q=>Math.abs(q.reduce((s,[x,y],i)=>{const[a,b]=q[(i+1)%q.length];return s+x*b-a*y},0))/2;
const dentro=(x,y,q)=>{let r=false;for(let i=0,j=q.length-1;i<q.length;j=i++){const[a,b]=q[i],[c,d]=q[j];if(b>y!==d>y&&x<(c-a)*(y-b)/(d-b)+a)r=!r}return r};
const arr=v=>Array.isArray(v)?v:[],txt=(v,n=80)=>v==null?'':String(v).slice(0,n);
/* ---- Presupuestos por tipo de trabajo. Para añadir otro: una entrada en TRAB con sus preguntas (q) y su cálculo (calc). ----
   Cada campo (c) lleva clave, texto y opciones (op) o máximo (max); def es el valor propuesto según lo ya respondido. Se guarda solo lo respondido, en plano.tr. */
const DIAM={v63:6.3,v8:8,v10:10,v125:12.5};
const TRAB={piso:{nom:'Piso con porcelanato',d:'Base, concreto, varillas, porcelanato y rodapié',
  q:[
  {k:'base',t:'¿Qué hay ahora en el lugar?',d:'De esto depende si hace falta concreto y acero.',c:[{k:'base',l:'Estado actual',op:{tierra:'Tierra, hay que hacer el piso de concreto',concreto:'Ya hay un piso de concreto',demoler:'Un piso viejo que se va a quitar',encima:'Un piso viejo firme, se pega encima'},def:()=>'tierra'}]},
  {k:'uso',si:v=>v.base==='tierra',t:'¿Qué va a soportar el piso?',d:'Con esto propongo el espesor del concreto y la varilla.',c:[{k:'uso',l:'Uso',op:{gente:'Personas y muebles',carro:'Carros o carga pesada'},def:()=>'gente'}]},
  {k:'losa',si:v=>v.base==='tierra',t:'¿Cómo será el piso de concreto?',d:'Son valores de referencia. Con carga pesada o suelo blando, consulta a un ingeniero.',c:[{k:'losa',l:'Espesor del concreto (m)',max:1,def:v=>v.uso==='carro'?.15:.1},{k:'grava',l:'Base de grava (m)',max:1,def:v=>v.uso==='carro'?.15:.1},{k:'mez',l:'Cómo se hace el concreto',op:{obra:'Mezclado en la obra',camion:'Comprado listo'},def:()=>'obra'}]},
  {k:'acero',si:v=>v.base==='tierra',t:'¿Qué acero lleva el concreto?',d:'Son valores de referencia. Con carga pesada o suelo blando, consulta a un ingeniero.',c:[{k:'arm',l:'Refuerzo',op:{varilla:'Varillas en las dos direcciones',malla:'Malla electrosoldada',no:'Sin acero'},def:()=>'varilla'}]},
  {k:'varilla',si:v=>v.base==='tierra'&&v.arm==='varilla',t:'¿Qué varilla se va a usar?',d:'Son valores de referencia. Con carga pesada o suelo blando, consulta a un ingeniero.',c:[{k:'diam',l:'Grosor de la varilla',op:{v63:'6,3 mm (1/4")',v8:'8 mm (5/16")',v10:'10 mm (3/8")',v125:'12,5 mm (1/2")'},def:v=>v.uso==='carro'?'v10':'v8'},{k:'sep',l:'Separación entre varillas (m)',min:.05,max:1,def:()=>.2},{k:'barra',l:'Largo de cada barra (m)',min:1,max:20,def:()=>12}]},
  {k:'contra',t:'¿Lleva una capa de mezcla para nivelar?',d:'Es el contrapiso. Pon 0 si la superficie ya está lisa y a nivel.',c:[{k:'contra',l:'Espesor del contrapiso (m)',max:.3,def:v=>v.base==='encima'?0:.03}]},
  {k:'pieza',t:'¿Qué porcelanato vas a poner?',d:'Los metros por caja están escritos en la caja.',c:[{k:'pa',l:'Ancho de la pieza (cm)',min:5,max:400,def:()=>60},{k:'pb',l:'Largo de la pieza (cm)',min:5,max:400,def:()=>60},{k:'caja',l:'Metros cuadrados por caja',min:.05,max:50,def:v=>r2(v.pa*v.pb/1e4*Math.max(1,Math.round(1.44/(v.pa*v.pb/1e4))))||1.44},{k:'pos',l:'Cómo se coloca',op:{recta:'Recto',diagonal:'En diagonal'},def:()=>'recta'}]},
  {k:'rod',t:'¿Qué rodapié lleva?',d:'La app mide el contorno de cada ambiente y descuenta las puertas.',c:[{k:'rod',l:'Rodapié',op:{pieza:'Comprado por metro',corte:'Cortado del mismo porcelanato',no:'No lleva'},def:()=>'pieza'},{k:'zh',l:'Altura del rodapié (cm)',min:1,max:60,def:()=>10}]}],
  extra:[{k:'desp',l:'Desperdicio de porcelanato (%)',max:100,def:v=>v.pos==='diagonal'?15:10},{k:'junta',l:'Junta entre piezas (mm)',min:0,max:30,def:()=>2},{k:'grosor',l:'Grosor de la pieza (mm)',min:1,max:50,def:()=>9}],
  calc:calcPiso}};
const camposT=t=>TRAB[t]?[...TRAB[t].q.flatMap(q=>q.c),...TRAB[t].extra]:[];
const valT=p=>{const v={};for(const c of camposT(p.trab))v[c.k]=p.tr[c.k]??c.def(v);return v};
const ponT=(c,x)=>c.op?(Object.hasOwn(c.op,x)?x:null):Number.isFinite(n2(x,NaN))?clamp(n2(x),c.min||0,c.max):null;
/* Contorno de cada ambiente y metros de puerta que caen en él (una puerta entre dos ambientes descuenta en los dos). */
function contornos(p){return p.amb.map(a=>{const per=a.pol.reduce((s,[x,y],i)=>{const[c,d]=a.pol[(i+1)%a.pol.length];return s+Math.hypot(c-x,d-y)},0);
  const pu=p.abert.filter(v=>v.tipo==='puerta').reduce((s,v)=>{const m=p.muros.find(q=>q.id===v.muro);if(!m)return s;const L=largo(m),ux=(m.x2-m.x1)/L,uy=(m.y2-m.y1)/L,x=m.x1+ux*v.pos,y=m.y1+uy*v.pos;return[1,-1].some(j=>dentro(x-uy*.2*j,y+ux*.2*j,a.pol))?s+Math.min(v.ancho,L):s},0);
  const X=a.pol.map(q=>q[0]),Y=a.pol.map(q=>q[1]);return{a,S:areaPol(a.pol),per,pu,w:Math.max(...X)-Math.min(...X),h:Math.max(...Y)-Math.min(...Y)}})}
function calcPiso(p,{add,f,mort,k}){const v=valT(p),P=p.par,C=contornos(p),S=C.reduce((s,c)=>s+c.S,0),res=[],PR='Preparación',CO='Concreto y acero',PO='Porcelanato',RO='Rodapié',MO='Mano de obra por unidad',cm=x=>f(x*100,1),obra=(id,n,un,q,d)=>add(id,MO,n,un,q,d,0,1);
  let vol=0;if(!S)return{vol,res};res.push(['Superficie',f(S,2)+' m²']);
  if(v.base==='demoler'){obra('odem','Quitar el piso viejo','m²',S);obra('oesc','Sacar los escombros','m³',S*.07,'estimado, 7 cm sueltos')}
  if(v.base==='tierra'){
    obra('oexc','Excavar y nivelar la tierra','m³',S*(v.losa+v.grava),`${cm(v.losa+v.grava)} cm de profundidad`);
    add('gba',PR,'Grava para la base','m³',S*v.grava*1.25,`${cm(v.grava)} cm compactados`);if(v.grava)obra('ogra','Extender y compactar la grava','m²',S);
    vol=S*v.losa;if(vol>0){add('pla',PR,'Plástico bajo el concreto','m²',S*1.1,'');
      if(v.mez==='camion')add('cli',CO,'Concreto listo','m³',vol*k,`${cm(v.losa)} cm de espesor`);
      else{const b=vol*k*P.cemM3/P.bolsa,n=`concreto ${f(vol*k,2)} m³`;add('cem',CO,'Cemento','bolsa',b,`concreto ${f(b)}`,1);add('are',CO,'Arena','m³',vol*k*P.arenaM3,n);add('gra',CO,'Grava o piedra','m³',vol*k*P.gravaM3,n)}
      res.push(['Concreto',`${f(vol*k,2)} m³ · ${cm(v.losa)} cm`]);obra('olos','Vaciar y acabar el concreto','m²',S);
      if(v.arm==='malla'){add('mal',CO,'Malla electrosoldada para piso','m²',S*1.1,'10 % para traslapes',1);res.push(['Acero','Malla electrosoldada'])}
      if(v.arm==='varilla'){const d=DIAM[v.diam],n=x=>Math.ceil(x/v.sep-1e-6)+1,L=C.reduce((s,c)=>s+(n(c.w)*c.h+n(c.h)*c.w)*c.S/(c.w*c.h),0)*1.1,kg=L*d*d/162,q=Math.ceil(L/v.barra-1e-6);
        add(`v${f(d*10,0)}_${String(v.barra).replace('.','_')}`,CO,`Varilla de ${f(d)} mm`,'barra',q,[`cada ${cm(v.sep)} cm en las dos direcciones`,`barras de ${f(v.barra)} m`,`${f(kg,0)} kg`],1);add('ala',CO,'Alambre de amarre','kg',kg*.03,'',1);
        res.push(['Varilla',`${f(d)} mm cada ${cm(v.sep)} cm`],['Barras',`${q} de ${f(v.barra)} m`])}
      if(v.arm!=='no')add('spa',CO,'Separadores para el acero','unidad',S*4,'4 por m²',1)}}
  if(v.contra>0){mort(S*v.contra,'contrapiso',CO);res.push(['Contrapiso',`${f(S*v.contra*k,2)} m³ · ${cm(v.contra)} cm`]);obra('ocon','Hacer el contrapiso','m²',S)}
  const a=v.pa/100,b=v.pb/100,z=v.zh/100,R=v.rod==='no'?0:C.reduce((s,c)=>s+Math.max(0,c.per-c.pu),0),pu=p.abert.filter(x=>x.tipo==='puerta').reduce((s,x)=>s+x.ancho,0);
  let area=S*(1+v.desp/100);const tiras=Math.max(1,Math.floor(Math.max(b,z)/z+1e-6)),ex=v.rod==='corte'?Math.ceil(R*1.05/a/tiras)*a*b:0;area+=ex;
  const cajas=Math.ceil(area/v.caja-1e-6),m2=cajas*v.caja;
  add('por',PO,`Porcelanato de ${f(v.pa)} × ${f(v.pb)} cm`,'m²',m2,[`${cajas} cajas`,`${Math.ceil(area/(a*b)-1e-6)} piezas`,`${f(v.desp)} % de desperdicio`,...(ex?[`rodapié ${f(ex,2)} m²`]:[])]);res.push(['Porcelanato',`${f(m2,2)} m² · ${cajas} cajas`]);
  const pz=v.pa*v.pb,kgm=pz<=400?4:pz<=900?4.5:8,kg=(S+R*z)*kgm*k;add('ad3',PO,'Pegamento para porcelanato (AC III)','kg',kg,[`${f(kgm)} kg por m²`,`${Math.ceil(kg/20)} sacos de 20 kg`],1);
  if(v.junta>0)add('rej',PO,'Rejunte o boquilla','kg',S*(v.pa+v.pb)/(v.pa*v.pb*10)*v.grosor*v.junta*1.58*1.1,`junta de ${f(v.junta)} mm`,1);
  add('niv',PO,'Niveladores de piezas','unidad',S*(1/a+1/b)/.3,'1 cada 30 cm de junta',1);add('umb',PO,'Perfil o umbral de puerta','m',pu,'');obra('opor','Colocar el porcelanato','m²',S);
  if(R>0){const d=`contorno ${f(C.reduce((s,c)=>s+c.per,0),2)} m, puertas ${f(C.reduce((s,c)=>s+c.pu,0),2)} m`;if(v.rod==='pieza')add('rod',RO,'Rodapié','m',R*1.1,[d,'10 % de desperdicio']);obra('orod','Colocar el rodapié','m',R,v.rod==='corte'?d:'');res.push(['Rodapié',`${f(R,2)} m · ${f(v.zh)} cm`])}
  return{vol,res}}
/* Convierte la respuesta de la IA (o datos guardados) en un plano válido. */
function normal(o){
  o=o&&typeof o==='object'?o:{};
  const p={muros:[],abert:[],puntos:[],amb:[],par:{...PAR},falta:arr(o.falta).filter(k=>FALTA.includes(k)),hechas:arr(o.hechas).slice(0,40).map(k=>txt(k,30)),luz:!!o.luz,resp:arr(o.resp).slice(0,30).map(r=>({t:txt(r&&r.t,300),r:txt(r&&r.r,300)})),dudas:arr(o.dudas).slice(0,12).map(d=>d&&typeof d==='object'?{t:txt(d.t,300),op:arr(d.op).slice(0,5).map(x=>txt(x,60)).filter(Boolean)}:{t:txt(d,300),op:[]}).filter(d=>d.t),supuestos:arr(o.supuestos).slice(0,15).map(d=>txt(d,300))},ids={};
  const c=v=>r2(clamp(n2(v),-500,500));
  arr(o.muros).slice(0,300).forEach((m,i)=>{
    if(!m)return;let a=[c(m.x1),c(m.y1),c(m.x2),c(m.y2)];
    if(Math.hypot(a[2]-a[0],a[3]-a[1])<.05)return;
    const flip=a[2]<a[0]||(a[2]===a[0]&&a[3]<a[1]);if(flip)a=[a[2],a[3],a[0],a[1]];
    const id='m'+(i+1);ids[txt(m.id)||id]={id,flip};
    p.muros.push({id,x1:a[0],y1:a[1],x2:a[2],y2:a[3],esp:clamp(n2(m.esp,.15)||.15,.03,1),mat:m.mat==='bloque'?'bloque':'concreto',sup:!!m.sup,supL:!!m.supL})});
  arr(o.abert).slice(0,200).forEach((a,i)=>{
    const k=a&&ids[txt(a.muro)];if(!k)return;const L=largo(p.muros.find(m=>m.id===k.id)),v=a.tipo==='ventana';
    let pos=n2(a.pos,L/2);if(k.flip)pos=L-pos;
    p.abert.push({id:'a'+(i+1),tipo:v?'ventana':'puerta',muro:k.id,pos:r2(clamp(pos,0,L)),ancho:clamp(n2(a.ancho,v?1.2:.9)||.9,.2,20),alto:clamp(n2(a.alto,v?1.1:2.1)||1,.2,10),ant:v?clamp(n2(a.ant,.9),0,5):0,inv:!!a.inv,fin:!!a.fin!==k.flip&&!v,sup:!!a.sup})});
  arr(o.puntos).slice(0,400).forEach((q,i)=>{if(q&&TP[q.tipo])p.puntos.push({id:'p'+(i+1),tipo:q.tipo,x:c(q.x),y:c(q.y),h:clamp(n2(q.h,HDEF[q.tipo]),0,20),nota:txt(q.nota),sup:!!q.sup})});
  arr(o.amb).slice(0,80).forEach((a,i)=>{const pol=arr(a&&a.pol).slice(0,40).filter(v=>Array.isArray(v)).map(v=>[c(v[0]),c(v[1])]);if(pol.length>2)p.amb.push({id:'r'+(i+1),nombre:txt(a.nombre,40)||'Ambiente',pol})});
  p.trab=typeof o.trab==='string'&&Object.hasOwn(TRAB,o.trab)?o.trab:'';p.tr={};if(o.tr&&typeof o.tr==='object')for(const c of camposT(p.trab))if(o.tr[c.k]!=null){const x=ponT(c,o.tr[c.k]);if(x!=null)p.tr[c.k]=x}
  for(const k in PAR){const v=o.par&&o.par[k];if(v!=null)p.par[k]=typeof PAR[k]==='boolean'?!!v:clamp(n2(v,PAR[k]),0,PARMAX[k])}
  if(!p.par.altura)p.par.altura=PAR.altura;if(!p.par.bolsa)p.par.bolsa=PAR.bolsa;
  return p}
/* Cambia el largo de un muro recto y corre todo lo que está más allá, para que el plano siga cerrado. */
function estirar(p,m,L){
  L=clamp(L,.1,200);const d=r2(L-largo(m)),hor=Math.abs(m.y1-m.y2)<.02,ver=Math.abs(m.x1-m.x2)<.02;
  if(!d)return;
  if(!hor&&!ver){const k=L/largo(m);m.x2=r2(m.x1+(m.x2-m.x1)*k);m.y2=r2(m.y1+(m.y2-m.y1)*k);return}
  const cut=(hor?m.x2:m.y2)-.03,mv=v=>v>=cut?r2(v+d):v,A=hor?'x':'y';
  for(const a of p.abert){const w=p.muros.find(q=>q.id===a.muro),l=largo(w),s=w[A+1],e=w[A+2];
    if(e-s>.02&&s<cut&&e>=cut&&s+(e-s)*a.pos/l>=cut)a.pos=r2(a.pos+d)}
  for(const w of p.muros){w[A+1]=mv(w[A+1]);w[A+2]=mv(w[A+2])}
  for(const q of p.puntos)if(q[A]>=cut-.45)q[A]=r2(q[A]+d);
  const i=hor?0:1;for(const a of p.amb)for(const v of a.pol)v[i]=mv(v[i]);
  for(const a of p.abert)a.pos=r2(clamp(a.pos,0,largo(p.muros.find(w=>w.id===a.muro))))}
function computo(p){
  const P=p.par,k=1+P.desperdicio/100,o={};
  const add=(id,g,nom,un,q,det,ent,mo)=>{if(!(q>0))return;const l=o[id]||(o[id]={id,g,nom,un,q:0,det:[],ent,...(mo?{mo:1}:{})});l.q+=q;if(det)l.det.push(...[].concat(det))};
  const f=(v,d=1)=>v.toLocaleString(typeof LOC==='function'?LOC():'es',{maximumFractionDigits:d});
  const G='Obra gris',mort=(v,n,g=G)=>{add('cem',g,'Cemento','bolsa',v*k*380/P.bolsa,`${n} ${f(v*k*380/P.bolsa)}`,1);add('are',g,'Arena','m³',v*k*1.1,`${n} ${f(v*k*1.1,2)}`)};
  const fin=()=>Object.values(o).map(x=>({...x,q:x.ent?Math.ceil(x.q-1e-6):r2(x.q)}));
  if(TRAB[p.trab]){const r=TRAB[p.trab].calc(p,{add,f,mort,k});return{l:fin().sort((a,b)=>(a.mo||0)-(b.mo||0)),...r,S:p.amb.reduce((s,a)=>s+areaPol(a.pol),0)}}
  let aC=0,vC=0,aB=0,Lt=0;
  for(const m of p.muros){const L=largo(m);Lt+=L;const hue=p.abert.filter(a=>a.muro===m.id).reduce((s,a)=>s+Math.min(a.ancho,L)*Math.min(a.alto,P.altura),0),A=Math.max(0,L*P.altura-hue);if(m.mat==='concreto'){aC+=A;vC+=A*m.esp}else aB+=A}
  const S=p.amb.reduce((s,a)=>s+areaPol(a.pol),0),vP=S*P.piso,vT=S*P.techo,vF=Lt*P.cimAncho*P.cimAlto;
  for(const[v,n]of[[vF,'cimientos'],[vC,'muros'],[vP,'piso'],[vT,'techo']])if(v>0){
    add('cem',G,'Cemento','bolsa',v*k*P.cemM3/P.bolsa,`${n} ${f(v*k*P.cemM3/P.bolsa)}`,1);
    add('are',G,'Arena','m³',v*k*P.arenaM3,`${n} ${f(v*k*P.arenaM3,2)}`);
    add('gra',G,'Grava o piedra','m³',v*k*P.gravaM3,`${n} ${f(v*k*P.gravaM3,2)}`);
    if(n!=='piso'){add('ace',G,'Acero de refuerzo','kg',v*P.acero*k,`${n} ${f(v*P.acero*k,0)}`,1);add('ala',G,'Alambre de amarre','kg',v*P.acero*k*.03,'',1)}}
  if(vP>0)add('mal',G,'Malla electrosoldada para piso','m²',S*k,'',1);
  if(aB>0){add('blo',G,'Bloques','unidad',aB*P.bloqueM2*k,`${f(aB)} m² de muro`,1);mort(aB*P.pegaM2,'pega de bloque');if(P.frisoEsp>0)mort(aB*2*P.frisoEsp,'friso')}
  if(P.encofrado){add('enc',G,'Encofrado','m²',aC*2,`muros, dos caras ${f(aC*2)}`);add('enc',G,'Encofrado','m²',vT>0?S:0,`techo ${f(S)}`)}
  if(P.ceramica){add('cer','Acabados','Cerámica de piso','m²',S*k,'');add('peg','Acabados','Pegamento para cerámica','kg',S*5*k,'5 kg por m²',1)}
  if(P.pintura)add('pin','Acabados','Pintura para paredes','litro',(aC+aB)*2*.2,'dos caras, dos manos',1);
  const c=t=>p.puntos.filter(q=>q.tipo===t).length,W='Agua y desagüe',E='Electricidad',ag=c('af')+c('ac'),de=c('de');
  add('taf',W,'Tubería de agua fría 1/2"','m',c('af')*P.mAgua*k,`${c('af')} puntos`,1);
  add('tac',W,'Tubería de agua caliente 1/2"','m',c('ac')*P.mAgua*k,`${c('ac')} puntos`,1);
  add('cod',W,'Codos y tes 1/2"','unidad',ag*3,'3 por punto');add('lla',W,'Llaves de paso 1/2"','unidad',ag,'1 por punto');
  add('tde',W,'Tubería de desagüe','m',de*P.mDes*k,`${de} puntos`,1);add('cde',W,'Conexiones de desagüe','unidad',de*2,'2 por punto');
  const nT=c('to')+c('t2'),nE=nT+c('in')+c('lu');
  add('con',E,'Tubo para cable (conduit)','m',nE*P.mElec*k,`${nE} puntos`,1);add('cab',E,'Cable eléctrico','m',nE*P.mElec*P.cables*k,`${f(P.cables)} hilos`,1);
  add('caj',E,'Cajas eléctricas','unidad',nE,'');add('tom',E,'Tomacorrientes','unidad',c('to'),'');add('tes',E,'Tomas especiales','unidad',c('t2'),'');
  add('int',E,'Interruptores','unidad',c('in'),'');add('lum',E,'Bases o lámparas','unidad',c('lu'),'');
  add('bre',E,'Breakers','unidad',nE?Math.ceil((c('to')+c('in')+c('lu'))/8)+c('t2'):0,'1 por cada 8 puntos, 1 por toma especial');add('tab',E,'Tablero eléctrico','unidad',c('ta'),'');
  const pu=p.abert.filter(a=>a.tipo==='puerta'),ve=p.abert.filter(a=>a.tipo==='ventana'),V='Puertas y ventanas';
  const tam=x=>[...x.reduce((m,a)=>{const t=`${f(a.ancho,2)} × ${f(a.alto,2)}`;return m.set(t,(m.get(t)||0)+1)},new Map)].map(([t,n])=>`${n} de ${t} m`);
  add('pue',V,'Puertas con marco','unidad',pu.length,tam(pu));add('ven',V,'Ventanas','m²',ve.reduce((s,a)=>s+a.ancho*a.alto,0),tam(ve));
  return{l:fin(),res:[],S,Lt,aC,aB,vol:vC+vP+vT+vF}}
/* ---- Croquis a partir de datos: acomoda los ambientes sin que se monten, levanta los muros y propone puertas, ventanas y puntos. ---- */
const esBano=n=>/ba[ñn]|wc|banh|lavabo|bath|toilet|sanit/i.test(n),esCoc=n=>/cocin|cozin|kitchen/i.test(n),esLav=n=>/lavad|lavand|laundry|servi/i.test(n);
function generar(filas,{ancho=0,puntos=true,ventanas=true,sinSitio}={}){
  const R=filas.map((f,i)=>({n:f.n,w:r2(f.w),h:r2(f.h),i,p:/^[da]\d+$/.test(f.p||'')&&+f.p.slice(1)<i?f.p:''})),area=R.reduce((s,r)=>s+r.w*r.h,0),W=Math.max(ancho||Math.sqrt(area)*1.25,...R.map(r=>r.w)),E=.011;
  const choca=(x,y,w,h,q)=>x<q.x+q.w-E&&q.x<x+w-E&&y<q.y+q.h-E&&q.y<y+h-E,P=[];
  for(const r of R){let best;
    if(r.p){const q=P[+r.p.slice(1)],D=r.p[0]==='d',c=(D?[q.y,...P.map(z=>z.y+z.h).filter(v=>v>q.y+E&&v<q.y+q.h-.5)]:[q.x,...P.map(z=>z.x+z.w).filter(v=>v>q.x+E&&v<q.x+q.w-.5)]).sort((a,b)=>a-b).map(v=>D?[q.x+q.w,v]:[v,q.y+q.h]).find(([x,y])=>!P.some(z=>choca(x,y,r.w,r.h,z)));if(c){r.x=r2(c[0]);r.y=r2(c[1]);P.push(r);continue}sinSitio?.(r.n)}
    const xs=[0,...P.map(q=>q.x+q.w),...P.map(q=>q.x)],ys=[0,...P.map(q=>q.y+q.h),...P.map(q=>q.y)];
    for(const y of ys)for(const x of xs){if(x+r.w>W+E||P.some(q=>choca(x,y,r.w,r.h,q)))continue;
      const toca=P.reduce((s,q)=>s+(Math.abs(q.x+q.w-x)<E||Math.abs(x+r.w-q.x)<E?Math.max(0,Math.min(y+r.h,q.y+q.h)-Math.max(y,q.y)):0)+(Math.abs(q.y+q.h-y)<E||Math.abs(y+r.h-q.y)<E?Math.max(0,Math.min(x+r.w,q.x+q.w)-Math.max(x,q.x)):0),0);
      if(P.length&&toca<.9&&best)continue;const alto=Math.max(y+r.h,...P.map(q=>q.y+q.h)),c=alto*3+y+x*.1-toca*.6+(P.length&&toca<.9?1e3:0);if(!best||c<best.c)best={x,y,c}}
    r.x=r2(best.x);r.y=r2(best.y);P.push(r)}
  // lados de cada ambiente: [eje, coordenada fija, desde, hasta]
  const lados=r=>[['h',r.y,r.x,r.x+r.w],['h',r.y+r.h,r.x,r.x+r.w],['v',r.x,r.y,r.y+r.h],['v',r.x+r.w,r.y,r.y+r.h]].map(l=>[l[0],...l.slice(1).map(r2)]);
  const L={};for(const r of P)for(const[e,k,a,b]of lados(r))(L[e+k]||(L[e+k]=[])).push([a,b]);
  const muros=[];for(const c in L){const e=c[0],k=+c.slice(1),s=[];for(const[a,b]of L[c].sort((p,q)=>p[0]-q[0])){const u=s[s.length-1];if(u&&a<=u[1]+E)u[1]=Math.max(u[1],b);else s.push([a,b])}
    for(const[a,b]of s)muros.push({id:'m'+(muros.length+1),e,k,a,b,...(e==='h'?{x1:a,y1:k,x2:b,y2:k}:{x1:k,y1:a,x2:k,y2:b}),esp:.15,mat:'bloque',sup:true})}
  const abert=[],pts=[],muro=(e,k,c)=>muros.find(m=>m.e===e&&Math.abs(m.k-k)<E&&c>=m.a-E&&c<=m.b+E);
  const libre=(e,k,a,b)=>abert.every(o=>{const m=muros.find(q=>q.id===o.muro);return m.e!==e||Math.abs(m.k-k)>E||m.a+o.pos+o.ancho/2<a+E||m.a+o.pos-o.ancho/2>b-E});
  const pon=(tipo,e,k,c,x)=>{const m=muro(e,k,c);abert.push({tipo,muro:m.id,pos:r2(c-m.a),sup:true,...x})};
  const fuera=r=>lados(r).flatMap(([e,k,a,b])=>{let s=[[a,b]];for(const q of P)if(q!==r)for(const[e2,k2,c,d]of lados(q))if(e2===e&&Math.abs(k2-k)<E)s=s.flatMap(([u,v])=>[[u,Math.min(v,c)],[Math.max(u,d),v]].filter(z=>z[1]-z[0]>.3));return s.map(z=>[e,k,...z])}).sort((p,q)=>q[3]-q[2]-p[3]+p[2]);
  const junto=(r,q)=>{let m;for(const[e,k,a,b]of lados(r))for(const[e2,k2,c,d]of lados(q))if(e===e2&&Math.abs(k-k2)<E){const u=Math.max(a,c),v=Math.min(b,d);if(v-u>=.8&&(!m||v-u>m[3]-m[2]))m=[e,k,u,v]}return m};
  const giro=(r,e,k)=>e==='h'?k>r.y+E:k<r.x+E; // hacia dentro del ambiente
  const puerta=(r,s,w)=>{const[e,k,a,b]=s;w=Math.min(w,b-a-.1);const c=r2(a+Math.min(.15,(b-a-w)/2)+w/2);pon('puerta',e,k,c,{ancho:r2(w),alto:2.1,inv:giro(r,e,k)});r.p=[e,k,c+w/2+.2<=b?c+w/2+.2:c-w/2-.1]};
  const en=(r,[e,k,c],d=.08)=>e==='h'?[c,k>r.y+E?k-d:k+d]:[k>r.x+E?k-d:k+d,c],pt=(r,tipo,x,y,h,nota)=>pts.push({tipo,x:r2(clamp(x,r.x+.08,r.x+r.w-.08)),y:r2(clamp(y,r.y+.08,r.y+r.h-.08)),h:h??HDEF[tipo],nota:nota||'',sup:true});
  const f0=fuera(P[0])[0];if(f0)puerta(P[0],f0,.9);const con=[P[0]];let falta=P.slice(1);
  while(falta.length){let r,s;for(const q of falta){const c=con.filter(z=>!esBano(z.n)||con.length===1).find(z=>junto(q,z));if(c){r=q;s=junto(q,c);break}}
    if(!r){r=falta[0];s=fuera(r)[0]||con.map(z=>junto(r,z)).find(Boolean)}
    if(s)puerta(r,s,esBano(r.n)?.7:.8);con.push(r);falta=falta.filter(q=>q!==r)}
  if(ventanas)for(const r of P){const b=esBano(r.n),w=b?.6:1.2;for(const[e,k,u,v]of fuera(r)){const z=Math.min(w,v-u-.3),c=r2((u+v)/2);if(z<.4)continue;const o=[c,v-z/2-.15,u+z/2+.15].find(c=>libre(e,k,c-z/2,c+z/2));if(o==null)continue;pon('ventana',e,k,o,{ancho:r2(z),alto:b?.5:1.1,ant:b?1.6:.9});break}}
  if(puntos)for(const r of P){const X=r.x+r.w,Y=r.y+r.h;pt(r,'lu',r.x+r.w/2,r.y+r.h/2-.3);if(r.p)pt(r,'in',...en(r,r.p));
    if(r===P[0]&&r.p)pt(r,'ta',...en(r,[r.p[0],r.p[1],r.p[2]+.35]));
    if(esBano(r.n)){const v=r.w<r.h,far=r.p&&(v?r.p[0]==='h'&&r.p[1]>r.y+E:r.p[0]==='v'&&r.p[1]>r.x+E);['ducha','poceta','lavamanos'].forEach((n,i)=>{const t=(i+.5)/3*(far?-1:1)+(far?1:0),a=v?[X,r.y+r.h*(1-t)]:[r.x+r.w*(1-t),Y];pt(r,'af',a[0]-(v?0:.12),a[1]-(v?.12:0),n==='ducha'?1.1:n==='poceta'?.2:.5,n);pt(r,'de',a[0]-(v?.35:-.12),a[1]-(v?-.12:.35),n==='lavamanos'?.4:0,n)});pt(r,'to',r.x,r.y+r.h/2,1.1)}
    else if(esCoc(r.n)||esLav(r.n)){pt(r,'af',X,Y-.9,1.1);if(esCoc(r.n))pt(r,'ac',X,Y-.55,1.1);pt(r,'de',X,Y-.2,.4);pt(r,'to',r.x,r.y+r.h*.3,1.1);pt(r,'to',r.x,r.y+r.h*.7,1.1)}
    else{pt(r,'to',r.x,r.y+r.h/2);pt(r,'to',X,r.y+r.h/2);if(r.w*r.h>11)pt(r,'to',r.x+r.w/2,r.y)}}
  return normal({muros,abert,puntos:pts,amb:P.map(r=>({nombre:r.n,pol:[[r.x,r.y],[r.x+r.w,r.y],[r.x+r.w,r.y+r.h],[r.x,r.y+r.h]]})),falta:FALTA,par:{}})}
if(typeof module!=='undefined')module.exports={contornos,valT,TRAB,generar,normal,estirar,computo,largo,areaPol,n2};
