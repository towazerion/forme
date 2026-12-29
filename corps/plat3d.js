// Stedy · le plat en volume (Nutrition). Chaque aliment est l'image rendue dans Blender, tendue sur son relief (img/relief.webp : la hauteur de chaque point, docs/3d/repas/relief.py) ; tout tourne ensemble autour de l'assiette. Chargé par js/platvif.ts.
// Caméra des images : orthographique, 50° de haut. Un point d'image (x, h) et sa hauteur z donnent sa place : y = (h - z.cos50) / sin50.
const RAD=Math.PI/180,S0=Math.sin(50*RAD),C0=Math.cos(50*RAD);
const VS=`attribute vec2 aP;attribute float aZ;uniform vec4 uI;uniform vec4 uO;uniform vec2 uT,uK,uV;uniform vec3 uG;uniform float uZ;varying vec2 u;
void main(){u=aP;vec2 s=(vec2(aP.x,1.-aP.y)-.5)*uI.xy;float z=aZ*uZ;vec3 l=vec3(s.x,(s.y-(z-uI.z)*${C0.toFixed(6)})/${S0.toFixed(6)},z)*uI.w;
 vec3 p=l+uO.xyz;p.xy=mat2(uK.x,uK.y,-uK.y,uK.x)*p.xy;vec2 q=vec2(p.x,p.y*uT.x+(p.z-uO.w)*uT.y)*uG.z+uG.xy;gl_Position=vec4(q*uV,0.,1.);}`;
const FS=`precision highp float;varying vec2 u;uniform sampler2D uS;uniform float uZ,uB;void main(){if(uZ<.5){gl_FragColor=vec4(0.,0.,0.,texture2D(uS,u).a);return;}vec4 c=texture2D(uS,u);float m=max(c.r,max(c.g,c.b))/max(c.a,.004),o=(1.-smoothstep(.05,.15,m))*(1.-smoothstep(.93,.98,c.a));gl_FragColor=c*max(uB,1.-o);}`;
/** l'ombre seule, en petit (elle est douce), complétée sous l'objet qui la cachait : quand il tourne, pas de trou clair */
function ombre(img,w,h){const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(img,0,0,w,h);const D=x.getImageData(0,0,w,h),d=D.data,n=w*h,a=new Float32Array(n);let trou=[];
 for(let i=0;i<n;i++){const m=Math.max(d[i*4],d[i*4+1],d[i*4+2]);if(d[i*4+3]>8&&(m>14||d[i*4+3]>243)){a[i]=-1;trou.push(i)}else a[i]=d[i*4+3]}
 while(trou.length){const R=[],V=[];for(const i of trou){let s=0,k=0;const q=i%w;for(const j of[q?i-1:-1,q<w-1?i+1:-1,i-w,i+w])if(j>=0&&j<n&&a[j]>=0){s+=a[j];k++}if(k)V.push([i,s/k]);else R.push(i)}if(!V.length)break;for(const[i,v]of V)a[i]=v;trou=R}
 for(let r=0;r<2;r++){const b=a.slice();for(let i=0;i<n;i++){let s=0;const q=i%w,l=i/w|0;for(let v=-1;v<2;v++)for(let u=-1;u<2;u++)s+=Math.max(0,b[Math.min(h-1,Math.max(0,l+v))*w+Math.min(w-1,Math.max(0,q+u))]);a[i]=s/9}}   // lissée : pas de dents au bord
 for(let i=0;i<n;i++){d[i*4]=d[i*4+1]=d[i*4+2]=0;d[i*4+3]=Math.max(0,a[i])}x.putImageData(D,0,0);return c}
export function table(perdu=()=>{}){
 const cv=document.createElement('canvas'),gl=cv.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:true});if(!gl)return null;
 cv.addEventListener('webglcontextlost',e=>{e.preventDefault();perdu()});
 const p=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,VS],[gl.FRAGMENT_SHADER,FS]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(h));gl.attachShader(p,h)}
 gl.bindAttribLocation(p,0,'aP');gl.bindAttribLocation(p,1,'aZ');gl.linkProgram(p);gl.useProgram(p);const U={};for(const n of['uI','uO','uT','uK','uV','uG','uZ','uB','uS'])U[n]=gl.getUniformLocation(p,n);
 gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.disable(gl.DEPTH_TEST);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.enableVertexAttribArray(0);gl.enableVertexAttribArray(1);
 const G=new Map();
 /** prépare un aliment : son image et son relief {w,h,z:Float32Array}. L'ombre peinte dans l'image reste au sol (uZ = 0), l'objet se lève (uZ = 1). Les rangs vont du fond vers l'avant : ce qui est devant recouvre. */
 function pose(k,img,R){if(G.has(k))return;const{w,h,z}=R,v=new Float32Array(w*h*3),x=new Uint16Array((w-1)*(h-1)*6);let n=0;
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){const q=(j*w+i)*3;v[q]=(i+.5)/w;v[q+1]=(j+.5)/h;v[q+2]=z[j*w+i];if(!i)v[q]=0;if(i===w-1)v[q]=1;if(!j)v[q+1]=0;if(j===h-1)v[q+1]=1;if(i<w-1&&j<h-1){const a=j*w+i;x[n++]=a;x[n++]=a+w;x[n++]=a+1;x[n++]=a+1;x[n++]=a+w;x[n++]=a+w+1}}
  const b=gl.createBuffer(),e=gl.createBuffer(),t=gl.createTexture(),o=gl.createTexture();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,v,gl.STATIC_DRAW);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,e);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,x,gl.STATIC_DRAW);
  for(const[T,I]of[[t,img],[o,ombre(img,w,h)]]){gl.bindTexture(gl.TEXTURE_2D,T);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,I);for(const[a,c]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,a,c)}G.set(k,{b,e,t,o,n})}
 /** L : [{k, w, h, cz, s, x, y, z, vz, g:[x, haut, taille]}] du fond vers l'avant, en unités de l'assiette ; g : l'objet dont il fait partie (l'assiette, un verre à côté…), qui tourne sur lui-même. larg : largeur de la vue ; tour : l'angle, en radians. b : l'assiette ou le bol, rond : il ne bouge pas, ni son ombre ni ses reflets. */
 function dessine(L,larg,W,H,tour=0){if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H}gl.viewport(0,0,W,H);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
  const c=Math.cos(tour),s=Math.sin(tour);gl.uniform2f(U.uT,S0,C0);gl.uniform2f(U.uV,2/larg,2*W/H/larg);
  for(const l of L){const g=G.get(l.k);if(!g)continue;gl.uniform4f(U.uI,l.w,l.h,l.cz,l.s);gl.uniform4f(U.uO,l.x,l.y,l.z,l.vz);gl.uniform3f(U.uG,l.g[0],l.g[1],l.g[2]);
   gl.bindBuffer(gl.ARRAY_BUFFER,g.b);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,g.e);gl.vertexAttribPointer(0,2,gl.FLOAT,false,12,0);gl.vertexAttribPointer(1,1,gl.FLOAT,false,12,8);gl.uniform1f(U.uB,l.b?1:0);gl.uniform2f(U.uK,l.b?1:c,l.b?0:s);for(const z of l.b?[1]:[0,1]){gl.bindTexture(gl.TEXTURE_2D,z?g.t:g.o);gl.uniform1f(U.uZ,z);gl.drawElements(gl.TRIANGLES,g.n,gl.UNSIGNED_SHORT,0)}}}
 return{cv,pose,dessine,a:k=>G.has(k)}}
