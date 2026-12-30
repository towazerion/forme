// Stedy · ce qui rend le mannequin vivant : rythme d'une vraie répétition, parties du corps qui se suivent au lieu de bouger d'un bloc, souffle, appui qui cherche son équilibre.
// Les prises et les appuis (mains, pieds) restent exactement où le mouvement les place : seuls le bassin, le dos, les épaules et la tête prennent un peu d'avance ou de retard.
const ss=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)},V={add:(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]]};
const table=v=>{const n=120,T=[0];for(let i=0;i<n;i++)T.push(T[i]+v((i+.5)/n));return x=>{x=Math.min(1,Math.max(0,x))*n;const i=Math.min(n-1,Math.floor(x));return(T[i]+(T[i+1]-T[i])*(x-i))/T[n]}};
const quint=x=>x*x*x*(x*(6*x-15)+10);
/** on retient la charge : vitesse égale, puis on freine */
export const freine=table(x=>ss(0,.30,x)*(1-ss(.58,1,x))+.02);
/** on pousse : départ franc, passage dur au milieu, fin posée */
export const pousse=table(x=>ss(0,.20,x)*(1-ss(.55,1,x))*(1-.26*Math.exp(-(((x-.40)/.13)**2)))+.02);
/** boucle continue (marche, cercles) : son rythme est déjà dans le mouvement */
const VIF=/saut|burpee|explos|swing|grimpeur|corde/i;   // élan et phases en l'air : le mouvement garde son propre rythme
export const boucle=ex=>{const T=ex.time||[];return ex.brut||VIF.test(ex.nom||'')||(T.length>0&&((!T[1]&&!T[3])||T[2]<.01))};
export const duree=ex=>(ex.time||[1.5,.3,1.15,.45]).reduce((a,b)=>a+b,0);
/** les quatre temps de la répétition n : jamais deux fois tout à fait les mêmes, et toujours la même durée au total */
const hs=(n,k)=>{const x=Math.sin(n*12.9898+k*78.233)*43758.5453;return(x-Math.floor(x))*2-1};
function rythme(ex,n){const T=ex.time||[1.5,.3,1.15,.45],P=T[1]+T[3];if(n<=0||P<.3||boucle(ex))return T;const a=T[0]*.07*hs(n,1),b=T[2]*.06*hs(n,2),k=Math.max(.35,(P-a-b)/P),q=(T[0]+T[2]+P-P*k)/(T[0]+a+T[2]+b);return[(T[0]+a)*q,T[1]*k,(T[2]+b)*q,T[3]*k]}
export function temps(ex,c){const s=duree(ex),T=rythme(ex,Math.floor(c/s));c=((c%s)+s)%s;const nu=boucle(ex),lent=T[0]>=T[2],a=nu?quint:lent?freine:pousse,b=nu?quint:lent?pousse:freine;
 return c<T[0]?a(c/T[0]):c<T[0]+T[1]?1:c<T[0]+T[1]+T[2]?1-b((c-T[0]-T[1])/T[2]):0}
/** bruit doux, jamais deux répétitions identiques */
const flou=(c,k)=>(Math.sin(c*.83+k*2.1)+.6*Math.sin(c*1.37+k*4.7)+.35*Math.sin(c*2.31+k*1.3))/1.95;
/** souffle : 0 vide, 1 plein. On inspire en retenant la charge, on souffle en poussant ; au calme, un cycle de 3,6 s. */
export function souffle(ex,c){const T=ex.time||[1.5,.3,1.15,.45],s=duree(ex);if(boucle(ex)||s<2.2)return .5-.5*Math.cos(c*Math.PI*2/3.6);
 c=((c%s)+s)%s;const lent=T[0]>=T[2],x=lent?c:((c-T[0]-T[1])+s)%s,I=(lent?T[0]:T[2])*.8,H=(lent?T[0]+T[1]:T[2]+T[3]);return x<I?ss(0,I,x):x<H?1:1-ss(H+.12,H+(lent?T[2]:T[0])+.15,x)}
const mixR=(a,b)=>a||b;
/** la pose à l'instant c, avec sa vie */
export function vivre(ex,c){const at=d=>ex.at(temps(ex,c+d)),t=temps(ex,c),R=at(0),nu=boucle(ex),k=nu?0:1,A=k&&!ex.colle?at(.035):R,B=k?at(-.045):R,H=k?at(-.10):R,f=souffle(ex,c),n=i=>flou(c,i);
 const deb=R.pelvis[1]>.7?1:.3,sp=(B.spine||[0,0]),hd=Array.isArray(H.head)?H.head:[H.head||0,0,0],tw=Array.isArray(R.twist)?R.twist:[0,R.twist||0],sd=R.side||[0,0];
 return{t,f,R:{...R,pelvis:V.add(ex.colle?R.pelvis:[A.pelvis[0],A.pelvis[1],A.pelvis[2]],[.0035*n(1)*deb,-.0012*(1-f)*deb,.003*n(2)*deb]),rot:mixR(A.rot,R.rot),
  spine:[sp[0]+.35*n(3)*deb-.3*f,sp[1]-1.3*f+.6],side:[sd[0]+.35*n(4)*deb,sd[1]-.3*n(4)*deb],twist:[tw[0]+.3*n(5)*deb,tw[1]+.4*n(6)*deb],head:[hd[0]+.7*n(7)+.9*f,hd[1]+1.1*n(8),hd[2]+.6*n(9)],souffle:f}}}
/** au repos, avant le départ : il respire plus amplement, passe son poids d'une jambe à l'autre, regarde autour de lui. Les mains et les pieds ne bougent pas. c : horloge du repos, w : part du repos (1 en attente, 0 en mouvement), cm : horloge du mouvement */
const CALME=c=>.5-.5*Math.cos(Math.PI*2*Math.pow(((c/4.2)%1+1)%1,.82)),regard=c=>{const u=((c%11)+11)%11,b=(a,d,e,f)=>ss(a,d,u)-ss(e,f,u);return 16*b(1.6,2.3,4,4.8)-13*b(6.6,7.4,8.8,9.7)};
const ST=new Map(),stable=ex=>{if(!ST.has(ex)){let r=false;try{const o=ex.at(0);r=o.pelvis[1]>.84&&[1,-1].every(s=>o.foot(s,{pt:()=>[0,1,0]}).p[1]<.13)}catch(e){r=false}if(r)try{r=ex.props(0,{pt:()=>[0,1,0],J:Array(16).fill([0,1,0]),q:Array(16).fill([0,0,0,1]),bas:0},ex.at(0)).length||ex.libre?1:2}catch(e){r=1}ST.set(ex,r)}return ST.get(ex)};   // debout, les deux pieds au sol : 1 ; et les mains vides : 2
export function attendre(ex,c,w=1,cm=0){const v=vivre(ex,cm);if(w<=0)return v;const R=v.R,haut=1-2*((R.rot?.[0]||0)**2+(R.rot?.[2]||0)**2),st=haut>.9?+stable(ex):0,dt=st?1:0,libre=haut>.75&&!ex.main.includes('neck')&&!ex.sec?.includes('neck')?1:0;
 const f=CALME(c),h=Math.sin(c*.72)+.35*Math.sin(c*.31+1),x=dt*w*.026*Math.sign(h)*Math.pow(Math.min(1,Math.abs(h)),.6),y=libre*w*regard(c),k=w*(f-.45);
 // les mains vides pendent en attendant, puis rejoignent leur départ
 const N=a=>{const l=Math.hypot(...a)||1;return a.map(z=>z/l)},M=(a,b,t)=>a.map((z,i)=>z+(b[i]-z)*t),q=ss(0,1,w),hand=st<2?R.hand:(s,a)=>{const D=R.hand(s,a);if(q<=0)return D;const S=a.pt(2,[s*.19,1.452,-.016]),P={g:V.add(S,[s*(.062+.004*k),-.640+.003*k,.055]),mou:1,ax:[-s*.35,0,1],pole:[s*.35,0,-1]};if(q>=1)return P;const g=M(D.g,P.g,q),b=Math.sin(Math.PI*q)*.05;
  return{...(q<.5?D:P),g:[g[0]+s*b,g[1],g[2]+b],ax:N(M(D.ax,P.ax,q)),pole:N(M(N(D.pole||P.pole),N(P.pole),q)),dir:D.dir?N(M(N(D.dir),N(V.add(P.g,[-S[0],-S[1],-S[2]])),q)):undefined}};
 return{...v,R:{...R,hand,pelvis:V.add(R.pelvis,[x,-.006*Math.abs(x)/.026*dt-.002*k,0]),spine:[R.spine[0]-.5*k,R.spine[1]-3*k],side:[R.side[0]-x*62,R.side[1]-x*46],twist:[R.twist[0],R.twist[1]+y*.12],head:[R.head[0]+1.4*k+Math.abs(y)*.12,R.head[1]+y,R.head[2]+x*30],souffle:R.souffle*(1-w)+w*(f*2.3-.3),epaules:.013*k}}}
