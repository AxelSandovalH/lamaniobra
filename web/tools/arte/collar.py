"""El collar del ojo. Con `ojo` sale solo el amuleto, sin cadena ni rubí; con `rubi`, solo el rubí (para que pueda mirar)."""
import sys
from tinta import *
W,H=1100,900; h=Hoja(W,H,2); c=h.c; rn=np.random.default_rng(4)
MODO=sys.argv[1] if len(sys.argv)>1 else 'collar'
CX,CY,A,B=550,622,262,226
G0,G1,G2,G3,G4='#fff4c2','#f9d765','#e0a529','#a0620f','#4a2408'
# ---------- Cadena: el collar completo, cerrado por detrás
top=CY-B-46
P=smooth([(CX,top),(CX-95,top-38),(CX-250,top-112),(CX-392,top-205),(CX-400,top-268),(CX-250,top-306),(CX,top-318),(CX+250,top-306),(CX+400,top-268),(CX+392,top-205),(CX+250,top-112),(CX+95,top-38)],900,close=True)
P=np.vstack([P,P[:1]]); Q,t=resample(P,1.); L=t[-1]; n=int(round(L/25/2))*2; 
def link(i,back):
    s=(i/n)*L; j=int(np.interp(s,t,np.arange(len(t)))); x,y=Q[j]; d=Q[min(j+3,len(Q)-1)]-Q[max(j-3,0)]; an=np.degrees(np.arctan2(d[1],d[0])); dep=np.clip((top-30-y)/290,0,1); k=1.12-.42*dep; dk=.45*dep
    f=lambda q:mix(q,'#3a1440',dk)
    c.save(); c.translate(float(x),float(y)); c.rotate(float(an)); c.scale(float(k),float(k))
    if i%9==4:   # cuentas de amatista engastadas
        shape(h,ring(0,0,15),sh=rad((-5,-6),20,[f('#e2b6ff'),f('#8a3fd0'),f('#2c0a52')],[0,.45,1]),w=3); brush(h,ring(0,0,10,n=30,a0=3.4,a1=4.9),2.2,'#ffffff',.85)
        for sg in(-1,1): shape(h,ring(sg*15,0,4,9),f(G1),w=2)
    elif i%2: 
        o=skia.Path(); o.addRRect(skia.RRect.MakeRectXY(skia.Rect(-19,-11,19,11),11,11)); i_=skia.Path(); i_.addRRect(skia.RRect.MakeRectXY(skia.Rect(-11.5,-4.2,11.5,4.2),4.2,4.2)); o.addPath(i_); o.setFillType(skia.PathFillType.kEvenOdd)
        c.drawPath(o,pt(sh=lin((0,-11),(0,11),[f(G0),f(G1),f(G2),f(G3)],[0,.3,.62,1]))); p=pt(INK); p.setStyle(skia.Paint.kStroke_Style); p.setStrokeWidth(2.7); c.drawPath(o,p)
        brush(h,[(-12,-7.6),(8,-7.6)],1.8,'#fffbe0',.9)
    else:
        rr=skia.RRect.MakeRectXY(skia.Rect(-15,-4.6,15,4.6),4.6,4.6); c.drawRRect(rr,pt(sh=lin((0,-5),(0,5),[f(G1),f(G2),f(G3)]))); p=pt(INK); p.setStyle(skia.Paint.kStroke_Style); p.setStrokeWidth(2.5); c.drawRRect(rr,p)
    c.restore()
if MODO=='collar':
    for par in (0,1):
        for i in range(n):
            if i%2==par: link(i,0)
    # broche
    x,y=CX,top-318; shape(h,ring(x,y,20,13),sh=lin((x,y-13),(x,y+13),[G1,G3]),w=2.8)
    # ---------- Asa
    o=ring(CX,top+6,27,38); i_=ring(CX,top+6,14,24); pa=path(o); pa.addPath(path(i_)); pa.setFillType(skia.PathFillType.kEvenOdd); c.drawPath(pa,pt(sh=lin((CX-27,0),(CX+27,0),[G0,G1,G2,G3],[0,.3,.65,1]))); brush(h,o,4,close=True); brush(h,i_,3,close=True)
# ---------- Disco de borde ondulado
N=44; a=np.linspace(0,TAU,1800); e=lambda s,amp:np.stack([CX+np.cos(a)*A*(s+amp*np.cos(a*N)),CY+np.sin(a)*B*(s+amp*np.cos(a*N))],1)
shape(h,e(1.03,.024)+[5,8],INK); shape(h,e(1.03,.024),sh=lin((CX-A,CY-B),(CX+A,CY+B),[G0,G1,G2,G3],[0,.28,.62,1]),w=5)
for i in range(N):   # cada onda es una escama, como el mar
    q=(i)/N*TAU; px,py=CX+np.cos(q)*A*.99,CY+np.sin(q)*B*.99; 
    for r,w_ in((15,2.1),(9.5,1.6),(4.5,1.4)): brush(h,ring(px,py,r,n=26,a0=q-1.75,a1=q+1.75),w_,G4,wob=0)
shape(h,ring(CX,CY,A*.915,B*.905,400),sh=rad((CX-60,CY-70),A*1.25,[G1,'#dfa52e','#b87516','#7c4209'],[0,.4,.75,1]),w=3.6)
brush(h,ring(CX,CY,A*.80,B*.785,400),2,G4,close=True)
for i in range(N*2):   # granulado
    q=(i+.5)/(N*2)*TAU; px,py=CX+np.cos(q)*A*.858,CY+np.sin(q)*B*.845; r=7.4 if i%2 else 4.6; shape(h,ring(px,py,r,n=24),sh=rad((px-2,py-2.5),r*1.4,[G0,G1,G3]),w=1.7,wob=0)
# buril: hebras radiales onduladas
for i in range(210):
    q=i/210*TAU; s=np.linspace(rn.uniform(.36,.5),.785,26); an=q+.026*np.sin(s*36+i*.5)+.01*np.sin(s*70); brush(h,np.stack([CX+np.cos(an)*A*s,CY+np.sin(an)*B*s],1),1.5 if i%3 else 2.3,G4,.62 if i%3 else .8,wob=0)
W_,H_=158,80
lid=lambda x,s:CY-s*H_*(np.maximum(0,1-np.abs(x/W_)**2.1))**1.12
# ---------- Rayos
def rayo(k,side,long,s):
    x0=k*W_*.86; y0=lid(x0,side)-side*13; an=k*.92; d=np.array([np.sin(an),-side*np.cos(an)]); T=0
    while np.hypot((x0+d[0]*T-CX*0)/A,(y0+d[1]*T-CY)/B)<1.03: T+=1
    L=T+s if long else T*s; nn=np.array([-d[1],d[0]]); u=np.linspace(0,1,40); w=(10.5 if long else 4.2)*(.5+.5*u)*np.sqrt(np.clip(np.minimum(u*9,(1-u)*(8 if long else 4)),0,1)); o=np.array([CX+x0,y0]); m=o+d*(4+u*(L-4))[:,None]
    P=np.vstack([m+nn*w[:,None],(m-nn*w[:,None])[::-1]]); lit=nn if nn[0]<0 else -nn
    c.drawPath(path(P+[4,6]),pt(G4,.75)); shape(h,P,sh=lin(o+lit*10,o-lit*10,[G0,G1,G2,G3],[.05,.35,.6,1]),w=3.2 if long else 2)
    if long: brush(h,(m+lit*(w*.42)[:,None])[6:-6],2.3,'#fffbe2',.95); brush(h,(m-lit*(w*.45)[:,None])[5:-5],1.6,G4,.8)
for sd in(1,-1):
    for i in range(9):
        k=i/4-1
        if i<8: rayo(k+.125,sd,False,.56)
    for i in range(9): rayo(i/4-1,sd,True,24+13*(i%2))
# ---------- Hojas de las comisuras
for s in(1,-1):
    for an,l,w in [(.95,58,11),(-.95,58,11),(.34,76,13),(-.34,76,13)]:
        o=np.array([CX+s*(W_+3),CY+0.]); u=np.linspace(0,1,30); b=an+.5*u*np.sign(an); m=o+np.stack([s*np.cos(b)*l*u,-np.sin(b)*l*u],1); d=np.gradient(m,axis=0); d/=np.hypot(*d.T)[:,None]; nn=np.stack([-d[:,1],d[:,0]],1); q=w*np.sin(np.pi*u**.75)[:,None]
        P=np.vstack([m+nn*q,(m-nn*q)[::-1]]); c.drawPath(path(P+[3,5]),pt(G4,.7)); shape(h,P,sh=lin(m[0],m[-1],[G2,G1,G0]),w=2.8); brush(h,m[2:-3],1.7,G4)
# ---------- Ojo
x=np.linspace(-W_,W_,120); alm=lambda g:np.vstack([np.stack([CX+x*(1+g/W_),lid(x,1)-g*(1-(x/W_)**2*.6)],1),np.stack([CX+x*(1+g/W_),lid(x,-1)+g*(1-(x/W_)**2*.6)],1)[::-1]])
shape(h,alm(21)+[4,6],G4); shape(h,alm(21),sh=lin((CX-W_,CY-H_),(CX+W_*.6,CY+H_),[G0,G1,G2,G3],[0,.35,.7,1]),w=4.2); brush(h,alm(13)[:120],2.6,'#fffbe2',.9); brush(h,alm(12)[120:],2,G4,.8)
shape(h,alm(2),sh=lin((0,CY-H_),(0,CY+H_),['#e9bd58','#fff2c4','#f4d27c','#c8892c'],[0,.4,.7,1]),w=4)
with clip(h,alm(1)):
    for s in(1,-1):
        for i in range(11): # curvas del globo
            r=92+i*6.4; brush(h,ring(CX,CY,r,r*.92,60,(-.8 if s>0 else np.pi-.8),(.8 if s>0 else np.pi+.8)),1.5,G3,.35+.05*i)
    brush(h,alm(-7)[:120],7,G3,.35)
def recorte(n,x,y): A=grano(h.array(),5)[(CY-y)*2:(CY+y)*2,(CX-x)*2:(CX+x)*2]; guardar(A,f'out/{n}.webp',(x*3,y*3),90)
if MODO=='ojo': recorte('amuleto',330,278); sys.exit()
if MODO=='rubi': c.clear(0)
R=73
shape(h,ring(CX,CY,R+13),sh=lin((CX-R,CY-R),(CX+R,CY+R),[G0,G1,G3]),w=3.6)
for i in range(52): q=i/52*TAU; px,py=CX+np.cos(q)*(R+7.5),CY+np.sin(q)*(R+7.5); shape(h,ring(px,py,3.1,n=14),G1,w=1.2,wob=0)
# ---------- Rubí de talla brillante
rg=lambda n_,r,tn:[np.array([CX+np.cos((i+tn)/n_*TAU+.2)*r,CY+np.sin((i+tn)/n_*TAU+.2)*r]) for i in range(n_)]
T,M,E=rg(8,R*.54,0),rg(8,R*.79,.5),rg(16,R,0); Lz=np.array([-.6,-.8])
def faceta(P,seed):
    m=np.mean(P,0); d=(m-[CX,CY])/R; v=d@Lz; r=np.random.default_rng(seed).uniform(-1,1); t=np.clip(.46+.42*v+.36*r,0,1); cols=['#4a0014','#9c0020','#e00f2f','#ff3550','#ff9aa2']; i=min(3,int(t*4)); col=mix(cols[i],cols[i+1],t*4-i); shape(h,P,sh=lin(m-Lz*-12,m+Lz*-14,[mix(col,'#ffffff',.14),mix(col,'#20000a',.22)]),w=1.7,col='#2a0009',wob=0)
for i in range(8):
    faceta([T[i],T[(i+1)%8],M[i]],i); faceta([T[i],M[i-1],E[2*i],M[i]],20+i); faceta([M[i],E[2*i],E[2*i+1]],40+i); faceta([M[i],E[2*i+1],E[(2*i+2)%16]],60+i)
shape(h,T,sh=lin(T[5],T[1],['#ff6a7b','#f01a3a','#a80022']),w=2,col='#2a0009',wob=0)
I8=rg(8,R*.36,.5); I4=rg(8,R*.15,0)
for i in range(8): faceta([T[i],T[(i+1)%8],I8[i]],80+i); faceta([I8[i],I8[(i+1)%8],I4[(i+1)%8]],100+i)
shape(h,I4,'#ff8f95',w=1.3,col='#2a0009',wob=0)
for P_ in ([T[4],T[5],M[4]],[T[5],M[4],E[10],M[5]]): c.drawPath(path(P_),pt('#fff4ee',.82))
brush(h,ring(CX,CY,R*.9,n=40,a0=.4,a1=1.5),3,'#ff9aa4',.75); brush(h,ring(CX,CY,R+1),3.4,close=True)
for i in range(8): q=(i+.5)/8*TAU; px,py=CX+np.cos(q)*(R+1),CY+np.sin(q)*(R+1); shape(h,ring(px,py,7.4,n=24),sh=rad((px-2,py-3),10,[G0,G1,G3]),w=2,wob=0)
if MODO=='rubi': recorte('rubi',90,90); sys.exit()
S=grano(h.array(),5); guardar(S,'out/collar.webp',(W*3//2*2//2,H*3//2)); bg=np.ones((H*2,W*2,3),np.float32)*[.16,.06,.26]; guardar(bg*(1-S[...,3:])+S[...,:3]*S[...,3:],'out/collar-v.png',(W,H))
