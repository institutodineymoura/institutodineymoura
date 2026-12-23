# monta a quadra, o sofá e as luzes (S = foco do sofá, F = refletores do fundo, N = refletores de perto)
import os, sys; AQUI=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,AQUI)
from geo import *
def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.device='CPU'; s.cycles.max_bounces=5; s.cycles.diffuse_bounces=4
    s.world=bpy.data.worlds.new('w'); s.world.use_nodes=True; s.world.node_tree.nodes['Background'].inputs[1].default_value=0
    O=room()
    O['steel']=steel(); O['lamps'],LP=lamps(); O['chairs']=chairs(); O['posts']=netposts(); O['band']=netband()
    O['sofa'],O['legs']=sofa()
    for k in('sofa','legs'): O[k].scale=(SOFA_S,)*3; O[k].location=(0,SOFA_Y,0)
    P={}
    P['cloud']=cloud(); P['clock'],P['clockface'],P['clockhand']=clock(); P['rframe'],P['rgrip'],P['rstring']=racket(); P['plates'],P['bar']=dumbbell()
    S=SOFA_S
    def place(names,loc,rot=(0,0,0),sc=1):
        for n in names: P[n].location=loc; P[n].rotation_euler=rot; P[n].scale=(sc,)*3
    place(['cloud'],(-.1*S,SOFA_Y+.1,2.62),sc=1.0)
    place(['clock','clockface','clockhand'],(-.98*S,SOFA_Y-.12,.72*S+.345),(0,0,math.radians(-14)),1.25)
    place(['rframe','rgrip','rstring'],(.5*S,SOFA_Y+.055,1.455),(math.radians(-24),math.radians(9),math.radians(6)),1.45)
    place(['plates','bar'],(-.36*S,SOFA_Y-.16*S,.575*S+.14*1.25),(0,0,math.radians(16)),1.25)
    PD=dict(zip(('controle','botoes','moedas','pipoca','bolavelha'),perdidos()))
    for o in PD.values(): o.location=(0,SOFA_Y,0)
    P.update(PD)
    O.update(P)
    A=dict(floor=(.16,.3,.3),roof=(.2,.22,.23),far=(.16,.3,.28),near=(.2,.24,.25),left=(.2,.24,.25),right=(.2,.24,.25),steel=(.32,.34,.36),lamps=(.3,.3,.32),chairs=(.05,.05,.05),posts=(.1,.3,.27),band=(.85,.85,.85),sofa=(.42,.43,.48),legs=(.12,.12,.13),cloud=(.8,.82,.85),clock=lin('#21BDA5'),clockface=(.9,.9,.9),clockhand=(.03,.05,.05),rframe=lin('#4AC9CF'),rgrip=(.9,.9,.9),rstring=(.9,.9,.9),plates=(.12,.13,.15),bar=(.6,.62,.66),controle=(.05,.06,.07),botoes=(.7,.75,.78),moedas=(.6,.62,.66),pipoca=(.9,.9,.88),bolavelha=(.35,.5,.47))
    for k,o in O.items(): o.data.materials.clear(); o.data.materials.append(mat('m_'+k,A[k]))
    G={'S':[],'F':[],'N':[]}
    for x,y,z,sx in LP:
        d=bpy.data.lights.new('L','AREA'); d.shape='RECTANGLE'; d.size=.62; d.size_y=.38; d.energy=420; d.spread=math.radians(150)
        l=bpy.data.objects.new('L',d); l.location=(x,y,z-.09); l.rotation_euler=(0,sx*math.radians(24),0); bpy.context.collection.objects.link(l); G['F' if y>0 else 'N'].append(l)
    d=bpy.data.lights.new('spot','SPOT'); d.energy=2600; d.spot_size=math.radians(44); d.spot_blend=.55; d.shadow_soft_size=.22
    l=bpy.data.objects.new('spot',d); l.location=(1.3,SOFA_Y-3.4,7.0); t=Vector((0,SOFA_Y,.5))-l.location; l.rotation_euler=t.to_track_quat('-Z','Y').to_euler(); bpy.context.collection.objects.link(l); G['S'].append(l)
    return s,O,G
