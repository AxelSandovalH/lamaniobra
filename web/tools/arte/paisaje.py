"""El paisaje por capas: cielo, cumbre (luna y Fuji nevado), nubes, pinos, suelo y los dos grupos de árboles de enfrente."""
import sys, flora; from flora import *
q_=sys.argv[1:]
def hoja(w,hh,k,u=1.): h=Hoja(w,hh,k); usar(h,u); return h,h.c
def sale(h,n,seed,q=84,f=.02): A=grano(h.array(),seed,f,.02); guardar(A,f'out/{n}.webp',None,q); print(n,A.shape)
def cielo():
    W,H=1500,1300; h,c=hoja(W,H,1); rn=np.random.default_rng(4); c.drawRect(skia.Rect(0,0,W,H),pt(sh=lin((0,0),(0,H),['#0b0524','#1a0c46','#232068','#1c4f7c','#1b7f8c','#164e70'],[0,.16,.30,.46,.62,1])))
    for i in range(240):
        x,y=rn.uniform(0,W),H*.5*rn.uniform()**1.2; s=rn.uniform(1.2,4); q=np.arange(8)/8*TAU; rr=np.where(np.arange(8)%2==0,s*1.8,s*.5); c.drawPath(path(np.stack([x+np.cos(q)*rr,y+np.sin(q)*rr],1)),pt('#d9f4ee',rn.uniform(.35,.9)))
    A=grano(h.array(),5,.018,.03)[...,:3]; guardar(A,'out/cielo.webp',None,80)
def cumbre():
    W,H=2400,1500; h,c=hoja(W,H,.8,1.5); rn=np.random.default_rng(21); MX,MY,MR=1200,330,272; PY=474; cw=158
    for i in range(34): r=MR*(1.10+.05*(i%5)); a0=rn.uniform(0,TAU); r=min(r,322); brush(h,ring(MX,MY,r,n=60,a0=a0,a1=a0+rn.uniform(.2,.7)),2.6,'#f2dca0',.34,taper=.4)
    r_=MR*.72; off=MR*.2825/np.sqrt(2); D=ring(MX,MY,MR,n=400); S=ring(MX-off,MY-off,r_,n=400); shape(h,D,sh=lin((MX-MR,MY-MR),(MX+MR,MY+MR),['#1a0d44','#2b1a66']),w=7)
    for i in range(1,9): brush(h,ring(MX-off,MY-off,r_*(1-i*.11)),1.8,'#0c0620',.5,close=True)
    cr=skia.Op(path(D),path(S),skia.PathOp.kDifference_PathOp); c.drawPath(cr,pt(sh=lin((MX-MR,MY-MR),(MX+MR,MY+MR),['#fffdf6','#fbeccb','#f0cf8c'],[0,.6,1])))
    with clip(h,cr):
        for i in range(11): k=(i/11)**.7; q=r_+(MR-r_)*(.2+.8*k); o=off*(1-(.2+.8*k)); brush(h,ring(MX-o,MY-o,q,n=160,a0=-.7-k*.6,a1=2.27+k*.6),1.8+3.2*k,'#7a3a3a',.22+.36*k,taper=.3)
        brush(h,S,6,close=True)
    # Fuji: faldas largas y suaves; la nieve ocupa casi la mitad de lo que se ve
    HT=1000.; ew=lambda t:cw+1120*t**1.42
    lad=lambda t,s:np.array([1200+s*ew(t)+(6*np.sin(t*31+s) if 0 else 0),PY+t*HT]); t=np.linspace(0,1.03,130); L=np.array([lad(q,-1) for q in t]); R=np.array([lad(q,1) for q in t])
    x=np.linspace(-1,1,40); boca=np.stack([1200+x*cw,PY+7*np.sin(x*9)+13*(1-x*x)*np.cos(x*2.4)-5*np.abs(x)**8],1); V=np.vstack([L[::-1],boca,R])
    c.drawPath(path(V),pt(sh=lin((0,PY),(0,PY+HT),['#3a3f86','#2b2a70','#232061','#1b4a70','#1d6a7c'],[0,.3,.55,.82,1])))
    with clip(h,V):
        c.drawRect(skia.Rect(0,0,W,H),pt(sh=lin((700,0),(1800,0),[('#0a0428',.55),('#0a0428',.12),('#49b9bd',.22)],[0,.5,1])))
        for i in range(150):
            s=(i+.5)/150*2-1; tt=np.linspace(rn.uniform(.1,.3),rn.uniform(.55,1.02),50); w=ew(tt)*s+4*np.sin(tt*24+i*2); brush(h,np.stack([1200+w,PY+tt*HT],1),rn.uniform(2,6),'#0d0730',.72,taper=.5)
            if i%3==0: brush(h,np.stack([1200+w+7,PY+tt*HT],1)[6:-14],2,'#6ccfcc',.38,taper=.5)
        # Borde de la nieve: lenguas que bajan por las cárcavas
        n=720; s=np.linspace(-1,1,n); r=np.random.default_rng(3); e=np.zeros(n); pk=np.sort(np.r_[np.linspace(-1,1,27)+r.uniform(-.02,.02,27)]); 
        for p,l in zip(pk,np.tile([.17,.07,.23,.10,.14,.05,.20,.09],4)): e=np.maximum(e,l*r.uniform(.8,1.2)*np.clip(1-np.abs(s-p)/.052,0,1)**.8)
        T=.235+.06*np.cos(s*2.6)+e; N=np.stack([1200+ew(T)*s*1.02,PY+T*HT],1); N=np.vstack([[[1200-cw-60,PY-40],[1200+cw+60,PY-40]],N[::-1]])
        c.drawPath(path(N+[0,11]),pt('#0c0730',.55)); c.drawPath(path(N),pt(sh=lin((880,0),(1560,0),['#6f8fc8','#b9d6ea','#f6fbf6','#fff6dc'],[0,.32,.68,1])))
        with clip(h,N):
            c.drawRect(skia.Rect(0,PY,W,PY+520),pt(sh=lin((0,PY),(0,PY+470),[('#ffffff',.5),('#ffffff',0.),('#3f86b0',.42)],[0,.4,1])))
            for i in range(84):
                s_=(i+.5)/84*2-1; a,b=rn.uniform(0,.12),rn.uniform(.16,.44); tt=np.linspace(a,b,40); w=ew(tt)*s_+3*np.sin(tt*30+i); brush(h,np.stack([1200+w,PY+10+tt*HT],1),rn.uniform(1.6,4.4),'#3c5c9c' if s_<.25 else '#7a94b8',.62,taper=.5)
        brush(h,N[2:],5)
        # grietas de roca a la sombra del borde
        for i in range(46): s_=rn.uniform(-.95,.95); a=rn.uniform(.05,.28); tt=np.linspace(a,a+rn.uniform(.03,.08),12); brush(h,np.stack([1200+ew(tt)*s_,PY+tt*HT],1),rn.uniform(3,7),'#26286a',.7,taper=.5)
        c.drawRect(skia.Rect(0,0,W,H),pt(sh=lin((0,PY+560),(0,PY+HT),[('#1f8a94',0.),('#1f8a94',.55)])))
    brush(h,L,7); brush(h,R,7); brush(h,boca,7,taper=0); brush(h,R[:70]-[9,-3],3.4,'#fff2c8',.85,taper=.3)
    # desvanecer solo el alfa (el color viene sin premultiplicar)
    B=h.array(); yy=np.linspace(0,1,B.shape[0])[:,None,None]; B[...,3:]*=np.clip((1-yy)/.16,0,1); guardar(grano(B,9,.02,.02),'out/cumbre.webp',None,86)
def nubes():
    T=['#0a3041','#0f4b58','#176a72','#34918f']
    for n,(W,H,bl,sd) in enumerate([(760,250,[(120,168,52),(200,128,66),(300,92,82),(410,104,74),(510,140,62),(610,166,50),(690,186,34),(350,170,70),(240,180,52),(460,178,58),(560,190,40),(60,190,32)],1),(560,180,[(80,126,36),(150,94,50),(240,68,58),(330,88,50),(410,116,40),(480,132,28),(250,120,54),(340,128,40),(170,130,36)],2),(340,120,[(54,84,24),(110,60,36),(180,48,40),(240,72,30),(290,88,20),(170,82,34)],3)]):
        h,c=hoja(W,H,1.4); rn=np.random.default_rng(sd); y0=max(b[1]+b[2]*.45 for b in bl); floor=skia.Path(); floor.addRect(skia.Rect(0,0,W,y0)); on=lambda x,y,r:path(np.stack([x+np.cos(a)*r*(1+.04*np.abs(np.sin(a*5+x))),y+np.sin(a)*r*(1+.04*np.abs(np.sin(a*5+x)))],1)); a=np.linspace(0,TAU,90)
        u=None
        for b in bl: q=on(*b); u=q if u is None else skia.Op(u,q,skia.PathOp.kUnion_PathOp)
        bar=skia.Path(); bar.addRRect(skia.RRect.MakeRectXY(skia.Rect(16,y0-30,W-16,y0),15,15)); u=skia.Op(skia.Op(u,floor,skia.PathOp.kIntersect_PathOp),bar,skia.PathOp.kUnion_PathOp); c.drawPath(u,pt(T[1]))
        c.save(); c.clipPath(u,skia.ClipOp.kIntersect,True)
        for x,y,r in sorted(bl,key=lambda b:b[1]):
            q=on(x,y,r); c.drawPath(q,pt(sh=lin((x-r*.4,y+r),(x+r*.5,y-r),[T[0],T[1],T[2],T[3]],[0,.4,.75,1]))); p=pt(INK,.85); p.setStyle(skia.Paint.kStroke_Style); p.setStrokeWidth(3); c.drawPath(q,p)
            k=np.linspace(0,1,70); sg=rn.choice([-1,1]); aa=sg*k*2.3*TAU+rn.uniform(0,6); rr=r*.82*(1-k)**.8; brush(h,np.stack([x+np.cos(aa)*rr,y+np.sin(aa)*rr],1),2.6,'#062530',.75,taper=.3); brush(h,ring(x,y,r*.9,n=30,a0=-1.9,a1=-.2),2.4,'#a6e2d6',.75,taper=.4)
        c.drawRect(skia.Rect(0,y0-46,W,y0),pt(sh=lin((0,y0-46),(0,y0),[('#08323f',0.),('#08323f',.9)]))); c.restore(); p=pt(INK); p.setStyle(skia.Paint.kStroke_Style); p.setStrokeWidth(4); c.drawPath(u,p); brush(h,[(40,y0-8),(W*.45,y0-8)],2,'#7cc8c0',.5)
        sale(h,f'nube-{n+1}',30+n,84)
def pinos():
    W,H=2800,1100; h,c=hoja(W,H,.8); rn=np.random.default_rng(12); cx=W/2
    filas=[(430,46,300,['#23386e','#2c5186','#3a6f98'],.50),(330,34,400,['#231c5a','#2e2a74','#3d418e'],.55),(190,25,520,['#1d1148','#2c1a63','#40297f'],.62),(20,18,640,['#150a30','#23124a','#351d68'],.66)]
    for f,(b,n,al,cols,asp) in enumerate(filas):
        xs=[(i+.5+rn.uniform(-.3,.3))/n*W for i in range(n)]; rn.shuffle(xs)
        for i,x in enumerate(xs):
            v=np.clip(abs(x-cx)/900,0,1); a=al*(.66+.50*v)*rn.uniform(.78,1.2); conifera(x,H-b,a,a*asp*rn.uniform(.75,.95),cols,f*100+i,luz=1 if x<cx else -1,det=.7+.2*f)
        c.drawRect(skia.Rect(0,H-b-190,W,H),pt(sh=lin((0,H-b-190),(0,H-b+20),[(['#2a7f92','#2a4f8c','#2a1a5e','#12072a'][f],0.),(['#2a7f92','#2a4f8c','#2a1a5e','#12072a'][f],[.6,.55,.7,.9][f])]),blend=skia.BlendMode.kSrcATop))
        c.drawRect(skia.Rect(0,H-b,W,H),pt(['#1d4a6c','#1e1a52','#180c3a','#100624'][f]))
    sale(h,'pinos',41,82)
def suelo():
    W,H=2600,520; h,c=hoja(W,H,.85); rn=np.random.default_rng(7); x=np.linspace(0,W,200); g=np.stack([x,44+12*np.sin(x*.004)+7*np.sin(x*.013+1)],1); G=np.vstack([g,[[W,H],[0,H]]]); c.drawPath(path(G),pt(sh=lin((0,30),(0,H),['#8a1c34','#64112a','#430a20','#240513'],[0,.25,.6,1])))
    with clip(h,G):
        c.drawRect(skia.Rect(0,0,W,H),pt(sh=rad((W/2,40),1200,[('#e0485a',.30),('#e0485a',0.)])))
        for i in range(34): y=60+(H-60)*(i/34)**1.5; xx=np.linspace(0,W,160); brush(h,np.stack([xx,y+(5+y*.02)*np.sin(xx*.006+i*1.7)+4*np.sin(xx*.017+i)],1),1.4+y*.006,'#1d0410',.45,taper=.05,wob=0)
    for i in range(2100):
        y=46+(H-46)*rn.uniform()**1.25; xx=rn.uniform(0,W); s=9+38*(y/H); col=['#a8243c','#7c1630','#c43a4c','#4c0c24','#e2766a'][rn.choice(5,p=[.3,.3,.17,.18,.05])]; b=rn.uniform(-.5,.5); brush(h,smooth([(xx,y),(xx+b*s*.3,y-s*.6),(xx+b*s,y-s)],8),1.8+s*.06,col,.9,taper=.5,wob=0,seed=1)
    brush(h,g,4,'#1d0410',.6)
    for i in range(420): xx,y=rn.uniform(0,W),70+(H-80)*rn.uniform(); s=(5+7*y/H)*rn.uniform(.7,1.2); a=rn.uniform(0,TAU); q=ring(0,0,s,s*.5,12); q=np.stack([xx+q[:,0]*np.cos(a)-q[:,1]*np.sin(a),y+(q[:,0]*np.sin(a)+q[:,1]*np.cos(a))*.6],1); shape(h,q,PINK[rn.integers(2,5)],w=1.2,a=.95,wob=0)
    sale(h,'suelo',51,82)
def arboles(izq):
    W,H=1000,1800; h,c=hoja(W,H,.75,1.); X=(lambda x:x) if izq else (lambda x:W-x); lz=1 if izq else -1; Pt=lambda L:[(X(a),b) for a,b in L]; sd=0 if izq else 500; M2=['#231247','#341d66','#4a2d86']
    for x,y,w in(((690,1640,190),(90,1758,170),(330,1690,190),(470,1600,150)) if izq else ((640,1680,250),(130,1768,150),(360,1700,200),(90,1610,190))): c.drawOval(skia.Rect(X(x)-w,y-26,X(x)+w,y+34),pt('#1a0410',.7,blur=14))
    if izq:
        conifera(X(120),1600,1180,620,MOR,1,lz); conifera(X(470),1590,900,460,MOR,2,lz)
        tronco(Pt([(690,1640),(700,1200),(742,700),(775,240),(790,-60)]),128,62,PBARK,31,True,lz)
        for x,y,w,s in((640,130,210,1),(850,60,170,2),(600,300,170,3),(845,235,105,4)): copa(X(x),y,w,6,M2,s+sd)
        conifera(X(330),1680,800,420,M2,3,lz)
        tronco(Pt([(90,1760),(150,1450),(290,1190),(420,1010)]),120,58,BARK,33,False,lz); tronco(Pt([(370,1080),(520,930),(690,850),(820,815)]),50,13,BARK,41,False,lz); tronco(Pt([(250,1250),(200,1050),(120,900)]),54,20,BARK,42,False,lz)
        for x,y,r,s in((60,860,170,50),(230,850,160,51),(420,900,160,52),(120,1030,120,53),(580,850,125,54),(720,790,105,55),(845,800,72,56),(520,985,90,57)): ramo(X(x),y,r,s,(.5*lz,-.75))
    else:
        conifera(X(90),1600,1240,600,MOR,5,lz); conifera(X(860),1570,690,330,MOR,6,lz)
        tronco(Pt([(640,1680),(668,1200),(735,700),(800,200),(825,-60)]),190,84,PBARK,32,True,lz)
        for x,y,w,s in((660,110,220,1),(880,40,150,2),(560,290,190,3),(690,380,130,4)): copa(X(x),y,w,6,M2,s+sd)
        conifera(X(360),1690,960,480,M2,7,lz)
        tronco(Pt([(130,1770),(170,1500),(130,1290),(190,1120)]),96,44,BARK,34,False,1); tronco(Pt([(180,1180),(330,1080),(470,1040)]),40,12,BARK,43,False,lz)
        for x,y,r,s in((60,1060,140,60),(210,1010,150,61),(360,1050,115,62),(480,1040,72,63),(110,1180,90,64)): ramo(X(x),y,r,s,(.5*lz,-.75))
        ramo(X(870),770,78,66,(.5*lz,-.75)); ramo(X(780),800,60,67,(.5*lz,-.75)); tronco(Pt([(735,850),(770,812),(840,785)]),22,8,BARK,45,False,lz); ramo(X(870),775,70,68,(.5*lz,-.75))
    sale(h,'arboles-izquierda' if izq else 'arboles-derecha',61,84)
F=dict(cielo=cielo,cumbre=cumbre,nubes=nubes,pinos=pinos,suelo=suelo,izq=lambda:arboles(1),der=lambda:arboles(0))
for n in q_ or F: F[n]()
