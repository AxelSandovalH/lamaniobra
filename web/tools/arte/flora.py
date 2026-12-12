"""Árboles de tinta: coníferas, pinos de almohadilla, troncos y cerezos. Antes de usarlos: usar(hoja, escala)."""
from tinta import *
h=c=None; U=1.
def usar(hoja,u): global h,c,U; h,c,U=hoja,hoja.c,u
PINK=['#5a1a50','#95336f','#cc5c93','#ee94b9','#ffcadb']
BARK=['#6a3a4a','#43203a','#281028','#150718']; PBARK=['#5b3a5e','#38224a','#1f1236','#0f081f']
MOR=['#1c0f3a','#2c1857','#422678']
def conifera(x,base,alto,ancho,cols,seed,luz=1,det=1.,tr=None):
    """Pino alto de ramas caídas, de abajo hacia arriba; el filo que mira a la luna va en turquesa."""
    r=np.random.default_rng(seed); n=int(7+alto/(150*U)); n=min(n,13); tp=base-alto; shape(h,[(x-ancho*.065,base+alto*.02),(x-ancho*.04,base-alto*.3),(x+ancho*.04,base-alto*.3),(x+ancho*.065,base+alto*.02)],tr or '#1d0f26',w=3*U**.5)
    for j in range(n):
        k=j/(n-1); y=base-alto*(.10+.80*k**.92); w=ancho*((1-k)**.85*.93+.10)*r.uniform(.88,1.1); hh=alto/n*1.75*(1-.25*k); ox=x+r.uniform(-.04,.04)*w; m=int(9+w/(16*U)*det); m=min(m,27)|1
        u=np.linspace(-1,1,m); up=np.linspace(-1,1,40); arr=np.stack([ox+up*w/2,y-hh*(1-np.abs(up))**1.75],1); jag=np.where(np.arange(m)%2==0,1,-.25)*hh*.17*r.uniform(.6,1.3,m); fl=np.stack([ox+u*w/2*(1-.04*(np.arange(m)%2)),y+hh*.16*(1-u*u)+jag-hh*.08*np.abs(u)**3],1)
        q=np.vstack([arr,fl[::-1]]); col=cols[min(len(cols)-1,int(k*len(cols)))]; c.drawPath(path(q),pt(sh=lin((ox-luz*w*.5,y),(ox+luz*w*.45,y-hh*.5),[mix(col,'#07031a',.55),col,mix(col,'#3fb3b8',.30)],[0,.5,1])))
        with clip(h,q):
            for i in range(1,m-1):
                a=np.array([ox+u[i]*w*.10,y-hh*(1-abs(u[i])*.5)]); b=fl[i]; brush(h,smooth([a,(a+b)/2+[u[i]*w*.05,-hh*.06],b],10),1.5*U**.5*det**.3+.4,'#0a0420',.75,taper=.25,wob=0,seed=1)
                if u[i]*luz>.1 and i%2: brush(h,smooth([a+(b-a)*.45+[2,0],b+[1,-hh*.08]],6),1.5*U**.5,'#5cc4c2',.55,taper=.4,wob=0,seed=1)
            c.drawPath(path([(ox-w,y-hh*1.1),(ox+w,y-hh*1.1),(ox+w*.3,y-hh*.55),(ox-w*.3,y-hh*.55)]),pt('#06021a',.35))
        brush(h,q,3.2*U**.5*det**.5,close=True,wob=0,seed=1)
    brush(h,[(x,tp+alto*.10),(x,tp)],ancho*.03+1,taper=.5)
def copa(x,y,w,n,cols,seed,an=0,oro=.35):
    r=np.random.default_rng(seed); F=[]
    for j in range(3):
        m=int(n*(1-.2*j))+1
        for i in range(m):
            k=(i+.5)/m*2-1; R0=w*.30*(1-.35*abs(k))*r.uniform(.85,1.15); X,Y=x+k*w*.78*(1-.08*j),y-(2-j)*w*.105*(1-k*k)+w*.05*j+r.uniform(-.02,.02)*w; a=np.linspace(np.pi+.05,TAU-.05,14)+an*.4+r.uniform(-.12,.12); rr=R0*(1+.10*np.cos(np.arange(14)*np.pi)); F.append((np.vstack([[[X,Y]],np.stack([X+np.cos(a)*rr,Y+np.sin(a)*rr*.82],1)]),cols[min(j,len(cols)-1)]))
    for P,_ in F: brush(h,P,7*max(.5,w/190),close=True,wob=0,seed=1)
    for P,col in F:
        c.drawPath(path(P),pt(sh=lin(P[7],P[0],[mix(col,'#58c6c8',.26),mix(col,'#07031a',.4)])))
        for q in P[1:]: brush(h,[P[0]+(q-P[0])*.12,P[0]+(q-P[0])*.97],1.7*max(.6,w/230),'#0a0420',.8,taper=.3,wob=0,seed=1)
        if r.uniform()<oro:
            for q in P[8:13:2]: brush(h,[P[0]+(q-P[0])*.5,P[0]+(q-P[0])*.98],1.6*max(.7,w/230),'#6fd6d0',.7,taper=.4,wob=0,seed=1)
def tronco(P,w0,w1,cols,seed,pino=False,luz=1):
    r=np.random.default_rng(seed); Q=smooth(P,140); n=len(Q); d=np.gradient(Q,axis=0); d/=np.hypot(*d.T)[:,None]; nn=np.stack([-d[:,1],d[:,0]],1); k=np.linspace(0,1,n); w=w0+(w1-w0)*k**.8; w*=1+.05*np.sin(k*17+seed)+.03*np.sin(k*41)
    if w0>60*U: w[:22]*=np.linspace(1.7,1,22)**1.2
    A,B=Q+nn*w[:,None]/2,Q-nn*w[:,None]/2; O=np.vstack([A,B[::-1]]); a,b=A[n//2],B[n//2]; c.drawPath(path(O),pt(sh=lin(a,b,cols if luz>0 else cols[::-1],[0,.45,.85,1] if luz>0 else [0,.15,.55,1])))
    with clip(h,O):
        if pino:
            for j in range(3,n-2,3):   # placas de corteza, en hileras
                m=max(3,int(w[j]/(26*U))); 
                for i in range(m):
                    s=(i+.5*(j//3%2)+.25)/m-.5; o=Q[j]+nn[j]*w[j]*s; zx,zy=w[j]/m*.50,np.hypot(*(Q[min(n-1,j+3)]-Q[j]))*.95; an=np.arctan2(d[j,1],d[j,0]); sc=ring(0,0,zy*r.uniform(.75,1),zx*r.uniform(.8,1),14); sc=np.stack([o[0]+sc[:,0]*np.cos(an)-sc[:,1]*np.sin(an),o[1]+sc[:,0]*np.sin(an)+sc[:,1]*np.cos(an)],1); brush(h,sc,2.6*U**.5,'#0a0416',.8,close=True,wob=.5)
                    if s*luz>.12 and r.uniform()<.6: brush(h,sc[2:8]*.94+o*.06,1.6*U**.5,'#58b8bc',.45,taper=.4)
        else:
            for i in range(int(n*.75)):
                j=r.integers(2,n-2); s=r.uniform(-.5,.35); l=r.uniform(.15,.5); q=np.linspace(s,s+l,10); P_=Q[j]+nn[j]*w[j]*q[:,None]+d[j]*(w[j]*.07*np.sin(np.linspace(0,np.pi,10)))[:,None]; brush(h,P_,r.uniform(2,5)*U**.5,'#12050f',.75,taper=.4)
        for s in(-.3,-.12,.1,.28): m=Q+nn*(w*s)[:,None]+nn*(3*np.sin(k*23+s*30))[:,None]; a_=r.integers(0,n//2); brush(h,m[a_:a_+r.integers(n//4,n//2)],2.4*U**.5,'#12050f',.5,taper=.4)
        brush(h,Q+nn*(w*.44*luz)[:,None],w.mean()*.05,'#6fcac8',.5,taper=.3)
    brush(h,A,6*U**.5,taper=.03); brush(h,B,6*U**.5,taper=.03)
def flor(x,y,s,an,col='#ffd9e6',a=1.):
    for k in range(5):
        q=an+k*TAU/5; u=np.linspace(-1,1,9); P=np.stack([np.cos(q)*s*(.95-.28*np.abs(u)**3)-np.sin(q)*s*.42*u*np.sqrt(1-.3*u*u),np.sin(q)*s*(.95-.28*np.abs(u)**3)+np.cos(q)*s*.42*u],1); P[4]*=.82; P=np.vstack([[[0,0]],P])+[x,y]; c.drawPath(path(P),pt(col,a)); brush(h,P,max(1.1,s*.11),'#4a1040',.85,close=True,wob=0,seed=1)
    c.drawCircle(float(x),float(y),s*.17,pt('#e8b24a'))
def ramo(x,y,R0,seed,luz=(.6,-.7)):
    r=np.random.default_rng(seed); C=[]
    for i in range(int(20+R0/(5*U))): a,q=r.uniform(0,TAU),np.sqrt(r.uniform())*R0; C.append((x+np.cos(a)*q,y+np.sin(a)*q*.66,R0*r.uniform(.15,.29)))
    def on(px,py,rr,k=9): a=np.linspace(0,TAU,90); e=rr*(1+.075*np.abs(np.sin(a*k/2+px))); return np.stack([px+np.cos(a)*e,py+np.sin(a)*e],1)
    for px,py,rr in C: c.drawPath(path(on(px,py,rr+4.6*U)),pt(INK))
    C.sort(key=lambda q:(q[0]-x)*luz[0]+(q[1]-y)*luz[1])
    for px,py,rr in C:
        k=np.clip(.5+((px-x)*luz[0]+(py-y)*luz[1])/R0*.62+r.uniform(-.1,.1),0,.999)*3.2; i=int(k); col=mix(PINK[i],PINK[i+1],k-i); c.drawPath(path(on(px,py,rr)),pt(sh=rad((px+luz[0]*rr*.5,py+luz[1]*rr*.5),rr*1.6,[mix(col,'#ffffff',.14),col,mix(col,'#2a0a3a',.55)],[0,.5,1])))
        brush(h,ring(px,py,rr*.99,n=50,a0=.5,a1=2.9),2.2*U,'#3a0a30',.7,taper=.3); brush(h,ring(px+rr*.05,py+rr*.06,rr*.6,n=30,a0=r.uniform(0,1),a1=r.uniform(2,3.4)),1.5*U,'#4a1040',.5,taper=.4)
        for _ in range(int(2+rr/(13*U))): a,q=r.uniform(0,TAU),np.sqrt(r.uniform())*rr*.85; flor(px+np.cos(a)*q,py+np.sin(a)*q,r.uniform(6,10.5)*U,r.uniform(0,6),mix(col,'#fff3f4',r.uniform(.35,.8)))
