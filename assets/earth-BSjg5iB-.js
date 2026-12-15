function e(e,t){let n=e.getContext(`webgl2`,{alpha:!0,antialias:!1,depth:!1});if(!n)return null;let r=n.createProgram();for(let[e,t]of[[n.VERTEX_SHADER,`#version 300 es
void main(){
  vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(p*2.-1.,0.,1.);
}`],[n.FRAGMENT_SHADER,`#version 300 es
precision highp float;

uniform sampler2D terrain;
uniform sampler2D cities;
uniform sampler2D weather;
uniform vec3 screen;
uniform vec4 rotation;
uniform float wind;
out vec4 frag;

const float PI=3.14159265359;
const vec3 sun=vec3(-.889,.367,.273);
const vec3 blue=vec3(.116,.478,1.);

// The inverse of the rotation projecting the route onto the viewport.
// Source images use equirectangular longitude and latitude, north at the top.
vec2 geography(vec3 v){
  float y=rotation.w*v.y+rotation.z*v.z;
  float z=rotation.w*v.z-rotation.z*v.y;
  float x=rotation.y*v.x+rotation.x*z;
  z=rotation.y*z-rotation.x*v.x;
  return vec2(.5+atan(x,z)/ (2.*PI),.5-asin(clamp(y,-1.,1.))/PI);
}

// Longitude jumps from 1 to 0 at the antimeridian, which would select the smallest mip
// and draw a seam. Take the gradient from whichever longitude parameterisation is continuous
// at this pixel. Near the poles, where every longitude meets, stretch the footprint along
// longitude only, so the converging rows average out instead of forming a pinwheel.
// It uses screen-space derivatives, so call it in uniform control flow.
vec2 lookup(vec2 uv,out vec4 grad){
  float a=fract(uv.x),b=fract(uv.x+.5)-.5;
  vec4 ga=vec4(dFdx(a),dFdx(uv.y),dFdy(a),dFdy(uv.y));
  vec4 gb=vec4(dFdx(b),ga.y,dFdy(b),ga.w);
  bool wrap=abs(gb.x)+abs(gb.z)<abs(ga.x)+abs(ga.z);
  float pole=smoothstep(.8,1.,abs(uv.y-.5)*2.);
  grad=(wrap?gb:ga)*vec4(1.+40.*pole*pole,1.,1.+40.*pole*pole,1.);
  return vec2(wrap?b:a,uv.y);
}

void main(){
  // Exact orthographic ray intersections with concentric surface and cloud spheres.
  vec2 plane=(gl_FragCoord.xy-screen.xy*.5)/screen.z;
  float d2=dot(plane,plane);
  float radius=sqrt(d2);
  float limb=radius-1.;
  float skyLight=clamp(.58+dot(plane,sun.xy)*.55,.07,1.);
  float outer=max(limb,0.);
  float halo=(exp(-outer*112.)*.76+exp(-outer*34.)*.24)*skyLight;
  vec3 air=mix(blue,vec3(.47,.8,1.),exp(-outer*168.)*.86);
  float coverage=1.-smoothstep(-.85,.85,limb*screen.z);
  vec3 n=vec3(plane,sqrt(max(0.,1.-d2)));
  vec3 cloudN=vec3(plane,sqrt(max(0.,1.006-d2)))*.99701;
  vec4 landGrad,cloudGrad,shadeGrad;
  vec2 uv=lookup(geography(n),landGrad);
  vec2 cloudUv=lookup(geography(cloudN)-vec2(wind,0.),cloudGrad);
  vec2 shadeUv=lookup(geography(normalize(n+sun*.006))-vec2(wind,0.),shadeGrad);
  // The canvas uses premultiplied alpha, the default every browser composites correctly.
  // Beyond the halo this is exactly transparent, never a coloured pixel with zero alpha.
  if(coverage<=0.){
    frag=vec4(air*halo,halo);
    return;
  }
  vec3 land=textureGrad(terrain,uv,landGrad.xy,landGrad.zw).rgb;
  float clouds=textureGrad(weather,cloudUv,cloudGrad.xy,cloudGrad.zw).r;
  float shade=textureGrad(weather,shadeUv,shadeGrad.xy,shadeGrad.zw).r;
  float illuminance=dot(n,sun);
  float day=smoothstep(-.15,.24,illuminance);
  float direct=sqrt(max(0.,illuminance));
  float water=smoothstep(.025,.14,land.b-land.r)*(1.-smoothstep(.30,.73,land.r));
  vec3 diffuse=land*vec3(1.07,1.09,1.10);
  diffuse=mix(diffuse,land*vec3(.67,1.01,1.18)+vec3(.013,.069,.141),water);
  diffuse*=1.-.32*shade;
  float shine=clamp(dot(n,normalize(sun+vec3(0.,0.,1.))),0.,1.);
  diffuse+=water*vec3(.51,.58,.64)*(.64*pow(shine,109.)+.18*pow(shine,17.));
  vec3 dayColor=mix(diffuse,vec3(1.,1.,1.),clamp(clouds*1.13,0.,.98))*(.49+.62*direct);
  float nightLight=textureGrad(cities,uv,landGrad.xy,landGrad.zw).r;
  vec3 lamps=mix(vec3(1.,.49,.11),vec3(1.,.87,.62),smoothstep(.1,.66,nightLight));
  vec3 nightColor=vec3(.009,.025,.066)+land*vec3(.067,.071,.095)+clouds*vec3(.06,.08,.125);
  nightColor+=lamps*(1.-.56*clouds)*min(1.52,nightLight*3.6);
  vec3 color=mix(nightColor,dayColor,day);
  color+=vec3(.105,.077,.07)*(1.-smoothstep(0.,.18,abs(illuminance-.01)));
  float haze=pow(1.-n.z,2.15);
  color=mix(color,vec3(.21,.53,.94),haze*(.16+.59*skyLight));
  color+=blue*skyLight*(.028+.19*haze);
  color+=vec3(.55,.79,1.)*skyLight*exp(min(0.,limb)*151.)*.91;
  // The antialiased limb is the planet over its halo. Clamp before weighting,
  // so the premultiplied colour never exceeds its alpha.
  frag=vec4(min(color,vec3(1.))*coverage+air*halo*(1.-coverage),mix(halo,1.,coverage));
}\r
`]]){let i=n.createShader(e);if(n.shaderSource(i,t),n.compileShader(i),!n.getShaderParameter(i,n.COMPILE_STATUS))throw Error(n.getShaderInfoLog(i));n.attachShader(r,i),n.deleteShader(i)}if(n.linkProgram(r),!n.getProgramParameter(r,n.LINK_STATUS))throw Error(n.getProgramInfoLog(r));n.useProgram(r);let i=e=>n.getUniformLocation(r,e),a=n.getExtension(`EXT_texture_filter_anisotropic`);if([`terrain`,`cities`,`weather`].forEach((e,r)=>{n.activeTexture(n.TEXTURE0+r),n.bindTexture(n.TEXTURE_2D,n.createTexture()),n.texParameteri(n.TEXTURE_2D,n.TEXTURE_WRAP_S,n.REPEAT),n.texParameteri(n.TEXTURE_2D,n.TEXTURE_WRAP_T,n.CLAMP_TO_EDGE),n.texParameteri(n.TEXTURE_2D,n.TEXTURE_MIN_FILTER,n.LINEAR_MIPMAP_LINEAR),n.texParameteri(n.TEXTURE_2D,n.TEXTURE_MAG_FILTER,n.LINEAR),a&&n.texParameterf(n.TEXTURE_2D,a.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(16,n.getParameter(a.MAX_TEXTURE_MAX_ANISOTROPY_EXT))),n.texImage2D(n.TEXTURE_2D,0,r?n.R8:n.RGBA,r?n.RED:n.RGBA,n.UNSIGNED_BYTE,t[r]),n.generateMipmap(n.TEXTURE_2D),n.uniform1i(i(e),r)}),n.getError()!==n.NO_ERROR)throw Error(`Earth textures could not be uploaded`);let o=i(`screen`),s=i(`rotation`),c=i(`wind`);return{type:`webgl2`,paint(t,r,i,a,l){let u=Math.min(devicePixelRatio,2,1480/Math.max(t,r)),d=Math.round(t*u),f=Math.round(r*u);(e.width!==d||e.height!==f)&&(e.width=d,e.height=f,n.viewport(0,0,d,f)),n.uniform3f(o,d,f,i*u),n.uniform4fv(s,a),n.uniform1f(c,l*62e-5%1),n.drawArrays(n.TRIANGLES,0,3)}}}function t(e,t){let n=e.getContext(`2d`),r=2048,i=document.createElement(`canvas`);i.width=r,i.height=r/2;let a=i.getContext(`2d`,{willReadFrequently:!0}),[o,s,c]=t.map(e=>(a.drawImage(e,0,0,r,r/2),a.getImageData(0,0,r,r/2).data)),{min:l,max:u,sqrt:d,asin:f,atan2:p,PI:m,exp:h}=Math,g=``;return{type:`canvas`,paint(t,i,a,_,v,y){let b=[t,i,y,..._].join(`/`);if(b===g)return;g=b;let x=l(devicePixelRatio,2,(y?344:968)/u(t,i)),S=Math.round(t*x),C=Math.round(i*x);(e.width!==S||e.height!==C)&&(e.width=S,e.height=C);let w=n.createImageData(S,C),T=w.data,[E,D,O,k]=_,A=1/(x*a),j=r/(2*m);for(let e=0;e<C;e++){let t=(C/2-e-.5)*A;for(let n=0;n<S;n++){let i=(n+.5-S/2)*A,a=i*i+t*t;if(a>1.21)continue;let m=(e*S+n)*4,g=-.889*i+.367*t,_=l(1,u(.07,.58+g*.55));if(a>1){let e=d(a)-1;T[m]=70,T[m+1]=159,T[m+2]=255,T[m+3]=255*_*(.76*h(-e*112)+.24*h(-e*34));continue}let v=d(1-a),y=v*k-t*O,b=r/2+p(i*D+y*E,y*D-i*E)*j&2047,x=(l(r/2-1,u(0,r/4-f(l(1,u(-1,t*k+v*O)))*j|0))*r+b)*4,C=g+.273*v,w=l(1,u(0,(C+.15)/.39)),M=w*w*(3-2*w),N=M*(.49+.62*d(u(0,C))),P=l(.98,c[x]/226),F=l(1,u(0,(o[x+2]-o[x]-6)/28))*(1-l(1,o[x]/170)),I=u(0,-.557*i+.23*t+.798*v),L=F*93*I**94,R=(1-M)*(1-.56*P)*l(330,s[x]*3.6),z=_*(.028+.4*((1-v)*(1-v))+.91*h((a-1)*76)),B=1-M,V=(1-P)*N,H=N*P*255+V*L+B*P*18;T[m]=o[x]*V*(1.07-.4*F)+H+R+B*9+z*101,T[m+1]=(o[x+1]*1.07+F*20)*V+H+R*.73+B*13+z*178,T[m+2]=(o[x+2]*(1.1+.08*F)+F*36)*V+H+R*.38+B*23+z*255,T[m+3]=255}}n.putImageData(w,0,0)}}}async function n(n,r){let i=await Promise.all([`day`,`night`,`clouds`].map(async e=>{let t=new Image;return t.src=`./images/earth-`+e+`.webp`,await t.decode(),t})),a=n.querySelector(`.planet`);function o(){let e=a.cloneNode(!1);a.replaceWith(e),r(t(e,i))}try{let t=e(a,i);if(!t)return o();a.addEventListener(`webglcontextlost`,o,{once:!0}),r(t)}catch(e){console.warn(e.message),o()}}var{cos:r,sin:i,asin:a,atan2:o,acos:s,exp:c,max:l,min:u,PI:d,abs:f,hypot:p}=Math,m=d/180,h=(e,t)=>[i(e*m)*r(t*m),i(t*m),r(e*m)*r(t*m)],g=h(28.9784,41.0082),_=(e,t,n)=>l(t,u(n,e)),v=e=>e-360*Math.round(e/360);function y(e){let t=h(Number(e.dataset.lon),Number(e.dataset.lat)),n=s(_(g.reduce((e,n,r)=>e+n*t[r],0),-1,1)),r=Array.from({length:161},(e,r)=>{let a=r/160,o=1+(.135+.028*n)*i(a*d);return g.map((e,r)=>o*(e*i((1-a)*n)+t[r]*i(a*n))/i(n))}),[a,c,l]=r[80];return{arc:r,km:Math.round(n*6371.0088),city:e.textContent.trim(),lon:o(a,l)/m+4,lat:o(c,p(a,l))/m-18}}function b(e,t){let a=e.querySelector(`.orbit`),o=e.querySelector(`.flight`),s=o.getContext(`2d`),l=[...e.querySelectorAll(`.routes button`)],h=l.map(y),g=e.querySelector(`figcaption span`),b=e.querySelector(`figcaption bdi`),x=e.querySelector(`.earth-tools span`),S=e.querySelector(`.earth-tools button`),C=document.documentElement.lang===`tr`,w=C?`İstanbul`:`Istanbul`,T=new Intl.NumberFormat(C?`tr-TR`:`en-GB`),E=`#dfff00`,D=h[0],O,k,A,j=!1,M=0,N=0,P=0,F=D.lon,I=D.lat,L=F,R=I,z=0,B=0,V=0,H=0,U=()=>{!A&&j&&!document.hidden&&O&&V&&(A=requestAnimationFrame(Z))};function W(e){x.hidden=e,S.hidden=!e}function G(e){D=h[e],l.forEach((t,n)=>t.setAttribute(`aria-pressed`,String(e===n))),g.textContent=D.city,b.textContent=T.format(D.km)+` km`,L=F+v(D.lon-F),R=D.lat,N=0,W(!1),U()}G(0),l.forEach((e,t)=>e.addEventListener(`click`,()=>G(t)));function K(){G(h.indexOf(D)),a.focus({preventScroll:!0})}S.addEventListener(`click`,K),a.addEventListener(`dblclick`,K),a.addEventListener(`keydown`,e=>{if(e.key===`Home`)return K();[`ArrowLeft`,`ArrowRight`,`ArrowUp`,`ArrowDown`].includes(e.key)&&(e.preventDefault(),W(!0),e.key===`ArrowLeft`&&(L-=14),e.key===`ArrowRight`&&(L+=14),e.key===`ArrowUp`&&(R+=10),e.key===`ArrowDown`&&(R-=10),R=_(R,-88,88),U())}),a.addEventListener(`pointerdown`,e=>{e.button===0&&e.isPrimary&&(a.setPointerCapture(e.pointerId),k={x:e.clientX,y:e.clientY,yaw:F,pitch:I,id:e.pointerId})}),a.addEventListener(`pointermove`,e=>{if(!k||k.id!==e.pointerId)return;let t=e.clientX-k.x,n=e.clientY-k.y;!x.hidden&&p(t,n)<4||(W(!0),L=k.yaw-t*76/V,R=_(k.pitch+n*66/V,-88,88),U())}),a.addEventListener(`lostpointercapture`,()=>{k=null,U()});let q=Array.from({length:180},(e,t)=>[t*.754877666%1-.5,t*.569840296%1-.5,.27+t*.343%1*.59,.14+t*.611%1*.53]);function J(e,t,n,r){s.beginPath(),s.arc(e,t,n,0,d*2),s.fillStyle=r,s.fill()}function Y([e,t,n],r,a,o){if(n<.04)return;let c=_(V*.049,12,19),l=c*1.67;s.textAlign=`center`,s.textBaseline=`middle`,s.font=`650 `+c+`px "Roboto Condensed Variable",sans-serif`;let u=s.measureText(r).width+c*1.4,d=_(e-u*.5,-z/2+3,z/2-u-3),f=_(t+(a?-1:1)*c*2.4-l/2,-B/2+3,B/2-l-3),p=o?E:`#f7fafc`;s.strokeStyle=p,s.lineWidth=1,s.beginPath(),s.moveTo(e,t),s.lineTo(d+u/2,f+l/2),s.stroke(),s.fillStyle=p,s.shadowColor=`#03081587`,s.shadowBlur=6,s.fillRect(d,f,u,l),s.shadowBlur=0,s.fillStyle=`#080f17`,s.fillText(r,d+u*.5,f+l*.52);let m=_(.017*V,3.9,6.4);o&&J(e,t,(2+i(N*3)*.46)*m,`#dfff004f`),J(e,t,m+1.6,`#060f1c`),J(e,t,m,p),J(e,t,m*.42,`#060f1c`)}function X([e,n,r,i]){s.clearRect(0,0,z,B),s.save(),s.translate(z*.5,B*.5);for(let[e,t,n,r]of q)(e*z)**2+(t*B)**2<V*V*1.13||(s.globalAlpha=r,J(e*z,t*B,n,`#bfddff`));s.globalAlpha=1;let a=new Path2D,o=!1,c=D.arc.map(([t,s,c])=>{let l=t*e+c*n,u=(t*n-c*e)*V,d=(l*r-s*i)*V,f=l*i+s*r,p=f>0||u*u+d*d>V*V;return p&&(o?a.lineTo(u,d):a.moveTo(u,d)),o=p,[u,d,f,p]});if(s.lineCap=`round`,s.lineWidth=3.6,s.strokeStyle=`#0b131695`,s.stroke(a),s.lineWidth=_(V*.0066,1.7,3),s.strokeStyle=E,s.shadowColor=`#dfff0080`,s.shadowBlur=6,s.stroke(a),!t.matches){let[e,t,,n]=c[Math.floor(N/(2.7+D.km/4800)%1*160)];n&&(s.shadowColor=E,s.shadowBlur=12,J(e,t,5.3,`#e2ff0070`),J(e,t,2.8,`#fff`))}s.shadowBlur=0;let l=c[0],u=c.at(-1),d=l[1]<u[1];Y(l,w,d,!0),Y(u,D.city,!d,!1),s.restore()}function Z(e){if(A=0,!j||document.hidden||!V)return;let n=u(72,e-M),o=f(L-F)+f(R-I)>.035;if(!t.matches&&n<(k||o?13:31)){U();return}M=e,t.matches||(N+=n*.001,H+=n*.001);let s=t.matches||!o?1:1-c(-n/(k?39:242));F+=(L-F)*s,I+=(R-I)*s;let l=O.type===`webgl2`&&!x.hidden&&!t.matches?i(N*.26)*3.3:0;P=t.matches?0:P+(l-P)*(1-c(-n/135));let d=(F+P)*m,p=I*m,h=[i(d),r(d),i(p),r(p)];O.paint(z,B,V,h,H,!t.matches&&o),X(h),a.dataset.renderer!==O.type&&(a.dataset.renderer=O.type),t.matches||U()}new ResizeObserver(()=>{z=a.clientWidth,B=a.clientHeight,V=u(B,z)*.45;let e=u(2,devicePixelRatio);o.width=Math.round(z*e),o.height=Math.round(B*e),s.setTransform(e,0,0,e,0,0),U()}).observe(a),new IntersectionObserver(([e])=>{j=e.isIntersecting,U()}).observe(a),t.addEventListener(`change`,U),document.addEventListener(`visibilitychange`,U),document.fonts.ready.then(U);function Q(){n(a,e=>{O=e,x.hidden=!S.hidden,U()}).catch(()=>{x.hidden=!0,window.addEventListener(`online`,Q,{once:!0})})}Q()}export{b as earth};