// Pectoraux et triceps : 54 démos. Bras réglés par la direction du bras et de l'avant-bras (`bras`), ou par la prise quand elle est imposée (barre, poignée de machine, sol).
import{V,Q,ss,geo,L,LV,qx,qy,qz,paume,plat,pointe,box,tube,cable,elastique,poulie,tapis,boule,barre,barreCourte,prise,halt,haltAt,disque,banc,colonne,sortie,siege,chaise,caisse,mur,paralleles}from'../outils.js';
/* ---- outils propres à ce fichier ---- */
const n=V.nor,sin=a=>Math.sin(a*Math.PI/180),cos=a=>Math.cos(a*Math.PI/180),add=V.add,mul=V.mul;
/** main posée par les angles : u = sens du bras (épaule vers coude), f = sens de l'avant-bras, ax = pouce ; fb = côté du coude quand le bras est tendu */
const bras=(s,a,u,f,ax,o={})=>{u=n(u);f=n(f);const d=n(o.dir||f),x=n(V.sub(ax,mul(d,V.dot(ax,d)))),pm=s>0?V.cross(d,x):V.cross(x,d),O0=a.pt(2,[0,0,0]),ax1=v=>V.sub(a.pt(2,v),O0),up=ax1([0,1,0]),fr=ax1([0,0,1]);let g=add(a.pt(2,[s*.19,1.452,-.016]),mul(add(u,f),.3)),E;
 for(let k=0;k<5;k++){const p=n(V.sub(g,a.pt(2,[s*.19,1.452,-.016]))),l=ss(.1,1,V.dot(p,up)),r=ss(.3,1,V.dot(p,fr)),S=a.pt(2,[s*(.19-.030*l-.012*r),1.452+.058*l+(o.shr||0),-.016+.025*r*(o.pro??.6)]);E=add(S,mul(u,.3));g=add(add(E,mul(f,.262)),add(mul(d,.094),mul(pm,.029)))}
 return{g,dir:d,ax:x,pole:add(V.sub(u,f),mul(o.fb||[s*.3,-.2,-1],.03)),shr:o.shr,pro:o.pro,E}};
const entre=(a,b,t)=>({g:LV(a.g,b.g,t),dir:n(LV(a.dir,b.dir,t)),ax:n(LV(a.ax,b.ax,t)),pole:LV(n(a.pole),n(b.pole),t),pro:a.pro,shr:a.shr});
const milieu=K=>LV(prise(K,1),prise(K,-1),.5),deux=K=>[...halt(K,1),...halt(K,-1)];
const P=(main,sec)=>({main,sec}),PEC=P(['pecs'],['tri','delts']),PECT=P(['pecs','tri'],['delts']),FLY=P(['pecs'],['delts']),TRI=P(['tri'],[]);
/* ---- couché, incliné, décliné ---- */
const H=.44,surBanc=(a=0,h=H)=>({pelvis:[0,h+(a?.118:.126),a?.118*(1-cos(a))/sin(a):.02],rot:qx(a-90),spine:a?[-5,6]:[-7,7],head:a?4:6,foot:s=>({p:[s*.27,.087,.44],yaw:14,pole:[s*.35,1,.6]})});
const auSol=()=>({pelvis:[0,.129,.02],rot:qx(-90),spine:[-1,1],head:3,foot:s=>({...plat(s*.17,.50,8,.012),pole:[s*.1,1,.2]})});
const CB={yaw:.95,pitch:.30,dist:6.3,to:[0,.60,-.20],sh:[0,-.2]},CI={yaw:1.05,pitch:.22,dist:6.3,to:[0,.74,-.14],sh:[0,-.14]},CS={yaw:.95,pitch:.32,dist:5.5,to:[0,.36,-.12],sh:[0,-.12]};
const banclong=()=>[box([0,.405,-.33],.135,.035,.60,.03,'cuir'),box([0,.35,-.33],.05,.022,.56,.01),box([0,.17,.12],.03,.17,.03,.012),box([0,.17,-.80],.03,.17,.03,.012),box([0,.02,.12],.24,.02,.035,.012),box([0,.02,-.80],.24,.02,.035,.012),box([0,.03,-.34],.03,.022,.48,.01)];
/** développé à la barre : x = demi-écart des mains, b et h = barre en bas et en haut [y, z] */
const devBarre=(corps,x,b,h,pole,o={})=>({main:['pecs'],sec:['tri','delts'],time:[1.5,.25,1.05,.5],at:t=>({...corps(),hand:s=>({g:[s*x,L(h[0],b[0],t),L(h[1],b[1],t)],ax:[-s,0,0],dir:n([0,1,-.08]),pole:[s*pole[0],pole[1],pole[2]],pro:.1})}),...o});
/** développé aux haltères : bas et haut = [bras, avant-bras, pouce], x compté vers l'extérieur */
const mi=(v,s)=>[v[0]*s,v[1],v[2]],devHalt=(corps,bas,haut,o={})=>({main:['pecs'],sec:['tri','delts'],time:[1.5,.25,1.05,.5],at:t=>({...corps(),hand:(s,a)=>{const f=([u,v,w])=>bras(s,a,mi(u,s),mi(v,s),mi(w,s),{pro:.1,fb:[s,-1,.6]});return entre(f(haut),f(bas),t)}}),props:(t,K)=>deux(K),...o});
/** écarté : tout le bras tourne autour de l'épaule, coude à peu près fixe. t=0 bras fermés au-dessus, t=1 ouverts */
const ecarte=(corps,o={})=>({...FLY,time:[1.7,.25,1.3,.4],at:t=>({...corps(),hand:(s,a)=>{const p=L(85,-1,t),b=L(24,30,t);return bras(s,a,[s*cos(p),sin(p),.10],[s*cos(p+b),sin(p+b),.02],[0,0,-1],{pro:.1,fb:[s,-.4,0]})}}),props:(t,K)=>deux(K),...o});
const smith=(z,y)=>[...[-1,1].flatMap(s=>[tube([s*.64,.04,z],[s*.64,1.78,z],.013,'metal'),box([s*.64,.90,z-.16],.025,.90,.035),box([s*.64,.02,z],.035,.02,.42),box([s*.64,1.78,z-.08],.025,.02,.11),box([s*.64,y,z],.028,.045,.028,.01,'noir')]),box([0,1.78,z-.16],.64,.02,.03)];
const DECL=17,declin=()=>{const N=[0,cos(DECL),-sin(DECL)],U=[0,-sin(DECL),-cos(DECL)],O=[0,.56,.05],Pt=(u,v,x=0)=>add([x,O[1],O[2]],add(mul(U,u),mul(N,v)));return{Pt,q:qx(-DECL)}};
/** barre EZ : poignées inclinées ; v = sens du pouce en prise marteau */
const ez=(p,v)=>{const q=Q.fr([1,0,0],[0,1,0],[1,0,0],n(v)),A=[[.60,-.018],[.235,-.018],[.215,-.016],[.115,.017],[.095,.017],[.045,-.004],[.03,-.006]],pts=[...A.map(([x,y])=>[-x,y,0]),...A.slice().reverse().map(([x,y])=>[x,y,0])];return[{k:'ez',m:()=>geo().path(pts,.0135),p,q},...[-1,1].flatMap(s=>[{...disque(add(p,Q.rot(q,[s*.48,-.018,0])),q)},{k:'clip',p:add(p,Q.rot(q,[s*.51,-.018,0])),q}])]};
/** barre au front : bras fixes, les avant-bras basculent vers la tête de b0 à b1 degrés */
const front=(corps,b1,tilt,x,neutre,o={})=>({...TRI,time:[1.5,.25,1.1,.4],at:t=>({...corps(),hand:(s,a)=>{const b=L(3,b1,t),w=[0,-sin(b),-cos(b)];return bras(s,a,[s*(neutre?.02:0),1,-tilt],[s*x,cos(b),-sin(b)],neutre?w:add([-s*.95,0,0],mul(w,.31)),{pro:0,fb:[0,1,1]})}}),...o});
const EX={
'Développé couché barre':devBarre(surBanc,.395,[.702,-.365],[1.152,-.475],[.75,-1,.35],{cam:CB,props:(t,K)=>[...barre(milieu(K)),...banclong()]}),
'Développé couché prise serrée':devBarre(surBanc,.215,[.704,-.315],[1.163,-.465],[.22,-1,.9],{main:['tri','pecs'],sec:['delts'],cam:CB,props:(t,K)=>[...barre(milieu(K)),...banclong()]}),
'Développé couché à la Smith machine':devBarre(surBanc,.395,[.704,-.39],[1.152,-.39],[.75,-1,.4],{cam:{...CB,dist:7,to:[0,.80,-.30],sh:[0,-.3]},props:(t,K)=>{const p=milieu(K);return[...barre(p),...banclong(),...smith(p[2],p[1])]}}),
'Développé incliné barre':devBarre(()=>surBanc(30),.41,[.885,-.315],[1.375,-.37],[.75,-1,.25],{cam:CI,props:(t,K)=>[...barre(milieu(K)),...banc(30,H)]}),
'Développé incliné à la Smith machine':devBarre(()=>surBanc(30),.41,[.885,-.325],[1.375,-.325],[.75,-1,.25],{cam:{...CI,dist:7,to:[0,.84,-.24],sh:[0,-.24]},props:(t,K)=>{const p=milieu(K);return[...barre(p),...banc(30,H),...smith(p[2],p[1])]}}),
'Développé décliné barre':{...PEC,time:[1.5,.25,1.05,.5],cam:{...CB,to:[0,.66,-.12],sh:[0,-.12]},at:t=>{const{Pt}=declin();return{pelvis:Pt(0,.126),rot:qx(-90-DECL),spine:[-6,6],head:8,hand:(s,a)=>{const b=a.pt(2,[s*.40,1.285,.114]),h=a.pt(2,[s*.40,1.43,.56]);return{g:LV([h[0],h[1],b[2]-.045],b,t),ax:[-s,0,0],dir:n([0,1,-.05]),pole:[s*.75,-1,.45],pro:.1}},foot:s=>({p:Pt(-.70,-.29,s*.125),yaw:4,pitch:28,pole:[0,1,.35]})}},
 props:(t,K)=>{const{Pt,q}=declin();return[...barre(milieu(K)),box(Pt(.26,-.035),.135,.035,.60,.03,'cuir',q),box(Pt(.26,-.09),.05,.022,.56,.01,'cadre',q),tube(Pt(-.44,-.065,-.24),Pt(-.44,-.065,.24),.055,'cuir'),tube(Pt(-.735,-.17,-.22),Pt(-.735,-.17,.22),.045,'cuir'),tube(Pt(-.36,-.09),Pt(-.735,-.17),.02),box([0,.24,.32],.03,.24,.03),box([0,.13,-.66],.03,.13,.03),box([0,.02,.32],.24,.02,.035),box([0,.02,-.66],.24,.02,.035),box([0,.03,-.17],.03,.022,.48)]}},
'Développé couché haltères':devHalt(surBanc,[[.74,-.30,.60],[-.04,1,0],[-1,0,-.55]],[[.0,1,.02],[-.07,1,0],[-1,0,-.15]],{cam:CB,props:(t,K)=>[...deux(K),...banclong()]}),
'Développé haltères prise neutre':devHalt(surBanc,[[.36,-.36,.86],[0,1,0],[0,0,-1]],[[.02,1,.02],[-.03,1,0],[0,0,-1]],{main:['pecs','tri'],sec:['delts'],cam:CB,props:(t,K)=>[...deux(K),...banclong()]}),
'Développé serré haltères':{...PECT,time:[1.5,.25,1.05,.5],cam:CB,at:t=>({...surBanc(),hand:s=>({g:[s*.057,L(1.140,.735,t),L(-.455,-.375,t)],ax:[0,0,-1],dir:n([-s*L(.25,.75,t),1,0]),pole:[s*.8,-.8,.7],pro:.3})}),props:(t,K)=>[...deux(K),...banclong()]},
'Développé incliné haltères':devHalt(()=>surBanc(30),[[.76,-.62,.36],[-.03,1,0],[-1,0,-.5]],[[0,1,.10],[-.07,1,.02],[-1,0,-.15]],{cam:CI,props:(t,K)=>[...deux(K),...banc(30,H)]}),
'Écarté haltères':ecarte(surBanc,{cam:{...CB,yaw:.75},props:(t,K)=>[...deux(K),...banclong()]}),
'Écarté incliné haltères':ecarte(()=>surBanc(30),{cam:{...CI,yaw:.8},props:(t,K)=>[...deux(K),...banc(30,H)]}),
'Développé au sol haltères':devHalt(auSol,[[.68,-.18,.72],[-.03,1,0],[-1,0,-.55]],[[0,1,.02],[-.07,1,0],[-1,0,-.15]],{...PECT,cam:CS,props:(t,K)=>[...deux(K),tapis(-.12)]}),
'Développé au sol barre':devBarre(auSol,.40,[.410,-.29],[.70,-.44],[.72,-.35,.72],{...PECT,cam:{...CS,dist:6.1,to:[0,.34,-.12]},props:(t,K)=>[...barre(milieu(K)),tapis(-.12)]}),
'Barre au front (EZ)':front(surBanc,112,.10,-.07,0,{cam:{...CB,yaw:1.15,dist:6},props:(t,K)=>{const b=L(3,112,t);return[...ez(milieu(K),[0,-sin(b),-cos(b)]),...banclong()]}}),
'Barre au front haltères':front(surBanc,122,.08,.0,1,{cam:{...CB,yaw:1.15,dist:6},props:(t,K)=>[...deux(K),...banclong()]}),
'Extension triceps au sol haltères':front(auSol,146,.05,.0,1,{cam:{...CS,yaw:1.15},props:(t,K)=>[...deux(K),tapis(-.12)]}),
};
/* ---- pompes ---- */
/** corps droit : A = cheville (ou genou) [y, z], bas = distance du bassin à ce point, th = pente du corps (0 = à l'horizontale), tête vers +z */
const droit=(A,bas,th,dz=0,yaw=0,x=0)=>{const q=Q.mul(qy(yaw),qx(90-th));return{pelvis:add([x,A[0],A[1]],Q.rot(q,[0,bas,dz])),rot:q,spine:[0,0]}};
const Z0=-.86,TP=.012,CP={yaw:1.05,pitch:.20,dist:5.6,to:[0,.34,-.02],sh:[0,0]};
/** pompe au sol : w = écart des mains, tourne = doigts vers l'extérieur (degrés), dz = mains avancées, haut et bas = hauteur des épaules, m = hauteur des mains, p = hauteur des pieds, coude = côté des coudes */
const pompe=({w=.27,tourne=0,dz=.055,haut=.575,bas=.198,p=TP,pied=.08,coude=[.75,.25,-1],pitch=64,tete=-13,d=t=>t,z0=Z0}={},o={})=>{const f0=pointe(1,[pied,p,z0],pitch),A=[f0.p[1],f0.p[2]],th=h=>Math.asin((h-A[0])/1.367)*180/Math.PI,zm=A[1]+1.367*cos(th(haut))+dz;
 return{...PEC,time:[1.5,.2,1.05,.4],cam:CP,at:t=>{const h=L(haut,bas,d(t)),leve=Math.max(0,h-haut);return{...droit(A,.863,th(h),.025),head:tete,hand:s=>paume(s,[s*w,TP+leve,zm],[s*sin(tourne),0,cos(tourne)],[0,-1,0],[s*coude[0],coude[1],coude[2]]),foot:s=>pointe(s,[s*pied,p,z0],pitch)}},props:()=>[tapis(0,.98)],...o}};
/* ---- appuis divers ---- */
const decal=(l,v)=>l.map(p=>({...p,p:add(p.p,v)}));
const bancTravers=(z,h=.445)=>[box([0,h-.035,z],.50,.035,.16,.03,'cuir'),box([0,h-.085,z],.44,.018,.05),...[-1,1].flatMap(s=>[box([s*.38,(h-.09)/2,z],.028,(h-.09)/2,.03),box([s*.38,.02,z],.03,.02,.20)])];
Object.assign(EX,{
'Pompes':pompe(),
'Pompes prise large':pompe({w:.42,tourne:22,haut:.535,coude:[1,.2,-.65]},{props:()=>[tapis(0,.98,.55)]}),
'Pompes prise serrée':pompe({w:.20,haut:.575,bas:.205,dz:.02,coude:[.12,.3,-1]},{main:['tri','pecs'],sec:['delts']}),
'Pompes diamant':pompe({w:.085,tourne:-55,dz:-.01,haut:.565,bas:.205,coude:[.45,.3,-1]},{main:['tri','pecs'],sec:['delts']}),
'Pompes explosives':pompe({d:t=>t<.5?ss(0,.5,t):1-1.25*ss(.5,1,t)},{time:[1.5,.02,1.5,.5]}),
'Pompes déclinées (pieds surélevés)':pompe({p:.30,pitch:74,tete:-15,bas:.205,z0:-.80},{cam:{...CP,dist:6,to:[0,.36,-.12]},props:()=>[tapis(.30,.68),caisse(.30,-.98,.30,.25)]}),
'Pompes archer':(()=>{const f0=pointe(1,[.17,TP,Z0],64),A=[f0.p[1],f0.p[2]],hz=A[1]+1.33+.03;return{...PEC,time:[2.3,.25,2.3,.25],cam:{...CP,yaw:.72,pitch:.26},at:t=>{const c=t<.5?1:-1,d=ss(0,1,Math.abs(2*t-1)),h=L(.455,.215,d),x=c*.20*d,yaw=Math.asin(x/1.367)*180/Math.PI,th=Math.asin((h-A[0])/1.367)*180/Math.PI;return{...droit(A,.848,th,.025,yaw),head:-8,hand:s=>paume(s,[s*.55,TP,hz],[s*.75,0,.66],[0,-1,0],[s*.5,.5,-1]),foot:s=>pointe(s,[s*.17,TP,Z0],64)}},props:()=>[tapis(0,.98,.70)]}})(),
'Pompes surélevées (mains sur un support)':(()=>{const f0=pointe(1,[.08,0,-.72],52),A=[f0.p[1],f0.p[2]],zm=A[1]+1.13;return{...PEC,time:[1.5,.2,1.05,.4],cam:{...CP,to:[0,.56,.02],dist:5.8},at:t=>({...droit(A,.863,L(39.5,24,t),.025),head:-8,hand:s=>paume(s,[s*.27,.50,zm],[0,0,1],[0,-1,0],[s*.75,.1,-1]),foot:s=>pointe(s,[s*.08,0,-.72],52)}),props:()=>[caisse(.50,zm+.19,.45,.25)]}})(),
'Pompes sur les genoux':(()=>{const A=[.072,-.52],th=h=>Math.asin((h-A[0])/.952)*180/Math.PI,zm=A[1]+.952*cos(th(.575))+.055;return{...PEC,time:[1.5,.2,1.05,.4],cam:{...CP,dist:5.2,to:[0,.32,-.10]},at:t=>({...droit(A,.45,th(L(.575,.198,t)),-.004),head:-8,hand:s=>paume(s,[s*.27,TP,zm],[0,0,1],[0,-1,0],[s*.75,.25,-1]),foot:s=>({p:[s*.10,.088,A[1]-.413],yaw:0,pitch:158,pole:[0,-1,.3]})}),props:()=>[tapis(-.10,.98)]}})(),
'Pompes contre un mur':(()=>{const zf=-.42,zm=zf+1.367*cos(78)+.565;return{...PEC,time:[1.5,.2,1.05,.4],cam:{yaw:1.5,pitch:.08,dist:5.6,to:[0,.90,.02],sh:[0,.05]},at:t=>{const F=s=>({p:add([s*.10,0,zf+.13],Q.rot(qx(8*t),[0,.087,-.13])),yaw:0,pitch:8*t}),a=F(1).p;return{...droit([a[1],a[2]],.863,L(78,65.5,t),.025),head:L(-3,-9,t),hand:s=>paume(s,[s*.27,1.30,zm],[s*.08,1,0],[0,0,1],[s*.8,-1,-.4]),foot:F}},props:()=>[mur(zm+.02,.42,1.0)]}})(),
/* ---- dips, banc, chaise ---- */
'Dips':{...PECT,time:[1.6,.2,1.15,.4],cam:{yaw:.85,pitch:.10,dist:6.8,to:[0,1.10,0],sh:[0,0]},at:t=>{const q=qx(L(10,26,t)),S=[0,L(1.825,1.555,t),L(.03,.10,t)],pel=V.sub(S,Q.rot(q,[0,.502,-.016]));return{pelvis:pel,rot:q,spine:[2,2],head:L(-6,-16,t),hand:s=>({g:[s*.27,1.20,0],ax:[0,0,1],dir:n([-s*.04,-1,L(-.05,.12,t)]),pole:[s*.28,.2,-1],shr:-.01}),foot:s=>({p:add(pel,[s*.085,-.66,L(-.30,-.36,t)]),yaw:0,pitch:58,pole:[0,-.1,1]})}},props:()=>paralleles(1.20,.27,-.32,.32)},
'Dips sur banc':{main:['tri'],sec:['delts','pecs'],time:[1.6,.2,1.15,.4],cam:{yaw:1.05,pitch:.14,dist:5.2,to:[0,.56,.26],sh:[0,.25]},at:t=>({pelvis:[0,L(.485,.265,t),L(.115,.135,t)],rot:qx(L(-3,-2,t)),spine:[2,2],head:-2,hand:s=>paume(s,[s*.235,.445,-.05],[s*.08,0,1],[0,-1,0],[s*.12,.1,-1]),foot:s=>plat(s*.12,.80,5)}),props:()=>bancTravers(-.155)},
'Kickback haltère':{...TRI,time:[1.2,.35,1.4,.35],cam:{yaw:1.25,pitch:.16,dist:5.3,to:[.02,.62,.08],sh:[0,.05]},at:t=>{const b=L(4,86,t);return{pelvis:[0,.925,-.02],rot:qx(81),spine:[0,0],head:-8,hand:(s,a)=>s>0?bras(1,a,[.10,.06,-1],[.03,-cos(b),-sin(b)],[0,-sin(b),cos(b)],{pro:0,fb:[.1,1,0]}):paume(-1,[-.17,.44,.52],[0,0,1],[0,-1,0],[-.3,.1,-1]),foot:s=>s>0?plat(.17,-.06,8):{p:[-.115,.515,-.42],yaw:0,pitch:162,pole:[0,-1,.4]}}},props:(t,K)=>[...halt(K,1),...decal(banc(0,.44,.32),[-.14,0,0])]},
'Boxe assise':{...P(['pecs','delts'],['tri','abs']),time:[.75,.12,.75,.12],cam:{yaw:.95,pitch:.10,dist:5.4,to:[0,.70,.14],sh:[0,.1]},at:t=>{const g=1-ss(0,.45,t),d=ss(.55,1,t);return{pelvis:[0,.552,.03],rot:qx(2),spine:[1,1],twist:[2*(d-g),9*(d-g)],head:[-3,-8*(d-g),0],hand:s=>{const e=s>0?g:d;return{g:LV([s*.135,1.165,.33],[s*.07,1.07,.745],e),ax:n(LV([-s*.35,.2,-1],[-s,.05,0],e)),pole:n([s*.45,-1,-.1]),pro:1}},foot:s=>plat(s*.13,.40,6)}},props:()=>chaise(.45,-.02)},
});
/* ---- poulies et élastiques, debout ---- */
const pouce=(K,s)=>Q.rot(K.q[s>0?6:9],[0,0,1]);   // sens du pouce, une fois la pose faite
/** poignée étrier dans la main s, tirée vers le point A ; le câble (ou l'élastique, e=1) part de sa pointe */
const etrier=(K,s,A,e)=>{const g=prise(K,s),x=pouce(K,s),d=n(V.sub(A,g)),dp=n(V.sub(d,mul(x,V.dot(d,x)))),a=add(g,mul(x,.058)),b=add(g,mul(x,-.058)),c=add(g,mul(dp,.10));return[tube(a,b,.014,'noir'),tube(a,c,.004,'metal'),tube(b,c,.004,'metal'),(e?elastique:cable)(A,c)]};
/** corde de poulie : un brin par main, bout arrondi du côté du petit doigt */
const corde=(K,A)=>{const g=milieu(K),j=add(g,mul(n(V.sub(A,g)),.24));return[cable(A,j),boule(j,.017,'metal'),...[1,-1].flatMap(s=>{const p=prise(K,s),x=pouce(K,s),a=add(p,mul(x,.055)),b=add(p,mul(x,-.065));return[tube(j,a,.011,'noir'),boule(a,.011),tube(a,b,.011,'noir'),boule(b,.021)]})]};
/** élastique tenu : passe dans le poing, un petit bout dépasse */
const brin=(K,s,A)=>{const p=prise(K,s),x=pouce(K,s),a=add(p,mul(x,.05)),b=add(p,mul(x,-.065));return[elastique(A,a),boule(a,.007,'bande'),elastique(a,b)]};
/** poteau d'attache derrière lui, anneau à la hauteur y */
const poteau=(z,y)=>[box([0,1.0,z],.035,1.0,.035),box([0,.02,z],.30,.02,.22),tube([-.05,y,z+.05],[.05,y,z+.05],.012,'noir'),tube([-.05,y,z+.05],[-.05,y,z],.008,'noir'),tube([.05,y,z+.05],[.05,y,z],.008,'noir')];
/** élastique venu de derrière : contourne le buste au lieu de le traverser */
const contour=(K,s,A)=>{const g=prise(K,s),x=pouce(K,s),z=K.pt(2,[0,1.3,-.02])[2],k=(z-A[2])/(g[2]-A[2]),h=[tube(add(g,mul(x,.058)),add(g,mul(x,-.058)),.015,'noir')];if(!(k>0&&k<1))return[...h,elastique(A,g)];const c=LV(A,g,k);const la=L(.19,.27,ss(1.12,1.30,c[1]));if(Math.abs(c[0])>=la)return[...h,elastique(A,g)];c[0]=s*la;return[...h,elastique(A,c),boule(c,.007,'bande'),elastique(c,g)]};
/** debout, un pied devant : zp = bassin, av et ar = pieds, lean = buste penché */
const fente=(lean=6,av=.24,ar=-.26,y=.915)=>({pelvis:[0,y,0],rot:qx(lean),spine:[1,1],head:-lean*.8,foot:s=>s>0?plat(.11,av,6):pointe(-1,[-.115,0,ar+.05],24)});
const deb=(lean=5)=>({pelvis:[0,.94,-.03],rot:qx(lean),spine:[1,1],head:-lean*.6,foot:s=>plat(s*.12,-.02,8)});
/* extension vers le bas : e = avant-bras au-dessus de l'horizontale, de e0 à e1 */
const ZC=.74,YC=2.0,SO=sortie(0,ZC,YC,[0,-1]),CT={yaw:1.28,pitch:.10,dist:6.8,to:[0,1.02,.27],sh:[0,.25]};
const PDL=(K)=>Math.max(0,1.27-prise(K,1)[1])*.85;   // levée des poids
const c0=m=>m=='corde'||m=='un'?-84:-75;   // barre : elle s'arrête devant les cuisses
const bas=(mode,props,o={})=>({...TRI,time:[1.1,.35,1.5,.35],cam:CT,at:t=>({...deb(),hand:(s,a)=>{const e=L(32,c0(mode),t),th=[0,cos(e),-sin(e)],c=mode=='corde',x=c?L(-.26,.10,t):L(-.10,-.02,t);if(mode=='un'&&s<0)return paume(-1,[-.178,.985,.02],[.1,-.45,.9],[1,0,0],[-1,.1,-.5]);return bras(s,a,[s*.10,-1,.10],[s*x,sin(e),cos(e)],c?th:mode=='inverse'?[s,0,0]:[-s,0,0],{pro:0,fb:[s*.1,0,-1]})}}),props,...o});
const nuque=(props,o={})=>({...TRI,time:[1.2,.3,1.6,.35],cam:{yaw:1.85,pitch:.06,dist:7.2,to:[0,1.10,-.30],sh:[0,-.25]},at:t=>({...fente(3,.17,-.36),pelvis:[0,.898,-.01],hand:(s,a)=>{const b=L(122,4,t);return bras(s,a,[-s*.03,1,.10],[-s*L(.30,.18,t),cos(b),-sin(b)],[0,-sin(b),-cos(b)],{pro:0,fb:[s*.2,0,1]})}}),props,...o});
/** écarté debout : bras de [u0,f0,pouce0] ouvert à [u1,f1,pouce1] fermé */
const vol=(A,B,props,o={})=>({...FLY,time:[1.3,.3,1.6,.35],cam:{yaw:.36,pitch:.12,dist:7.8,to:[0,1.0,-.05],sh:[0,0]},at:t=>({...fente(9),hand:(s,a)=>{const m=i=>LV(n(mi(A[i],s)),n(mi(B[i],s)),t);return bras(s,a,m(0),m(1),m(2),{pro:1,fb:[s*.5,-.3,-1]})}}),props,...o});
const deuxCol=(y,lift)=>[1,-1].flatMap(s=>colonne(s*1.08,-.16,y,[-s,0],lift,2.08)),volCol=y=>(t,K)=>[...deuxCol(y,.30*t),...[1,-1].flatMap(s=>etrier(K,s,sortie(s*1.08,-.16,y,[-s,0])))];
const FA=[[1,-.10,-.06],[.93,-.02,.40],[0,1,0]],FB=[[.24,-.10,.95],[-.46,.02,.88],[0,1,0]];
/** pousser debout, un pied devant */
const pousse=(haut,props,o={})=>({...PEC,time:[1.1,.3,1.5,.35],cam:{yaw:.85,pitch:.12,dist:6.7,to:[0,.95,-.18],sh:[0,-.1]},at:t=>({...fente(7),hand:(s,a)=>entre(bras(s,a,[s*.72,-.70,-.42],[-s*.10,haut?.35:.10,1],[-s,.25,0],{pro:1}),bras(s,a,[-s*.06,haut?.42:-.03,1],[-s*.16,haut?.45:0,1],[-s,.10,0],{pro:1,fb:[s,-.8,0]}),t)}),props,...o});
Object.assign(EX,{
'Extension triceps poulie':bas('barre',(t,K)=>[...colonne(0,ZC,YC,[0,-1],PDL(K)),cable(SO,milieu(K)),{k:'lat',p:milieu(K),s:[.72,1,1]}]),
'Extension triceps poulie prise inversée':bas('inverse',(t,K)=>[...colonne(0,ZC,YC,[0,-1],PDL(K)),cable(SO,milieu(K)),{k:'lat',p:milieu(K),s:[.72,1,1]}]),
'Extension triceps poulie à la corde':bas('corde',(t,K)=>[...colonne(0,ZC,YC,[0,-1],PDL(K)),...corde(K,SO)]),
'Extension triceps poulie un bras':bas('un',(t,K)=>[...colonne(.12,ZC,YC,[0,-1],PDL(K)),...etrier(K,1,sortie(.12,ZC,YC,[0,-1]))]),
'Extension triceps élastique':bas('corde',(t,K)=>{const h=2.10,z=.52;return[tube([-.62,h,z],[.62,h,z],.016,'metal'),...[-1,1].flatMap(s=>[box([s*.62,h/2,z],.025,h/2,.03),box([s*.62,.02,z],.03,.02,.34)]),tube([-.03,h,z],[.03,h,z],.022,'bande'),...brin(K,1,[.015,h-.015,z]),...brin(K,-1,[-.015,h-.015,z])]},{cam:{...CT,yaw:1.72}}),
'Extension triceps poulie nuque':nuque((t,K)=>[...colonne(0,-.95,.40,[0,1],.42*t,1.75),...corde(K,sortie(0,-.95,.40,[0,1]))]),
'Extension triceps élastique nuque':nuque((t,K)=>[1,-1].flatMap(s=>brin(K,s,[-.115+s*.045,.008,-.32])),{cam:{yaw:1.85,pitch:.06,dist:6.7,to:[0,1.08,-.02],sh:[0,0]}}),
'Extension triceps haltère nuque':{...TRI,time:[1.5,.3,1.2,.35],cam:{yaw:1.95,pitch:.10,dist:6.1,to:[0,.90,.06],sh:[0,.05]},at:t=>{const b=L(112,3,t);return{pelvis:[0,.572,-.02],rot:qx(-3),spine:[1,1],head:3,b,hand:s=>({...paume(s,[s*.045,1.385+.275*cos(b),.05-.275*sin(b)],[-s*.35,0,-1],[0,1,0],[s*.32,.7,1]),pro:0}),foot:s=>plat(s*.15,.42,8)}},props:(t,K,R)=>[...siege(.46,0,.46),...haltAt([0,1.385+.275*cos(R.b)-.063,.05-.275*sin(R.b)],qz(90))]},
'Écarté poulie vis-à-vis':vol(FA,FB,volCol(1.50)),
'Écarté poulie basse':vol([[.75,-.66,-.06],[.72,-.62,.30],[.55,.75,.1]],[[.20,.22,.93],[-.44,.52,.80],[.6,.8,0]],volCol(.28)),
'Écarté poulie haute':vol([[1,-.05,-.06],[.93,.12,.36],[0,.85,.5]],[[.22,-.82,.50],[-.42,-.74,.55],[0,.5,.85]],volCol(1.95)),
'Écarté élastique':vol(FA,FB,(t,K)=>{const A=[0,1.38,-.93];return[...poteau(-.98,1.38),...contour(K,1,A),...contour(K,-1,A)]},{cam:{yaw:.75,pitch:.13,dist:6.9,to:[0,.96,-.22],sh:[0,-.15]}}),
'Développé debout à la poulie':pousse(0,(t,K)=>[1,-1].flatMap(s=>[...colonne(s*.78,-.90,1.28,[0,1],.30*t,1.95),...etrier(K,s,sortie(s*.78,-.90,1.28,[0,1]))]),{cam:{yaw:.72,pitch:.12,dist:7.4,to:[0,.96,-.30],sh:[0,-.2]}}),
'Développé debout élastique':pousse(0,(t,K)=>{const A=[0,1.28,-.93];return[...poteau(-.98,1.28),...contour(K,1,A),...contour(K,-1,A)]}),
'Développé incliné élastique':pousse(1,(t,K)=>{const A=[0,.12,-.93];return[...poteau(-.98,.12),...contour(K,1,A),...contour(K,-1,A)]}),
});
/* ---- machines assises ---- */
const YS=.46,ZS=-.19;
/** siège à dossier haut incliné de r degrés ; `assis(r)` = le corps calé dedans */
const fauteuil=(r=6,h=.40)=>{const q=qx(-r),P=(y,z)=>add([0,YS,ZS],Q.rot(q,[0,y,z]));return[box([0,YS-.035,.02],.19,.035,.20,.03,'cuir'),box(P(h+.05,-.035),.16,h,.035,.03,'cuir',q),box([0,(YS-.07)/2,0],.035,(YS-.07)/2,.035),box([0,.02,-.10],.035,.02,.42),box([0,.02,.28],.20,.02,.03),tube(P(.30,-.08),[0,P(.30,-.08)[1],-.52],.018)]};
const assis=(r=6,av=.42)=>({pelvis:[0,YS+.112,ZS+(.122-.112*sin(r))/cos(r)],rot:qx(-r),spine:[0,2],head:r*.7,foot:s=>plat(s*.16,av,8)});
/** bâti en portique derrière le dossier, avec la pile de charges */
const portique=(lift,H=1.66,z=-.55,e=.47,pile=1)=>[...[-1,1].flatMap(s=>[box([s*e,H/2,z],.028,H/2,.032),box([s*e,.02,z+.04],.03,.02,.26)]),box([0,H-.02,z],e,.022,.03),box([0,.02,z],e,.018,.03),...(pile?[...[...Array(9)].map((_,i)=>box([0,.10+i*.058+(i>4?lift:0),z],.12,.026,.055,.006,i>4?'vif':'noir')),tube([-.085,.04,z],[-.085,H-.04,z],.007,'metal'),tube([.085,.04,z],[.085,H-.04,z],.007,'metal')]:[])];
/** poignée au bout d'un bras de machine : tourne autour du pivot P, de g0 à g1 */
const tourne=(P,g0,g1,t)=>add(P,mul(n(LV(n(V.sub(g0,P)),n(V.sub(g1,P)),t)),V.len(V.sub(g0,P))));
/** presse assise : piv, g0, g1 côté gauche [x, y, z] ; r = dossier ; disques = charge libre sur les bras */
const presse=({piv,g0,g1,r=6,coude=[.8,-.75,-.5],incl=.0,disques,basse},o={})=>{const G=(s,t)=>mi(tourne(piv,g0,g1,t),s);return{...PEC,time:[1.15,.3,1.6,.4],cam:{yaw:.55,pitch:.13,dist:6.4,to:[0,.84,-.10],sh:[0,-.05]},at:t=>({...assis(r),hand:s=>({g:G(s,t),ax:[-s,0,0],dir:n([-s*.05,incl,1]),pole:[s*coude[0],coude[1],coude[2]],pro:.6})}),
 props:t=>[...fauteuil(r),...portique(.26*t,basse?1.30:piv[1]+.05,-.55,.50,!disques),...[1,-1].flatMap(s=>{const p=mi(piv,s),g=G(s,t),e=add(g,[s*.095,0,0]),m=LV(p,e,.42);return[tube(add(e,[s*.012,0,0]),add(g,[-s*.065,0,0]),.0145,'noir'),tube(p,e,.019),{...poulie(p,.045)},basse?tube(p,[p[0],.03,p[2]],.024):box([s*.50,piv[1],(piv[2]-.55)/2],.022,.026,(piv[2]+.55)/2+.02),...(basse?[box([s*.50,.02,(piv[2]-.55)/2],.024,.02,(piv[2]+.55)/2+.05)]:[]),...(disques?[tube(m,add(m,[s*.13,0,0]),.018,'metal'),disque(add(m,[s*.06,0,0])),disque(add(m,[s*.095,0,0]),undefined,'vif')]:[])]})],...o}};
Object.assign(EX,{
'Chest press':presse({piv:[.50,1.62,-.08],g0:[.34,.955,.07],g1:[.315,1.0,.47]}),
'Chest press convergente':presse({piv:[.50,1.62,-.08],g0:[.40,.955,.07],g1:[.13,1.0,.50],disques:1}),
'Développé incliné machine':presse({piv:[.50,1.70,-.16],g0:[.35,1.10,.00],g1:[.31,1.335,.26],r:22,incl:.45}),
'Développé incliné convergent':presse({piv:[.50,1.70,-.16],g0:[.40,1.10,.00],g1:[.15,1.35,.29],r:22,incl:.45,disques:1}),
'Développé décliné machine':presse({piv:[.50,.20,.02],g0:[.34,.88,.07],g1:[.30,.745,.42],incl:-.35,basse:1,coude:[.8,-.45,-.8]}),
'Pec deck (butterfly)':{...FLY,time:[1.3,.35,1.7,.35],cam:{yaw:.55,pitch:.14,dist:6.3,to:[0,.80,-.08],sh:[0,-.05]},at:t=>{const p=L(3,101,t),G=s=>[s*(.19+.575*cos(p)),1.0,-.13+.575*sin(p)];return{...assis(6),G,hand:s=>({g:G(s),ax:[0,1,0],pole:[s*(.4+.6*sin(p)),-.35,-1+.7*cos(p)],pro:.8})}},
 props:(t,K,R)=>[...fauteuil(6),...portique(.28*t,1.62,-.55,.44),...[1,-1].flatMap(s=>{const g=R.G(s),a=[s*.19,1.53,-.13];return[tube([g[0],.90,g[2]],[g[0],1.10,g[2]],.016,'noir'),tube([g[0],1.10,g[2]],[g[0],1.53,g[2]],.014),tube([g[0],1.53,g[2]],a,.020),tube([a[0],1.50,a[2]],[a[0],1.62,a[2]],.030,'noir'),box([s*.19,1.60,-.34],.025,.022,.23)]})]},
'Dips machine':{main:['tri'],sec:['pecs','delts'],time:[1.1,.3,1.6,.4],cam:{yaw:.98,pitch:.13,dist:6.1,to:[0,.72,-.08],sh:[0,-.05]},at:t=>{const G=s=>mi(tourne([.32,.62,-.62],[.30,.77,-.13],[.30,.44,-.15],t),s);return{...assis(6),G,hand:s=>({g:G(s),ax:[0,0,1],dir:n([-s*.04,-1,L(.35,.05,t)]),pole:[s*.22,.1,-1],pro:.2,shr:-.01})}},
 props:(t,K,R)=>[...fauteuil(6,.36),...portique(.24*t,1.30,-.55,.40),...[1,-1].flatMap(s=>{const g=R.G(s),p=[s*.32,.62,-.62];return[tube(p,add(g,[s*.012,0,-.07]),.018),tube(add(g,[0,0,-.08]),add(g,[0,0,.07]),.0155,'noir'),box([s*.36,.62,-.62],.05,.03,.035),poulie(p,.04)]})]},
'Extension triceps machine':{...TRI,time:[1.1,.35,1.5,.35],cam:{yaw:1.12,pitch:.13,dist:6.1,to:[0,.76,-.06],sh:[0,-.05]},at:t=>({...assis(6),hand:(s,a)=>{const e=L(106,-20,t);return bras(s,a,[-s*.02,-.40,.90],[0,sin(e),cos(e)],[0,cos(e),-sin(e)],{pro:.5,fb:[0,-1,0]})}}),
 props:(t,K)=>{const E=LV(K.J[5],K.J[8],.5),u=n([0,-.40,.90]),q=Q.fr([0,0,1],[0,1,0],u,n([0,.90,.40])),c=add(add(E,mul(u,-.03)),mul([0,-.914,-.406],.086));return[...fauteuil(6),...portique(.26*t,1.40,-.55,.34),box(c,.27,.034,.075,.03,'cuir',q),...[1,-1].flatMap(s=>{const g=prise(K,s),x=pouce(K,s),p=[s*.31,E[1],E[2]],b=add(g,mul(x,-.075)),l=[s*.31,b[1],b[2]];return[tube(b,add(g,mul(x,.065)),.0155,'noir'),tube(p,l,.016),tube(l,b,.013),poulie(p,.045),box([s*.34,E[1]-.03,(E[2]-.55)/2],.018,.022,(E[2]+.55)/2+.02),tube([s*.34,E[1]-.03,c[2]],[s*.25,c[1]-.02,c[2]],.014)]})]}},
});
export{EX};
