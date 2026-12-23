# assa a luz de cada grupo e grava bake.npz: python bake.py --full (sem --full, refaz só as peças pequenas)
from scene import *
import time
D=AQUI
s,O,G=build(); t0=time.time()
RES=dict(floor=(384,768),roof=(192,384),far=(256,128),near=(128,64),left=(384,64),right=(384,64))
fs=grid('fsofa',lambda u,v:(-2.7+5.4*u,SOFA_Y-2.2+4.4*v,.002),1,1); fs.data.materials.append(mat('m_fs',(.16,.3,.3)))
if fs.data.polygons[0].normal.z<0: fs.data.flip_normals()
O['fsofa']=fs; RES['fsofa']=(256,208)
PROPS=['clock','clockface','clockhand','rframe','rgrip','rstring','plates','bar']
PERD=['controle','botoes','moedas','pipoca','bolavelha']
VERT=['steel','lamps','chairs','posts','band','sofa','legs','cloud']+PROPS+PERD
IM={}
for k,(w,h) in RES.items():
    im=bpy.data.images.new('b_'+k,w,h,float_buffer=True); IM[k]=im; m=O[k].data.materials[0]; n=m.node_tree.nodes.new('ShaderNodeTexImage'); n.image=im; m.node_tree.nodes.active=n; n.select=True
for k in VERT:
    a=O[k].data.color_attributes.new(name='b',type='FLOAT_COLOR',domain='POINT'); O[k].data.color_attributes.active_color=a
def show(**kw):
    for k,v in kw.items():
        for n in {'sofa':['sofa','legs'],'props':PROPS,'cloud':['cloud'],'fsofa':['fsofa'],'perd':PERD}[k]: O[n].hide_render=not v
def light(g):
    for k,l in G.items():
        for o in l: o.hide_render=(k!=g)
OUT={}
def bake(names,tgt,g,tag='',spp=128):
    s.cycles.samples=spp; light(g)
    for o in bpy.context.selected_objects: o.select_set(False)
    for n in names: O[n].select_set(True)
    bpy.context.view_layer.objects.active=O[names[0]]
    bpy.ops.object.bake(type='DIFFUSE',pass_filter={'DIRECT','INDIRECT'},target=tgt,margin=3,use_clear=True)
    for n in names:
        if tgt=='IMAGE_TEXTURES':
            w,h=RES[n]; b=np.empty(w*h*4,np.float32); IM[n].pixels.foreach_get(b); OUT[f'i_{n}{tag}_{g}']=b.reshape(h,w,4)[...,:3].mean(-1)
        else:
            a=O[n].data.color_attributes['b']; b=np.empty(len(a.data)*4,np.float32); a.data.foreach_get('color',b); OUT[f'v_{n}_{g}']=b.reshape(-1,4)[:,:3].mean(-1)
    print(g,names[:3],round(time.time()-t0),flush=True)
ck=O['clockface'].data
import mathutils
print('face normal',(O['clockface'].matrix_world.to_3x3()@ck.polygons[0].normal))
if (O['clockface'].matrix_world.to_3x3()@ck.polygons[0].normal).y>0: ck.flip_normals()
FULL='--full' in sys.argv
if not FULL: OLD=np.load(D+'/bake.npz'); OUT.update({k:OLD[k] for k in OLD.files if k.startswith('i_')})
for g in 'SFN':
    show(sofa=False,props=False,cloud=False,fsofa=False,perd=True); bake(PERD,'VERTEX_COLORS',g,spp=256); show(perd=False)
    if FULL: bake(['floor','roof','far','near','left','right'],'IMAGE_TEXTURES',g,spp=160)
    bake(['steel','lamps','chairs','posts','band'],'VERTEX_COLORS',g,spp=256)
    if FULL:
        show(fsofa=True); bake(['fsofa'],'IMAGE_TEXTURES',g,'0',spp=160); show(sofa=True); bake(['fsofa'],'IMAGE_TEXTURES',g,'1',spp=160)
    show(fsofa=False,sofa=True); bake(['sofa','legs'],'VERTEX_COLORS',g,spp=384)
    show(props=True); bake(PROPS,'VERTEX_COLORS',g,spp=256); show(cloud=True); bake(['cloud'],'VERTEX_COLORS',g,spp=256)
for k,o in O.items():
    me=o.data; n=len(me.vertices); p=np.empty(n*3,np.float32); me.vertices.foreach_get('co',p)
    me.calc_loop_triangles(); t=np.empty(len(me.loop_triangles)*3,np.int32); me.loop_triangles.foreach_get('vertices',t)
    OUT['p_'+k]=p.reshape(-1,3); OUT['t_'+k]=t.reshape(-1,3); OUT['m_'+k]=np.array(o.matrix_world)
    if me.uv_layers:
        uv=np.zeros((n,2),np.float32)
        for l in me.loops: uv[l.vertex_index]=me.uv_layers[0].data[l.index].uv
        OUT['u_'+k]=uv
np.savez_compressed(D+'/bake.npz',**OUT); print('DONE',round(time.time()-t0))
