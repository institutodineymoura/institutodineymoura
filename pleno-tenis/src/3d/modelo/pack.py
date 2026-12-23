# junta malhas e luz nos arquivos que o site usa: 3d/quadra.bin e 3d/luz.webp
import numpy as np, json, struct, gzip, os, shutil
from PIL import Image
from scipy import ndimage as ndi
D=os.path.dirname(os.path.abspath(__file__))+'/'; SITE=D+'../../../3d/'
B=np.load(D+'bake.npz'); C=np.array([[1,0,0],[0,0,1],[0,-1,0]],float)   # blender -> three
G='SFN'; gs=lambda a,s:ndi.gaussian_filter(a,s,mode='nearest')
print({k:[round(float(np.percentile(B[f'i_floor_{g}'],k)),3) for g in G] for k in(50,95,99.5)})
REF={'S':float(np.percentile(B['i_fsofa0_S'],99)),'F':float(np.percentile(B['i_floor_F'],99.5)),'N':float(np.percentile(B['i_floor_N'],99.5))}; print('ref',REF)
enc=lambda v,g:np.clip(np.sqrt(np.clip(v,0,None)/(REF[g]*1.35)),0,1)
W=H=768; atlas=np.zeros((H,W,3)); UV={}
def put(name,x,y,w,h,sig,key=None):
    for i,g in enumerate(G):
        a=gs(B[f'i_{key or name}_{g}'],sig); a=enc(a,g)
        if a.shape!=(h,w): a=np.asarray(Image.fromarray(a.astype(np.float32)).resize((w,h),Image.BICUBIC))
        atlas[y:y+h,x:x+w,i]=np.clip(a,0,1)
    UV[name]=[(x+.5)/W,(y+.5)/H,(w-1)/W,(h-1)/H]
put('floor',0,0,384,768,2.2); put('left',384,0,384,64,1.4); put('right',384,64,384,64,1.4)
put('roof',384,128,192,384,1.6); put('near',576,128,128,64,1); put('far',384,512,256,128,1.8)
r=[]
for g in G:
    a=gs(B[f'i_fsofa1_{g}'],1.3)/np.maximum(gs(B[f'i_fsofa0_{g}'],1.3),1e-5); r.append(np.clip(a,0,1.05)/1.05)
r=np.stack(r,-1); h,w=r.shape[:2]; yy,xx=np.mgrid[:h,:w]; e=np.minimum.reduce([xx/w,1-(xx+1)/w,yy/h,1-(yy+1)/h]); k=np.clip(e/.1,0,1)[...,None]; k=k*k*(3-2*k); r=r*k+(1/1.05)*(1-k)
r=np.stack([np.asarray(Image.fromarray(r[...,i].astype(np.float32)).resize((192,160),Image.LANCZOS)) for i in range(3)],-1)
atlas[192:352,576:768]=np.clip(r,0,1); UV['fsofa']=[(576+.5)/W,(192+.5)/H,191/W,159/H]
img=Image.fromarray((atlas*255+.5).astype(np.uint8)); img.save(D+'luz.png'); img.save(D+'luz.webp',quality=90,method=6,use_sharp_yuv=True)
back=np.asarray(Image.open(D+'luz.webp').convert('RGB')).astype(float)/255; print('webp err',np.abs(back-atlas).mean(),np.percentile(np.abs(back-atlas),99.5))
static=['steel','lamps','chairs','posts','band','controle','botoes','moedas','pipoca','bolavelha']; mov=['sofa','legs','cloud','clock','clockface','clockhand','rframe','rgrip','rstring','plates','bar']
head=[]; blob=b''
def pad():
    global blob
    blob+=b'\0'*((4-len(blob)%4)%4)
for n in static+mov:
    p=B['p_'+n].astype(float); M=B['m_'+n]; t=B['t_'+n]; col=np.stack([enc(B[f'v_{n}_{g}'],g) for g in G],-1)
    if n in('clockface','band'): col[:]=np.percentile(col,82,axis=0)
    if n in static: p=(M[:3,:3]@p.T).T+M[:3,3]; mt=None
    else:
        R=C@M[:3,:3]@C.T; mt=[*R.T.flatten().round(5).tolist(),*(C@M[:3,3]).round(4).tolist()]
    p=(C@p.T).T
    # weld identical rows, drop degenerate faces
    key=np.concatenate([p.round(4),col.round(2)],1); _,ix,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); inv=inv.ravel(); p=p[ix]; col=col[ix]; t=inv[t]
    t=t[(t[:,0]!=t[:,1])&(t[:,1]!=t[:,2])&(t[:,0]!=t[:,2])]
    lo=p.min(0); sz=np.maximum(p.max(0)-lo,1e-5); q=((p-lo)/sz*65535+.5).astype('<u2'); assert len(p)<65536
    q4=np.concatenate([q,np.zeros((len(q),1),'<u2')],1).astype('<u2'); c4=np.concatenate([(col*255+.5).astype('u1'),np.full((len(col),1),255,'u1')],1)
    pad(); o1=len(blob); blob+=q4.tobytes(); o2=len(blob); blob+=c4.tobytes(); o3=len(blob); blob+=t.astype('<u2').tobytes()
    head.append(dict(n=n,v=len(p),i=int(t.size),lo=lo.round(4).tolist(),sz=sz.round(4).tolist(),o=[o1,o2,o3],m=mt)); print(n,len(p),t.shape[0])
pad(); H_=json.dumps(dict(meshes=head,uv=UV),separators=(',',':')).encode(); H_+=b' '*((4-len(H_)%4)%4)
open(D+'quadra.bin','wb').write(b'PLN1'+struct.pack('<I',len(H_))+H_+blob)
open(SITE+'quadra.bin','wb').write(gzip.compress(open(D+'quadra.bin','rb').read(),9,mtime=0)); shutil.copy(D+'luz.webp',SITE+'luz.webp')
print('bin',os.path.getsize(D+'quadra.bin'),'gz',len(gzip.compress(open(D+'quadra.bin','rb').read(),9)),'webp',os.path.getsize(D+'luz.webp'),'png',os.path.getsize(D+'luz.png'))
