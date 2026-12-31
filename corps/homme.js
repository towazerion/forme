// Stedy · mannequin 3D des démos : squelette, pose par cibles (mains, pieds), appareils dessinés par le code. WebGL 1, aucune dépendance.
const V={add:(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mul:(a,k)=>[a[0]*k,a[1]*k,a[2]*k],dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],
 cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len:a=>Math.hypot(...a),nor:a=>{const l=Math.hypot(...a)||1;return[a[0]/l,a[1]/l,a[2]/l]},mix:(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t)};
const perp=(a,u)=>V.nor(V.sub(a,V.mul(u,V.dot(a,u))));
const Q={mul:(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]],
 ax:(v,deg)=>{const h=deg*Math.PI/360,s=Math.sin(h);return[v[0]*s,v[1]*s,v[2]*s,Math.cos(h)]},rot:(q,v)=>{const t=V.mul(V.cross(q,v),2);return V.add(V.add(v,V.mul(t,q[3])),V.cross(q,t))},
 nl:(a,b,t)=>{const s=(a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3])<0?-1:1,r=a.map((x,i)=>x*(1-t)+b[i]*s*t),l=Math.hypot(...r);return r.map(x=>x/l)},
 // tourne le repère (u0, v0) sur (u1, v1)
 fr:(u0,v0,u1,v1)=>{const A=[u0,v0,V.cross(u0,v0)],B=[u1,v1,V.cross(u1,v1)],m=(r,c)=>B[0][r]*A[0][c]+B[1][r]*A[1][c]+B[2][r]*A[2][c];
  const a=m(0,0),b=m(1,1),c=m(2,2),t=a+b+c;let q;if(t>0){const s=Math.sqrt(t+1)*2;q=[(m(2,1)-m(1,2))/s,(m(0,2)-m(2,0))/s,(m(1,0)-m(0,1))/s,s/4]}else if(a>b&&a>c){const s=Math.sqrt(1+a-b-c)*2;q=[s/4,(m(0,1)+m(1,0))/s,(m(0,2)+m(2,0))/s,(m(2,1)-m(1,2))/s]}else if(b>c){const s=Math.sqrt(1+b-a-c)*2;q=[(m(0,1)+m(1,0))/s,s/4,(m(1,2)+m(2,1))/s,(m(0,2)-m(2,0))/s]}else{const s=Math.sqrt(1+c-a-b)*2;q=[(m(0,2)+m(2,0))/s,(m(1,2)+m(2,1))/s,s/4,(m(1,0)-m(0,1))/s]}return q}};
const c45=Math.SQRT1_2,mir=(v,s)=>[v[0]*s,v[1],v[2]],D=[c45,-c45,0],O=[c45,c45,0],SH=[.1777,1.446,-.015],EL=V.add(SH,V.mul(D,.300)),WR=V.add(EL,V.mul(D,.262)),HI0=[.095,.93,0],KN0=[.105,.5,.004],AN=[.108,.085,-.025],
 DL=.045,DC=DL*.52,DT=DL-DC,HX=.008,HI=[.095-HX,.93+DL,0],KN=[.105-HX*.8,.5+DT,.004];   // DL : jambes allongées, prises sur le buste (l'épaule ne bouge pas)
const GR=V.add(V.mul(D,.094),V.mul(O,-.029));   // creux de la main, depuis le poignet
const GO=V.add(V.mul(D,.078),V.mul(O,-.017));   // main ouverte : milieu de la paume (surface)
export const PAUME=GO;
const squel=(a,b,c,d,e)=>{const R=[a,b,c,d];for(const s of[1,-1])for(const j of e.slice(0,3))R.push(mir(j,s));for(const s of[1,-1])for(const j of e.slice(3))R.push(mir(j,s));return R};
const RP=squel([0,.95+DL,0],[0,1.05+DL*.8,0],[0,1.208+DL*.45,0],[0,1.5158,-.008],[SH,EL,WR,HI,KN,AN]);
// Les mouvements ont été écrits pour le premier corps, au buste plus long : REST et pt() parlent dans ses mesures, `carte` les ramène au buste d'aujourd'hui.
const SH0=[.190,1.452,-.016],EL0=V.add(SH0,V.mul(D,.300));
export const REST=squel([0,.95,0],[0,1.05,0],[0,1.21,0],[0,1.53,-.008],[SH0,EL0,V.add(EL0,V.mul(D,.262)),HI0,KN0,AN]);
const lig=(y,a,b,c,d)=>c+(y-a)*(d-c)/(b-a),carte=(b,v)=>b===0?[v[0]*.96,v[1]>.95?lig(v[1],.95,1.05,RP[0][1],RP[1][1]):v[1]+DL,v[2]*.95]:b===1?[v[0]*.80,lig(v[1],1.05,1.21,RP[1][1],RP[2][1]),v[2]*.84]:b===2?[v[0]*.935,lig(v[1],1.21,1.452,RP[2][1],SH[1]),v[2]*.93]:b===3?[v[0]*.87,1.5158+(v[1]-1.53)*.90,.052+v[2]*.87]:V.add(v,V.sub(RP[b],REST[b]));
export const PAR=[0,0,1,2,2,4,5,2,7,8,0,10,11,0,13,14];
const ss=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
function ik(a,t,l1,l2,pole){let v=V.sub(t,a),L=V.len(v);const m=(l1+l2)*.998;if(L>m){v=V.mul(v,m/L);L=m}const u=V.nor(v),p=perp(pole,u),x=(l1*l1-l2*l2+L*L)/(2*L),h=Math.sqrt(Math.max(0,l1*l1-x*x));return[V.add(a,V.add(V.mul(u,x),V.mul(p,h))),V.add(a,v),p]}
/** pend : bras qui pendent avec une charge libre, la main descend avec l'épaule.
 o : pelvis [x,y,z], rot (quat), spine [ventre, thorax] en degrés vers l'avant, head degrés ; hand(i,api) -> {g:[point de prise], ax:axe du pouce, pole, dir?} ; foot {p,yaw,pitch,pole} */
// allongé sur le dos, la tête se pose (sol, ou dossier d'un banc : o.banc) : la nuque recule et s'étend un peu. o.repos : part de ce repos (0 : la tête reste levée)
const CRANE=[[0,1.60,-.013],[0,1.63,-.026],[0,1.66,-.038],[0,1.69,-.041],[0,1.72,-.039]],DOSH=[[.115,1.36,-.131],[-.115,1.36,-.131],[.08,1.42,-.122],[-.08,1.42,-.122],[.087,1.29,-.115],[-.087,1.29,-.115]];
export function pose(o){const q=Array(16),J=Array(16),X=[1,0,0];const put=(b,qq,jj)=>{q[b]=qq;J[b]=jj},pt=(b,v)=>V.add(J[b],Q.rot(q[b],V.sub(v,RP[b]))),ptA=(b,v)=>pt(b,carte(b,v));
 const tw=Array.isArray(o.twist)?o.twist:[0,o.twist||0],sd=o.side||[0,0],hd3=Array.isArray(o.head)?o.head:[o.head||0,0,0],Y=[0,1,0],Z=[0,0,1],E3=(a,b,c)=>Q.mul(Q.ax(Y,b),Q.mul(Q.ax(X,a),Q.ax(Z,-c)));
 const tronc=P=>{put(0,o.rot||[0,0,0,1],P);put(1,Q.mul(q[0],E3(o.spine?.[0]||0,tw[0],sd[0])),pt(0,RP[1]));put(2,Q.mul(q[1],E3(o.spine?.[1]||0,tw[1],sd[1])),pt(1,RP[2]));put(3,Q.mul(q[2],E3(...hd3)),pt(2,RP[3]));};tronc(o.pelvis);const err={},open=[],toe=[],nu=[];
 const api={pt:ptA};
 // jambes plus longues que celles des mouvements : le bassin monte sur une jambe tendue ou un genou posé, sinon le pied s'éloigne ; allongé, le bassin glisse et l'épaule reste en place
 let recul=0;const pieds={};let bas=0;{const L1=V.len(V.sub(KN0,HI0)),L2=V.len(V.sub(AN,KN0)),ax=Q.rot(q[0],[0,1,0]);let up=0,tient=0;const g=[1,-1].map(s=>{const f=o.foot(s,api),h=V.add(o.pelvis,Q.rot(q[0],V.sub(mir(HI0,s),[0,.95,0]))),d=V.sub(f.p,h),l=V.len(d),u=V.mul(d,1/l),k=ik(h,f.p,L1,L2,V.nor(f.pole||Q.rot(Q.ax([0,1,0],s*(f.yaw||0)),[0,0,1])))[0],e=ss(.86,.985,l/(L1+L2)),v=Math.max(0,-u[1]),t=ss(.72,.86,l/(L1+L2))*ss(.5,.75,v),kw=(1-ss(.07,.13,k[1]))*ss(.3,.7,V.nor(V.sub(h,k))[1]);
   up=Math.max(up,DL*t*v,kw*DC*V.nor(V.sub(h,k))[1]);tient=Math.max(tient,t,kw);return{s,f,u,e,v,kw,w:V.nor(V.sub(f.p,k))}});
  for(const{s,f,u,e,v,kw,w}of g){const m=o.appui?[0,0,0]:V.add(V.mul(u,Math.max(0,e*DL-up*v)*(1-kw)),V.mul(w,DT*kw));if(f.p[1]<.3)m[1]=0;pieds[s]={...f,p:V.add(f.p,m)}}
  const ly=ss(.35,.85,Math.hypot(ax[0],ax[2]))*(1-tient);tronc(V.add(V.add(o.pelvis,[0,up,0]),V.mul(ax,DL*ly)));if(o.pend)bas=(up-DL)*o.pend}
 const n2=Q.rot(q[2],[0,0,1]);if(n2[1]>.8&&o.repos!==0){const dos=DOSH.map(p=>pt(2,p)),bas_=Math.min(...dos.map(p=>p[1])),w=(o.repos??1)*(o.banc?1:ss(.94,.99,n2[1])*(1-ss(.03,.065,bas_)));
  if(w>0){const n=o.banc?n2:[0,1,0],h0=Math.min(...dos.map(p=>V.dot(p,n))),q3=q[3],J3=J[3];let k=0;for(let i=0;i<4;i++){put(3,Q.mul(q3,Q.ax(X,-13*k)),V.add(J3,V.mul(n2,-.062*k)));const g=Math.min(...CRANE.map(p=>V.dot(pt(3,p),n)))-h0;k=Math.max(0,Math.min(1.5,k+g/.095))}
   k*=w;put(3,Q.mul(q3,Q.ax(X,-13*k)),V.add(J3,V.mul(n2,-.062*k)));recul=.062*k}}
 o.props0?.(api);
 [1,-1].forEach((s,i)=>{const b=4+3*i,h0=o.hand(s,api),h=bas?{...h0,g:V.add(h0.g,[0,bas,0])}:h0,d=mir(D,s),z=[0,0,1];
  const up=Q.rot(q[2],[0,1,0]),pre=V.nor(V.sub(h.g,pt(2,mir(SH,s)))),lift=ss(.1,1,V.dot(pre,up)),front=ss(.3,1,V.dot(pre,Q.rot(q[2],[0,0,1])));const S0=pt(2,V.add(mir(SH,s),[-s*.030*lift-s*.012*front,.058*lift+(h.shr||0)+(o.epaules||0),.025*front*(h.pro??.6)]));
  let S=S0,hd=h.dir||V.nor(V.sub(h.g,S0)),qh,w,E,W,p,pole=h.pole;const tour=n=>{for(let k=0;k<n;k++){const ax=perp(h.ax,hd);qh=Q.fr(d,z,hd,ax);w=V.sub(h.g,Q.rot(qh,mir(h.open?GO:GR,s)));const m=V.sub(w,S0),l=V.len(m),x=l>.548?l-(.5605-.0125*Math.exp((.548-l)/.0125)):0;S=x>0?V.add(S0,V.mul(m,Math.min(.055,x)/l)):S0;[E,W,p]=ik(S,w,.300,.262,pole);const f=V.nor(V.sub(W,E));if(!h.dir)hd=f;else if(!h.open&&!h.mou){// une main fermée tourne autour de la poignée plutôt que de casser le poignet
    const a=V.nor(h.ax),A=perp(h.dir,a),B=perp(f,a),g=Math.atan2(V.dot(V.cross(A,B),a),V.dot(A,B)),c=V.len(V.cross(f,a)),x=Math.max(0,Math.abs(g)-.61)*c*Math.sign(g);hd=Q.rot(Q.ax(a,x*57.2958),A)}}};
  tour(6);
  // coude : parmi les positions possibles autour de l'axe épaule-poignet, la plus proche de la consigne qui respecte les limites du corps
  if(!h.fixe){const n=V.nor(V.sub(W,S)),m=V.add(S,V.mul(n,V.dot(V.sub(E,S),n))),e=V.sub(E,m),iq=[-q[2][0],-q[2][1],-q[2][2],q[2][3]];let sw=0,sd_=0;
   for(let a=-75;a<=75;a+=5){const R=Q.ax(n,a),E1=V.add(m,Q.rot(R,e)),p1=Q.rot(R,p),u=V.nor(V.sub(E1,S)),f=V.nor(V.sub(W,E1)),fb=perp(V.mul(p1,-1),u),f2=perp(V.cross(V.cross(u,fb),f),f),th=perp(h.ax,f),t=Math.abs(Math.atan2(V.dot(V.cross(f2,th),f),V.dot(f2,th)))*57.2958,l=Q.rot(iq,V.sub(E1,J[2])),uu=Q.rot(iq,u),el=(l[0]/.175)**2+((l[2]-.01)/.13)**2;
    const c=(a/45)**2+(Math.max(0,t-88)/14)**2+(l[1]>-.15&&l[1]<.2?6*Math.max(0,1-el):0)+(Math.max(0,-uu[2]-.72)/.12)**2,k=Math.exp(-c*3);sw+=k;sd_+=k*a}
   const a=sw>1e-30?sd_/sw:0;if(Math.abs(a)>.5){pole=Q.rot(Q.ax(n,a),p);tour(4)}nu.a=(nu.a||[]);nu.a[i]=a}
  const u=V.nor(V.sub(E,S)),f=V.nor(V.sub(W,E)),fb=perp(V.mul(p,-1),u),f2=V.cross(V.cross(u,fb),f);const qn=Q.fr(d,z,f,perp(f2,f)),qt=Q.fr(d,z,f,perp(h.ax,f));
  err['main'+s]=V.len(V.sub(W,w));open[i]=h.open?1:h.mou?2:0;nu[i]=[qn,qt];
  put(b,Q.fr(d,z,u,fb),S);put(b+1,Q.nl(qn,qt,.55),E);put(b+2,qh,W);
 });
 [1,-1].forEach((s,i)=>{const b=10+3*i,f=pieds[s],h=pt(0,mir(HI,s)),y=Q.ax([0,1,0],s*(f.yaw||0)),qf=Q.mul(f.rot||[0,0,0,1],Q.mul(y,Q.ax(X,f.pitch||0))),pl=V.nor(f.pole||Q.rot(y,[0,0,1])),pole=V.add(pl,V.mul(Q.rot(q[0],[0,0,1]),2*ss(.85,.99,Math.abs(V.dot(pl,V.nor(V.sub(f.p,h)))))));
  const l1=V.len(V.sub(KN,HI)),l2=V.len(V.sub(AN,KN)),[k,a,dv]=ik(h,f.p,l1,l2,pole),u=(err['pied'+s]=V.len(V.sub(a,f.p)),V.nor(V.sub(k,h))),v=V.nor(V.sub(a,k)),fr=perp(dv,u),r1=V.nor(mir(V.sub(KN,HI),s)),r2=V.nor(mir(V.sub(AN,KN),s)),z=[0,0,1];
  toe[i]=f.toe||0;put(b,Q.fr(r1,perp(z,r1),u,fr),h);put(b+1,Q.fr(r2,perp(z,r2),v,perp(V.cross(V.cross(u,fr),v),v)),k);put(b+2,qf,a);
 });return{q,J,pt:ptA,pn:pt,err,open,toe,nu,bas,recul}}
/* ---------- peau : 27 os tirés de la pose (clavicules, torsion répartie dans le bras, l'avant-bras et la cuisse, nuque, orteils) ---------- */
const SC=[.0205,1.4487,.048],NU=[0,1.5024,-.017],TE=[0,1.5824,.002],OR=[.108,.020,.064],REP=(()=>{const c=[SC,SH,SH,EL,EL,WR,HI,HI,KN,AN,OR];return[RP[0],RP[1],RP[2],NU,TE,...c,...c.map(v=>mir(v,-1))]})(),NB=REP.length;
const inv=q=>[-q[0],-q[1],-q[2],q[3]],mini=(a,b)=>{const c=V.cross(a,b),q=[...c,1+V.dot(a,b)],l=Math.hypot(...q)||1;return q.map(x=>x/l)};   // plus courte rotation de a vers b
export function peau(K,o={}){const{q,J,pn:pt}=K,B=[],put=(b,qq,p)=>{const R=REP[b],t=V.sub(p,Q.rot(qq,R)),[x,y,z,w]=qq;B[b]=[qq,[.5*(t[0]*w+t[1]*z-t[2]*y),.5*(t[1]*w+t[2]*x-t[0]*z),.5*(t[2]*w+t[0]*y-t[1]*x),-.5*(t[0]*x+t[1]*y+t[2]*z)]]};
 put(0,q[0],J[0]);put(1,q[1],J[1]);put(2,q[2],J[2]);put(3,Q.nl(q[2],q[3],.45),pt(2,V.add(NU,[0,0,-.5*(K.recul||0)])));put(4,q[3],pt(3,TE));const F=new Float32Array(24),f=o.souffle??.4;
 [1,-1].forEach((s,i)=>{const c=5+11*i,b=4+3*i,l=10+3*i,sc=pt(2,mir(SC,s)),qc=Q.mul(q[2],mini(V.nor(mir(V.sub(SH,SC),s)),V.nor(Q.rot(inv(q[2]),V.sub(J[b],sc)))));put(c,qc,sc);
  const u=V.nor(V.sub(J[b+1],J[b])),qa=Q.mul(qc,mini(mir(D,s),Q.rot(inv(qc),u)));put(c+1,Q.nl(qa,q[b],.35),J[b]);put(c+2,q[b],J[b]);put(c+3,K.nu[i][0],J[b+1]);put(c+4,K.nu[i][1],J[b+1]);put(c+5,q[b+2],J[b+2]);
  const d=V.nor(mir(V.sub(KN,HI),s)),v=V.nor(V.sub(J[l+1],J[l])),vl=Q.rot(inv(q[0]),v),fx=Q.ax([1,0,0],-Math.atan2(vl[2],-vl[1]+.15)*57.2958),qh=Q.mul(q[0],Q.mul(fx,mini(d,Q.rot(inv(fx),vl))));put(c+6,Q.nl(qh,q[l],.5),J[l]);put(c+7,q[l],J[l]);put(c+8,q[l+1],J[l+1]);put(c+9,q[l+2],J[l+2]);put(c+10,Q.mul(q[l+2],Q.ax([1,0,0],-(K.toe[i]||0))),pt(l+2,mir(OR,s)));
  // muscles qui se gonflent (mètres) : biceps, triceps, cuisse, ischios, mollet, fessier, cage, ventre, épaule
  const w=V.nor(V.sub(J[b+2],J[b+1])),t=V.nor(V.sub(J[l+2],J[l+1])),ce=ss(.0,1.5,1-V.dot(u,w)),ge=ss(0,1.6,1-V.dot(v,t)),ha=ss(-.2,1,V.dot(u,Q.rot(q[2],[0,1,0]))),hf=ss(0,1.2,1+V.dot(v,Q.rot(q[0],[0,1,0]))),pf=ss(5,45,K.toe[i]||0),k=12*i;
  F[k+1]=.0045*ce;F[k+2]=.0025*(1-ce);F[k+3]=.0025*(1-ge);F[k+4]=.003*ge;F[k+5]=.0015*ge+.0035*pf;F[k+6]=.002*(1-hf);F[k+7]=.0045*f-.0015;F[k+8]=.004*f-.001;F[k+9]=.002*ha});
 return{a:B.flatMap(x=>x[0]),b:B.flatMap(x=>x[1]),F}}
/* ---------- appareils ---------- */
export function geo(){const p=[],n=[],x=[];return{p,n,x,
 lathe(pr,seg=28){for(let i=0;i<pr.length-1;i++){const[a,ra]=pr[i],[b,rb]=pr[i+1],nx=ra-rb,nr=b-a,l=Math.hypot(nx,nr)||1,o=p.length/3;for(let k=0;k<=seg;k++){const t=k/seg*Math.PI*2,c=Math.cos(t),s=Math.sin(t);p.push(a,ra*c,ra*s,b,rb*c,rb*s);for(let j=0;j<2;j++)n.push(nx/l,nr/l*c,nr/l*s)}for(let k=0;k<seg;k++){const e=o+k*2;x.push(e,e+1,e+2,e+1,e+3,e+2)}}return this},
 // tube de rayon r le long d'une suite de points
 path(P,r,seg=14){const n0=P.length;let N=null,o=p.length/3;P.forEach((c,i)=>{const T=V.nor(V.sub(P[Math.min(n0-1,i+1)],P[Math.max(0,i-1)]));N=N?perp(N,T):perp(Math.abs(T[1])>.9?[1,0,0]:[0,1,0],T);const B=V.cross(T,N);for(let k=0;k<=seg;k++){const a=k/seg*Math.PI*2,u=V.add(V.mul(N,Math.cos(a)),V.mul(B,Math.sin(a)));p.push(...V.add(c,V.mul(u,r)));n.push(...u)}});
  for(let i=0;i<n0-1;i++)for(let k=0;k<seg;k++){const e=o+i*(seg+1)+k,f=e+seg+1;x.push(e,f,e+1,e+1,f,f+1)}return this},
 box(w,h,d,r){r=Math.min(r,w,h,d);const N=6;for(let f=0;f<6;f++){const a=f>>1,sg=f&1?1:-1,b=(a+1)%3,c=(a+2)%3,H=[w,h,d],o=p.length/3,line=k=>{const g=[];for(let i=0;i<=N;i++)g.push(-H[k]+r*(1-Math.cos(i/N*Math.PI/4)*0-1+1)*0+0);return g};
  const P=k=>{const g=[];for(let i=0;i<=N;i++)g.push([-(H[k]-r),-Math.tan((1-i/N)*Math.PI/4)]);for(let i=0;i<=N;i++)g.push([H[k]-r,Math.tan(i/N*Math.PI/4)]);return g},B=P(b),C=P(c);
  for(const[cb,nb]of B)for(const[cc,nc]of C){const v=[0,0,0];v[a]=sg;v[b]=nb;v[c]=nc;const u=V.nor(v),q=[0,0,0];q[a]=sg*(H[a]-r)+u[a]*r;q[b]=cb+u[b]*r;q[c]=cc+u[c]*r;p.push(...q);n.push(...u)}
  const M=B.length;for(let i=0;i<M-1;i++)for(let j=0;j<M-1;j++){const e=o+i*M+j;sg>0?x.push(e,e+M,e+1,e+1,e+M,e+M+1):x.push(e,e+1,e+M,e+1,e+M+1,e+M)}}return this}}}
const bev=(a,b,r,e=.004)=>[[a,0],[a,r-e],[a+e,r],[b-e,r],[b,r-e],[b,0]];
const disc=(R,t)=>[[-t,.026],[-t,R*.34],[-t*.55,R*.40],[-t*.55,R*.80],[-t,R*.86],[-t,R-.006],[-t+.006,R],[t-.006,R],[t,R-.006],[t,R*.86],[t*.55,R*.80],[t*.55,R*.40],[t,R*.34],[t,.026]];
export const MESH={bar:()=>geo().lathe(bev(-1.02,1.02,.0135),20).lathe(bev(-1.03,-.70,.024),24).lathe(bev(.70,1.03,.024),24).lathe(bev(-.715,-.695,.034),24).lathe(bev(.695,.715,.034),24),
 pl:()=>geo().lathe(disc(.225,.022),56),ps:()=>geo().lathe(disc(.16,.016),48),clip:()=>geo().lathe(bev(-.012,.012,.034),24),
 grip:()=>geo().lathe(bev(-.075,.075,.0135),20),bell:()=>geo().lathe([[-.032,0],[-.032,.043],[-.022,.056],[.022,.056],[.032,.043],[.032,0]],32),
 lat:()=>geo().lathe(bev(-.40,.40,.0135),20),rod:()=>geo().lathe(bev(-.5,.5,1,.001),16),disk:()=>geo().lathe(bev(-.5,.5,1,.06),32),box:(w,h,d,r)=>geo().box(w,h,d,r)};
/* ---------- rendu ---------- */
const LIT=`precision highp float;uniform vec3 uKey;uniform float uDark;uniform sampler2D uSh;uniform mat4 uL;
float ombre(vec3 w,vec3 n){vec4 q=uL*vec4(w+n*.028,1.);vec3 p=q.xyz*.5+.5;if(p.x<0.||p.x>1.||p.y<0.||p.y>1.)return 1.;vec2 g=p.xy/.002,f=fract(g);g=floor(g);float s=0.;for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++){vec4 d=texture2D(uSh,(g+vec2(float(i),float(j)))*.002+.0005);float a=i==-2?1.-f.x:i==2?f.x:1.,b=j==-2?1.-f.y:j==2?f.y:1.;s+=a*b*smoothstep(p.z-.016,p.z-.006,dot(d,vec4(1.,1./255.,1./65025.,0.)));}return s/16.;}
vec3 lit(vec3 n,vec3 v,vec3 b,float ao,float gl,float rim,float om){float h=n.y*.5+.5;vec3 sky=mix(vec3(1.),vec3(.62,.66,.86),uDark),gr=mix(vec3(.80,.74,.80),vec3(.20,.17,.26),uDark);
 float kd=dot(n,uKey),k=mix(max(kd,0.),smoothstep(-.35,1.,kd),.35)*mix(1.,om,smoothstep(.10,.55,kd)*.8);float f=max(dot(n,normalize(vec3(-uKey.x,.25,uKey.z*.4))),0.);
 vec3 c=b*(mix(gr,sky,h)*(.56*ao)+vec3(1.,.97,.93)*k*.60*mix(ao,1.,.45)+vec3(.62,.68,1.)*f*.16*ao);
 float fr=pow(1.-max(dot(n,v),0.),3.);c+=mix(vec3(.9,.92,1.),vec3(.55,.6,1.),uDark)*fr*rim*(.35+.65*h)*ao;vec3 hv=normalize(uKey+v);c+=vec3(1.)*pow(max(dot(n,hv),0.),mix(14.,90.,gl))*mix(.05,.75,gl)*ao*mix(.3,1.,om);return c-max(c-.74,0.)*.56;}`;
const ROT='vec3 qr(vec4 q,vec3 v){vec3 t=2.*cross(q.xyz,v);return v+q.w*t+cross(q.xyz,t);}';
const VB=`attribute vec4 aP_,aN_,aB,aW,aT_;uniform vec4 uQ[27],uE[27];uniform float uF[24];uniform mat4 uM;varying vec3 w,o,nn;varying vec4 m;${ROT}
vec3 tq(vec4 a,vec4 e){return 2.*(a.w*e.xyz-e.w*a.xyz+cross(a.xyz,e.xyz));}vec3 un(float i,vec3 p){int k=int(i+.5);return qr(uQ[k],p)+tq(uQ[k],uE[k]);}
void main(){vec3 aP=aP_.xyz,aN=aN_.xyz;vec2 aT=aT_.xy;vec4 aX=vec4(aP_.w,aN_.w,aT_.zw);float s=sign(aX.w);vec3 R0=aP*1.99994,P=R0,N=aN*(1./max(length(aN),.01));int g=int(aX.y+.5)+(s<0.?12:0);P+=N*aX.z*(1./127.)*uF[g];
 vec4 a0=uQ[int(aB.x+.5)],a=a0*aW.x,e=uE[int(aB.x+.5)]*aW.x;vec4 k;float h;
 k=uQ[int(aB.y+.5)];h=dot(k,a0)<0.?-aW.y:aW.y;a+=k*h;e+=uE[int(aB.y+.5)]*h;
 k=uQ[int(aB.z+.5)];h=dot(k,a0)<0.?-aW.z:aW.z;a+=k*h;e+=uE[int(aB.z+.5)]*h;
 k=uQ[int(aB.w+.5)];h=dot(k,a0)<0.?-aW.w:aW.w;a+=k*h;e+=uE[int(aB.w+.5)]*h;
 float l=1./length(a);a*=l;e*=l;w=mix(qr(a,P)+tq(a,e),un(aB.x,P)*aW.x+un(aB.y,P)*aW.y+un(aB.z,P)*aW.z+un(aB.w,P)*aW.w,.5);nn=qr(a,N);o=vec3(R0.x*s,R0.yz);m=vec4(aT,aX.x+.25*s,length(aN));gl_Position=uM*vec4(w,1.);}`;
const FB=LIT+`uniform vec3 uEye,uC,uSkin,uShort,uShoe,uSock,uHair;uniform sampler2D uId,uLu;uniform float uCo;varying vec3 w,o,nn;varying vec4 m;
vec2 mu(vec2 p){vec4 k=texture2D(uId,vec2(p.x,p.y*.941176));return texture2D(uLu,vec2((floor(k.r*255./8.+.5)+.5)/32.,.5)).rg*min(1.,k.g*1.0282);}
vec2 mus(vec2 u){vec2 p=u*1024.-.5,f=fract(p);p=(floor(p)+.5)/1024.;float d=1./1024.;return mix(mix(mu(p),mu(p+vec2(d,0.)),f.x),mix(mu(p+vec2(0.,d)),mu(p+vec2(d,d)),f.x),f.y);}
float hs(vec3 p){return fract(sin(dot(floor(p),vec3(12.99,78.23,37.72)))*43758.55);}
void main(){vec2 u=m.xy;vec3 N=normalize(nn),v=normalize(uEye-w);float e=.0016,ao=(m.w-.5)*2.,gl=.10,rim=.14;vec3 b;
 float M=floor(m.z+.5);
 if(M<.5){
  vec2 q=mus(u);if((m.z-M)*uCo<0.)q.x=0.;
  float so=1.-smoothstep(.150-e,.150+e,o.y),h=q.x*(1.-so),ch=q.y;
  b=mix(uSkin,uC,h*.94);b*=mix(vec3(1.),mix(vec3(.86,.80,.84),uC*.5+.35,h),(1.-ao)*.8);b=mix(b,uSock*(.97+.03*sin(o.y*2600.)),so);
  float g=hs(o*vec3(900.,420.,900.))*.55+hs(o*vec3(420.,900.,420.)+7.)*.45;ch=smoothstep(g*.62,g*.62+.34,ch*1.02);b=mix(b,uHair*(.80+.40*g),ch);gl=mix(.09+.10*h,.03,max(ch,so));rim=.16;
 }else if(M<2.5){float bd=smoothstep(${(.984+DL).toFixed(4)}-e,${(.984+DL).toFixed(4)}+e,o.y),st=(1.-smoothstep(.0065-e*.5,.0065+e*.5,abs(o.z+.008-(o.y-.8)*.02)))*step(.12,abs(o.x))*(1.-bd);b=uShort*(1.+.03*sin(o.y*1900.)*sin(o.x*1900.+o.z*1900.));float h=mus(vec2(atan(o.z,abs(o.x)-.099)*.1591549+.5,1.+clamp((o.y-${(.66+DL*.7).toFixed(4)})/.36,.012,.985)*.0625)).x*(1.-bd);b=mix(b,uC*.92,h*.88);b=mix(b,uShort*1.35,bd);b=mix(b,uSock*.92,st);gl=.04;rim=.10;}
 else if(M<3.5){b=uShoe;gl=.10;}else if(M<4.5){b=mix(uSock,uSock*.86,smoothstep(.0012,.0,abs(o.y-.017)));gl=.18;}else b=uSock;
 if(!gl_FrontFacing&&M>.5)b*=M<2.5?.75:.30;gl_FragColor=vec4(lit(N,v,b,mix(.34,1.,ao),gl,rim,ombre(w,normalize(nn))),1.);}`;
const VG=`attribute vec3 aP,aN;uniform vec4 uq;uniform vec3 ut,us;uniform mat4 uM;varying vec3 n,w;${ROT}void main(){n=qr(uq,normalize(aN/us));w=ut+qr(uq,aP*us);gl_Position=uM*vec4(w,1.);}`;
const FG=LIT+`uniform vec3 uEye,uC;uniform float uG;varying vec3 n,w;void main(){gl_FragColor=vec4(lit(normalize(n),normalize(uEye-w),uC,1.,uG,.25,ombre(w,normalize(n))),1.);}`;
const FS=`precision highp float;varying vec3 w;void main(){float a=exp(-max(w.y,0.)*2.6);gl_FragColor=vec4(a,a,a,1.);}`;
const FD=`precision highp float;varying vec3 w;uniform mat4 uL;void main(){float z=(uL*vec4(w,1.)).z*.5+.5;vec4 e=fract(z*vec4(1.,255.,65025.,1.));e.xy-=e.yz/255.;gl_FragColor=vec4(e.xyz,1.);}`;
const VF=`attribute vec2 aP;uniform mat4 uM;uniform vec4 uA;varying vec2 u;void main(){u=aP*.5+.5;gl_Position=uM*vec4(uA.x+aP.x*uA.z,0.,uA.y+aP.y*uA.z,1.);}`;
const FF=`precision highp float;varying vec2 u;uniform sampler2D uT;uniform float uD;uniform vec3 uS;void main(){float s=0.,k=0.;for(int i=-4;i<=4;i++)for(int j=-4;j<=4;j++){vec2 o=vec2(float(i),float(j));float g=exp(-dot(o,o)*.09);s+=g*texture2D(uT,u+o*.0085).r;k+=g;}s/=k;float e=1.-smoothstep(.55,1.,length(u*2.-1.));gl_FragColor=vec4(uS,1.)*s*uD*e;}`;
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
const persp=(f,a,n,r)=>[f/a,0,0,0,0,f,0,0,0,0,(r+n)/(n-r),-1,0,0,2*r*n/(n-r),0],mm=(a,b)=>{const o=Array(16).fill(0);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)o[c*4+r]+=a[k*4+r]*b[c*4+k];return o};
const look=(e,t)=>{const z=V.nor(V.sub(e,t)),x=V.nor(V.cross([0,1,0],z)),y=V.cross(z,x);return[x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-V.dot(x,e),-V.dot(y,e),-V.dot(z,e),1]};
/** 31/12/2026 : ce que lit la carte graphique, tout en flottants alignés. Le format compact (octets à des adresses non multiples de 4) était mal lu par des téléphones Android : corps déchiré, sans couleurs. */
export function sommets(v,n,T){const F=new Float32Array(n*20);for(let i=0;i<n;i++){const f=i*T,o=i*20;for(let k=0;k<3;k++){F[o+k]=Math.max(-1,v.getInt16(f+k*2,true)/32767);F[o+4+k]=Math.max(-1,v.getInt8(f+6+k)/127)}for(let k=0;k<4;k++){F[o+8+k]=v.getUint8(f+10+k);F[o+12+k]=v.getUint8(f+14+k)/255}
 F[o+16]=v.getUint16(f+18,true)/65535;F[o+17]=v.getUint16(f+20,true)/65535;F[o+3]=v.getInt8(f+22);F[o+7]=v.getInt8(f+23);F[o+18]=v.getInt8(f+24);F[o+19]=v.getInt8(f+25)}return F}
export async function scene(cv,EX,opt={}){const gl=cv.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:true,preserveDrawingBuffer:!!opt.keep});if(!gl)throw new Error('pas de WebGL');
 const prog=(a,b,at)=>{const p=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,a],[gl.FRAGMENT_SHADER,b]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(h));gl.attachShader(p,h)}at.forEach((n,i)=>gl.bindAttribLocation(p,i,n));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));const U={};for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){const u=gl.getActiveUniform(p,i).name.replace('[0]','');U[u]=gl.getUniformLocation(p,u)}return{p,U}};
 const at=['aP_','aN_','aB','aW','aT_'],pB=prog(VB,FB,at),pBs=prog(VB,FS,at),pG=prog(VG,FG,['aP','aN']),pGs=prog(VG,FS,['aP','aN']),pF=prog(VF,FF,['aP']),pBd=prog(VB,FD,at),pGd=prog(VG,FD,['aP','aN']);
 const F=opt.fichiers,ima=async(u,un,fil)=>{const im=new Image();await new Promise((ok,ko)=>{let n=0;im.onload=ok;im.onerror=()=>n++<4?setTimeout(()=>im.src=u,150):ko(new Error(u));im.src=u});const x=gl.createTexture();gl.activeTexture(gl.TEXTURE0+un);gl.bindTexture(gl.TEXTURE_2D,x);gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);if(fil){gl.generateMipmap(gl.TEXTURE_2D);const an=gl.getExtension('EXT_texture_filter_anisotropic');if(an)gl.texParameterf(gl.TEXTURE_2D,an.TEXTURE_MAX_ANISOTROPY_EXT,4)}gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,fil?gl.LINEAR_MIPMAP_LINEAR:gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,fil?gl.LINEAR:gl.NEAREST);for(const k of[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);return x};
 const[buf]=await Promise.all([fetch(F.corps).then(r=>{if(!r.ok)throw new Error('corps');return r.arrayBuffer()}),ima(F.muscles,4,0)]);
 const lu=gl.createTexture();gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,lu);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);gl.activeTexture(gl.TEXTURE0);
 // corps.bin : la moitié gauche ; la droite est son miroir. Plages : corps, puis main qui serre, main à plat, main détendue.
 const dv=new DataView(buf),nh=dv.getUint32(4,true),nt=dv.getUint32(8,true),rg=[0,1,2,3].map(k=>dv.getUint32(12+k*4,true)),nv=nh*2,TV=28,G=new ArrayBuffer(nv*TV),gv=new DataView(G),ix=new Uint16Array(buf.slice(28+nh*26)),idx=new Uint16Array(nt*6),PL=[];
 for(let s=0;s<2;s++)for(let i=0;i<nh;i++){const o=28+i*26,f=(s*nh+i)*TV,u=k=>dv.getUint8(o+k);for(let k=0;k<3;k++)gv.setInt16(f+k*2,dv.getInt16(o+k*2,true)*(s&&!k?-1:1),true);const ao=u(13)/255*.5+.5;for(let k=0;k<3;k++)gv.setInt8(f+6+k,Math.round(dv.getInt8(o+10+k)*ao*(s&&!k?-1:1)));
  for(let k=0;k<4;k++){const b=u(14+k);gv.setUint8(f+10+k,s&&b>4?b+(b>15?-11:11):b);gv.setUint8(f+14+k,u(18+k))}gv.setUint16(f+18,dv.getUint16(o+6,true),true);gv.setUint16(f+20,dv.getUint16(o+8,true),true);gv.setInt8(f+22,Math.round(u(22)/50));gv.setInt8(f+23,u(24));gv.setInt8(f+24,Math.round(u(25)/2));gv.setInt8(f+25,s?-127:127)}
 {let n=0,a=0;for(const k of rg){for(let s=0;s<2;s++){PL.push([n,k*3]);for(let t=0;t<k;t++){const c=(a+t)*3;idx[n++]=ix[c]+s*nh;idx[n++]=ix[c+(s?2:1)]+s*nh;idx[n++]=ix[c+(s?1:2)]+s*nh}}a+=k}}
 const vb=gl.createBuffer(),ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW);gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,sommets(gv,nv,TV),gl.STATIC_DRAW);
 const MUS=['','pecs','delts','rdelt','bi','tri','fore','lats','back','traps','abs','obl','glutes','quads','hams','adds','calves','neck','low','abd','tib','serr'];let ex,meshes={},cur='';
 let vu;const S={yaw:0,pitch:0,dark:false,color:'#2f6bff',t:null,clock:0,att:0,att0:0};
 function set(k){cur=k;ex=EX[k];const a=new Uint8Array(128);MUS.forEach((m,i)=>{a[i*4]=m&&ex.main.includes(m)?255:m&&(ex.sec||[]).includes(m)?118:0;a[i*4+3]=255});a[24*4+1]=255;gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,lu);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,32,1,0,gl.RGBA,gl.UNSIGNED_BYTE,a);gl.activeTexture(gl.TEXTURE0);S.yaw=ex.cam.yaw;S.pitch=ex.cam.pitch;S.clock=0}
 const fv=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,fv);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
 const mk=(k,f)=>{if(meshes[k])return meshes[k];const g=f(),n=g.p.length/3,a=new Float32Array(n*6);for(let i=0;i<n;i++)for(let c=0;c<3;c++){a[i*6+c]=g.p[i*3+c];a[i*6+3+c]=g.n[i*3+c]}const v=gl.createBuffer(),e=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,v);gl.bufferData(gl.ARRAY_BUFFER,a,gl.STATIC_DRAW);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,e);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(g.x),gl.STATIC_DRAW);const lo=[9,9,9],hi=[-9,-9,-9];for(let i=0;i<n;i++)for(let c=0;c<3;c++){lo[c]=Math.min(lo[c],g.p[i*3+c]);hi[c]=Math.max(hi[c],g.p[i*3+c])}return meshes[k]={v,e,n:g.x.length,lo,hi}};
 const SZ=256,tx=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tx);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,SZ,SZ,0,gl.RGBA,gl.UNSIGNED_BYTE,null);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
 const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tx,0);
 const SD=1024,td=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,td);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,SD,SD,0,gl.RGBA,gl.UNSIGNED_BYTE,null);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
 const fd=gl.createFramebuffer(),rb=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,rb);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,SD,SD);gl.bindFramebuffer(gl.FRAMEBUFFER,fd);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,td,0);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,rb);
 // cadrage automatique : corps et appareil, du départ à la fin, tiennent dans l'image
 const fits=new Map(),VT0=[[3,[0,1.80,0]],[3,[0,1.66,.1]],[6,mir(V.add(WR,V.mul(D,.17)),1)],[9,mir(V.add(WR,V.mul(D,.17)),-1)],[12,[.12,.0,.15]],[12,[.12,0,-.1]],[15,[-.12,0,.15]],[15,[-.12,0,-.1]],[0,[.15,.93,-.09]],[0,[-.15,.93,-.09]],[2,[.2,1.4,-.1]],[2,[-.2,1.4,-.1]],[4,[.26,1.46,0]],[7,[-.26,1.46,0]],[11,[.1,.5,.05]],[14,[-.1,.5,.05]],[5,[.41,1.24,0]],[8,[-.41,1.24,0]]];
 function fit(A){const key=cur+'|'+A.toFixed(2)+'|'+ex.cam.yaw+'|'+ex.cam.pitch;if(fits.has(key))return fits.get(key);const P=[];for(const t of[0,.25,.5,.75,1]){const R=ex.at(t),K=pose(R);for(const[b,v]of VT0)P.push(K.pt(b,v));for(const o of ex.props(t,K,R)){if(o.hors)continue;const m=mk(o.k,o.m||MESH[o.k]),s=o.s||[1,1,1];for(let c=0;c<8;c++){const v=[0,1,2].map(i=>(c>>i&1?m.hi[i]:m.lo[i])*s[i]);P.push(V.add(o.p,o.q?Q.rot(o.q,v):v))}}}
  const C=ex.cam,z=[Math.sin(C.yaw)*Math.cos(C.pitch),Math.sin(C.pitch),Math.cos(C.yaw)*Math.cos(C.pitch)],x=V.nor(V.cross([0,1,0],z)),y=V.cross(z,x);let to=[...C.to],dist=C.dist;for(let n=0;n<14;n++){let l=9,r=-9,b=9,h=-9;for(const p of P){const q=V.sub(p,to),w=dist-V.dot(q,z),X=V.dot(q,x)/w*4.3/A,Y=V.dot(q,y)/w*4.3;l=Math.min(l,X);r=Math.max(r,X);b=Math.min(b,Y);h=Math.max(h,Y)}to=V.add(to,V.add(V.mul(x,(l+r)/2*dist*A/4.3),V.mul(y,(b+h)/2*dist/4.3)));dist*=Math.pow(Math.max((r-l)/2,(h-b)/2)/(C.marge??.86),.8);dist=Math.max(2.4,Math.min(12,dist))}const f={to,dist};fits.set(key,f);return f}
 function draw(){const W=cv.width,H=cv.height,vi=S.t==null?(S.att>0?attendre(ex,S.att0||0,S.att,S.clock):vivre(ex,S.clock)):{t:S.t,R:ex.at(S.t)},t=vi.t,R=vi.R,K=pose(R),Sk=peau(K,R),pr=ex.props(t,K,R),C=opt.libre||ex.libre?ex.cam:{...ex.cam,...fit(W/H)};
  const cy=Math.cos(S.yaw),sy=Math.sin(S.yaw),cp=Math.cos(S.pitch),sp=Math.sin(S.pitch),dist=C.dist*(S.zoom||1),eye=V.add(C.to,[sy*cp*dist,sp*dist,cy*cp*dist]),VP=mm(persp(4.3,W/H,.5,20),look(eye,C.to));vu={VP,Sk,K};
  const key=V.nor([cy*.55-sy*-.45*0+sy*.75,.95,-sy*.55+cy*.75]),ext=1.5,oc=C.sh||[0,0],SM=[1/ext,0,0,0, 0,0,-.3,0, 0,1/ext,0,0, -oc[0]/ext,-oc[1]/ext,0,1];
  const lt=[oc[0],1.,oc[1]],LV=look(V.add(lt,V.mul(key,3)),lt),LM=mm([1/1.45,0,0,0,0,1/1.45,0,0,0,0,-1/2.2,0,0,0,-3/2.2,1],LV);
  const pass=(sh,M)=>{const b=sh===2?pBd:sh?pBs:pB,g=sh===2?pGd:sh?pGs:pG;gl.useProgram(b.p);gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);for(let i=0;i<5;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,4,gl.FLOAT,false,80,i*16)}
   gl.uniform4fv(b.U.uQ,Sk.a);gl.uniform4fv(b.U.uE,Sk.b);gl.uniform1fv(b.U.uF,Sk.F);gl.uniformMatrix4fv(b.U.uM,false,M);
   const com=p=>{gl.uniform3fv(p.U.uEye,eye);gl.uniform3fv(p.U.uKey,key);gl.uniform1f(p.U.uDark,+S.dark);gl.uniform1i(p.U.uSh,1)};const lm=p=>{if(p.U.uL)gl.uniformMatrix4fv(p.U.uL,false,LM)};lm(b);
   if(!sh){com(b);gl.uniform1i(b.U.uId,4);gl.uniform1i(b.U.uLu,5);gl.uniform1f(b.U.uCo,ex.cote||0);gl.uniform3fv(b.U.uC,hex(S.color));gl.uniform3fv(b.U.uSkin,S.dark?[.74,.74,.83]:[.86,.845,.865]);gl.uniform3fv(b.U.uShort,S.dark?[.27,.27,.37]:[.27,.27,.34]);gl.uniform3fv(b.U.uShoe,S.dark?[.30,.30,.41]:[.24,.24,.31]);gl.uniform3fv(b.U.uSock,S.dark?[.72,.73,.82]:[.95,.95,.97]);gl.uniform3fv(b.U.uHair,S.dark?[.20,.20,.27]:[.20,.19,.24]);if(S.essai){gl.uniform3fv(b.U.uShort,[1,0,0]);gl.uniform3fv(b.U.uShoe,[0,1,0]);gl.uniform3fv(b.U.uHair,[0,0,1])}}for(const k of[0,1,2+(K.open[0]||0)*2,3+(K.open[1]||0)*2]){gl.drawElements(gl.TRIANGLES,PL[k][1],gl.UNSIGNED_SHORT,PL[k][0]*2)}
   gl.useProgram(g.p);[2,3,4].forEach(i=>gl.disableVertexAttribArray(i));gl.uniformMatrix4fv(g.U.uM,false,M);lm(g);if(!sh)com(g);
   for(const o of pr){const m=mk(o.k,o.m||MESH[o.k]);gl.bindBuffer(gl.ARRAY_BUFFER,m.v);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.e);gl.vertexAttribPointer(0,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(1,3,gl.FLOAT,false,24,12);gl.uniform4fv(g.U.uq,o.q||[0,0,0,1]);gl.uniform3fv(g.U.ut,o.p);gl.uniform3fv(g.U.us,o.s||[1,1,1]);if(!sh){const M=MAT[o.c||'metal'];gl.uniform3fv(g.U.uC,M[S.dark?1:0]);gl.uniform1f(g.U.uG,M[2])}gl.drawElements(gl.TRIANGLES,m.n,gl.UNSIGNED_SHORT,0)}};
  gl.disable(gl.CULL_FACE);gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.viewport(0,0,SZ,SZ);gl.disable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendEquation(gl.getExtension('EXT_blend_minmax')?.MAX_EXT||gl.FUNC_ADD);gl.blendFunc(gl.ONE,gl.ONE);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);pass(true,SM);gl.blendEquation(gl.FUNC_ADD);
  gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,null);gl.activeTexture(gl.TEXTURE0);gl.bindFramebuffer(gl.FRAMEBUFFER,fd);gl.viewport(0,0,SD,SD);gl.clearColor(1,1,1,1);gl.enableVertexAttribArray(1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);pass(2,LM);gl.clearColor(0,0,0,0);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,td);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tx);gl.enable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,H);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(pF.p);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);[1,2,3,4].forEach(i=>gl.disableVertexAttribArray(i));gl.bindBuffer(gl.ARRAY_BUFFER,fv);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.uniformMatrix4fv(pF.U.uM,false,VP);gl.uniform4f(pF.U.uA,oc[0],oc[1],ext,0);gl.uniform1f(pF.U.uD,S.dark?.75:.42);gl.uniform3fv(pF.U.uS,S.dark?[0,0,.02]:[.22,.19,.34]);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.enableVertexAttribArray(1);pass(false,VP)}
 /** Le corps sort-il bien sur ce téléphone ? Une petite image d'essai, short rouge, chaussures vertes, cheveux bleus, comparée à la place de chaque point calculée ici, sans la carte graphique.
     Rend, en millièmes : [rouge, vert, bleu, points du corps absents de l'image, image là où il n'y a pas de corps, noir]. */
 function essai(k='mob:march'){const W=96,H=160,w=cv.width,h=cv.height,o={...S},c0=cur;cv.width=W;cv.height=H;set(k);Object.assign(S,{t:.4,dark:false,color:'#ffffff',zoom:1,essai:1});draw();const p=new Uint8Array(W*H*4);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,p);
  const{VP,Sk,K}=vu,c=[0,0,0],pres=new Uint8Array(W*H),A=Sk.a,B=Sk.b;let n=0,noir=0,abs=0,tot=0,trop=0;
  const plein=(x,y,r)=>{for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){const X=x+i,Y=y+j;if(X>=0&&Y>=0&&X<W&&Y<H&&p[(Y*W+X)*4+3]>250)return 1}return 0};
  for(const q of[0,1,2+(K.open[0]||0)*2,3+(K.open[1]||0)*2])for(let e=PL[q][0];e<PL[q][0]+PL[q][1];e+=7){const f=idx[e]*TV,P=[0,1,2].map(i=>gv.getInt16(f+i*2,true)/32767*1.99994),a=[0,0,0,0],d=[0,0,0,0],b0=gv.getUint8(f+10)*4;
   for(let i=0;i<4;i++){const b=gv.getUint8(f+10+i)*4;let g=gv.getUint8(f+14+i)/255;if(!g)continue;if(A[b]*A[b0]+A[b+1]*A[b0+1]+A[b+2]*A[b0+2]+A[b+3]*A[b0+3]<0)g=-g;for(let z=0;z<4;z++){a[z]+=A[b+z]*g;d[z]+=B[b+z]*g}}
   const l=1/Math.hypot(...a);for(let z=0;z<4;z++){a[z]*=l;d[z]*=l}const t=V.cross(a,d),r=Q.rot(a,P).map((v,i)=>v+2*(a[3]*d[i]-d[3]*a[i]+t[i])),m=i=>VP[i]*r[0]+VP[4+i]*r[1]+VP[8+i]*r[2]+VP[12+i],x=Math.floor((m(0)/m(3)*.5+.5)*W),y=Math.floor((m(1)/m(3)*.5+.5)*H);
   tot++;if(!plein(x,y,1))abs++;for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++)if(x+i>=0&&x+i<W&&y+j>=0&&y+j<H)pres[(y+j)*W+x+i]=1}
  for(let i=0;i<p.length;i+=4)if(p[i+3]>250){n++;if(!pres[i/4])trop++;if(Math.max(p[i],p[i+1],p[i+2])<45)noir++;for(let k=0;k<3;k++)if(p[i+k]>1.6*Math.max(p[i+(k+1)%3],p[i+(k+2)%3])+20)c[k]++}
  cv.width=w;cv.height=h;if(c0)set(c0);Object.assign(S,o,{essai:0});return[...c,0,trop,noir].map((x,i)=>i===3?Math.round(1000*abs/tot):n?Math.round(1000*x/n):0)}
 return{S,set,draw,essai,get ex(){return ex}}}
export const MAT={metal:[[.72,.73,.78],[.62,.63,.70],1],noir:[[.17,.17,.21],[.13,.13,.17],.35],cuir:[[.24,.24,.30],[.19,.19,.25],.15],cadre:[[.90,.90,.94],[.36,.36,.44],.4],tapis:[[.55,.60,.86],[.30,.33,.55],.1],mur:[[1,1,1],[.44,.44,.54],.1],bois:[[.80,.66,.50],[.50,.40,.31],.2],bande:[[1,.52,.36],[1,.55,.40],.2],vif:[[.30,.42,1],[.36,.48,1],.35]};
export{V,Q,ss,mir};
import{vivre,attendre}from'./vie.js';
