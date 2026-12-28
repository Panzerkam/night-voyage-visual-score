'use strict';
const $=id=>document.getElementById(id),canvas=$('film');
const assets=[new Image(),new Image()];
const ready=Promise.all(assets.map(async(im,i)=>{im.src=plates[i];await im.decode()}));
// 噪声贴图各通道相互独立。纹理采样做双线性插值，远景自动选级。
let seed=2584;
const rand=()=> (seed=seed*16807%2147483647)/2147483647;
const noise=new Uint8Array(512*512*4);
for(let i=0;i<noise.length;i++)noise[i]=rand()*256;
const points=document.createElement('canvas');
points.width=2880; points.height=900;
const pen=points.getContext('2d');
pen.scale(3,3);
function star(x,y,r,a) {
 pen.fillStyle='rgba(255,251,220,'+a+')';
 pen.beginPath();pen.arc(x,y,r,0,tau);pen.fill();
}
for(let i=0;i<1650;i++)star(960*rand(),240*rand(),.13+rand()**4*.64,.16+.54*rand());
for(let i=0;i<24;i++){
 const x=960*rand(),y=8+175*rand(),r=.6+rand()*.85;
 star(x,y,r,.84);star(x,y,r*3,.09);
 pen.beginPath();pen.moveTo(x-3*r,y);pen.lineTo(x,y-r*.54);pen.lineTo(x+3*r,y);pen.lineTo(x,y+r*.54);
 pen.moveTo(x,y-4*r);pen.lineTo(x+r*.45,y);pen.lineTo(x,y+4*r);pen.lineTo(x-r*.45,y);pen.fillStyle='#ffebbd95';pen.fill();
}
const vert=`#version 300 es
void main(){
 vec2 v=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
 gl_Position=vec4(v*2.-1.,0.,1.);
}`;
const frag=`#version 300 es
precision highp float;
uniform sampler2D boat,coast,cloud,stars,rigged;
uniform vec2 dims;
uniform vec4 song;
uniform vec3 ship;
out vec4 outputPixel;
#define T song.x
#define R song.y
#define W song.z
#define S song.w
const float horizon=289.;
vec2 n(vec2 p){return texture(cloud,p/512.).rg-.5;}
float billows(vec2 p) {
 vec2 v=n(p);
 v+=n(2.1*p+v*.44)*.52;
 v+=n(4.15*p+v*.55)*.23;
 v+=n(9.5*p+v*.8)*.11;
 return v.x+v.y*.36;
}
float bell(float t){return exp(-t*t);}
vec3 lamp(vec2 p){
 vec2 b=p-vec2(851.,233.7);
 float l=length(b);
 float sweep=cos(1.04*T+.3);
 float reach=-b.x*sweep;
 float cone=bell((b.y+.058*reach)/(1.7+.064*abs(b.x)))*smoothstep(0.,16.,reach)
  *(1.-smoothstep(33.,226.,abs(b.x)))*sweep*sweep;
 float blink=pow(max(0.,sin(1.04*T+.3)),24.);
 return vec3(1.,.67,.36)*(.15*cone+(.31+.48*blink)*bell(l*.045)+.53*bell(l*.15)+1.6*bell(l*.33));
}
vec3 air(vec2 p){
 vec2 m=p-vec2(657.,169.);
 float md=length(m);
 vec3 blue=mix(vec3(.019,.042,.127),vec3(.08,.29,.43),smoothstep(-40.,255.,p.y));
 blue=mix(blue,vec3(.45,.58,.64),smoothstep(150.,325.,p.y));
 float dust=billows(p*vec2(.006,.025)+vec2(T*.6,0.));
 float haze=billows(p*vec2(.004,.007)+vec2(T*.11,15.));
 blue+=vec3(.018,.095,.092)*smoothstep(-.21,.47,haze)*bell((p.y-86.+p.x*.1)*.012);
 blue+=vec3(.18,.16,.21)*max(0.,dust)*smoothstep(0.,200.,p.y);
 vec3 glow=vec3(.96,.408,.167)*(.64*bell(md*.0063)+.14*bell(md*.0028));
 vec3 sky=blue+glow*(.96+.07*haze);
 vec4 st=texture(stars,p/vec2(960.,300.));
 sky+=st.rgb*st.a*(.81+.8*S)*(1.-smoothstep(112.,216.,p.y));
 if(md<R+1.){
  vec2 uv=m/R;
  float f=billows(uv*4.+3.)+.36*billows(uv*14.-17.)+.15*billows(uv*39.);
  vec3 face=mix(vec3(1.,.911,.65),vec3(1.,.51,.22),smoothstep(-.85,1.25,uv.y+.23*f));
  face+=vec3(.043,.085,.072)*f;
  sky=mix(sky,face,1.-smoothstep(R-.36,R+.36,md));
 }
 vec4 cape=texture(coast,(p-vec2(0.,horizon-240.))/vec2(960.,240.));
 if(p.y>horizon-240.) {
  vec3 rim=vec3(.88,.41,.19)*(.39*bell(md*.0053));
  vec3 rock=cape.rgb*vec3(.59,.59,.70)+rim*(.58+cape.g);
  sky=mix(sky,rock,cape.a);
 }
 return sky+lamp(p);
}
// Local boat coordinates. Pendulums swing from the two davits, not with the canvas.
vec4 lantern(vec4 under,vec2 p,vec2 hinge,float phase){
 vec2 d=p-hinge;
 float a=.26*sin(4.06*T+phase)+.127*sin(T*2.18-.61)+.047*sin(6.82*T+.54*phase);
 d=mat2(cos(a),-sin(a),sin(a),cos(a))*d;
 float cable=(1.-smoothstep(.28,.8,abs(d.x)))*step(0.,d.y)*step(d.y,8.);
 d.y-=11.;
 float r=length(d*vec2(1.,.81));
 float glow=bell(r/8.5)*.40;
 float bulb=1.-smoothstep(3.25,4.,r);
 float cap=(1.-smoothstep(2.4,3.,abs(d.x)))*(1.-smoothstep(.55,1.,abs(abs(d.y)-4.)));
 vec3 c=vec3(1.,.35,.035)*glow;
 c+=vec3(1.,.68,.17)*bulb*(.82+.14*cos(2.4*d.y));
 c+=vec3(.4,.39,.23)*bell(r/2.55);
 float mass=max(cable,cap);
 c=mix(c,vec3(.30,.099,.031),mass);
 float a0=max(mass,bulb);
 return vec4(under.rgb*under.a*(1.-a0)+c,under.a*(1.-a0)+a0+glow*(1.-under.a)*(1.-a0));
}
vec4 vessel(vec2 p) {
 vec2 v=p-ship.xy;
 float c=cos(ship.z),s=sin(ship.z);
 vec2 uv=mat2(c,-s,s,c)*v/292.+vec2(.5,.888);
 if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))return vec4(0.);
 vec4 hull=texture(boat,uv);
 vec4 cloth=texture(rigged,uv);
 hull.rgb*=vec3(.96,.83,.76);
 // The stays are in front of the canvas. Coverage of the cloth is premultiplied.
 float opacity=cloth.a+hull.a*(1.-cloth.a);
 vec3 paint=hull.rgb*hull.a+cloth.rgb*(1.-hull.a);
 vec2 local=(uv-vec2(.5,.888))*292.;
 vec4 tex=vec4(paint/max(.001,opacity),opacity);
 if(local.y>-63.&&local.y< -17.&&abs(local.x)>62.){
   vec2 hinge=local.x>0.?vec2(86.2,-50.77):vec2(-101.39,-59.15);
   vec4 lit=lantern(tex,local,hinge,local.x>0.?1.4:.32);
   tex=vec4(lit.rgb/max(.001,lit.a),lit.a);
 }
 return tex;
}
// Small breakers start at the bow. The two sides meet at a single moving waterline.
float contact(float x){return 2.*sin(x*.063-T*2.2)+1.2*sin(x*.15+T*3.3);}
vec3 breakers(vec2 p){
 float x=p.x, fall=p.y-contact(x);
 float roll=sin(2.18*T+.3);
 float crest=87.+2.8*sin(3.7*T)-roll*2.;
 float dist=crest-x;
 float zone=bell(dist/16.)+.32*bell((dist-34.)/50.);
 float f=fall+zone*2.7-.025*abs(dist);
 vec2 froth=n(vec2((x+32.*T)*.37,p.y*.91-T*1.8));
 float lacy=smoothstep(-.22,.29,froth.x+froth.y*.59);
 float foam=zone*bell((f+froth.y*3.1)/(2.8+zone))*lacy;
 foam+=.44*bell((f+froth.x*2.9)/1.55)*zone;
 foam+=.37*bell((dist-178.)/21.)*bell((fall-1.5+froth.y*4.)/2.5)*lacy;
 if(abs(dist)<27.){
  for(int i=0;i<16;++i){
   float k=float(i);
   float phase=fract((T+.21)*2.37+k*.618);
   float speed=sin(k*4.13+floor((T+.21)*2.37+k*.618)*.77);
   float dx=phase*(17.*speed-4.)+6.*cos(k*3.91);
   float dy=-4.*phase*(1.-phase)*(5.5+3.8*cos(1.69*k)+2.4*roll);
   vec2 pos=vec2(x-(crest+dx),p.y-contact(crest)-dy+1.4);
   float rad=.3+.67*(1.-phase);
   foam+=.89*bell(length(pos)/rad)*sin(phase*3.14159);
  }
 }
 return vec3(.66,.89,.97)*min(.94,foam);
}
vec3 ocean(vec2 p){
 float z=(p.y-horizon)/251.,d=z+.105;
 vec2 u=vec2((p.x-490.)*.008/d,6./d);
 vec2 A=n(u*vec2(.28,1.15)+vec2(T*.7,T*.48));
 vec2 B=n(u*vec2(.8,2.5)+vec2(-T*.6,T*.81)+A*.66);
 vec2 C=n(u*vec2(2.4,7.6)+vec2(T*.43,T*1.28)+B*.5);
 vec2 D=n(u*vec2(7.,16.)+vec2(-T,T*1.5));
 float swell=sin(u.x*.56+u.y*1.27+T*1.3+A.y)+.49*sin(u.x*1.49-u.y*1.79+T*.9+B.y);
 vec2 wave=(A*.30+B*.59+C*.43+D*.21);
 vec2 fine=n(u*vec2(18.,40.)+vec2(-T*2.2,1.54*T)+D*1.3);
 wave+=(D*.06+fine*.19)*smoothstep(.15,.75,z);
 float slope=wave.x+swell*(.077+.005*W);
 vec3 water=mix(vec3(.052,.25,.34),vec3(.012,.043,.126),smoothstep(0.,.83,z));
 water+=vec3(.065,.21,.21)*slope+vec3(.018,.15,.14)*max(0.,swell-.49);
 vec2 ref=vec2(p.x+wave.y*(42.+z*219.),horizon-(p.y-horizon)*1.22+slope*(144.+z*220.));
 vec4 cr=texture(coast,vec2(ref.x/960.,(ref.y-horizon+240.)/240.));
 water=mix(water,vec3(.018,.069,.132)+cr.rgb*.25,cr.a*.81*(1.-smoothstep(.1,.72,z)));
 float pathWidth=R*(.58+.54*z);
 float dx=ref.x-657.;
 float light=(slope+.33*wave.y)*.96;
 float glitter=smoothstep(-.14,.05,light-.19+.12*cos(z*6.)-.39*z);
 float disc=bell(dx/pathWidth);
 float gloss=bell(dx/(pathWidth*2.7));
 water+=vec3(.84,.37,.135)*(gloss*.21+disc*(.24+.39*wave.x))*(1.-z*.62);
 water+=vec3(1.,.61,.26)*disc*glitter*(.88+1.21*light);
 water+=vec3(1.,.69,.34)*bell(dx/(.48*pathWidth))*smoothstep(.03,.26,light)*(1.-z);
 water+=vec3(.99,.46,.14)*bell((ref.x-851.)/(8.+z*32.))*smoothstep(.025,.3,slope)*(1.-z)*1.33;
 vec2 rel=p-ship.xy;
 float tail=rel.y-ship.z*rel.x;
 if(tail>0.&&abs(rel.x)<200.){
  vec2 reflected=ship.xy+vec2(rel.x+wave.y*(17.+.38*tail),rel.y-2.*tail+slope*min(tail,64.));
  vec4 b=vessel(reflected);
  water=mix(water,b.rgb*vec3(.51,.38,.31)+vec3(.01,.025,.048),b.a*(1.-smoothstep(0.,193.,tail))*.92);
 }
 water+=vec3(.20,.43,.51)*smoothstep(.25,.65,slope)*smoothstep(.0,.44,z)*(.7+fine.y);
 float wake=abs(tail-5.-abs(rel.x-109.)*.074+wave.x*9.);
 water+=vec3(.62,.91,.93)*bell(wake/5.)*smoothstep(-.24,.29,wave.y+.07)*(1.-smoothstep(96.,223.,abs(rel.x)))*.69;
 return water;
}
void main(){
 vec2 p=vec2(gl_FragCoord.x,dims.y-gl_FragCoord.y)*vec2(960.,540.)/dims;
 vec3 color=p.y<horizon?air(p):ocean(p);
 vec2 q=p-ship.xy;
 if(abs(q.x)<166.&&q.y<25.){
  vec4 b=vessel(p);
  float cut=q.y-ship.z*q.x-contact(q.x);
  color=mix(color,b.rgb,b.a*(1.-smoothstep(-1.,1.,cut)));
  float cabin=length(q-vec2(-53.,-22.));
  color+=vec3(.99,.37,.055)*(.19+.015*sin(3.25*T)+.009*sin(7.4*T))*bell(cabin/27.);
 }
 vec2 bow=vec2(q.x,q.y-ship.z*q.x);
 if(abs(bow.y)<18.&&abs(bow.x)<135.)color+=breakers(bow);
 color*=1.-.14*pow(length((p-vec2(480.,270.))/vec2(540.,405.)),2.);
 outputPixel=vec4(color,1.);
}`;
function makePainter(surface) {
 const gl=surface.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:true});
 if(!gl)throw Error('需启用 WebGL 2');
 const program=gl.createProgram();
 for(const [type,source] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,frag]]){
  const sh=gl.createShader(type);
  gl.shaderSource(sh,source);
  gl.compileShader(sh);
  if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
  gl.attachShader(program,sh);
 }
 gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 gl.useProgram(program);
 const loc=name=>gl.getUniformLocation(program,name);
 for(const [i,name] of ['boat','coast','cloud','stars'].entries()){
  gl.activeTexture(gl.TEXTURE0+i);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  if(i===2) gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,512,512,0,gl.RGBA,gl.UNSIGNED_BYTE,noise);
  else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,i===3?points:assets[i]);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  for(const dir of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,dir,i===2?gl.REPEAT:gl.CLAMP_TO_EDGE);
  gl.uniform1i(loc(name),i);
 }
 const wind=createRig(gl);
 gl.uniform1i(loc('rigged'),4);
 const dims=loc('dims'),song=loc('song'),ship=loc('ship');
 return function draw(frame,on=active) {
  const {radius,crest,spark}=score(frame,on);
  const t=frame/fps;
  wind(t); gl.useProgram(program);
  gl.viewport(0,0,surface.width,surface.height);
  gl.uniform2f(dims,surface.width,surface.height);
  gl.uniform4f(song,t,radius,crest,spark);
  gl.uniform3f(ship,271+frame*.47,365+5.8*Math.sin(t*2.18)+(.9+crest*.09)*Math.sin(4*t),.028*Math.cos(2.18*t)+.012*Math.sin(t*3.6));
  gl.drawArrays(gl.TRIANGLES,0,3);
 };
}
let draw;
