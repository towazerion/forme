// Quadriceps et mollets : 53 exercices. Repère et outils : voir outils.js.
import{pose}from'../homme.js';
import{V,Q,ss,L,LV,X,qx,qy,qz,QZ,rad,mir,geo,paume,poing,plat,pointe,box,tube,cable,poulie,tapis,barre,prise,halt,haltAt,kettle,disque,banc,colonne,sortie,caisse,siege,chaise,mur}from'../outils.js';
/* ---- outils du fichier ---- */
const Y=[0,1,0],Z=[0,0,1],ID=[0,0,0,1],HI=[.095,.93,0],KN=[.105,.5,.004],AN=[.108,.085,-.025],P0=[0,.95,0],TRAP=[0,1.468,-.112];
/** temps régulier : annule l'adoucissement du lecteur (sauts, cycles) */
const lin=t=>{let a=0,b=1;for(let i=0;i<26;i++){const m=(a+b)/2;m*m*m*(m*(6*m-15)+10)<t?a=m:b=m}return(a+b)/2};
/** images clés [t,valeur] (nombre ou liste), adoucies */
const cle=(t,...k)=>{if(t<=k[0][0])return k[0][1];for(let i=1;i<k.length;i++)if(t<=k[i][0]){const u=ss(k[i-1][0],k[i][0],t),a=k[i-1][1],b=k[i][1];return Array.isArray(a)?LV(a,b,u):L(a,b,u)}return k[k.length-1][1]};
const os=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],nor=V.nor;
/** point du thorax d'une pose, avant de la jouer */
const buste=(o,v)=>pose({...o,hand:s=>({g:[s*.3,.8,0],ax:Z,pole:[0,0,-1]}),foot:s=>({p:[s*.1,.087,0]})}).pt(2,v);
/** hanche, genou, cheville tels que pose() les calculera */
const jambe=(o,s)=>{const f=o.foot(s),h=os(o.pelvis,Q.rot(o.rot,V.sub(mir(HI,s),P0))),l1=V.len(V.sub(KN,HI)),l2=V.len(V.sub(AN,KN));let v=V.sub(f.p,h),l=Math.min(V.len(v),(l1+l2)*.998);const u=nor(v),p0=f.pole||Q.rot(qy(s*(f.yaw||0)),Z),p=nor(V.sub(p0,V.mul(u,V.dot(p0,u)))),x=(l1*l1-l2*l2+l*l)/(2*l);return{h,k:os(h,os(V.mul(u,x),V.mul(p,Math.sqrt(Math.max(0,l1*l1-x*x))))),a:os(h,V.mul(u,l))}};
/** bassin placé pour que la hanche tombe en (y,z) */
const bassin=(q,y,z,x=0)=>{const d=Q.rot(q,[0,-.02,0]);return[x,y-d[1],z-d[2]]};
/** hauteur de hanche d'une jambe tendue (longueur l) au-dessus d'une cheville */
const haut=(a,z,l=.836,dx=0)=>a[1]+Math.sqrt(l*l-(z-a[2])**2-dx*dx);
/** pied appuyé par l'avant de la semelle : p = point d'appui, pitch = talon levé (négatif : talon sous l'appui) */
const bout=(s,p,pitch,yaw=0,pole)=>{const y=qy(s*yaw),j=os(p,Q.rot(y,[-s*.0035,.018,-.076]));return{p:V.sub(j,Q.rot(Q.mul(y,qx(pitch)),[s*.0035,-.065,.089])),yaw,pitch,pole,toe:Math.max(0,pitch)}};   // la chaussure plie : l'avant du pied reste à plat
const mel=(a,b,k)=>{const o={...a};for(const c of['g','p'])if(a[c])o[c]=LV(a[c],b[c],k);for(const c of['ax','dir','pole'])if(a[c]&&b[c])o[c]=nor(LV(a[c],b[c],k));for(const c of['pitch','yaw','toe'])o[c]=L(a[c]||0,b[c]||0,k);return o};
/* ---- bras ---- */
const surBarre=(e=.34)=>(s,a)=>({g:a.pt(2,[s*e,1.468,-.112]),ax:[-s,0,0],pole:V.sub(a.pt(2,[s*.35,.4,-1.3]),a.pt(2,[0,1.43,0]))});
const pend=(s,a,x=.075,z=.01,l=.632)=>{const S=a.pt(2,[s*.19,1.452,-.016]);return{g:[S[0]+s*x,S[1]-l,S[2]+z],ax:[-s*.12,0,1],pole:[s*.4,0,-1]}};
/** bras ouvert levé devant de b degrés (0 = le long du corps) */
const devant=(s,a,b,x=0,l=.628)=>{const S=a.pt(2,[s*.19,1.452,-.016]),c=Math.cos(b*rad),n=Math.sin(b*rad),d=nor([s*(.10-.10*n)+s*x,-c,n]);return{g:os(S,V.mul(d,l)),dir:d,ax:[0,n,c],open:true,pole:[s*.6,-.4,-1]}};
const taille=(s,a)=>paume(s,a.pt(0,[s*.158,1.045,.02]),Q.rot(a.qr||ID,[-s*.35,-.35,.9]),[-s,-.1,0],[s,.1,-.75]);
const goblet=(s,a,h=1.335,z=.160)=>{const p=a.pt(2,[s*.060,h+.080,z]),o=a.pt(2,[0,0,0]),r=v=>V.sub(a.pt(2,v),o);return paume(s,p,r([-s*.1,.75,.6]),r([-s,.35,0]),r([s*.45,-1,-.1]))};
const gobH=(K,h=1.335,z=.160)=>haltAt(K.pt(2,[0,h,z]),Q.mul(K.q[2],qz(90)));
/* ---- squats ---- */
const sq=({w=.165,yaw=20,y0=.945,y1=.475,z0=-.005,z1=-.235,r0=4,r1=34,sp=[[-2,2],[-1,4]],hd=[-2,-26],pole=.42,sol=0,fz=-.02,pied,main=surBarre(),props=(t,K)=>barre(K.pt(2,TRAP)),m=['quads','glutes'],sec=['adds','hams'],cam={},time=[1.7,.25,1.2,.5],bz})=>({main:m,sec,cam:{yaw:.72,pitch:.13,dist:6.1,to:[0,.86,0],sh:[0,0],...cam},time,
 at:t=>{const o={pelvis:[0,L(y0,y1,t)+sol,L(z0,z1,t)],rot:qx(L(r0,r1,t)),spine:[L(sp[0][0],sp[1][0],t),L(sp[0][1],sp[1][1],t)],head:L(hd[0],hd[1],t)};if(bz!=null)o.pelvis[2]+=bz-buste(o,TRAP)[2];
  o.hand=(s,a)=>main(s,a,t);o.foot=pied||(s=>({p:[s*w,.087+sol,fz],yaw,pole:[s*pole,0,1]}));return o},props});
const smith=(y,z,H=2.12,f=-1)=>[...barre([0,y,z]),...[-1,1].flatMap(s=>[tube([s*.625,.05,z],[s*.625,H,z],.013,'metal'),box([s*.625,y,z],.022,.045,.03,.008,'noir'),box([s*.625,H/2,z+f*.30],.03,H/2,.035,.012),box([s*.625,0.025,z+f*.05],.035,.025,.42,.012),box([s*.625,H,z+f*.14],.03,.025,.20,.012)]),box([0,H,z+f*.30],.62,.025,.03,.01),box([0,.025,z+f*.45],.62,.025,.03,.01)];
const cale=(z,h=.05,w=.30,d=.07)=>box([0,h/2,z],w,h/2,d,.012,'bois');
const anneau=(K,y=.985,a=.176,b=.122)=>({k:'ceinture',m:()=>geo().path([...Array(33)].map((_,i)=>[a*Math.cos(i/16*Math.PI),0,b*Math.sin(i/16*Math.PI)]),.012,10),p:K.pt(0,[0,y,0]),q:K.q[0],s:[1,3,1],c:'cuir'});
const CS={dist:7,to:[0,1.0,-.02]};
/* ---- appareils à chariot incliné : u = axe de glisse, v = devant ---- */
const chariot=(P,p,q,dos=1)=>{const B=(x,a,b,...r)=>box(P(x,a,b),...r,q);return[...(dos?[B(0,.31,-.158,.17,.48,.035,.03,'cuir'),B(0,.32,-.21,.09,.42,.018,.01,'cadre')]:[]),...[-1,1].flatMap(s=>[B(s*.135,.598,.0,.045,.034,.085,.03,'cuir'),B(s*.19,.60,-.09,.022,.022,.14,.01,'cadre'),tube(P(s*.25,.60,.045),P(s*.25,.60,.30),.013,'cadre'),tube(P(s*.19,.60,.045),P(s*.25,.60,.045),.013,'cadre'),tube(P(s*.25,.60,.30),P(s*.25,.43,.30),.014,'noir')])]};
const surChariot=P=>s=>({g:P(s*.25,.50,.30),ax:V.sub(P(0,1,0),P(0,0,0)),dir:V.sub(P(-s*.1,.25,1),P(0,0,0)),pole:V.sub(P(s*.8,-1,.1),P(0,0,0))});
const reperes=(p,q)=>(x,a,b)=>os(p,Q.rot(q,[x,a,b]));   // point à x, a le long du dos, b devant, depuis le bassin
const HA=-30,HQ=qx(HA),HU=Q.rot(HQ,Y),HV=Q.rot(HQ,Z),HC=[0,.24,.30];
const hackPelvis=(L0,w)=>os(HC,os(V.mul(HU,.087+L0+.02),V.mul(HV,-w)));
const hackBati=(p,plaque=0)=>{const P=reperes(p,HQ),G=(x,a,b)=>os(HC,os([x,0,0],os(V.mul(HU,a),V.mul(HV,b))));return[...chariot(P,p,HQ),...[-1,1].flatMap(s=>[tube(G(s*.29,.09,-.44),G(s*.29,1.78,-.44),.018,'metal'),box(P(s*.29,.30,-.23),.03,.16,.03,.01,'noir',HQ),tube(P(s*.17,.30,-.22),P(s*.30,.30,-.23),.02),tube(P(s*.29,.12,-.23),P(s*.47,.12,-.23),.016,'metal'),disque(P(s*.39,.12,-.23)),disque(P(s*.425,.12,-.23),undefined,'vif'),box([s*.29,.79,-1.02],.028,.79,.03,.01),box([s*.29,.02,-.38],.03,.02,.70,.01)]),box(G(0,-.022,.05+plaque),.30,.022,.21,.012,'cadre',HQ),tube([-.29,1.55,-1.0],[.29,1.55,-1.0],.022),box([0,.02,-1.02],.29,.02,.035,.01),box([0,.09,.38],.05,.09,.05,.01),box([0,.02,.32],.32,.02,.035,.01)]};
const CH={yaw:1.05,pitch:.10,dist:6.8,to:[0,.86,-.30],sh:[0,-.3]};
const pendule=t=>{const c=[0,.82,-1.22],f=L(0,27,t),q=qx(-36+f),p=os(c,Q.rot(qx(f),V.sub([0,.94,-.34],c)));return{p,q,c,f}};
/* ---- fentes ---- */
const HALT={main:(s,a)=>pend(s,a),props:(t,K)=>[...halt(K,1),...halt(K,-1)]},BARRE={main:surBarre(),props:(t,K)=>barre(K.pt(2,TRAP))};
const chaiseA=(p,d)=>chaise(.49,0).map(o=>({...o,p:os(p,Q.rot(qy(d),o.p)),q:qy(d)}));
const CF={yaw:.95,pitch:.11,dist:6,to:[0,.86,.08],sh:[0,.08]},FZ=.56,RZ=-.255;   // cheville avant, pointe arrière
/** un grand pas (avant, ou arrière si arr), la jambe gauche devant */
const fente=({arr,main,props=()=>[],cam={}})=>({main:['quads','glutes'],sec:['hams','adds'],cam:{...CF,...cam},time:[2.0,.2,1.8,.45],
 at:t=>{const o=arr?{pelvis:[0,cle(t,[0,.945],[.22,.93],[.50,.80],[.66,.70],[1,.53]),cle(t,[0,FZ],[.6,.26],[1,.20])],rot:qx(cle(t,[0,1],[1,7]))}:{pelvis:[0,cle(t,[0,.945],[.42,.83],[1,.53]),cle(t,[0,-.42],[.58,.13],[1,.20])],rot:qx(cle(t,[0,1],[1,6]))};
  return{...o,spine:[0,1],head:L(0,-5,t),hand:(s,a)=>main(s,a,t),foot:s=>{const st=[s*.10,.087,arr?FZ:-.42];if(arr?s>0:s<0)return arr?{p:st,yaw:5}:bout(s,[s*.107,.002,RZ],cle(t,[.12,0],[1,60]),2);
   const k=cle(t,[.01,0],[arr?.66:.60,1]);if(!arr)return{p:[s*.10,.087+.11*Math.sin(Math.PI*k),L(-.42,FZ,k)],yaw:5,pitch:14*Math.sin(2*Math.PI*k)};
   const f=mel({p:st,yaw:2,pitch:0},bout(s,[s*.107,.002,RZ],L(38,60,ss(.55,1,t)),2),k);f.p[1]+=.07*Math.sin(Math.PI*k);return f}}},props});
/** fentes marchées : deux pas par cycle, la caméra suit ; des repères au sol défilent */
const PAS=1;const marche=({main,props=()=>[]})=>({main:['quads','glutes'],sec:['hams','adds'],cyc:1,cam:{...CF,to:[0,.86,.10],yaw:1.02},time:[4.6,0,0,0],
 at:t=>{const w=lin(t)*2,g=w%2<1?1:-1,v=w%1,d=PAS*v,y=cle(v,[.06,.53],[.46,.865],[.97,.53]),z=cle(v,[.04,.20],[.60,.20+.80*PAS],[.97,.20+PAS]);
  return{pelvis:[0,y,z-d],rot:qx(cle(v,[0,6],[.5,3],[1,6])),spine:[0,1],head:-5,hand:(s,a)=>main(s,a,0),foot:s=>{if(s===g){const f=bout(s,[s*.107,.002,FZ+.165],cle(v,[.55,0],[1,60]),L(5,2,v));f.p[2]-=d;return f}
   const k=cle(v,[.10,0],[.82,1]),f=mel(bout(s,[s*.107,.002,FZ+.165-PAS],60,2),{p:[s*.10,.087,FZ+PAS],yaw:5,pitch:0},k);f.p[1]+=.10*Math.sin(Math.PI*k);f.p[2]-=d;f.pitch-=22*Math.sin(Math.PI*k)*k;return f}}},
 props:(t,K)=>{const w=lin(t)*2*PAS;return[...props(t,K),box([0,.003,.10],.36,.003,1.25,.002,'tapis'),...[0,1,2,3,4].map(i=>{const z=((i*.5-w)%2.5+2.5)%2.5-1.25,f=ss(1.25,1.0,Math.abs(z));return tube([-.36*f,.0065,z+.10],[.36*f+1e-3,.0065,z+.10],.006,'cadre')})]}});
/** pieds fixes, descente à la verticale (fente scindée, ou bulgare si bulg = hauteur du support) */
const scinde=({bulg,smith:sm=!bulg,fz=.30,rz,main=surBarre(),props,cam,bas=.545})=>({main:['quads','glutes'],sec:['hams','adds'],cam:{pitch:.11,...cam},time:[1.6,.25,1.2,.4],
 at:t=>{const o={pelvis:[0,L(bulg?.878:.85,bas,t),L(.02,-.02,t)],rot:qx(sm?L(3,8,t):L(6,14,t)),spine:[0,2],head:L(-3,-9,t)};if(sm)o.pelvis[2]+=-.10-buste(o,TRAP)[2];
  o.hand=(s,a)=>main(s,a,t);o.foot=s=>s>0?{p:[.10,.087,fz],yaw:5,pole:[.10,0,1]}:bulg?{p:[-.10,bulg+L(.105,.082,t),-.46],yaw:0,pitch:L(146,164,t),pole:[-.05,-.6,1]}:bout(s,[s*.107,.002,rz],L(38,58,t),2);return o},
 props:(t,K)=>{const p=K.pt(2,TRAP);return[...(sm?smith(p[1],p[2]):[]),...(props?props(t,K):[]),...(bulg===.42?[box([0,.385,-.62],.30,.035,.14,.03,'cuir'),...[-1,1].flatMap(s=>[box([s*.22,.175,-.62],.022,.175,.03),box([s*.22,.015,-.62],.03,.015,.17)])]:[])]}});
/** pas de côté vers sa gauche */
const cote=({main,props=()=>[]})=>({main:['quads','adds'],sec:['glutes','abd'],cam:{yaw:.22,pitch:.11,dist:6.2,to:[.36,.84,0],sh:[.36,0]},time:[1.8,.3,1.7,.4],
 at:t=>({pelvis:[cle(t,[0,0],[.5,.36],[1,.60]),cle(t,[0,.945],[.4,.87],[1,.605]),cle(t,[0,0],[.3,-.02],[1,-.20])],rot:qx(cle(t,[.1,2],[1,30])),spine:[0,3],head:L(0,-22,t),hand:(s,a)=>main(s,a,t),
  foot:s=>{const k=cle(t,[.03,0],[.5,1]);return s>0?{p:[L(.08,.80,k),.087+.08*Math.sin(Math.PI*k),0],yaw:6,pole:[.18,0,1]}:{p:[-.08,.087,0],yaw:4,pole:[0,0,1]}}}),props});
/** monter sur une marche, pied gauche déjà posé */
const marcheHaut=({h,main,props=()=>[]})=>({main:['quads','glutes'],sec:['hams','calves'],cam:{yaw:1.0,pitch:.10,dist:6.5,to:[0,1.0,-.08],sh:[0,-.05]},time:[1.5,.35,1.7,.4],
 at:t=>({pelvis:[0,cle(t,[0,.94],[.18,.925],[.92,h+.945],[1,h+.945]),cle(t,[0,-.27],[.28,-.10],[.9,.10],[1,.10])],rot:qx(cle(t,[0,6],[.25,20],[.95,1])),spine:[0,1],head:cle(t,[0,-3],[.25,-12],[1,0]),hand:(s,a)=>main(s,a,t),
  foot:s=>{if(s>0)return{p:[.10,h+.087,.10],yaw:5,pole:[.10,0,1]};const f={p:cle(t,[.12,[-.10,.087,-.28]],[.24,[-.10,.15,-.27]],[.52,[-.10,h*.8+.14,-.30]],[.80,[-.10,h+.18,-.02]],[1,[-.10,h+.087,.10]]),yaw:5,pitch:cle(t,[.05,0],[.24,34],[.55,30],[.95,0])};if(t<.24)f.p=os(f.p,[0,.035*ss(.05,.2,t)*0,0]);return f}}),
 props:(t,K)=>[...props(t,K),caisse(h,.13,.27,.22)]});
/* ---- appuis, chaise, sol ---- */
const montant=(x,z,h=1.75)=>[tube([x,.03,z],[x,h,z],.018,'metal'),box([x,.015,z],.13,.015,.13,.01),box([x,h,z],.022,.012,.022,.008,'noir')];
/** mains à plat sur les cuisses, à la fraction f entre hanche et genou */
const surCuisse=(o,f=.6)=>s=>{const{h,k}=jambe(o,s),d=nor(V.sub(k,h)),n=nor(V.cross(d,X));return paume(s,os(LV(h,k,f),V.mul(n,.083)),d,V.mul(n,-1),[s*.7,0,-1])};
/** burpee, vu à l'envers au retour ; saut : le départ est le sommet du saut */
const burpee=saut=>({main:['quads','pecs'],sec:['delts','tri','abs','glutes'],cam:{yaw:1.15,pitch:.10,dist:saut?7.5:7,to:[0,saut?1.0:.88,-.14],sh:[0,-.2]},time:saut?[1.9,.25,1.9,0]:[2.6,.4,2.6,.45],
 at:t=>{const u=lin(t),d=saut?.22:.04,k=[.42,.62],vol=saut?Math.max(0,1-(u/.12)**2)*.24:0,P=(...K)=>cle(u,...K),x0=Math.min(.05,Math.max(0,u-.12)),y=vol+(saut&&u<.22?.955-4*x0+42*x0*x0:P([d,saut?.90:.945],[k[0],.475],[.60,.475],[.80,.475])),planche=saut?P([.46,0],[.66,1]):0;
  const o={pelvis:[0,y,P([d,0],[k[0],-.13],[saut?.66:.82,-.055])],rot:qx(P([d,saut?8:1],[k[0],66],[saut?.66:.82,73])),spine:[P([d,0],[k[0],10],[saut?.66:.82,0]),P([d,1],[k[0],9],[saut?.66:.82,1])],head:P([d,-2],[k[0],-28],[.8,-14]),
   hand:(s,a)=>{const S=a.pt(2,[s*.19,1.452,-.016]),sol=paume(s,[s*.205,.004,.43],[s*.08,0,1],[0,-1,0],[s*.55,.2,-1]),haut0=saut?{g:os(S,[s*.03,.56,.10]),dir:nor([0,1,.12]),ax:[-s*.2,.1,-1],open:true,pole:[s,0,.3]}:devant(s,a,4),mi=devant(s,a,60,0,.60),q=P([saut?0:.04,0],[.24,1]),m=P([.22,0],[k[0]-.02,1]);
    let h=mel(haut0,saut?devant(s,a,75,0,.58):mi,q);h=mel(h,sol,m);const v=V.sub(h.g,S),n=V.len(v);if(n>.60&&m<1)h.g=os(S,V.mul(v,L(.60,n,m**8)/n));return{...h,open:true}},
   foot:s=>{const x=s*.115,acc=bout(s,[x+s*.007,.002,.165],saut?P([.12,32],[.20,0],[.24,0],[k[0],24]):P([.20,0],[k[0],24]),6),pl=bout(s,[s*.107,.002,-.80],62,0),pole=[s*.22,.0,1];let m=planche,l=.09;if(!saut){m=s>0?P([.44,0],[.62,1]):P([.64,0],[.82,1]);l=.06}const f=mel(acc,pl,m);f.p[1]+=l*Math.sin(Math.PI*m)+vol*1.1;return{...f,pole}}},g=P([.22,0],[k[0]-.02,1]);if(g){const S=buste(o,[0,1.452,-.016]);o.pelvis=os(o.pelvis,V.mul(V.sub([0,.602,.418],S),g))}return o},props:()=>[tapis(-.12,1.05,.36)].map(o=>({...o,p:[0,-.004,-.12]}))});
/* ---- presse inclinée : d = sens de poussée, n = vers le haut de la plateforme ---- */
const PD=[0,Math.SQRT1_2,Math.SQRT1_2],PN=[0,Math.SQRT1_2,-Math.SQRT1_2],PR=qx(-135),PP=[0,.47,-.38],PQ=qx(-52),PH=os(PP,Q.rot(PQ,[0,-.02,0]));
/** appui de l'avant du pied sur une arête : O = sous le gros orteil (plan R), x = écart, pitch<0 talon sous l'appui */
const avant=(s,O,x,pitch,R=ID,yaw=4)=>{const y=qy(s*yaw),q=Q.mul(y,qx(pitch)),d=pitch<0?V.sub([s*x,.002,0],Q.rot(q,[s*.007,-.085,.10])):V.sub(os([s*x,.002,0],Q.rot(y,[-s*.0035,.018,-.011])),Q.rot(q,[s*.0035,-.065,.089]));return{p:os(O,Q.rot(R,d)),yaw,pitch,rot:R,toe:Math.max(0,pitch)}};
const presse=({une,mol})=>{const ou=t=>{if(!mol)return{S:L(.565,.822,t)+.087,F:s=>({p:os(PH,os([s*(une?.09:.13)-0,0,0],V.mul(PD,L(.565,.822,t)))),yaw:8,rot:PR,pole:os(PN,[s*.18,0,0])})};
  const a=L(-14,44,t),A=S=>avant(1,os(PH,os(V.mul(PD,S),V.mul(PN,.10))),.11,a,PR).p;let S=.9;for(let i=0;i<8;i++)S+=.832-V.len(V.sub(A(S),os(PH,[.095,0,0])));return{S,F:s=>({...avant(s,os(PH,os(V.mul(PD,S),V.mul(PN,.10))),.11,a,PR),pole:PN})}};
 return{main:mol?['calves']:['quads','glutes'],sec:mol?[]:['adds','hams'],cam:{yaw:1.12,pitch:.10,dist:7,to:[0,.74,-.12],sh:[0,-.1]},time:mol?TM:[1.4,.25,1.8,.4],
 at:t=>{const{F}=ou(t);return{pelvis:PP,rot:PQ,spine:[1,2],head:10,hand:s=>({g:[s*.275,.47,-.22],ax:[0,.35,1],pole:[s*.7,0,-1]}),foot:s=>une&&s<0?{p:[-.17,.087,.05],yaw:8,pole:[-.1,1,.3]}:F(s)}},
 props:t=>{const{S}=ou(t),P=(x,a,b)=>os(PP,Q.rot(PQ,[x,a,b])),R=(x,d,n)=>os(PH,os([x,0,0],os(V.mul(PD,d),V.mul(PN,n)))),c=mol?.27:.05;return[box(P(0,.37,-.158),.17,.46,.035,.03,'cuir',PQ),box(P(0,-.157,-.02),.18,.032,.11,.03,'cuir',PQ),box([0,.17,-.62],.03,.17,.03,.01),box([0,.13,-.32],.03,.13,.03,.01),tube([0,.27,-.32],P(0,.45,-.20),.022),
  box(R(0,S+.022,c),.285,.022,.20,.014,'cadre',PR),box(R(0,S+.075,-.06),.33,.03,.05,.012,'noir',PR),box(R(0,S+.06,c/2),.10,.03,.16,.012,'noir',PR),
  ...[-1,1].flatMap(s=>[tube(R(s*.33,.34,-.12),R(s*.33,1.38,-.12),.018,'metal'),tube(R(s*.33,S+.17,-.20),R(s*.49,S+.17,-.20),.016,'metal'),box(R(s*.33,S+.12,-.13),.022,.09,.07,.01,'noir',PR),disque(R(s*.39,S+.17,-.20)),disque(R(s*.425,S+.17,-.20),undefined,'vif'),box([s*.33,R(0,1.36,-.12)[1]/2,R(0,1.36,-.12)[2]],.028,R(0,1.36,-.12)[1]/2,.03,.01),box([s*.33,R(0,.36,-.12)[1]/2,R(0,.36,-.12)[2]],.028,R(0,.36,-.12)[1]/2,.03,.01),box([s*.33,.02,(R(0,1.36,-.12)[2]-.68)/2],.03,.02,(R(0,1.36,-.12)[2]+.68)/2,.01),tube([s*.275,.47-.02,-.28],[s*.275,.47+.035,-.13],.014,'noir'),tube([s*.275,.455,-.27],[s*.17,.36,-.34],.013)]),box([0,.02,-.68],.33,.02,.035,.01),box([0,.02,R(0,1.36,-.12)[2]],.33,.02,.035,.01),tube(R(-.33,1.36,-.12),R(.33,1.36,-.12),.02)]}}};
/** leg extension : l'axe de la machine est en face du genou */
const LP=[0,.665,-.06],LQ=qx(-8),LH=os(LP,Q.rot(LQ,[0,-.02,0]));
const legext=une=>({main:['quads'],sec:[],cam:{yaw:1.0,pitch:.11,dist:6.6,to:[0,.74,.02],sh:[0,0]},time:[1.2,.6,1.8,.35],
 at:t=>({pelvis:LP,rot:LQ,spine:[1,2],head:3,hand:s=>({g:[s*.255,.585,.03],ax:[0,.1,1],pole:[s*.6,0,-1]}),foot:s=>{const b=une&&s<0?-6:L(-6,83,t);return{p:[s*.105,LH[1]-.414*Math.cos(b*rad),LH[2]+.429+.414*Math.sin(b*rad)],yaw:2,pitch:-b*.97,pole:[0,1,.35]}}}),
 props:t=>{const b=L(-6,83,t)*rad,k=[0,LH[1],LH[2]+.425],d=[0,-Math.cos(b),Math.sin(b)],f=[0,Math.sin(b),Math.cos(b)],r=os(k,os(V.mul(d,.335),V.mul(f,.090))),a=os(k,V.mul(d,.335));return[box([0,.519,.100],.20,.036,.205,.03,'cuir'),box(os(LP,Q.rot(LQ,[0,.33,-.158])),.17,.36,.035,.03,'cuir',LQ),box([0,.25,.02],.035,.24,.05,.01),box([0,.42,-.20],.03,.03,.24,.01),
  tube([une?.01:-.20,r[1],r[2]],[.21,r[1],r[2]],.045,'noir'),tube([.27,k[1],k[2]],[.27,a[1],a[2]],.018),tube([.27,a[1],a[2]],[.27,r[1],r[2]],.015),tube([.20,r[1],r[2]],[.27,r[1],r[2]],.015),{...poulie([.27,k[1],k[2]],.055)},tube([.20,.50,.10],[.27,k[1]-.0,k[2]],.018),
  ...[-1,1].flatMap(s=>[tube([s*.255,.585,-.06],[s*.255,.585,.11],.014,'noir'),tube([s*.255,.585,-.05],[s*.19,.52,-.05],.012)]),box([0,.02,.06],.27,.02,.035,.01),box([0,.02,-.25],.03,.02,.42,.01),...colonne(0,-.62,.40,[0,1],t*.20,1.45)]}});
/* ---- mollets ---- */
const TM=[1.1,.6,1.6,.35],APPUI={main:(s,a)=>s>0?pend(s,a):{g:[-.14,1.36,.49],ax:Y,pole:[-.6,-1,-.2]}},MUR=(M=0)=>({main:(s,a)=>s>0?devant(s,a,3):paume(s,[-.20,1.40+M,.478],[0,1,0],[0,0,1],[-.6,-1,0]),props:()=>[mur(.50)]});
/** debout : m = hauteur de la marche (0 = au sol), une = jambe gauche seule */
const debout=({m,une,smith:sm,main,props,cam={}})=>({main:['calves'],sec:[],cam:{yaw:2.2,pitch:.09,dist:6.1,to:[0,.94+m*.4,.05],sh:[0,.05],...cam},time:TM,
 at:t=>{const a=L(m?-14:0,m?46:42,t),O=[0,m,.03],x=une?.075:.11,F=s=>une&&s<0?{p:[-.115,m+.235,-.17],yaw:3,pitch:32,pole:[-.05,0,1]}:{...avant(s,O,x,a),pole:[s*.03,0,1]},A=F(1).p,z=L(-.035,0,t),o={pelvis:bassin(ID,haut(A,z,.835),z,une?.035:0),rot:ID,spine:[0,0],head:0,hand:(s,b)=>main(s,b,t),foot:F};if(sm){const d=-.10-buste(o,TRAP)[2];o.pelvis=[0,haut(A,z,.835)+.02,z]}return o},
 props:(t,K,R)=>[...(m?[box([0,m/2,.17],.28,m/2,.19,.015,m>.1&&m<.16?'bois':'noir')]:[]),...props(t,K,R)]});
const coussin=o=>{const{h,k}=jambe(o,1),d=nor(V.sub(k,h));return os([0,k[1],k[2]],os(V.mul(d,-.055),V.mul(nor(V.cross(d,X)),.120)))};
const surGenou=(o,s)=>{const{h,k}=jambe(o,s),d=nor(V.sub(k,h)),p=os(LV(h,k,.83),V.mul(nor(V.cross(d,X)),.128));return[s*Math.max(.132,Math.abs(p[0])+.008),p[1],p[2]]};
const assis=({m,sy=.45,x=.11,main,props})=>({main:['calves'],sec:[],cam:{yaw:1.32,pitch:.09,dist:5.8,to:[0,.68,.24],sh:[0,.2]},time:TM,
 at:t=>{const o={pelvis:[0,sy+.102,0],rot:qx(0),spine:[1,2],head:-2,foot:s=>({...avant(s,[0,m,.525],x,L(m?-14:0,46,t)),pole:[s*.03,1,.8]})};o.hand=main(o);return o},props:(t,K,R)=>[...(m>.06?[box([0,m/2,.63],.24,m/2,.13,.012,'noir')]:[]),...props(t,K,R)]});
export const EX={
 'Squat barre':sq({}),
 'Front squat':sq({r0:2,r1:17,y1:.465,z1:-.185,sp:[[-2,1],[2,3]],hd:[-1,-16],w:.17,yaw:22,cam:{yaw:.80},main:(s,a)=>{const o=a.pt(2,[0,0,0]),r=v=>V.sub(a.pt(2,v),o);return{g:a.pt(2,[s*.305,1.480,.090]),ax:[-s,0,0],dir:r([-s*.12,.72,-.55]),pole:r([s*.35,-.25,1])}},props:(t,K)=>barre(K.pt(2,[0,1.480,.090])),sec:['back','adds']}),
 'Goblet squat':sq({w:.20,yaw:28,r0:1,r1:19,y1:.435,z1:-.185,sp:[[-2,1],[1,3]],hd:[0,-16],pole:.62,cam:{yaw:.62,dist:5.6},main:(s,a)=>goblet(s,a),props:(t,K)=>gobH(K)}),
 'Goblet squat kettlebell':sq({w:.19,yaw:26,r0:1,r1:19,y1:.435,z1:-.185,sp:[[-2,1],[1,3]],hd:[0,-16],pole:.58,cam:{yaw:.62,dist:5.6},main:(s,a)=>{const o=a.pt(2,[0,0,0]),r=v=>V.sub(a.pt(2,v),o);return{g:a.pt(2,[s*.064,1.335,.205]),ax:r([s*.1,1,0]),dir:r([-s*.55,.35,.75]),pole:r([s*.5,-1,-.1])}},props:(t,K)=>kettle(K.pt(2,[0,1.375,.205]),K.q[2])}),
 'Goblet squat talons surélevés':sq({w:.125,yaw:12,r0:1,r1:11,y0:.965,y1:.455,z1:-.115,z0:.02,sp:[[-2,1],[1,3]],hd:[0,-9],pole:.34,cam:{yaw:.85,dist:5.6},m:['quads'],sec:['glutes','adds'],pied:s=>({...bout(s,[s*.142,.002,.145],10,12),pole:[s*.34,0,1]}),main:(s,a)=>goblet(s,a),props:(t,K)=>[...gobH(K),...[-1,1].map(s=>({k:'ps',p:[s*.128,.014,-.085],q:qz(90),s:[.85,.50,.50],c:'noir'}))]}),
 'Squat haltères':sq({cam:{dist:5.6},r1:30,y1:.485,z1:-.215,main:(s,a,t)=>pend(s,a,L(.075,.115,t),L(.01,-.02,t)),props:(t,K)=>[...halt(K,1),...halt(K,-1)]}),
 'Squat poids du corps':sq({cam:{yaw:.9,dist:5.6},r1:33,y1:.485,z1:-.235,main:(s,a,t)=>devant(s,a,L(6,86,t)),props:()=>[]}),
 'Box squat barre':sq({y1:.567,z1:-.345,r1:36,w:.20,yaw:22,pole:.55,time:[1.8,.6,1.2,.5],m:['quads','glutes'],sec:['hams','adds'],cam:{yaw:.95,to:[0,.86,-.08],sh:[0,-.1]},props:(t,K)=>[...barre(K.pt(2,TRAP)),box([0,.43,-.44],.23,.03,.20,.025,'cuir'),box([0,.20,-.44],.19,.20,.16,.02,'bois')]}),
 'Squat à la Smith machine':sq({r0:1,r1:22,y1:.48,bz:-.03,fz:.09,w:.165,yaw:16,sp:[[0,1],[0,3]],hd:[-1,-17],cam:CS,props:(t,K)=>{const p=K.pt(2,TRAP);return smith(p[1],p[2])}}),
 'Belt squat':sq({sol:.16,r0:3,r1:20,y1:.50,z1:-.20,sp:[[-1,1],[0,2]],hd:[-1,-14],w:.20,yaw:16,pole:.42,cam:{yaw:.98,dist:7,to:[0,.96,.22],sh:[0,.2]},main:s=>({g:[s*.20,1.17,.40],ax:[-s,0,0],pole:[s*.7,-1,-.2]}),
  props:(t,K,R)=>{const b=K.pt(0,[0,.965,.135]);return[anneau(K),cable(b,[0,.13,.02]),tube([0,.10,.02],[0,.10,.66],.0035,'noir'),{...poulie([0,.10,.02],.035)},...[-1,1].flatMap(s=>[box([s*.24,.08,0],.19,.08,.27,.012),box([s*.24,.163,0],.165,.004,.24,.003,'noir'),tube([s*.20,1.17,.42],[s*.20,1.17,.74],.014,'cadre')]),tube([-.30,1.17,.40],[.30,1.17,.40],.0145,'noir'),tube([-.20,1.17,.74],[.20,1.17,.74],.018),...colonne(0,.78,.10,[0,-1],(R.pelvis[1]-.66)*.62,1.55)]}}),
 'Hack squat machine':{main:['quads'],sec:['glutes','adds'],cam:CH,time:[1.6,.3,1.2,.4],at:t=>{const p=hackPelvis(L(.785,.46,t),.21),P=reperes(p,HQ);return{pelvis:p,rot:HQ,spine:[0,0],head:2,hand:surChariot(P),foot:s=>({p:os(os(HC,[s*.15,0,0]),V.mul(HU,.087)),yaw:10,rot:HQ,pole:Q.rot(HQ,[s*.22,0,1])})}},props:(t,K,R)=>hackBati(R.pelvis)},
 'Pendulum squat':{main:['quads'],sec:['glutes','adds'],cam:{...CH,to:[0,.84,-.55],dist:7.1,sh:[0,-.5]},time:[1.7,.3,1.3,.4],at:t=>{const{p,q}=pendule(t),P=reperes(p,q);return{pelvis:p,rot:q,spine:[0,0],head:2,hand:surChariot(P),foot:s=>({p:os([s*.14,.20,.13],Q.rot(qx(-16),[0,.087,0])),yaw:8,rot:qx(-16),pole:[s*.2,.2,1]})}},
  props:t=>{const{p,q,c}=pendule(t),P=reperes(p,q),A=(x,l,e=0)=>os(c,Q.rot(qx(L(0,27,t)),[x,.06*l+e,l]));return[...chariot(P,p,q),...[-1,1].flatMap(s=>[tube(A(s*.24,0),P(s*.24,.20,-.215),.022),tube(A(s*.24,0),A(s*.24,-.42),.022),tube(P(s*.09,.20,-.215),P(s*.24,.20,-.215),.02),box([s*.33,.42,c[2]],.028,.42,.05,.012),box([s*.33,.02,-.62],.03,.02,.95,.012),tube(A(s*.24,-.36),A(s*.44,-.36),.016,'metal'),disque(A(s*.38,-.36)),disque(A(s*.415,-.36),undefined,'vif')]),tube([-.36,c[1],c[2]],[.36,c[1],c[2]],.024,'metal'),tube(A(-.24,-.40),A(.24,-.40),.02),box([0,.02,-1.5],.33,.02,.035,.01),box(os([0,.20,.19],Q.rot(qx(-16),[0,-.022,0])),.28,.022,.20,.012,'cadre',qx(-16)),box([0,.09,.20],.24,.07,.05,.01),box([0,.02,.25],.33,.02,.035,.01)]}},
/* fentes */
 'Fentes haltères':fente({...HALT}),
 'Fentes barre':fente({...BARRE,cam:{dist:6.5}}),
 'Fentes arrière avec appui':fente({arr:1,cam:{yaw:.95,to:[0,.86,.24],sh:[0,.2]},main:(s,a,t)=>s>0?taille(s,a):paume(s,[-.40,.905,.47],[-1,0,.35],[0,-1,0],[-.5,-.3,-1]),props:()=>chaiseA([-.63,0,.44],-90)}),
 'Fentes marchées (poids du corps)':marche({main:taille}),
 'Fentes marchées haltères':marche({...HALT}),
 'Fentes à la Smith machine':scinde({fz:.37,rz:-.35,cam:{...CS,yaw:.98},bas:.53}),
 'Fentes bulgares':scinde({bulg:.42,...HALT,cam:{yaw:1.0,dist:6,to:[0,.86,-.10],sh:[0,-.1]}}),
 'Squat bulgare (poids du corps)':scinde({bulg:.45,main:taille,props:()=>chaise(.45,-.62),cam:{yaw:1.0,dist:6,to:[0,.86,-.10],sh:[0,-.1]}}),
 'Squat bulgare à la Smith machine':scinde({bulg:.42,smith:1,cam:{...CS,yaw:.98}}),
 'Fentes latérales (poids du corps)':cote({main:(s,a,t)=>{const o=a.pt(2,[0,0,0]);return{g:a.pt(2,[s*.035,1.27,L(.24,.27,t)]),ax:V.sub(a.pt(2,[0,1,.2]),o),dir:V.sub(a.pt(2,[-s,.25,.55]),o),pole:[s,-.8,0]}}}),
 'Fentes latérales haltère':cote({main:(s,a)=>goblet(s,a),props:(t,K)=>gobH(K)}),
 'Fentes sautées':{main:['quads','glutes'],sec:['calves','hams'],cam:{yaw:1.0,pitch:.10,dist:6.2,to:[0,.92,-.03],sh:[0,0]},time:[1.15,.12,1.15,.12],at:t=>{const u=lin(t),v=cle(u,[.30,0],[.66,1]),k0=u<.48?Math.max(0,u-.04)/.26:(1-u)<.04?0:(.96-u)/.30,y=k0<1?.545+.265*k0*k0:.81+.24*(1-((u-.48)/.18)**2);
   const av=s=>({p:[s*.10,.087,.36],yaw:4,pitch:0}),ar=s=>bout(s,[s*.10,0,-.43],56,2),vol=Math.max(0,Math.sin(Math.PI*Math.min(1,Math.max(0,(u-.30)/.36))));
   return{pelvis:[0,y,0],rot:qx(cle(u,[0,8],[.45,3],[1,8])),spine:[0,1],head:-6,hand:(s,a)=>{const S=a.pt(2,[s*.19,1.452,-.016]),k=s>0?v:1-v;return{g:os(S,LV([s*.09,-.40,-.10],[-s*.02,-.17,.33],k)),ax:LV([0,.5,1],[0,1,-.2],k),pole:[s*.5,-.5,-1]}},
    foot:s=>{const k=s>0?v:1-v,f=mel(av(s),ar(s),k);f.p[1]+=vol*(.17+.05*k);f.pitch+=vol*18;return f}}},props:()=>[]},
 'Step-up haltères':marcheHaut({h:.38,...HALT}),
 'Step-up (poids du corps)':marcheHaut({h:.28,main:(s,a,t)=>{const S=a.pt(2,[s*.19,1.452,-.016]),k=s>0?L(.25,.55,t):L(.85,.1,t);return{g:os(S,LV([s*.10,-.44,-.10],[-s*.02,-.22,.33],k)),ax:LV([0,.4,1],[0,1,-.2],k),pole:[s*.5,-.5,-1]}}}),
/* sauts, appuis, chaise */
 'Squat sauté':{main:['quads','glutes'],sec:['calves','hams'],cam:{yaw:.85,pitch:.08,dist:6.6,to:[0,1.0,-.02],sh:[0,0]},time:[1.35,0,1.35,.5],at:t=>{const u=lin(t),k=Math.max(0,(u-.60)/.24),y=u<.60?cle(u,[.10,.945],[.56,.50]):k<1?.50+.465*k*k:.965+.29*(1-((1-u)/.16)**2),vol=u>.84,b=cle(u,[.08,6],[.56,-38],[.90,112]);
  return{pelvis:[0,y,cle(u,[.10,-.005],[.56,-.21],[.84,.02])],rot:qx(cle(u,[.10,3],[.56,34],[.84,2])),spine:[0,2],head:cle(u,[.10,-2],[.56,-24],[.84,-4]),hand:(s,a)=>({...devant(s,a,b,0,.60),open:false}),
   foot:s=>{const f=bout(s,[s*.142,.002,.145],cle(u,[.68,0],[.84,46]),L(16,8,u),[s*.32,0,1]);if(vol)f.p[1]=y-.965+f.p[1]+.03*ss(.84,1,u);return f}}},props:()=>[]},
 'Saut sur caisse':{main:['quads','glutes'],sec:['calves','hams'],cyc:1,cam:{yaw:1.12,pitch:.10,dist:7,to:[0,.98,.28],sh:[0,.25]},time:[5.2,0,0,0],at:t=>{const u=lin(t),H=.40,Z2=.62,k=(u-.27)/.09,q=Math.min(1,Math.max(0,(u-.20)/.07)),vol=k>0&&k<1,
   y=u<.20?cle(u,[.05,.945],[.18,.56]):k<0?.56+.385*q*q:k<1?.945+4*.21*k*(1-k)+(H+.60-.945)*k:cle(u,[.36,H+.60],[.41,H+.55],[.54,H+.945],[.62,H+.945],[.76,.90],[.92,.945]),
   z=k<0?cle(u,[.05,0],[.18,-.19],[.27,.05]):k<1?.05+(Z2-.22)*k:cle(u,[.36,Z2-.17],[.41,Z2-.19],[.54,Z2],[.62,Z2],[.76,.13],[.92,0]),b=cle(u,[.05,6],[.18,-42],[.29,95],[.42,60],[.54,6],[.62,6],[.72,22],[.90,6]);
   return{pelvis:[0,y,z],rot:qx(cle(u,[.05,2],[.18,36],[.27,8],[.36,28],[.41,32],[.54,2],[.62,2],[.72,14],[.92,2])),spine:[0,2],head:cle(u,[.05,-2],[.18,-22],[.27,-4],[.38,-10],[.54,0],[.72,8],[.92,0]),hand:(s,a)=>({...devant(s,a,b,0,.60),open:false}),
    foot:s=>{const x=s*.125,sol=[x,.087,0],top=[x,H+.087,Z2],pole=[s*.26,0,1];if(k<0){return{...bout(s,[x+s*.007,.002,.165],cle(u,[.21,0],[.27,46]),8),pole}}
     if(k<1){const f=bout(s,[x+s*.007,.002,.165],46,8);return{p:[x,L(f.p[1],top[1],ss(0,.36,k))+.13*Math.sin(Math.PI*k),L(f.p[2],Z2,ss(.08,1,k))],yaw:8,pitch:L(46,0,ss(0,.6,k)),pole}}
     const m=s>0?cle(u,[.60,0],[.76,1]):cle(u,[.77,0],[.92,1]);return{p:[x,cle(m,[0,top[1]],[.22,H+.16],[.50,H+.10],[1,.087]),cle(m,[0,Z2],[.50,.08],[1,0])],yaw:8,pitch:26*Math.sin(Math.PI*m),pole}}}},props:()=>[caisse(.40,.62,.30,.25)]},
 'Burpees':burpee(1),
 'Burpees sans saut':burpee(0),
 'Pistol squat assisté':{main:['quads','glutes'],sec:['adds','hams'],cam:{yaw:.92,pitch:.10,dist:6,to:[0,.88,.12],sh:[0,.1]},time:[1.9,.3,1.6,.45],at:t=>({pelvis:[L(.03,.045,t),L(.94,.41,t),L(-.01,-.21,t)],rot:qx(L(2,26,t)),spine:[L(0,6,t),L(0,8,t)],head:L(0,-26,t),hand:(s,a)=>s<0?{g:[-.40,1.10,.40],ax:Y,pole:[-.5,-1,-.4]}:devant(s,a,L(20,88,t)),
   foot:s=>s>0?{p:[.085,.087,-.01],yaw:8,pole:[.16,0,1]}:{p:[-.10,cle(t,[0,.17],[1,.30]),cle(t,[0,.24],[.6,.60],[1,.585])],yaw:2,pitch:L(-8,-16,t),pole:[-.05,1,.5]}}),props:()=>montant(-.40,.40)},
 'Sissy squat':{main:['quads'],sec:['abs'],cam:{yaw:1.12,pitch:.08,dist:6,to:[0,.90,0],sh:[0,0]},time:[1.8,.25,1.5,.45],at:t=>{const a=L(0,50,t),b=L(0,40,t),F=s=>bout(s,[s*.107,.002,.165],L(9,44,t),4,[0,.1,1]),A=F(1).p,q=qx(-b),k=[A[1]+.413*Math.cos(a*rad),A[2]+.413*Math.sin(a*rad)],p=bassin(q,k[0]+.428*Math.cos(b*rad),k[1]-.428*Math.sin(b*rad));
   return{pelvis:p,rot:q,spine:[1,1],head:L(0,12,t),hand:(s,a)=>s<0?{g:[-.40,1.12,.26],ax:Y,pole:[-.5,-1,-.4]}:taille(s,a),foot:F}},props:()=>montant(-.40,.26)},
 'Squat sur chaise (assis-debout)':{main:['quads','glutes'],sec:['hams'],cam:{yaw:.98,pitch:.10,dist:6.1,to:[0,.86,.10],sh:[0,.1]},time:[1.5,.35,1.8,.5],at:t=>({pelvis:[0,cle(t,[.10,.552],[1,.945]),cle(t,[0,.06],[.35,.22],[1,.40])],rot:qx(cle(t,[0,2],[.32,38],[1,2])),spine:[1,2],head:cle(t,[0,0],[.32,-20],[1,0]),
   hand:(s,a)=>{const o=a.pt(2,[0,0,0]),r=v=>V.sub(a.pt(2,v),o);return paume(s,a.pt(2,[-s*.105,1.375,s>0?.135:.100]),r([-s,.42,-.12]),r([0,0,-1]),r([s*.55,-1,.45]))},foot:s=>({p:[s*.11,.087,.40],yaw:7,pole:[s*.12,0,1]})}),props:()=>[...chaise(.45,0),mur(-.245,.55,.82)]},
 'Chaise contre un mur (secondes)':{main:['quads'],sec:['glutes'],cam:{yaw:1.0,pitch:.10,dist:5.8,to:[0,.74,.12],sh:[0,.1]},time:[1.8,.2,1.8,.2],at:t=>{const o={pelvis:[0,.520,0],rot:qx(0),spine:[0,L(0,-1.2,t)],head:L(0,1,t),foot:s=>({p:[s*.11,.087,.432],yaw:5,pole:[s*.05,1,1]})};o.hand=surCuisse(o,.58);return o},props:()=>[mur(-.140,.55,.82)]},
 'Extension de genou assis':{main:['quads'],sec:[],cam:{yaw:1.0,pitch:.10,dist:5.8,to:[0,.72,.18],sh:[0,.15]},time:[1.3,.9,1.5,.5],at:t=>{const b=L(-8,84,t);return{pelvis:[0,.552,0],rot:qx(0),spine:[0,1],head:0,hand:s=>({g:[s*.222,.437,.02],ax:[s*.1,0,1],pole:[s*.5,0,-1]}),
   foot:s=>s>0?{p:[.105,.525-.414*Math.cos(b*rad)+.0,.428+.414*Math.sin(b*rad)],yaw:2,pitch:-b*.98-8*t,pole:[0,1,.3]}:{p:[-.11,.087,.40],yaw:5,pole:[-.05,1,1]}}},props:()=>[...chaise(.45,0),mur(-.245,.55,.82)]},
/* presses, leg extension */
 'Presse à cuisses':presse({}),
 'Presse à cuisses une jambe':presse({une:1}),
 'Mollets à la presse':presse({mol:1}),
 'Presse à cuisses horizontale':{main:['quads','glutes'],sec:['adds','hams'],cam:{yaw:1.05,pitch:.12,dist:6.9,to:[0,.70,.02],sh:[0,0]},time:[1.3,.25,1.7,.4],at:t=>({pelvis:[0,.63,-.22],rot:qx(-20),spine:[1,2],head:6,hand:s=>({g:[s*.265,.62,-.10],ax:[0,.25,1],pole:[s*.6,0,-1]}),foot:s=>({p:[s*.12,.655,-.222+L(.585,.822,t)],yaw:6,rot:qx(-90),pole:[s*.12,1,0]})}),
  props:t=>{const z=-.222+L(.585,.822,t)+.087,q=qx(-20);return[box([0,.494,-.13],.19,.032,.20,.03,'cuir'),box(os([0,.63,-.22],Q.rot(q,[0,.36,-.158])),.17,.40,.035,.03,'cuir',q),box([0,.25,-.15],.035,.225,.05,.01),box([0,.70,z+.022],.24,.24,.022,.014,'cadre'),box([0,.36,z+.07],.035,.30,.03,.01),box([0,.075,z+.07],.075,.045,.09,.012,'noir'),tube([-.045,.075,-.50],[-.045,.075,.98],.013,'metal'),tube([.045,.075,-.50],[.045,.075,.98],.013,'metal'),box([0,.025,.98],.26,.025,.035,.01),box([0,.025,-.15],.26,.025,.035,.01),...[-1,1].flatMap(s=>[tube([s*.265,.62,-.17],[s*.265,.62,-.02],.014,'noir'),tube([s*.265,.62,-.17],[s*.17,.50,-.17],.013)]),...colonne(0,-.88,.30,[0,1],(z-.45)*1.0,1.45),cable(sortie(0,-.88,.30),[0,.30,z+.05])]}},
 'Leg extension':legext(0),
 'Leg extension une jambe':legext(1),
/* mollets */
 'Mollets debout machine':debout({m:.16,cam:{dist:6.9,to:[0,1.03,.18],sh:[0,.15]},main:(s,a)=>surChariot((x,b,c)=>a.pt(0,[x,.95+b,c]))(s),props:(t,K,R)=>{const P=(x,b,c)=>K.pt(0,[x,.95+b,c]),l=R.pelvis[1]-1.06;return[...chariot(P,R.pelvis,ID,0),...[-1,1].map(s=>tube(P(s*.19,.62,.02),[s*.19,1.62,.70],.02)),box([0,1.62,.70],.21,.035,.03,.01),...colonne(0,.72,1.62,[0,-1],l,2.05),box([0,.03,.40],.05,.03,.30,.01)]}}),
 'Mollets debout haltères':debout({m:.14,...APPUI,props:(t,K)=>[...halt(K,1),...montant(-.14,.49)]}),
 'Mollets debout (poids du corps)':debout({m:0,...MUR()}),
 'Mollets une jambe (poids du corps)':debout({m:.14,une:1,...MUR(.12)}),
 'Mollets une jambe haltère':debout({m:.14,une:1,...APPUI,props:(t,K)=>[...halt(K,1),...montant(-.14,.49)]}),
 'Mollets à la Smith machine':debout({m:.07,smith:1,main:surBarre(),cam:{...CS,yaw:2.15},props:(t,K)=>{const p=K.pt(2,TRAP);return smith(p[1],p[2],2.12,1)}}),
 'Mollets debout barre':debout({m:.07,main:surBarre(),cam:{dist:6.4},props:(t,K)=>barre(K.pt(2,TRAP))}),
 'Mollets à la hack squat':{main:['calves'],sec:[],cam:{...CH,yaw:1.35},time:TM,at:t=>{const a=L(-14,46,t),O=os(HC,V.mul(HV,.10)),F=s=>({...avant(s,O,.12,a,HQ),pole:Q.rot(HQ,[s*.05,0,1])}),A=F(1).p,w=-.13,b=V.sub(A,HC),au=V.dot(b,HU),av=V.dot(b,HV),S=au+Math.sqrt(.832**2-(av-w)**2),p=os(HC,os(V.mul(HU,S+.02),V.mul(HV,w))),P=reperes(p,HQ);return{pelvis:p,rot:HQ,spine:[0,0],head:2,hand:surChariot(P),foot:F}},props:(t,K,R)=>hackBati(R.pelvis,.225)},
 'Mollets assis':assis({m:.10,sy:.50,main:o=>s=>{const c=coussin(o);return{g:[s*.13,c[1]+.165,c[2]+.02],ax:[-s,0,0],pole:[s*.6,-1,-.3]}},props:(t,K,R)=>{const c=coussin(R),v=[0,.40,1.02],m=LV(c,v,.52);return[...siege(.492,-.02,0),tube([-.24,c[1],c[2]],[.24,c[1],c[2]],.046,'cuir'),...[-1,1].flatMap(s=>[tube([s*.08,c[1],c[2]],[s*.13,c[1]+.165,c[2]+.02],.012),disque(os(m,[s*.10,0,0])),disque(os(m,[s*.135,0,0]),undefined,'vif')]),tube([-.19,c[1]+.165,c[2]+.02],[.19,c[1]+.165,c[2]+.02],.0145,'noir'),tube(os(c,[0,.0,.04]),v,.02),tube(os(m,[-.17,0,0]),os(m,[.17,0,0]),.014,'metal'),box([0,.20,1.02],.03,.22,.035,.01),box([0,.02,1.02],.24,.02,.035,.01),box([0,.02,.50],.03,.02,.54,.01)]}}),
 'Mollets assis haltères':assis({m:.05,x:.14,main:o=>s=>{const p=surGenou(o,s);return{g:p,ax:[-s,0,0],pole:[s*.8,-.4,-.8]}},props:(t,K,R)=>[...chaise(.45,0),cale(.545,.05),...[-1,1].flatMap(s=>haltAt(surGenou(R,s)))]}),
 'Mollets assis (poids du corps)':assis({m:0,main:o=>surCuisse(o,.50),props:()=>[...chaise(.45,0),mur(-.245,.55,.82)]}),
 'Relevés de pointes contre un mur':{main:['tib'],sec:[],cam:{yaw:1.0,pitch:.10,dist:6,to:[0,.90,.08],sh:[0,.1]},time:[1.0,.6,1.3,.4],at:t=>{const a=L(0,-27,t),A=V.sub([0,.004,.255],Q.rot(qx(a),[0,-.083,-.06]));return{pelvis:[0,haut(A,0,.838)+.02,0],rot:qx(0),spine:[0,0],head:2,hand:(s,b)=>devant(s,b,2),foot:s=>({p:V.sub([s*.11,.004,.255],Q.rot(qx(a),[0,-.083,-.06])),yaw:5,pitch:a,pole:[0,.2,1]})}},props:()=>[mur(-.140,.55,.90)]},
};
