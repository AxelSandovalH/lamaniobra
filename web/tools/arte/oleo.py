import numpy as np, sys
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates, sobel
from scipy.signal import fftconvolve
from scipy.spatial import cKDTree
def oleo(im,R=6,seed=3):
    """Pintura al óleo: Kuwahara de 8 sectores, relieve de pincelada, barniz y craquelado."""
    h,w=im.shape[:2]; y,x=np.mgrid[-R:R+1,-R:R+1]; a=np.arctan2(y,x); g=np.exp(-(x*x+y*y)/(2*(R*.5)**2))*(np.hypot(x,y)<=R)
    num=0; den=0; P=np.pad(im,((R,R),(R,R),(0,0)),mode='reflect')
    for k in range(8):
        d=np.angle(np.exp(1j*(a-k*np.pi/4))); K=g*np.exp(-(d/.42)**2); K/=K.sum()
        m=np.stack([fftconvolve(P[...,c],K,mode='same') for c in range(3)],-1)[R:-R,R:-R]; s=np.stack([fftconvolve(P[...,c]**2,K,mode='same') for c in range(3)],-1)[R:-R,R:-R]
        v=np.sqrt(np.maximum(s-m*m,0).sum(-1)); W=1/(1+(60*v)**7); W=np.maximum(W,1e-12)[...,None]; num=num+m*W; den=den+W
    o=num/den
    # dirección de pincelada: a lo largo de las formas
    l=gaussian_filter(o.mean(2),1.2); gx,gy=sobel(l,1),sobel(l,0); Jx,Jy,Jz=[gaussian_filter(q,5) for q in (gx*gx,gy*gy,gx*gy)]; th=.5*np.arctan2(2*Jz,Jx-Jy)+np.pi/2
    n=gaussian_filter(np.random.default_rng(seed).standard_normal((h,w)),.9); yy,xx=np.mgrid[0:h,0:w].astype(float); acc=n.copy()
    for sg in (1,-1):
        px,py=xx.copy(),yy.copy()
        for i in range(11): t=map_coordinates(th,[py,px],order=0,mode='nearest'); px+=sg*np.cos(t); py+=sg*np.sin(t); acc+=map_coordinates(n,[py,px],order=1,mode='reflect')
    acc/=acc.std(); rel=sobel(acc,1)*.6+sobel(acc,0)*.8; rel/=rel.std()
    lum=o.mean(2,keepdims=True); o=o*(1+.024*rel[...,None]*(.5+lum))+.012*acc[...,None]*lum
    # craquelado
    r=np.random.default_rng(seed+1); n_=int(w*h/900); pts=r.uniform(0,1,(n_,2))*[w,h]; wob=lambda q:6*gaussian_filter(r.standard_normal((h,w)),q)*q
    d,_=cKDTree(pts).query(np.stack([xx+wob(4),yy+wob(4)],-1),k=2); cr=np.exp(-((d[...,1]-d[...,0])/.75)**2)*np.clip(.45+.6*gaussian_filter(r.standard_normal((h,w)),45)*60,0,1)
    o=o*(1-.26*cr[...,None]); o=o*np.array([1.02,.985,.92])+np.array([.012,.006,0])
    return np.clip(o,0,1)
if __name__=='__main__':
    im=np.array(Image.open(sys.argv[1]).convert('RGB'))/255.; Image.fromarray((oleo(im,int(sys.argv[3]))*255).astype(np.uint8)).save(sys.argv[2])
