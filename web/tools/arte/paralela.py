import sys, numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, map_coordinates
wide='ancho' in sys.argv; W0,H0=(1280,720) if wide else (800,1200); SS=2; W,H=W0*SS,H0*SS; TAU=2*np.pi
rn=np.random.default_rng(11); INK=np.array([20,12,18])/255.
hexc=lambda s:np.array([int(s[i:i+2],16) for i in (1,3,5)])/255.
yy,xx=np.mgrid[0:H,0:W].astype(np.float32); X,Y=xx/SS,yy/SS
def noise(q,seed,ar=1):
    r=np.random.default_rng(seed); k=4; n=gaussian_filter(r.standard_normal((H//k+1,W//k+1)),(q/k*SS,q*ar/k*SS),mode='reflect'); n/=n.std(); return map_coordinates(n,[yy/k,xx/k],order=1,mode='nearest').astype(np.float32)
fine=gaussian_filter(rn.standard_normal((H,W)),1.1).astype(np.float32); fine/=fine.std(); mot=noise(14,3)
XX,YYY=X,Y; IM=lambda: img
img=np.ones((H,W,3),np.float32)*hexc('#efdfba'); ink=np.zeros((H,W),np.float32)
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
# ---------- Papel, cielo degradado a mano (bokashi), sol
vio,car,tur,azu,dor=[hexc(c) for c in ('#3a0f63','#a30f1c','#2a9d92','#14326f','#d9a92b')]
hy=Y/H0; g=np.clip(1-(hy+.018*mot*.5)/(.40 if not wide else .5),0,1)**1.25; over(g,vio,.97)
g=np.clip(1-np.abs(hy-.52+.01*mot)/.3,0,1)**1.4; over(g,hexc('#e59a5e'),.42)
sx,sy,sr=(400,452,268) if not wide else (395,318,262)
d=np.hypot(X-sx,Y-sy); m=np.clip((sr-d)*SS+.5,0,1); over(m,car); over(m*np.clip((Y-sy+sr*.1)/(sr*1.0),0,1)**1.2,hexc('#e8763a'),.75)
begin(); a=np.linspace(0,TAU,400); stroke(np.stack([sx+np.cos(a)*sr,sy+np.sin(a)*sr],1),2.2,taper=False); end(.85)
# ---------- Nubes doradas de biombo, en bandas de puntas redondas
def banda(x0,x1,y,h,seed):
    r=np.random.default_rng(seed); P=[]; th=h/2
    a=np.linspace(np.pi/2,3*np.pi/2,24); b=np.linspace(-np.pi/2,np.pi/2,24)
    P=[(x0+th+np.cos(q)*th,y+np.sin(q)*th) for q in a]+[(x1-th+np.cos(q)*th,y+np.sin(q)*th) for q in b]; return np.array(P)
def nubes(L,seed):
    M=np.zeros((H,W),np.float32); 
    for x0,x1,y,h in L: M=np.maximum(M,poly(banda(x0,x1,y,h,0)))
    M=(gaussian_filter(M,7*SS/2)>.5).astype(np.float32); M=gaussian_filter(M,.8)
    leaf=.5+.5*np.sign(np.sin(X/23+.3)*np.sin(Y/23+1.1)); gold=dor*(1+.045*(leaf-.5)[...,None]+.035*mot[...,None]+.03*fine[...,None]); img[:]=img*(1-M[...,None])+gold*M[...,None]
    e=gaussian_filter(M,1.2*SS); ed=np.clip(1-np.abs(e-.5)*5.2,0,1); over(ed,INK,.92)
    i2=gaussian_filter(M,5*SS); ed=np.clip(1-np.abs(i2-.80)*28,0,1)*M; over(ed,INK,.5)
if not wide:
    nubes([(-60,250,118,46),(-60,180,158,44),(40,330,86,34)],1); nubes([(520,900,196,48),(600,900,236,44),(470,700,168,32)],2); nubes([(-80,150,640,46),(-80,96,682,44)],3); nubes([(680,900,596,46),(730,900,638,44)],4)
else:
    nubes([(-60,200,92,42),(-60,130,130,42),(60,290,62,32)],1); nubes([(590,1010,120,48),(700,1400,162,46),(640,820,90,32),(930,1400,124,40)],2); nubes([(1010,1400,486,46),(1080,1400,528,46)],3)
# aves
begin()
for x,y,s in ([(590,96,17),(632,70,12),(662,104,10)] if not wide else [(470,52,15),(508,34,11),(800,232,12)]):
    a=np.linspace(0,1,20)
    for sg in (1,-1): stroke(np.stack([x+sg*a*s,y-np.sin(a*np.pi*.75)*s*.55+a*s*.1],1),2.6)
over(np.asarray(II,np.float32)/255,hexc('#efdfba'),.95)
# ---------- Mar de escamas (seigaiha) con volutas, como las nubes de la app
def puff(cx,cy,r,col,vol,seed):
    a0,a1,b0,b1=[int(np.clip(q,0,l)) for q,l in (((cy-r-3)*SS,H),((cy+r+3)*SS,H),((cx-r-3)*SS,W),((cx+r+3)*SS,W))]
    if a1<=a0 or b1<=b0: return
    X,Y,img=XX[a0:a1,b0:b1],YYY[a0:a1,b0:b1],IM()[a0:a1,b0:b1]
    d=np.hypot(X-cx,Y-cy); m=np.clip((r-d)*SS+.5,0,1); sh=np.clip((Y-cy+r)/(2*r),0,1)[...,None]; c=np.asarray(col)*(1.16-.42*sh)
    img[:]=img*(1-m[...,None])+c*m[...,None]
    e=np.clip((r*.028-np.abs(d-r*.985))*SS+.5,0,1)
    if vol:
        an=np.arctan2(Y-cy,X-cx)+seed; k=1-(d/r)**(1/.8); ph=(k*3.2-an/TAU)%1; l=np.abs(ph-.5); e=np.maximum(e,np.clip((.085+.05*np.sin(an*2+seed)-l)*r/3.2*SS*.75,0,1)*m*(d>r*.04))
    else:
        for q in range(1,7): d2=np.hypot(X-cx,Y-cy-r*q*.135); rr=r*(1-q*.135); e=np.maximum(e,np.clip((r*(.021-q*.0013)-np.abs(d2-rr))*SS+.5,0,1))
    img[:]=img*(1-e[...,None]*.95)+INK*e[...,None]*.95
def mar(y0,rows,seed,rad):
    r=np.random.default_rng(seed); cols=[hexc('#1f8b84'),azu,hexc('#45197a'),hexc('#1a6570'),hexc('#79122c'),hexc('#1f4583'),hexc('#371063'),azu]
    for j in range(rows):
        R=rad*(1+.22*j); y=y0+j*rad*.82; x=-R*r.uniform(0,1)
        while x<W0+R: q=R*r.uniform(.78,1.18); puff(x,y+r.uniform(-.16,.16)*R,q,cols[r.integers(len(cols))],r.uniform()<.3,r.uniform(0,6)); x+=q*1.28
# ---------- Paralela
C=(400,600,560) if not wide else (392,392,492)   # centro y ancho en pantalla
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
def cara(P,o,uv,base,seed,kn):
    Q=pr(o); m=poly(pr(P)); Hm=np.linalg.inv(homo(uv,Q)); w=Hm[2,0]*X+Hm[2,1]*Y+Hm[2,2]; u=(Hm[0,0]*X+Hm[0,1]*Y+Hm[0,2])/w; v=(Hm[1,0]*X+Hm[1,1]*Y+Hm[1,2])/w
    f=v*27+.9*np.sin(u*3.1+seed)+.5*np.sin(u*6.3+seed*2)+.6*np.sin(v*9+seed)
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
def tope(z):
    a=np.linspace(0,TAU,180); c=lambda r:pr(np.stack([np.cos(a)*r,YB+np.sin(a)*r,np.full_like(a,z)],1)); over(poly(c(RB)),hexc('#f0c684')); begin()
    for i,q in enumerate((.8,.6,.41,.24,.09)): stroke(c(RB*q)+[q*2.,-q*1.5],1.7,taper=False,wob=.8,seed=i)
    P=c(RB); stroke(P,4.4,taper=False,close=True); cc=c(0.0001).mean(0); 
    for an in (.5,2.4,4.4): stroke([cc+(P[int(an/TAU*179)]-cc)*.35,cc+(P[int(an/TAU*179)]-cc)*.93],1.8)
    end()
base=pr([(0,0,0)])[0,1]
over(np.clip((Y-base-12)/6,0,1),hexc('#1c0b33'))
mar(base-(20 if not wide else 34),2,5,52 if not wide else 44)
zf=LZ/2
tapa(-zf+TH,2,[(.12,.2,.07)]); barra(-zf+TH,zf-TH); tapa(zf,6,[(-.27,.16,.06),(.33,.42,.05)]); tope(zf)
mar(base+(150 if not wide else 128),5 if not wide else 3,8,58 if not wide else 48)
# ---------- Impresión: fibra del papel, veta del taco y tinta pareja
tac=np.sin(Y*1.1+3*noise(40,31,6)+2*noise(12,32,8)); img*= (1+.018*tac+.02*fine+.022*mot)[...,None]
fib=np.zeros((H,W),np.float32); fi=Image.new('L',(W,H)); df=ImageDraw.Draw(fi)
for _ in range(420): x,y=rn.uniform(0,W),rn.uniform(0,H); a=rn.uniform(0,TAU); l=rn.uniform(14,60); c=rn.uniform(-.6,.6); df.line([(x+np.cos(a+c*t)*l*t,y+np.sin(a+c*t)*l*t) for t in np.linspace(0,1,8)],fill=int(rn.uniform(30,90)),width=2)
fib=gaussian_filter(np.asarray(fi,np.float32)/255,.8); img=img*(1-fib[...,None]*.35)+hexc('#f7ecd0')*fib[...,None]*.35
r=np.hypot((X/W0-.5)/.75,(Y/H0-.5)/.78); img*=(1-.35*np.clip(r-.55,0,1))[...,None]
Image.fromarray((np.clip(img,0,1)*255).astype(np.uint8)).resize((W0,H0),Image.LANCZOS).save(f"out/paralela{'-ancho' if wide else ''}.png")
