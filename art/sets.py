"""Night Voyage • original cutaway sets for a WebGL music film. Blender 4.5."""
import bpy, random, math, os, sys
from math import sin, cos, pi, exp
from mathutils import Vector
from pathlib import Path
root=Path(__file__).resolve().parent
random.seed(49)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.render.engine='CYCLES'
sc.cycles.samples=24
sc.cycles.use_denoising=True
sc.cycles.max_bounces=4
sc.cycles.transparent_max_bounces=5
pref=bpy.context.preferences.addons['cycles'].preferences
try:
 pref.compute_device_type='OPTIX'
 pref.refresh_devices()
 for d in pref.devices: d.use=d.type=='OPTIX'
 if any(d.use for d in pref.devices):sc.cycles.device='GPU'
except: pass
sc.render.film_transparent=True
sc.render.image_settings.file_format='PNG'
sc.render.image_settings.color_mode='RGBA'
sc.render.resolution_percentage=100
sc.view_settings.view_transform='AgX'
sc.view_settings.look='AgX - Medium High Contrast'
sc.world=bpy.data.worlds.new('Blue hour')
sc.world.color=(.14,.25,.44)
def rgb(hex):
 return tuple((int(hex[i:i+2],16)/255)**2.2 for i in (0,2,4))
def mat(name,h,em=0,trans=0):
 m=bpy.data.materials.new(name);m.use_nodes=True
 p=m.node_tree.nodes.get('Principled BSDF')
 p.inputs['Base Color'].default_value=(*rgb(h),1)
 p.inputs['Roughness'].default_value=.64
 if em:
  p.inputs['Emission Color'].default_value=(*rgb(h),1)
  p.inputs['Emission Strength'].default_value=em
 if trans:
  n=m.node_tree.nodes
  t=n.new('ShaderNodeBsdfTranslucent');t.inputs[0].default_value=(*rgb(h),1)
  mix=n.new('ShaderNodeMixShader');mix.inputs[0].default_value=trans
  for src,dst in [(p.outputs[0],mix.inputs[1]),(t.outputs[0],mix.inputs[2]),(mix.outputs[0],n['Material Output'].inputs[0])]:
   m.node_tree.links.new(src,dst)
 return m
def put(data,name,loc=(0,0,0),m=None):
 ob=bpy.data.objects.new(name,data);sc.collection.objects.link(ob);ob.location=loc
 if m:data.materials.append(m)
 return ob
def mesh(name,v,faces,m):
 me=bpy.data.meshes.new(name);me.from_pydata(v,[],faces);me.update()
 return put(me,name,m=m)
def grid(name,U,V,func,m,smooth=False):
 ob=mesh(name,[func(i/U,j/V) for j in range(V+1) for i in range(U+1)],[(a,a+1,a+U+2,a+U+1) for j in range(V) for i in range(U) for a in [j*(U+1)+i]],m)
 if smooth:
  for p in ob.data.polygons:p.use_smooth=True
 return ob
def rope(ps,r,m,name='Rigging'):
 cu=bpy.data.curves.new(name,'CURVE');cu.dimensions='3D';cu.bevel_depth=r;cu.bevel_resolution=2
 s=cu.splines.new('POLY');s.points.add(len(ps)-1)
 for p,co in zip(s.points,ps):p.co=(*co,1)
 return put(cu,name,m=m)
def box(x,y,z,w,d,h,m,b=.02):
 bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z))
 ob=bpy.context.object;ob.dimensions=(w,d,h);ob.data.materials.append(m)
 if b:
  bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
  mod=ob.modifiers.new('Rounded corners','BEVEL');mod.width=b;mod.segments=2
 return ob
def orb(x,y,z,r,m,stretch=1):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=18,ring_count=12,radius=r,location=(x,y,z))
 ob=bpy.context.object;ob.scale.z=stretch;ob.data.materials.append(m)
def aim(o,t):o.rotation_euler=(Vector(t)-o.location).to_track_quat('-Z','Y').to_euler()
def light(xyz,power,col,size,target=None):
 data=bpy.data.lights.new('Glow','AREA' if target else 'POINT');data.color=rgb(col);data.energy=power
 o=put(data,'Light',xyz)
 if target:data.shape='DISK';data.size=size;aim(o,target)
 else:data.shadow_soft_size=size
def shoot(name,pos,target,w,h,width):
 cam=bpy.data.cameras.new(name);cam.type='ORTHO';cam.ortho_scale=width;cam.clip_end=400
 sc.camera=put(cam,name,pos);aim(sc.camera,target)
 sc.render.resolution_x=w;sc.render.resolution_y=h;sc.render.filepath=str(root/(name+'.png'))
 bpy.ops.wm.save_as_mainfile(filepath=str(root/(name+'.blend')))
 bpy.ops.render.render(write_still=True)
dark=mat('Black lacquer','201825')
bronze=mat('Brass','ebad56')
wood=mat('Cedar','89392c')
rim=mat('Sunlit rails','ffb053',.16)
trim=mat('Hull • deep blue','142d3e')
lamp=mat('Light','ffb03b',7)
hot=mat('Wick','ffed95',10)
wine=mat('Batten','602127')
if 'boat' in sys.argv:
 # Planks lofted along a shallow keel, with a raised stern and a fine bow.
 def rail(u,v,s):
  t=u*2-1
  return (6.2*t*(.85+.15*v),s*(.1+1.16*(1-t*t)**.62)*(.52+.48*v),-.48+1.61*v+.45*t**2+.54*t**6+.15*t)
 for s in [-1,1]:
  grid('Hull',72,15,lambda u,v:rail(u,v,s),trim,True)
  for v,a,m in [(.27,.09,wood),(.4,.035,rim),(.81,.055,bronze),(.96,.1,wood),(1,.045,rim)]:
   rope([rail(i/80,v,s) for i in range(81)],a,m,'Strake')
  for i in range(1,33):
   x,y,z=rail(i/33,1,s)
   rope([(x,y,z),(x,y,z+.29)],.023,wood)
  rope([(x,y,z+.29) for x,y,z in (rail(i/60,1,s) for i in range(61))],.026,bronze)
  for i in range(9):
   x,y,z=rail(.27+i*.055,.647,s); orb(x,y,z,.069,lamp)
 grid('Deck',64,2,lambda u,v:(rail(u,1,1)[0],rail(u,1,1)[1]*(v*2-1),rail(u,1,1)[2]),wood)
 # Stern deckhouse, golden cabin lights and lattice.
 box(-2.82,0,1.85,3.3,1.82,1.17,dark)
 for i in range(12):
  x=-4.28+i*.26
  box(x,-.92,1.935,.207,.04,.57,lamp if i%4!=0 else bronze)
 for z in (1.63,2.02,2.22): box(-2.8,-.96,z,3.2,.07,.045,wood)
 for j in range(4):
  box(-2.8,0,2.47+j*.1,3.9-j*.18,2.24-j*.42,.12,trim if j else wood)
 # The swinging lanterns are mounted on these davits at runtime.
 for x,z in [(-5.45,3.46),(4.92,3.23)]:
  rope([(x,0,1.4),(x,0,z),(x,-.74,z)],.042,wood)
  light((x,-.9,z-.54),19,'ff722a',.28)
 def sail(mx,base,H,W,R,red):
  # Keep only rigid fittings. The browser builds the cloth panels as separate meshes.
  rope([(mx,0,1),(mx-.4,0,base+H+1.56)],.089,wood,'Mast')
  rope([(mx+2,0,1.45),(mx-.4,-.06,base+H+1.13)],.013,bronze)
  orb(mx-.4,0,base+H+1.56,.115,bronze)
  return (mx-.4,0,base+H+1.13)
 a=sail(-.22,3.12,8.05,5.77,9,True)
 b=sail(4.05,2.14,6.05,4,7,False)
 rope([(-6.1,0,2),a,b,(6.96,0,2.65)],.022,wood)
 rope([(4,0,1.4),(7.2,0,2.73)],.056,wood)
 light((8,8,10),6200,'ffb55e',6,(0,0,6))
 light((-4,-7,10),1150,'90cfff',8,(0,0,4))
 light((4,-3,3),205,'ff7e29',3,(-2,0,2))
 shoot('Junk',(10,-48,12),(0,0,6.45),1152,1152,15.8)
if 'coast' in sys.argv:
 for obj in list(sc.objects): bpy.data.objects.remove(obj,do_unlink=True)
 from mathutils import noise
 # Island geometry in three receding planes. Their colours include aerial perspective.
 def n(x,y,z):return noise.noise(Vector((x,y,z)),noise_basis='PERLIN_NEW')
 def G(x,c,w):return exp(-((x-c)/w)**2)
 def hill(x,y,j):
  d=x-48
  r=[14*G(x,14,13)+8*G(x,38,15)+17*G(x,97,18)+3,11*G(x,7,17)+7*G(x,93,16)+2,6*G(x,1,17)+4*G(x,92,12)+.6,6*G(x,95,7)+3*G(x,84,4)+5*G(x,-3,9)-1.2][j]
  r*=1-.86*G(x,65,14)
  bumps=sum(n(x*.16*2**a,y*.18*2**a,2.4*j+2.38)*.56**a for a in range(6))
  return (.65 if j<2 else .9)*r*(1+.35*bumps)*exp(-.075*y*y)-.35
 for j,(h,tint) in enumerate([('6688a0',.54),('345777',.55),('153454',.47),('0d2035',.19)]):
  m=mat('Fog layer '+str(j),h,tint)
  def terrain(u,v):
   x=u*98-1; y=14*v-7
   return x-48,26-j*10+y,hill(x,y,j)
  grid('Headlands '+str(j),760,66,terrain,m)
  if j>1:
   vv=[];ff=[]
   for _ in range(1550):
    x=random.uniform(-1,97);y=random.uniform(-4,1);z=hill(x,y,j)
    if z<.18:continue
    y+=26-j*10; x-=48
    height=random.uniform(.28,1.32)*(.55 if j==2 else 1)
    for k in range(3):
     a=len(vv);size=(1-k*.16)*.18*height
     vv.extend([(x+size*cos(i*pi*.4),y+size*sin(i*pi*.4),z+height*(k*.25-.08)) for i in range(5)])
     vv.append((x,y,z+height*(.58+k*.22)))
     ff.extend((a+i,a+(i+1)%5,a+5) for i in range(5))
   mesh('Pine forest',vv,ff,m)
 # Beacon and its keeper's cottage on a rocky spur.
 x=37.1;y=-6.1
 stone=mat('Slate','17223b',.15); chalk=mat('Whitewash','e5d4ae',.05)
 for rad1,rad2,h,z,m in [(1.1,.8,1.8,1,stone),(.61,.38,3.35,3.45,chalk),(.51,.49,.54,4.29,wood),(.71,.71,.14,5.14,stone),(.36,.36,.63,5.52,lamp),(.68,.04,.53,6.09,wood)]:
  bpy.ops.mesh.primitive_cone_add(vertices=18,radius1=rad1,radius2=rad2,depth=h,location=(x,y,z));bpy.context.object.data.materials.append(m)
 for i in range(7):
  a=i*2*pi/7;box(x+.4*cos(a),y+.4*sin(a),5.55,.042,.042,.73,dark,0)
 light((x,y-1,5.56),55,'ff8c32',.4)
 for k in range(65):
  xx=random.choice([random.uniform(1,22),random.uniform(80,96)])
  yy=random.uniform(-4.5,-1.5);zz=hill(xx,yy,3)
  if zz<.17:continue
  xx-=48;yy-=4
  box(xx,yy,zz+.18,.67,.44,.41,stone,0)
  for p in (-.14,.14):box(xx+p,yy-.24,zz+.18,.098,.04,.14,lamp,0)
 light((16,-17,26),10770,'6faaf7',24,(0,0,4))
 light((12,38,19),18200,'ffd08c',15,(0,0,3))
 sc.cycles.samples=10
 shoot('Cape',(0,-75,12),(0,0,12),2880,720,96)

if "boat" in sys.argv and "coast" in sys.argv:
 import base64, json
 images=['data:image/png;base64,'+base64.b64encode((root/name).read_bytes()).decode('ascii') for name in ['Junk.png','Cape.png']]
 (root/'sets.js').write_text('const plates='+json.dumps(images)+';',encoding='utf8')



