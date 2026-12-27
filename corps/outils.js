// Outils communs des mouvements : appareils, prises, appuis. Repère : il regarde vers +z, +x = sa gauche, y = haut, mètres. s = 1 (gauche) ou -1 (droite).
import{V,Q,ss,mir,MESH,geo,REST,PAUME}from'./homme.js';
export{V,Q,ss,mir,geo};
export const L=(a,b,t)=>a+(b-a)*t,LV=(a,b,t)=>V.mix(a,b,t),X=[1,0,0],qx=a=>Q.ax(X,a),qy=a=>Q.ax([0,1,0],a),qz=a=>Q.ax([0,0,1],a),QZ=qy(-90),QY=qz(90),rad=Math.PI/180;
/* ---- appuis ---- */
/** main ouverte à plat : p = milieu de la paume au contact, f = direction des doigts, n = sens où regarde la paume (vers le support) */
export const paume=(s,p,f=[0,0,1],n=[0,-1,0],pole)=>({g:p,dir:V.nor(f),ax:V.nor(s>0?V.cross(n,f):V.cross(f,n)),open:true,pole:pole||[s*.5,0,-1]});
/** main fermée dans le vide (poing) : p = creux de la main */
export const poing=(s,p,f,pouce,pole)=>({g:p,dir:V.nor(f),ax:pouce,pole:pole||[s*.5,0,-1]});
/** pied posé à plat : x, z de la cheville ; y du sol ou du support */
export const plat=(x,z,yaw=8,y=0,pole)=>({p:[x,y+.087,z],yaw,pole});
/** pied sur la pointe : p = appui sous l'avant du pied, pitch = talon levé (degrés, 0 à 80) ; la chaussure plie, les orteils restent à plat, yaw vers l'extérieur */
export const pointe=(s,p,pitch,yaw=0,pole)=>{const q=Q.mul(qy(s*yaw),qx(pitch));return{p:V.sub(V.add(p,[0,.020,0]),Q.rot(q,[s*.0035,-.065,.089])),yaw,pitch,pole,toe:pitch}};
/* ---- formes ---- */
export const box=(p,w,h,d,r=.01,c='cadre',q)=>({k:`box${w}_${h}_${d}_${r}`,m:()=>MESH.box(w,h,d,r),p,c,q,b:[w,h,d]});   // demi-dimensions
export const tube=(a,b,r,c='cadre')=>{const v=V.sub(b,a),l=V.len(v)||1e-4,u=V.nor(v),h=Math.abs(u[0])>.99?[0,1,0]:[1,0,0],n=V.nor(V.cross(u,h));return{k:'rod',p:V.mix(a,b,.5),q:Q.fr([1,0,0],[0,1,0],u,n),s:[l,r,r],c}};
export const cable=(a,b)=>tube(a,b,.0035,'noir'),elastique=(a,b,r=.007)=>tube(a,b,r,'bande');
export const poulie=(p,r=.05)=>({k:'disk',p,s:[.022,r,r],c:'noir'});
export const tapis=(z=0,l=.95,w=.32)=>box([0,.006,z],w,.006,l,.005,'tapis');   // dessus à y=.012
export const boule=(p,r,c='noir')=>({k:'boule',m:()=>geo().lathe([...Array(17)].map((_,i)=>[-Math.cos(i/16*Math.PI),Math.sin(i/16*Math.PI)]),28),p,s:[r,r,r],c});
/* ---- charges ---- */
export const barre=(p,big=true,q)=>{const P=v=>q?V.add(p,Q.rot(q,v)):V.add(p,v);return[{k:'bar',p,q},...[-1,1].flatMap(s=>[{k:big?'pl':'ps',p:P([s*.742,0,0]),c:'noir',q},{k:'ps',p:P([s*.785,0,0]),c:'vif',q},{k:'clip',p:P([s*.815,0,0]),q}])]};
export const barreCourte=(p,q)=>[{k:'lat',p,q}];
export const prise=(K,s)=>{const b=s>0?6:9;return V.add(K.J[b],Q.rot(K.q[b],mir([.7071*.065,-.7071*.123,0],s)))};   // creux de la main fermée, une fois la pose faite
export const halt=(K,s)=>{const q=K.q[s>0?6:9],p=prise(K,s),r=Q.mul(q,QZ);return[{k:'grip',p,q:r},...[-1,1].map(e=>({k:'bell',p:V.add(p,Q.rot(q,[0,0,e*.095])),q:r,c:'noir'}))]};
export const haltAt=(p,q)=>[{k:'grip',p,q},...[-1,1].map(e=>({k:'bell',p:V.add(p,Q.rot(q||[0,0,0,1],[e*.095,0,0])),q,c:'noir'}))];   // haltère d'axe x, tournée par q
/** kettlebell : p = milieu de l'anse, q = rotation (au repos : anse le long de x, boule dessous) */
export const kettle=(p,q=[0,0,0,1])=>[{k:'anse',m:()=>geo().path([[-.052,-.095,0],[-.066,-.05,0],[-.058,-.012,0],[-.03,.004,0],[0,.006,0],[.03,.004,0],[.058,-.012,0],[.066,-.05,0],[.052,-.095,0]],.0145),p,q,c:'noir'},{...boule(V.add(p,Q.rot(q,[0,-.165,0])),.093),q}];
export const disque=(p,q,c='noir')=>({k:'ps',p,q,c});   // disque d'axe x
/* ---- bancs et bâtis ---- */
/** banc : dossier incliné de `a` degrés (0 = à plat, 90 = droit). Dessus de l'assise à y=h, charnière en z=0 ; le dossier part vers -z, l'assise va vers +z. */
export const banc=(a=0,h=.44,z=0)=>{const c=Math.cos(a*rad),s=Math.sin(a*rad),q=qx(a),d=[0,s*.40-c*.035,-c*.40-s*.035];return[box([0,h-.035,z+.17],.135,.035,.17,.03,'cuir'),box([0,h+d[1],z+d[2]],.135,.035,.40,.03,'cuir',q),box([0,h-.09,z-.05],.05,.022,.36),box([0,(h-.09)/2,z+.25],.03,(h-.09)/2,.03),box([0,(h-.09)/2,z-.36],.03,(h-.09)/2,.03),box([0,.02,z+.25],.22,.02,.035),box([0,.02,z-.36],.22,.02,.035),...(a>15?[tube([0,h-.08,z-.30],[0,h+d[1]*1.1-.03,z+d[2]*1.1-.05],.02)]:[])]};
/** colonne à poulie : x, z du montant ; y = hauteur de la poulie ; vers = [dx,dz] sens du bras ; lift = levée des poids. Le câble part de `sortie(x,z,y,vers)`. */
export const sortie=(x,z,y,vers=[0,1])=>[x+vers[0]*.10,y,z+vers[1]*.10];
export const colonne=(x,z,y,vers=[0,1],lift=0,H=2.15)=>{const q=Q.fr([0,0,1],[0,1,0],V.nor([vers[0],0,vers[1]]),[0,1,0]),P=v=>V.add([x,0,z],Q.rot(q,v));return[box(P([0,H/2,0]),.03,H/2,.035,.012,'cadre',q),box(P([0,H/2,-.26]),.03,H/2,.03,.012,'cadre',q),box(P([0,H-.02,-.13]),.03,.02,.15,.01,'cadre',q),box(P([0,.02,-.13]),.22,.02,.19,.01,'cadre',q),box(P([0,y,.045]),.035,.045,.03,.01,'noir',q),{...poulie(P([0,y,.085]),.035),q},...[...Array(9)].map((_,i)=>box(P([0,.12+i*.058+(i>4?lift:0),-.13]),.10,.026,.05,.006,i>4?'vif':'noir',q)),tube(P([-.07,.05,-.13]),P([-.07,H-.04,-.13]),.007,'metal'),tube(P([.07,.05,-.13]),P([.07,H-.04,-.13]),.007,'metal')]};
/** barre fixe à y=h, montants à x = ±.62 */
export const barreFixe=(h=2.12,z=0)=>[tube([-.62,h,z],[.62,h,z],.015,'metal'),...[-1,1].flatMap(s=>[box([s*.62,h/2,z],.025,h/2,.03,.01),box([s*.62,.02,z],.03,.02,.38,.01)])];
/** barres parallèles : dessus à y=h, x = ±e */
export const paralleles=(h=1.12,e=.27,z0=-.3,z1=.3)=>[-1,1].flatMap(s=>[tube([s*e,h,z0],[s*e,h,z1],.017,'metal'),...[z0,z1].map(z=>box([s*(e+.03),h/2,z],.022,h/2,.022))]);
export const caisse=(h=.45,z=0,w=.30,d=.25)=>box([0,h/2,z],w,h/2,d,.02,'bois');
export const siege=(y=.46,z=0,dos=.62)=>[box([0,y-.035,z],.19,.035,.19,.03,'cuir'),...(dos?[box([0,y+.06+dos/2,z-.225],.17,dos/2,.035,.03,'cuir',qx(-6))]:[]),box([0,(y-.07)/2,z],.03,(y-.07)/2,.03),box([0,.02,z],.22,.02,.24)];
export const chaise=(y=.45,z=0)=>[box([0,y-.018,z],.21,.018,.20,.012,'bois'),box([0,y+.30,z-.21],.20,.10,.012,.01,'bois'),...[-1,1].flatMap(s=>[box([s*.18,(y-.03)/2,z+.17],.014,(y-.03)/2,.014,.006,'bois'),box([s*.18,(y+.40)/2,z-.20],.014,(y+.40)/2,.014,.006,'bois')])];
export const mur=(z,w=.55,h=1.05)=>box([0,h,z],w,h,.02,.01,'cadre');   // z = milieu du mur, épaisseur .04
export{REST,PAUME};
