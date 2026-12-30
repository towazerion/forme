// Échauffement : les mouvements de js/mobdata.ts, famille « avant la séance ». Nom = « mob: » + identifiant ; « :d » = le même, côté droit (en miroir). Voir CONSIGNE.md.
import{pose}from'../homme.js';
import{V,Q,ss,L,LV,qx,qy,qz,rad,mir,REST,paume,plat,box,tube,tapis,chaise}from'../outils.js';
import{EX as J}from'./jambes.js';
export const N=V.nor,SOL=.012,EP=[0,1.452,-.016],PI2=Math.PI*2,sin=Math.sin,cos=Math.cos;
export const dir=(a,b,v)=>V.sub(a.pt(b,v),a.pt(b,[0,0,0])),epaule=(s,a)=>a.pt(2,[s*.19,1.452,-.016]);
const regul=t=>{if(t<=0)return 0;if(t>=1)return 1;let a=0,b=1;for(let i=0;i<30;i++){const x=(a+b)/2;x*x*x*(x*(6*x-15)+10)<t?a=x:b=x}return(a+b)/2};
/** boucle continue : u avance de 0 à 1 à vitesse constante, départ = arrivée */
const tour=(T,f)=>({time:[T,0,0,0],at:t=>f(regul(t))});
/** aller puis retour, à vitesse constante, demi-tour en douceur : 0 → 1 → 0 (les cercles « dans les deux sens ») */
const deux=u=>{const x=u<.5?u*2:2-u*2,r=.12,v=1/(1-r);return x<r?v*x*x/(2*r):x>1-r?1-v*(1-x)*(1-x)/(2*r):v*(x-r/2)};
const cle=(t,...k)=>{if(t<=k[0][0])return k[0][1];for(let i=1;i<k.length;i++)if(t<=k[i][0]){const u=ss(k[i-1][0],k[i][0],t),a=k[i-1][1],b=k[i][1];return Array.isArray(a)?LV(a,b,u):L(a,b,u)}return k[k.length-1][1]};
export const fk=o=>pose({...o,hand:s=>({g:[s*.3,.8,0],ax:[0,0,1],pole:[0,0,-1]}),foot:s=>({p:[s*.1,.087,0]})}).pt;
export const cale=(o,b,v,T)=>({...o,pelvis:V.sub(T,fk({...o,pelvis:[0,0,0]})(b,v))});
export const pieds=(x=.115,yaw=9,z=-.02)=>s=>plat(s*x,z,yaw);
export const pend=s=>({g:[s*.268,.800,.050],ax:N([-s*.35,0,1]),pole:[s*.35,0,-1]});
export const debout=(o={})=>({pelvis:[0,.945,0],rot:qx(0),spine:[-1,1],head:0,hand:pend,foot:pieds(),...o});
export const taille=(s,a)=>paume(s,a.pt(0,[s*.158,1.03,.02]),dir(a,0,[-s*.3,-.4,.85]),dir(a,0,[-s,-.1,0]),[s,.1,-.6]);
export const murCote=(x,z=0)=>box([x,1.0,z],.02,1.0,.42,.01,'mur'),murFace=(z,h=1.0,w=.5)=>box([0,h,z],w,h,.02,.01,'mur');
export const TA=[1.4,.3,1.5,.4],tap=(z=0,l=.95,w=.34)=>()=>[tapis(z,l,w)],rien=()=>[];

/* ---- debout ---- */
const march={main:['quads'],sec:['glutes','calves'],cam:{yaw:.85,pitch:.08,dist:5.6,to:[0,.9,0],sh:[0,0]},...tour(1.7,u=>{const o=sin(PI2*u),k=s=>ss(0,1,Math.max(0,s*o));return debout({pelvis:[-o*.012,.940,0],spine:[0,1],twist:[0,o*5],
 hand:(s,a)=>{const h=(4-34*s*o)*rad+.10,S=epaule(s,a),E=V.add(S,[s*.055,-.30*cos(h),.30*sin(h)]),f=N([-s*.10,sin(h+.05),cos(h+.05)]);return{g:V.add(E,V.mul(f,.345)),dir:f,ax:[0,cos(h),-sin(h)],pole:[s*.35,-.4,-1]}},
 foot:s=>{const h=k(s);return{p:[s*.105,L(.087,.52,h),L(-.02,.36,h)+.05*sin(Math.PI*h)*0],yaw:L(7,2,h),pitch:14*sin(Math.PI*Math.min(1,h*1.3)),pole:[s*.05,.25,1]}}})}),props:rien};
const armcirc={main:['delts'],sec:['rdelt','traps'],cam:{yaw:.55,pitch:.08,dist:6,to:[0,.95,0],sh:[0,0]},...tour(11,u=>debout({hand:(s,a)=>{const k=deux(u),w=PI2*4*k,r=.07+.20*k,S=epaule(s,a),d=N([s*1,-.02+r*2*sin(w)*.9,r*2*cos(w)*.9]);return paume(s,V.add(S,V.mul(d,.62)),d,[0,-1,0],[0,-.5,-1])}})),props:rien};
const dislocate={main:['delts'],sec:['pecs','lats'],cam:{yaw:.95,pitch:.10,dist:6.2,to:[0,1.05,0],sh:[0,0]},time:[2.3,.3,2.3,.4],at:t=>debout({spine:[-1,L(1,-3,t)],hand:(s,a)=>{const g=L(-48,152,t)*rad,S=a.pt(2,[0,1.452,-.016]),x=.60,r=Math.sqrt(.605**2-(x-.19)**2);return{g:V.add(S,[s*x,r*sin(g)+.03*Math.max(0,sin(g)),r*cos(g)]),ax:[-s,0,0],pole:[s*.6,-cos(g)*.8-.2,sin(g)*.6]}}}),
 props:(t,K,R)=>{const p=R.hand(1,{pt:K.pt}).g,q=qx(-L(-48,152,t));return[box(V.add([0,p[1],p[2]],Q.rot(q,[0,-.022,0])),.67,.04,.007,.006,'bande',q)]}};
const wallslide={main:['delts','traps'],sec:['back'],cam:{yaw:-.62,pitch:.08,dist:6.6,to:[0,1.05,0],sh:[0,.1]},time:[1.9,.3,1.9,.3],at:t=>debout({spine:[0,0],head:1,foot:pieds(.13,8,.13),hand:(s,a)=>paume(s,[s*L(.47,.36,t),L(1.70,2.035,t),L(-.045,-.055,t)],[s*L(.04,.10,t),1,0],[0,0,1],[s,L(-.55,-.2,t),-.12])}),props:()=>[box([0,1.12,-.152],.62,1.12,.02,.01,'mur')]};
const shroll={main:['traps'],sec:['delts','back'],cam:{yaw:.7,pitch:.08,dist:2.7,to:[0,1.34,0],sh:[0,0]},libre:1,...tour(2.6,u=>{const w=PI2*u,up=.030*sin(w)+.012,av=cos(w);return debout({spine:[-1,1-av*1.5],hand:(s,a)=>({g:[s*.265,.800+up*1.25,.03+av*.028],ax:N([-s*.35,0,1]),pole:[s*.35,0,-1],shr:up*1.3,pro:av*1.5})})}),props:rien};
const wristcirc={main:['fore'],sec:[],cam:{yaw:.5,pitch:.12,dist:2.7,to:[0,1.24,.08],sh:[0,0]},libre:1,...tour(9,u=>{const w=PI2*3*deux(u);return debout({hand:(s,a)=>{const c=a.pt(2,[.030*cos(w),1.235+.030*sin(w),.335]);return{g:V.add(c,[s*.030,0,0]),dir:N([-s*.62+.42*cos(w),.42*sin(w)+.12,.62]),ax:N([.25*s,1,-.1]),pole:[s*.9,-1,-.1]}}})}),props:rien};
const hipcirc={main:['glutes','obl'],sec:['low','abs'],cam:{yaw:.55,pitch:.16,dist:5.6,to:[0,.9,0],sh:[0,0]},...tour(11,u=>{const w=PI2*2*deux(u),x=cos(w),z=sin(w);return debout({pelvis:[x*.105,.922,z*.09],rot:Q.mul(qz(-x*7),qx(-z*9)),spine:[z*5,z*4],side:[-x*4,-x*4],head:[0,0,0],hand:taille,foot:pieds(.20,12)})}),props:rien};
/** jambe tendue qui balance : ankle au bout de la hanche */
const legswing={main:['hams','quads'],sec:['glutes'],cam:{yaw:.95,pitch:.08,dist:6,to:[0,.95,.05],sh:[0,0]},time:[.95,.05,.95,.05],at:t=>debout({pelvis:[-.02,.950,0],rot:qx(L(9,-5,t)),spine:[L(-7,3,t),L(-2,2,t)],hand:(s,a)=>s>0?taille(s,a):paume(s,[-.558,1.24,.16],[0,.75,.66],[-1,0,0],[-.3,-1,-.4]),
 foot:(s,a)=>{if(s<0)return plat(-.10,-.02,6);const g=L(-30,54,t)*rad,h=a.pt(0,[.095,.93,0]);return{p:V.add(h,[.02,-.832*cos(g),.832*sin(g)]),yaw:4,pitch:-g/rad+L(20,6,t),pole:[0,sin(g),cos(g)]}}}),props:()=>[murCote(-.58,.10)]};
const latswing={main:['abd','adds'],sec:['glutes'],cam:{yaw:2.55,pitch:.10,dist:6,to:[0,.95,.1],sh:[0,.1]},time:[.95,.05,.95,.05],at:t=>{const g=L(-24,40,t);return debout({pelvis:[-.035,.950,.02],rot:Q.mul(qz(L(-2,3,t)),qx(3)),spine:[2,1],side:[L(-1,2,t),L(-1,1,t)],hand:(s,a)=>paume(s,[s*.22,1.32,.485],[0,1,.05],[0,0,1],[s*.6,-1,-.1]),
 foot:(s,a)=>{if(s<0)return plat(-.09,-.02,6);const h=a.pt(0,[.095,.93,0]),z=.17-.04*t;return{p:V.add(h,[Math.sqrt(.83**2-z*z)*sin(g*rad),-Math.sqrt(.83**2-z*z)*cos(g*rad),z]),yaw:3,rot:qz(g),pitch:-8,pole:[.1,0,1]}}})},props:()=>[murFace(.507)]};
const slowsq={...J['Squat poids du corps'],time:[2.9,.3,1.5,.4]};
const anklewall={main:['calves'],sec:['tib'],cam:{yaw:1.2,pitch:.08,dist:6,to:[0,.9,.1],sh:[0,.1]},time:[1.5,.4,1.4,.4],at:t=>({pelvis:[0,L(.850,.775,t),L(-.01,.165,t)],rot:qx(L(3,9,t)),spine:[1,2],head:-4,hand:(s,a)=>paume(s,[s*.20,1.30,.592],[0,1,.05],[0,0,1],[s*.55,-1,-.2]),
 foot:s=>s>0?plat(.10,.315,4,0,[.08,0,1]):{p:[-.11,L(.105,.175,t),-.40],yaw:4,pitch:L(6,34,t),toe:L(6,34,t),pole:[-.05,-.2,1]}}),props:()=>[murFace(.615)]};
/* ---- au sol ---- */
const jbSol=(z,x=.11)=>(s,a)=>({p:[s*x,SOL+.068,z],pitch:88,pole:[0,-1,.35]});
const threadn={main:['back'],sec:['obl','rdelt'],cam:{yaw:.80,pitch:.20,dist:5.2,to:[0,.38,.06],sh:[0,0]},time:[1.7,.5,1.7,.4],at:t=>{const o={pelvis:[0,.492,-.25],rot:qx(82),spine:[2,2],twist:[L(-4,14,t),L(-13,44,t)],head:[-4,L(-6,14,t),0]};return{...o,
 hand:(s,a)=>s<0?paume(-1,[-.17,SOL,.27],[.04,0,1],[0,-1,0],[-.8,.1,-.5]):paume(1,a.pt(3,[.055,1.660,-.128]),dir(a,3,[-1,.25,-.1]),dir(a,3,[-.1,-.05,1]),dir(a,2,[1,L(-.15,.15,t),L(.35,-.35,t)])),
 foot:(s,a)=>{const h=a.pt(0,[s*.095,.93,0]),k=V.add(h,[0,-.43,0]);return{p:V.add(k,[0,-.005,-.414]),pitch:161,pole:[0,-1,.02]}}}},props:tap(-.05,.85)};
/** pied dressé sur la pointe, en z */
const bout=(s,x,z,pi=80)=>({p:V.sub([s*x,SOL-.014,z],Q.rot(qx(pi),[0,-.078,.185])),pitch:pi,pole:[0,-1,.05]});
const droit=(ys,zs,o={},x=.10)=>{const ha=bout(1,x,0).p,th=Math.asin((ys-ha[1]+.012)/1.372)/rad,b=cale({rot:qx(90-th),spine:[1,-1],head:-6,...o},2,EP,[0,ys,zs]),h=fk(b)(0,[0,.93,0]),za=h[2]-Math.sqrt(.8425**2-(h[1]-ha[1])**2-(x-.095)**2);return{...b,pieds:s=>bout(s,x,za-ha[2])}};
const scappush={main:['back'],sec:['pecs','delts','abs'],cam:{yaw:1.12,pitch:.17,dist:4.9,to:[0,.30,0],sh:[0,0]},time:[1.1,.35,1.1,.35],at:t=>{const d=droit(L(.592,.530,t),.52,{spine:[L(2,-1,t),L(3,-5,t)]});return{...d,hand:(s,a)=>({...paume(s,[s*.20,SOL,.54],[s*.04,0,1],[0,-1,0],[s*.6,0,-1]),pro:L(1.3,-1.6,t),shr:0}),foot:d.pieds}},props:tap(.02,1)};
const inchworm=(()=>{const Z0=-.62,cheville=[0,.090,Z0],R=.842;
 const RS=new Map(),at=(t,brut)=>{const w=ss(.30,1,t),pli=ss(0,.30,t),al=(L(0,-7,pli)+L(0,79,w))*rad,lev=ss(.42,.95,t),py=cheville[1]+.115*lev+(R-.012*pli*(1-w))*cos(al),pz=Z0+.03*lev+R*sin(al);
  // les mains avancent à tour de rôle
  const pas=s=>{const n=5,x=Math.min(n,Math.max(0,(t-.30)/.70*n)),i=Math.floor(x),f=x-i,moi=(i+(s>0?0:1))%2===0,q=Math.min(1,i+(moi?ss(.05,.95,f):0));const fin=moi?Math.min(n,i+1):i,deb=Math.max(0,moi?i-1:i);const z=L(L(-.14,.74,deb/n),L(-.14,.74,fin/n),moi?ss(.05,.95,f):1);return{z:x<=0?-.14:x>=n?.74:z,h:x>0&&x<n&&moi?sin(Math.PI*f)*.045:0}};
  const hz=(pas(1).z+pas(-1).z)/2,cible=[0,SOL,hz],corps=r=>({pelvis:V.sub([0,py,pz],Q.rot(qx(r),[0,-.02,0])),rot:qx(r),spine:[L(L(0,18,pli),0,w),L(L(0,22,pli),0,w)],head:L(L(0,8,pli),-6,w)});
  // le buste se penche jusqu'à ce que les bras tendus touchent le sol
  const r=t<=0?0:(()=>{const n=t*240,i=Math.floor(n),A=RS.get(i),B=RS.get(i+1);if(!brut&&A!=null&&B!=null)return A+(B-A)*(n-i);if(!brut){for(const k of[i,i+1])if(!RS.has(k))RS.set(k,k<=0?0:at(Math.min(1,k/240),1));return L(RS.get(i),RS.get(i+1),n-i)}let r=0;if(pli>0){const d=m=>V.len(V.sub(fk(corps(m))(2,EP),[0,SOL,hz]))-.632;let b=150,best=9;for(let m=50;m<=150;m+=2){const x=d(m);if(x<0){b=m;break}if(x<best){best=x;b=m}}let a=b-2;for(let i=0;i<14&&best;i++){const m=(a+b)/2;d(m)>0?a=m:b=m}r=(a+b)/2;if(pli<1)r*=pli}return r})();if(brut)return r;
  const o=corps(r);return{...o,hand:(s,a)=>{const p=pas(s),sol=paume(s,[s*.20,SOL+p.h,p.z],[s*.04,0,1],[0,-1,0],[s*.6,0,-1]);if(pli>=1)return sol;const S=epaule(s,a),k=ss(.55,1,pli),bas=[S[0]+s*.03,S[1]-.61,S[2]+.05*(1-pli)];return paume(s,LV(bas,sol.g,k),N(LV([0,-1,.15],[s*.04,0,1],k)),N(LV([-s,0,0],[0,-1,-.15],k)),[s*.6,0,-1])},
   foot:s=>{const p=L(0,52,lev)*ss(.42,.95,t);const b=bout(s,.10,0,p);return{p:[s*.10,L(.087,.087+.115*lev,lev)+SOL*0,Z0+.03*lev],yaw:3,pitch:p,toe:p,pole:[0,L(0,-.2,w),1]}}}};
 return{main:['hams','abs'],sec:['delts','calves'],cam:{yaw:1.25,pitch:.12,dist:6.4,to:[0,.7,0],sh:[0,0]},time:[4.2,.4,3.6,.4],at,props:rien}})();
const lungerot={main:['quads','obl'],sec:['glutes','back'],cam:{yaw:.72,pitch:.14,dist:6,to:[0,.62,.05],sh:[0,0]},time:[1.7,.5,1.7,.4],at:t=>({pelvis:[.0,.425,-.05],rot:qx(52),spine:[13,15],twist:[L(3,14,t),L(8,52,t)],head:[-14,L(0,30,t),0],
 hand:(s,a)=>{if(s<0)return paume(-1,[-.10,SOL-.006,.46],[.05,0,1],[0,-1,0],[-.8,.1,-.6]);const S=epaule(1,a),g=L(18,176,t)*rad,d=N([sin(g)*.95,-cos(g),L(.05,.02,t)]);return paume(1,V.add(S,V.mul(d,L(.50,.638,ss(0,.5,t)))),d,N([L(-1,.1,t),0,L(-.2,1,t)]),[.3,.2,-1])},
 foot:s=>s>0?plat(.17,.40,6,0,[.12,.3,1]):{p:[-.10,.165,-.745],pitch:58,toe:58,yaw:0,pole:[-.02,-.75,.6]}}),props:rien};

/* ---- côté droit : tout en miroir ---- */
const m3=v=>v&&[-v[0],v[1],v[2]],mq=q=>q&&[q[0],-q[1],-q[2],q[3]],neg=a=>Array.isArray(a)?a.map(v=>-v):a&&-a,OP=b=>b>=4&&b<=6||b>=10&&b<=12?b+3:b>=7?b-3:b,api=a=>({pt:(b,v)=>m3(a.pt(OP(b),m3(v)))});
export const miroir=x=>({...x,cote:-(x.cote||0),cam:{...x.cam,yaw:-x.cam.yaw,to:m3(x.cam.to),sh:[-x.cam.sh[0],x.cam.sh[1]]},at:t=>{const R=x.at(t);return{...R,pelvis:m3(R.pelvis),rot:mq(R.rot),twist:neg(R.twist),side:neg(R.side),head:Array.isArray(R.head)?[R.head[0],-R.head[1],-R.head[2]]:R.head,
 hand:(s,a)=>{const h=R.hand(-s,api(a));return{...h,g:m3(h.g),ax:m3(h.ax),dir:m3(h.dir),pole:m3(h.pole)}},foot:(s,a)=>{const f=R.foot(-s,api(a));return{...f,p:m3(f.p),pole:m3(f.pole),rot:mq(f.rot)}}}},
 props:t=>{const R=x.at(t);return x.props(t,pose(R),R).map(o=>({...o,p:m3(o.p),q:mq(o.q)}))}});
const UN={march,armcirc,dislocate,wallslide,shroll,wristcirc,hipcirc,slowsq,scappush,inchworm},DEUX={threadn,legswing,latswing,lungerot,anklewall};
export const EX=Object.fromEntries([...Object.entries(UN).map(([k,x])=>['mob:'+k,x]),...Object.entries(DEUX).flatMap(([k,x])=>[['mob:'+k,x],['mob:'+k+':d',miroir(x)]])]);
