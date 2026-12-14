"""El mundo dentro de la pintura de Análisis: noche de tinta roja, luna, halo del amuleto, escalones de energía y nubes moradas de opción."""
import sys
from tinta import *
from ocaso import nube, llama
MORADO=dict(T=['#2a0b56','#4a1a8a','#7a35c4','#b98af0'],tinta='#1c0640',luz='#eadcff',velo='#36107a',centro=['#6a2ab2','#4a1a8a','#300d66'],hebra='#c9a4f6')
def trazo(h,P,w,col,a=1.,close=False,blur=0): p=pt(col,a,blur=blur); p.setStyle(skia.Paint.kStroke_Style); p.setStrokeWidth(float(w)); p.setStrokeCap(skia.Paint.kRound_Cap); p.setStrokeJoin(skia.Paint.kRound_Join); h.c.drawPath(path(P,close),p)

def noche():
    """Aguada de tinta roja: el pigmento se corre y se junta en las orillas de cada mancha."""
    N=1400; y=np.mgrid[0:N,0:N][0]/N; n=noise(N,N,(60,150),1); m=noise(N,N,(26,60),2); f=noise(N,N,(7,11),3)
    k=np.clip(y+.085*n+.03*m,0,1); col=np.array([[int(c[i:i+2],16)/255 for i in (1,3,5)] for c in ('#17050f','#2a0613','#4a0917','#74101c','#a3242a','#c9493c')]); at=[0,.2,.42,.64,.84,1]
    A=np.stack([np.interp(k,at,col[:,i]) for i in range(3)],-1)
    for q,s,a in ((.2,(44,120),.5),(.9,(30,90),.42),(1.6,(22,64),.36),(2.3,(60,170),.4)):   # manchas con borde cargado
        g=noise(N,N,s,int(q*10)+20)+.10*f; inside=1/(1+np.exp(-(g-.55)*16)); edge=np.exp(-((g-.5)/.07)**2); A*=(1-a*.55*inside-a*.62*edge)[...,None]
    g=noise(N,N,(34,110),51)+.1*f; A+=(np.exp(-((g-.9)/.5)**2)*(.10+.16*y))[...,None]*[.95,.22,.2]   # velos encendidos
    h=Hoja(N,N,1); c=h.c; c.drawImage(skia.Image.fromarray((np.dstack([np.clip(A,0,1),np.ones((N,N))])*255).astype(np.uint8).copy(),skia.kRGBA_8888_ColorType),0,0); r=np.random.default_rng(6)
    c.drawRect(skia.Rect(0,0,N,N),pt(sh=rad((N*.5,N*.60),620,[('#2f5bff',.34),('#2340c8',.15),('#2340c8',0.)],[0,.5,1]),blend=skia.BlendMode.kScreen))
    for i in range(74):   # pinceladas secas
        q=r.uniform(.05,1); yy=N*q; x0=r.uniform(-300,N*.8); l=r.uniform(240,820); x=np.linspace(x0,x0+l,60); azul=i%6==0; brush(h,np.stack([x,yy+7*np.sin(x*.006+i)],1),r.uniform(2,11),'#3f74ff' if azul else ['#14030a','#e0553f','#5c0d18'][i%3],r.uniform(.10,.22) if azul else r.uniform(.12,.30),taper=.5,wob=0)
    for i in range(170): x,yy=r.uniform(0,N),r.uniform(0,N); c.drawCircle(float(x),float(yy),float(r.uniform(.8,1)**3*r.choice([1.4,2.2,4.5],p=[.6,.32,.08])),pt('#0a0206' if i%3 else '#ff9a7a',float(r.uniform(.3,.7))))
    guardar(grano(h.array(),5,.028,.035)[...,:3],'out/vigilia-noche.webp',None,84)

def luna():
    """Creciente dentro de su círculo. No alumbra: es pura tinta y papel."""
    W=520; h=Hoja(W,W,1); c=h.c; C=np.array([260,260]); R=236; r=np.random.default_rng(3); I=C+[-34,-30]; q=158
    D=ring(*C,R,n=300); shape(h,D,sh=lin((60,60),(460,460),['#8f7f86','#d9c9b4','#efe2c8'],[0,.5,1]))
    with clip(h,D):
        for x,y,s in((400,330,46),(330,424,38),(436,230,30),(236,456,26),(392,418,24),(150,440,20),(440,150,20)):
            k=np.linspace(0,1,80); a=k*2.3*TAU; rr=s*(1-k)**.8; shape(h,ring(x,y,s),'#c4b09c',a=.7); brush(h,np.stack([x+np.cos(a)*rr,y+np.sin(a)*rr],1),3.2,'#5c4a50',.75,taper=.3); brush(h,ring(x,y,s),3,'#5c4a50',.7,close=True)
        for i in range(40): a=-.9+i/40*3.4; r0=R-r.uniform(14,44); trazo(h,[C+[np.cos(a)*r0,np.sin(a)*r0],C+[np.cos(a+.05)*(R-5),np.sin(a+.05)*(R-5)]],1.8,'#5c4a50',.5)
    J=ring(*I,q,n=260); shape(h,J,sh=rad(I,q,['#3a0815','#24040e','#14030a'],[0,.7,1])); brush(h,J,6,close=True); brush(h,ring(*I,q+9,n=200,a0=-.5,a1=2.6),2.4,'#fff6e0',.8)
    S=I+[22,-6]; a=np.arange(8)/8*TAU-np.pi/2; rr=np.where(np.arange(8)%2==0,66,17)*np.where(np.arange(8)%4==2,.72,1); P=S+np.stack([np.cos(a)*rr,np.sin(a)*rr],1); shape(h,P,sh=lin(S-[40,60],S+[40,60],['#fff6e0','#d8b878']),w=5); trazo(h,[S-[0,44],S,S+[0,44]],2,'#5c4a50',.7); trazo(h,[S-[30,0],S,S+[30,0]],2,'#5c4a50',.7)
    brush(h,D,8,close=True); A=grano(h.array(),8,.03,.04); guardar(A,'out/luna.webp',None,88)

def halo():
    """Aureola de deidad: aros grabados, rayos de oro y lenguas de fuego."""
    W=1100; h=Hoja(W,W,1); C=np.array([550,550.]); at=lambda a,r:C+[np.cos(a)*r,np.sin(a)*r]
    for i in range(72):
        a=i/72*TAU; l=[190,92,138,92][i%4]; k=np.linspace(0,1,30); P=np.array([at(a+.028*np.sin(q*7+i)*q,338+l*q) for q in k]); brush(h,P,[9,4,6,4][i%4],['#f2c65a','#b3402a','#dca63a','#7a3a8a'][i%4],.92,taper=.75,wob=0)
    for i in range(24): a=i/24*TAU+TAU/48; llama(h,*at(a,322),84,np.degrees(a),30,('#5a0f16','#e0662a') if i%2 else ('#6b3d0c','#f6dc8c'))
    for r,w,col in((330,9,INK),(330,4.5,'#dca63a'),(304,7,INK),(304,3,'#b3751d')): brush(h,ring(*C,r,n=360),w,col,close=True,wob=0)
    for i in range(80): a=i/80*TAU; shape(h,ring(*at(a,317),6.4 if i%2 else 4,n=18),'#f6dc8c' if i%2 else '#b3402a',w=1.8,wob=0)
    guardar(grano(h.array(),9,.03,.04),'out/halo.webp',None,86)

def escalon(n,sd):
    """Losa de energía: cara de enfrente translúcida, canto encendido y corrientes de luz por dentro."""
    W,H=1120,320; h=Hoja(W,H,1.25); c=h.c; r=np.random.default_rng(sd); x0,x1,yb,yf,yd=60,1060,66,132,250
    T=np.array([(x0+74,yb),(x1-74,yb),(x1,yf),(x0,yf)],float); F=np.array([(x0,yf),(x1,yf),(x1-5,yd),(x0+5,yd)],float); U=np.array([T[0],T[1],T[2],F[2],F[3],T[3]])
    for w,a in((46,.28),(22,.42)): trazo(h,U,w,'#27c9e8',a,True,w*.5)
    c.drawPath(path(F),pt(sh=lin((0,yf),(0,yd),[('#46e6e2',.96),('#16a3bd',.90),('#0b5f94',.84),('#1c8fc0',.92)],[0,.34,.8,1])))
    with clip(h,F):
        for i in range(21):   # escamas grabadas, las mismas del mar y las nubes
            for j in range(3):
                x=x0-20+i*54+(27 if j%2 else 0); y=yf+36+j*42
                for q in(30,20,10): trazo(h,ring(x,y,q,n=24,a0=np.pi,a1=TAU),2,'#06324f',.34)
        for i in range(26):
            y=r.uniform(yf+8,yd-8); x=r.uniform(x0-60,x1-160); l=r.uniform(140,460); k=np.linspace(0,1,40); brush(h,np.stack([x+l*k,y+7*np.sin(k*5+i)],1),r.uniform(1.6,6),['#eaffff','#8ff7f0','#5ad0ff'][i%3],r.uniform(.3,.72),taper=.5,wob=0)
        for i in range(90): c.drawCircle(float(r.uniform(x0,x1)),float(r.uniform(yf,yd)),float(r.uniform(1,3.4)),pt('#e8ffff',float(r.uniform(.4,.95))))
        for x,s in((x0,1),(x1,-1)): c.drawRect(skia.Rect(0,yf,W,yd),pt(sh=lin((x,0),(x+s*90,0),[('#d8ffff',.62),('#7ff6ee',0.)])))
        trazo(h,[(x0,yd-7),(x1,yd-7)],5,'#c6fbff',.85)
    c.drawPath(path(T),pt(sh=lin((0,yb),(0,yf),[('#2fb9cf',.95),('#8ff5ee',.97),('#e4fffc',1.)],[0,.6,1])))
    with clip(h,T):
        for i in range(16): y=r.uniform(yb+6,yf-6); x=r.uniform(x0,x1-200); l=r.uniform(120,420); brush(h,[(x,y),(x+l*.5,y+3),(x+l,y)],r.uniform(1.4,4.5),['#ffffff','#1c8fb0','#d4fffa'][i%3],.55,taper=.5,wob=0)
    for P in(T,F): brush(h,np.vstack([P,P[:1]]),5.5,'#04202f',taper=.01,wob=.8)
    brush(h,[(x0+6,yf+1),(x1-6,yf+1)],11,'#f4ffff',1,taper=.02,wob=.4); brush(h,[(x0+90,yb+6),(x1-90,yb+6)],3,'#eaffff',.8,taper=.1)
    guardar(grano(h.array(),sd,.02,.03),f'out/{n}.webp',None,88)

F=dict(noche=noche,luna=luna,halo=halo,escalones=lambda:[escalon(f'escalon-{i+1}',11+i) for i in range(2)],nubes=lambda:[nube(f'nube-{i+1}',720,420,70+i,MORADO) for i in range(3)])
if __name__=='__main__':
    for n in sys.argv[1:] or F: F[n]()
