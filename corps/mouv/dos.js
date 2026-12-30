// Dos (tirage vertical, tirage horizontal), biceps, avant-bras.
import{V,Q,ss,mir,geo,REST,L,LV,qx,qy,qz,rad,plat,pointe,paume,box,tube,cable,elastique,poulie,tapis,boule,barre,prise,halt,kettle,disque,banc,sortie,colonne,barreFixe,caisse,chaise}from'../outils.js';
export const EX={};
const N=V.nor,perp=(a,u)=>N(V.sub(a,V.mul(u,V.dot(a,u)))),S0=REST[4],two=f=>[f(1),f(-1)],deux=f=>[1,-1].flatMap(f);
const f3=(n,x)=>EX[n]=x;
/* ---- outils propres au fichier ---- */
/** bras par angles : u = sens du bras, f = sens de l'avant-bras, ax = pouce, dir = sens de la main (poignet cassé) */
const bras=(s,a,u,f,ax,o={})=>{u=N(u);f=N(f);const d=N(o.dir||f),x=perp(ax,d),n=s>0?V.cross(d,x):V.cross(x,d),O=a.pt(2,[0,0,0]),up=V.sub(a.pt(2,[0,1,0]),O),fw=V.sub(a.pt(2,[0,0,1]),O),B=mir(S0,s),P=a.pt(2,B);let S=P,g;
  for(let k=0;k<5;k++){g=V.add(V.add(V.add(S,V.mul(u,.300)),V.mul(f,.262)),V.add(V.mul(d,.094),V.mul(n,.029)));const pre=N(V.sub(g,P)),l=ss(.1,1,V.dot(pre,up)),r=ss(.3,1,V.dot(pre,fw));S=a.pt(2,V.add(B,[-s*.030*l-s*.012*r,.058*l+(o.shr||0),.025*r*(o.pro??.6)]))}
  return{g,ax,dir:d,pole:V.add(V.sub(u,f),V.mul(o.pole||[0,0,-1],.03)),shr:o.shr,pro:o.pro}};
/** direction dans le plan de côté : a = degrés depuis « vers le bas » en allant vers l'avant ; e = écart vers l'extérieur */
const bas=(s,a,e=0)=>[s*e,-Math.cos(a*rad),Math.sin(a*rad)];
const pouce=(K,s)=>Q.rot(K.q[s>0?6:9],[0,0,1]),mil=K=>V.mix(prise(K,1),prise(K,-1),.5);
const tige=(P,r,c='metal',q,p=[0,0,0])=>({k:'tige'+r+P.flat().map(v=>v.toFixed(3)).join('_'),m:()=>geo().path(P,r),p,q,c});
/** poignée simple tirée vers `to` */
const poignee=(K,s,to,lien=cable)=>{const p=prise(K,s),x=V.mul(pouce(K,s),.062),j=V.add(p,V.mul(N(V.sub(to,p)),.13));return[tube(V.sub(p,x),V.add(p,x),.014,'noir'),tube(V.sub(p,x),j,.004,'noir'),tube(V.add(p,x),j,.004,'noir'),lien(j,to)]};
/** corde de poulie : un brin par main, nœud au bout */
const corde=(K,to,lien=cable)=>{const m=mil(K),j=V.add(m,V.mul(N(V.sub(to,m)),.17));return[...deux(s=>{const p=prise(K,s),x=pouce(K,s),k=V.dot(x,V.sub(j,p))>0?1:-1,a=V.add(p,V.mul(x,k*.065)),b=V.add(p,V.mul(x,-k*.07));return[tube(j,a,.012,'bois'),tube(a,b,.012,'bois'),boule(b,.023,'noir')]}),lien(j,to)]};
/** élastique tenu dans la main : le brin traverse le poing puis part vers `to` */
const brin=(K,s,to)=>{const p=prise(K,s),x=pouce(K,s),k=V.dot(x,V.sub(to,p))>0?1:-1;return[elastique(V.add(p,V.mul(x,-k*.06)),V.add(p,V.mul(x,k*.045))),elastique(V.add(p,V.mul(x,k*.045)),to)]};
const AX={pron:s=>[-s,0,0],sup:s=>[s,0,0],neutre:()=>[0,0,-1]};
/** appui sur les orteils : la chaussure est rigide, son bout descend plus bas que l'avant du pied */
const orteils=(s,p,a,yaw=0)=>pointe(s,V.add(p,[0,.076*Math.sin(a*rad)+.006,0]),a,yaw);
/** jambe à genoux : genou à (x, z), dessus du pied posé au sol derrière */
const genou=(s,x,z,y=.012)=>({p:[s*x,y+.062,z-.41],yaw:2,pitch:163,pole:[0,0,1]});

/* ==== tirage vertical ==== */
/** poste de tirage : siège, boudin, potence, charges */
const poste=(lift,py=2.08,pz=.17)=>[poulie([0,py,pz]),box([0,2.13,.42],.03,.03,.34,.012),box([0,1.07,.74],.03,1.07,.04,.012),box([0,.02,.25],.03,.02,.55,.01),box([0,.02,-.28],.24,.02,.035,.01),box([0,.02,.76],.28,.02,.035,.01),box([0,.455,-.02],.17,.035,.16,.03,'cuir'),box([0,.22,-.02],.028,.21,.028,.01),box([0,.735,.27],.20,.045,.045,.044,'cuir'),box([0,.70,.52],.022,.022,.24,.01),...[...Array(9)].map((_,i)=>box([0,.12+i*.058+(i>4?lift:0),.86],.13,.026,.05,.006,i>4?'vif':'noir')),tube([-.09,.05,.86],[-.09,2.1,.86],.008,'metal'),tube([.09,.05,.86],[.09,2.1,.86],.008,'metal')];
const barreT=(p)=>({k:'barreT',m:()=>geo().path([[-.62,-.085,0],[-.60,-.078,0],[-.43,-.006,0],[-.41,0,0],[.41,0,0],[.43,-.006,0],[.60,-.078,0],[.62,-.085,0]],.0135),p,c:'metal'});
const vp=({w,ax,y0,y1,z0=.07,z1=.13,pole,dy=0,un,barre:B,dos=1})=>({main:['lats'],sec:['bi','back','rdelt'],cam:{yaw:2.42,pitch:.10,dist:7,to:[0,1.05,.10],sh:[0,.1]},time:[1.1,.35,1.7,.35],
  at:t=>({pelvis:[0,.60,-.02],rot:qx(L(-2,-12*dos,t)),spine:[L(2,0,t),L(1,-7*dos,t)],head:L(-12,2,t),hand:(s,a)=>un&&s<0?{g:[-.15,.69,.14],ax:[1,0,.3],dir:N([.1,-.35,1]),pole:[-.7,-.3,-.7]}:{g:[s*w,L(y0,y1,t)+dy,L(z0,z1,t)],ax:ax(s),dir:N([0,1,L(.05,0,t)]),pole:pole(s),shr:L(0,-.012,t)},foot:s=>({p:[s*.16,.087,.40],yaw:8,pole:[s*.1,1,.8]})}),
  props:(t,K)=>{const y=L(y0,y1,t),z=L(z0,z1,t);return[...poste((y0-y)*.9),...B([0,y,z],K,t)]}});
const PT=[0,2.05,.13],PO={pron:s=>[s*.7,-1,-.25],serre:s=>[s*.35,-1,.25]};
f3('Tirage vertical',vp({w:.36,ax:AX.pron,y0:1.735,y1:1.165,pole:PO.pron,barre:p=>[barreT(p),cable(p,PT)]}));
f3('Tirage vertical prise large',vp({w:.50,ax:s=>[-s,.42,0],dy:-.036,y0:1.70,y1:1.175,pole:s=>[s*.9,-1,-.2],barre:p=>[barreT(p),cable(p,PT)]}));
f3('Tirage vertical supination',vp({w:.19,ax:AX.sup,y0:1.755,y1:1.15,z1:.15,pole:PO.serre,barre:p=>[barreT(p),cable(p,PT)]}));
// étrier à prises parallèles : e = demi-écart, h = hauteur de l'attache au-dessus des prises
const etrier=(p,e,h)=>[...deux(s=>[tube(V.add(p,[s*e,0,-.07]),V.add(p,[s*e,0,.07]),.0145,'noir'),tube(V.add(p,[s*e,0,.065]),V.add(p,[0,h,0]),.008,'metal'),tube(V.add(p,[s*e,0,-.065]),V.add(p,[0,h,0]),.008,'metal')]),cable(V.add(p,[0,h,0]),PT)];
f3('Tirage prise serrée',vp({w:.055,ax:AX.neutre,y0:1.745,y1:1.13,z1:.175,pole:s=>[s*.6,-1,.1],barre:p=>etrier(p,.055,.13)}));
f3('Tirage vertical prise neutre',vp({w:.23,ax:AX.neutre,y0:1.75,y1:1.15,z1:.15,pole:PO.serre,barre:p=>{const q=V.add(p,[0,.10,0]);return[tube(V.add(q,[-.25,0,0]),V.add(q,[.25,0,0]),.0135,'metal'),...deux(s=>[tube(V.add(p,[s*.23,0,-.07]),V.add(p,[s*.23,0,.07]),.0145,'noir'),tube(V.add(p,[s*.23,0,-.065]),V.add(q,[s*.23,0,0]),.008,'metal'),tube(V.add(p,[s*.23,0,.065]),V.add(q,[s*.23,0,0]),.008,'metal')]),cable(q,PT)]}}));
f3('Tirage vertical un bras',{...vp({w:.16,ax:AX.neutre,y0:1.76,y1:1.14,z1:.13,un:1,dos:.55,pole:s=>[s*.35,-1,.1],barre:(p,K)=>poignee(K,1,PT)}),sec:['bi','back','obl']});
{const pv=[0,1.55,.62],r=.592,A=t=>L(19,-34,t)*rad,P=(s,t)=>[s*.29,pv[1]+r*Math.sin(A(t)),pv[2]-r*Math.cos(A(t))];const b=vp({w:.29,ax:AX.pron,y0:1.743,y1:1.2,pole:PO.pron,barre:()=>[]});
f3('Tirage vertical machine',{...b,at:t=>({...b.at(t),hand:s=>({g:P(s,t),ax:[-s,0,0],pole:PO.pron(s),shr:L(0,-.012,t)})}),
  props:t=>[...poste((P(1,0)[1]-P(1,t)[1])*.7).slice(2),tube([-.40,1.55,.62],[.40,1.55,.62],.022,'cadre'),box([0,1.55,.67],.03,.03,.05),...deux(s=>{const p=P(s,t),q=V.add(p,[s*.10,0,0]),j=[s*.39,1.55,.62];return[tube(V.add(p,[-s*.07,0,0]),q,.0155,'noir'),tube(q,j,.017,'cadre'),tube(j,[s*.39,1.55-.17*Math.sin(A(t)),.62+.17*Math.cos(A(t))],.017,'cadre'),boule(j,.034)]})]})}
f3('Tirage vertical élastique',{main:['lats'],sec:['bi','back','rdelt'],cam:{yaw:2.42,pitch:.10,dist:6.4,to:[0,.96,0],sh:[0,0]},time:[1.1,.35,1.7,.35],
  at:t=>({pelvis:[0,.525,-.03],rot:qx(L(0,-7,t)),spine:[1,L(0,-5,t)],head:L(-8,2,t),hand:s=>({g:[s*L(.19,.27,t),L(1.675,1.09,t),L(.05,.10,t)],ax:N([-s*.35,0,-1]),pole:[s*.55,-1,-.1],shr:L(0,-.012,t)}),foot:s=>genou(s,.12,.0)}),
  props:(t,K)=>[...barreFixe(1.98,.06),tapis(-.2,.55),...deux(s=>brin(K,s,[s*.05,1.98,.06])),elastique([-.05,1.995,.06],[.05,1.995,.06],.009)]});

/* ==== tractions ==== */
const jambes=(p,z=-.18,y=.80,x=.085)=>s=>({p:[s*x,p[1]-.02-y,p[2]+z],yaw:4,pitch:38,pole:[0,0,1]});
/** b = bassin sous la barre bras tendus ; m = montée */
const trac=({w,ax,pole,h=2.3,b=1.185,m=.575,main=['lats'],sec=['bi','back','rdelt'],lean=13,app,z1=-.01,pied,dz=0,cam})=>({main,sec,cam:{yaw:2.45,pitch:.06,dist:7,to:[0,1.27,0],sh:[0,0],...cam},time:[1.3,.3,1.9,.45],
  at:t=>{const e=ss(0,.12,t),p=[0,h-b+m*t,L(0,z1,t)+dz];return{pelvis:p,rot:qx(L(1,-lean,t)),spine:[L(0,2,t),L(0,-5,t)],head:L(-4,4,t),hand:s=>({g:[s*w,h,0],ax:ax(s),dir:N([0,1,L(.02,.12,t)]),pole:pole(s),shr:-.014*e}),foot:pied?pied(p,t):jambes(p,L(-.18,-.12,t))}},props:(t,K,R)=>app?app(t,K,R):barreFixe(h)});
f3('Tractions',trac({w:.30,ax:AX.pron,b:1.18,pole:s=>[s*.75,-1,-.15]}));
f3('Tractions prise large',trac({w:.46,ax:AX.pron,b:1.125,m:.50,pole:s=>[s,-.9,-.15]}));
f3('Tractions supination',trac({w:.19,ax:AX.sup,main:['bi','lats'],sec:['back','rdelt','fore'],pole:s=>[s*.2,-1,.6],z1:-.03}));
const pn=h=>[...barreFixe(h+.05),...deux(s=>[tube([s*.22,h,-.10],[s*.22,h,.10],.0145,'noir'),tube([s*.22,h,-.095],[s*.22,h+.05,0],.009,'metal'),tube([s*.22,h,.095],[s*.22,h+.05,0],.009,'metal')])];
f3('Tractions prise neutre',trac({w:.22,ax:AX.neutre,pole:s=>[s*.3,-1,.45],app:()=>pn(2.3)}));
f3('Tractions avec élastique',trac({w:.30,ax:AX.pron,b:1.18,pole:s=>[s*.75,-1,-.15],dz:-.13,pied:(p,t)=>s=>s>0?{p:[.055,p[1]-.02-.725,p[2]+.37],yaw:0,pitch:8,pole:[0,0,1]}:{p:[-.10,p[1]-.02-.72,p[2]-.30],yaw:4,pitch:48,pole:[0,0,1]},
  app:(t,K,R)=>{const f=K.J[12],a=V.add(f,[0,-.088,.045]);return[...barreFixe(2.3),...[-.012,.022].map(d=>elastique([d*1.5,2.30,.018],V.add(a,[d*2.6,0,0]),.008)),elastique(V.add(a,[-.035,-.004,0]),V.add(a,[.06,-.004,0]),.009),elastique([-.03,2.316,0],[.045,2.316,0],.011)]}}));
{const h=2.3,b=trac({w:.32,ax:AX.pron,b:1.18,pole:s=>[s*.75,-1,-.15],cam:{dist:7.2,to:[0,1.25,.1],sh:[0,.1]},
  pied:p=>s=>({p:[s*.12,p[1]-.02-.43+.045,p[2]-.40],yaw:0,pitch:80,pole:[0,0,1]}),
  app:(t,K,R)=>{const k=K.J[11],y=k[1]-.062,z=k[2]-.13;return[...barreFixe(h).slice(0,1),...deux(s=>[box([s*.62,h/2,.02],.025,h/2,.03,.01),box([s*.62,.02,.1],.03,.02,.45,.01)]),box([0,.02,.50],.62,.02,.03,.01),box([0,h/2,.50],.035,h/2,.035,.01),box([0,h-.02,.25],.03,.02,.26,.01),box([0,y-.03,z],.23,.032,.20,.03,'cuir'),box([0,y-.085,z+.24],.03,.022,.36,.01),box([0,y-.085,.50],.05,.06,.05,.01,'noir'),...[...Array(9)].map((_,i)=>box([0,.12+i*.058+(i>4?.575*(1-t)*.8:0),.62],.13,.026,.05,.006,i>4?'vif':'noir')),tube([-.09,.05,.62],[-.09,h,.62],.008,'metal'),tube([.09,.05,.62],[.09,h,.62],.008,'metal'),
   ...deux(s=>box([s*.36,.42,.30],.10,.015,.10,.01,'noir')),...deux(s=>box([s*.46,.21,.30],.02,.21,.02,.01))]}});f3('Tractions assistées',b)}
/* cycle continu : la vue joue t de 0 à 1 puis revient d'un coup (pose de fin = pose de départ). lin() rend le temps régulier. */
const lin=t=>{let a=0,b=1;for(let i=0;i<40;i++){const x=(a+b)/2;x*x*x*(x*(6*x-15)+10)<t?a=x:b=x}return(a+b)/2};
{const h=2.0,zc=.30,ch=chaise(.45,0).map(p=>({...p,p:[p.p[0],p.p[1],zc-p.p[2]]}));
f3('Tractions négatives',{main:['lats'],sec:['bi','back','rdelt','fore'],cam:{yaw:2.2,pitch:.07,dist:6.8,to:[0,1.17,.08],sh:[0,.08]},time:[6.6,0,.001,.35],
  // 0-.66 descente freinée ; .66-.80 les pieds, restés juste au-dessus, se reposent sur la chaise ; .80-1 remontée en poussant dans les jambes
  at:t0=>{const x=lin(t0),d=x<.66?ss(0,1,x/.66)*.35+.65*x/.66:x<.79?1:1-ss(.79,.985,x),e=1-d,f=x<.7?ss(.0,.16,x):1-ss(.68,.79,x);const p=[0,h-1.18+.575*e,L(-.03,-.03,e)-.02];
   return{pelvis:p,rot:qx(L(1,-12,e)),spine:[L(0,2,e),L(0,-5,e)],head:L(-4,4,e),hand:s=>({g:[s*.30,h,0],ax:[-s,0,0],dir:N([0,1,L(.02,.12,e)]),pole:[s*.75,-1,-.15],shr:-.012*e}),
    foot:s=>{const a=L(6,46,ss(.7,1,e)),A=pointe(s,[s*.10,.45,.20],a,3);return{p:V.add(A.p,[0,.085*f,.02*f]),yaw:3,pitch:L(a,14,f),pole:[0,.15,1]}}}},props:()=>[...barreFixe(h),...ch]})}
const susp={main:['fore'],sec:['lats','back'],time:[1.8,.2,1.8,.2]};
f3('Suspension (secondes)',{...trac({w:.20,ax:AX.pron,pole:s=>[s*.75,-.3,.5],b:1.185,m:.012,lean:0,z1:0,cam:{yaw:.55}}),...susp});
f3('Suspension à la serviette (secondes)',{...trac({w:.07,ax:()=>[0,1,.05],h:2.13,pole:s=>[s*.8,-.3,.3],cam:{yaw:.55}}),...susp,sec:['lats','bi'],
  at:t=>{const p=[0,2.33-1.35+.012*t,-.035];return{pelvis:p,rot:qx(1),spine:[0,L(0,-2,t)],head:-3,hand:s=>({g:[s*.055,2.33-.20,.0],ax:N([0,.72,-.70]),pole:[s,-.6,.4],dir:N([-s*.2,.70,.72]),shr:-.012}),foot:jambes(p,-.30,.74)}},
  props:(t,K)=>[...barreFixe(2.33),...deux(s=>{const p=prise(K,s);return[tube([s*.02,2.345,0],V.add(p,[0,.05,0]),.019,'cadre'),tube(V.add(p,[0,.06,0]),V.add(p,[0,-.17,.0]),.019,'cadre')]}),tube([-.03,2.352,0],[.03,2.352,0],.02,'cadre')]});

/* ==== pull-over ==== */
const po=({ax,main=['lats'],x=.0,fin=14,bas0=0,app})=>({main,sec:['tri','back','abs'],cam:{yaw:1.95,pitch:.08,dist:6.9,to:[0,1.05,.30],sh:[0,.25]},time:[1.3,.35,1.7,.4],
  at:t=>({pelvis:[0,.915,-.10],rot:qx(L(22,10,t)),spine:[L(4,2,t),L(3,1,t)],head:L(-20,-6,t),hand:(s,a)=>{const A=L(128,fin,t);return{...bras(s,a,bas(s,A-6,L(-.02,.03,t)+x*t),bas(s,A+9,L(-.05,.0,t)+x*t),ax(s,A,t),{pole:[s*.6,.2,-1]})}},foot:s=>plat(s*.13,-.02,8)}),
  props:(t,K)=>app(t,K)});
const PH=(t,y=2.0)=>colonne(0,.95,y,[0,-1],L(0,.55,t)),so=sortie(0,.95,2.0,[0,-1]);
f3('Pullover poulie haute',po({ax:s=>[-s,0,0],app:(t,K)=>{const m=mil(K);return[...PH(t),tube(V.add(m,[-.30,0,0]),V.add(m,[.30,0,0]),.0135),cable(m,so)]}}));
f3('Pullover poulie à la corde',po({ax:(s,A)=>[-s*.25,Math.sin(A*rad),Math.cos(A*rad)],x:.10,app:(t,K)=>[...PH(t),...corde(K,so)]}));
f3('Pullover élastique',po({ax:(s,A)=>[-s*.8,Math.sin(A*rad)*.6,Math.cos(A*rad)*.6],x:.05,app:(t,K)=>[box([0,1.08,1.0],.04,1.08,.04),box([0,.02,.95],.26,.02,.22),box([0,2.02,.93],.03,.02,.04,.008,'noir'),...deux(s=>brin(K,s,[s*.012,2.02,.89]))]}));
f3('Pullover haltère',{main:['lats','pecs'],sec:['tri'],cam:{yaw:1.15,pitch:.20,dist:5.5,to:[0,.62,-.25],sh:[0,-.3]},time:[1.7,.3,1.4,.4],
  at:t=>({pelvis:[0,.558,.02],rot:qx(-90),spine:[-5,5],head:4,hand:s=>{const A=L(4,-68,t)*rad,d=[0,Math.cos(A),Math.sin(A)],b=[0,-Math.sin(A),Math.cos(A)];return paume(s,V.add([s*.038,.535,-.485],V.mul(d,.575)),V.add(V.mul(d,.5),V.add([-s*.55,0,0],V.mul(b,-.45))),d,[s*.9,.0,.55])},foot:s=>({p:[s*.27,.087,.44],yaw:14,pole:[s*.35,1,.6]})}),
  props:t=>{const A=L(4,-68,t)*rad,d=[0,Math.cos(A),Math.sin(A)],c=V.add([0,.535,-.485],V.mul(d,.575-.063)),q=Q.fr([1,0,0],[0,0,1],d,[1,0,0]);return[...banc(0,.44,.05),{k:'grip',p:c,q},...[-1,1].map(e=>({k:'bell',p:V.add(c,V.mul(d,e*.095)),q,c:'noir'}))]}});
f3('Tirage allongé à la serviette',{main:['back','lats'],sec:['rdelt','bi','low'],cam:{yaw:1.0,pitch:.42,dist:6.4,to:[0,.14,-.02],sh:[0,0]},time:[1.3,.4,1.6,.4],
  at:t=>({pelvis:[0,.125,-.10],rot:qx(86),spine:[-3,L(-5,-9,t)],head:L(-2,-2,t),hand:s=>({g:[s*L(.34,.36,t),L(.13,.20,t),L(.98,.66,t)],ax:[-s,0,0],pole:[s,L(.1,-.05,t),-.55]}),foot:s=>({p:[s*.12,.075,-.963],yaw:4,pitch:158,pole:[0,-1,0]})}),
  props:(t,K)=>{const a=prise(K,1),b=prise(K,-1);return[tapis(-.05,1.15,.36),tube(V.add(a,[.10,0,0]),V.add(b,[-.10,0,0]),.017,'cadre')]}});

/* ==== tirage horizontal : assis ==== */
const cale=(s,p,a)=>{const q=qx(a);return box(V.add(p,Q.rot(q,[0,-.100,.045])),.075,.012,.15,.01,'noir',q)};
const AH={neutre:()=>[0,1,0],pron:s=>[-s,0,0]};
const siegeBas=lift=>[box([0,.355,-.10],.17,.035,.24,.03,'cuir'),box([0,.17,-.10],.03,.15,.03),box([0,.02,-.10],.24,.02,.035),box([0,.10,.45],.03,.022,.56),box([0,.05,.0],.03,.05,.03),...colonne(0,1.08,.46,[0,-1],lift,1.75),...deux(s=>[cale(s,[s*.14,.30,.66],-55),box([s*.09,.17,.80],.05,.018,.018)])],so2=sortie(0,1.08,.46,[0,-1]);
const assis=({w0,w1=w0,ax,y0=.80,y1=.70,z0=.63,z1=.165,pole,app,un,main=['back','lats'],sec=['bi','rdelt'],r0=9,r1=-3})=>({main,sec,cam:{yaw:2.05,pitch:.13,dist:6.2,to:[0,.80,.32],sh:[0,.3]},time:[1.1,.35,1.6,.35],
  at:t=>({pelvis:[0,.497,-.06],rot:qx(L(r0,r1,t)),spine:[L(3,0,t),L(4,-5,t)],head:L(-10,2,t),hand:s=>un&&s<0?{...paume(s,[-.135,.665,.20],[.25,-.0,1],[0,-1,0],[-.8,.1,-.7])}:{g:[s*L(w0,w1,t),L(y0,y1,t),L(z0,z1,t)],ax:ax(s),pole:pole(s,t),shr:-.012,pro:L(1,.2,t)},foot:s=>({p:[s*.14,.30,.66],yaw:5,pitch:-55,pole:[s*.12,1,.2]})}),
  props:(t,K)=>[...siegeBas(L(0,.42,t)),...app(K,t)]});
const triangle=(K,to)=>{const m=mil(K),j=V.add(m,V.mul(N(V.sub(to,m)),.15));return[...deux(s=>{const p=prise(K,s),x=V.mul(pouce(K,s),.065),a=V.add(p,x),b=V.sub(p,x);return[tube(a,b,.0145,'noir'),tube(a,j,.008,'metal'),tube(b,j,.008,'metal')]}),cable(j,to)]};
f3('Rowing assis',assis({w0:.055,ax:AH.neutre,pole:s=>[s*.35,-.5,-1],app:K=>triangle(K,so2)}));
f3('Rowing poulie basse un bras',{...assis({w0:.14,w1:.19,ax:AH.neutre,un:1,pole:s=>[s*.25,-.5,-1],r0:5,app:K=>poignee(K,1,so2)}),sec:['bi','rdelt','obl']});
f3('Rowing poulie prise large',assis({w0:.42,ax:AH.pron,y0:.90,y1:.87,z0:.56,z1:.165,main:['back','rdelt'],sec:['lats','bi'],pole:s=>[s,-.15,-.7],app:K=>{const m=mil(K);return[{k:'barreH',m:()=>geo().path([[-.60,0,.07],[-.52,0,.01],[-.49,0,0],[.49,0,0],[.52,0,.01],[.60,0,.07]],.0135),p:m,c:'metal'},cable(m,so2)]}}));
{const P=(s,t)=>{const a=L(12.5,-19,t)*rad;return[s*.235,1.78-.86*Math.cos(a),.42+.86*Math.sin(a)]};
f3('Rowing machine appui pectoral',{main:['back','lats'],sec:['bi','rdelt'],cam:{yaw:2.05,pitch:.12,dist:6.5,to:[0,.93,.25],sh:[0,.25]},time:[1.1,.35,1.6,.35],
  at:t=>({pelvis:[0,.60,-.02],rot:qx(3),spine:[1,L(2,-1,t)],head:L(-4,0,t),hand:s=>({g:P(s,t),ax:[0,1,.0],pole:[s*.35,-.5,-1],shr:-.012,pro:L(1,.2,t)}),foot:s=>({p:[s*.21,.087,.34],yaw:12,pole:[s*.35,1,.8]})}),
  props:(t,K)=>[box([0,.455,-.03],.17,.035,.17,.03,'cuir'),box([0,.22,-.03],.03,.21,.03),box([0,.02,.28],.03,.02,.56),box([0,.02,-.26],.26,.02,.035),box([0,.02,.82],.28,.02,.035),box([0,.98,.185],.135,.17,.035,.03,'cuir'),box([0,.90,.47],.025,.022,.27),box([0,.93,.76],.035,.93,.04),box([0,1.80,.58],.03,.03,.20),tube([-.36,1.78,.42],[.36,1.78,.42],.022,'cadre'),
   ...[...Array(9)].map((_,i)=>box([0,.12+i*.058+(i>4?L(0,.36,t):0),.90],.13,.026,.05,.006,i>4?'vif':'noir')),...deux(s=>{const p=prise(K,s),j=[s*.35,1.78,.42],q=[s*.35,p[1]+.085,p[2]];return[tube(V.add(p,[0,-.07,0]),V.add(p,[0,.085,0]),.0155,'noir'),tube(V.add(p,[0,.085,0]),q,.013,'cadre'),tube(q,j,.018,'cadre'),boule(j,.034),tube([s*.09,.05,.90],[s*.09,1.8,.90],.008,'metal')]})]})}
f3('Rowing poulie haute',{main:['back','lats'],sec:['bi','rdelt'],cam:{yaw:2.1,pitch:.08,dist:6.8,to:[0,1.02,.35],sh:[0,.3]},time:[1.1,.35,1.6,.35],
  at:t=>({pelvis:[0,.545,-.02],rot:qx(L(6,-6,t)),spine:[2,L(2,-5,t)],head:L(-12,0,t),hand:s=>({g:[s*L(.13,.25,t),L(1.50,1.02,t),L(.46,.17,t)],ax:N([-s*.3,.75,-.6]),pole:[s*.5,-1,-.6],shr:-.012}),foot:s=>s>0?{p:[.13,.087,.40],yaw:6,pole:[.1,.6,1]}:genou(s,.11,.03)}),
  props:(t,K)=>[tapis(-.18,.40),...colonne(0,1.05,2.0,[0,-1],L(0,.45,t)),...deux(s=>poignee(K,s,sortie(0,1.05,2.0,[0,-1])))]});

/* ==== rowing un bras sur banc ==== */
const dec=(P,d)=>P.map(p=>({...p,p:V.add(p.p,d)}));
const unBras=charge=>({main:['lats','back'],sec:['bi','rdelt'],cam:{yaw:.95,pitch:.20,dist:5.9,to:[0,.66,-.12],sh:[0,-.15]},time:[1.1,.35,1.6,.35],
  at:t=>({pelvis:[0,.905,-.40],rot:qx(79),spine:[1,L(3,0,t)],head:-10,hand:(s,a)=>s<0?{...paume(s,[-.20,.458,.14],[.15,0,1],[0,-1,0],[-.6,.2,-1])}:bras(s,a,bas(s,L(3,-101,t),L(.02,.22,t)),bas(s,L(1,3,t),L(0,-.06,t)),[0,0,1],{pole:[.2,.3,-1],shr:L(-.015,0,t)}),
   foot:s=>s<0?{p:[-.125,.50,-.80],yaw:0,pitch:165,pole:[0,-.6,1]}:plat(.21,-.42,10)}),
  props:(t,K)=>[...dec(banc(0,.44,-.06),[-.14,0,0]),...charge(K)]});
f3('Rowing haltère un bras',unBras(K=>halt(K,1)));
f3('Rowing kettlebell un bras',unBras(K=>kettle(prise(K,1),qy(-90))));

/* ==== rowing buste penché ==== */
const penche=({p=[0,.80,-.27],r=48,g0,g1,ax,w,foot,app,pole=s=>[s*.5,.5,-1],main=['back','lats'],sec=['bi','rdelt','low'],cam,tz=.25,dir})=>({main,sec,cam:{yaw:1.05,pitch:.13,dist:6.1,to:[0,.72,0],sh:[0,0],...cam},time:[1.1,.35,1.6,.4],
  at:t=>({pelvis:p,rot:qx(r),spine:[1,L(3,0,t)],head:-18,hand:s=>({g:[s*(Array.isArray(w)?L(...w,t):w),L(g0[0],g1[0],t),L(g0[1],g1[1],ss(tz,1,t)*.7+.3*t)],ax:ax(s),pole:pole(s),shr:L(-.01,0,t),dir:dir&&dir(t)}),foot:foot||(s=>plat(s*.14,-.02,8))}),props:(t,K)=>app(K,t)});
f3('Rowing barre buste penché',penche({g0:[.475,.13],g1:[.785,-.05],w:.31,ax:AH.pron,app:K=>barre(mil(K))}));
f3('Rowing haltères buste penché',penche({g0:[.475,.13],g1:[.80,-.10],w:[.20,.245],ax:()=>[0,0,1],pole:s=>[s*.2,.5,-1],app:K=>deux(s=>halt(K,s))}));
f3('Rowing T-bar',penche({r:45,p:[0,.80,-.25],g0:[.50,.14],g1:[.775,-.02],w:.062,ax:()=>[0,.18,1],pole:s=>[s*.35,.5,-1],foot:s=>plat(s*.22,-.02,14),cam:{dist:6.7,to:[0,.70,-.18],sh:[0,-.2],yaw:1.0},
  app:K=>{const m=mil(K),o=[0,.05,-1.15],d=N(V.sub(m,o)),P=k=>V.add(o,V.mul(d,k)),h=V.len(V.sub(m,o)),q=Q.fr([1,0,0],[0,1,0],d,N(V.cross(d,[1,0,0])));return[tube(o,P(1.80),.0135,'metal'),tube(P(h+.24),P(1.80),.024,'metal'),{k:'ps',p:P(h+.31),q,c:'noir'},{k:'ps',p:P(h+.345),q,c:'vif'},{k:'clip',p:P(h+.375),q},box([0,.02,-1.15],.13,.02,.13),box([0,.05,-1.15],.035,.04,.05,.01,'noir'),
   tube([-.10,m[1]-.0,m[2]].map((v,i)=>i?v+d[i]*.075:v),[.10,m[1],m[2]].map((v,i)=>i?v+d[i]*.075:v),.010,'metal'),...deux(s=>[tube(V.add([s*.062,m[1],m[2]],V.mul(d,-.07)),V.add([s*.062,m[1],m[2]],V.mul(d,.08)),.0145,'noir')])]}}));
f3('Rowing Pendlay',{...penche({p:[0,.805,-.43],r:80,g0:[.235,.075],g1:[.70,-.04],w:.33,ax:AH.pron,pole:s=>[s*.7,.5,-.8],tz:.1,cam:{to:[0,.62,-.05],yaw:1.1},app:K=>barre(mil(K))}),time:[.9,.2,1.1,.6]});
f3('Rowing à la Smith machine',penche({p:[0,.845,-.24],r:45,g0:[.545,.125],g1:[.855,.125],w:.32,ax:AH.pron,cam:{dist:6.9,to:[0,.98,.05],sh:[0,.05],yaw:.6,pitch:.18},
  app:(K)=>{const m=mil(K);return[...barre(m,true),...deux(s=>[box([s*.60,1.03,.20],.03,1.03,.03),box([s*.60,.02,.08],.035,.02,.42),tube([s*.60,.05,m[2]],[s*.60,2.02,m[2]],.012,'metal'),box([s*.60,2.03,.15],.03,.03,.08),box([s*.60,m[1],m[2]],.022,.045,.022,.01,'noir')]),box([0,2.03,.20],.60,.03,.03)]}}));

/* ==== rowing inversé, au sol, à la porte ==== */
f3('Rowing inversé (sous une table ou une barre)',{main:['back','lats'],sec:['bi','rdelt','abs'],cam:{yaw:1.1,pitch:.16,dist:6.3,to:[0,.52,.35],sh:[0,.35]},time:[1.2,.35,1.6,.4],
  at:t=>{const f=L(14,33,t)*rad,u=[0,Math.sin(f),-Math.cos(f)],n=[0,Math.cos(f),Math.sin(f)],A=[0,.106,.955],q=qx(L(14,33,t)-90);return{pelvis:V.add(A,V.add(V.mul(u,.862),V.mul(n,.028))),rot:q,spine:[0,L(0,-3,t)],head:L(8,2,t),hand:s=>({g:[s*.30,.95,0],ax:[-s,0,0],pole:[s*.9,-1,-.5],shr:L(-.012,-.012,t)}),foot:s=>({p:V.add(A,[s*.09,0,0]),yaw:5,rot:q,pitch:6,pole:[0,1,.2]})}},props:()=>[...barreFixe(.95),tapis(.35,.95)]});
f3('Rowing élastique',{main:['back','lats'],sec:['bi','rdelt'],cam:{yaw:1.95,pitch:.20,dist:5.6,to:[0,.42,.28],sh:[0,.3]},time:[1.1,.35,1.6,.35],
  at:t=>({pelvis:[0,.132,-.05],rot:qx(L(6,-3,t)),spine:[L(4,1,t),L(4,-4,t)],head:L(-9,2,t),hand:s=>({g:[s*L(.13,.20,t),L(.46,.345,t),L(.585,.135,t)],ax:N([-s*.2,1,0]),pole:[s*.3,-.35,-1],shr:-.012,pro:L(1,.2,t)}),foot:s=>({p:[s*.10,.077,.765],yaw:6,pitch:-86,pole:[s*.1,1,0]})}),
  props:(t,K)=>[tapis(.2,.85),...deux(s=>brin(K,s,[s*.135,.150,.845])),elastique([-.135,.150,.845],[-.10,.150,.866]),elastique([.135,.150,.845],[.10,.150,.866]),elastique([-.10,.150,.866],[.10,.150,.866])]});
f3('Rowing à la serviette (porte)',{main:['back','lats'],sec:['bi','rdelt'],cam:{yaw:2.05,pitch:.10,dist:6.5,to:[0,1.0,.10],sh:[0,.1]},time:[1.2,.35,1.6,.4],
  at:t=>{const f=L(23,9,t),q=qx(-f),A=[0,.087,.24];return{pelvis:V.add(A,Q.rot(q,[0,.861,.025])),rot:q,spine:[0,L(2,-3,t)],head:L(10,3,t),hand:s=>({g:[s*.065,L(1.40,1.415,t),L(.335,.315,t)],ax:N([0,1,.25]),pole:[s*.6,-1,-.4],shr:-.012,pro:L(1,.3,t)}),foot:s=>plat(s*.12,.24,6)}},
  props:(t,K)=>[box([0,1.01,.66],.43,1.01,.02,.008,'bois'),...deux(s=>box([s*.485,1.05,.66],.045,1.05,.04,.008)),box([0,2.095,.66],.53,.045,.04,.008),tube([.36,.98,.61],[.36,.98,.65],.012,'metal'),tube([.26,.98,.605],[.37,.98,.605],.011,'metal'),
   ...deux(s=>{const p=prise(K,s),x=pouce(K,s),a=V.add(p,V.mul(x,.06)),h=[s*.05,2.0,.625];return[tube(V.add(p,V.mul(x,-.13)),a,.020,'cadre'),tube(a,h,.020,'cadre'),tube(h,[s*.05,2.035,.655],.020,'cadre')]})]});
f3('Rowing debout élastique',{main:['back','lats'],sec:['bi','rdelt'],cam:{yaw:2.05,pitch:.10,dist:6.6,to:[0,.93,.35],sh:[0,.35]},time:[1.1,.35,1.6,.35],
  at:t=>({pelvis:[0,.915,-.06],rot:qx(L(8,5,t)),spine:[1,L(3,-3,t)],head:L(-8,-2,t),hand:(s,a)=>bras(s,a,bas(s,L(58,-42,t),L(-.05,.20,t)),bas(s,L(66,80,t),L(-.05,-.02,t)),[0,1,.2],{pole:[s*.3,-.5,-1],shr:-.012,pro:L(1,.2,t)}),foot:s=>plat(s*.13,-.02,8)}),
  props:(t,K)=>[box([0,.70,1.2],.04,.70,.04),box([0,.02,1.17],.26,.02,.22),box([0,1.08,1.14],.03,.03,.03,.008,'noir'),...deux(s=>brin(K,s,[s*.012,1.08,1.11]))]});

/* ==== haussements d'épaules ==== */
const shrug=({e=.10,z=2,ax,app,cam})=>({main:['traps'],sec:['fore'],cam:{yaw:2.5,pitch:.10,dist:5.9,to:[0,.90,0],sh:[0,0],...cam},time:[.8,1,1.2,.4],
  at:t=>({pelvis:[0,.942,0],rot:qx(2),spine:[0,1],head:-2,hand:(s,a)=>bras(s,a,bas(s,z,e),bas(s,z+2,e*.8),ax(s),{shr:L(-.015,.062,t)}),foot:s=>plat(s*.125,-.02,8)}),props:(t,K)=>app(K,t)});
f3('Shrugs haltères',shrug({e:.16,ax:()=>[0,0,1],app:K=>deux(s=>halt(K,s))}));
f3('Shrugs barre',shrug({e:.16,z:11,ax:AH.pron,app:K=>barre(mil(K))}));
f3('Shrugs élastique',shrug({e:.13,ax:()=>[0,0,1],app:K=>[...deux(s=>[...poignee(K,s,[s*.165,.012,.03],elastique),elastique([s*.165,.012,.03],[s*.03,.008,.03])]),elastique([-.04,.008,.03],[.04,.008,.03])]}));
f3('Shrugs machine',shrug({e:.20,ax:()=>[0,0,1],cam:{dist:6.3,to:[0,.90,.10],sh:[0,.1]},app:(K,t)=>[box([0,.02,.55],.36,.02,.05),box([0,.62,.55],.035,.62,.04),tube([-.36,.60,.55],[.36,.60,.55],.022,'cadre'),box([0,.02,.05],.03,.018,.52),...deux(s=>{const p=prise(K,s),j=[s*.36,.60,.55],a=[s*.36,p[1],p[2]+.12],d=V.sub(a,j),b=V.add(a,V.mul(N(d),.36));return[tube(V.add(p,[0,0,-.07]),V.add(p,[0,0,.12]),.0155,'noir'),tube(V.add(p,[0,0,.12]),a,.014,'cadre'),tube(j,b,.020,'cadre'),boule(j,.036),tube(V.add(b,[0,0,0]),V.add(b,[s*.13,0,0]),.024,'metal'),{k:'pl',p:V.add(b,[s*.055,0,0]),c:'noir'},{k:'ps',p:V.add(b,[s*.095,0,0]),c:'vif'}]})]}));

/* ==== banc incliné, à plat ventre ==== */
const tour=(P,z=0)=>P.map(p=>({...p,p:[-p.p[0],p.p[1],z-p.p[2]],q:Q.mul(qy(180),p.q||[0,0,0,1])}));
const ventre=({main,sec,hand,app,cam})=>({main,sec,cam:{yaw:1.0,pitch:.14,dist:6.1,to:[0,.70,.12],sh:[0,.1],...cam},time:[1.1,.35,1.6,.4],
  at:t=>({pelvis:[0,.728,.125],rot:qx(50),spine:[0,L(2,-1,t)],head:-14,hand:(s,a)=>hand(s,a,t),foot:s=>({...orteils(s,[s*.25,0,-.47],52,6),pole:[s*.3,.1,1]})}),props:(t,K)=>[...tour(banc(40,.44,0)),...app(K,t)]});
f3('Rowing haltères appui poitrine',ventre({main:['back','lats'],sec:['rdelt','bi'],hand:(s,a,t)=>bras(s,a,bas(s,L(2,-82,t),L(.05,.38,t)),bas(s,L(0,2,t),L(0,-.05,t)),[-s*L(.35,.15,t),0,1],{pole:[s*.4,.3,-1],shr:L(-.012,0,t)}),app:K=>deux(s=>halt(K,s))}));

/* ==== renégat, rack pull ==== */
f3('Rowing renégat',{main:['back','lats'],sec:['abs','obl','bi','tri'],cam:{yaw:1.0,pitch:.20,dist:6.1,to:[0,.38,-.45],sh:[0,-.45]},time:[1.1,.35,1.4,.5],
  at:t=>({pelvis:[L(0,-.025,t),.505,-.50],rot:qx(70),spine:[1,1],head:-10,hand:(s,a)=>{const S={g:[s*.20,.057,.0],ax:[0,0,1],dir:[0,-1,0],pole:[s*.35,.2,-1]};if(s<0||!t)return S;const B=bras(s,a,bas(s,L(4,-92,t),L(.06,.16,t)),bas(s,L(2,6,t),L(0,-.04,t)),[0,0,1],{pole:[.2,.2,-1]}),k=ss(0,.22,t);return{...B,g:LV(S.g,B.g,k),dir:V.nor(LV(S.dir,B.dir||S.dir,k)),pole:LV(S.pole,B.pole,k)}},foot:s=>({p:[s*.23,.200,-1.283],yaw:3,pitch:62,pole:[0,-1,.4]})}),
  props:(t,K)=>[...halt(K,1),...halt(K,-1)]});
f3('Rack pull',{main:['back','glutes'],sec:['low','hams','traps','fore'],cam:{yaw:1.0,pitch:.12,dist:6.5,to:[0,.88,.05],sh:[0,.05]},time:[1.5,.35,1.7,.5],
  at:t=>({pelvis:[0,L(.835,.945,t),L(-.29,0,t)],rot:qx(L(57,1,t)),spine:[L(1,0,t),L(2,0,t)],head:L(-22,0,t),hand:s=>({g:[s*.27,L(.455,.80,t)+.055*Math.sin(Math.PI*t),L(.125,.135,t)],ax:[-s,0,0],pole:[s*.5,0,-1]}),foot:s=>plat(s*.12,-.02,7)}),
  props:(t,K)=>[...barre(mil(K)),...deux(s=>[box([s*.55,.85,-.38],.03,.85,.03),box([s*.55,.02,-.08],.035,.02,.38),box([s*.55,.418,-.08],.022,.022,.30,.01,'noir')]),box([0,1.67,-.38],.55,.03,.03)]});

/* ==== curls ==== */
const pc=a=>[0,Math.sin(a*rad),Math.cos(a*rad)];   // « vers le haut » de l'avant-bras plié : pouce en prise marteau
const PR={sup:(s,a)=>V.add([s,0,0],V.mul(pc(a),.12)),mart:(s,a)=>pc(a),pron:(s,a)=>V.add([-s,0,0],V.mul(pc(a),.05)),ezs:(s,a)=>V.add([s*.906,0,0],V.mul(pc(a),.423)),ezp:(s,a)=>V.add([-s*.906,0,0],V.mul(pc(a),.423))};
const curl=({ax,app,u0=2,u1=8,ue=.14,a0=9,a1=136,e0=.06,e1=.0,un,main=['bi'],sec=['fore'],cam,foot,z=0,at,time})=>({main,sec,cam:{yaw:.62,pitch:.07,dist:5.9,to:[0,.90,0],sh:[0,0],...cam},time:time||[1.1,.3,1.6,.35],
  at:t=>({pelvis:[0,.94,z],rot:qx(1),spine:[-1,L(1,-1,t)],head:0,hand:(s,a)=>{const k=un&&s<0?0:t,A=L(a0,a1,k),e=L(e0,e1,k);return un&&s<0?bras(s,a,bas(s,2,.14),bas(s,8,.10),un===2?PR.mart(s,8):[0,0,1]):bras(s,a,bas(s,L(u0,u1,k),ue),bas(s,A,e),ax(s,A,k))},foot:foot||(s=>plat(s*.125,-.02,9))}),props:(t,K)=>app(K,t)});
const hh=K=>deux(s=>halt(K,s));
f3('Curl biceps haltère',curl({ax:PR.sup,e0:.09,e1:.05,app:hh}));
f3('Curl marteau',curl({ax:PR.mart,e0:.05,e1:.03,app:hh,main:['bi','fore'],sec:[]}));
f3('Curl inversé haltères',curl({ax:PR.pron,a0:12,a1:124,e0:.02,e1:.02,app:hh,main:['fore'],sec:['bi']}));
f3('Curl marteau croisé',{...curl({ax:(s,A,k)=>V.add(pc(A),[s*.45*k,0,0]),un:2,a1:118,e0:.05,e1:-.62,u1:6,app:hh,main:['bi','fore'],sec:[]}),cam:{yaw:.25,pitch:.07,dist:5.9,to:[0,.90,0],sh:[0,0]}});
// Zottman : un cycle entier de 0 à 1 (montée paumes en haut, rotation, descente paumes en bas, rotation)
{const c=curl({ax:PR.sup,app:hh,main:['bi','fore'],sec:[],time:[5.4,0,.001,.25]});f3('Curl Zottman',{...c,at:t0=>{const x=lin(t0),m=x<.5?ss(0,.32,x):1-ss(.44,.90,x),f=(x<.6?ss(.32,.44,x):1-ss(.90,1,x))*Math.PI,A=L(9,132,m);
  return{...c.at(0),hand:(s,a)=>({...bras(s,a,bas(s,L(2,8,m),.14),bas(s,A,L(.07,.03,m)),V.add([s*Math.cos(f),0,0],V.mul(pc(A),Math.sin(f)+.08))),fixe:1})}}})}
const disques=(P,q,x0)=>[-1,1].flatMap(s=>[{k:'ps',p:P([s*x0,0,0]),q,c:'noir'},{k:'ps',p:P([s*(x0+.035),0,0]),q,s:[1,.82,.82],c:'vif'},{k:'clip',p:P([s*(x0+.065),0,0]),q}]);
const courte=K=>{const m=mil(K),P=v=>V.add(m,v);return[tube(P([-.62,0,0]),P([.62,0,0]),.0135),...disques(P,undefined,.50)]};
/** barre EZ : sens = 1 paumes en haut, -1 paumes en bas (barre retournée) */
const ez=(K,sens=1,poids=1)=>{const m=mil(K),y=pouce(K,1),q=Q.fr([1,0,0],[0,1,0],[1,0,0],N([0,y[1]*sens,y[2]*sens])),P=v=>V.add(m,Q.rot(q,v)),B=[[.05,0,0],[.12,-.033,0],[.26,.033,0],[.33,0,0],[.60,0,0]];return[{k:'ez',m:()=>geo().path([...B.map(v=>[-v[0],v[1],0]).reverse(),...B],.0135),p:m,q,c:'metal'},...(poids?disques(P,q,.47):[-1,1].map(s=>({k:'clip',p:P([s*.44,0,0]),q})))]};
f3('Curl barre droite',curl({ax:PR.sup,u0:7,a0:19,e0:-.05,e1:-.05,app:courte}));
f3('Curl barre EZ',curl({ax:PR.ezs,u0:7,a0:19,e0:-.07,e1:-.07,app:K=>ez(K)}));
f3('Curl inversé barre EZ',curl({ax:PR.ezp,u0:8,a0:26,a1:124,e0:-.07,e1:-.07,app:K=>ez(K,-1),main:['fore'],sec:['bi']}));
const cc={cam:{yaw:1.25,pitch:.09,dist:6.4,to:[0,.90,.35],sh:[0,.3]}},CB=t=>colonne(0,1.0,.14,[0,-1],L(0,.40,t),1.9),sb=sortie(0,1.0,.14,[0,-1]),droite=(K,t)=>{const m=mil(K);return[...CB(t),tube(V.add(m,[-.30,0,0]),V.add(m,[.30,0,0]),.0135),cable(m,sb)]};
f3('Curl poulie',curl({...cc,ax:PR.sup,u0:7,a0:20,e0:-.05,e1:-.05,app:droite}));
f3('Curl inversé poulie',curl({...cc,ax:PR.pron,u0:8,a0:26,a1:124,e0:-.03,e1:-.03,app:droite,main:['fore'],sec:['bi']}));
f3('Curl poulie à la corde',curl({...cc,ax:(s,A,k)=>V.add(pc(A),[-s*L(.25,-.25,k),0,0]),u0:6,a0:24,a1:130,e0:-.38,e1:-.12,ue:.10,app:(K,t)=>[...CB(t),...corde(K,sb)],main:['bi','fore'],sec:[]}));
f3('Curl poulie un bras',{cote:1,...curl({ax:PR.sup,un:1,u0:-22,u1:-14,a0:-8,a1:118,e0:.05,e1:.02,cam:{yaw:1.05,pitch:.09,dist:6.4,to:[0,.90,-.35],sh:[0,-.3]},foot:s=>s>0?plat(.12,-.17,8):plat(-.12,.17,8),app:(K,t)=>{return[...colonne(.46,-1.1,.14,[0,1],L(0,.36,t),1.9),...poignee(K,1,sortie(.46,-1.1,.14,[0,1]))]}})});
const sousPieds=(x=.125,z=.035)=>elastique([-x,.007,z],[x,.007,z],.006),bandes=(K,x=.20)=>[...deux(s=>[...poignee(K,s,[s*x,.014,.035],elastique),elastique([s*x,.014,.035],[s*.12,.006,.035])]),sousPieds()];
f3('Curl élastique',curl({ax:PR.sup,a0:12,e0:.08,e1:.05,app:K=>bandes(K)}));
f3('Curl inversé élastique',curl({ax:PR.pron,a0:14,a1:122,e0:.05,e1:.03,app:K=>bandes(K),main:['fore'],sec:['bi']}));

/* ---- pupitre ---- */
const UA=50,pup=({ax,app,e=-.03,ue=.06,main=['bi'],cam})=>({main,sec:['fore'],cam:{yaw:1.0,pitch:.14,dist:5.9,to:[0,.78,.22],sh:[0,.2],...cam},time:[1.1,.3,1.7,.35],
  at:t=>({pelvis:[0,.60,-.08],rot:qx(8),spine:[4,6],head:-8,hand:(s,a)=>{const A=L(UA+12,162,t);return bras(s,a,bas(s,UA,ue),bas(s,A,e),ax(s,A),{pro:.2,pole:[s*.2,-1,0]})},foot:s=>({p:[s*.23,.087,.30],yaw:14,pole:[s*.5,1,.6]})}),
  props:(t,K)=>{const e=V.mix(K.J[5],K.J[8],.5),u=[0,-Math.cos(UA*rad),Math.sin(UA*rad)],n=[0,-u[2],u[1]],q=qx(90-UA),c=V.add(e,V.add(V.mul(u,-.068),V.mul(n,.095)));return[box([0,.455,-.07],.17,.035,.16,.03,'cuir'),box([0,.22,-.07],.03,.21,.03),box([0,.02,.12],.03,.02,.42),box([0,.02,-.26],.24,.02,.035),box([0,.02,.52],.26,.02,.035),box(c,.27,.032,.15,.03,'cuir',q),box([0,(c[1]-.04)/2,c[2]+.03],.032,(c[1]-.04)/2,.032),...app(K,t,e)]}});
f3('Curl pupitre barre EZ',pup({ax:PR.ezs,app:K=>ez(K)}));
const pupM=barre1=>(K,t,e)=>[...deux(s=>{const p=prise(K,s),j=[s*.35,e[1],e[2]],q=[s*.35,p[1],p[2]],d=V.sub(q,j),o=N(d);return[...(barre1?[tube([0,p[1],p[2]],q,.0145,'noir')]:[tube(V.add(p,[-s*.07,0,0]),q,.0155,'noir')]),tube(V.sub(j,V.mul(o,.12)),V.add(q,V.mul(o,.02)),.017,'cadre'),boule(j,.034),tube([s*.35,.05,e[2]+.05],j,.018,'cadre')]}),tube([-.35,.05,e[2]+.05],[.35,.05,e[2]+.05],.02,'cadre'),box([0,.02,.72],.03,.02,.22),box([0,.62,.93],.035,.62,.035),box([0,1.22,.86],.10,.02,.10),box([0,.02,.86],.24,.02,.14),...[...Array(9)].map((_,i)=>box([0,.12+i*.058+(i>4?L(0,.40,t):0),.83],.12,.026,.05,.006,i>4?'vif':'noir')),...deux(s=>tube([s*.085,.05,.83],[s*.085,1.21,.83],.007,'metal'))];
const cM={yaw:1.05,dist:6.2,to:[0,.74,.28]};
f3('Curl pupitre machine',pup({ax:PR.sup,app:pupM(0),cam:cM}));
f3('Curl biceps machine',pup({ax:PR.sup,app:pupM(1),cam:cM}));

/* ---- assis, allongé ---- */
f3('Curl incliné haltères',{main:['bi'],sec:['fore'],cam:{yaw:1.0,pitch:.13,dist:5.9,to:[0,.66,.0],sh:[0,0]},time:[1.2,.3,1.7,.4],
  at:t=>({pelvis:[0,.575,.055],rot:qx(-37),spine:[0,-1],head:4,hand:(s,a)=>bras(s,a,bas(s,L(-4,0,t),.12),bas(s,L(3,128,t),.06),PR.sup(s,L(3,128,t)),{shr:-.012}),foot:s=>({p:[s*.19,.087,.50],yaw:10,pole:[s*.25,1,.6]})}),props:(t,K)=>[...banc(53,.44,0),...hh(K)]});
f3('Curl araignée haltères',ventre({main:['bi'],sec:['fore'],hand:(s,a,t)=>{const A=L(4,126,t);return bras(s,a,bas(s,L(2,6,t),.05),bas(s,A,.02),PR.sup(s,A))},app:hh}));
const tabouret=(y=.44,z=0,w=.20)=>[box([0,y-.035,z],w,.035,.17,.03,'cuir'),box([0,(y-.07)/2,z],.035,(y-.07)/2,.035),box([0,.02,z],.20,.02,.18)];
f3('Curl concentré',{cote:1,main:['bi'],sec:['fore'],cam:{yaw:.30,pitch:.12,dist:5.4,to:[0,.60,.18],sh:[0,.2]},time:[1.1,.4,1.7,.35],
  at:t=>({pelvis:[0,.553,-.04],rot:qx(34),spine:[7,8],side:[3,4],head:[-6,4,0],hand:(s,a)=>s>0?bras(s,a,[-.06,-1,-.06],[L(-.06,-.40,t),-Math.cos(L(6,128,t)*rad),Math.sin(L(6,128,t)*rad)],V.add([1,0,0],V.mul(pc(L(6,128,t)),.15)),{pole:[.3,0,-1]}):{...paume(s,[-.262,.585,.34],[-.1,-.35,1],[0,-1,-.25],[-1,.1,-.4])},foot:s=>({p:[s*.33,.087,.37],yaw:26,pole:[s*.8,1,.8]})}),props:(t,K)=>[...tabouret(.44,-.05),...halt(K,1)]});
f3('Curl serviette (le pied résiste)',{main:['bi'],sec:['fore'],cam:{yaw:.85,pitch:.11,dist:5.5,to:[0,.66,.12],sh:[0,.15]},time:[3,.3,3,.4],
  at:t=>({pelvis:[0,.545,-.04],rot:qx(L(4,-2,t)),spine:[3,2],head:[6,0,0],hand:(s,a)=>{const A=L(44,92,t);return bras(s,a,bas(s,L(4,6,t),.16),bas(s,A,-.10),V.add([s*.5,0,0],pc(A)),{pole:[0,0,-1]})},foot:s=>s>0?plat(.20,.34,12):{p:[-.05,L(.165,.375,t),L(.43,.43,t)],yaw:0,pitch:L(4,0,t),pole:[-.3,1,.6]}}),
  props:(t,K)=>{const a=K.J[15],y=a[1]-.103,z=a[2]+.05;return[...chaise(.44,-.06),...deux(s=>{const p=prise(K,s),x=pouce(K,s),b=V.add(p,V.mul(x,-.05)),f=[a[0]+s*.075,y+.01,z];return[tube(V.add(p,V.mul(x,.10)),b,.018,'cadre'),tube(b,f,.018,'cadre'),tube(f,[a[0],y,z],.018,'cadre')]})]}});

/* ==== poignets, poigne ==== */
const assisAv=({ax,w0,w1,app,un,x=.155,sec=[],E=[.655,.20],cam,rotx,time})=>({main:['fore'],sec,cam:{yaw:.80,pitch:.20,dist:4.9,to:[0,.62,.20],sh:[0,.2],...cam},time:time||[.9,.35,1.3,.35],
  at:t=>({pelvis:[0,.553,-.06],rot:qx(28),spine:[6,7],head:10,hand:(s,a)=>{const w=(un&&s<0?0:L(w0,w1,t))*rad,f=N([0,-.05,1]),d=N([0,Math.sin(w)-.05,Math.cos(w)]);if(un&&s<0)return{...paume(s,[-.165,.600,.27],[.1,-.05,1],[0,-1,0],[-.9,.3,-.6])};const x1=perp(ax(s,t),d),n=s>0?V.cross(d,x1):V.cross(x1,d),e=[s*x,...E];return{g:V.add(e,V.add(V.mul(f,.262),V.add(V.mul(d,.094),V.mul(n,.029)))),ax:x1,dir:d,pole:[s*.12,.1,-1]}},foot:s=>({p:[s*x,.087,.36],yaw:4,pole:[s*.05,1,.6]})}),
  props:(t,K)=>[...tabouret(.44,-.07),...app(K,t)]});
const WS=s=>[s,0,0],WP=s=>[-s,0,0];
f3('Flexions des poignets haltères',assisAv({ax:WS,w0:-42,w1:42,app:hh}));
f3('Extensions des poignets haltères',assisAv({ax:WP,w0:-48,w1:38,app:hh}));
f3('Flexions des poignets barre EZ',assisAv({ax:s=>[s*.906,.42,0],w0:-42,w1:40,x:.19,app:K=>ez(K),cam:{dist:5.2}}));
const bandeP=K=>[...deux(s=>[...poignee(K,s,[s*.165,.014,.46],elastique),elastique([s*.165,.014,.46],[s*.12,.006,.42])]),elastique([-.155,.007,.42],[.155,.007,.42],.006)];
f3('Flexions des poignets élastique',assisAv({ax:WS,w0:-38,w1:42,app:bandeP}));
f3('Extensions des poignets élastique',assisAv({ax:WP,w0:-42,w1:38,app:bandeP}));
f3("Rotations de l'avant-bras haltère",{cote:1,...assisAv({ax:(s,t)=>{const a=L(172,8,t)*rad;return[s*Math.cos(a),Math.sin(a),0]},w0:0,w1:0,un:1,time:[1.7,.3,1.7,.3],app:K=>halt(K,1)})});
f3('Pince de disque (secondes)',{main:['fore'],sec:['traps'],cam:{yaw:.62,pitch:.07,dist:5.9,to:[0,.90,0],sh:[0,0]},time:[1.8,.2,1.8,.2],
  at:t=>({pelvis:[0,.942,0],rot:qx(1),spine:[-1,L(1,-.5,t)],head:0,hand:(s,a)=>bras(s,a,bas(s,2,.22),bas(s,5,.12),[0,0,1],{shr:-.006}),foot:s=>plat(s*.125,-.02,9)}),
  props:(t,K)=>deux(s=>[{k:'ps',p:V.add(prise(K,s),[0,-.135,.0]),c:'noir'}])});
f3('Levées de paumes à quatre pattes',{main:['fore'],sec:['delts'],cam:{yaw:1.15,pitch:.20,dist:5.4,to:[0,.36,-.18],sh:[0,-.2]},time:[1.1,.5,1.6,.4],
  at:t=>({pelvis:[0,.515,-.50],rot:qx(L(78,75,t)),spine:[1,1],head:-12,hand:s=>{const a=L(0,34,t)*rad,d=[0,-Math.sin(a),Math.cos(a)],n=[0,-Math.cos(a),-Math.sin(a)];return paume(s,V.add([s*.18,.024+.012*Math.sin(a),.10],V.mul(d,-.055)),d,n,[s*.5,.1,-1])},foot:s=>genou(s,.11,-.47)}),
  props:()=>[tapis(-.30,.75)]});
{const T=[...Array(13)].map((_,i)=>{const k=(i/12*2-1)*2.2;return{k:'torsade'+i,m:()=>{const g=geo();for(const p of[0,Math.PI])g.path([...Array(33)].map((_,j)=>{const x=(j/32-.5)*.36,a=p+x/.36*Math.PI*2*k;return[x,.017*Math.cos(a),.017*Math.sin(a)]}),.0165,10);return g},c:'cadre'}});
f3('Essorer une serviette (secondes)',{main:['fore'],sec:['bi'],cam:{yaw:.45,pitch:.12,dist:5.3,to:[0,1.0,.05],sh:[0,0]},time:[1.4,.5,1.4,.5],
  at:t=>({pelvis:[0,.942,0],rot:qx(1),spine:[0,1],head:[12,0,0],hand:(s,a)=>{const w=s*L(-30,30,t)*rad;return{g:[s*.15,1.10,.36],ax:[-s,0,0],dir:N([-s*.15,Math.sin(w)+.10,Math.cos(w)]),pole:[s*.55,-1,-.35]}},foot:s=>plat(s*.125,-.02,9)}),
  props:(t,K)=>{const m=mil(K);return[{...T[Math.round(t*12)],p:m},...deux(s=>tube(V.add(m,[s*.17,0,0]),V.add(m,[s*.255,-.03,0]),.024,'cadre'))]}})}
