from tinta import *
import sys
PIEZA=sys.argv[1]   # 'rollo' o 'vela'
W,H=(900,700) if PIEZA=='rollo' else (340,400); h=Hoja(W,H,2); c=h.c; rn=np.random.default_rng(8)
G0,G1,G2,G3,G4='#fff4c2','#f9d765','#e0a529','#a0620f','#4a2408'
def giro(P,an,o): a=np.radians(an); P=np.asarray(P,float); return np.stack([o[0]+P[:,0]*np.cos(a)-P[:,1]*np.sin(a),o[1]+P[:,0]*np.sin(a)+P[:,1]*np.cos(a)],1)
CX,CY=450,352
def rollo_y_cojin():
    # ---------- Cojín (zabuton) con cordón y borlas
    def borde(k=1.,n=400):
        a=np.linspace(0,TAU,n,endpoint=False); co,s=np.cos(a),np.sin(a); p=5.2; r=(np.abs(co)**p+np.abs(s)**p)**(-1/p)*(1-.075*(1-np.abs(np.sin(2*a))**1.4)); return giro(np.stack([co*r*365*k,s*r*268*k],1),4,(CX,CY))
    def borla(i,an):
        a=[.62,TAU/2-.62,TAU/2+.62,-.62][i]; B=borde(); j=np.argmin(np.abs(np.angle(np.exp(1j*(np.arctan2((B[:,1]-CY)/268,(B[:,0]-CX)/365)-[.785,2.356,-2.356,-.785][i]))))); o=B[j]; c.save(); c.translate(*map(float,o)); c.rotate(an)
        brush(h,[(0,-4),(0,18)],9,G3); sk=[(-13,36),(-19,62),(-25,96),(-21,100),(-14,95),(-7,102),(0,96),(8,103),(14,96),(21,101),(26,95),(19,62),(13,36)]; c.drawPath(path(np.array(sk)+[5,7]),pt('#0a0414',.45)); shape(h,sk,sh=lin((-25,0),(25,0),[G0,G1,G2,G3],[0,.3,.65,1]),w=3)
        for x in(-12,-6,0,6,12): brush(h,[(x*.75,40),(x*1.5,93)],1.7,G4)
        shape(h,ring(0,24,15,15),sh=rad((-4,19),20,[G0,G1,G3]),w=3); brush(h,[(-13,30),(13,30)],2,G4); brush(h,[(-12,36),(12,36)],3.4); c.restore()
    c.drawPath(path(borde(1.02)+[10,20]),pt('#05020c',.55,blur=14))
    for i,an in enumerate((-48,52,128,-128)): borla(i,an)
    shape(h,borde(),sh=rad((CX-210,CY-150),620,['#d0182c','#a00d20','#5e0616','#2c0312'],[0,.35,.7,1]),w=5)
    with clip(h,borde(.985)):
        # asanoha (hoja de cáñamo) bordada
        s=46; 
        for j in range(-9,10):
            for i in range(-10,11):
                o=np.array([CX+(i+.5*(j%2))*s*1.732,CY+j*s*1.5]); 
                for k in range(6):
                    a=k*TAU/6+TAU/12; v=o+np.array([np.cos(a),np.sin(a)])*s; a2=a+TAU/12; m=o+np.array([np.cos(a2),np.sin(a2)])*s*.577
                    for p,q in((o,v),(v,m),(o,m)): brush(h,[p,q],1.25,'#f0b13c',.34,taper=0,wob=0,seed=1)
        for i in range(46):  # pliegues que salen del pespunte
            a=i/46*TAU; B=borde(); o=B[int(i/46*400)]; d=np.array([CX,CY])-o; l=rn.uniform(.12,.3); q=o+d*.02; brush(h,smooth([q,q+d*l*.5+rn.uniform(-5,5,2),q+d*l],20),rn.uniform(2,4.2),'#23020c',.8,taper=.6)
    for i in range(150):   # cordón torcido
        B=borde(1,600); j=i*4; o=B[j]; d=B[(j+2)%600]-B[j-2]; an=np.degrees(np.arctan2(d[1],d[0])); c.save(); c.translate(*map(float,o)); c.rotate(float(an)+32); shape(h,ring(0,0,10.5,5.2,24),sh=lin((0,-5),(0,5),[G0,G1,G3]),w=1.9,wob=0); c.restore()
    # ---------- Rollos
    AN=-12; L=262; R_=64; O=(CX,CY-4); loc=lambda P:giro(P,AN,O)
    c.drawPath(path(loc([(-L-40,-118),(L+50,-118),(L+50,150),(-L-30,150)])),pt('#14020a',.6,blur=18))
    def en(f): c.save(); c.translate(*O); c.rotate(AN); f(); c.restore()
    def perilla(sg,y):
        u=np.linspace(0,1,40); x=u*88; r=np.where(u<.12,27,np.where(u<.2,21,np.interp(u,[.2,.34,.55,.74,.9,1],[15,13,24,29,22,0]))); r=np.where(u>.74,29*np.sqrt(np.clip(1-((u-.74)/.26)**2,0,1)),r)
        q=np.vstack([np.stack([sg*(L-2+x),y-r],1),np.stack([sg*(L-2+x),y+r],1)[::-1]]); c.drawPath(path(q+[4,9]),pt('#0c0208',.5)); shape(h,q,sh=lin((0,y-29),(0,y+29),[G1,G0,G1,G2,G3,G4],[0,.2,.38,.6,.82,1]),w=4)
        for xx,rr in((11,26),(18,21)): brush(h,ring(sg*(L-2+xx),y,4,rr,20,-1.57,1.57),2.2)
        brush(h,[(sg*(L+50),y-17),(sg*(L+76),y-14)],4,'#fffdea',.95); brush(h,ring(sg*(L+62),y,14,21,20,.3,1.3),2,G4)
    def rollo(y,seed):
        r=np.random.default_rng(seed); n=60; ex=lambda s:L+3*np.sin(np.linspace(0,9,n)+s)+np.where(r.uniform(size=n)>.93,-5,0); ys=np.linspace(-1,1,n); cur=9*np.sqrt(1-ys**2)
        iz,de=np.stack([-ex(1)-cur*.2,y+ys*R_],1),np.stack([ex(2)+cur,y+ys*R_],1); P=np.vstack([iz,de[::-1]])
        shape(h,P,sh=lin((0,y-R_),(0,y+R_),['#b88a4c','#f3dfae','#fbeecb','#e8c98a','#b98546','#6e4220'],[0,.16,.34,.6,.84,1]),w=4.6)
        with clip(h,P):
            # cenefas de brocado
            for sg in(-1,1):
                x0=sg*(L-64); B=[(x0-17,y-R_),(x0+17,y-R_),(x0+17,y+R_),(x0-17,y+R_)]; c.drawPath(path(B),pt(sh=lin((0,y-R_),(0,y+R_),['#2a0b4c','#7a36c4','#5a2199','#1b0636'],[0,.3,.6,1])))
                for x in(-17,17): brush(h,[(x0+x,y-R_),(x0+x,y+R_)],4.2,G2,taper=0); brush(h,[(x0+x+2.6,y-R_),(x0+x+2.6,y+R_)],1.4,taper=0); brush(h,[(x0+x-2.6,y-R_),(x0+x-2.6,y+R_)],1.4,taper=0)
                for q in np.sin(np.linspace(-1.25,1.25,6)): yy=y+q*R_; hh=8.5*np.sqrt(1.05-q*q); shape(h,[(x0,yy-hh),(x0+9,yy),(x0,yy+hh),(x0-9,yy)],G1,w=1.5,wob=0); shape(h,ring(x0,yy,2.6,2.6*np.sqrt(1.05-q*q),14),'#8a0d20',w=.8,wob=0)
            # escritura vedada: columnas de signos que apenas asoman
            for xx in np.arange(-L+104,L-96,19):
                if abs(xx)<78: continue
                yy=-.86
                while yy<.8:
                    st=r.uniform(.12,.2); f=np.sqrt(1-yy*yy); px,py=xx+r.uniform(-1.5,1.5),y+yy*R_; k=r.integers(5); s_=5.6
                    tr={0:[[(-1,-.6),(1,-.6)],[(0,-1),(0,1)]],1:[ring(0,0,.8,n=14)],2:[[(-1,-.8),(.8,-.2),(-.6,.8)]],3:[[(-1,0),(1,0)],[(-.6,-.8),(.6,.8)]],4:[[(-.8,-.9),(-.8,.9)],[(.1,-.6),(.9,.5)]]}[int(k)]
                    for q in tr: brush(h,np.asarray(q,float)*[s_,s_*f]+[px,py],1.9,'#3b1a12',.62,wob=0)
                    yy+=st+.06
            for i in range(17):   # trama a lo largo
                q=np.sin(-1.45+i/16*2.9); yy=y+q*R_; x=-L
                while x<L: l=r.uniform(40,150); brush(h,[(x,yy),(x+l,yy+r.uniform(-.8,.8))],1.1+.8*abs(q),'#5a3014',.30+.35*max(0,q),wob=.5); x+=l+r.uniform(10,60)
            for i in range(26): x=r.uniform(-L,L); brush(h,[(x,y+R_),(x+6,y+R_-r.uniform(10,26))],1.7,'#3a1a0c',.65)
        for k_,q in enumerate((.72,.45,.2)): brush(h,ring(L-1,y,9*q+1,R_*q,30,-1.5,1.5),1.6,'#4a2610',.9)
        brush(h,np.stack([np.linspace(-L+4,L-6,40),y+R_*.80+1.6*np.sin(np.linspace(0,11,40))],1),2.8); 
    def todo():
        for y in(-R_-7,R_+7): perilla(1,y); perilla(-1,y)
        # rendija: la luz de lo que guarda
        c.drawRect(skia.Rect(-L+8,-16,L-4,16),pt(sh=lin((-L,0),(L,0),['#c9781a','#ffe58a','#fffbe0','#ffe58a','#c9781a'])))
        rollo(-R_-7,2); rollo(R_+7,3); c.drawRect(skia.Rect(-L+10,-5,L-6,5),pt('#fff3b0')); c.drawRect(skia.Rect(-L+4,-18,L,18),pt('#ffcf5a',.55,blur=9,blend=skia.BlendMode.kPlus))
        # lazos
        for s,col in((1,0),(-1,1)):
            y=np.linspace(-R_*2-10,R_*2+10,60); m=np.stack([s*(y*.62+7*np.sin(y/R_*1.57)),y],1); d=np.gradient(m,axis=0); d/=np.hypot(*d.T)[:,None]; nn=np.stack([-d[:,1],d[:,0]],1); w=17
            c.drawPath(path(np.vstack([m+nn*w,(m-nn*w)[::-1]])+[5,8]),pt('#2a1008',.5)); shape(h,np.vstack([m+nn*w,(m-nn*w)[::-1]]),sh=lin((0,-140),(0,140),['#3a1068','#a45cf0','#6a2bb4','#6a2bb4','#a45cf0','#2a0a50'],[0,.22,.46,.55,.75,1]),w=4)
            for o_,ww,cc,aa in((-.55,2,'#e6c8ff',.8),(.1,1.6,'#220640',.7),(.6,2,'#220640',.8)): brush(h,m+nn*w*o_,ww,cc,aa)
    en(todo)
    # ---------- Sello de cera
    SX,SY=O; a=np.linspace(0,TAU,500); rr=57*(1+.05*np.cos(a*15+.7*np.sin(a*2))+.035*np.sin(a*2+1)); S=np.stack([SX+np.cos(a)*rr,SY+np.sin(a)*rr],1)
    c.drawPath(path(S+[5,9]),pt('#14020a',.6,blur=3)); shape(h,S,sh=rad((SX-20,SY-24),92,['#ff5a5e','#d81430','#98001c','#560010'],[0,.3,.7,1]),w=4.6)
    shape(h,ring(SX,SY,42),sh=lin((SX-40,SY-40),(SX+40,SY+40),['#7a0016','#c41028','#e62a3e']),w=3); brush(h,ring(SX,SY,37),1.6,'#4a000c',close=True); brush(h,ring(SX,SY,49,n=50,a0=3.5,a1=5.2),4,'#ffc9c0',.85)
    for i in range(30): q=i/30*TAU; brush(h,[(SX+np.cos(q)*44.5,SY+np.sin(q)*44.5),(SX+np.cos(q)*49,SY+np.sin(q)*49)],1.4,'#4a000c',.7,wob=0)
    tf=skia.Typeface.MakeFromFile('PetitFormalScript.ttf'); f=skia.Font(tf,66); g=f.textToGlyphs('L')[0]; gp=f.getPath(g); b=gp.computeTightBounds(); OX,OY=SX-b.centerX(),SY-b.centerY()
    for col,w_,dx in((INK,7,0),('#4a000c',4,1.5),(G1,3,0)):
        p=pt(col); p.setStyle(skia.Paint.kStrokeAndFill_Style); p.setStrokeWidth(w_); p.setStrokeJoin(skia.Paint.kRound_Join); c.save(); c.translate(OX+dx,OY+dx); c.drawPath(gp,p); c.restore()
    c.save(); c.translate(OX,OY); c.drawPath(gp,pt(G0)); c.restore()
def vela():
    # ---------- Vela en su palmatoria, vista desde arriba en diagonal
    VX,VY=150,262
    c.drawPath(path(ring(VX+14,VY+74,118,60)),pt('#05020c',.6,blur=12))
    shape(h,ring(VX,VY+56,116,58),sh=lin((VX-116,0),(VX+116,0),[G0,G1,G2,G3],[0,.25,.6,1]),w=5); shape(h,ring(VX,VY+50,94,44),sh=lin((VX-94,0),(VX+94,0),[G3,G2,G1]),w=3.4)
    for i in range(40): q=i/40*TAU; brush(h,[(VX+np.cos(q)*99,VY+53+np.sin(q)*47.5),(VX+np.cos(q)*109,VY+55+np.sin(q)*53)],1.7,G4,wob=0)
    A_=smooth([(VX+96,VY+44),(VX+140,VY+24),(VX+156,VY+62),(VX+128,VY+92),(VX+98,VY+78)],60); brush(h,A_,17,taper=0); brush(h,A_,10,G2,taper=0); brush(h,A_-[2,2],3,G0,taper=.2)
    for rr_,yy,hh in((44,44,21),(36,30,17)): shape(h,ring(VX,VY+yy,rr_,hh),sh=lin((VX-rr_,0),(VX+rr_,0),[G0,G1,G3]),w=3.4)
    top_=VY-178; cu=np.vstack([ring(VX,VY+24,31,14,40,0,np.pi),ring(VX,top_,30,13,40,np.pi,TAU)]); shape(h,cu,sh=lin((VX-31,0),(VX+31,0),['#fff6dc','#ffe9bd','#e3a565','#8a3c2c'],[0,.35,.72,1]),w=4.6)
    with clip(h,cu):
        c.drawRect(skia.Rect(VX-40,top_-20,VX+40,top_+95),pt(sh=lin((0,top_),(0,top_+95),[('#ffd25a',.75),('#ff9a3a',0.)])))
        for i in range(13): x=VX+14+i%7*2.6; y=top_+26+i*14; brush(h,[(VX+30,y),(x,y+7)],1.7,'#5a1c14',.6)
    for x,l,w_ in((-25,92,12),(-9,48,10),(10,124,13),(24,64,10)):   # cera que escurre
        q=np.linspace(0,1,30); ww=w_*.5*(.72+.28*np.cos(q*4))+np.where(q>.82,2.6*np.sin((q-.82)/.18*np.pi),0); D=np.vstack([np.stack([VX+x-ww,top_+6+q*l],1),ring(VX+x,top_+6+l,ww[-1],7,16,np.pi,0)[:,:],np.stack([VX+x+ww,top_+6+q*l],1)[::-1]]); shape(h,D,sh=lin((VX+x-7,0),(VX+x+7,0),['#fffaf0','#ffe6b8','#d89a62']),w=2.8); brush(h,[(VX+x-2,top_+12),(VX+x-2,top_+l-4)],1.8,'#ffffff',.8)
    shape(h,ring(VX,top_,30,13),sh=rad((VX,top_),30,['#fff9c8','#ffd877','#e9a55a']),w=3.6); brush(h,ring(VX,top_+1,19,7.5),2,'#a8581e',close=True); brush(h,[(VX,top_+2),(VX+1,top_-9),(VX+4,top_-17)],4.4)
(vela if PIEZA=='vela' else rollo_y_cojin)()
S_=grano(h.array(),9); guardar(S_,f'out/pergamino-{PIEZA}.webp',(W*5//4,H*5//4)); print('mecha',150/W,(262-178-14)/H)
