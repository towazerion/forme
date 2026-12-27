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
const c45=Math.SQRT1_2,mir=(v,s)=>[v[0]*s,v[1],v[2]],D=[c45,-c45,0],O=[c45,c45,0],SH=[.190,1.452,-.016],EL=V.add(SH,V.mul(D,.300)),WR=V.add(EL,V.mul(D,.262)),HI=[.095,.93,0],KN=[.105,.5,.004],AN=[.108,.085,-.025];
const GR=V.add(V.mul(D,.094),V.mul(O,-.029));   // creux de la main, depuis le poignet
const GO=V.add(V.mul(D,.078),V.mul(O,-.017));   // main ouverte : milieu de la paume (surface)
export const PAUME=GO;
export const REST=[[0,.95,0],[0,1.05,0],[0,1.21,0],[0,1.53,-.008]];for(const s of[1,-1])for(const j of[SH,EL,WR])REST.push(mir(j,s));for(const s of[1,-1])for(const j of[HI,KN,AN])REST.push(mir(j,s));
export const PAR=[0,0,1,2,2,4,5,2,7,8,0,10,11,0,13,14];
const ss=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
function ik(a,t,l1,l2,pole){let v=V.sub(t,a),L=V.len(v);const m=(l1+l2)*.998;if(L>m){v=V.mul(v,m/L);L=m}const u=V.nor(v),p=perp(pole,u),x=(l1*l1-l2*l2+L*L)/(2*L),h=Math.sqrt(Math.max(0,l1*l1-x*x));return[V.add(a,V.add(V.mul(u,x),V.mul(p,h))),V.add(a,v),p]}
/** o : pelvis [x,y,z], rot (quat), spine [ventre, thorax] en degrés vers l'avant, head degrés ; hand(i,api) -> {g:[point de prise], ax:axe du pouce, pole, dir?} ; foot {p,yaw,pitch,pole} */
export function pose(o){const q=Array(16),J=Array(16),X=[1,0,0];const put=(b,qq,jj)=>{q[b]=qq;J[b]=jj},pt=(b,v)=>V.add(J[b],Q.rot(q[b],V.sub(v,REST[b])));
 put(0,o.rot||[0,0,0,1],o.pelvis);const tw=Array.isArray(o.twist)?o.twist:[0,o.twist||0],sd=o.side||[0,0],hd3=Array.isArray(o.head)?o.head:[o.head||0,0,0],Y=[0,1,0],Z=[0,0,1],E3=(a,b,c)=>Q.mul(Q.ax(Y,b),Q.mul(Q.ax(X,a),Q.ax(Z,-c)));
 put(1,Q.mul(q[0],E3(o.spine?.[0]||0,tw[0],sd[0])),pt(0,REST[1]));put(2,Q.mul(q[1],E3(o.spine?.[1]||0,tw[1],sd[1])),pt(1,REST[2]));put(3,Q.mul(q[2],E3(...hd3)),pt(2,REST[3]));const err={},open=[],toe=[];
 const api={pt};o.props0?.(api);
 [1,-1].forEach((s,i)=>{const b=4+3*i,h=o.hand(s,api),d=mir(D,s),z=[0,0,1];
  const up=Q.rot(q[2],[0,1,0]),pre=V.nor(V.sub(h.g,pt(2,mir(SH,s)))),lift=ss(.1,1,V.dot(pre,up)),front=ss(.3,1,V.dot(pre,Q.rot(q[2],[0,0,1])));const S=pt(2,V.add(mir(SH,s),[-s*.018*lift-s*.012*front,.05*lift+(h.shr||0),.025*front*(h.pro??.6)]));
  let hd=h.dir||V.nor(V.sub(h.g,S)),qh,w,E,W,p;for(let k=0;k<6;k++){const ax=perp(h.ax,hd);qh=Q.fr(d,z,hd,ax);w=V.sub(h.g,Q.rot(qh,mir(h.open?GO:GR,s)));[E,W,p]=ik(S,w,.300,.262,h.pole);if(!h.dir)hd=V.nor(V.sub(W,E))}
  const u=V.nor(V.sub(E,S)),f=V.nor(V.sub(W,E)),fb=perp(V.mul(h.pole,-1),u),f2=V.cross(V.cross(u,fb),f);const qn=Q.fr(d,z,f,perp(f2,f)),qt=Q.fr(d,z,f,perp(h.ax,f));
  err['main'+s]=V.len(V.sub(W,w));open[i]=h.open?1:0;
  put(b,Q.fr(d,z,u,fb),S);put(b+1,Q.nl(qn,qt,.55),E);put(b+2,qh,W);
 });
 [1,-1].forEach((s,i)=>{const b=10+3*i,f=o.foot(s,api),h=pt(0,mir(HI,s)),y=Q.ax([0,1,0],s*(f.yaw||0)),qf=Q.mul(f.rot||[0,0,0,1],Q.mul(y,Q.ax(X,f.pitch||0))),pole=f.pole||Q.rot(y,[0,0,1]);
  const l1=V.len(V.sub(KN,HI)),l2=V.len(V.sub(AN,KN)),[k,a]=ik(h,f.p,l1,l2,pole),u=(err['pied'+s]=V.len(V.sub(a,f.p)),V.nor(V.sub(k,h))),v=V.nor(V.sub(a,k)),fr=perp(pole,u),r1=V.nor(mir(V.sub(KN,HI),s)),r2=V.nor(mir(V.sub(AN,KN),s)),z=[0,0,1];
  toe[i]=f.toe||0;put(b,Q.fr(r1,perp(z,r1),u,fr),h);put(b+1,Q.fr(r2,perp(z,r2),v,perp(V.cross(V.cross(u,fr),v),v)),k);put(b+2,qf,a);
 });return{q,J,pt,err,open,toe}}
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
float ombre(vec3 w,vec3 n){vec4 q=uL*vec4(w+n*.028,1.);vec3 p=q.xyz*.5+.5;if(p.x<0.||p.x>1.||p.y<0.||p.y>1.)return 1.;float s=0.;for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++){vec4 d=texture2D(uSh,p.xy+vec2(float(i),float(j))*.0022);s+=step(p.z-.010,dot(d,vec4(1.,1./255.,1./65025.,0.)));}return s/25.;}
vec3 lit(vec3 n,vec3 v,vec3 b,float ao,float gl,float rim,float om){float h=n.y*.5+.5;vec3 sky=mix(vec3(1.),vec3(.62,.66,.86),uDark),gr=mix(vec3(.80,.74,.80),vec3(.20,.17,.26),uDark);
 float kd=dot(n,uKey),k=mix(max(kd,0.),smoothstep(-.35,1.,kd),.35)*mix(1.,om,smoothstep(.02,.35,kd)*.8);float f=max(dot(n,normalize(vec3(-uKey.x,.25,uKey.z*.4))),0.);
 vec3 c=b*(mix(gr,sky,h)*(.56*ao)+vec3(1.,.97,.93)*k*.60*mix(ao,1.,.45)+vec3(.62,.68,1.)*f*.16*ao);
 float fr=pow(1.-max(dot(n,v),0.),3.);c+=mix(vec3(.9,.92,1.),vec3(.55,.6,1.),uDark)*fr*rim*(.35+.65*h)*ao;vec3 hv=normalize(uKey+v);c+=vec3(1.)*pow(max(dot(n,hv),0.),mix(14.,90.,gl))*mix(.05,.75,gl)*ao*mix(.3,1.,om);return c;}`;
const ROT='vec3 qr(vec4 q,vec3 v){vec3 t=2.*cross(q.xyz,v);return v+q.w*t+cross(q.xyz,t);}';
const VB=`attribute vec3 aP0,aN;attribute vec4 aB,aS;attribute vec2 aT;uniform vec4 uQ[16];uniform vec3 uJ[16],uR[16];uniform float uP[16];uniform mat4 uM;uniform vec4 uO;varying vec3 w,o,a1,a2,a3;varying vec4 m;${ROT}
vec4 nl(vec4 a,vec4 b,float t){return normalize(mix(a,dot(a,b)<0.?-b:b,t));}
vec3 rig(int b,vec3 v){return uJ[b]+qr(uQ[b],v-uR[b]);}
vec3 bl(int c,float t,vec3 v,out vec4 q){int p=int(uP[c]+.5);q=nl(uQ[p],uQ[c],t);return mix(rig(p,uR[c]),uJ[c],smoothstep(0.,1.,t))+qr(q,v-uR[c]);}
void main(){vec3 aP=aP0;float to=(aS.w>0.?uO.z:uO.w)*smoothstep(.055,.075,aP0.z)*step(aP0.y,.09)*step(aP0.x*aS.w,.3)*step(aS.z,.5),ct=cos(to),st=sin(to);vec3 tv=aP0-vec3(0.,.020,.064);aP=vec3(0.,.020,.064)+vec3(tv.x,ct*tv.y+st*tv.z,ct*tv.z-st*tv.y);
 int b=int(aB.x+.5),c=int(aB.y+.5),e=int(aB.z+.5);vec4 q1=uQ[b],q2;vec3 q=c>0?bl(c,aS.x,aP,q1):rig(b,aP);
 if(e>0){vec3 z=bl(e,aS.y,aP,q2);q+=z-rig(b,aP);vec4 k=uQ[b];vec4 i=vec4(-k.xyz,k.w);vec4 d=vec4(q2.w*i.xyz+i.w*q2.xyz+cross(q2.xyz,i.xyz),q2.w*i.w-dot(q2.xyz,i.xyz));q1=vec4(d.w*q1.xyz+q1.w*d.xyz+cross(d.xyz,q1.xyz),d.w*q1.w-dot(d.xyz,q1.xyz));}
 float op=aS.w>0.?uO.x:uO.y;if(aS.z>.5&&abs(aS.z-1.-op)>.5)q=uJ[b];
 a1=qr(q1,vec3(aS.w,0.,0.));a2=qr(q1,vec3(0.,ct,-st));a3=qr(q1,vec3(0.,st,ct));w=q;o=aP0;m=vec4(aT,aB.w,0.);gl_Position=uM*vec4(q,1.);}`;
const FB=LIT+`uniform vec3 uEye,uC,uSkin,uShort,uShoe,uSock;uniform sampler2D uNo,uTr,uId,uLu;varying vec3 w,o,a1,a2,a3;varying vec4 m;
float mu(vec2 p){return texture2D(uLu,vec2((floor(texture2D(uId,p).r*255./8.+.5)+.5)/32.,.5)).r;}
void main(){vec2 u=m.xy;vec3 t=texture2D(uNo,u).xyz*2.-1.;vec3 N=normalize(a1*t.x+a2*t.y+a3*t.z),v=normalize(uEye-w);vec4 tr=texture2D(uTr,u);
 float y=o.y,e=.0018,sh=smoothstep(YB-e,YB+e,y)*(1.-smoothstep(1.018-e,1.018+e,y))*(1.-step(.26,abs(o.x))),fo=1.-smoothstep(.124-e,.124+e,y),so=1.-smoothstep(.158-e,.158+e,y);
 float L=tr.r;L=mix(L,mix(1.,L,.28),max(sh,so));vec2 p=u*1024.-.5,f=fract(p);p=(floor(p)+.5)/1024.;float d=1./1024.;
 float h=mix(mix(mu(p),mu(p+vec2(d,0.)),f.x),mix(mu(p+vec2(0.,d)),mu(p+vec2(d,d)),f.x),f.y)*tr.g*(1.-so);
 vec3 b=mix(uSkin,uShort,sh);b=mix(b,uSock,so);b=mix(b,uShoe,fo);b=mix(b,uSock,1.-smoothstep(.029-e,.029+e,y));
 b=mix(b,uShort*1.5,tr.b);b=mix(b,uC,h*mix(.95,.82,sh));vec3 ink=mix(vec3(.30,.29,.36),uC*.22,h);b=mix(b*ink,b,clamp(L,0.,1.));
 gl_FragColor=vec4(lit(N,v,b,mix(.42,1.,pow(m.z,1.1)),.10,.14,ombre(w,N)),1.);}`.replace(/YB/g,'.800');
const VG=`attribute vec3 aP,aN;uniform vec4 uq;uniform vec3 ut,us;uniform mat4 uM;varying vec3 n,w;${ROT}void main(){n=qr(uq,normalize(aN/us));w=ut+qr(uq,aP*us);gl_Position=uM*vec4(w,1.);}`;
const FG=LIT+`uniform vec3 uEye,uC;uniform float uG;varying vec3 n,w;void main(){gl_FragColor=vec4(lit(normalize(n),normalize(uEye-w),uC,1.,uG,.25,ombre(w,normalize(n))),1.);}`;
const FS=`precision highp float;varying vec3 w;void main(){float a=exp(-max(w.y,0.)*2.6);gl_FragColor=vec4(a,a,a,1.);}`;
const FD=`precision highp float;varying vec3 w;uniform mat4 uL;void main(){float z=(uL*vec4(w,1.)).z*.5+.5;vec4 e=fract(z*vec4(1.,255.,65025.,1.));e.xy-=e.yz/255.;gl_FragColor=vec4(e.xyz,1.);}`;
const VF=`attribute vec2 aP;uniform mat4 uM;uniform vec4 uA;varying vec2 u;void main(){u=aP*.5+.5;gl_Position=uM*vec4(uA.x+aP.x*uA.z,0.,uA.y+aP.y*uA.z,1.);}`;
const FF=`precision highp float;varying vec2 u;uniform sampler2D uT;uniform float uD;uniform vec3 uS;void main(){float s=0.,k=0.;for(int i=-4;i<=4;i++)for(int j=-4;j<=4;j++){vec2 o=vec2(float(i),float(j));float g=exp(-dot(o,o)*.09);s+=g*texture2D(uT,u+o*.0085).r;k+=g;}s/=k;float e=1.-smoothstep(.55,1.,length(u*2.-1.));gl_FragColor=vec4(uS,1.)*s*uD*e;}`;
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
const persp=(f,a,n,r)=>[f/a,0,0,0,0,f,0,0,0,0,(r+n)/(n-r),-1,0,0,2*r*n/(n-r),0],mm=(a,b)=>{const o=Array(16).fill(0);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)o[c*4+r]+=a[k*4+r]*b[c*4+k];return o};
const look=(e,t)=>{const z=V.nor(V.sub(e,t)),x=V.nor(V.cross([0,1,0],z)),y=V.cross(z,x);return[x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-V.dot(x,e),-V.dot(y,e),-V.dot(z,e),1]};
export async function scene(cv,EX,opt={}){const gl=cv.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:true,preserveDrawingBuffer:!!opt.keep});if(!gl)throw new Error('pas de WebGL');
 const prog=(a,b,at)=>{const p=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,a],[gl.FRAGMENT_SHADER,b]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(h));gl.attachShader(p,h)}at.forEach((n,i)=>gl.bindAttribLocation(p,i,n));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));const U={};for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){const u=gl.getActiveUniform(p,i).name.replace('[0]','');U[u]=gl.getUniformLocation(p,u)}return{p,U}};
 const at=['aP0','aN','aB','aS','aT'],pB=prog(VB,FB,at),pBs=prog(VB,FS,at),pG=prog(VG,FG,['aP','aN']),pGs=prog(VG,FS,['aP','aN']),pF=prog(VF,FF,['aP']),pBd=prog(VB,FD,at),pGd=prog(VG,FD,['aP','aN']);
 const F=opt.fichiers,ima=async(u,un,fil)=>{const im=new Image();await new Promise((ok,ko)=>{let n=0;im.onload=ok;im.onerror=()=>n++<4?setTimeout(()=>im.src=u,150):ko(new Error(u));im.src=u});const x=gl.createTexture();gl.activeTexture(gl.TEXTURE0+un);gl.bindTexture(gl.TEXTURE_2D,x);gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);if(fil){gl.generateMipmap(gl.TEXTURE_2D);const an=gl.getExtension('EXT_texture_filter_anisotropic');if(an)gl.texParameterf(gl.TEXTURE_2D,an.TEXTURE_MAX_ANISOTROPY_EXT,4)}gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,fil?gl.LINEAR_MIPMAP_LINEAR:gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,fil?gl.LINEAR:gl.NEAREST);for(const k of[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);return x};
 const[buf]=await Promise.all([fetch(F.corps).then(r=>{if(!r.ok)throw new Error('corps');return r.arrayBuffer()}),ima(F.normal,2,1),ima(F.trait,3,1),ima(F.muscles,4,0)]);
 const lu=gl.createTexture();gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,lu);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);gl.activeTexture(gl.TEXTURE0);
 const dv=new DataView(buf),nh=dv.getUint32(4,true),nt=dv.getUint32(8,true),nv=nh*2,ni=nt*2,G=new Float32Array(nv*16),idx=new Uint16Array(ni),ix=new Uint16Array(buf.slice(12+nh*20)),RS=16;
 const OPP=b=>b>=4&&b<=6||b>=10&&b<=12?b+3:b;for(let s=0;s<2;s++)for(let i=0;i<nh;i++){const o=12+i*20,f=(s*nh+i)*16,g=s?-1:1,u=k=>dv.getUint8(o+9+k);for(let k=0;k<3;k++){G[f+k]=dv.getInt16(o+k*2,true)/16384*(k?1:g);G[f+3+k]=dv.getInt8(o+6+k)/127*(k?1:g)}
  G[f+6]=s?OPP(u(1)):u(1);G[f+7]=s?OPP(u(2)):u(2);G[f+8]=s?OPP(u(4)):u(4);G[f+9]=u(0)/255;G[f+10]=u(3)/255;G[f+11]=u(5)/255;G[f+12]=u(6);G[f+13]=g;G[f+14]=dv.getUint16(o+16,true)/65535;G[f+15]=dv.getUint16(o+18,true)/65535}
 for(let i=0;i<nt;i+=3){idx[i]=ix[i];idx[i+1]=ix[i+1];idx[i+2]=ix[i+2];idx[nt+i]=ix[i]+nh;idx[nt+i+1]=ix[i+2]+nh;idx[nt+i+2]=ix[i+1]+nh}
 const vb=gl.createBuffer(),ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW);gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,G,gl.STATIC_DRAW);
 const MUS=['','pecs','delts','rdelt','bi','tri','fore','lats','back','traps','abs','obl','glutes','quads','hams','adds','calves','neck','low','abd','tib','serr'];let ex,meshes={},cur='';
 const S={yaw:0,pitch:0,dark:false,color:'#2f6bff',t:null,clock:0};
 function set(k){cur=k;ex=EX[k];const a=new Uint8Array(128);MUS.forEach((m,i)=>{a[i*4]=m&&ex.main.includes(m)?255:m&&(ex.sec||[]).includes(m)?118:0;a[i*4+3]=255});gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,lu);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,32,1,0,gl.RGBA,gl.UNSIGNED_BYTE,a);gl.activeTexture(gl.TEXTURE0);S.yaw=ex.cam.yaw;S.pitch=ex.cam.pitch;S.clock=0}
 const fv=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,fv);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
 const mk=(k,g)=>{if(meshes[k])return meshes[k];const n=g.p.length/3,a=new Float32Array(n*6);for(let i=0;i<n;i++)for(let c=0;c<3;c++){a[i*6+c]=g.p[i*3+c];a[i*6+3+c]=g.n[i*3+c]}const v=gl.createBuffer(),e=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,v);gl.bufferData(gl.ARRAY_BUFFER,a,gl.STATIC_DRAW);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,e);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(g.x),gl.STATIC_DRAW);const lo=[9,9,9],hi=[-9,-9,-9];for(let i=0;i<n;i++)for(let c=0;c<3;c++){lo[c]=Math.min(lo[c],g.p[i*3+c]);hi[c]=Math.max(hi[c],g.p[i*3+c])}return meshes[k]={v,e,n:g.x.length,lo,hi}};
 const SZ=256,tx=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tx);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,SZ,SZ,0,gl.RGBA,gl.UNSIGNED_BYTE,null);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
 const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tx,0);
 const SD=1024,td=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,td);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,SD,SD,0,gl.RGBA,gl.UNSIGNED_BYTE,null);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
 const fd=gl.createFramebuffer(),rb=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,rb);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,SD,SD);gl.bindFramebuffer(gl.FRAMEBUFFER,fd);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,td,0);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,rb);
 const phase=c=>{const T=ex.time||[1.5,.3,1.15,.45],s=T[0]+T[1]+T[2]+T[3];c%=s;const e=x=>x*x*x*(x*(6*x-15)+10);return c<T[0]?e(c/T[0]):c<T[0]+T[1]?1:c<T[0]+T[1]+T[2]?1-e((c-T[0]-T[1])/T[2]):0};
 // cadrage automatique : corps et appareil, du départ à la fin, tiennent dans l'image
 const fits=new Map(),VT0=[[3,[0,1.80,0]],[3,[0,1.66,.1]],[6,mir(V.add(WR,V.mul(D,.17)),1)],[9,mir(V.add(WR,V.mul(D,.17)),-1)],[12,[.12,.0,.15]],[12,[.12,0,-.1]],[15,[-.12,0,.15]],[15,[-.12,0,-.1]],[0,[.15,.93,-.09]],[0,[-.15,.93,-.09]],[2,[.2,1.4,-.1]],[2,[-.2,1.4,-.1]],[4,[.26,1.46,0]],[7,[-.26,1.46,0]],[11,[.1,.5,.05]],[14,[-.1,.5,.05]],[5,[.41,1.24,0]],[8,[-.41,1.24,0]]];
 function fit(A){const key=cur+'|'+A.toFixed(2)+'|'+ex.cam.yaw+'|'+ex.cam.pitch;if(fits.has(key))return fits.get(key);const P=[];for(const t of[0,.25,.5,.75,1]){const R=ex.at(t),K=pose(R);for(const[b,v]of VT0)P.push(K.pt(b,v));for(const o of ex.props(t,K,R)){if(o.hors)continue;const m=mk(o.k,o.m?.()??MESH[o.k]()),s=o.s||[1,1,1];for(let c=0;c<8;c++){const v=[0,1,2].map(i=>(c>>i&1?m.hi[i]:m.lo[i])*s[i]);P.push(V.add(o.p,o.q?Q.rot(o.q,v):v))}}}
  const C=ex.cam,z=[Math.sin(C.yaw)*Math.cos(C.pitch),Math.sin(C.pitch),Math.cos(C.yaw)*Math.cos(C.pitch)],x=V.nor(V.cross([0,1,0],z)),y=V.cross(z,x);let to=[...C.to],dist=C.dist;for(let n=0;n<14;n++){let l=9,r=-9,b=9,h=-9;for(const p of P){const q=V.sub(p,to),w=dist-V.dot(q,z),X=V.dot(q,x)/w*4.3/A,Y=V.dot(q,y)/w*4.3;l=Math.min(l,X);r=Math.max(r,X);b=Math.min(b,Y);h=Math.max(h,Y)}to=V.add(to,V.add(V.mul(x,(l+r)/2*dist*A/4.3),V.mul(y,(b+h)/2*dist/4.3)));dist*=Math.pow(Math.max((r-l)/2,(h-b)/2)/(C.marge??.86),.8);dist=Math.max(2.4,Math.min(12,dist))}const f={to,dist};fits.set(key,f);return f}
 function draw(){const W=cv.width,H=cv.height,t=S.t??phase(S.clock),R=ex.at(t),K=pose(R),pr=ex.props(t,K,R),C=opt.libre||ex.libre?ex.cam:{...ex.cam,...fit(W/H)};
  const cy=Math.cos(S.yaw),sy=Math.sin(S.yaw),cp=Math.cos(S.pitch),sp=Math.sin(S.pitch),dist=C.dist*(S.zoom||1),eye=V.add(C.to,[sy*cp*dist,sp*dist,cy*cp*dist]),VP=mm(persp(4.3,W/H,.5,20),look(eye,C.to));
  const key=V.nor([cy*.55-sy*-.45*0+sy*.75,.95,-sy*.55+cy*.75]),ext=1.5,oc=C.sh||[0,0],SM=[1/ext,0,0,0, 0,0,-.3,0, 0,1/ext,0,0, -oc[0]/ext,-oc[1]/ext,0,1];
  const lt=[oc[0],1.,oc[1]],LV=look(V.add(lt,V.mul(key,3)),lt),LM=mm([1/1.45,0,0,0,0,1/1.45,0,0,0,0,-1/2.2,0,0,0,-3/2.2,1],LV);
  const pass=(sh,M)=>{const b=sh===2?pBd:sh?pBs:pB,g=sh===2?pGd:sh?pGs:pG;gl.useProgram(b.p);gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);[[3,0],[3,12],[4,24],[4,40],[2,56]].forEach(([n,o],i)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,64,o)});
   gl.uniform4fv(b.U.uQ,K.q.flat());gl.uniform3fv(b.U.uJ,K.J.flat());gl.uniform3fv(b.U.uR,REST.flat());gl.uniform1fv(b.U.uP,PAR);gl.uniform4f(b.U.uO,K.open[0]||0,K.open[1]||0,(K.toe[0]||0)*.01745,(K.toe[1]||0)*.01745);gl.uniformMatrix4fv(b.U.uM,false,M);
   const com=p=>{gl.uniform3fv(p.U.uEye,eye);gl.uniform3fv(p.U.uKey,key);gl.uniform1f(p.U.uDark,S.dark?1:0);gl.uniform1i(p.U.uSh,1)};const lm=p=>{if(p.U.uL)gl.uniformMatrix4fv(p.U.uL,false,LM)};lm(b);
   if(!sh){com(b);gl.uniform1i(b.U.uNo,2);gl.uniform1i(b.U.uTr,3);gl.uniform1i(b.U.uId,4);gl.uniform1i(b.U.uLu,5);gl.uniform3fv(b.U.uC,hex(S.color));gl.uniform3fv(b.U.uSkin,S.dark?[.86,.86,.96]:[.93,.925,.95]);gl.uniform3fv(b.U.uShort,S.dark?[.27,.27,.37]:[.27,.27,.34]);gl.uniform3fv(b.U.uShoe,S.dark?[.30,.30,.41]:[.24,.24,.31]);gl.uniform3fv(b.U.uSock,S.dark?[.72,.73,.82]:[.95,.95,.97])}gl.drawElements(gl.TRIANGLES,ni,gl.UNSIGNED_SHORT,0);
   gl.useProgram(g.p);[2,3,4].forEach(i=>gl.disableVertexAttribArray(i));gl.uniformMatrix4fv(g.U.uM,false,M);lm(g);if(!sh)com(g);
   for(const o of pr){const m=mk(o.k,o.m?.()??MESH[o.k]());gl.bindBuffer(gl.ARRAY_BUFFER,m.v);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.e);gl.vertexAttribPointer(0,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(1,3,gl.FLOAT,false,24,12);gl.uniform4fv(g.U.uq,o.q||[0,0,0,1]);gl.uniform3fv(g.U.ut,o.p);gl.uniform3fv(g.U.us,o.s||[1,1,1]);if(!sh){const M=MAT[o.c||'metal'];gl.uniform3fv(g.U.uC,M[S.dark?1:0]);gl.uniform1f(g.U.uG,M[2])}gl.drawElements(gl.TRIANGLES,m.n,gl.UNSIGNED_SHORT,0)}};
  gl.disable(gl.CULL_FACE);gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.viewport(0,0,SZ,SZ);gl.disable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendEquation(gl.getExtension('EXT_blend_minmax')?.MAX_EXT||gl.FUNC_ADD);gl.blendFunc(gl.ONE,gl.ONE);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);pass(true,SM);gl.blendEquation(gl.FUNC_ADD);
  gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,null);gl.activeTexture(gl.TEXTURE0);gl.bindFramebuffer(gl.FRAMEBUFFER,fd);gl.viewport(0,0,SD,SD);gl.clearColor(1,1,1,1);gl.enableVertexAttribArray(1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);pass(2,LM);gl.clearColor(0,0,0,0);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,td);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tx);gl.enable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,H);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(pF.p);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);[1,2,3,4].forEach(i=>gl.disableVertexAttribArray(i));gl.bindBuffer(gl.ARRAY_BUFFER,fv);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.uniformMatrix4fv(pF.U.uM,false,VP);gl.uniform4f(pF.U.uA,oc[0],oc[1],ext,0);gl.uniform1f(pF.U.uD,S.dark?.75:.42);gl.uniform3fv(pF.U.uS,S.dark?[0,0,.02]:[.22,.19,.34]);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.enableVertexAttribArray(1);pass(false,VP)}
 return{S,set,draw,get ex(){return ex}}}
export const MAT={metal:[[.72,.73,.78],[.62,.63,.70],1],noir:[[.17,.17,.21],[.13,.13,.17],.35],cuir:[[.24,.24,.30],[.19,.19,.25],.15],cadre:[[.90,.90,.94],[.36,.36,.44],.4],tapis:[[.55,.60,.86],[.30,.33,.55],.1],mur:[[1,1,1],[.44,.44,.54],.1],bois:[[.80,.66,.50],[.50,.40,.31],.2],bande:[[1,.52,.36],[1,.55,.40],.2],vif:[[.30,.42,1],[.36,.48,1],.35]};
export{V,Q,ss,mir};
