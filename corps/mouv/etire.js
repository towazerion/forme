// Étirements et mobilité de tous les jours : les mouvements de js/mobdata.ts, hors échauffement (echauf.js). s = 1 : le côté gauche est celui qu'on étire ; « :d » = en miroir.
import{V,Q,ss,L,LV,qx,qy,qz,rad,paume,poing,plat,box,chaise,caisse}from'../outils.js';
import{N,SOL,EP,dir,epaule,fk,cale,pieds,pend,debout,taille,murCote,murFace,tap,rien,miroir}from'./echauf.js';
import{EX as F}from'./fessiers.js';
const TE=[2,2.2,1.6,.5],TR=[3.6,.2,4.2,.2],sin=Math.sin,cos=Math.cos,A9=.0174533;
/** jambe donnée par ses angles de profil : a cuisse, b tibia (0 = vers +z, 90 = vers le haut) */
const os=(a,s,al,b,x=0)=>{const h=a.pt(0,[s*.095,.93,0]),k=V.add(h,[s*x/2,.43*sin(al*A9),.43*cos(al*A9)]),p=V.add(k,[s*x/2,.414*sin(b*A9),.414*cos(b*A9)]);return{h,k,p}};
const jb=(al,b,e=20,x=0)=>(s,a)=>{const{h,k,p}=os(a,s,al,b,x),po=V.sub(k,V.mix(h,p,.5));return{p,pitch:-90-b+e,pole:V.len(po)>.03?N(po):[0,cos(al*A9),-sin(al*A9)]}};
/** tibia posé au sol, dessus du pied à plat : k = genou */
const auSol=(k,x=0)=>({p:V.add(k,[x,-.005,-.414]),pitch:161,pole:[0,-1,.02]});
/** pied dont la semelle regarde de côté : up = de la semelle vers la cheville, fwd = sens des orteils */
const cote=(up,fwd)=>Q.fr([0,1,0],[0,0,1],N(up),N(V.sub(fwd,V.mul(N(up),V.dot(fwd,N(up))))));
const nuque=(s,a,o=0)=>paume(s,a.pt(3,[s*.055,1.660,-.128]),dir(a,3,[-s,.25,-.1]),dir(a,3,[-s*.1,-.05,1]),dir(a,2,[s,.15,L(.25,-.35,o)]));
/* ---- debout ---- */
const doorway={main:['pecs'],sec:['delts'],cam:{yaw:-.62,pitch:.08,dist:6,to:[0,.95,0],sh:[0,0]},time:TE,at:t=>debout({pelvis:[L(0,-.02,t),.940,L(0,.05,t)],rot:qy(L(4,-26,t)),twist:[L(0,-8,t),L(2,-20,t)],head:[0,L(0,-8,t),0],
 hand:(s,a)=>s>0?paume(1,[.500,1.700,-.10],[0,1,-.08],[1,0,0],[.6,-1,-.25]):(p=>({g:p,ax:N([.35,0,1]),pole:[-.35,0,-1]}))(a.pt(0,[-.268,.805,.05])),foot:s=>s>0?plat(.115,-.14,8):plat(-.115,.12,14)}),props:()=>[murCote(.522,.02)]};
const crossarm={main:['rdelt'],sec:['back'],cam:{yaw:-.45,pitch:.10,dist:2.9,to:[0,1.30,.05],sh:[0,0]},libre:1,time:TE,at:t=>debout({hand:(s,a)=>{const S=epaule(1,a),d=N([-.86,-.06,L(.62,.44,t)]);
 if(s>0)return paume(1,V.add(S,V.mul(d,.615)),d,[-.2,-.5,-1],[.1,-1,.2]);return paume(-1,V.add(S,V.add(V.mul(d,.33),[0,.015,.052])),[.25,1,0],[.35,0,-1],[-.7,-1,.15])}}),props:rien};
const triover={main:['tri'],sec:['lats'],cam:{yaw:2.75,pitch:.10,dist:3.1,to:[0,1.42,0],sh:[0,0]},libre:1,time:TE,at:t=>debout({side:[0,L(0,-3,t)],head:[6,0,0],hand:(s,a)=>s>0?paume(1,a.pt(2,[L(.06,.01,t),L(1.42,1.36,t),-.150]),dir(a,2,[-.25,-1,0]),dir(a,2,[0,0,1]),dir(a,2,[L(.35,.12,t),1,L(.25,.05,t)])):
 paume(-1,a.pt(2,[L(.130,.070,t),L(1.775,1.790,t),L(.0,-.035,t)]),dir(a,2,[1,.1,-.15]),dir(a,2,[.1,-1,0]),dir(a,2,[-1,.35,-.1]))}),props:rien};
const sidebendst={main:['obl','lats'],sec:['abd'],cam:{yaw:.30,pitch:.08,dist:6,to:[0,1,0],sh:[0,0]},time:TE,at:t=>debout({pelvis:[L(0,.05,t),.940,0],side:[L(0,-13,t),L(0,-19,t)],head:[0,0,L(0,-8,t)],hand:(s,a)=>s>0?(d=>paume(1,V.add(epaule(1,a),V.mul(d,.625)),d,dir(a,2,[-1,-.2,0]),[.6,.2,-.4]))(N(dir(a,2,[L(.05,-.38,t),1,.03]))):taille(s,a),foot:pieds(.165,10)}),props:rien};
const hamst={main:['hams'],sec:['calves','glutes'],cam:{yaw:1.25,pitch:.08,dist:6,to:[0,.9,.3],sh:[0,.25]},time:TE,at:t=>debout({pelvis:[0,L(.945,.925,t),L(-.01,-.055,t)],rot:qx(L(2,30,t)),spine:[L(0,5,t),L(1,6,t)],head:L(0,-14,t),hand:(s,a)=>s>0?paume(1,LV([.13,.845,.175],[.13,.755,.26],t),[-.1,-.55,.85],[0,-.85,-.55],[1,-.1,-.6]):taille(s,a),
 foot:s=>s<0?plat(-.115,-.05,8):{p:[.10,.447,.60],pitch:-58,yaw:3,pole:[0,1,.6]}}),props:()=>[caisse(.35,.70,.24,.20),murFace(.935,.75,.42)]};
const quadst={main:['quads'],sec:[],cam:{yaw:1.0,pitch:.08,dist:6,to:[0,.95,0],sh:[0,0]},time:TE,...(()=>{const jm=(a,t)=>{const al=L(24,-5,t),f=152,h=a.pt(0,[.095,.93,0]),k=V.add(h,[.012,-.43*cos(al*A9),.43*sin(al*A9)]),u=(al-f)*A9;return{al,f,k,p:V.add(k,[0,-.414*cos(u),.414*sin(u)])}};
 return{at:t=>debout({pelvis:[-.02,.950,0],rot:qx(L(3,-4,t)),spine:[L(-2,3,t),1],hand:(s,a)=>{if(s<0)return paume(-1,[-.558,1.24,.14],[0,.75,.66],[-1,0,0],[-.3,-1,-.4]);const j=jm(a,t);return{g:V.add(j.p,[.012,.028,-.030]),dir:N([-.05,-1,-.12]),ax:N([-.9,.0,.45]),pole:[.6,.1,-1]}},
 foot:(s,a)=>{if(s<0)return plat(-.10,-.02,6);const j=jm(a,t);return{p:j.p,pitch:j.f-j.al+14,pole:[0,.2,1]}}})}})(),props:()=>[murCote(-.58,.06)]};
const mollet=(plie)=>({main:['calves'],sec:plie?['tib']:['hams'],cam:{yaw:1.25,pitch:.08,dist:6,to:[0,.9,.1],sh:[0,.1]},time:TE,at:t=>{const F0=plie?-.27:-.40,hz=plie?L(-.10,-.02,t):L(-.09,.06,t),hy=plie?L(.835,.735,t):.087+Math.sqrt(.838**2-(hz-F0)**2);return{pelvis:[0,hy+.02,hz],rot:qx(plie?L(6,10,t):L(8,11,t)),spine:[0,1],head:-6,
 hand:(s,a)=>paume(s,[s*.20,1.28,.535],[0,1,.05],[0,0,1],[s*.55,-1,-.2]),foot:s=>s>0?plat(.10,F0,2,0,[0,0,1]):plat(-.11,.20,4,0,[-.06,0,1])}},props:()=>[murFace(.558)]});
const poigne=(flex)=>({main:['fore'],sec:[],cam:{yaw:.72,pitch:.10,dist:2.9,to:[0,1.28,.18],sh:[0,0]},libre:1,time:TE,at:t=>debout({twist:[4,15],head:[4,-12,0],hand:(s,a)=>{const f=flex?N([-.05,-1,L(.75,.12,t)]):N([-.05,-1,L(.35,-.32,t)]),n=flex?N([0,L(.75,.12,t),1]):N([0,L(-.35,.32,t),-1]),g=V.add([-.015,1.390,.488],V.mul(f,.075));
 return s>0?paume(1,g,f,n,[.7,-1,-.1]):paume(-1,V.add(g,V.add(V.mul(f,.045),V.mul(n,flex?.022:-.030))),[1,-.12,.05],flex?V.mul(n,-1):n,[-.8,-1,-.1])}}),props:rien});
/* ---- au sol, à genoux ---- */
const child={main:['lats','low'],sec:['glutes'],cam:{yaw:1.05,pitch:.22,dist:5,to:[0,.25,.05],sh:[0,0]},time:TE,at:t=>({pelvis:[0,L(.40,.285,t),L(-.27,-.385,t)],rot:qx(L(94,88,t)),spine:[L(4,12,t),L(2,8,t)],head:L(4,2,t),hand:s=>paume(s,[s*.20,SOL,.70],[s*.04,0,1],[0,-1,0],[s*.8,.25,-.2]),foot:s=>({p:[s*.13,.085,-.385],pitch:161,pole:[s*.55,-.25,1]})}),props:tap(.05,.95)};
const catcow={main:['back','low'],sec:['abs'],cam:{yaw:1.25,pitch:.14,dist:5,to:[0,.36,.04],sh:[0,0]},time:[2.4,.7,2.4,.7],at:t=>{const o=r=>{const q=qx(r);return{pelvis:V.sub([0,.500,-.25],Q.rot(q,[0,-.02,0])),rot:q,spine:[L(-15,26,t),L(-13,33,t)],head:L(-22,26,t)}};let a=30,b=125;for(let i=0;i<18;i++){const m=(a+b)/2;fk(o(m))(2,EP)[1]>L(.565,.600,t)?a=m:b=m}
 return{...o(a),hand:(s,A)=>paume(s,[s*.19,SOL,.215],[s*.04,0,1],[0,-1,0],[s*.7,0,-1]),foot:(s,A)=>auSol([s*.105,.075,-.25])}},props:tap(-.05,.85)};
const hipflex={main:['quads'],sec:['glutes','abs'],cam:{yaw:1.15,pitch:.12,dist:5.6,to:[0,.6,.05],sh:[0,.05]},time:TE,at:t=>{const z=L(.02,.165,t),hy=.075+Math.sqrt(.425**2-z*z);return{pelvis:[0,hy+.02,z],rot:qx(L(4,-7,t)),spine:[L(-2,3,t),L(0,2,t)],head:0,hand:taille,foot:s=>s>0?auSol([.10,.075,0]):plat(-.11,.50,4,SOL,[-.05,.6,1])}},props:tap(.05,.85)};
const pigeon={main:['glutes'],sec:['quads'],cam:{yaw:.80,pitch:.24,dist:5.4,to:[0,.3,0],sh:[0,0]},time:TE,at:t=>({pelvis:[0,L(.190,.180,t),-.02],rot:qx(L(34,52,t)),spine:[L(3,10,t),L(4,10,t)],head:L(-6,-10,t),hand:s=>paume(s,[s*.21,SOL,L(.42,.68,t)],[s*.04,0,1],[0,-1,0],[s*.8,.1,-.6]),
 foot:s=>s>0?{p:[-.13,.075,.25],rot:cote([1,.15,.15],[-.2,-.1,1]),pole:[1,0,.75]}:{p:[-.115,.092,-.868],pitch:161,pole:[0,-1,.02]}}),props:tap(-.05,1.05)};
const sphinx={main:['abs'],sec:['low'],cam:{yaw:1.10,pitch:.16,dist:5,to:[0,.25,0],sh:[0,0]},time:TE,at:t=>({pelvis:[0,.150,-.02],rot:qx(L(86,82,t)),spine:[L(-13,-20,t),L(-16,-24,t)],head:L(-4,-12,t),hand:(s,a)=>({g:[s*.17,.060,.745],dir:N([-s*.06,0,1]),ax:[0,1,0],pole:[s*.15,-1,-.45]}),foot:s=>({p:[s*.12,.095,-.885],pitch:163,pole:[0,-1,.02]})}),props:tap(0,1.02)};
/* ---- assis au sol ---- */
const seatedtwist={main:['obl','back'],sec:['glutes'],cam:{yaw:-.55,pitch:.18,dist:5,to:[0,.35,.2],sh:[0,.15]},time:TE,at:t=>({pelvis:[0,.140,0],rot:qx(-9),spine:[1,1],twist:[L(2,12,t),L(4,36,t)],head:[0,L(4,24,t),0],
 hand:(s,a)=>s>0?paume(1,LV([.21,SOL,-.05],[.17,SOL,-.22],t),[.3,0,-1],[0,-1,0],[.6,0,-1]):paume(-1,LV([-.045,.470,.330],[-.030,.450,.325],t),[1,-.25,.05],[0,-.2,-1],[-1,-.5,.2]),
 foot:(s,a)=>s>0?plat(-.235,.36,-6,SOL,[.15,1,.1]):jb(-1,-1,8)(s,a)}),props:tap(.25,.80)};
const fold={main:['hams'],sec:['low','calves'],cam:{yaw:1.15,pitch:.16,dist:5,to:[0,.35,.3],sh:[0,.25]},time:TE,at:t=>({pelvis:[0,.142,0],rot:qx(L(-3,24,t)),spine:[L(1,12,t),L(1,14,t)],head:L(0,-4,t),hand:s=>paume(s,LV([s*.13,.205,.38],[s*.12,.170,.72],t),[0,-.05,1],[0,-1,0],[s,.15,-.2]),foot:jb(L(0,1,t),L(-4,-5,t),8)}),props:tap(.30,.85)};
const adductk={main:['adds'],sec:[],cam:{yaw:.45,pitch:.22,dist:4.4,to:[0,.38,.12],sh:[0,.1]},time:TE,at:t=>({pelvis:[0,.130,0],rot:qx(L(1,6,t)),spine:[1,1],head:0,hand:s=>({g:[s*.055,.165,.450],dir:N([-s*.25,-.55,.8]),ax:N([-s*.3,.8,.5]),pole:[s,-.2,-.3]}),foot:s=>({p:[s*.090,.075,.40],rot:cote([s,0,0],[0,.12,1]),pole:[s,L(.80,.16,t),.05]})}),props:tap(.10,.75)};
const hip9090={main:['glutes'],sec:['adds','abd'],cam:{yaw:.30,pitch:.26,dist:4.8,to:[0,.35,.12],sh:[0,.1]},time:[2,.6,2,.6],at:t=>{const u=2*t-1,v=Math.abs(u);return{pelvis:[0,.145,0],rot:Q.mul(qy(u*5),qx(-25)),spine:[5,5],head:[10,0,0],hand:s=>paume(s,[s*.20,SOL,-.31],[s*.55,0,-1],[0,-1,0],[s*.5,.1,-1]),
 foot:s=>({p:[s*.25,L(.099,.105,v),.44],yaw:10-u*s*6,rot:qz(-u*48),pole:[u*1.25,1-.80*v,.05]})}},props:tap(.08,.80)};
/* ---- sur le dos ---- */
const DOS={yaw:1.12,pitch:.24,dist:5,to:[0,.3,-.05],sh:[0,-.05]},dos=o=>({pelvis:[0,.138,0],rot:qx(-90),...o});
const longs=(z=.06,x=.29)=>s=>paume(s,[s*x,SOL,z],[s*.08,0,1],[0,-1,0],[s,.25,0]);
const kneechest={main:['glutes','low'],sec:['hams'],cam:DOS,time:TE,at:t=>dos({spine:[L(2,4,t),L(3,6,t)],hand:(s,a)=>{const j=os(a,1,L(117,131,t),L(18,32,t)),f=N([0,sin(L(108,121,t)*A9),cos(L(108,121,t)*A9)]);return paume(s,V.add(j.k,V.add([s*.050-.01,0,.05],V.mul(f,.052))),[-s*.9,-.1,.15],V.mul(f,-1),[s,.1,-.1])},foot:(s,a)=>s>0?jb(L(117,131,t),L(18,32,t),24)(s,a):jb(L(-1,-2,t),-5,18)(s,a)}),props:tap(.05,1.05)};
const fig4lie={main:['glutes'],sec:['abd'],cam:{...DOS,yaw:.85,pitch:.30},time:TE,...(()=>{const al=t=>L(104,118,t),be=t=>L(14,30,t);return{at:t=>dos({spine:[L(5,8,t),L(8,13,t)],head:L(4,6,t),hand:(s,a)=>{const j=os(a,-1,al(t),be(t)),u=N(V.sub(j.k,j.h)),ar=[0,-u[2],u[1]];return paume(s,V.add(j.h,V.add(V.mul(u,.25),V.add(V.mul(ar,.070),[s*.055,0,0]))),[-s*.8,.35,.25],V.mul(ar,-1),[s,-.1,-.2])},
 foot:(s,a)=>{if(s<0)return jb(al(t),be(t),18)(s,a);const j=os(a,-1,al(t),be(t)),u=N(V.sub(j.k,j.h)),av=[0,u[2],-u[1]];return{p:V.add(j.k,V.add(V.mul(u,-.065),V.add(V.mul(av,.115),[-.045,0,0]))),rot:cote([1,0,.1],u),pole:[1,.25,.1]}}})}})(),props:tap(-.05,.90)};
const legswall={main:['hams'],sec:['calves'],cam:{yaw:1.95,pitch:.20,dist:5.6,to:[0,.5,-.2],sh:[0,-.2]},time:TR,at:t=>dos({spine:[0,L(0,-1.5,t)],hand:s=>paume(s,[s*.655,.052,-.06],[s*.77,0,.64],[0,1,0],[0,-1,0]),foot:jb(87,87,6)}),props:()=>[murFace(.165,.60,.50),...tap(-.42,.56)()]};
/* ---- sur une chaise ---- */
const assis=(o={})=>({pelvis:[0,.553,-.03],rot:qx(0),spine:[0,1],head:0,hand:(s,a)=>paume(s,[s*.115,.612,.27],[-s*.12,-.08,1],[0,-1,0],[s,-.1,-.6]),foot:s=>plat(s*.12,.40,7),...o}),CH=()=>chaise(.45,0);
const fig4={main:['glutes'],sec:['abd'],cam:{yaw:.72,pitch:.16,dist:5.2,to:[0,.65,.1],sh:[0,.1]},time:TE,at:t=>assis({rot:qx(L(0,20,t)),spine:[L(0,4,t),L(1,6,t)],head:L(0,-10,t),hand:(s,a)=>s>0?paume(1,[.345,L(.660,.625,t),.215],[.3,-.1,1],[0,-1,0],[1,-.1,-.5]):paume(-1,[-.115,.690,.385],[.55,-.1,1],[0,-1,0],[-1,-.1,-.4]),
 foot:s=>s<0?plat(-.115,.40,7):{p:[-.115,.632,.36],rot:cote([1,L(.25,.05,t),-.2],[.2,0,1]),pole:[1,L(.28,.10,t),.25]}}),props:CH};
const buste={yaw:.45,pitch:.06,dist:2.7,to:[0,1.03,0],sh:[0,0]};
const neck={main:['neck'],sec:['traps'],cam:{...buste,yaw:.2},libre:1,time:TE,at:t=>assis({head:[0,0,L(0,34,t)],side:[0,L(0,-1,t)]}),props:CH};
const chin={main:['neck'],sec:['traps'],cam:{...buste,yaw:1.30},libre:1,time:[1.2,3,1.2,.8],at:t=>assis({spine:[0,L(9,-1,t)],head:L(-10,8,t)}),props:CH};
const chairext={main:['back','pecs'],sec:['abs'],cam:{yaw:1.0,pitch:.10,dist:5.2,to:[0,.75,0],sh:[0,.05]},time:[1.8,1,1.8,.5],at:t=>assis({spine:[L(4,-6,t),L(8,-24,t)],head:L(6,-12,t),hand:(s,a)=>nuque(s,a,t)}),props:CH};
const breathe={main:['abs'],sec:['obl'],cam:{yaw:.55,pitch:.10,dist:5.2,to:[0,.75,0],sh:[0,.05]},time:[4,.2,6,.3],at:t=>assis({spine:[L(2,-1,t),L(3,-4,t)],head:L(3,-1,t),hand:(s,a)=>({...paume(s,[s*.115,.612,.27],[-s*.12,-.08,1],[0,-1,0],[s,-.1,-.6]),shr:L(-.006,.010,t)})}),props:CH};
/* ---- appui ---- */
const deepsq={main:['adds','glutes'],sec:['quads','calves'],cam:{yaw:.60,pitch:.12,dist:4.8,to:[0,.5,0],sh:[0,0]},time:TE,at:t=>({pelvis:[0,L(.400,.330,t),L(-.225,-.215,t)],rot:qx(L(34,30,t)),spine:[L(4,2,t),L(2,-2,t)],head:-22,hand:(s,a)=>paume(s,a.pt(2,[s*.012,1.330,.270]),dir(a,2,[0,.9,.45]),dir(a,2,[-s,0,0]),[s*.6,-1,-.1]),foot:s=>plat(s*.225,-.02,26,0,[s*.62,.1,1])}),props:rien};
const pont=F["Glute bridge"],bridgem={...pont,time:[2,.6,2.4,.5],at:t=>{const R=pont.at(t);return{...R,pelvis:V.add(R.pelvis,[0,.016,0])}}};
const UN={child,catcow,fold,adductk,chin,sphinx,hip9090,deepsq,bridgem,chairext,breathe,legswall},DEUX={doorway,crossarm,triover,sidebendst,seatedtwist,hamst,quadst,hipflex,fig4,fig4lie,pigeon,calfst:mollet(0),soleus:mollet(1),neck,wristflex:poigne(1),wristext:poigne(0),kneechest};
export const EX=Object.fromEntries([...Object.entries(UN).map(([k,x])=>['mob:'+k,x]),...Object.entries(DEUX).flatMap(([k,x])=>[['mob:'+k,x],['mob:'+k+':d',miroir(x)]])]);
