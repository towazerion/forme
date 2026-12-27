// Ischios et fessiers : charnières de hanche, flexions de genou, ponts, abductions et adductions.
import{V,Q,ss,L,LV,qx,qy,qz,QZ,rad,REST,paume,plat,pointe,box,tube,cable,elastique,tapis,barre,prise,halt,haltAt,kettle,sortie,colonne,chaise,geo}from'../outils.js';
/* ================= outils du fichier ================= */
const X=[1,0,0],N=v=>V.nor(v),perp=(a,u)=>N(V.sub(a,V.mul(u,V.dot(a,u)))),S2=f=>[...f(1),...f(-1)];
const k3=(a,b,c,t)=>a*(1-t)*(1-2*t)+4*b*t*(1-t)+c*t*(2*t-1),K3=(a,b,c,t)=>a.map((v,i)=>k3(v,b[i],c[i],t));   // passe par a (0), b (.5), c (1)
const dy=(a,b=0)=>[0,Math.cos(a*rad),Math.sin(a*rad)];   // direction dans le plan de profil : 0 = haut, 90 = devant, 180 = bas, 270 = derrière
/** bassin tel que le point v du thorax (coordonnées de repos) tombe en `but` */
const ancre=(rot,sp,v,but)=>{const q1=Q.mul(rot,qx(sp[0])),q2=Q.mul(q1,qx(sp[1])),d=V.add(V.add(Q.rot(rot,V.sub(REST[1],REST[0])),Q.rot(q1,V.sub(REST[2],REST[1]))),Q.rot(q2,V.sub(v,REST[2])));return V.sub(but,d)};
/** hauteur de la main quand le bras pend, tendu mais souple, vers (x, z) ; R = épaule à creux de la main */
const pend=(P,rot,sp,x,z,R=.648)=>{const S=V.sub(P,ancre(rot,sp,[.180,1.450,-.004],[0,0,0]));return S[1]+P[1]*0-Math.sqrt(Math.max(.01,R*R-(z-S[2])**2-(Math.abs(x)-S[0]+P[0])**2))};
const hanche=(P,rot,s)=>V.add(P,Q.rot(rot,[s*.095,-.02,0]));
/** jambe par directions : c = sens de la cuisse, j = sens du tibia (monde), flex = pointe tendue (degrés), av = devant du corps si la jambe est tendue */
const jb=(P,rot,s,c,j,flex=0,av)=>{c=N(c);j=N(j);const h=hanche(P,rot,s),g=V.add(h,V.mul(c,.4295)),p=V.add(g,V.mul(j,.4150)),u=N(V.sub(p,h)),k=V.sub(g,h),b=V.sub(k,V.mul(u,V.dot(k,u))),f=V.len(b)>.03?b:(av||Q.rot(rot,[0,0,1]));return{p,g,h,pole:f,pitch:flex,rot:Q.fr([0,-1,0],[0,0,1],j,perp(f,j))}};
/* appuis de mains sur soi */
const croise=(s,a,o=0)=>{const q=a.pt(2,[0,0,0]),D=v=>V.sub(a.pt(2,v),q);return{...paume(s,a.pt(2,[-s*.115,1.375+s*.022,.128+(s>0?.0:.026)]),D([-s,.42,.05]),D([s*.1,-.1,-1])),pole:D([s*.75,-1,.35])}};
const surHanche=(s,a)=>{const q=a.pt(0,[0,0,0]),D=v=>V.sub(a.pt(0,v),q);return{...paume(s,a.pt(0,[s*.158,1.035,.015]),D([-s*.25,-.42,1]),D([-s,-.12,-.1])),pole:D([s*1,.1,-.55])}};
/* appareils */
const boudin=(p,w=.16,r=.045)=>tube([p[0]-w,p[1],p[2]],[p[0]+w,p[1],p[2]],r,'cuir');
const axe=(p,r=.05,w=.025)=>tube([p[0]-w,p[1],p[2]],[p[0]+w,p[1],p[2]],r,'noir');
/** pile de poids basse, posée à côté de l'appareil */
const pile=(x,z,lift=0,H=1.15)=>[...[0,1,2,3,4,5,6,7].map(i=>box([x,.09+i*.056+(i>3?lift:0),z],.085,.025,.055,.006,i>3?'vif':'noir')),...[-1,1].map(e=>tube([x+e*.055,.04,z],[x+e*.055,H-.03,z],.007,'metal')),box([x,.025,z],.13,.025,.11),box([x,H,z],.11,.025,.07),box([x,H/2,z-.09],.03,H/2,.02)];
/** machine Smith : deux rails, barre guidée verticale en z ; r = z du bâti */
const smith=(y,z,arr=-.42,H=2.05)=>[...S2(s=>[tube([s*.60,.05,z],[s*.60,H,z],.012,'metal'),box([s*.60,H/2,z+arr],.03,H/2,.03),box([s*.60,.025,z+arr*.35],.035,.025,.52),box([s*.60,H,z+arr/2],.025,.025,Math.abs(arr)/2+.03),box([s*.60,y,z],.03,.045,.03,.01,'noir')]),box([0,H,z+arr],.60,.025,.025),...barre([0,y,z])];
const sangle=(K,s)=>{const k=K.J[s>0?11:14],a=K.J[s>0?12:15];return{...tube(V.mix(k,a,.84),V.mix(k,a,.95),.053,'noir')}};
const cheville=(K,s)=>V.mix(K.J[s>0?11:14],K.J[s>0?12:15],.90);
/** boucle élastique autour des deux jambes, au dixième f de l'os (cuisses ou tibias) */
const boucle=(K,f=.80,r=.070,tib=false,h=.022)=>{const[a,b,c,d]=tib?[11,12,14,15]:[10,11,13,14],G=V.mix(K.J[a],K.J[b],f),D=V.mix(K.J[c],K.J[d],f),u=N(V.sub(G,D)),ax=perp(V.add(N(V.sub(K.J[b],K.J[a])),N(V.sub(K.J[d],K.J[c]))),u),n=V.cross(ax,u),P=[];
 for(let i=0;i<=8;i++){const w=(i/8-.5)*Math.PI;P.push(V.add(G,V.add(V.mul(u,Math.cos(w)*r),V.mul(n,Math.sin(w)*r))))}for(let i=0;i<=8;i++){const w=(i/8+.5)*Math.PI;P.push(V.add(D,V.add(V.mul(u,Math.cos(w)*r),V.mul(n,Math.sin(w)*r))))}P.push(P[0]);
 return P.slice(1).map((q,i)=>{const v=V.sub(q,P[i]),l=V.len(v);return{k:'bande1'+h,m:()=>box([0,0,0],.5,h,.0035,.0034).m(),p:V.mix(P[i],q,.5),q:Q.fr([1,0,0],[0,1,0],N(v),perp(ax,N(v))),s:[l+.004,1,1],c:'bande'}})};
/* ================= charnières ================= */
const CH={yaw:1.15,pitch:.12,dist:6.2,to:[0,.84,.05],sh:[0,.05]},TH=[1.8,.25,1.2,.5],pied=(x=.12,yaw=7)=>s=>plat(s*x,-.02,yaw);
/** charnière debout -> penché. o : y, z du bassin et angle en bas, ecart des pieds, main(s,t,a), objets */
const charniere=(o)=>({main:['hams','glutes'],sec:o.sec||['low','back'],cam:{...CH,...o.cam},time:o.time||TH,
 at:t=>({...corpsCh(o,t),head:L(0,-24,t),hand:(s,a)=>o.main(s,t,a,corpsCh(o,t)),foot:pied(o.pied,o.yaw)}),props:(t,K)=>o.objets?o.objets(t,K,corpsCh(o,t)):[]});
const corpsCh=(o,t)=>({pelvis:[0,L(.945,o.y??.86,t),L(0,o.z??-.235,t)],rot:qx(L(1,o.a??70,t)),spine:[L(0,1,t),L(0,2,t)]});
const bas=(C,x,z,R)=>pend(C.pelvis,C.rot,C.spine,x,z,R);
const enBarre=(x,z0,z1,ob=p=>barre(p))=>({main:(s,t,a,C)=>({g:[s*x,bas(C,x,L(z0,z1,t)),L(z0,z1,t)],ax:[-s,0,0],pole:[s*.5,0,-1]}),objets:(t,K,C)=>ob([0,bas(C,x,L(z0,z1,t)),L(z0,z1,t)])});
/** soulevé depuis le sol : t = 0 au sol, 1 debout ; b, m, h = [y bassin, z bassin, angle, y main, z main] */
const souleve=(o)=>{const C=t=>{const[y,z,a]=K3(o.b,o.m,o.h,t);return{pelvis:[0,y,z],rot:qx(a),spine:[L(1,-1,t),L(3,1,t)]}},R=.648,mz=t=>k3(o.b[4],o.m[4],o.h[4],t),my=t=>bas(C(t),o.x,mz(t),R);o={...o,b:[...o.b]};o.b[0]+=o.b[3]-my(0);   // bassin réglé pour que la charge touche juste le sol
 return{main:o.muscles||['hams','glutes'],sec:o.sec||['quads','low','back'],cam:{...CH,...o.cam},time:[1.3,.35,1.7,.5],
 at:t=>({...C(t),head:k3(-26,-20,0,t),hand:s=>({g:[s*o.x,my(t),mz(t)],ax:o.neutre?[0,0,1]:[-s,0,0],pole:o.neutre?[s*.4,0,-1]:[s*.5,0,-1]}),foot:s=>({...plat(s*(o.pied||.12),-.02,o.yaw??8),pole:o.genou?[s*o.genou[0],0,o.genou[1]]:undefined})}),
 props:(t,K)=>o.objet([0,my(t),mz(t)],K,t),bassin:o.b[0]}};
const hexa=p=>[{k:'hexa',m:()=>geo().path([[-.34,0,.36],[-.56,0,.10],[-.56,0,-.10],[-.34,0,-.36],[.34,0,-.36],[.56,0,-.10],[.56,0,.10],[.34,0,.36],[-.34,0,.36],[-.44,0,.24]],.0165),p,c:'metal'},...S2(s=>[tube(V.add(p,[s*.315,0,-.36]),V.add(p,[s*.315,0,.36]),.0145,'metal'),tube(V.add(p,[s*.55,0,0]),V.add(p,[s*.90,0,0]),.024,'metal'),{k:'pl',p:V.add(p,[s*.66,0,0]),c:'noir'},{k:'ps',p:V.add(p,[s*.705,0,0]),c:'vif'},{k:'clip',p:V.add(p,[s*.74,0,0])}])];
/** une jambe : appui sur la gauche, main gauche au mur, la droite descend */
const uneJambe=(alt)=>({main:['hams','glutes'],sec:['abd','low'],cam:{yaw:-1.12,pitch:.12,dist:6.4,to:[.08,.80,-.10],sh:[.05,-.1]},time:TH,
 at:t=>{const P=[L(.05,.075,t),L(.94,.875,t),L(0,-.135,t)],a=L(2,76,t),rot=qx(a);const sp=[0,L(0,2,t)],x=L(-.20,-.13,t)+P[0],z=L(.165,.19,t);return{pelvis:P,rot,spine:sp,head:L(0,-22,t),
  hand:s=>s>0?{...paume(1,[.56,1.12,.27],[0,.75,.66],[1,0,0]),pole:[.2,-1,-.4]}:alt?{g:[x,pend(P,rot,sp,x-P[0],z),z],ax:[1,0,0],pole:[-.4,0,-1]}:{...paume(-1,[x,pend(P,rot,sp,x-P[0],z,.628),z],[0,-1,.05],[.9,0,-.35],[-.3,0,-1])},
  foot:s=>s>0?plat(.10,-.02,5):jb(P,rot,-1,dy(L(166,263,t)),dy(L(224,268,t)),L(-8,22,t))}},
 props:(t,K)=>[box([.58,.72,.20],.02,.72,.45,.01),...(alt?halt(K,-1):[])]});
/* ================= flexions de genou ================= */
const legCurl=(cam)=>({main:['hams'],sec:['calves'],cam:{yaw:1.25,pitch:.20,dist:6.4,to:[0,.56,-.05],sh:[0,-.05],...cam},time:[1.2,.35,1.8,.4],
 at:t=>{const P=[0,.655,.02],rot=qx(91);return{pelvis:P,rot,spine:[-2,-3],head:-8,hand:s=>({g:[s*.23,.40,.62],ax:[0,.35,1],pole:[s*1,.2,-.5]}),foot:s=>jb(P,rot,s,[0,-.03,-1],dy(L(268,382,t)),L(5,-4,t))}},
 props:(t,K)=>{const g=V.mix(K.J[11],K.J[14],.5),d=dy(L(268,382,t)),n=dy(L(268,382,t)+90),b=V.add(V.add(g,V.mul(d,.345)),V.mul(n,.090));
  return[box([0,.52,.115],.17,.035,.48,.03,'cuir'),box([0,.465,.1],.05,.022,.46),box([0,.235,.45],.03,.21,.03),box([0,.235,-.25],.03,.21,.03),box([0,.02,.45],.24,.02,.035),box([0,.02,-.25],.24,.02,.035),box([0,.03,.1],.03,.022,.34),
   ...S2(s=>[tube([s*.23,.40,.54],[s*.23,.40,.70],.014,'noir'),tube([s*.05,.455,.54],[s*.23,.40,.54],.012)]),boudin(b,.20),tube([.225,g[1],g[2]],[.225,b[1],b[2]],.016),tube([.225,b[1],b[2]],[.19,b[1],b[2]],.014),axe([.225,g[1],g[2]],.045),tube([.05,.455,g[2]+.08],[.225,g[1],g[2]],.016),...pile(-.52,-.30,L(0,.26,t))]}});
const legCurlAssis={main:['hams'],sec:['calves'],cam:{yaw:1.15,pitch:.14,dist:6.4,to:[0,.72,.22],sh:[0,.2]},time:[1.2,.35,1.8,.4],
 at:t=>{const P=[0,.66,-.05],rot=qx(-14);return{pelvis:P,rot,spine:[2,3],head:6,hand:s=>({g:[s*.27,.80,.20],ax:[-s*.2,1,.2],pole:[s*.8,-.2,-1]}),foot:s=>jb(P,rot,s,[0,.0,1],dy(L(96,196,t)),L(4,-6,t))}},
 props:(t,K)=>{const g=V.mix(K.J[11],K.J[14],.5),d=dy(L(96,196,t)),n=dy(L(96,196,t)+90),b=V.add(V.add(g,V.mul(d,.335)),V.mul(n,.092));
  return[box([0,.52,.06],.19,.035,.24,.03,'cuir'),box([0,.93,-.245],.17,.32,.035,.03,'cuir',qx(-14)),box([0,.25,.02],.03,.235,.03),box([0,.42,-.12],.03,.03,.16),tube([0,.44,-.27],[0,.95,-.31],.02),box([0,.02,.02],.24,.02,.36),
   boudin([0,g[1]+.115,g[2]-.13],.20,.04),...S2(s=>[tube([s*.27,.62,.20],[s*.27,.88,.20],.014,'noir'),tube([s*.27,.62,.20],[s*.27,.47,.02],.014),tube([s*.27,.47,.02],[0,.44,.02],.014)]),tube([.27,.62,.20],[.225,g[1],g[2]],.014),tube([-.27,.62,.20],[-.225,g[1],g[2]],.014),tube([-.20,g[1]+.115,g[2]-.13],[-.225,g[1],g[2]],.012),tube([.20,g[1]+.115,g[2]-.13],[.225,g[1],g[2]],.012),
   boudin(b,.18,.042),tube([-.225,g[1],g[2]],[-.225,b[1],b[2]],.016),tube([-.225,b[1],b[2]],[-.17,b[1],b[2]],.014),axe([-.225,g[1],g[2]],.045),...pile(-.52,-.12,L(0,.26,t))]}};
const curlDebout={main:['hams'],sec:['calves'],cam:{yaw:1.75,pitch:.10,dist:6.4,to:[0,.86,.10],sh:[0,.1]},time:[1.2,.35,1.7,.4],
 at:t=>{const P=[0,1.00,-.02],rot=qx(9);return{pelvis:P,rot,spine:[1,2],head:-8,hand:s=>({g:[s*.20,1.17,.42],ax:[0,1,.1],pole:[s*.9,-1,-.2]}),foot:s=>s>0?jb(P,rot,1,dy(175),dy(L(200,286,t)),L(-6,-6,t)):plat(-.10,-.04,6,.06)}},
 props:(t,K)=>{const g=K.J[11],a=L(200,286,t),d=dy(a),n=dy(a+90),b=V.add(V.add(g,V.mul(d,.335)),V.mul(n,.092)),x=g[0];
  return[box([0,.03,.10],.30,.03,.42,.012),box([0,.62,.52],.04,.60,.04),box([.02,.66,.155],.17,.10,.032,.03,'cuir'),tube([.02,.66,.18],[.02,.66,.50],.018),...S2(s=>[tube([s*.20,1.07,.42],[s*.20,1.27,.42],.014,'noir'),tube([s*.20,1.07,.42],[0,1.07,.52],.014),tube([s*.20,1.27,.42],[0,1.20,.52],.012)]),
   boudin([x,b[1],b[2]],.075,.042),tube([x+.115,g[1],g[2]],[x+.115,b[1],b[2]],.015),tube([x+.115,b[1],b[2]],[x+.05,b[1],b[2]],.013),axe([x+.115,g[1],g[2]],.042,.02),tube([x+.115,g[1],g[2]],[.02,.64,.50],.014),...pile(-.36,.56,L(0,.24,t),1.2)]}};
const nordique={main:['hams'],sec:['glutes','low'],cam:{yaw:1.25,pitch:.14,dist:6.5,to:[0,.60,.18],sh:[0,.2]},time:[2.6,.25,1.3,.6],
 at:t=>{const a=L(3,71,t),g=[0,.135,0],u=dy(a),P=V.add(g,V.mul(u,.448)),rot=qx(a),k=ss(.45,1,t);return{pelvis:P,rot,spine:[0,1],head:L(0,-16,t),
  hand:(s,api)=>{const c=api.pt(2,[s*.23,1.30,.30]),D=v=>Q.rot(rot,v);return{...paume(s,LV(c,[s*.26,.012,1.03],k),N(LV(D([0,.95,.3]),[s*-.12,0,1],k)),N(LV(D([0,-.3,.95]),[0,-1,0],k))),pole:N([s*.9,-.55,-.4])}},
  foot:s=>jb(P,rot,s,V.mul(u,-1),[0,-.055,-1],72,[0,-1,0])}},
 props:()=>[tapis(.35,1.0,.40),box([0,.045,.0],.24,.033,.13,.03,'cuir'),boudin([0,.205,-.36],.20,.045),...S2(s=>[tube([s*.20,.205,-.36],[s*.27,.205,-.36],.015),box([s*.27,.115,-.36],.02,.115,.03),box([s*.27,.02,-.36],.03,.02,.20)])]};
const dosBanc={main:['low','glutes'],sec:['hams'],cam:{yaw:1.2,pitch:.10,dist:6.5,to:[0,.74,.02],sh:[0,0]},time:[1.7,.25,1.3,.5],
 at:t=>{const u=dy(45),A=s=>[s*.10,.30,-.60],H=V.add([0,.30,-.60],V.mul(u,.842)),rot=qx(L(45,124,t)),P=V.add(H,Q.rot(rot,[0,.02,0]));return{pelvis:P,rot,spine:[L(0,2,t),L(0,3,t)],head:L(0,-6,t),hand:(s,a)=>croise(s,a),
  foot:s=>({p:A(s),rot:qx(45),yaw:5,pole:[0,-.7,.7]})}},
 props:()=>{const u=dy(45),f=dy(135),A=[0,.30,-.60],at=(a,b,x=0)=>V.add(V.add([x,A[1],A[2]],V.mul(u,a)),V.mul(f,b)),q=qx(45);
  return[box(at(.655,.135,.095),.075,.12,.035,.03,'cuir',q),box(at(.655,.135,-.095),.075,.12,.035,.03,'cuir',q),box(at(-.10,.05),.19,.012,.15,.01,'noir',q),boudin(at(.10,-.10),.19,.042),...S2(s=>[tube(at(.10,-.10,s*.19),at(-.10,-.09,s*.19),.013)]),box(at(.28,.20),.03,.44,.022,.01,'cadre',q),box([0,.30,-.03],.03,.27,.03),box([0,.02,-.17],.03,.02,.55),box([0,.02,.38],.26,.02,.035),box([0,.02,-.70],.26,.02,.035),box([0,.09,-.62],.03,.08,.03)]}};
const dosAssis={main:['low'],sec:['glutes','hams'],cam:{yaw:1.2,pitch:.12,dist:6.4,to:[0,.72,.05],sh:[0,.05]},time:[1.5,.3,1.8,.4],
 at:t=>{const a=L(34,-14,t),rot=qx(a),P=V.add([0,.64,0],Q.rot(rot,[0,.02,0]));return{pelvis:P,rot,spine:[L(5,0,t),L(5,0,t)],head:L(-8,4,t),hand:(s,a)=>croise(s,a),foot:s=>({p:[s*.13,.215,.50],yaw:6,pitch:-20,pole:[s*.1,1,.5]})}},
 props:(t,K)=>{const c=K.pt(2,[0,1.335,-.165]),pv=[0,.62,0];return[box([0,.505,.07],.19,.035,.21,.03,'cuir'),box([0,.25,.05],.03,.22,.03),box([0,.02,.14],.24,.02,.50),box([0,.60,-.175],.17,.10,.03,.03,'cuir'),tube([0,.47,-.10],[0,.55,-.19],.018),
   {...boudin(c,.19,.052)},...S2(s=>[tube([s*.255,pv[1],pv[2]],[s*.255,c[1],c[2]],.017),tube([s*.255,c[1],c[2]],[s*.18,c[1],c[2]],.015),axe([s*.255,pv[1],pv[2]],.045),tube([s*.255,pv[1],pv[2]],[s*.10,.46,.05],.016)]),box([0,.155,.565],.23,.012,.16,.01,'noir',qx(-20)),tube([0,.13,.55],[0,.03,.55],.02),...pile(-.52,-.22,L(0,.24,t))]}};
const superman={main:['low','glutes'],sec:['back','rdelt'],cam:{yaw:1.15,pitch:.24,dist:6.7,to:[0,.18,.06],sh:[0,.05]},time:[1.8,.2,1.8,.2],
 at:t=>{const P=[0,.118,0],rot=qx(90),b=L(0,1.6,t);return{pelvis:P,rot,spine:[-5-b*.5,-9-b],head:4,hand:(s,a)=>({...paume(s,V.add(a.pt(2,[s*.215,1.452,0]),[s*.03,.0+b*.012,.632]),[0,.03,1],[-s*.25,-1,0]),pole:[s*1,.2,0]}),foot:s=>jb(P,rot,s,[s*.07,.13+b*.012,-1],[s*.05,.15+b*.012,-1],62,[0,-1,0])}},props:()=>[tapis(.02,1.12,.34)]};
/* glissé : épaules au sol, hanches hautes */
const glisse={main:['hams'],sec:['glutes','calves'],cam:{yaw:1.15,pitch:.20,dist:5.9,to:[0,.26,-.16],sh:[0,-.15]},time:[2.0,.25,1.3,.5],
 at:t=>{const a=L(-113,-101,t),rot=qx(a),sp=[L(4,2,t),L(13,6,t)],P=ancre(rot,sp,[0,1.38,-.115],[0,.016,-.56]);return{pelvis:P,rot,spine:sp,head:L(8,5,t),hand:s=>({...paume(s,[s*.33,.018,-.06],[s*.12,0,1]),pole:[s*1,.25,0]}),foot:s=>({p:[s*.11,L(.100,.092,t),L(.25,.60,t)],yaw:5,pitch:L(-8,-46,t),pole:[s*.05,1,.3]})}},
 props:(t,K)=>[tapis(-.52,.52,.34),box([0,.007,L(.22,.62,t)],.20,.006,.12,.005,'vif')]};
const poulieJambes=charniere({y:.85,z:-.25,a:66,pied:.19,yaw:12,sec:['low'],cam:{yaw:1.15,pitch:.10,dist:7.0,to:[0,.86,-.38],sh:[0,-.35]},
 main:(s,t,a,C)=>({g:[s*.034,bas(C,.034,k3(.165,.05,-.13,t)),k3(.165,.05,-.13,t)],ax:[-s*.25,.5,.85],pole:[s*.8,0,-.8]}),
 objets:(t,K)=>{const g=V.mix(prise(K,1),prise(K,-1),.5),y=.22,b=sortie(0,-1.28,y,[0,1]),d=N(V.sub(b,g)),m=V.add(g,V.mul(d,.20));return[...colonne(0,-1.28,y,[0,1],L(.22,0,t),1.75),cable(b,m),...S2(s=>[tube(V.sub(prise(K,s),V.mul(d,.06)),m,.013,'noir')]),tube(V.sub(m,V.mul(d,.02)),V.add(m,V.mul(d,.02)),.020,'metal')]}});
const kb=(p,q)=>kettle(p,q);
const bal=t=>L(-34,84,t);   // angle des bras du swing, depuis la verticale
const swing={main:['glutes','hams'],sec:['low','abs','delts'],cam:{yaw:1.1,pitch:.10,dist:6.6,to:[0,.86,.12],sh:[0,.05]},time:[.62,.06,.72,.04],
 at:t=>{const h=ss(0,.72,t);return{pelvis:[0,L(.835,.945,h),L(-.25,.005,h)],rot:qx(L(62,0,h)),spine:[L(1,-1,h),L(2,1,h)],head:L(-26,0,h),
  hand:(s,a)=>{const e=a.pt(2,[0,1.43,.0]),b=bal(t)*rad,d=[0,-Math.cos(b),Math.sin(b)];return{g:V.add(e,V.add(V.mul(d,.612),[s*.034,0,0])),ax:[-s,0,0],pole:[s*.8,-.6,-.5]}},foot:pied(.20,14)}},
 props:(t,K)=>kb(V.mix(prise(K,1),prise(K,-1),.5),qx(-bal(t)))};
/* ================= ponts et poussées de hanches ================= */
const HT={yaw:1.12,pitch:.13,dist:6.3,to:[0,.42,-.08],sh:[0,-.05]},HTT=[1.0,.8,1.4,.4];
/** hip thrust : haut du dos au bord du banc ; bassin, angle selon t */
const corpsHT=t=>{const a=L(-41,-90,t),rot=qx(a),sp=[L(2,-1,t),L(4,1,t)];return{pelvis:ancre(rot,sp,[0,1.29,-.118],LV([0,.415,-.335],[0,.432,-.395],t)),rot,spine:sp}};
const surBanc=(l=.60)=>[box([0,.385,-.50],l,.035,.155,.03,'cuir'),box([0,.33,-.50],l*.8,.022,.05),...S2(s=>[box([s*l*.70,.165,-.50],.03,.165,.03),box([s*l*.70,.02,-.50],.035,.02,.20)])];
const pli=[0,.965,.150];   // pli des hanches, dessus de la mousse
const pousse=(o={})=>({main:['glutes'],sec:['hams','quads'],cam:{...HT,...o.cam},time:HTT,
 at:t=>({...corpsHT(t),head:L(6,34,t),hand:(s,a)=>(o.main||mainsBanc)(s,t,a),foot:s=>({...plat(s*.13,.335,10),pole:[s*.14,1,.35]})}),props:(t,K)=>[...surBanc(o.l),...(o.objets?o.objets(t,K):[])]});
const mainsBanc=(s)=>({...paume(s,[s*.50,.420,-.50],[s*.9,0,.45]),pole:[s*.4,.3,-1]});
const mousse=p=>tube(V.add(p,[-.17,0,0]),V.add(p,[.17,0,0]),.040,'noir');
const mainsBarre=(x)=>(s,t,a)=>({g:V.add(a.pt(0,pli),[s*x,0,0]),ax:[-s,0,0],pole:[s*1,-.15,-.2]});
/** haltère couché sur le pli des hanches, une main sur chaque bout */
const surHanches=(K)=>haltAt(K.pt(0,[0,.965,.142]),K.q[0]),mainsHalt=(s,a)=>{const D=v=>V.sub(a.pt(0,v),a.pt(0,[0,0,0]));return{...paume(s,a.pt(0,[s*.130,.968,.150]),D([-s*.15,-1,.25]),D([-s,0,-.1])),pole:[s*1,.1,-.1]}};
/** pivot en z donné, à égale distance de a et b */
const pivot=(a,b,z)=>{const m=V.mix(a,b,.5),dy=b[1]-a[1],dz=b[2]-a[2];return[0,m[1]-(z-m[2])*dz/dy,z]};
const surPli=t=>{const c=corpsHT(t);return V.add(c.pelvis,Q.rot(c.rot,V.sub([0,.965,.165],REST[0])))};
const pousseMachine=(()=>{const O=pivot(surPli(0),surPli(1),-.62);O[1]=Math.min(.62,Math.max(.12,O[1]));return{...pousse({cam:{dist:6.5,to:[0,.46,-.12]},main:(s,t,a)=>({g:V.add(a.pt(0,[0,.965,.165]),[s*.315,.0,.045]),ax:[0,.35,1],pole:[s*1,.1,-.2]})}),
 props:(t,K)=>{const p=K.pt(0,[0,.965,.165]);return[box([0,.385,-.50],.22,.035,.155,.03,'cuir'),box([0,.18,-.50],.04,.175,.05),box([0,.02,-.05],.05,.02,.62),box([0,.02,-.62],.42,.02,.05),box([0,.012,.40],.34,.012,.20,.01,'noir'),boudin(p,.20,.055),
  ...S2(s=>[tube([s*.36,O[1],O[2]],[s*.36,p[1],p[2]],.018),tube([s*.36,p[1],p[2]],[s*.20,p[1],p[2]],.015),tube([s*.315,p[1],p[2]],[s*.315,p[1]+.02,p[2]+.10],.014,'noir'),axe([s*.36,O[1],O[2]],.045),box([s*.40,O[1]/2,O[2]],.02,O[1]/2,.03)]),...pile(-.62,-.66,L(0,.22,t),1.0)]}}})();
/** au sol : épaules fixes sur le tapis */
const PO={yaw:1.12,pitch:.20,dist:5.8,to:[0,.28,-.10],sh:[0,-.1]};
const corpsPont=(t,h=25)=>{const a=L(-90,-90-h,t),rot=qx(a),sp=[L(0,3,t),L(0,h*.62,t)];return{pelvis:ancre(rot,sp,[0,1.38,-.112],[0,.014,-.58]),rot,spine:sp}};
const auSol=s=>({...paume(s,[s*.32,.018,-.08],[s*.10,0,1]),pole:[s*1,.25,0]});
const pont=(o={})=>({main:['glutes'],sec:o.sec||['hams'],cam:{...PO,...o.cam},time:HTT,
 at:t=>({...corpsPont(t,o.h),head:L(2,6,t),hand:(s,a)=>o.main?o.main(s,a):auSol(s),foot:s=>o.pied?o.pied(s,t):({...plat(s*.12,.235,8,.012),pole:[s*.10,1,.3]})}),props:(t,K)=>[tapis(-.33,.88,.36),...(o.objets?o.objets(t,K):[])]});
/* une jambe : la gauche pousse, la droite reste repliée, bassin de niveau */
const pontUn=pont({sec:['hams','abd'],pied:(s,t)=>{const c=corpsPont(t);return s>0?{...plat(.09,.235,5,.012),pole:[.05,1,.3]}:jb(c.pelvis,c.rot,-1,dy(L(-36,-44,t)),dy(L(80,74,t)),8)}});
const grenouille=pont({sec:['abd','hams'],h:22,cam:{yaw:.80,pitch:.30},pied:(s,t)=>({p:[s*.088,.062,.20],rot:Q.fr([0,-1,0],[0,0,1],[-s,0,0],N([0,.10,1])),pole:[s*1,L(.35,.42,t),.1]})});
const pousseUne=(()=>{const b=pousse();return{...b,sec:['hams','abd'],at:t=>{const c=corpsHT(t),r=b.at(t);return{...r,foot:s=>s>0?{...plat(.09,.335,5),pole:[.05,1,.35]}:jb(c.pelvis,c.rot,-1,dy(L(32,20,t)),dy(L(112,104,t)),8)}}}})();
/* ================= abductions, adductions ================= */
/** machine assise. dehors = coussins à l'extérieur (abducteurs) */
const cuisses=(dehors)=>{const ang=t=>dehors?L(7,40,t):L(40,6,t),P=[0,.612,-.04],rot=qx(-12);const D=(s,a)=>[s*Math.sin(a*rad),.0,Math.cos(a*rad)];
 return{main:[dehors?'abd':'adds'],sec:dehors?['glutes']:[],cam:{yaw:dehors?.95:.42,pitch:.26,dist:6.2,to:[0,.66,.08],sh:[0,.1]},time:[1.1,.45,1.7,.4],
 at:t=>({pelvis:P,rot,spine:[2,3],head:6,hand:s=>({g:[s*.275,.665,.02],ax:[0,.15,1],pole:[s*.7,.1,-1]}),foot:s=>jb(P,rot,s,D(s,ang(t)),N(V.add([0,-1,0],V.mul(D(s,ang(t)),.22))),-4)}),
 props:(t,K)=>[box([0,.465,.05],.19,.035,.22,.03,'cuir'),box([0,.86,-.225],.17,.33,.035,.03,'cuir',qx(-12)),box([0,.22,.0],.035,.21,.035),box([0,.02,.02],.26,.02,.34),tube([0,.40,-.02],[0,.40,-.24],.02),tube([0,.40,-.24],[0,.84,-.27],.02),
  ...S2(s=>{const a=ang(t),d=D(s,a),n=[s*Math.cos(a*rad),0,-Math.sin(a*rad)],k=K.J[s>0?11:14],e=dehors?1:-1,q=qy(s*a),c=V.add(V.add(k,V.mul(d,-.055)),V.mul(n,e*(dehors?.098:.086))),pv=[s*.10,.36,.02],pie=V.add(K.J[s>0?12:15],[0,-.098,0]),bas=V.add(pv,V.mul(d,.40)),m=V.add(c,V.mul(n,e*.03));
   return[box(c,.024,.085,.105,.02,'cuir',q),tube(pv,bas,.017),tube(bas,[dehors?m[0]:bas[0],dehors?m[1]-.10:c[1]-.03,dehors?m[2]:bas[2]],.014),...(dehors?[tube([m[0],m[1]-.10,m[2]],m,.014)]:[tube([bas[0],c[1]-.03,bas[2]],m,.014)]),tube(bas,V.add(pie,V.mul(d,.02)),.014),box(V.add(pie,V.mul(d,.07)),.055,.010,.13,.008,'noir',Q.mul(q,qx(-12))),
    tube([s*.275,.665,-.05],[s*.275,.665,.09],.014,'noir'),tube([s*.275,.665,-.05],[s*.19,.46,-.05],.012)]}),axe([.10,.36,.02],.03,.02),axe([-.10,.36,.02],.03,.02),...pile(-.10,-.52,L(0,.22,t),1.2)]}};
const abdElast={main:['abd'],sec:['glutes'],cam:{yaw:.95,pitch:.22,dist:6.0,to:[0,.62,.10],sh:[0,.1]},time:[1.1,.45,1.6,.4],
 at:t=>({pelvis:[0,.553,.07],rot:qx(3),spine:[-1,-1],head:-1,hand:s=>({...paume(s,[s*.205,.462,.03],[s*.35,-.25,1],[-s*.0,-1,0]),pole:[s*.9,0,-.7]}),foot:s=>({...plat(s*.13,.50,L(6,14,t)),pole:[s*L(-.02,1.05,t),1,.75]})}),
 props:(t,K)=>[...chaise(.45,0),...boucle(K,.76,.078)]};
/* debout, une jambe : la gauche en appui ou au travail, bassin fixe */
const DE={yaw:.30,pitch:.09,dist:6.6,to:[-.22,.88,.05],sh:[-.15,.05]};
const late=(P,rot,s,a,f,g=4)=>jb(P,rot,s,[s*Math.sin(a*rad),-Math.cos(a*rad),Math.sin(f*rad)],[s*Math.sin(a*rad),-Math.cos(a*rad),Math.sin((f-g)*rad)],-2);
const abdPoulie={main:['abd'],sec:['glutes'],cam:{...DE,yaw:2.45},time:[1.1,.4,1.6,.4],
 at:t=>{const P=[-.055,.94,0],rot=qx(1);return{pelvis:P,rot,spine:[0,1],side:[0,0],head:0,hand:s=>s<0?{g:[-.60,1.12,.10],ax:[0,1,0],pole:[-.3,-1,-.6]}:surHanche(1,{pt:(b,v)=>V.add(P,Q.rot(rot,V.sub(v,REST[0])))}),foot:s=>s>0?late(P,rot,1,L(-1,34,t),L(13,2,t),L(10,3,t)):{...plat(-.125,-.02,6)}}},
 props:(t,K)=>{const y=.16,b=sortie(-1.0,.10,y,[1,0]);return[...colonne(-1.0,.10,y,[1,0],L(0,.26,t),1.75),tube([-.97,1.02,.10],[-.60,1.02,.10],.013),tube([-.97,1.22,.10],[-.60,1.22,.10],.013),tube([-.60,1.02,.10],[-.60,1.22,.10],.014,'noir'),sangle(K,1),cable(b,V.add(cheville(K,1),[-.05,0,.02]))]}};
const addu=(elast)=>({main:['adds'],sec:[],cam:{...DE,to:elast?[-.18,.88,.05]:DE.to},time:[1.2,.4,1.6,.4],
 at:t=>{const P=[.045,.935,0],rot=qx(1);return{pelvis:P,rot,spine:[0,1],head:0,hand:s=>(elast?s>0:s<0)?(elast?{...paume(1,[.375,.892,.07],[-.1,0,1]),pole:[.6,-.4,-1]}:{g:[-.66,1.12,.10],ax:[0,1,0],pole:[-.3,-1,-.6]}):surHanche(s,{pt:(b,v)=>V.add(P,Q.rot(rot,V.sub(v,REST[0])))}),
  foot:s=>s<0?late(P,rot,-1,L(27,-19,t),k3(3,12,19,t),L(3,9,t)):{...plat(.135,-.03,6),pole:[.1,0,1]}}},
 props:(t,K)=>{const y=.16,b=sortie(-1.12,.10,y,[1,0]),c=V.add(cheville(K,-1),[-.05,0,.0]);return elast?[box([-1.02,.36,.10],.035,.36,.035),box([-1.02,.02,.10],.20,.02,.20),tube([-1.02,.15,.10],[-.97,.15,.10],.02,'metal'),elastique([-.97,.15,.10],c),{...sangle(K,-1),c:'bande'},...chaiseTournee(.47,-.14,.48)]
  :[...colonne(-1.12,.10,y,[1,0],L(0,.24,t),1.75),tube([-1.09,1.02,.10],[-.66,1.02,.10],.013),tube([-1.09,1.22,.10],[-.66,1.22,.10],.013),tube([-.66,1.02,.10],[-.66,1.22,.10],.014,'noir'),sangle(K,-1),cable(b,c)]}});
const chaiseTournee=(x,z,y)=>chaise(y,z).map(o=>({...o,p:[x-o.p[0],o.p[1],2*z-o.p[2]]}));
/* ================= sur le côté : couché sur la droite, tête vers -x ================= */
const COTE=Q.fr([1,0,0],[0,0,1],[0,1,0],[0,0,1]),CO={yaw:.38,pitch:.26,dist:6.2,to:[.02,.22,.10],sh:[0,.1]};
const cote=(o)=>({main:o.main,sec:o.sec||[],cam:{...CO,...o.cam},time:[1.1,.4,1.6,.4],
 at:t=>{const P=[0,.190,0],rot=COTE;return{pelvis:P,rot,spine:[2,2],side:[4,5],head:[4,0,16],hand:(s,a)=>s>0?{...paume(1,[-.36,.014,.33],[-.75,0,.65]),pole:[.4,.9,.5]}:{...paume(-1,[-1.02,.045,.10],[-1,0,.1],[0,1,0]),pole:[-.2,-.05,1]},foot:s=>o.pied(s,t,P,rot)}},
 props:(t,K)=>[{...tapis(0,.30,1.02),p:[-.10,.006,.10]},...(o.objets?o.objets(t,K):[])]});
const leve=a=>[Math.cos(a*rad),Math.sin(a*rad),0];
const jambeHaut=cote({main:['abd'],sec:['glutes'],cam:{yaw:-.35,pitch:.80,dist:6.0,to:[-.10,.22,.10]},pied:(s,t,P,rot)=>s>0?jb(P,rot,1,leve(L(-9,33,t)),leve(L(-10,32,t)),-4,[0,0,1]):jb(P,rot,-1,[.62,-.045,.78],[.72,-.03,-.70],25)});
const jambeBas=cote({main:['adds'],cam:{yaw:.32,pitch:.32},pied:(s,t,P,rot)=>s<0?jb(P,rot,-1,leve(L(-3,17,t)),leve(L(-3,16,t)),-4,[0,0,1]):{p:[.34,.099,.29],rot:Q.fr([0,-1,0],[0,0,1],[0,-1,0],N([.75,0,.65])),pole:[.1,1,.45]}});
const coquille=(elast)=>cote({main:['abd'],sec:['glutes'],cam:{yaw:-.35,pitch:.85,dist:6.0,to:[-.10,.22,.10]},objets:(t,K)=>elast?boucle(K,.78,.072):[],
 pied:(s,t,P,rot)=>{const c=[.72,-.03,.69],j=[.60,-.0,-.80],b=jb(P,rot,-1,c,j,6);if(s<0)return b;const h=hanche(P,rot,1),a=V.add(b.p,[0,.088,.0]),u=N(V.sub(a,h)),f=perp([.45,0,.9],u),n=perp([0,1,0],u),w=L(4,52,t)*rad;return{p:a,pole:V.add(V.mul(f,Math.cos(w)),V.mul(n,Math.sin(w))),pitch:6,rot:Q.mul(Q.ax(N(j),L(0,-22,t)),b.rot)}}});
/* ================= à quatre pattes ================= */
const pattes=(o)=>({main:o.main,sec:o.sec,cam:{yaw:1.15,pitch:.18,dist:6.2,to:[0,.40,.02],sh:[0,.05],...o.cam},time:[1.1,.4,1.5,.4],
 at:t=>{const P=[0,.505,-.17],rot=qx(82);return{pelvis:P,rot,spine:[-1,0],head:-6,hand:(s,a)=>({...paume(s,[s*.20,.014,.335],[s*.08,0,1]),pole:[s*.35,.1,-1]}),foot:s=>s>0?o.pied(t,P,rot):jb(P,rot,-1,[0,-1,-.03],[0,-.06,-1],70)}},props:()=>[tapis(-.12,.85,.36)]});
const ruade=pattes({main:['glutes'],sec:['hams','low'],pied:(t,P,rot)=>{const a=L(181,258,t);return jb(P,rot,1,dy(a),dy(a+90),L(66,0,ss(0,.35,t)))}});
const borne=pattes({main:['abd'],sec:['glutes'],cam:{yaw:.62,pitch:.22,to:[.08,.40,0]},pied:(t,P,rot)=>{const a=L(1,66,t)*rad;return jb(P,rot,1,[Math.sin(a),-Math.cos(a),-.02],[.05*t,-.06*(1-t),-1],L(70,20,t))}});
/* ================= jambe vers l'arrière, debout ================= */
const KB={yaw:1.25,pitch:.10,dist:6.6,to:[0,.84,.16],sh:[0,.12]};
const arriere=(o)=>({main:['glutes'],sec:['hams','low'],cam:{...KB,...o.cam},time:[1.0,.4,1.5,.4],
 at:t=>{const P=[-.03,.935,-.06],rot=qx(27);return{pelvis:P,rot,spine:[0,1],head:-16,hand:s=>o.main(s),foot:s=>s>0?jb(P,rot,1,dy(L(o.a0??164,214,t)-9*Math.sin(Math.PI*t)),dy(L(o.b0??192,219,t)+20*Math.sin(Math.PI*t)),L(-8,8,t)-14*Math.sin(Math.PI*t)):{...plat(-.10,-.02,5),pole:[-.1,0,1]}}},props:o.objets});
const kickPoulie=arriere({main:s=>({g:[s*.19,1.12,.54],ax:[-s,0,0],pole:[s*.8,-1,-.2]}),
 objets:(t,K)=>{const y=.16,b=sortie(.05,1.0,y,[0,-1]);return[...colonne(.05,1.0,y,[0,-1],L(0,.26,t),1.75),tube([-.30,1.12,.54],[.30,1.12,.54],.015,'noir'),...S2(s=>[tube([s*.30,1.12,.54],[.05+s*.03,1.12,.97],.013)]),sangle(K,1),cable(b,V.add(cheville(K,1),[0,0,.05]))]}});
const kickElast=arriere({a0:168,b0:192,cam:{dist:6.3,to:[0,.84,.10]},main:s=>({...paume(s,[s*.13,.862,.50],[s*-.05,-.12,1]),pole:[s*.9,-.6,-.6]}),
 objets:(t,K)=>[...chaise(.45,.71),...boucle(K,.86,.058,true,.014)]});
/** machine : buste penché sur l'appui, le pied pousse la plateforme vers l'arrière */
const kickMachine=(()=>{const P=[-.02,.955,-.10],rot=qx(38),a=jb(P,rot,1,dy(128),dy(206)).p,b=jb(P,rot,1,dy(211),dy(226)).p,O=[0,1.12,0];
 {const m=V.mix(a,b,.5);O[2]=m[2]-(O[1]-m[1])*(b[1]-a[1])/(b[2]-a[2])}   // pivot à égale distance du départ et de l'arrivée
 const R=Math.hypot(a[1]-O[1],a[2]-O[2]),w=q=>Math.atan2(q[2]-O[2],O[1]-q[1]),P1=t=>{const g=L(w(a),w(b),t);return[a[0],O[1]-R*Math.cos(g),O[2]+R*Math.sin(g)]};
 return{main:['glutes'],sec:['hams','quads'],cam:{yaw:1.25,pitch:.12,dist:6.6,to:[0,.82,.04],sh:[0,.0]},time:[1.1,.4,1.5,.4],
 at:t=>({pelvis:P,rot,spine:[0,1],head:-24,hand:s=>({g:[s*.24,1.06,.60],ax:[0,1,.35],pole:[s*.8,-1,-.3]}),foot:s=>{if(s<0)return{...plat(-.10,-.02,5,.06),pole:[-.1,0,1]};const j=dy(L(200,232,t));return{p:P1(t),pole:[.03,.25,1],rot:Q.fr([0,-1,0],[0,0,1],j,dy(L(200,232,t)-90))}}}),
 props:(t,K)=>{const q=K.q[12],pl=v=>V.add(K.J[12],Q.rot(q,v)),e=pl([.16,-.105,.03]),pv=[e[0],O[1],O[2]],c=K.pt(2,[0,1.24,.165]);return[box([0,.03,.02],.29,.03,.64,.012),box([0,.55,.62],.04,.49,.04),box(c,.15,.17,.032,.03,'cuir',K.q[2]),tube(K.pt(2,[0,1.24,.19]),[0,.84,.62],.02),...S2(s=>[tube([s*.24,.99,.575],[s*.24,1.13,.625],.014,'noir'),tube([s*.24,.99,.575],[0,.94,.62],.013)]),
  box(pl([0,-.100,.045]),.09,.012,.15,.01,'noir',q),tube(pl([.05,-.110,.03]),e,.014),tube(e,pv,.016),axe(pv,.045),tube(pv,[pv[0],.05,.45],.016),...pile(-.42,.62,L(0,.24,t),1.15)]}}})();
/* ================= fentes, squat, pas ================= */
/** fente arrière : la gauche reste devant, la droite recule ; croix = pied arrière en diagonale */
const fente=(croix)=>({main:['glutes','quads'],sec:croix?['abd','adds']:['hams','adds'],cam:{yaw:croix?.70:1.10,pitch:.10,dist:6.4,to:[0,.80,-.22],sh:[0,-.2]},time:[1.5,.2,1.3,.5],
 at:t=>{const k=ss(0,.72,t),y=L(.942,croix?.60:.555,t),z=L(0,croix?-.20:-.37,t),x=L(0,croix?.05:0,t);return{pelvis:[x,y,z],rot:qx(L(1,croix?14:8,t)),spine:[0,1],head:L(0,-6,t),
  hand:s=>{const C={pelvis:[x,y,z],rot:qx(L(1,croix?14:8,t)),spine:[0,1]};const hz=z+L(.02,croix?.12:.07,t);return{g:[x+s*L(.265,.285,t),bas(C,.275,hz),hz],ax:[0,0,1],pole:[s*.35,0,-1]}},
  foot:s=>s>0?{...plat(.105,-.02,6),pole:[.12,0,1]}:(()=>{const f=pointe(-1,[L(-.105,croix?.26:-.105,k),.0,L(.08,croix?-.50:-.80,k)],L(0,croix?46:50,k),L(6,croix?-14:0,k),[croix?.15:-.05,-.25,1]);f.p=V.add(f.p,[0,L(.007,.060,k)+.055*Math.sin(Math.PI*k),0]);return f})()}},props:(t,K)=>S2(s=>halt(K,s))});
const sumo={main:['glutes','quads'],sec:['adds','hams'],cam:{yaw:.55,pitch:.12,dist:6.1,to:[0,.84,.0],sh:[0,0]},time:[1.6,.25,1.2,.45],
 at:t=>{const C=sumoC(t),z=L(.12,.10,t);return{...C,head:L(0,-14,t),hand:s=>({...paume(s,[s*.062,bas(C,.06,z,.63),z],[-s*.10,-1,.10],[-s,0,0]),pole:[s*.7,0,-.8]}),foot:s=>({...plat(s*.34,-.02,34),pole:[s*.85,0,1]})}},
 props:(t,K)=>{const z=L(.12,.10,t),y=bas(sumoC(t),.06,z,.63);return haltAt([0,y-.075,z],qz(90))}};
const sumoC=t=>({pelvis:[0,L(.91,.545,t),L(0,-.155,t)],rot:qx(L(1,24,t)),spine:[L(0,-1,t),L(1,2,t)]});
/** pas de côté : aller vers la gauche, retour vers la droite */
const pasCote={main:['abd'],sec:['glutes','quads'],cam:{yaw:.28,pitch:.10,dist:6.3,to:[0,.80,0],sh:[0,0]},time:[1.5,.25,1.5,.25],
 at:t=>{const D=.34,a=ss(0,.5,t),b=ss(.5,1,t),pas=(k)=>.05*Math.sin(Math.PI*k),x=-D/2+D*(a+b)/2;return{pelvis:[x,.825-.008*Math.sin(Math.PI*2*t)**2,-.13],rot:qx(24),spine:[0,1],head:-16,
  hand:(s,A)=>({...poingsJoints(s,A)}),foot:s=>{const k=s>0?a:b;return{...plat(-D/2+D*k+s*.135,-.02,3,pas(k)),pole:[s*.14,0,1]}}}},props:(t,K)=>boucle(K,.80,.074)};
const poingsJoints=(s,a)=>{const D=v=>V.sub(a.pt(2,v),a.pt(2,[0,0,0]));return{g:a.pt(2,[s*.045,1.27,.27]),ax:D([0,.9,.4]),dir:N(D([-s*.75,.25,.6])),pole:D([s*1,-.9,-.1])}};
/* ================= table ================= */
export const EX={
 'Soulevé de terre roumain barre':charniere(enBarre(.265,.140,.115)),
 'Soulevé de terre roumain haltères':charniere({main:(s,t,a,C)=>({g:[s*.205,bas(C,.205,L(.165,.150,t)),L(.165,.150,t)],ax:[-s,0,.12],pole:[s*.5,0,-1]}),objets:(t,K)=>S2(s=>halt(K,s))}),
 'Soulevé de terre jambes tendues':charniere({...enBarre(.235,.140,.135),y:.905,z:-.175,a:80}),
 'Soulevé de terre roumain à la Smith machine':charniere({...enBarre(.265,.138,.138,p=>smith(p[1],p[2],-.64)),cam:{dist:6.9,to:[0,.98,.05]}}),
 'Good morning barre':charniere({y:.87,z:-.24,a:66,cam:{dist:6.5,to:[0,.86,.05]},main:(s,t,a)=>({g:a.pt(2,[s*.36,1.468,-.112]),ax:[-s,0,0],pole:V.sub(a.pt(2,[s*.35,.4,-1.3]),a.pt(2,[0,1.43,0]))}),objets:(t,K)=>barre(K.pt(2,[0,1.468,-.112]),true,K.q[2])}),
 'Good morning poids du corps':charniere({y:.87,z:-.23,a:66,main:(s,t,a)=>surHanche(s,a)}),
 'Pull-through à la poulie':poulieJambes,
 'Soulevé de terre':souleve({b:[.625,-.30,59,.226,.085],m:[.815,-.255,52,.50,.100],h:[.945,0,0,.80,.135],x:.255,objet:p=>barre(p)}),
 'Soulevé de terre sumo':souleve({b:[.575,-.215,50,.226,.055],m:[.735,-.17,42,.47,.085],h:[.895,0,0,.755,.130],x:.13,pied:.40,yaw:38,genou:[1,.75],muscles:['glutes','hams'],sec:['quads','adds','low'],cam:{yaw:.85},objet:p=>barre(p)}),
 'Soulevé de terre barre hexagonale':souleve({b:[.625,-.275,55,.226,.03],m:[.80,-.20,41,.51,.03],h:[.945,0,0,.805,.03],x:.315,neutre:1,muscles:['glutes','quads'],sec:['hams','low','traps'],cam:{yaw:.95,pitch:.18,dist:6.6},objet:hexa}),
 'Soulevé de terre kettlebell':souleve({b:[.66,-.27,62,.272,.0],m:[.82,-.20,48,.52,.05],h:[.945,0,0,.80,.145],x:.036,pied:.19,yaw:14,objet:p=>kettle(p)}),
 'Swing kettlebell':swing,
 'Soulevé de terre roumain une jambe (poids du corps)':uneJambe(false),
 'Soulevé de terre roumain une jambe haltère':uneJambe(true),
 'Leg curl':legCurl(),'Leg curl allongé':legCurl(),'Leg curl assis':legCurlAssis,'Leg curl debout une jambe':curlDebout,
 'Nordic curl':nordique,'Leg curl glissé (serviette)':glisse,
 'Extensions lombaires (banc à 45°)':dosBanc,'Extensions lombaires machine':dosAssis,'Superman (secondes)':superman,
 'Hip thrust barre':pousse({main:mainsBarre(.33),cam:{dist:6.6},objets:(t,K)=>{const p=K.pt(0,pli);return[...barre(p),mousse(p)]}}),
 'Hip thrust haltère':pousse({main:(s,t,a)=>mainsHalt(s,a),objets:(t,K)=>surHanches(K)}),
 'Hip thrust à la Smith machine':pousse({main:mainsBarre(.33),l:.50,cam:{dist:7.4,to:[0,.90,-.10]},objets:(t,K)=>{const p=K.pt(0,pli);return[...smith(p[1],p[2],-.52),mousse(p)]}}),
 'Hip thrust machine':pousseMachine,'Hip thrust une jambe':pousseUne,
 'Glute bridge':pont(),'Glute bridge haltère':pont({main:mainsHalt,objets:(t,K)=>surHanches(K)}),'Pont fessier une jambe':pontUn,'Frog pump':grenouille,
 'Abducteurs machine':cuisses(true),'Adducteurs machine':cuisses(false),'Abductions élastique':abdElast,
 'Abduction à la poulie':abdPoulie,'Adduction à la poulie':addu(false),'Adduction élastique':addu(true),
 'Abduction allongé sur le côté':jambeHaut,'Adduction allongé sur le côté':jambeBas,'Coquillage':coquille(false),'Coquillage élastique':coquille(true),
 'Extension de hanche à quatre pattes':ruade,'Abduction à quatre pattes':borne,
 'Kickback poulie':kickPoulie,'Kickback élastique':kickElast,'Kickback fessier machine':kickMachine,
 'Fentes arrière haltères':fente(false),'Fentes croisées haltères':fente(true),'Squat sumo haltère':sumo,'Marche latérale élastique (pas)':pasCote,
};
