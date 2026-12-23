# desenha a maquete da seção de endereço: python maquete.py --final
from scene import *
import sys, random
Q='--final' in sys.argv
s,O,G=build()
for k in('floor','roof','far','near','left','right','fsofa'):
    if k in O: bpy.data.objects.remove(O.pop(k),do_unlink=True)
for g in G.values():
    for l in g: bpy.data.objects.remove(l,do_unlink=True)
def srgb(h,rough=.75,name=None): 
    m=bpy.data.materials.new(name or h); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*lin(h),1); b.inputs['Roughness'].default_value=rough; b.inputs['Specular IOR Level'].default_value=.25; return m
BR=srgb('#F4F8F7'); TU=srgb('#21BDA5'); TE=srgb('#157f6e'); CI=srgb('#4AC9CF'); PR=srgb('#10201d'); CZ=srgb('#A7AAB3'); AS=srgb('#26332f'); GR=srgb('#c9d1d0'); W2=srgb('#ffffff')
def put(m,name,mt,**k): o=m.obj(name,**k); o.data.materials.append(mt); return o
o=O['steel']; me=o.data; import bmesh
bm=bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); vis=set(); rem=[]
for f0 in bm.faces:
    if f0.index in vis: continue
    ilha=[f0]; vis.add(f0.index); k=0
    while k<len(ilha):
        for e in ilha[k].edges:
            for f in e.link_faces:
                if f.index not in vis: vis.add(f.index); ilha.append(f)
        k+=1
    ys=[v.co.y for f in ilha for v in f.verts]
    if max(ys)-min(ys)>1.2: rem+=ilha
bmesh.ops.delete(bm,geom=rem,context='FACES'); bm.to_mesh(me); bm.free()
# base, calçada, rua
X0,X1,Y0,Y1=-10.6,9.7,-26.6,19.2
m=M(); m.rbox(((X0+X1)/2,(Y0+Y1)/2,-.55),(X1-X0,Y1-Y0,1.0),.12,n=2,k=3); put(m,'base',BR,smooth=False)
m=M(); m.box(((X0+X1)/2,-24.75,-.045),(X1-X0-.0,3.7,.012)); put(m,'rua',AS)
m=M(); m.box(((X0+X1)/2,-20.75,.0),(X1-X0,4.3,.14)); put(m,'calcada',GR)
m=M()
for i in range(9): m.box((X0+1.4+i*2.3,-24.75,-.034),(1.1,.13,.012))
put(m,'faixa',W2)
m=M()
for i in range(10): m.box((X0+2.03*(i+1),-20.75,.071),(.035,4.3,.004))
put(m,'junta',CZ)
# piso
m=M(); m.box((0,0,.0),(18,37,.02)); put(m,'fora',TE)
m=M(); m.box((0,0,.012),(10.97,23.77,.004)); put(m,'dentro',CI)
L=M(); z=.018
def ln(x0,x1,y0,y1): L.box(((x0+x1)/2,(y0+y1)/2,z),(abs(x1-x0),abs(y1-y0),.006))
w=.11
for sx in(-1,1): ln(sx*5.485-w/2,sx*5.485+w/2,-11.885,11.885); ln(sx*4.115-w/2,sx*4.115+w/2,-11.885,11.885)
for sy in(-1,1): ln(-5.54,5.54,sy*11.885-.08,sy*11.885+.08); ln(-4.115,4.115,sy*6.4-w/2,sy*6.4+w/2); ln(-w/2,w/2,sy*11.885-(.45 if sy>0 else 0),sy*11.885+(0 if sy>0 else .45))
ln(-w/2,w/2,-6.4,6.4); put(L,'linhas',W2)
# paredes: as do fundo inteiras, as da frente cortadas baixinho
T=.28
def oit(y,z0,mt,name,h0=0,x0=-9,x1=9):
    m=M(); n=28; V=[]; 
    for i in range(n+1):
        x=x0+(x1-x0)*i/n
        for yy in(y,y+T): V+= [(x,yy,h0),(x,yy,z0 if z0 else zr(x))]
    F=[]
    for i in range(n):
        a=i*4; b=a+4; F+=[(a,b,b+1,a+1),(a+2,a+3,b+3,b+2),(a+1,b+1,b+3,a+3),(a,a+2,b+2,b)]
    F+=[(0,1,3,2),(n*4,n*4+2,n*4+3,n*4+1)]; m.add(V,F); return put(m,name,mt,out=True)
oit(18.5,0,BR,'pfundo')
m=M(); m.box((0,18.49,1.55),(18,.03,3.1)); put(m,'faixaf',TU); m=M(); m.box((0,18.475,3.15),(18,.03,.12)); put(m,'frisof',W2)
m=M()
for i in(-1,0,1):
    for k in range(6): m.box((i*5.1,18.47,3.98+k*.15),(2.7,.03,.075))
put(m,'jan',PR)
m=M(); m.box((9+T/2,0,3.0),(T,37+T*2,6.0)); put(m,'pdir',BR); m=M(); m.box((8.99,0,.55),(.03,37,1.1)); put(m,'faixad',TU)
m=M(); m.box((-9-T/2,0,.2),(T,37+T*2,.4)); put(m,'pesq',BR)
m=M(); m.box((-6.2,-18.5-T/2,.2),(5.6+.0,T,.4)); m.box((4.4,-18.5-T/2,.2),(9.2,T,.4)); put(m,'pfrente',BR)
# painel redondo da logo
import json
disc=M(); disc.lathe((8.94,0,2.95),[(0,.03),(1.5,.03),(1.5,-.03)],64,Matrix.Rotation(-math.pi/2,3,'Y')); d=put(disc,'disco',PR,out=True)
me=bpy.data.meshes.new('logo'); me.from_pydata([(8.88,1.5,2.95-1.5),(8.88,-1.5,2.95-1.5),(8.88,-1.5,2.95+1.5),(8.88,1.5,2.95+1.5)],[],[(0,1,2,3)]); uv=me.uv_layers.new(); 
for i,c in enumerate([(0,0),(1,0),(1,1),(0,1)]): uv.data[i].uv=c
lo=bpy.data.objects.new('logo',me); bpy.context.collection.objects.link(lo); mt=bpy.data.materials.new('logo'); mt.use_nodes=True; nt=mt.node_tree; b=nt.nodes['Principled BSDF']; tx=nt.nodes.new('ShaderNodeTexImage'); tx.image=bpy.data.images.load(AQUI+'/logo_tex.png'); nt.links.new(tx.outputs['Color'],b.inputs['Base Color']); nt.links.new(tx.outputs['Alpha'],b.inputs['Alpha']); b.inputs['Roughness'].default_value=.8; me.materials.append(mt)
# rede
N=M(); st=.16
for i in range(int(12.8/st)+1): N.box((-6.4+i*st,0,.48),(.014,.014,.9))
for k in range(6): N.box((0,0,.1+k*st),(12.8,.014,.014))
put(N,'malha',PR)
for k,mm in dict(steel=PR,lamps=PR,chairs=PR,posts=TU,band=W2,sofa=CZ,legs=PR,cloud=W2,clock=TU,clockface=W2,clockhand=PR,rframe=CI,rgrip=W2,rstring=W2,plates=PR,bar=CZ,controle=PR,botoes=CI,moedas=CZ,pipoca=W2,bolavelha=CZ).items(): O[k].data.materials.clear(); O[k].data.materials.append(mm)
# o sofá do lado de fora, de pernas para o ar, na chuva
E_=bpy.data.objects.new('E',None); bpy.context.collection.objects.link(E_); E_.location=(0,SOFA_Y,0)
bpy.context.view_layer.update()
def par(o,e): o.parent=e; o.matrix_parent_inverse=e.matrix_world.inverted()
for k in('sofa','legs'): par(O[k],E_)
esc=1.55; E_.scale=(esc,)*3; E_.location=(-6.3,-21.6,.07+1.02); E_.rotation_euler=(math.radians(-90),0,math.radians(-38))
C_=bpy.data.objects.new('C',None); bpy.context.collection.objects.link(C_); C_.location=O['cloud'].location; bpy.context.view_layer.update(); par(O['cloud'],C_); C_.location=(-5.9,-21.2,6.1); C_.scale=(1.75,)*3; C_.rotation_euler=(0,0,math.radians(-30))
random.seed(3); R=M()
for i in range(46): x=-5.9+random.uniform(-1.7,1.7); y=-21.2+random.uniform(-.9,.9); zz=random.uniform(1.6,5.0); R.beam((x,y,zz),(x,y,zz+.5),.05)
put(R,'chuva',W2 if False else CI)
for k in('clock','clockface','clockhand','rframe','rgrip','rstring','plates','bar','controle','botoes','moedas','pipoca','bolavelha'): O[k].hide_render=True
# raquete e bolas dentro da quadra: é ali que o jogo está
def bola(x,y,r=.24,z0=0):
    b=M(); b.lathe((x,y,r+z0),[(r*math.sin(math.pi*h/16)+1e-4,-r*math.cos(math.pi*h/16)) for h in range(17)],28); put(b,'b',W2,smooth=True)
bola(-2.6,-9.4); bola(2.3,-3.2); bola(1.2,9.6); bola(-3.2,-20.1,z0=.07)
# nome da rua e número, pintados no chão
fnt=bpy.data.fonts.load(AQUI+'/arch62.ttf')
def txt(t,loc,size,mt,rot=0,al='LEFT'):
    c=bpy.data.curves.new(t,'FONT'); c.body=t; c.font=fnt; c.size=size; c.extrude=.006; c.align_x=al; c.align_y='CENTER'; o=bpy.data.objects.new(t,c); bpy.context.collection.objects.link(o); o.location=loc; o.rotation_euler=(0,0,rot); c.materials.append(mt); return o
txt('117',(-1.2,-20.75,.075),3.6,PR)
# luz
w=s.world.node_tree.nodes['Background']; w.inputs[0].default_value=(.86,.96,1,1); w.inputs[1].default_value=.62
d=bpy.data.lights.new('sol','SUN'); d.energy=3.1; d.angle=math.radians(5); d.color=(1,.97,.92); l=bpy.data.objects.new('sol',d); l.rotation_euler=(Vector((.62,.36,-1.05))).to_track_quat('-Z','Y').to_euler(); bpy.context.collection.objects.link(l)
# câmera isométrica
c=bpy.data.cameras.new('iso'); o=bpy.data.objects.new('iso',c); bpy.context.collection.objects.link(o); c.type='ORTHO'
az,el=math.radians(-138),math.radians(37); t=Vector((-.45,-3.7,1.0)); dr=Vector((math.sin(az)*math.cos(el)*1.0,math.cos(az)*math.cos(el),math.sin(el))); o.location=t+dr*90; o.rotation_euler=(-dr).to_track_quat('-Z','Y').to_euler(); c.ortho_scale=47.5; c.clip_end=300; s.camera=o
s.render.film_transparent=True; s.view_settings.view_transform='Standard'; s.view_settings.exposure=-.12
s.render.resolution_x,s.render.resolution_y=(1800,1500) if Q else (900,750); s.cycles.samples=96 if Q else 20; s.cycles.use_denoising=True; s.cycles.use_adaptive_sampling=True
s.render.image_settings.file_format='PNG'; s.render.image_settings.color_mode='RGBA'; s.render.filepath=AQUI+'/maquete.png'
bpy.ops.render.render(write_still=True); print('MAQUETE OK')
