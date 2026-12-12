"""Pinceles para las pinturas japonesas: tinta de ancho variable, color plano con degradado (bokashi) y grano de impresión."""
import numpy as np, skia
from scipy.ndimage import gaussian_filter
TAU=2*np.pi; INK='#140c12'
def hexc(s,a=1.):
    s=s.lstrip('#'); return skia.Color4f(*[int(s[i:i+2],16)/255 for i in (0,2,4)],a)
def mix(a,b,t):
    p=lambda s:np.array([int(s.lstrip('#')[i:i+2],16) for i in (0,2,4)]); q=(p(a)*(1-t)+p(b)*t).clip(0,255).astype(int); return '#%02x%02x%02x'%tuple(q)
class Hoja:
    """Lienzo transparente con medidas lógicas."""
    def __init__(s,w,h,k=2): s.w,s.h,s.k=w,h,k; s.sf=skia.Surface(int(w*k),int(h*k)); s.c=s.sf.getCanvas(); s.c.clear(0); s.c.scale(k,k)
    def array(s): return s.sf.makeImageSnapshot().toarray(colorType=skia.kRGBA_8888_ColorType).astype(np.float32)/255
def lin(p,q,cols,pos=None): return skia.GradientShader.MakeLinear([tuple(map(float,p)),tuple(map(float,q))],[hexc(*(c if isinstance(c,tuple) else (c,))).toColor() for c in cols],pos)
def rad(c,r,cols,pos=None): return skia.GradientShader.MakeRadial(tuple(map(float,c)),float(r),[hexc(*(x if isinstance(x,tuple) else (x,))).toColor() for x in cols],pos)
def pt(col=None,a=1.,sh=None,blend=None,blur=0):
    p=skia.Paint(AntiAlias=True)
    if col: p.setColor4f(hexc(col,a))
    if sh: p.setShader(sh); p.setAlphaf(a)
    if blend: p.setBlendMode(blend)
    if blur: p.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle,blur))
    return p
def path(P,close=True):
    q=skia.Path(); q.moveTo(*map(float,P[0])); [q.lineTo(float(x),float(y)) for x,y in P[1:]]
    if close: q.close()
    return q
def ring(cx,cy,rx,ry=None,n=160,a0=0,a1=TAU): a=np.linspace(a0,a1,n); return np.stack([cx+np.cos(a)*rx,cy+np.sin(a)*(ry or rx)],1)
def smooth(P,n=80,close=False):
    """Curva suave (Catmull-Rom) por los puntos."""
    P=np.asarray(P,float); Q=np.vstack([P[-1:],P,P[:2]]) if close else np.vstack([2*P[0]-P[1],P,2*P[-1]-P[-2]]); out=[]; m=len(Q)-3
    for i in range(m):
        t=np.linspace(0,1,max(3,n//m),endpoint=False)[:,None]; a,b,c,d=Q[i:i+4]; out.append(.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t**2+(-a+3*b-3*c+d)*t**3))
    return np.vstack(out+([] if close else [P[-1:]]))
def resample(P,step):
    P=np.asarray(P,float); s=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))]; n=max(4,int(s[-1]/step)); t=np.linspace(0,s[-1],n); return np.stack([np.interp(t,s,P[:,0]),np.interp(t,s,P[:,1])],1),t
_sd=[0]
def brush(h,P,w,col=INK,a=1.,taper=.12,close=False,wob=.35,seed=None,blend=None):
    """Trazo de pincel: engorda y adelgaza, con un leve temblor."""
    if seed is None: _sd[0]+=1; seed=_sd[0]
    P=np.asarray(P,float)
    if close: P=np.vstack([P,P[:1]])
    P,t=resample(P,2.2 if w>1.2 else 3); r=np.random.default_rng(seed); ph=r.uniform(0,6.3,5); d=np.gradient(P,axis=0); d/=np.hypot(*d.T)[:,None]+1e-9; n=np.stack([-d[:,1],d[:,0]],1)
    k=np.linspace(0,1,len(P)); q=w*.5*(.86+.2*np.sin(t*.05+ph[0])+.12*np.sin(t*.16+ph[1]))
    if taper and not close: q=q*np.clip(np.minimum(k,1-k)/taper,.12,1)**.7
    P=P+n*(wob*np.sin(t*.07+ph[2]))[:,None]; h.c.drawPath(path(np.vstack([P+n*q[:,None],(P-n*q[:,None])[::-1]])),pt(col,a,blend=blend))
def shape(h,P,fill=None,sh=None,w=0,a=1.,col=INK,wob=.3): 
    if fill or sh: h.c.drawPath(path(P),pt(fill,a,sh))
    if w: brush(h,P,w,col,close=True,wob=wob)
class clip:
    def __init__(s,h,P): s.h,s.P=h,P
    def __enter__(s): s.h.c.save(); s.h.c.clipPath(path(s.P) if not isinstance(s.P,skia.Path) else s.P,skia.ClipOp.kIntersect,True)
    def __exit__(s,*e): s.h.c.restore()
def noise(h,w,q,seed): n=gaussian_filter(np.random.default_rng(seed).standard_normal((h,w)),q); return (n/n.std()).astype(np.float32)
def grano(A,seed=3,f=.03,m=.035,fib=True):
    """Grano de papel y tinta desigual sobre el color; respeta la transparencia."""
    H,W=A.shape[:2]; k=np.mgrid[0:H,0:W][0]; n=1+f*noise(H,W,1.1,seed)+m*noise(H,W,(14,30),seed+1)+.012*np.sin(k*.9+2*noise(H,W,(20,60),seed+2)); B=A.copy(); B[...,:3]=np.clip(B[...,:3]*n[...,None],0,1); return B
def guardar(A,fn,size=None,q=88):
    from PIL import Image
    im=Image.fromarray((np.clip(A,0,1)*255+.5).astype(np.uint8),'RGBA' if A.shape[2]==4 else 'RGB')
    if size: im=im.resize(size,Image.LANCZOS)
    im.save(fn,quality=q,method=6) if fn.endswith('webp') else im.save(fn); return im
