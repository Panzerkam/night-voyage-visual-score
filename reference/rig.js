'use strict';
// Rig in the same world units and orthographic camera basis as art/sets.py.
// The mesh pivots about the mast. Wind travels from the sleeve to the free edge.
const rigVertex=`#version 300 es
precision highp float;
layout(location=0) in vec2 st;
uniform float seconds;
uniform highp int part;
out vec2 uv;
out vec3 xyz;
out float gust;
const float pi=3.14159265;
void main(){
 bool aft=(part==0 || part==2);
 bool flag=part>=2;
 float u=st.x, v=st.y;
 float H=aft?8.05:6.05, base=aft?3.12:2.14;
 float mx=aft?-.22:4.05;
 float peak=base+H+1.56;
 float width=aft?5.77:3.65;
 float rows=aft?9.:7.;
 float t=seconds-(aft?.21:0.);
 float impulse=t*2.68+.34*sin(t*1.85);
 gust=.50+.32*sin(impulse)+.18*sin(5.61*t+.9);
 vec3 p;
 if(flag) {
  // Integrate a travelling bend along an inextensible ribbon.
  float len=(aft?2.67:1.98)*(1.-.29*(1.-abs(2.*v-1.)));
  float h=aft?.59:.47;
  float s=u*len;
  float dy=0., dz=0., dx=0.;
  for(int i=0;i<10;++i){
    float l=s*(float(i)+.5)*.1;
    float ph=5.4*l-12.4*t+.46*sin(t*2.5);
    float b=.60*sin(ph)+.22*sin(7.1*l-16.*t);
    float a=.47*sin(ph+1.)+.26*sin(3.7*l-t*8.)-.13+.21*gust;
    dx+=cos(a)*cos(b);dy+=sin(b)*cos(a);dz+=sin(a);
  }
  p=vec3(mx-.4,0.,peak-.12-h*(1.-v))+vec3(-dx,dy,dz)*s*.1;
 } else {
  float z=base+v*(H-.49);
  float span=width*(1.-.58*v*v*v+.047*sin(pi*v));
  float sleeve=(aft?.87:.88)-.19*v;
  float a=(u-sleeve)*span;
  float free=abs(u-sleeve)/sleeve;
  float ph=impulse-1.27*free+1.08*v;
  float drive=.5+.36*sin(ph)+.14*sin(5.61*t-2.4*free+v);
  float rib=sin(pi*v*rows);
  float edge=smoothstep(.4,1.,free);
  
  float theta=.14+.43*drive+.045*sin(7.3*t+4.1*v);
  float pull=.5+.5*sin(9.7*t+4.*v+5.*u);
  float billow=sin(pi*clamp(u/sleeve,0.,1.))*
    (.18+.66*drive+.18*sin(v*pi)+.19*rib*rib);
  // Angular movement around the spar, plus flex of the unsupported hem.
  float flutter=sin(11.*t+6.*u-9.*v)*edge;
  z+=(sleeve-u)*(.47+.24*v)+edge*(.28*sin(ph+1.5)+.105*flutter)
    +.105*billow+.11*free*sin(4.8*t+v*2.9);
  z-=smoothstep(.82,1.,v)*free*.17;
  float mast=mx-.4*(z-1.)/(peak-1.);
  p=vec3(mast+a*cos(theta)+.095*flutter,
         .11-a*sin(theta)+billow+.23*flutter+.05*pull*rib*rib*free,z);
 }
 uv=st;xyz=p;
 vec3 front=normalize(vec3(10.,-48.,5.55));
 vec3 right=normalize(vec3(48.,10.,0.));
 vec3 up=cross(front,right);
 vec3 rel=p-vec3(0.,0.,6.45);
 gl_Position=vec4(dot(right,rel)/7.9,-dot(up,rel)/7.9,0.,1.);
}`;
const rigFragment=`#version 300 es
precision highp float;
uniform highp int part;
in vec2 uv;
in vec3 xyz;
in float gust;
out vec4 pixel;
float seam(float d,float w){
 float a=max(fwidth(d)*.7,.0002);
 return 1.-smoothstep(w-a,w+a,abs(d));
}
void main(){
 bool red=part==0;
 vec3 normal=normalize(cross(dFdx(xyz),dFdy(xyz)));
 if(normal.y>0.)normal=-normal;
 float sheen=dot(normal,normalize(vec3(.73,-.45,.52)));
 float rim=dot(normal,normalize(vec3(-.62,-.42,-.46)));
 float light=clamp(.44+.50*sheen+.26*rim,.03,1.);
 float edge=min(uv.x,1.-uv.x);
 if(part>=2){
   vec3 flag=mix(vec3(.51,.052,.029),vec3(1.,.36,.107),light);
   flag=mix(flag,vec3(1.,.71,.32),seam(uv.y-.85,.023)*.6);
   pixel=vec4(flag,1.);
   return;
 }
 float ribs=red?9.:7.;
 float panel=uv.y*ribs;
 float rib=panel-floor(panel+.5);
 float warp=sin(uv.x*39.+uv.y*4.)*.013+sin(uv.x*97.-uv.y*4.)*.009;
 float lit=clamp(light+.085*uv.y+.055*gust+warp,.0,1.);
 vec3 fabric=red?mix(vec3(.42,.037,.013),vec3(1.,.38,.16),lit):
                 mix(vec3(.66,.305,.145),vec3(1.,.94,.735),lit);
 float fold=uv.x*5.-floor(uv.x*5.+.5);
 fabric*=1.-.15*seam(fold,.007)-.06*seam(rib-.06,.025);
 vec3 binding=red?vec3(.32,.052,.03):vec3(.60,.285,.093);
 fabric=mix(fabric,binding,max(seam(rib,.024),seam(edge,.0055))*.94);
 fabric+=vec3(.18,.096,.05)*seam(rib+.044,.009);
 fabric=mix(fabric,vec3(.995,.686,.34),seam(uv.x-.022,.004)*.73);
 pixel=vec4(fabric,1.);
}`;

function createRig(gl){
 const prog=gl.createProgram();
 for(const [type,src] of [[gl.VERTEX_SHADER,rigVertex],[gl.FRAGMENT_SHADER,rigFragment]]){
  const shader=gl.createShader(type);
  gl.shaderSource(shader,src);gl.compileShader(shader);
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
  gl.attachShader(prog,shader);
 }
 gl.linkProgram(prog);
 if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
 const t=gl.getUniformLocation(prog,'seconds'),part=gl.getUniformLocation(prog,'part');
 function grid(cols,rows){
  const va=gl.createVertexArray(),v=[],ix=[];
  gl.bindVertexArray(va);
  for(let y=0;y<=rows;y++)for(let x=0;x<=cols;x++){
   v.push(x/cols,y/rows);
   if(y<rows&&x<cols){
    const i=y*(cols+1)+x;
    ix.push(i,i+1,i+cols+1,i+cols+1,i+1,i+cols+2);
   }
  }
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(v),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(ix),gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  return ()=>{gl.bindVertexArray(va);gl.drawElements(gl.TRIANGLES,ix.length,gl.UNSIGNED_SHORT,0)};
 }
 const pieces=[grid(36,72),grid(32,56),grid(44,8),grid(38,8)];
 const side=768,fb=gl.createFramebuffer();
 gl.activeTexture(gl.TEXTURE4);
 gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
 gl.texStorage2D(gl.TEXTURE_2D,4,gl.RGBA8,side,side);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAX_LEVEL,3);
 gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
 gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,gl.getParameter(gl.TEXTURE_BINDING_2D),0);
 if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Rig framebuffer unavailable');
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);
 return seconds=>{
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
  gl.viewport(0,0,side,side);
  gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
  gl.useProgram(prog);gl.uniform1f(t,seconds);
  pieces.forEach((render,i)=>{gl.uniform1i(part,i);render()});
  gl.bindVertexArray(null);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  gl.generateMipmap(gl.TEXTURE_2D);
 };
}
