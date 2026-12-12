import sys, numpy as np, mitsuba as mi, time
mi.set_variant('scalar_rgb'); T=mi.ScalarTransform4f
def rgb(*c): return {'type':'rgb','value':list(c)}
def mesh(f, bsdf, to=None, **k):
    d={'type':'ply','filename':f,'bsdf':bsdf,**k}
    if to is not None: d['to_world']=to
    return d
def box(dir,w,h,c,p,dist=7):
    d=np.array(dir,float); d/=np.linalg.norm(d); o=d*dist; up=[0,0,1] if abs(d[1])>.95 else [0,1,0]
    return {'type':'rectangle','to_world':T().look_at(origin=list(o),target=[0,0,0],up=up)@T().scale([w*dist,h*dist,1]),'emitter':{'type':'area','radiance':rgb(*[x*p for x in c])}}
def oro(a,tint=(1,.93,.78)): return {'type':'twosided','b':{'type':'roughconductor','material':'Au','alpha':a,'distribution':'ggx','specular_reflectance':rgb(*tint)}}
def write_ply(fn,p,n,uv,F):
    nv,nf=len(p),len(F)
    h='ply\nformat binary_little_endian 1.0\nelement vertex %d\n'%nv+''.join('property float %s\n'%a for a in ('x','y','z','nx','ny','nz','u','v'))+'element face %d\nproperty list uchar int vertex_indices\nend_header\n'%nf
    fb=np.zeros(nf,dtype=[('n','u1'),('i','<i4',3)]); fb['n']=3; fb['i']=F
    open(fn,'wb').write(h.encode()+np.concatenate([p,n,uv],1).astype('<f4').tobytes()+fb.tobytes())
def grid(name,nx,ny,f):
    """Malla a partir de una función (u,v) → puntos."""
    u,v=np.meshgrid(np.linspace(0,1,nx),np.linspace(0,1,ny)); P=f(u,v)
    du=np.gradient(P,axis=1); dv=np.gradient(P,axis=0); N=np.cross(du,dv); N/=np.linalg.norm(N,axis=-1,keepdims=True)+1e-12
    i=np.arange(nx*ny).reshape(ny,nx); a,b,c,d=i[:-1,:-1].ravel(),i[:-1,1:].ravel(),i[1:,:-1].ravel(),i[1:,1:].ravel()
    F=np.concatenate([np.stack([a,b,c],1),np.stack([b,d,c],1)])
    write_ply(f'm/{name}.ply',P.reshape(-1,3),N.reshape(-1,3),np.stack([u.ravel(),v.ravel()],1),F); return f'm/{name}.ply'
def camera(o,t,fov,w,h,spp,up=(0,1,0)):
    return {'type':'perspective','fov':fov,'fov_axis':'y','to_world':T().look_at(origin=list(o),target=list(t),up=list(up)),'film':{'type':'hdrfilm','width':w,'height':h,'rfilter':{'type':'gaussian'},'pixel_format':'rgb'},'sampler':{'type':'independent','sample_count':spp}}
def render(sc,name):
    t=time.time(); im=np.array(mi.render(mi.load_dict(sc))).astype(np.float32); np.save(f'out/{name}.npy',im); print(name,im.shape,round(time.time()-t),'s',flush=True); return im
def aces(x,e=1.):
    x=np.maximum(x*e,0)*.8; return np.clip((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0,1)
def srgb(x): return np.where(x<=.0031308,x*12.92,1.055*np.maximum(x,1e-9)**(1/2.4)-.055)
def save(x,fn):
    from PIL import Image
    Image.fromarray((np.clip(srgb(x),0,1)*255+.5).astype(np.uint8)).save(fn)
def despeckle(x,k=3.):
    from scipy.ndimage import median_filter
    m=median_filter(x,size=(3,3,1)); l=x.max(2); lm=m.max(2); bad=l>k*lm+.6; y=x.copy(); y[bad]=m[bad]; return y
