// Épaules, arrière d'épaule, cou.
import{V,Q,ss,mir,geo,L,LV,qx,qy,qz,rad,paume,plat,pointe,box,tube,cable,elastique,poulie,tapis,boule,barre,prise,halt,kettle,disque,banc,sortie,colonne,caisse,chaise,mur,REST}from'../outils.js';
/* ---- outils du fichier ---- */
const N=V.nor,perp=(a,u)=>N(V.sub(a,V.mul(u,V.dot(a,u)))),SH=REST[4];
const T=(a,b=2)=>v=>V.sub(a.pt(b,v),a.pt(b,[0,0,0]));   // direction du thorax (2) ou de la tête (3) vers le monde
/** bras par directions : u = bras, f = avant-bras, ax = pouce, écrits [dehors, haut, avant] ; loc : dans le repère du thorax. Atteinte toujours exacte. */
const bras=(a,s,u,f,ax,o={})=>{const R=o.loc?T(a):v=>v;[u,f,ax]=[u,f,ax].map(v=>R(mir(N(v),s)));u=N(u);f=N(f);ax=perp(ax,f);
  const n=s>0?V.cross(f,ax):V.cross(ax,f),k=o.open?[.078,.017]:[.094,.029],B=V.add(V.mul(u,.300),V.mul(f,.262)),W=V.add(B,V.add(V.mul(f,k[0]),V.mul(n,k[1]))),t=T(a),S0=a.pt(2,mir(SH,s));let g=V.add(S0,W);
  for(let i=0;i<8;i++){const pre=N(V.sub(g,S0)),li=ss(.1,1,V.dot(pre,t([0,1,0]))),fr=ss(.3,1,V.dot(pre,t([0,0,1])));g=V.add(a.pt(2,V.add(mir(SH,s),[-s*.030*li-s*.012*fr,.058*li+(o.shr||0),.025*fr*(o.pro??.6)])),W)}
  return{g,dir:f,ax,pole:perp(u,N(B)),open:o.open,shr:o.shr,pro:o.pro}};
const az=(a,b)=>[Math.sin(a*rad)*Math.cos(b*rad),-Math.cos(a*rad),Math.sin(a*rad)*Math.sin(b*rad)];   // a = levée depuis le bas, b = 0 sur le côté, 90 devant
const pieds=(x=.115,z=-.02,yaw=9)=>s=>plat(s*x,z,yaw);
const orteils=(s,p,pi,yaw=0,pole)=>pointe(s,V.add(p,[0,.080*Math.sin(pi*rad)+.004,0]),pi,yaw,pole);   // bout du pied posé (la semelle est rigide)
const fente=(x=.12,av=.20,ar=-.24,s0=1)=>s=>s===s0?plat(s*x,av,6):{...orteils(s,[s*x,0,ar+.10],16,8)};
const debout=o=>({pelvis:[0,.94,0],rot:qx(0),spine:[-1,1],head:0,foot:pieds(),...o});
const assisDos=o=>({pelvis:[0,.548,.080],rot:qx(-6.5),spine:[0,0],head:6,foot:s=>({p:[s*.20,.087,.50],yaw:12,pole:[s*.25,1,.6]}),...o});   // sur banc(80)
const assis=(o,y=.45,z=-.04)=>({pelvis:[0,y+.110,z],rot:qx(0),spine:[-1,1],head:0,foot:s=>({p:[s*.13,.087,z+.42],yaw:7,pole:[s*.12,1,.6]}),...o});
const surCuisse=(s,y=.603,z=.17)=>paume(s,[s*.135,y,z],[-s*.12,-.05,1],[0,-1,0],[s*.7,0,-1]);
const surHanche=s=>paume(s,[s*.172,.985,.01],[-s*.15,-.45,.9],[-s,0,0],[s,0,-.55]);
const pend=(a,s,e=10)=>bras(a,s,az(e,25),N(V.add(az(e,25),[0,0,.20])),[-.35,0,1]);
const axe=(K,s)=>Q.rot(K.q[s>0?6:9],[0,0,1]);
const surAxe=u=>{const h=Math.abs(u[0])>.99?[0,1,0]:[1,0,0];return Q.fr([1,0,0],[0,1,0],u,N(V.cross(u,h)))};
const poignee=(K,s,vers)=>{const p=prise(K,s),u=axe(K,s),A=V.add(p,V.mul(u,.062)),B=V.add(p,V.mul(u,-.062)),d=N(V.sub(vers,p)),C=V.add(p,V.mul(d,.13));return[tube(A,B,.014,'noir'),tube(A,C,.004,'noir'),tube(B,C,.004,'noir'),cable(C,vers)]};
const poteau=(x,z,y,vers=[0,-1])=>[box([x,.95,z],.03,.95,.03),box([x,.02,z],.20,.02,.20),boule([x+vers[0]*.04,y,z+vers[1]*.04],.022,'metal')];
const bancPlat=(z0,z1,h=.44)=>{const c=(z0+z1)/2,l=(z1-z0)/2;return[box([0,h-.035,c],.135,.035,l,.03,'cuir'),box([0,h-.09,c],.05,.022,l-.05),...[z0+.14,z1-.14].flatMap(z=>[box([0,(h-.09)/2,z],.03,(h-.09)/2,.03),box([0,.02,z],.22,.02,.035)])]};
const deux=f=>[1,-1].flatMap(f);
const D3=[1.2,.35,1.7,.4],TEN=[1.8,.2,1.8,.2],COU=[2,.5,2,.5];
const DELT={main:['delts'],sec:['tri','traps']},LAT={main:['delts'],sec:['traps']},ARR={main:['rdelt','back'],sec:['traps','delts']},NQ={main:['neck'],sec:['traps']};
const camD={yaw:.6,pitch:.09,dist:6.0,to:[0,1.08,0],sh:[0,0]},camS={yaw:.75,pitch:.12,dist:5.5,to:[0,.90,.05],sh:[0,.1]},camF={yaw:.32,pitch:.07,dist:5.9,to:[0,.90,0],sh:[0,0]};
const EX={};export{EX};

/* ======== développés assis ======== */
{const P=[0,1.244,-.62],R=.754,W=t=>{const a=L(-11,36,t)*rad;return[P[1]+R*Math.sin(a),P[2]+R*Math.cos(a)]};   // bras de machine : tourne autour de l'axe arrière
 EX['Développé épaules machine']={...DELT,cam:{...camS,yaw:.8,dist:5.7,to:[0,.90,-.12],sh:[0,0]},time:D3,
  at:t=>assisDos({hand:s=>{const[y,z]=W(t);return{g:[s*L(.33,.28,t),y,z],ax:[-s,0,0],dir:N([-s*L(.02,.10,t),1,L(.05,.02,t)]),pole:[s*.6,-1,.30]}}}),
  props:t=>{const[y,z]=W(t);return[...banc(80,.44,0),...deux(s=>[tube([s*.47,P[1],P[2]],[s*.47,y,z],.018,'cadre'),tube([s*.478,y,z],[s*.21,y,z],.014,'noir'),box([s*.47,.66,P[2]],.028,.66,.03)]),tube([-.49,P[1],P[2]],[.49,P[1],P[2]],.022,'metal'),box([0,1.30,P[2]],.47,.025,.03),box([0,.02,P[2]],.50,.02,.06),box([0,.02,-.30],.03,.02,.34),...[...Array(8)].map((_,i)=>box([0,.10+i*.058+(i>3?ss(0,1,t)*.30:0),P[2]],.12,.026,.05,.006,i>3?'vif':'noir')),tube([-.08,.04,P[2]],[-.08,1.28,P[2]],.007,'metal'),tube([.08,.04,P[2]],[.08,1.28,P[2]],.007,'metal')]}}}
const presseAssise=(at)=>({...DELT,cam:camS,time:D3,at:t=>assisDos({hand:s=>at(t,s)}),props:(t,K)=>[...banc(80),...halt(K,1),...halt(K,-1)]});
EX['Développé militaire haltères']=presseAssise((t,s)=>({g:[s*L(.375,.215,ss(0,1,t)),L(1.19,1.70,t),L(.10,.045,t)],ax:N([-s,0,L(-.35,-.12,t)]),dir:N([-s*L(.03,.14,t),1,0]),pole:[s*.7,-1,.30]}));
EX['Développé Arnold']=presseAssise((t,s)=>{const r=ss(0,.85,t)*Math.PI*.96,o=Math.sin(Math.PI*Math.min(1,t*1.1));return{g:[s*(L(.165,.215,t)+.17*o),L(1.12,1.70,t),L(.27,.045,ss(0,.8,t))],ax:N([s*Math.cos(r),0,-Math.sin(r)]),dir:N([-s*.10*t,1,L(-.05,0,t)]),pole:N([s*L(.12,.9,ss(0,.5,t)),-1,L(.9,.25,ss(0,.6,t))])}});
EX['Développé épaules à la Smith machine']={...DELT,cam:{...camS,yaw:.7,dist:6.4,to:[0,1.0,.08]},time:D3,
 at:t=>assisDos({head:4,hand:s=>({g:[s*.36,L(1.175,1.655,t),.175],ax:[-s,0,0],dir:N([-s*L(0,.12,t),1,L(.05,.10,t)]),pole:[s*.6,-1,.25]})}),
 props:t=>{const y=L(1.175,1.655,t);return[...banc(80),...barre([0,y,.175]),...deux(s=>[tube([s*.60,.04,.175],[s*.60,2.0,.175],.014,'metal'),box([s*.60,y,.175],.03,.05,.03,.01,'noir'),box([s*.60,1.09,.175],.035,.015,.05,.008,'vif'),box([s*.60,1.0,.06],.025,1.0,.025),box([s*.60,.02,.05],.03,.02,.45)]),box([0,1.99,.10],.62,.025,.05)]}};

/* ======== développés debout ======== */
const barreHaut=(t,dy=0)=>{const y=L(1.435,2.075,t)+dy;return[y,L(.128,-.005,ss(.42,.95,t))+.012*Math.sin(Math.PI*t)]};
const recul=t=>-16*Math.sin(Math.PI*Math.min(1,ss(0,.72,t)))+4*ss(.7,1,t);
EX['Développé militaire barre']={...DELT,cam:{...camD,yaw:.75,dist:6.4,to:[0,1.12,0]},time:D3,
 at:t=>debout({head:recul(t),foot:pieds(.13),hand:s=>{const[y,z]=barreHaut(t);return{g:[s*L(.285,.29,t),y,z],ax:[-s,0,0],dir:N([-s*L(-.05,.10,t),1,L(-.10,-.02,t)]),pole:[s*.5,-1,L(.75,.25,t)]}}}),
 props:t=>{const[y,z]=barreHaut(t);return barre([0,y,z])}};
{const F=t=>{const d=Math.sin(Math.PI*Math.min(1,t/.34)),p=ss(.20,1,t);return[t<.34?d*.10:0,p]};
 EX['Push press']={main:['delts','quads'],sec:['tri','glutes','traps'],cam:{...camD,yaw:.95,dist:6.4,to:[0,1.12,0]},time:[1.5,.35,1.7,.45],
 at:t=>{const[d,p]=F(t);return debout({pelvis:[0,.94-d,-d*.22],rot:qx(d*30),spine:[-1-d*15,1-d*10],head:recul(p),foot:pieds(.13),hand:s=>{const[y,z]=barreHaut(p,-d*.98);return{g:[s*.285,y,z],ax:[-s,0,0],dir:N([-s*L(-.05,.10,p),1,L(-.10,-.02,p)]),pole:[s*.5,-1,L(.75,.25,p)]}}})},
 props:t=>{const[d,p]=F(t),[y,z]=barreHaut(p,-d*.98);return barre([0,y,z])}}}
EX['Développé épaules élastique']={...DELT,cam:camD,time:D3,
 at:t=>debout({foot:pieds(.14),hand:s=>({g:[s*L(.33,.25,t),L(1.50,2.07,t),L(.13,.03,t)],ax:[-s,0,0],dir:N([-s*L(0,.10,t),1,0]),pole:[s*.6,-1,.35]})}),
 props:(t,K)=>[...deux(s=>{const p=prise(K,s),u=axe(K,s);return[tube(V.add(p,V.mul(u,.06)),V.add(p,V.mul(u,-.06)),.014,'noir'),elastique([s*.20,.012,.055],p)]}),elastique([-.20,.008,.055],[.20,.008,.055])]};
const unBras=(o,main,charge)=>({...DELT,sec:['tri','traps','obl'],cam:{...camD,yaw:-.45},time:D3,at:t=>debout({foot:pieds(.125),hand:(s,a)=>s<0?main(t,s,a):o(s,a)}),props:(t,K)=>charge(K)});
EX['Développé un bras haltère']=unBras(s=>surHanche(s),(t,s)=>({g:[s*L(.345,.225,t),L(1.52,2.09,t),L(.12,.02,t)],ax:N([-s,0,L(-.6,-.2,t)]),dir:N([-s*L(0,.12,t),1,0]),pole:[s*.6,-1,.4]}),K=>halt(K,-1));
EX['Développé kettlebell un bras']=unBras((s,a)=>bras(a,s,az(38,5),az(48,25),[0,.2,1]),(t,s)=>{const r=L(12,84,ss(0,.8,t))*rad;return{g:[s*L(.215,.225,t),L(1.44,2.08,t),L(.18,.02,t)],ax:N([-s*Math.sin(r),0,-Math.cos(r)]),dir:N([s*L(.05,-.10,t),1,L(-.06,0,t)]),pole:[s*L(.25,.6,t),-1,L(.3,.3,t)]}},
 K=>{const q=K.q[9],ou=N(V.add(V.mul(Q.rot(q,mir([Math.SQRT1_2,Math.SQRT1_2,0],-1)),1),V.mul(Q.rot(q,mir([Math.SQRT1_2,-Math.SQRT1_2,0],-1)),-.22)));return kettle(prise(K,-1),Q.fr([1,0,0],[0,-1,0],axe(K,-1),ou))});
{const P=[-.17,.05,1.76],B=t=>{const a=L(41.5,57,t)*rad;return[-.17,P[1]+2.09*Math.sin(a),P[2]-2.09*Math.cos(a)]};   // barre calée au sol, tenue par son bout
 EX['Développé landmine']={main:['delts'],sec:['pecs','tri'],cam:{yaw:-1.05,pitch:.10,dist:7.0,to:[0,.90,.55],sh:[0,.5]},time:D3,
 at:t=>debout({pelvis:[0,.90,L(-.02,.03,t)],rot:qx(L(4,9,t)),spine:[0,L(1,3,t)],head:-6,foot:fente(.12,.22,-.30,1),hand:s=>{if(s>0)return surHanche2(t);const g=B(t),u=N(V.sub(P,g));return{g,ax:V.mul(u,-1),dir:N([0,L(.95,.72,t),L(.30,.68,t)]),pole:[s*.35,-1,-.25],pro:.9}}}),
 props:t=>{const g=B(t),u=N(V.sub(P,g)),at=k=>V.add(g,V.mul(u,k));return[tube(at(.40),P,.0135,'metal'),tube(at(-.09),at(.46),.024,'metal'),disque(at(.33),surAxe(u)),disque(at(.365),surAxe(u),'vif'),tube(at(.44),at(.465),.034,'metal'),box([P[0],.012,P[2]],.16,.012,.16),box([P[0],.045,P[2]],.045,.035,.045,.01,'noir')]}}}
function surHanche2(t){return paume(1,[.178,.955,L(.02,.09,t)],[-.15,-.45,.9],[-1,0,0],[1,0,-.55])}

/* ======== élévations ======== */
const latD=a=>[N(V.add(az(a,10),[0,0,.02])),N(V.add(az(a,10),[0,-.02,.24]))];
const lateral=(a,s,t,d=9,fin=86)=>{const[u,f]=latD(L(d,fin,t));return bras(a,s,u,f,[0,0,1])};
const lat=(o,props)=>({...LAT,cam:camF,time:D3,at:t=>debout({pelvis:[0,.93,-.01],rot:qx(3),spine:[1,1],head:-3,hand:(s,a)=>lateral(a,s,t),...o}),props});
EX['Élévations latérales haltères']=lat({},(t,K)=>[...halt(K,1),...halt(K,-1)]);
EX['Élévations latérales élastique']=lat({foot:pieds(.15)},(t,K)=>[...deux(s=>{const p=prise(K,s),u=axe(K,s);return[tube(V.add(p,V.mul(u,.06)),V.add(p,V.mul(u,-.06)),.014,'noir'),elastique([s*.215,.012,.03],p)]}),elastique([-.215,.008,.03],[.215,.008,.03])]);
const bouteille=(K,s)=>{const p=prise(K,s),q=surAxe(axe(K,s));return[{k:'bouteille',m:()=>geo().lathe([[-.15,0],[-.15,.036],[-.143,.043],[-.06,.043],[-.035,.028],[.035,.028],[.06,.043],[.085,.043],[.125,.016],[.14,.014],[.14,0]],28),p,q,c:'tapis'},{k:'bouchon',m:()=>geo().lathe([[.136,0],[.136,.018],[.158,.018],[.158,0]],20),p,q,c:'vif'}]};
EX['Élévations latérales avec deux bouteilles']=lat({},(t,K)=>[...bouteille(K,1),...bouteille(K,-1)]);
EX['Élévations latérales assis haltères']={...LAT,cam:{yaw:.38,pitch:.10,dist:5.3,to:[0,.72,0],sh:[0,0]},time:D3,at:t=>assis({spine:[1,2],hand:(s,a)=>lateral(a,s,t,11)},.44,.02),props:(t,K)=>[...bancPlat(-.95,.17),...halt(K,1),...halt(K,-1)]};
{const X=-.78,Z=.24,V0=[1,0];EX['Élévations latérales poulie']={...LAT,cam:{yaw:.30,pitch:.08,dist:6.7,to:[-.12,1.0,0],sh:[-.1,0]},time:D3,
 at:t=>debout({pelvis:[0,.93,-.01],spine:[1,1],hand:(s,a)=>s>0?bras(a,s,az(L(16,86,t),L(48,4,t)),az(L(24,86,t),L(52,6,t)),[0,0,1]):{g:[X+.06,1.22,Z-.01],ax:[0,1,0],dir:N([-1,-.25,.1]),pole:[-.3,-1,-.5]}}),
 props:(t,K)=>{const e=sortie(X,Z,.12,V0);return[...colonne(X,Z,.12,V0,t*.42),...poignee(K,1,e)]}}}
{// machine : l'axe passe par l'épaule, le coussin pousse sur l'extérieur du coude
 const A=t=>L(12,86,t);
 EX['Élévations latérales machine']={...LAT,cam:{yaw:.45,pitch:.10,dist:5.6,to:[0,.78,-.05],sh:[0,0]},time:D3,at:t=>assis({hand:(s,a)=>{const e=A(t);return bras(a,s,az(e,4),[-.04,0,1],[-Math.sin(e*rad),Math.cos(e*rad),0])}},.46,.05),
 props:(t,K)=>{const e=A(t)*rad,o=.55+.46+.05;return[box([0,.425,.03],.17,.035,.20,.03,'cuir'),box([0,.82,-.155],.15,.28,.035,.03,'cuir'),box([0,.21,.03],.03,.20,.03),box([0,.02,-.05],.03,.02,.42),box([0,.02,.22],.24,.02,.035),box([0,.60,-.34],.035,.60,.035),box([0,.02,-.42],.34,.02,.035),box([0,1.055,-.34],.24,.03,.035),
  ...deux(s=>{const E=K.J[s>0?5:8],u=[s*Math.sin(e),-Math.cos(e),0],n=[s*Math.cos(e),Math.sin(e),0],S=[s*.19,1.055,-.34],c=V.add(E,V.mul(n,.058)),q=qz(s*A(t)),b=V.add(S,V.mul(u,.29)),m=[c[0],c[1],-.34].map((v,i)=>v+n[i]*.045);return[box(V.add(c,[0,0,.05]),.024,.045,.13,.02,'cuir',q),tube(S,m,.018,'cadre'),tube(m,V.add(V.add(c,[0,0,.12]),V.mul(n,.045)),.016,'cadre'),{...poulie([s*.19,1.055,-.335],.05),q:qy(90)}]}),
  ...[...Array(8)].map((_,i)=>box([0,.10+i*.058+(i>3?t*.26:0),-.46],.12,.026,.05,.006,i>3?'vif':'noir')),tube([-.08,.04,-.46],[-.08,1.06,-.46],.007,'metal'),tube([.08,.04,-.46],[.08,1.06,-.46],.007,'metal')]}}}
const front=(a,s,t,b=88)=>{const e=L(13,86,t);return bras(a,s,az(e,b),az(e+9,b),[-1,0,0])};
EX['Élévations frontales haltères']={main:['delts'],sec:['pecs','traps'],cam:{...camF,yaw:.95,to:[0,.9,.15],sh:[0,.1]},time:D3,at:t=>debout({pelvis:[0,.935,0],hand:(s,a)=>front(a,s,t)}),props:(t,K)=>[...halt(K,1),...halt(K,-1)]};
EX['Élévations frontales poulie']={main:['delts'],sec:['pecs','traps'],cam:{yaw:1.0,pitch:.09,dist:6.8,to:[0,1.02,-.05],sh:[0,0]},time:D3,at:t=>debout({pelvis:[0,.925,.02],rot:qx(3),foot:s=>plat(s*.21,s>0?.06:-.04,12),hand:(s,a)=>front(a,s,t,91)}),
 props:(t,K)=>{const a=prise(K,1),b=prise(K,-1),m=V.mix(a,b,.5),d=N(V.sub(a,b)),e=sortie(0,-.56,.12,[0,1]);return[...colonne(0,-.56,.12,[0,1],t*.45),tube(V.add(m,V.mul(d,.27)),V.add(m,V.mul(d,-.27)),.0135,'metal'),cable(m,e)]}};
EX['Montées de bras assis']={main:['delts'],sec:['traps'],cam:{yaw:.8,pitch:.09,dist:5.7,to:[0,.90,.05],sh:[0,.1]},time:[1.8,.4,1.9,.4],at:t=>assis({hand:(s,a)=>{const e=L(48,158,t);return bras(a,s,az(e,L(97,86,t)),az(e+8,L(97,88,t)),[L(-1,-.1,ss(0,.5,t)),L(0,1,ss(0,.5,t)),-ss(.4,1,t)],{open:true})}}),props:()=>chaise(.45,-.02)};

/* ======== tirage menton ======== */
const menton=(t,s,a)=>{const e=L(12,86,t);return bras(a,s,az(L(13,86,t),L(74,12,ss(0,.7,t))),[L(.02,-.40,ss(0,1,t)),-1,L(.12,.12,t)],[-1,0,0])};
const tm=(props,o={})=>({main:['delts','traps'],sec:['bi','rdelt'],cam:{...camF,yaw:.5},time:D3,at:t=>debout({hand:(s,a)=>menton(t,s,a),...o}),props});
EX['Tirage menton haltères']=tm((t,K)=>[...halt(K,1),...halt(K,-1)]);
EX['Tirage menton barre EZ']={...tm((t,K)=>{const m=V.mix(prise(K,1),prise(K,-1),.5),p=[0,m[1]+.014,m[2]];return[{k:'ez',m:()=>geo().path([[-.62,0,0],[-.35,0,0],[-.325,-.003,0],[-.215,-.036,0],[-.19,-.034,0],[-.085,-.002,0],[-.06,0,0],[.06,0,0],[.085,-.002,0],[.19,-.034,0],[.215,-.036,0],[.325,-.003,0],[.35,0,0],[.62,0,0]],.0135),p,c:'metal'},...deux(s=>[tube(V.add(p,[s*.42,0,0]),V.add(p,[s*.62,0,0]),.024,'metal'),{k:'ps',p:V.add(p,[s*.465,0,0]),c:'noir'},{k:'clip',p:V.add(p,[s*.50,0,0])}])]}),
 at:t=>debout({hand:(s,a)=>{const h=menton(t,s,a);return{...h,g:[s*.27,L(.825,1.155,t),L(.148,.165,t)],ax:N([-s,-.30,0]),dir:N([-s*L(-.06,.38,t),-1,L(.12,.10,t)])}}})};

/* ======== rotations externes ======== */
const rota=(a,s,p,b=0)=>bras(a,s,az(7,20),[Math.sin(p*rad),0,Math.cos(p*rad)],[0,1,0],{shr:-.004});
const serviette=(K,s)=>{const E=K.J[s>0?5:8];return box([s*(Math.abs(E[0])-.052),E[1]+.075,E[2]-.005],.014,.05,.055,.01,'tapis')};
{const X=-.80,Z=.22;EX['Rotation externe poulie']={main:['rdelt'],sec:['delts','back'],cam:{yaw:.34,pitch:.16,dist:6.5,to:[-.15,1.0,.05],sh:[-.1,0]},time:[1.3,.4,1.7,.4],
 at:t=>debout({hand:(s,a)=>s>0?rota(a,s,L(-52,46,t)):pend(a,s,9)}),props:(t,K)=>[...colonne(X,Z,1.12,[1,0],t*.35),...poignee(K,1,sortie(X,Z,1.12,[1,0])),serviette(K,1)]}}
EX['Rotation externe élastique']={main:['rdelt'],sec:['delts','back'],cam:{yaw:.34,pitch:.16,dist:5.7,to:[0,.92,0],sh:[0,0]},time:[1.3,.4,1.7,.4],at:t=>debout({hand:(s,a)=>rota(a,s,L(-12,50,t))}),
 props:(t,K)=>{const a=prise(K,1),b=prise(K,-1),d=N(V.sub(a,b));return[elastique(V.add(a,V.mul(d,.05)),V.add(b,V.mul(d,-.05)),L(.009,.007,t)),serviette(K,1),serviette(K,-1)]}};

/* ======== pompes piquées ======== */
/** d, f = [y, z du bassin, angle du buste] au départ et à la fin ; ma = [y, z] des mains ; pi = [y, z] de l'appui des pieds */
const pique=(d,f,ma,pi,tal,cam,props,he=[8,12])=>({main:['delts'],sec:['tri','pecs','traps'],cam,time:[1.5,.25,1.15,.45],
 at:t=>({pelvis:[0,L(d[0],f[0],t),L(d[1],f[1],t)],rot:qx(L(d[2],f[2],t)),spine:[0,0],head:L(he[0],he[1],t),hand:s=>paume(s,[s*.23,ma[0],ma[1]],[-s*.10,0,1],[0,-1,0],[s*.75,.15,-1]),foot:s=>orteils(s,[s*.10,pi[0],pi[1]],L(tal[0],tal[1],t),0,[0,-.2,1])}),props});
EX['Pompes piquées']=pique([.90,-.05,128],[.80,.11,150],[.0,.565],[0,-.33],[30,52],{yaw:1.2,pitch:.12,dist:5.2,to:[0,.46,.08],sh:[0,.1]},()=>[]);
EX['Pompes piquées mains surélevées']=pique([.955,-.09,114],[.87,.09,127],[.40,.80],[0,-.21],[30,50],{yaw:1.2,pitch:.12,dist:5.6,to:[0,.54,.28],sh:[0,.25]},()=>[caisse(.40,.97,.42,.24)]);
EX['Pompes piquées pieds surélevés']=pique([1.085,.10,157],[.895,.27,171],[0,.44],[.45,-.46],[28,40],{yaw:1.2,pitch:.12,dist:5.6,to:[0,.60,-.05],sh:[0,-.05]},()=>[caisse(.45,-.62,.36,.26)]);

/* ======== face pull ======== */
const visage=(t,s,a)=>bras(a,s,N(V.mix([.02,.10,1],[1,.03,-.02],ss(0,.95,t))),N(V.mix([-.12,.12,1],[-.30,.47,.50],t)),N(V.mix([-.30,1,-.1],[-.1,.35,-1],t)),{pro:L(.8,0,t)});
const fpDebout=o=>debout({pelvis:[0,.925,-.02],rot:qx(-3),spine:[0,0],head:2,foot:s=>s>0?plat(s*.12,.17,7):plat(s*.12,-.20,14),...o});
EX['Face pull']={...ARR,cam:{yaw:2.45,pitch:.12,dist:6.9,to:[0,1.03,.38],sh:[0,.4]},time:D3,at:t=>fpDebout({hand:(s,a)=>visage(t,s,a)}),
 props:(t,K)=>{const e=sortie(0,1.42,1.60,[0,-1]),h=[1,-1].map(s=>prise(K,s)),m=V.mix(h[0],h[1],.5),d=N(V.sub(e,m)),x=V.len(V.sub(h[0],h[1]))/2,j=V.add(m,V.mul(d,Math.sqrt(Math.max(.01,.40*.40-x*x))));
  return[...colonne(0,1.42,1.60,[0,-1],t*.45),cable(j,e),boule(j,.018,'metal'),...h.flatMap((p,i)=>{const u=N(V.sub(p,j)),b=V.add(p,V.mul(u,.085));return[tube(j,b,.0125,'noir'),boule(b,.024,'noir')]})]}};
EX['Face pull élastique']={...ARR,cam:{yaw:2.45,pitch:.12,dist:6.5,to:[0,.98,.32],sh:[0,.4]},time:D3,at:t=>fpDebout({hand:(s,a)=>visage(t,s,a)}),
 props:(t,K)=>[...poteau(0,1.30,1.60),...deux(s=>{const p=prise(K,s),e=[0,1.60,1.25],u=N(V.sub(p,e));return[elastique(e,V.add(p,V.mul(u,.05)))]})]};

/* ======== oiseaux ======== */
{const O=(t,s,a)=>{const e=L(84,-3,t)*rad,g=e+14*rad*L(1,.9,t);return bras(a,s,[Math.cos(e),0,Math.sin(e)],[Math.cos(g),0,Math.sin(g)],[0,1,0])};   // à l'horizontale, de devant vers les côtés
 EX['Oiseau machine']={...ARR,cam:{yaw:2.55,pitch:.20,dist:6.3,to:[0,.84,.12],sh:[0,.15]},time:D3,
 at:t=>({pelvis:[0,.572,-.03],rot:qx(3),spine:[0,1],head:-2,hand:(s,a)=>O(t,s,a),foot:s=>({p:[s*.27,.087,.30],yaw:22,pole:[s*.5,1,.6]})}),
 props:(t,K)=>{const H=1.53;return[box([0,.427,-.03],.17,.035,.18,.03,'cuir'),box([0,.21,-.03],.03,.20,.03),box([0,.02,.20],.03,.02,.42),box([0,.02,-.16],.24,.02,.035),box([0,.93,.145],.12,.17,.035,.03,'cuir'),box([0,.93,.26],.025,.025,.10),box([0,H/2+.02,.38],.035,H/2+.02,.035),box([0,.02,.56],.30,.02,.035),box([0,H+.03,.19],.03,.022,.22),box([0,H+.03,-.01],.23,.022,.035),
  ...deux(s=>{const p=prise(K,s),c=[s*.19,H,-.01],d=N([p[0]-c[0],0,p[2]-c[2]]),l=Math.hypot(p[0]-c[0],p[2]-c[2]),b=V.add(c,V.mul(d,l));return[tube(V.add(c,[0,-.02,0]),V.add(c,[0,.03,0]),.032,'metal'),tube(c,b,.017,'cadre'),tube(b,[p[0],p[1]-.08,p[2]],.014,'noir')]}),
  ...[...Array(8)].map((_,i)=>box([0,.10+i*.058+(i>3?t*.28:0),.50],.12,.026,.05,.006,i>3?'vif':'noir')),tube([-.08,.04,.50],[-.08,H,.50],.007,'metal'),tube([.08,.04,.50],[.08,H,.50],.007,'metal'),box([0,H,.46],.12,.02,.09)]}}}
const penche=o=>({pelvis:[0,.865,-.225],rot:qx(70),spine:[2,2],head:-14,foot:s=>plat(s*.125,-.01,8),...o});
const camP={yaw:.62,pitch:.14,dist:5.7,to:[0,.70,.05],sh:[0,.05]};
EX['Oiseau haltères']={...ARR,cam:{...camP,yaw:2.5,pitch:.24},time:D3,at:t=>penche({hand:(s,a)=>{const e=L(6,88,t);return bras(a,s,az(e,4),az(L(1,82,t),L(30,14,t)),[-.1,0,1])}}),props:(t,K)=>[...halt(K,1),...halt(K,-1)]};
EX['Rowing coudes ouverts haltères']={...ARR,sec:['bi','traps'],cam:{...camP,yaw:2.5,pitch:.24},time:D3,at:t=>penche({hand:(s,a)=>{const e=L(5,78,t);return bras(a,s,az(e,6),[L(.02,-.10,t),-1,.04],[-1,0,.12])}}),props:(t,K)=>[...halt(K,1),...halt(K,-1)]};
{const Y=z=>[Math.sin(z*rad),0,Math.cos(z*rad)];   // z = écart depuis l'axe de la tête
 EX['Y-T-W allongé au sol']={...ARR,cam:{yaw:.9,pitch:.55,dist:6.5,to:[0,.08,.06],sh:[0,-.05]},time:[4,.5,4,.5],
 at:t=>{const l=L(-.12,.05,ss(0,.16,t)),T1=ss(.22,.52,t),W1=ss(.64,.96,t),c=L(L(34,90,T1),122,W1),f=L(L(31,87,T1),14,W1),u=Y(c),v=Y(f);u[1]=l;v[1]=l+.02+.03*W1;return{pelvis:[0,.119,0],rot:qx(90),spine:[-1,-1],head:L(1,-2,ss(0,.16,t)),hand:(s,a)=>bras(a,s,u,v,[0,1,0],{open:true}),foot:s=>({p:[s*.10,.084,-.862],pitch:150,yaw:0,pole:[0,-1,0]})}},
 props:()=>[tapis(-.03,1.08,.40),box([0,.017,.70],.10,.006,.08,.004,'cadre')]}}
{const X=1.12,Z=.42,h=s=>1.44+s*.035;EX['Oiseau poulie vis-à-vis']={...ARR,cam:{yaw:.28,pitch:.13,dist:7.5,to:[0,1.02,.1],sh:[0,.1]},time:D3,
 at:t=>debout({pelvis:[0,.935,-.02],foot:s=>s>0?plat(s*.12,.13,7):plat(s*.12,-.16,12),hand:(s,a)=>{const e=L(101,2,t)*rad,g=e+L(9,12,t)*rad;return bras(a,s,[Math.cos(e),L(-.02,-.04,t)+s*.035,Math.sin(e)],[Math.cos(g),L(0,-.02,t)+s*.035,Math.sin(g)],[0,1,0])}}),
 props:(t,K)=>deux(s=>[...colonne(s*X,Z,h(-s),[-s,0],t*.42),...poignee(K,-s,sortie(s*X,Z,h(-s),[-s,0]))])}}
EX['Écartés élastique (pull-apart)']={...ARR,cam:{yaw:.42,pitch:.14,dist:5.9,to:[0,.90,.05],sh:[0,.05]},time:D3,
 at:t=>debout({hand:(s,a)=>{const e=L(90,3,t)*rad,g=e+L(4,14,t)*rad;return bras(a,s,[Math.cos(e),-.10,Math.sin(e)],[Math.cos(g),-.06,Math.sin(g)],[-Math.sin(g),.12,Math.cos(g)])}}),
 props:(t,K)=>{const a=prise(K,1),b=prise(K,-1),z=Math.max(a[2],.158),r=L(.009,.006,t),d=N(V.sub(a,b)),A=V.add(a,V.mul(d,.05)),B=V.add(b,V.mul(d,-.05)),y=a[1];return a[2]>.158?[elastique(A,B,r)]:[elastique(A,[.09,y,z],r),elastique([.09,y,z],[-.09,y,z],r),elastique([-.09,y,z],B,r)]}};
/* banc incliné, à plat ventre, tête vers l'avant */
const INC=38,P0=[0,.595,-.12],fr0=[0,-Math.cos(INC*rad),Math.sin(INC*rad)],up0=[0,Math.sin(INC*rad),Math.cos(INC*rad)];
const bancVentre=()=>{const c=V.add(V.add(P0,V.mul(up0,.20)),V.mul(fr0,.128));return[box(c,.135,.035,.30,.03,'cuir',qx(-INC)),box([0,.30,c[2]+.02],.03,.27,.03),box([0,.09,-.06],.03,.025,.42),box([0,.02,.34],.24,.02,.035),box([0,.02,-.46],.24,.02,.035),tube([0,.10,.32],V.add(c,V.add(V.mul(up0,.20),V.mul(fr0,.05))),.022)]};
const ventre=o=>({pelvis:P0,rot:qx(90-INC),spine:[0,0],head:-6,foot:s=>orteils(s,[s*.20,0,-.80],52,6,[s*.2,-.6,.6]),...o});
EX['Oiseau haltères appui poitrine']={...ARR,cam:{yaw:2.45,pitch:.22,dist:5.7,to:[0,.58,-.02],sh:[0,-.05]},time:D3,at:t=>ventre({hand:(s,a)=>{const e=L(5,90,t);return bras(a,s,az(e,-6),az(L(1,84,t),L(30,6,t)),[-.05,.1,1])}}),props:(t,K)=>[...bancVentre(),...halt(K,1),...halt(K,-1)]};
EX['Élévations en Y haltères']={main:['rdelt','traps'],sec:['delts','back'],cam:{yaw:2.2,pitch:.20,dist:6.0,to:[0,.66,.08],sh:[0,0]},time:D3,
 at:t=>ventre({hand:(s,a)=>{const e=L(3,122,t),x=L(.04,.62,t),y=(v,k=0)=>N([x-k,-Math.cos(v*rad),Math.sin(v*rad)]);return bras(a,s,y(e),y(e+2,.16),[-.05,Math.sin(e*rad),Math.cos(e*rad)])}}),props:(t,K)=>[...bancVentre(),...halt(K,1),...halt(K,-1)]};
EX["Serrage d'omoplates assis"]={main:['back'],sec:['rdelt','traps'],cam:{yaw:2.45,pitch:.12,dist:5.1,to:[0,.72,.02],sh:[0,.05]},time:[1.4,2,1.4,.5],
 at:t=>assis({spine:[L(1,-1,t),L(3,-4,t)],hand:(s,a)=>{const e=L(-24,38,t)*rad;return bras(a,s,[L(.14,.32,t),-Math.cos(e),-Math.sin(e)],[L(-.05,.04,t),L(.10,-.02,t),1],[-.25,1,0],{pro:L(1.2,-1,t)})}},.45,.04),props:()=>chaise(.45,-.02)};

/* ======== cou ======== */
const tete=(a,s,p,f,n,pole)=>{const R=T(a,3);return paume(s,a.pt(3,mir(p,s)),R(mir(f,s)),R(mir(n,s)),mir(pole,s))};
const camC={yaw:.55,pitch:.10,dist:4.9,to:[0,.76,.05],sh:[0,.1]};
const souffle=t=>[-1+.5*t,1-1.3*t];
EX["Cou vers l'avant contre la main (secondes)"]={...NQ,cam:{...camC,yaw:.95},time:TEN,at:t=>assis({spine:souffle(t),head:2,hand:(s,a)=>s<0?tete(a,s,[.030,1.762,.112],[-.97,.25,-.05],[0,0,-1],[.9,-.75,.35]):surCuisse(s,.608)}),props:()=>chaise(.45,0)};
EX["Cou vers l'arrière contre les mains (secondes)"]={...NQ,cam:{...camC,yaw:2.45},time:TEN,at:t=>assis({spine:souffle(t),head:2,hand:(s,a)=>tete(a,s,[.035,1.745+s*.012,-.112],[-1,.28,0],[0,0,1],[1,-.12,.25])}),props:()=>chaise(.45,0)};
EX['Cou sur le côté contre la main (secondes par côté)']={...NQ,cam:{...camC,yaw:-.25},time:TEN,at:t=>assis({spine:souffle(t),head:0,hand:(s,a)=>s<0?tete(a,s,[.088,1.752,.0],[-.45,1,-.12],[-1,-.3,0],[1,-.15,.15]):surCuisse(s,.608)}),props:()=>chaise(.45,0)};
EX['Rentrer le menton contre un mur']={...NQ,cam:{yaw:1.25,pitch:.06,dist:5.6,to:[0,.95,.05],sh:[0,.05]},time:[1.6,2,1.6,.6],
 at:t=>({pelvis:[0,.915,0],rot:qx(0),spine:[L(3,0,t),L(5,0,t)],head:[L(-9,3,t),0,0],hand:(s,a)=>pend(a,s,8),foot:s=>plat(s*.115,.22,8)}),props:()=>[mur(-.148,.50,1.0)]};
const dos0=o=>({pelvis:[0,.122,.10],rot:qx(-90),spine:[0,0],head:0,hand:s=>paume(s,[s*.285,.013,.15],[-s*.05,0,1],[0,-1,0],[s*1,.25,0]),foot:s=>({p:[s*.13,.099,.62],yaw:6,pole:[s*.05,1,.2]}),...o});
EX['Lever la tête, allongé sur le dos']={...NQ,cam:{yaw:1.15,pitch:.26,dist:4.9,to:[0,.22,-.02],sh:[0,0]},time:COU,at:t=>dos0({head:L(2,13,t),repos:L(1,.62,t)}),props:()=>[tapis(-.05,.86,.36)]};
EX['Lever la tête, allongé sur le côté']={...NQ,cam:{yaw:.12,pitch:.26,dist:5.8,to:[.05,.18,0],sh:[0,0]},time:COU,
 at:t=>({pelvis:[.10,.188,0],rot:qz(90),spine:[0,0],side:[2,3],head:[0,0,L(-20,11,t)],
  hand:(s,a)=>s<0?{...paume(s,[-1.0,.066,.02],[-1,0,.03],[0,1,0],[0,.42,1])}:paume(s,[-.24,.013,.24],[-.35,0,1],[0,-1,0],[.4,1,-.1]),
  foot:s=>({p:[.78,s>0?.195:.07,-.17],rot:Q.mul(qz(90),qx(28)),yaw:0,pole:[0,0,1]})}),props:()=>[tapis(0,.40,1.12)]};
{const E=.49,H=.48;EX['Lever la tête, à plat ventre']={...NQ,cam:{yaw:1.15,pitch:.22,dist:6.0,to:[0,.42,-.12],sh:[0,-.1]},time:COU,
 at:t=>({pelvis:[0,H+.103,0],rot:qx(90),spine:[0,0],head:L(34,0,t),hand:s=>paume(s,[s*.37,H,.37],[-s*.05,0,1],[0,-1,0],[s*1,.35,-.8]),foot:s=>({p:[s*.10,H+.072,-.862],pitch:150,yaw:0,pole:[0,-1,0]})}),
 props:()=>[box([0,H-.10,E-.86],.50,.10,.86,.05,'cadre'),box([0,H-.24,E-.86],.51,.05,.87,.02,'bois'),...deux(s=>[E-.08,E-1.64].map(z=>box([s*.46,.10,z],.03,.10,.03,.01,'bois')))]}}
/** élastique autour de la tête : P = attache, R = points du contour de la tête (repère au repos) */
const bandeau=(K,e,R)=>{const p=R.map(v=>K.pt(3,v)),l=[e,...p,e];return l.slice(1).flatMap((b,i)=>[elastique(l[i],b,.006),...(i<p.length?[boule(b,.006,'bande')]:[])])};
const compresse=(K,v,w,h,d)=>box(K.pt(3,v),w,h,d,.006,'tapis',K.q[3]);
const Yb=1.755;
EX['Flexion du cou élastique']={...NQ,cam:{yaw:.95,pitch:.08,dist:6.1,to:[0,.95,-.25],sh:[0,-.2]},time:COU,at:t=>debout({pelvis:[0,.935,0],foot:s=>s>0?plat(s*.12,.14,7):plat(s*.12,-.15,12),head:L(-2,20,t),hand:(s,a)=>s<0?tete(a,s,[.098,1.80,.075],[-.2,.6,-.75],[-1,0,0],[.7,-1,.35]):pend(a,s,9)}),
 props:(t,K)=>[...poteau(0,-1.10,1.70,[0,1]),...bandeau(K,[0,1.70,-1.04],[[.086,Yb,-.02],[.075,Yb,.065],[.040,Yb,.108],[-.040,Yb,.108],[-.075,Yb,.065],[-.086,Yb,-.02]]),compresse(K,[0,Yb,.100],.045,.030,.006)]};
EX['Extension du cou élastique']={...NQ,cam:{yaw:2.2,pitch:.08,dist:6.1,to:[0,.95,.25],sh:[0,.2]},time:COU,at:t=>debout({pelvis:[0,.935,0],foot:s=>s>0?plat(s*.12,.14,7):plat(s*.12,-.15,12),head:L(26,0,t),hand:(s,a)=>s<0?tete(a,s,[.102,1.80,.005],[-.2,.65,-.7],[-1,0,0],[1,-.8,.35]):pend(a,s,9)}),
 props:(t,K)=>[...poteau(0,1.10,1.70,[0,-1]),...bandeau(K,[0,1.70,1.04],[[.090,Yb,.03],[.080,Yb,-.065],[.040,Yb,-.115],[-.040,Yb,-.115],[-.080,Yb,-.065],[-.090,Yb,.03]]),compresse(K,[0,Yb,-.112],.045,.030,.006)]};
EX['Inclinaison du cou élastique']={...NQ,cam:{yaw:.22,pitch:.08,dist:6.1,to:[-.28,.95,0],sh:[-.2,0]},time:COU,at:t=>debout({foot:pieds(.15),head:[0,0,L(-20,0,t)],hand:(s,a)=>s>0?tete(a,s,[.104,1.805,.035],[-.15,.7,-.65],[-1,0,0],[1,-.8,.35]):pend(a,s,9)}),
 props:(t,K)=>[...poteau(-1.10,0,1.70,[1,0]),...bandeau(K,[-1.04,1.70,0],[[-.02,Yb,.108],[.045,Yb,.100],[.086,Yb,.03],[.086,Yb,-.04],[.045,Yb,-.108],[-.02,Yb,-.115]]),compresse(K,[.088,Yb,0],.006,.030,.045)]};
{const dq=(K,z,d)=>{const q=Q.mul(K.q[3],QY90),c=K.pt(3,[0,1.765,z]);return[{k:'ps',p:c,q,s:[.8,.62,.62],c:'vif'},compresse(K,[0,1.765,z-d*.019],.075,.055,.007)]},QY90=qy(90);
 EX['Flexion du cou au disque']={...NQ,cam:{yaw:2.15,pitch:.26,dist:5.6,to:[0,.46,-.10],sh:[0,-.1]},time:COU,
 at:t=>({pelvis:[0,.548,.02],rot:qx(-90),spine:[0,0],head:L(-6,24,t),hand:(s,a)=>tete(a,s,[.100,1.755,.124],[-.15,1,.05],[-1,0,0],[1,-.35,.35]),foot:s=>({p:[s*.25,.087,.44],yaw:12,pole:[s*.3,1,.6]})}),
 props:(t,K)=>[...bancPlat(-.50,.16),...dq(K,.126,1)]};
 EX['Extension du cou au disque']={...NQ,cam:{yaw:1.15,pitch:.28,dist:5.9,to:[0,.42,-.12],sh:[0,-.1]},time:COU,
 at:t=>({pelvis:[0,.550,0],rot:qx(90),spine:[0,0],head:L(30,0,t),hand:(s,a)=>tete(a,s,[.085,1.765,-.170],[-.9,.45,0],[0,0,1],[1,-.1,-.2]),foot:s=>({p:[s*.085,.512,-.862],pitch:150,yaw:0,pole:[0,-1,0]})}),
 props:(t,K)=>[...bancPlat(-.80,.49),...dq(K,-.142,-1)]}}
