import sys, numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, map_coordinates
capa=sys.argv[1]; wide=False; W0,H0=900,680; SS=2; W,H=W0*SS,H0*SS; TAU=2*np.pi
rn=np.random.default_rng(11); INK=np.array([20,12,18])/255.
hexc=lambda s:np.array([int(s[i:i+2],16) for i in (1,3,5)])/255.
yy,xx=np.mgrid[0:H,0:W].astype(np.float32); X,Y=xx/SS,yy/SS
def noise(q,seed,ar=1):
    r=np.random.default_rng(seed); k=4; n=gaussian_filter(r.standard_normal((H//k+1,W//k+1)),(q/k*SS,q*ar/k*SS),mode='reflect'); n/=n.std(); return map_coordinates(n,[yy/k,xx/k],order=1,mode='nearest').astype(np.float32)
fine=gaussian_filter(rn.standard_normal((H,W)),1.1).astype(np.float32); fine/=fine.std(); mot=noise(14,3)
XX,YYY=X,Y; IM=lambda: img
img=np.ones((H,W,3),np.float32)*(1. if sys.argv[2]=='b' else 0.); ink=np.zeros((H,W),np.float32)
def over(mask,col,a=1.):
    global img
    m=(mask*a)[...,None]; img=img*(1-m)+np.asarray(col,dtype=np.float32)*m
def poly(P):
    im=Image.new('L',(W,H)); ImageDraw.Draw(im).polygon([(float(x)*SS,float(y)*SS) for x,y in P],fill=255); return np.asarray(im,np.float32)/255
def stroke(P,w,taper=True,close=False,wob=.5,seed=0):
    """Línea de pincel: engorda y adelgaza, con un leve temblor."""
    P=np.asarray(P,float); P=np.vstack([P,P[:1]]) if close else P
    s=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))]; n=max(8,int(s[-1]*SS/1.3)); t=np.linspace(0,s[-1],n); x=np.interp(t,s,P[:,0]); y=np.interp(t,s,P[:,1]); r=np.random.default_rng(seed)
    k=np.linspace(0,1,n); ph=r.uniform(0,6,4); wd=w*(.82+.2*np.sin(t*.021+ph[0])+.14*np.sin(t*.067+ph[1])); x=x+wob*np.sin(t*.05+ph[2]); y=y+wob*np.sin(t*.043+ph[3])
    if taper: wd=wd*np.clip(np.minimum(k,1-k)*9+.35,0,1)
    for a,b,q in zip(x*SS,y*SS,wd*SS/2): DI.ellipse((a-q,b-q,a+q,b+q),fill=255)
def begin():
    global II,DI; II=Image.new('L',(W,H)); DI=ImageDraw.Draw(II)
def end(a=1.): over(np.asarray(II,np.float32)/255*np.clip(.97+.05*fine,0,1),INK,a)
# ---------- Paralela
C=(440,352,640)   # centro y ancho en pantalla
yaw,pit=np.radians(-31),np.radians(21); D=6.2
def pr(p):
    p=np.atleast_2d(np.asarray(p,float)); x,y,z=p[:,0],p[:,1]-.36,p[:,2]; x,z=x*np.cos(yaw)+z*np.sin(yaw),-x*np.sin(yaw)+z*np.cos(yaw); y,z=y*np.cos(pit)-z*np.sin(pit),y*np.sin(pit)+z*np.cos(pit); f=D/(D-z); return np.stack([C[0]+x*f*C[2]*.72,C[1]-y*f*C[2]*.72],1)
V2=np.array([(-.5,0),(-.5,.43),(-.2,.69),(.2,.69),(.5,.43),(.5,0)]); TH,LZ,RB,YB=.135,1.28,.118,.437
def homo(src,dst):
    A=[];b=[]
    for (x,y),(u,v) in zip(src,dst): A+=[[x,y,1,0,0,0,-u*x,-u*y],[0,0,0,x,y,1,-v*x,-v*y]]; b+=[u,v]
    return np.append(np.linalg.solve(np.array(A),np.array(b)),1).reshape(3,3)
n1,n2=noise(30,21),noise(9,22)
def veta(P3,uv,base,seed,fr=26,kn=None,al=.8):
    """Cara de madera: color plano con degradado y vetas de tinta siguiendo la tabla."""
    global img
    Q=pr(P3); m=poly(Q); Hm=np.linalg.inv(homo([uv[0],uv[1],uv[2],uv[3]],Q[[0,1,2,3]])) ; w=Hm[2,0]*X+Hm[2,1]*Y+Hm[2,2]; u=(Hm[0,0]*X+Hm[0,1]*Y+Hm[0,2])/w; v=(Hm[1,0]*X+Hm[1,1]*Y+Hm[1,2])/w
    f=v*fr+.55*np.sin(u*3.1+seed)+.35*np.sin(u*7.3+seed*2)+.5*np.sin(v*9+seed)
    for kx,ky,ks in (kn or []): dd=np.hypot((u-kx)/ks/2.1,(v-ky)/ks); f=f+2.6*np.exp(-dd**2)
    l=np.abs((f%1)-.5); th=.07+.05*np.sin(u*11+np.floor(f)*2.4+seed); gr=np.clip((th-l)/.05+.5,0,1)*(np.sin(u*6+np.floor(f)*1.9)>-.8)
    col=np.asarray(base)*(1+.06*np.sin(np.floor(f)*2.3)[...,None]*1+.03*mot[...,None]); dk=np.clip((.30-v)/.5,0,1)[...,None]*.28; col=col*(1-dk)
    img[:]=img*(1-m[...,None])+col*m[...,None]; over(m*gr,hexc('#5b2a12'),al); return m
LIGHT,MID,DARK,TOP=hexc('#e2a75c'),hexc('#cf8a42'),hexc('#9a5526'),hexc('#f3cf8d')
def tapa(zf,seed,kn):
    zb=zf-TH; sil=[]; ej=[]
    for i in range(5):
        a,b=V2[i],V2[i+1]; nx,ny=-(b[1]-a[1]),(b[0]-a[0]); nx,ny=(nx,ny); nrm=np.array([nx,ny,0])/np.hypot(nx,ny)
        vz=-(0)*0+ (nrm[0]*-np.sin(yaw))*np.cos(pit)+nrm[1]*np.sin(pit)
        if vz<=.02: continue
        P=[(*a,zf),(*b,zf),(*b,zb),(*a,zb)]; base=TOP if ny>0 and abs(nx)<.01 else (hexc('#eebf78') if vz>.3 else DARK); L_=np.hypot(nx,ny)
        veta(P,[(0,0),(L_,0),(L_,TH),(0,TH)],base,seed+i,fr=34,al=.6); ej.append(pr(P))
    P=[(*p,zf) for p in V2]; Q4=[0,1,4,5]; # cara
    ord_=[P[0],P[1],P[4],P[5]]; Qh=pr(ord_); m=poly(pr(P)); uv=[V2[0],V2[1],V2[4],V2[5]]
    m=cara(P,ord_,uv,LIGHT,seed,kn); begin()
    for j,q in enumerate(ej): stroke(q,3.0,taper=False,close=True,seed=seed*9+j)
    stroke(pr(P),5.2,taper=False,close=True,seed=seed+3); end()
    cx,cy=0,.345; chico=lambda k,d=0:[(cx+(x-cx)*k,cy+(y-cy)*k+d,zf) for x,y in V2]
    begin(); stroke(pr(chico(.895)),2.3,taper=False,close=True,seed=seed+4); end(.85)
    begin(); stroke(pr(chico(.872)),1.5,taper=False,close=True,seed=seed+5); over(np.asarray(II,np.float32)/255,hexc('#ffe9b8'),.75)
    # trama junto al canto, en sombra
    begin()
    for i in range(34):
        x=-.47+i*.0285; q=pr([(x,.012,zf),(x+.028,.05+.018*np.sin(i*1.7),zf)]); stroke(q,1.7,seed=i)
    for i in range(15):
        y=.06+i*.024; stroke(pr([(.488,y,zf),(.455-.01*np.sin(i*2),y+.018,zf)]),1.6,seed=i)
    end(.7)
    for x,y in ((-.405,.40),(.405,.40),(-.175,.60),(.175,.60),(-.405,.075),(.405,.075)): clavo(x,y,zf)
    # muesca y golpes de uso
    begin()
    for x,y,l in ((-.33,.62-.04,.03),(.27,.2,.05),(-.1,.12,.04),(.12,.56,.035)): stroke(pr([(x,y,zf),(x+l,y+.008,zf)]),2,seed=3)
    end(.8)
    agua=poly(pr(P))*np.clip(1-(inv(P,uv)[1]-.10-.012*np.sin(inv(P,uv)[0]*31))/.10,0,1); over(agua,hexc('#1d3a5c'),.5)
def inv(P,uv):
    Hm=np.linalg.inv(homo(uv,pr([P[0],P[1],P[4],P[5]]))); w=Hm[2,0]*X+Hm[2,1]*Y+Hm[2,2]; return (Hm[0,0]*X+Hm[0,1]*Y+Hm[0,2])/w,(Hm[1,0]*X+Hm[1,1]*Y+Hm[1,2])/w
def disco(x,y,z,r): a=np.linspace(0,TAU,40); return pr(np.stack([x+np.cos(a)*r,y+np.sin(a)*r,np.full_like(a,z)],1))
def clavo(x,y,z):
    over(poly(disco(x+.004,y-.006,z,.026)),hexc('#4a2408'),.6); over(poly(disco(x,y,z,.023)),hexc('#d9a233')); over(poly(disco(x-.005,y+.006,z,.011)),hexc('#fff0b0'),.9); begin(); stroke(disco(x,y,z,.023),2.2,taper=False,close=True,wob=0); end()
def cara(P,o,uv,base,seed,kn):
    Q=pr(o); m=poly(pr(P)); Hm=np.linalg.inv(homo(uv,Q)); w=Hm[2,0]*X+Hm[2,1]*Y+Hm[2,2]; u=(Hm[0,0]*X+Hm[0,1]*Y+Hm[0,2])/w; v=(Hm[1,0]*X+Hm[1,1]*Y+Hm[1,2])/w
    f=v*34+.9*np.sin(u*3.1+seed)+.5*np.sin(u*6.3+seed*2)+.6*np.sin(v*9+seed)
    for kx,ky,ks in kn: f=f+3.4*np.exp(-np.hypot((u-kx)/ks/2.3,(v-ky)/ks)**2)
    l=np.abs((f%1)-.5); th=.075+.06*np.sin(u*9+np.floor(f)*2.4+seed); gr=np.clip((th-l)/.05+.5,0,1)
    col=np.asarray(base)*(1+.05*np.sin(np.floor(f)*2.3)[...,None]+.03*mot[...,None]); bk=np.clip((.42-v)/.5,0,1)**1.1; col=col*(1-bk[...,None])+hexc('#a9582a')*bk[...,None]
    img[:]=img*(1-m[...,None])+col*m[...,None]; over(m*gr,hexc('#5b2a12'),.82); return m
def barra(z0,z1):
    a=np.linspace(0,TAU,180); c=lambda z:pr(np.stack([np.cos(a)*RB,YB+np.sin(a)*RB,np.full_like(a,z)],1)); A,B=c(z0),c(z1); dr=(B.mean(0)-A.mean(0)); n=np.array([-dr[1],dr[0]]); n=n/np.linalg.norm(n); ia,ja=np.argmax(A@n),np.argmin(A@n); ib,jb=np.argmax(B@n),np.argmin(B@n)
    q=[A[ia],B[ib],B[jb],A[ja]]; m=np.maximum(poly(q),np.maximum(poly(A),poly(B))); Hm=np.linalg.inv(homo([(0,1),(1,1),(1,0),(0,0)],q)); w=Hm[2,0]*X+Hm[2,1]*Y+Hm[2,2]; u=(Hm[0,0]*X+Hm[0,1]*Y+Hm[0,2])/w; v=(Hm[1,0]*X+Hm[1,1]*Y+Hm[1,2])/w; v=1-v if n[1]>0 else v   # v=1 arriba
    s=np.arcsin(np.clip(v*2-1,-1,1))/np.pi+.5; col=DARK*(1-np.clip(s*1.9,0,1))[...,None]+TOP*np.clip(s*1.9,0,1)[...,None]; img[:]=img*(1-m[...,None])+col*m[...,None]
    f=s*11+.25*np.sin(u*5)+.16*np.sin(u*13+1); l=np.abs((f%1)-.5); gr=np.clip((.075+.06*np.sin(u*8+np.floor(f)*2)-l)/.05+.5,0,1)*(np.sin(u*7+np.floor(f)*2.2)>-.55); over(m*gr,hexc('#5b2a12'),.75)
    sh=np.clip(1-u/.16,0,1) if True else 0; over(m*sh,hexc('#3b1422'),.45); begin(); stroke([A[ia],B[ib]],4,taper=False,seed=4); stroke([A[ja],B[jb]],4.6,taper=False,seed=5); stroke(B,3,taper=False); end()
def seg(z0,z1,col0,col1,r=1.):
    a=np.linspace(0,TAU,120); c=lambda z:pr(np.stack([np.cos(a)*RB*r,YB+np.sin(a)*RB*r,np.full_like(a,z)],1)); A,B=c(z0),c(z1); dr=B.mean(0)-A.mean(0); n=np.array([-dr[1],dr[0]]); n/=np.linalg.norm(n); ia,ja,ib,jb=np.argmax(A@n),np.argmin(A@n),np.argmax(B@n),np.argmin(B@n)
    m=np.maximum(poly([A[ia],B[ib],B[jb],A[ja]]),np.maximum(poly(A),poly(B))); s=((X-A.mean(0)[0])*n[0]+(Y-A.mean(0)[1])*n[1])/(A[ia]@n-A.mean(0)@n); s=np.clip(s if n[1]>0 else -s,-1,1); t=np.clip(.5+.75*s-.1,0,1)[...,None]; img[:]=img*(1-m[...,None])+(hexc(col1)*(1-t)+hexc(col0)*t)*m[...,None]; over(m*np.clip(1-np.abs(s+.45)/.13,0,1),hexc('#ffffff'),.3)
    begin(); stroke([A[ia],B[ib]],3,taper=False); stroke([A[ja],B[jb]],3,taper=False); vis=np.roll(B,-ib,0); stroke(B,2.4,taper=False,close=True); end()
def cordon(z0,z1,n):
    for i in range(n): k=z0+(z1-z0)*i/n; seg(k,k+(z1-z0)/n*1.02,'#2a0a52' if i%5 else '#8a5a12','#9150dc' if i%5 else '#f6d368',1.1)
def tope(z):
    a=np.linspace(0,TAU,180); c=lambda r:pr(np.stack([np.cos(a)*r,YB+np.sin(a)*r,np.full_like(a,z)],1)); over(poly(c(RB)),hexc('#f0c684')); begin()
    for i,q in enumerate((.8,.6,.41,.24,.09)): stroke(c(RB*q)+[q*2.,-q*1.5],1.7,taper=False,wob=.8,seed=i)
    P=c(RB); stroke(P,4.4,taper=False,close=True); cc=c(0.0001).mean(0); 
    for an in (.5,2.4,4.4): stroke([cc+(P[int(an/TAU*179)]-cc)*.35,cc+(P[int(an/TAU*179)]-cc)*.93],1.8)
    end()

zf=LZ/2
if capa=='atras': tapa(-zf+TH,2,[(.12,.2,.07),(-.3,.3,.05)])
elif capa=='barra': seg(-zf+TH,-zf+TH+.05,'#8a5a12','#f6d368',1.16); barra(-zf+TH+.05,zf-TH); cordon(-zf+TH+.2,zf-TH-.2,17); seg(zf-TH-.05,zf-TH,'#8a5a12','#f6d368',1.16)
else:
    tapa(zf,6,[(-.27,.16,.06),(.33,.40,.05),(.05,.07,.04)])
    over(poly(disco(0,YB,zf,RB*1.2)),hexc('#d9a233')); over(poly(disco(0,YB,zf,RB*1.2))*np.clip((Y-pr([(0,YB,zf)])[0,1])/40,0,1),hexc('#8a5210'),.8); begin(); stroke(disco(0,YB,zf,RB*1.2),4,taper=False,close=True); end(); tope(zf)
    for k in range(8): q=k/8*TAU+.2; clavo(np.cos(q)*RB*1.1,YB+np.sin(q)*RB*1.1,zf) if 0 else None
np.save(f'out/par-{capa}-{sys.argv[2]}.npy',img.astype(np.float32)); print('lineas de agua',pr([(-.5,.1,zf),(.5,.1,zf),(-.5,.1,-zf+TH),(.5,.1,-zf+TH)]).round())
