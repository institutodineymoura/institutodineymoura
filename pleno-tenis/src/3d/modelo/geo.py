"""Builds the Pleno hall from the Instagram photos. X = across, Y = towards the far end, Z = up (metres)."""
import bpy, math, numpy as np
from mathutils import Vector, Matrix, Euler
HX,HY,EAVE,RISE=9.0,18.5,6.0,2.6
SOFA_Y=6.3; SOFA_S=1.28
def zr(x): return EAVE+RISE*(1-(x/HX)**2)
class M:
    def __init__(s): s.v=[]; s.f=[]
    def add(s,v,f):
        o=len(s.v); s.v+= [tuple(map(float,p)) for p in v]; s.f+=[tuple(i+o for i in q) for q in f]; return s
    def beam(s,a,b,w,h=None,caps=False,up=(0,0,1),cuts=1):
        h=h or w; a=Vector(a); b=Vector(b); d=(b-a).normalized(); u=Vector(up)
        if abs(d.dot(u))>.98: u=Vector((0,1,0))
        r=d.cross(u).normalized()*w/2; t=r.cross(d).normalized()*h/2
        for k in range(cuts):
            p=a.lerp(b,k/cuts); q=a.lerp(b,(k+1)/cuts)
            V=[p-r-t,p+r-t,p+r+t,p-r+t,q-r-t,q+r-t,q+r+t,q-r+t]
            F=[(4,5,1,0),(5,6,2,1),(6,7,3,2),(7,4,0,3)]
            if caps and k==0: F.append((0,1,2,3))
            if caps and k==cuts-1: F.append((7,6,5,4))
            s.add(V,F)
        return s
    def box(s,c,d,mat=None):
        cx,cy,cz=c; x,y,z=[k/2 for k in d]
        V=[Vector((sx*x,sy*y,sz*z)) for sz in(-1,1) for sy in(-1,1) for sx in(-1,1)]
        if mat: V=[mat@v for v in V]
        V=[v+Vector(c) for v in V]
        return s.add(V,[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)])
    def rbox(s,c,d,r,n=6,puff=(0,0,0),mat=None,k=3):
        """rounded box; n = flat divisions, k = corner divisions; puff bulges the +/-axes"""
        hx=[q/2 for q in d]; r=min(r,*[h*.999 for h in hx])
        def ax(h):
            i=h-r; a=[-h+r*(1-math.cos(math.pi/2*j/k)) for j in range(k)]; m=[-i+2*i*j/n for j in range(n+1)]
            return np.array(a+m+[-q for q in reversed(a)])
        A=[ax(h) for h in hx]; vid={}; V=[]; F=[]
        def P(i,j,l):
            key=(i,j,l)
            if key in vid: return vid[key]
            p=np.array([A[0][i],A[1][j],A[2][l]]); q=np.clip(p,[-(h-r) for h in hx],[h-r for h in hx]); e=p-q; L=np.linalg.norm(e)
            if L>1e-9: p=q+e/L*r
            u=[p[t]/hx[t] for t in range(3)]
            g=lambda a:max(0,1-abs(a)**2.4)
            p[2]+=puff[2]*g(u[0])*g(u[1])*(1 if u[2]>0 else 0); p[1]-=puff[1]*g(u[0])*g(u[2])*(1 if u[1]<0 else 0); p[0]+=puff[0]*g(u[1])*g(u[2])*(1 if u[0]>0 else -1)
            v=Vector(p); v=(mat@v if mat else v)+Vector(c); vid[key]=len(V); V.append(v); return vid[key]
        N=[len(a)-1 for a in A]
        for a in range(3):
            b,cc=(a+1)%3,(a+2)%3
            for side in (0,N[a]):
                for i in range(N[b]):
                    for j in range(N[cc]):
                        def ix(ii,jj):
                            t=[0,0,0]; t[a]=side; t[b]=ii; t[cc]=jj; return P(*t)
                        q=(ix(i,j),ix(i+1,j),ix(i+1,j+1),ix(i,j+1)); F.append(q if side else q[::-1])
        return s.add(V,F)
    def lathe(s,c,prof,n=24,mat=None,close=False):
        V=[];F=[]
        for (r,z) in prof:
            for i in range(n):
                a=2*math.pi*i/n; v=Vector((r*math.cos(a),r*math.sin(a),z)); v=(mat@v if mat else v)+Vector(c); V.append(v)
        for k in range(len(prof)-1):
            for i in range(n):
                j=(i+1)%n; F.append((k*n+i,k*n+j,(k+1)*n+j,(k+1)*n+i))
        return s.add(V,F)
    def tube(s,pts,r,n=8,closed=False,ell=None):
        P=[Vector(p) for p in pts]; m=len(P); V=[];F=[]; up=Vector((0,1,0))
        for i,p in enumerate(P):
            t=(P[(i+1)%m]-P[i-1]) if closed else (P[min(i+1,m-1)]-P[max(i-1,0)]); t.normalize()
            a=t.cross(up).normalized(); b=a.cross(t).normalized(); rx,ry=ell or (r,r)
            for j in range(n):
                w=2*math.pi*j/n; V.append(p+a*math.cos(w)*rx+b*math.sin(w)*ry)
        for i in range(m if closed else m-1):
            k=(i+1)%m
            for j in range(n): l=(j+1)%n; F.append((i*n+j,i*n+l,k*n+l,k*n+j))
        return s.add(V,F)
    def obj(s,name,smooth=False,weld=False,out=False):
        me=bpy.data.meshes.new(name); me.from_pydata(s.v,[],s.f); me.validate()
        if out:
            import bmesh; b=bmesh.new(); b.from_mesh(me); bmesh.ops.recalc_face_normals(b,faces=b.faces); b.to_mesh(me); b.free()
        me.update()
        o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o)
        if smooth: me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
        return o
def grid(name,fn,nu,nv):
    V=[fn(i/nu,j/nv) for j in range(nv+1) for i in range(nu+1)]
    F=[(j*(nu+1)+i,j*(nu+1)+i+1,(j+1)*(nu+1)+i+1,(j+1)*(nu+1)+i) for j in range(nv) for i in range(nu)]
    me=bpy.data.meshes.new(name); me.from_pydata(V,[],F); me.update()
    uv=me.uv_layers.new(name='lm')
    for l in me.loops:
        i=l.vertex_index%(nu+1); j=l.vertex_index//(nu+1); uv.data[l.index].uv=(i/nu,j/nv)
    o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o); return o
def mat(name,rgb,rough=.9,emit=None):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=(*rgb,1); b.inputs['Roughness'].default_value=rough
    for k in ('Specular IOR Level',):
        if k in b.inputs: b.inputs[k].default_value=.0
    if emit: b.inputs['Emission Color'].default_value=(*rgb,1); b.inputs['Emission Strength'].default_value=emit
    return m
def lin(h):
    c=[int(h[i:i+2],16)/255 for i in(1,3,5)]; return tuple(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in c)
TY=[-15,-9,-3,3,9,15]; LX=5.0
def room():
    R={}
    R['floor']=grid('floor',lambda u,v:(-HX+2*HX*u,-HY+2*HY*v,0),1,1)
    R['roof']=grid('roof',lambda u,v:(HX-2*HX*u,-HY+2*HY*v,zr(HX-2*HX*u)),32,1)
    top=EAVE+RISE
    R['far']=grid('far',lambda u,v:(-HX+2*HX*u,HY,top*v),1,1)
    R['near']=grid('near',lambda u,v:(HX-2*HX*u,-HY,top*v),1,1)
    R['left']=grid('left',lambda u,v:(-HX,-HY+2*HY*u,EAVE*v),1,1)
    R['right']=grid('right',lambda u,v:(HX,HY-2*HY*u,EAVE*v),1,1)
    # normals must face inwards for the bake
    for k,o in R.items():
        c=Vector((0,0,3)); p=o.data.polygons[len(o.data.polygons)//2]
        if (c-p.center).dot(p.normal)<0: o.data.flip_normals()
    return R
def steel():
    m=M()
    for y in TY+[-18.3,18.3]:
        top=lambda x:(x,y,zr(x)-.2); bot=lambda x:(x,y,5.45+1.95*(1-(x/HX)**2))
        n=16; xs=[-HX+2*HX*i/n for i in range(n+1)]
        for i in range(n):
            m.beam(top(xs[i]),top(xs[i+1]),.09,.11); m.beam(bot(xs[i]),bot(xs[i+1]),.09,.11)
            xm=(xs[i]+xs[i+1])/2; m.beam(top(xs[i]),bot(xm),.045); m.beam(bot(xm),top(xs[i+1]),.045)
        for sx in(-1,1): m.beam((sx*(HX-.14),y,0),(sx*(HX-.14),y,5.8),.26,.3,cuts=5)
    for x in (-8,-6.4,-4.8,-3.2,-1.6,0,1.6,3.2,4.8,6.4,8): m.beam((x,-HY,zr(x)-.09),(x,HY,zr(x)-.09),.07,.12,cuts=18)
    return m.obj('steel')
def lamps():
    m=M(); L=[]
    for y in TY:
        for sx in(-1,1):
            x=sx*LX; z=5.45+1.95*(1-(x/HX)**2)-.18
            rot=Euler((0,sx*math.radians(24),0)).to_matrix()   # aims at the court centre
            m.box((x,y,z),(.72,.46,.12),rot); m.beam((x,y,z+.02),(x,y,z+.22),.05)
            L.append((x,y,z,sx))
    return m.obj('lamps',out=True),L
def chairs():
    m=M()
    for i in range(4):
        cy=1.9+i*.78; cx=HX-.75
        m.rbox((cx,cy,.46),(.44,.44,.05),.02,n=1,k=2)
        t=Euler((0,math.radians(12),0)).to_matrix(); m.rbox((cx+.24,cy,.78),(.05,.44,.34),.02,n=1,k=2,mat=t)
        for a in(-.19,.19): m.beam((cx-.2,cy+a,.0),(cx+.22,cy+a,.62),.03); m.beam((cx+.24,cy+a,0),(cx-.16,cy+a,.46),.03); m.beam((cx+.2,cy+a,.46),(cx+.28,cy+a,.92),.03)
    return m.obj('chairs',out=True)
def netposts():
    m=M()
    for sx in(-1,1): m.lathe((sx*6.4,0,0),[(.055,0),(.055,1.07),(.0,1.09)],14)
    return m.obj('posts',True,out=True)
def netband():
    m=M(); n=24
    h=lambda x:.914+(1.07-.914)*(abs(x)/6.4)**1.6
    xs=[-6.4+12.8*i/n for i in range(n+1)]
    for i in range(n): m.beam((xs[i],0,h(xs[i])-.03),(xs[i+1],0,h(xs[i+1])-.03),.035,.065)
    m.beam((0,0,0.02),(0,0,.9),.05,.02,up=(0,1,0),cuts=4)
    return m.obj('band')
def sofa():
    s=SOFA_S; f=M(); leg=M()
    T=lambda deg:Euler((math.radians(deg),0,0)).to_matrix()
    f.rbox((0,.02,.25),(2.02,.86,.24),.05,n=6,k=2)
    f.rbox((0,.38,.66),(1.76,.24,.66),.1,n=5,k=3)
    f.rbox((-.425,-.05,.475),(.83,.74,.21),.075,n=7,k=3,puff=(0,.03,.055))
    f.rbox((.425,-.05,.46),(.83,.74,.19),.075,n=7,k=3,puff=(0,.03,-.045))       # the worn seat
    f.rbox((-.425,.2,.8),(.82,.24,.5),.1,n=7,k=3,puff=(0,.08,0),mat=T(-13))
    f.rbox((.425,.2,.79),(.82,.24,.5),.1,n=7,k=3,puff=(0,.07,0),mat=T(-15))
    for sx in(-1,1): f.rbox((sx*.98,-.0,.42),(.27,.94,.6),.125,n=6,k=4,puff=(.012,.015,.012))
    for sx in(-1,1):
        for y in(-.34,.36): leg.lathe((sx*.92,y,0),[(.0,0),(.028,0),(.045,.14)],10)
    return f.obj('sofa',True),leg.obj('legs',True)
def cloud():
    m=M()
    for x,y,z,r in((-.60,0,.0,.40),(-.24,.06,.20,.46),(.24,-.03,.28,.52),(.66,.04,.04,.42),(.02,-.2,.0,.40),(1.0,0,-.10,.27),(-.95,0,-.10,.26),(.42,-.22,-.03,.34),(-.42,-.2,-.05,.32)):
        m.lathe((x,y,z),[(r*math.sin(math.pi*k/12)+1e-4,-r*math.cos(math.pi*k/12)) for k in range(13)],20)
    o=m.obj('cloud_src'); 
    for v in o.data.vertices:
        if v.co.z<-.2: v.co.z=-.2+(v.co.z+.2)*.3
    r=o.modifiers.new('r','REMESH'); r.mode='VOXEL'; r.voxel_size=.034
    sm=o.modifiers.new('s','SMOOTH'); sm.factor=.5; sm.iterations=7
    dc=o.modifiers.new('d','DECIMATE'); dc.ratio=.42
    bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get()
    me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bpy.data.objects.remove(o)
    o=bpy.data.objects.new('cloud',me); bpy.context.collection.objects.link(o)
    me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); return o
def clock():
    R=Matrix.Rotation(math.radians(90),3,'X')     # lathe axis -> -Y (face looks at the player)
    body=M(); face=M(); hand=M()
    body.lathe((0,0,0),[(.0,-.075),(.17,-.075),(.205,-.05),(.21,.04),(.205,.06),(.185,.066),(.18,.05)],32,R)
    for sx in(-1,1):
        t=Matrix.Rotation(math.radians(sx*32),3,'Y'); c=t@Vector((0,0,.245)); body.lathe(c,[(.085,-.02),(.08,.012),(.058,.042),(.025,.058),(0,.062)],18,t)
        body.beam((sx*.09,0,-.17),(sx*.14,0,-.27),.03,caps=True)
    body.beam((0,0,.2),(0,0,.31),.02,caps=True); body.beam((-.05,0,.31),(.05,0,.31),.03,caps=True)
    face.lathe((0,0,0),[(0,.05),(.09,.05),(.182,.05)][::1],32,R)
    for i in range(12):
        a=math.pi*2*i/12; L=.03 if i%3 else .045
        hand.beam((math.sin(a)*(.165-L),-.053,math.cos(a)*(.165-L)),(math.sin(a)*.165,-.053,math.cos(a)*.165),.012 if i%3 else .018,.004,up=(0,1,0))
    for ang,L,w in((math.radians(19.5*30),.085,.02),(math.radians(180),.13,.014)):    # 19:30
        hand.beam((-math.sin(ang)*.02,-.056,-math.cos(ang)*.02),(math.sin(ang)*L,-.056,math.cos(ang)*L),w,.006,up=(0,1,0))
    return body.obj('clock',True,out=True),face.obj('clockface'),hand.obj('clockhand')
def racket():
    fr=M(); gr=M(); st=M(); n=44; a,b=.133,.172
    pts=[(a*math.sin(t)*(1-.06*math.cos(t)),0,.0+b*math.cos(t)) for t in [2*math.pi*i/n for i in range(n)]]
    fr.tube(pts,.012,8,True,ell=(.0105,.013))
    for sx in(-1,1): fr.tube([(sx*.092,0,-.125),(sx*.062,0,-.18),(sx*.03,0,-.245),(sx*.011,0,-.3)],.01,8)
    gr.rbox((0,0,-.42),(.031,.034,.25),.01,n=3,k=2); gr.rbox((0,0,-.545),(.037,.04,.018),.008,n=1,k=2)
    for i in range(-7,8):
        x=i*.0165; h=b*math.sqrt(max(0,1-(x/(a*1.0))**2)); st.beam((x,0,-h),(x,0,h),.0022)
    for i in range(-9,10):
        z=i*.0175; w=a*math.sqrt(max(0,1-(z/b)**2)); st.beam((-w,0,z),(w,0,z),.0022)
    return fr.obj('rframe',True,out=True),gr.obj('rgrip',True),st.obj('rstring')
def dumbbell():
    p=M(); h=M(); R=Matrix.Rotation(math.radians(90),3,'Y')
    for sx in(-1,1):
        for x,r,w in((.15,.115,.055),(.21,.095,.045),(.258,.07,.03)):
            p.lathe((sx*x,0,0),[(0,-w/2),(r-.012,-w/2),(r,-w/2+.012),(r,w/2-.012),(r-.012,w/2),(0,w/2)],28,R)
    h.lathe((0,0,0),[(.021,-.3),(.021,.3)],14,R)
    return p.obj('plates',out=True),h.obj('bar',True,out=True)

def perdidos():
    """what was lost under the sofa: remote, coins, popcorn, an old ball"""
    r=M(); b=M(); c=M(); p=M(); o=M(); k=1.7; import random; random.seed(4)
    t=Matrix.Rotation(math.radians(32),3,'Z'); r.rbox((-.55,0,.018*k),(.05*k,.19*k,.026*k),.008*k,n=2,k=2,mat=t)
    for i in range(4):
        for j in range(2):
            v=t@Vector(((j-.5)*.018*k,(i-2.2)*.026*k,.033*k)); b.rbox((v.x-.55,v.y,v.z),(.011*k,.013*k,.006*k),.002*k,n=1,k=1,mat=t)
    v=t@Vector((0,.07*k,.034*k)); b.rbox((v.x-.55,v.y,v.z),(.018*k,.018*k,.007*k),.003*k,n=1,k=1,mat=t)
    for x,y in((.12,-.18),(.2,-.08),(.68,.12),(-.1,.22)): c.lathe((x,y,0),[(.026*k,.001),(.026*k,.007*k),(0,.007*k)],20)
    for i in range(9):
        x,y=.42+random.random()*.36,-.3+random.random()*.3
        for q in range(3): p.lathe((x+random.uniform(-.018,.018)*k,y+random.uniform(-.018,.018)*k,.014*k),[(.0145*k*math.sin(math.pi*h/5)+1e-4,-.0145*k*math.cos(math.pi*h/5)) for h in range(6)],8)
    o.lathe((-.02,-.02,.05*k),[(.05*k*math.sin(math.pi*h/12)+1e-4,-.05*k*math.cos(math.pi*h/12)) for h in range(13)],20)
    return r.obj('controle',True,out=True),b.obj('botoes',True,out=True),c.obj('moedas',out=True),p.obj('pipoca',True,out=True),o.obj('bolavelha',True,out=True)
