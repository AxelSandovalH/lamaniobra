"""El mundo dentro de la pintura: cielo del ocaso, sol, nubes de opción y el dragón en piezas (cuerpo, cabeza y pata)."""
import sys
from tinta import *
ROJO=['#3d0710','#7a0f1c','#a81a24','#c8322c']; ORO=['#6b3d0c','#b3751d','#dca63a','#f6dc8c']; NEG='#120a10'
def sale(h,n,seed,q=88,f=.018,m=.02): A=grano(h.array(),seed,f,m); guardar(A,f'out/{n}.webp',None,q); print(n,A.shape)
def trazo(h,P,w,col,a=1.): p=pt(col,a); p.setStyle(skia.Paint.kStroke_Style); p.setStrokeWidth(w); p.setStrokeJoin(skia.Paint.kRound_Join); h.c.drawPath(path(P),p)

def cielo():
    W,H=1400,1400; h=Hoja(W,H,1); c=h.c; rn=np.random.default_rng(8)
    c.drawRect(skia.Rect(0,0,W,H),pt(sh=lin((0,0),(0,H),['#0d1650','#1d3486','#4458a8','#8a6cb4','#d07fae','#f09aa6','#f7b59a'],[0,.20,.40,.56,.72,.88,1])))
    # Pinceladas largas de bokashi, como en el grabado
    for i in range(64):
        k=rn.uniform(0,1); y=H*(.06+.92*k); x0=rn.uniform(-300,W*.8); l=rn.uniform(260,900); col=['#24409a','#6f78c8','#c487c4','#f4b0c0','#ffd0b8'][min(4,int(k*5))]; x=np.linspace(x0,x0+l,60); brush(h,np.stack([x,y+5*np.sin(x*.006+i)],1),rn.uniform(3,13),col,rn.uniform(.14,.34),taper=.5,wob=0)
    for i in range(60):
        x,y,s=rn.uniform(0,W),H*.34*rn.uniform()**1.3,rn.uniform(1.2,3); q=np.arange(8)/8*TAU; rr=np.where(np.arange(8)%2==0,s*1.8,s*.5); c.drawPath(path(np.stack([x+np.cos(q)*rr,y+np.sin(q)*rr],1)),pt('#e6ecff',rn.uniform(.3,.75)))
    guardar(grano(h.array(),5,.02,.025)[...,:3],'out/ocaso-cielo.webp',None,82)
def sol():
    W=900; h=Hoja(W,W,1); C,R=(W/2,W/2),300
    for i in range(40): a=i/40*TAU; r0=R+16; r1=R+44+46*(i%2); brush(h,[(C[0]+np.cos(a)*r0,C[1]+np.sin(a)*r0),(C[0]+np.cos(a)*r1,C[1]+np.sin(a)*r1)],5,'#ffd7a0',.5,taper=.5,wob=0)
    D=ring(*C,R,n=400); shape(h,D,sh=lin((0,C[1]-R),(0,C[1]+R),['#a30f2c','#cf2436','#ee5a3c','#ffae5e'],[0,.4,.7,1]))
    with clip(h,D):
        for i in range(11): k=-.1+i*.1; hw=R*np.sqrt(max(0,1-k*k)); brush(h,np.stack([np.linspace(C[0]-hw,C[0]+hw,70),C[1]+R*k+5*np.sin(np.linspace(0,9,70)+i)],1),2.5+i*.8,'#ffcf8e',.5,wob=1)
    brush(h,D,7,close=True); sale(h,'ocaso-sol',4)

TURQUESA=dict(T=['#0b3d4a','#12606b','#1f8a8e','#4fbdb4'],tinta='#083440',luz='#c4f2e6',velo='#0d4f5b',centro=['#1f8288','#14636d','#0e4a57'],hebra='#7fd8cc')
def nube(n,W,H,sd,pal=TURQUESA):
    """Nube con el centro en calma para el texto y la orilla de volutas."""
    h=Hoja(W,H,1); c=h.c; rn=np.random.default_rng(sd); cx,cy=W/2,H/2; T=pal['T']
    el=lambda a,f:np.array([cx+np.sign(np.cos(a))*abs(np.cos(a))**.9*(W/2)*f,cy+np.sign(np.sin(a))*abs(np.sin(a))**.9*(H/2)*f])
    # Volutas de tamaños distintos, grandes arriba, y una segunda vuelta por dentro.
    B=[]; ang=rn.uniform(0,.3); fin=ang+TAU-.12
    while ang<fin:
        up=max(0,-np.sin(ang)); r=H*(rn.uniform(.11,.19)+up*rn.uniform(0,.09)); e=rn.uniform(0,.05)*H; x,y=cx+(W/2-r-5-e*1.6)*np.cos(ang),cy+(H/2-r-5-e)*np.sin(ang); B.append((x,y,r)); ang+=r*1.22/np.hypot((W/2-r)*np.sin(ang),(H/2-r)*np.cos(ang))
    for x,y,r in B[::2]: B.append((cx+(x-cx)*.86,cy+(y-cy)*.80,r*rn.uniform(.6,.9)))
    m=len(B)
    a=np.linspace(0,TAU,90); on=lambda x,y,r:path(np.stack([x+np.cos(a)*r,y+np.sin(a)*r],1)); u=path(np.array([el(q,.80) for q in np.linspace(0,TAU,160)]))
    for b in B: u=skia.Op(u,on(*b),skia.PathOp.kUnion_PathOp)
    c.drawPath(u,pt(T[1])); c.save(); c.clipPath(u,skia.ClipOp.kIntersect,True)
    st=lambda w,al:(lambda p:(p.setStyle(skia.Paint.kStroke_Style),p.setStrokeWidth(w),p)[2])(pt(INK,al))
    for j in sorted(range(m),key=lambda j:B[j][1]+rn.uniform(-30,30)):
        x,y,r=B[j]; c.drawPath(on(x,y,r),pt(sh=lin((x,y+r),(x+r*.3,y-r),[T[1],T[2],T[3]],[0,.5,1]))); c.drawPath(on(x,y,r),st(4,.9)); k=np.linspace(0,1,70); sg=rn.choice([-1,1]); aa=sg*k*2.1*TAU+rn.uniform(0,6); rr=r*.8*(1-k)**.8
        if j%3: brush(h,np.stack([x+np.cos(aa)*rr,y+np.sin(aa)*rr],1),3.4,pal['tinta'],.8,taper=.3)
        else: [c.drawPath(on(x,y+r*(1-q)*.8,r*q),st(2.6,.75)) for q in(.74,.5,.27)]
        brush(h,ring(x,y,r*.87,n=30,a0=-2.2,a1=-.6),3.2,pal['luz'],.8,taper=.4)
    # Centro: un velo que se funde con las volutas
    I=np.array([el(q,.71) for q in np.linspace(0,TAU,160)]); c.drawPath(path(I),pt(pal['velo'],.95,blur=H*.045)); c.drawPath(path(cx+(I[:,0]-cx)*.96 if 0 else np.stack([cx+(I[:,0]-cx)*.95,cy+(I[:,1]-cy)*.93],1)),pt(sh=lin((0,H*.1),(0,H*.9),pal['centro'],[0,.5,1]),a=.92,blur=H*.03))
    for i in range(5): y=cy+H*(-.24+.12*i); w=W*.30*rn.uniform(.6,1); x=cx+rn.uniform(-.08,.08)*W; brush(h,[(x-w,y),(x+w,y+rn.uniform(-3,3))],3,pal['hebra'],.13,taper=.5)
    c.restore(); c.drawPath(u,st(7,1)); sale(h,n,20+sd,86)
def nubes(): [nube(f'opcion-{i+1}',720,420,40+i) for i in range(3)]; [nube(f'opcion-larga-{i+1}',1080,340,50+i) for i in range(2)]

RN=np.random.default_rng(77)
def trazo2(h,P,w,col,a=1.):
    p=pt(col,a); p.setStyle(skia.Paint.kStroke_Style); p.setStrokeWidth(float(w)); p.setStrokeCap(skia.Paint.kRound_Cap); h.c.drawPath(path(P,False),p)
def tira(P,anchos,paso=3):
    """Forma de ancho variable alrededor de una línea: devuelve contorno, eje, tangentes, normales y medio ancho."""
    P,_=resample(smooth(P,90),paso); k=np.linspace(0,1,len(P)); d=np.gradient(P,axis=0); d/=np.hypot(*d.T)[:,None]+1e-9; n=np.stack([-d[:,1],d[:,0]],1); q=np.interp(k,np.linspace(0,1,len(anchos)),anchos); return np.vstack([P+n*q[:,None],(P-n*q[:,None])[::-1]]),P,d,n,q
def aguada(h,W,H,n,cols,a,r=(60,200)):
    """Manchas suaves de pigmento, para que el color no sea parejo."""
    for _ in range(n): x,y,q=RN.uniform(0,W),RN.uniform(0,H),RN.uniform(*r); c=cols[RN.integers(len(cols))]; h.c.drawRect(skia.Rect(x-q,y-q,x+q,y+q),pt(sh=rad((x,y),q,[(c,a),(c,0.)])))
def escama(h,x,y,r,dor,ang=0,oro=1.):
    """Escama pintada a mano: aguada roja, nervaduras de tinta, filo de oro y una luz."""
    c=h.c; c.save(); c.translate(float(x),float(y)); c.rotate(float(ang)); r=r*RN.uniform(.95,1.06); v=RN.uniform(-.14,.14); a=np.linspace(-np.pi/2,np.pi/2,18)
    B=np.stack([np.cos(a)*r*1.06+np.cos(a)**6*r*.10,np.sin(a)*r*.96],1); P=np.vstack([[[-r*.9,-r*.96]],B,[[-r*.9,r*.96]]]); d=float(np.clip(dor+v,0,1)); o=mix(ROJO[1],ROJO[0],d); m=mix(ROJO[2],ROJO[1],d); l=mix('#dd5238',ROJO[2],min(1,d*1.5))
    c.drawPath(path(P),pt(sh=lin((-r,0),(r*1.1,0),[mix(o,'#050106',.5),o,m,l],[0,.35,.7,1])))
    for q in(-.55,-.28,0,.28,.55): trazo2(h,[(-r*.35,q*r*.8),(r*(.62-abs(q)*.35),q*r*1.02)],r*.055,'#2a0409',.55)
    trazo2(h,B,r*.17,NEG,.95); trazo2(h,B*[.84,.86],r*.115,mix(ORO[2],ORO[0],min(1,d*1.05)),.95*oro); trazo2(h,B[4:9]*[.84,.86],r*.07,ORO[3],.8*(1-d)*oro); c.restore()
def mecha(h,P,w,cols=('#0e070c','#2c0f1b'),luz='#a8323a',hebras=3):
    """Mechón de crin: hoja afilada con hebras de pincel."""
    L_=np.asarray(P,float); S,P,d,n,_=tira(P,[1]*2,min(3,np.hypot(*np.diff(L_,axis=0).T).sum()/26)); k=np.linspace(0,1,len(P)); q=w*.5*np.sin(np.pi*np.clip(k*.9+.1,0,1))**.7*(1-k*.45); S=np.vstack([P+n*q[:,None],(P-n*q[:,None])[::-1]]); h.c.drawPath(path(S),pt(sh=lin(P[0],P[-1],list(cols)))); brush(h,S,max(1.5,w*.055),'#050205',close=True,wob=0)
    for i,u in enumerate(np.linspace(-.62,.62,hebras)): e=slice(3+i%3*2,-3-(i*5)%9); brush(h,P[e]+n[e]*(q[e,None]*u),max(.9,w*.05),[luz,ORO[2],'#6d4a58'][i%3],.8,taper=.5,wob=0)
def llama(h,x,y,l,ang,w=None,cols=(ORO[1],ORO[3])):
    """Llamita de oro, como las que rodean a los dragones en los biombos."""
    a=np.radians(ang); f=lambda u,v:(x+np.cos(a)*u-np.sin(a)*v,y+np.sin(a)*u+np.cos(a)*v); mecha(h,[f(0,0),f(l*.4,-l*.10),f(l*.72,l*.10),f(l,-l*.04)],w or l*.34,cols,'#fff2c0',2)
LW,LH=2900,520; CY=270
def medio(u): return np.interp(u,[0,.05,.16,.34,.55,.74,.86,.93,1],[70,74,84,96,90,66,42,26,10])
def cuerpo():
    h=Hoja(LW,LH,1.35); c=h.c; fin=.90; x=np.linspace(0,fin,420); w=medio(x); X=x*LW; top=np.stack([X,CY-w],1); bot=np.stack([X,CY+w],1); B=np.vstack([top,bot[::-1]]); x0=fin*LW-34
    borla=[(-.98,250,40),(.9,240,38),(-.74,290,44),(.66,280,42),(-.48,310,46),(.42,305,44),(-.22,320,46),(.16,315,46),(0,330,50)]
    for a,l,g in borla[:6]: mecha(h,[(x0,CY+a*12),(x0+l*.42,CY+np.sin(a)*l*.58),(x0+l*.76,CY+np.sin(a)*l*.66),(x0+l*np.cos(a*.3),CY+np.sin(a)*l*.46-16*np.sign(a))],g,hebras=5)
    # Cresta: mechones largos y cortos, con puntas de brasa
    for i in np.arange(118)[::-1]:
        u=.004+i/118*(fin-.03); xx=u*LW; y=CY-medio(u)+12; l=([88,56,72,50][i%4])*np.interp(u,[0,.15,.7,.9],[1.15,1.1,.82,.5])*RN.uniform(.9,1.12); mecha(h,[(xx,y),(xx+l*.30,y-l*.58),(xx+l*.78,y-l*.80),(xx+l*1.35,y-l*1.0)],l*.36,('#0c060a','#3a0f1a' if i%4 else '#7a1a1c'),hebras=3)
    c.drawPath(path(B),pt(ROJO[0]))
    with clip(h,B):
        col=25; n=int(fin*LW/col)+2
        for i in range(n)[::-1]:
            xx=i*col; u=min(1,xx/LW); w_=medio(u); r=max(w_*.185,8)
            for j in range(-7,5):
                y=CY+(j+(.5 if i%2 else 0))*r*1.66-w_*.06
                if abs(y-CY)<w_*1.1: escama(h,xx,y,max(r*1.05,col*.62),np.clip(.62-(y-CY+w_)/(w_*1.35),0,.9),RN.uniform(-4,4))
        # Placas del vientre, rayadas a pincel
        V=np.vstack([np.stack([X,CY+w*.50],1),bot[::-1]+[0,6]]); c.drawPath(path(V),pt(sh=lin((0,CY+26),(0,CY+96),[ORO[3],ORO[2],ORO[1],ORO[0]],[0,.3,.65,1])))
        for i in range(int(fin*LW/17)+2)[::-1]:
            xx=i*17; u=min(1,xx/LW); w_=medio(u); P=smooth([(xx,CY+w_*.48),(xx+8,CY+w_*.74),(xx-3,CY+w_*1.06)],14); trazo2(h,P,2.4,NEG,.85); trazo2(h,P+[3.4,0],1.7,'#fff0bc',.75)
            for q in(.60,.72,.84): trazo2(h,[(xx+7,CY+w_*q),(xx+14,CY+w_*(q+.015))],1,ORO[0],.7)
        # Sombra de volumen y aguadas de pigmento
        c.drawRect(skia.Rect(0,0,LW,LH),pt(sh=lin((0,CY-100),(0,CY+100),[('#05010a',.66),('#05010a',.05),('#05010a',0.),('#1a0420',.1),('#12031c',.6)],[0,.32,.55,.74,1])))
        aguada(h,LW,LH,46,['#1c0310','#e0603a','#3a0718','#f0a04a'],.17,(50,170))
        for i in range(90): xx=RN.uniform(0,fin*LW); u=xx/LW; y=CY-medio(u)*RN.uniform(.0,.34); brush(h,[(xx,y),(xx+RN.uniform(30,110),y+RN.uniform(-3,3))],RN.uniform(1,2.6),'#ffb27a',.26,taper=.5,wob=0)
    brush(h,np.stack([X,CY+w*.49],1),4.6,NEG,taper=.02,wob=.6)
    # Llamitas de oro sobre la línea del vientre
    for i in range(44): u=.02+i/44*(fin-.07); xx=u*LW; llama(h,xx,CY+medio(u)*.47,30+10*(i%2)*np.interp(u,[0,.9],[1.2,.7]),-16 if i%2 else -6)
    for L in(top,bot): brush(h,L,5.4,taper=.02,wob=.8); brush(h,L[6:]+[0,1],2.2,taper=.02,wob=0)
    for a,l,g in borla[6:]: mecha(h,[(x0-6,CY+a*70),(x0+l*.45,CY+np.sin(a)*l*.5),(x0+l*.78,CY+np.sin(a)*l*.6),(x0+l,CY+np.sin(a)*l*.4-18)],g,hebras=5)
    for k,a in enumerate((-24,-8,8,24)): llama(h,x0-14,CY+a*.9,92,a*1.1,17)
    sale(h,'dragon-cuerpo',61,90,.028,.04)
def cabeza():
    """Mira a la izquierda. El cuello entra por (560, 340), con medio ancho de 70."""
    W,H=800,620; h=Hoja(W,H,1.5); c=h.c
    # Crin trasera: muchas hebras que el viento lleva hacia atrás
    for i,a in enumerate(np.linspace(-62,58,17)):
        q=np.radians(a); l=[270,205,245,180][i%4]*(1-.12*abs(a)/60); o=(470+10*np.cos(q*3),318+a*1.35); u=np.array([np.cos(q*.72),np.sin(q*.72)]); v=np.array([-u[1],u[0]]); e=(1 if i%2 else -1); L=[np.add(o,u*l*t+v*l*m*e) for t,m in((0,0),(.3,.07),(.62,-.07),(1,.08))]; L=[(min(x,790),np.clip(y,8,612)) for x,y in L]; mecha(h,L,34+6*(i%3),hebras=4)
    for P,g in [([(420,214),(500,120),(590,118),(676,70)],30),([(400,200),(470,96),(540,80),(610,26)],26),([(430,420),(520,480),(556,552),(640,590)],30),([(400,420),(470,490),(490,560),(560,606)],26)]: mecha(h,P,g,hebras=4)
    # Cuernos de venado, con anillos
    for dx,dy,f in((48,8,.9),(0,0,1.)):
        G=lambda L:[(410+dx+(x-410)*f,205+dy+(y-205)*f) for x,y in L]
        for L,an in(([(452,134),(448,96),(462,62),(470,24)],[10,9,6,1.5]),([(512,80),(540,84),(572,74),(600,78)],[8,7,5,1.5]),([(424,212),(440,150),(482,96),(548,60),(628,30)],[19,16,13,9,2])):
            S,Q,d,n,q=tira(G(L),[a*f for a in an]); c.drawPath(path(S),pt(sh=lin(Q[0],Q[-1],[ORO[0],ORO[1],ORO[2],ORO[3]]))); brush(h,Q-n*(q[:,None]*.45),3,ORO[3],.8,taper=.3); brush(h,Q+n*(q[:,None]*.5),3,'#4a2406',.5,taper=.3)
            for m in range(4,len(Q)-8,5): trazo2(h,[Q[m]+n[m]*q[m]*.9,Q[m]-n[m]*q[m]*.5+d[m]*3],1.3,'#4a2406',.55)
            brush(h,S,4,close=True,wob=.5)
    # Mandíbula
    J=smooth([(376,326),(300,348),(220,356),(156,346),(124,350),(116,374),(150,394),(236,408),(330,418),(430,428),(470,400),(440,330)],140,True); shape(h,J,sh=lin((0,336),(0,428),[ROJO[2],ROJO[1],ROJO[0]]),w=4.6)
    with clip(h,J):
        for i in range(17): xx=150+i*19; trazo2(h,smooth([(xx,388+i*1.4),(xx+7,402+i*1.4),(xx+2,424+i)],10),2,ORO[2],.8); trazo2(h,smooth([(xx-3,388+i*1.4),(xx+4,402+i*1.4),(xx-1,424+i)],10),1.6,NEG,.7)
        for i in range(60): xx,y=RN.uniform(130,430),RN.uniform(358,392); brush(h,[(xx,y),(xx+RN.uniform(8,24),y+2)],1.2,['#f08a5a','#3a0610'][i%2],.4,taper=.5,wob=0)
    # Boca
    M=smooth([(390,320),(300,302),(190,288),(128,292),(126,346),(160,348),(230,358),(310,350)],100,True); shape(h,M,'#22030c',w=3)
    L=smooth([(340,336),(262,322),(186,326),(128,330),(84,352),(120,346),(170,342),(250,350)],80,True); shape(h,L,sh=lin((84,0),(340,0),['#f08a86','#c23a4a','#7a1428']),w=2.4); brush(h,smooth([(320,337),(250,333),(180,334),(118,342)],40),1.6,'#7a1428',.8)
    for x_,l in((148,40),(176,19),(204,16),(232,15),(260,14),(288,12),(314,10)): S=smooth([(x_-8,352),(x_-3,352-l*.6),(x_-4,352-l),(x_+5,352-l*.5),(x_+8,354)],18); shape(h,S,sh=lin((0,352),(0,352-l),['#e0b878','#fffaea']),w=1.9)
    # Cráneo y hocico
    K=smooth([(562,268),(484,216),(414,186),(352,170),(314,194),(274,224),(222,232),(184,204),(138,192),(98,208),(80,240),(94,274),(140,292),(200,288),(270,300),(340,322),(384,346),(420,398),(500,418),(562,412)],260,True); c.drawPath(path(K),pt(sh=lin((0,180),(0,410),[ROJO[1],'#b52a26',ROJO[2],ROJO[0]],[0,.3,.62,1])))
    with clip(h,K):
        for i in range(17)[::-1]:
            for j in range(-8,9):
                xx=318+i*16.5; y=322+j*19.5+(9.7 if i%2 else 0); r=8.5+i*.40
                if abs(y-322)<150 and np.hypot(xx-334,(y-254)*1.2)>62: escama(h,xx,y,r+3,np.clip(.5-(y-225)/190,0,.75),RN.uniform(-6,6),min(1,.25+i*.12))
        c.drawRect(skia.Rect(300,160,480,430),pt(sh=lin((386,0),(476,0),[('#a8261f',1.),('#a8261f',0.)]))); c.drawRect(skia.Rect(0,0,W,H),pt(sh=lin((80,0),(420,0),[('#ff6a44',.32),('#ff6a44',0.)])))
        # Arrugas del hocico: oro junto a tinta
        for i in range(10): xx=178+i*15; P=smooth([(xx,222+abs(i-4)*1.0),(xx+9,244),(xx+6,262),(xx-4,282)],18); trazo2(h,P,2.1,'#3a0610',.75); trazo2(h,P+[3,0],1.2,'#ff9a5a',.6)
        for i in range(120): xx,y=RN.uniform(90,400),RN.uniform(196,320); brush(h,[(xx,y),(xx+RN.uniform(6,22),y+RN.uniform(-2,3))],RN.uniform(.8,1.8),['#ffb27a','#4a0812','#e8643c'][i%3],.35,taper=.5,wob=0)
        for x_,y in zip(np.linspace(246,420,12),np.linspace(290,366,12)): c.drawCircle(float(x_),float(y-9),2.6,pt(ORO[3],.9)); 
        c.drawRect(skia.Rect(0,0,W,H),pt(sh=lin((0,168),(0,236),[('#10020a',.62),('#10020a',0.)]))); aguada(h,500,420,10,['#2a0412','#f07a44'],.2,(40,100))
    brush(h,K[:212],5,close=False,taper=.02,wob=.7); brush(h,K[6:206],2.4,taper=.02,wob=0)
    for x_,l in((112,20),(140,50),(170,22),(198,18),(226,17),(254,16),(282,15),(308,12)): y=287+(x_-112)*.12; S=smooth([(x_-8,y-2),(x_-5,y+l*.5),(x_-1,y+l),(x_+4,y+l*.5),(x_+8,y)],18); shape(h,S,sh=lin((0,y),(0,y+l),['#e0b878','#fffaea']),w=1.9)
    P=smooth([(92,272),(140,291),(200,288),(270,300),(340,322),(388,350)],60); brush(h,P+[0,3.5],3,NEG,.95,taper=.2); brush(h,P,4.4,ORO[2],1,taper=.2); brush(h,P-[0,1.4],1.5,ORO[3],.9,taper=.2)
    # Nariz: voluta de oro y vapor
    k=np.linspace(0,1,60); aa=k*1.9*TAU+2.2; rr=27*(1-k)**.8; shape(h,ring(122,230,30,27),sh=rad((114,218),42,[ORO[3],ORO[2],ORO[0]]),w=3.6); brush(h,np.stack([122+np.cos(aa)*rr,230+np.sin(aa)*rr],1),3.4,NEG,taper=.3); brush(h,ring(122,230,24,21,n=30,a0=-2.6,a1=-1.1),2,'#fffbe0',.9,taper=.4)
    # Ojo fiero bajo una ceja en llamas
    shape(h,smooth([(282,254),(304,238),(340,236),(376,250),(388,268),(350,274),(306,270)],70,True),'#17060a',w=3); shape(h,smooth([(290,255),(312,243),(342,242),(372,254),(380,266),(346,269),(308,266)],70,True),sh=rad((332,252),46,['#fffbe0','#f2cf78','#b8741c']),w=2); shape(h,ring(330,254,12,13),sh=rad((327,249),15,['#ffd84a','#d8581a','#7a1408']),w=1.8); c.drawOval(skia.Rect(327.5,243,333,266),pt('#050205')); c.drawOval(skia.Rect(322,245,327,250),pt('#ffffff'))
    for q in(0,6,12): brush(h,smooth([(292+q,276+q*.9),(330,282+q),(372-q,278+q)],20),1.6,NEG,.6)
    for P,g in [([(272,250),(300,214),(356,204),(402,158)],20),([(288,242),(334,214),(392,212),(440,176)],20),([(306,238),(360,222),(414,230),(470,206)],18)]: mecha(h,P,g,(ORO[0],ORO[3]),'#fff2c0',3)
    # Oreja, barbas y llamas de la mejilla
    E=smooth([(440,266),(500,224),(590,206),(540,262),(468,294)],60,True); shape(h,E,sh=lin((440,280),(590,206),[ROJO[0],ROJO[2],'#e0603a']),w=3.6); [brush(h,smooth([(464+q*4,276-q*2),(510,246+q*7-7),(556-q*6,226+q*8)],20),2.2,ORO[2],.9) for q in range(3)]
    for P,g in [([(398,356),(446,372),(500,362),(570,384)],20),([(392,370),(440,396),(500,396),(560,430)],20),([(384,384),(424,424),(480,436),(524,480)],20)]: mecha(h,P,g,(ORO[0],ORO[3]),'#fff2c0',3)
    for x_,y,l,g in((146,388,118,15),(168,394,150,16),(192,400,126,15),(218,404,140,15),(246,408,104,13),(330,416,120,16),(362,420,150,17)): e=RN.uniform(-8,8); mecha(h,[(x_,y),(x_-6+e,y+l*.35),(x_+20+e,y+l*.68),(x_+10,y+l)],g,hebras=3)
    sale(h,'dragon-cabeza',62,90,.028,.04)
def pata():
    """Cuelga de (244, 70); la garra mira a la izquierda."""
    W,H=440,480; h=Hoja(W,H,1.4); c=h.c
    for a,l in((-14,120),(6,140),(26,118),(44,90)): llama(h,296,186,l,a,20,('#0e070c','#5a1420'))
    for L in([(196,296),(240,306),(272,336),(282,362)],[(186,300),(196,340),(184,376),(168,398)],[(176,298),(144,330),(116,364),(92,384)],[(172,290),(124,296),(82,318),(54,340)]):
        S,Q,d,n,q=tira(L,[5,14,12,14,15,11]); shape(h,S,sh=lin(Q[0],Q[-1],[ROJO[1],ROJO[2],'#d8662e']),w=3.6)
        for m in range(4,len(Q)-3,4): trazo2(h,[Q[m]+n[m]*q[m]*.85,Q[m]+d[m]*3,Q[m]-n[m]*q[m]*.85],2.2,ORO[2],.9); trazo2(h,[Q[m]+n[m]*q[m]*.85+d[m]*2,Q[m]+d[m]*5,Q[m]-n[m]*q[m]*.85+d[m]*2],1,NEG,.8)
        e,v,o=Q[-1],d[-1],n[-1]; G=smooth([e+o*11-v*6,e+v*22+o*8,e+v*48+[-8,10],e+v*16-o*8,e-o*11-v*6],40,True); shape(h,G,sh=lin(e,e+v*48,['#5a4650','#1a1016','#070306']),w=3); brush(h,[e+o*4,e+v*18+o*4,e+v*36+[-3,5]],2.2,'#d8ccd4',.85)
    for L,an in(([(226,12),(236,36),(262,84),(290,140),(296,196),(288,214)],[4,44,53,39,27,8]),([(300,168),(290,196),(268,230),(226,268),(188,300),(172,312)],[8,27,25,20,21,10])):
        S,Q,d,n,q=tira(L,an); c.drawPath(path(S),pt(ROJO[1]))
        with clip(h,S):
            for m in range(0,len(Q),5)[::-1]:
                for j in range(-4,5): r=max(8.5,q[m]*.28); g=np.degrees(np.arctan2(d[m][1],d[m][0])); o=Q[m]+n[m]*(j+(.5 if (m//5)%2 else 0))*r*1.6; escama(h,o[0],o[1],r*1.12,np.clip(.30-j*.16 if 0 else .3+(-j)*.13,0,.85),g)
            for m in range(0,len(Q),4): trazo2(h,[Q[m]+n[m]*q[m]*1.0,Q[m]+n[m]*q[m]*.52+d[m]*4],4.4,ORO[2],.95); trazo2(h,[Q[m]+n[m]*q[m]*1.0+d[m]*2.6,Q[m]+n[m]*q[m]*.5+d[m]*6],1.4,NEG,.85)
            aguada(h,W,H,9,['#14020c','#e8643c'],.2,(40,90))
        brush(h,S,4.6,close=True,wob=.7)
    sale(h,'dragon-pata',63,90,.028,.04)
F=dict(cielo=cielo,sol=sol,nubes=nubes,cuerpo=cuerpo,cabeza=cabeza,pata=pata)
if __name__=='__main__':
    for n in sys.argv[1:] or F: F[n]()
