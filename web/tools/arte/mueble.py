"""El butsudan: madera pintada a pincel y herrajes de oro con el mismo metal del medallón."""
import sys, json; from tinta import *
from scipy.ndimage import distance_transform_edt, map_coordinates
G=['#3a1a06','#7a440d','#b87516','#e0a529','#f9d765','#fff4c2']; hx=lambda s:np.array([int(s[i:i+2],16)/255 for i in(1,3,5)],np.float32)
def rampa(v,cols,pos): v=np.clip(v,0,1); C=np.array([hx(q) for q in cols]); return np.stack([np.interp(v,pos,C[:,k]) for k in range(3)],-1).astype(np.float32)
def linea(h,P,w,cerrado=False):
    p=pt('#ffffff'); p.setStyle(skia.Paint.kStroke_Style); p.setStrokeWidth(w); p.setStrokeCap(skia.Paint.kRound_Cap); p.setStrokeJoin(skia.Paint.kRound_Join); h.c.drawPath(path(P,cerrado),p)
def dibujo(w,h,f,k=1):
    """Máscara 0..1 de lo que pinte f(hoja)."""
    H=Hoja(w,h,k); f(H); return H.array()[...,3]
def sobre(A,B):
    a=B[...,3:]; o=a+A[...,3:]*(1-a); rgb=(B[...,:3]*a+A[...,:3]*A[...,3:]*(1-a))/np.maximum(o,1e-5); return np.concatenate([rgb,o],-1).astype(np.float32)
def vacio(w,h): return np.zeros((h,w,4),np.float32)
def tinta(M,g): d=distance_transform_edt(M<.5); a=np.clip(g+.6-d,0,1); o=np.zeros(M.shape+(4,),np.float32); o[...,:3]=hx(INK); o[...,3]=a; return o
def metal(M,b=12,grab=None,g=4,sombra=(4,6,5),seed=1,tono=0.):
    """Oro repujado: el bisel sale de la distancia al borde; la luz, de arriba a la izquierda."""
    h,w=M.shape; d=distance_transform_edt(M>.5); q=np.clip(d/b,0,1); z=b*.95*np.sqrt(1-(1-q)**2); z=gaussian_filter(z,1.1)
    if grab is not None: z=z-3.2*gaussian_filter(grab,1.0)
    z=z+.10*noise(h,w,4,seed); gy,gx=np.gradient(z); nn=np.sqrt(gx**2+gy**2+1); nx,ny,nz=-gx/nn,-gy/nn,1/nn; yy,xx=np.mgrid[0:h,0:w]
    l=-.55*nx-.72*ny; ban=np.sin((xx*.8+yy*1.1)/max(w,h)*13+seed*1.7); v=.50+tono+.78*l+.17*ban*nz**3+.13*np.sin(8*ny-6*nx); col=rampa(v,G,[0,.18,.40,.60,.80,1]); spec=np.clip(-.50*nx-.62*ny+.60*nz,0,1)**22; col=col+spec[...,None]*.95*np.array([1,.97,.86]); refl=np.clip(.6*ny+.3*nx,0,1)**2; col=col*(1-.35*refl[...,None])+refl[...,None]*.35*hx('#c45a2a')
    if grab is not None: col=col*(1-.72*np.clip(grab,0,1)[...,None])+hx(G[0])*.72*np.clip(grab,0,1)[...,None]
    o=np.concatenate([np.clip(col,0,1),M[...,None]],-1).astype(np.float32); B=vacio(w,h)
    if sombra: s=gaussian_filter(np.roll(M,(sombra[1],sombra[0]),(0,1)),sombra[2]); B[...,:3]=hx('#0a0302'); B[...,3]=s*.7
    return sobre(sobre(B,tinta(M,g)),o)
W_=['#160804','#2c130a','#4a2412','#6e3b1d','#945a2c','#c08545']
def madera(w,h,seed,esc=1.,vert=False,claro=0.,nudos=1,ff=1.):
    """Tabla pintada: vetas de tinta que rodean los nudos, con luces de pincel. esc = grosor del trazo."""
    if vert: return np.transpose(madera(h,w,seed,esc,False,claro,nudos,ff),(1,0,2))
    r=np.random.default_rng(seed); yy,xx=np.mgrid[0:h,0:w].astype(np.float32); f=yy+10*esc*noise(h,w,(26*esc,190*esc),seed)+3.2*esc*noise(h,w,(9*esc,70*esc),seed+1)+r.uniform(0,99)
    K=[]
    for _ in range(nudos):
        kx,ky,kr=r.uniform(.1,.9)*w,r.uniform(.25,.75)*h,r.uniform(4.5,7)*esc; d=np.sqrt(((xx-kx)/2.6)**2+(yy-ky)**2); f=f+np.sign(yy-ky+.01)*0+26*esc*np.exp(-(d/(kr*2.6))**1.3); K.append((kx,ky,kr,d))
    per=11.5*esc*ff; ph=f/per; fr=ph-np.floor(ph); idx=np.floor(ph); g=np.hypot(*np.gradient(f)); ten=np.sin(idx*12.9898)*43758.5; ten=ten-np.floor(ten)
    fib=noise(h,w,(1.0*esc,34*esc),seed+2); amp=noise(h,w,(22*esc,150*esc),seed+3)
    v=.40+claro+.13*(ten-.5)+.15*(fr-.5)+.05*fib+.07*amp; v=v+.06*np.sin(yy/h*np.pi)
    gro=(1.25+.55*noise(h,w,(8*esc,50*esc),seed+4)+.9*(ten>.72))*esc; dl=np.minimum(fr,1-fr)*per/np.maximum(g,.35); lin_=np.clip(gro-dl+.5,0,1); luz=np.clip(1.1*esc-np.abs(fr*per/np.maximum(g,.35)-gro-1.6*esc)+.4,0,1)*(amp>-.2)*(ten>.35)
    C=rampa(v,W_,[0,.2,.4,.6,.8,1]); C=C*(1-.80*lin_[...,None])+hx('#120603')*.80*lin_[...,None]; C=C*(1-.42*luz[...,None])+hx('#d09a58')*.42*luz[...,None]
    poro=(fib<-1.75)[...,None]; C=np.where(poro,C*.62,C)
    for kx,ky,kr,d in K: a=np.clip((kr*.55-d)/(2*esc)+.5,0,1)[...,None]; C=C*(1-a)+hx('#2c1208')*a; b=np.clip(1.4*esc-np.abs(d-kr*.62)+.4,0,1)[...,None]*.5; C=C*(1-b)+hx('#b87a40')*b
    return np.clip(C,0,1).astype(np.float32)
def pieza(M,C,g=4,bis=9,alto=.5,bajo=.55,luna=.5):
    """Recorta la madera con M, le da canto iluminado por la luna y contorno de tinta."""
    h,w=M.shape; d=distance_transform_edt(M>.5); q=np.clip(1-d/bis,0,1); z=gaussian_filter(np.clip(d/bis,0,1),1); gy,gx=np.gradient(z); n=np.hypot(gx,gy)+1e-6; u=(gx*.5+gy*.85)/n; a=np.clip(q*3,0,1)*np.clip(n*bis*1.4,0,1); C=C*(1-(np.clip(-u,0,1)*a*bajo)[...,None]); up=(np.clip(u,0,1)*a)[...,None]; C=C*(1-up*alto)+hx('#e0a868')*up*alto; filo=np.clip(1-np.abs(d-bis*.28)/(bis*.16),0,1)[...,None]*np.clip(u,0,1)[...,None]*luna; C=C*(1-filo)+hx('#8fdcd2')*filo
    co=np.clip(1-np.abs(d-bis)/1.5,0,1)[...,None]*.7; C=C*(1-co)+hx('#140704')*co
    return sobre(tinta(M,g),np.concatenate([np.clip(C,0,1),M[...,None]],-1).astype(np.float32))
def pon(A,B,x,y):
    h,w=B.shape[:2]; H,W=A.shape[:2]; x0,y0=max(0,x),max(0,y); x1,y1=min(W,x+w),min(H,y+h); A[y0:y1,x0:x1]=sobre(A[y0:y1,x0:x1],B[y0-y:y1-y,x0-x:x1-x]); return A
def graba(h,P,w): brush(h,P,w,'#ffffff',wob=0,taper=.15)
def espiral(x,y,r,v,a0,n=70): s=np.linspace(0,1,n); a=a0+s*v*TAU; q=r*(1-s)**.85; return np.stack([x+np.cos(a)*q,y+np.sin(a)*q],1)
def sale(A,n,q=88,size=None,s=4): A=grano(A,s,.022,.02); im=guardar(A,f'out/{n}.webp',size,q); print(n,im.size)
def petalos(A,pts,s):
    h,w=A.shape[:2]; H=Hoja(w,h,1); r=np.random.default_rng(5)
    for x,y in pts: a=r.uniform(0,TAU); P=np.array([(0,-1),(.6,-.55),(.62,.25),(.16,.95),(0,.7),(-.16,.95),(-.62,.25),(-.6,-.55)])*s*r.uniform(.8,1.15); P=smooth(P,40,True); P=np.stack([x+P[:,0]*np.cos(a)-P[:,1]*np.sin(a),y+(P[:,0]*np.sin(a)+P[:,1]*np.cos(a))*.6],1); shape(H,P+[2,4],'#0a0302',a=.5); shape(H,P,sh=lin(P[0],P[20],['#ffd9e4','#e07aa6']),w=2,col='#4a1034',wob=0)
    return sobre(A,H.array())
# ---------------------------------------------------------------- Herrajes
def emblema():
    J=json.load(open('emblema.json')); S=720; E=J['ext']; k=S*.94/(2*E); A=vacio(S,S)
    def par(d):
        svg=f'<svg xmlns="http://www.w3.org/2000/svg" width="{S}" height="{S}"><path transform="translate({S/2} {S/2}) scale({k})" fill="#fff" fill-rule="evenodd" d="{d}"/></svg>'
        return lambda h:skia.SVGDOM.MakeFromStream(skia.MemoryStream(svg.encode())).render(h.c)
    for i,d in enumerate(J['paths']): A=sobre(A,metal(dibujo(S,S,par(d)),9,None,5,(4,7,5),i+1,.02))
    R=J['gem']*k*1.12; h=Hoja(S,S,1); C=S/2; M=dibujo(S,S,lambda h:h.c.drawCircle(C,C,R*1.28,pt('#ffffff'))); A=sobre(A,metal(M,11,None,5,(3,5,5),3))
    P=lambda r,t:[np.array([C+np.cos((i+t)/8*TAU)*r,C+np.sin((i+t)/8*TAU)*r]) for i in range(8)]; o,t=P(R,.5),P(R*.52,.5); r=np.random.default_rng(2); cols=['#1e063c','#4a1590','#8a3fd8','#c48bff','#f0dcff']
    for i in range(8):
        q=[o[i],o[(i+1)%8],t[(i+1)%8],t[i]]; m=np.mean(q,0)-C; v=np.clip(.45+.45*(m@np.array([-.6,-.8]))/R+r.uniform(-.14,.14),0,.99)*4; col=mix(cols[int(v)],cols[int(v)+1],v%1); shape(h,q,sh=lin(q[0],q[2],[mix(col,'#ffffff',.2),mix(col,'#12002a',.2)]),w=3,wob=0,col='#16032c')
    shape(h,t,sh=lin(t[4],t[0],['#d9adff','#8f45dc','#4c1696']),w=3,wob=0,col='#16032c'); h.c.drawPath(path([t[4],t[5],(t[5]+t[2])/2,(t[4]+t[3])/2+[6,0]]),pt('#ffffff',.75)); sale(sobre(A,h.array()),'emblema',90,(480,480))
def esquina():
    S=420; s=S/70
    P=[(3,3),(62,3),(57,8),(49,12),(44,16),(37,15),(30,17),(24,21),(22,27),(17,31),(15,37),(16,43),(12,49),(8,57),(3,62)]; Q=np.vstack([[(3,3)],smooth(P[1:],140)])*s; M=dibujo(S,S,lambda h:h.c.drawPath(path(Q),pt('#ffffff')))
    def gr(h):
        for x,y,r,v,a in((15,15,9.5,2,.6),(33,9.5,5,1.6,2.4),(9.5,33,5,-1.6,-.8),(46,7.8,3,1.2,2.6),(7.8,46,3,-1.2,-1)): graba(h,espiral(x*s,y*s,r*s,v,a),9)
        graba(h,[(6*s,6*s),(56*s,6*s)],5); graba(h,[(6*s,6*s),(6*s,56*s)],5)
    A=metal(M,17,dibujo(S,S,gr),6,(5,8,7),2)
    for x,y in((15,15),(55,6.6),(6.6,55)): m=dibujo(S,S,lambda h:h.c.drawCircle(x*s,y*s,(3.4 if x==y else 2.3)*s,pt('#ffffff'))); A=sobre(A,metal(m,14,None,4,(2,4,4),5,.06))
    sale(A,'esquina',90,(200,200))
def tirador():
    W,H=620,330; cx=W/2; A=vacio(W,H)
    pl=[(cx-250,118),(cx-214,86),(cx-196,50),(cx-150,62),(cx-118,34),(cx-70,52),(cx-34,26),(cx,12),(cx+34,26),(cx+70,52),(cx+118,34),(cx+150,62),(cx+196,50),(cx+214,86),(cx+250,118),(cx+206,140),(cx+184,178),(cx+140,168),(cx+104,196),(cx+56,180),(cx,206),(cx-56,180),(cx-104,196),(cx-140,168),(cx-184,178),(cx-206,140)]; Q=smooth(pl,400,True); M=dibujo(W,H,lambda h:h.c.drawPath(path(Q),pt('#ffffff')))
    def gr(h):
        for sg in(1,-1):
            for x,y,r,v,a in((62,110,30,2,0),(196,112,22,1.8,3),(104,66,15,1.4,1),(104,160,15,1.4,4)): graba(h,espiral(cx+sg*x,y,r,v*sg,a if sg>0 else np.pi-a),6.5)
        graba(h,np.vstack([(Q-[cx,112])*.9+[cx,112]]),4)
    A=sobre(A,metal(M,15,dibujo(W,H,gr),6,(5,9,7),3,-.04))
    B=smooth([(cx-128,116),(cx-136,190),(cx-92,262),(cx,284),(cx+92,262),(cx+136,190),(cx+128,116)],200); M=dibujo(W,H,lambda h:linea(h,B,30)); A=sobre(A,metal(M,18,None,6,(4,16,8),4,.03)); M=dibujo(W,H,lambda h:h.c.drawOval(skia.Rect(cx-34,258,cx+34,312),pt('#ffffff'))); A=sobre(A,metal(M,22,dibujo(W,H,lambda h:[graba(h,ring(cx,285,q,q*.8),4) for q in(22,)]),6,(3,7,6),6,.04))
    for sg in(1,-1):
        M=dibujo(W,H,lambda h:h.c.drawPath(path(np.stack([cx+sg*128+np.cos(np.linspace(0,TAU,200))*(37+4*np.cos(np.linspace(0,TAU,200)*8)),112+np.sin(np.linspace(0,TAU,200))*(37+4*np.cos(np.linspace(0,TAU,200)*8))],1)),pt('#ffffff'))); A=sobre(A,metal(M,16,dibujo(W,H,lambda h:[graba(h,[(cx+sg*128+np.cos(a)*15,112+np.sin(a)*15),(cx+sg*128+np.cos(a)*32,112+np.sin(a)*32)],4) for a in np.arange(8)/8*TAU+.39]),5,(3,6,5),5,.04)); M=dibujo(W,H,lambda h:h.c.drawCircle(cx+sg*128,112,14,pt('#ffffff'))); A=sobre(A,metal(M,13,None,4,None,7,.1))
    sale(A,'tirador',90,(310,165))
def cadena():
    W,H=170,560; A=vacio(W,H); cx=W/2
    for i in range(6):
        y=36+i*44
        if i%2==0: f=lambda h:(lambda p:(p.setStyle(skia.Paint.kStroke_Style),p.setStrokeWidth(17),h.c.drawRRect(skia.RRect.MakeRectXY(skia.Rect(cx-27,y-32,cx+27,y+32),26,26),p)))(pt('#ffffff'))
        else: f=lambda h:h.c.drawRRect(skia.RRect.MakeRectXY(skia.Rect(cx-9,y-32,cx+9,y+32),9,9),pt('#ffffff'))
        A=sobre(A,metal(dibujo(W,H,f),9,None,5,(3,5,4),i+1,.03))
    h=Hoja(W,H,1); sk=np.vstack([smooth([(cx-30,352),(cx-44,420),(cx-56,530)],40),[(cx-40,520),(cx-26,538),(cx-10,522),(cx+6,540),(cx+22,524),(cx+38,538),(cx+56,530)],smooth([(cx+56,530),(cx+44,420),(cx+30,352)],40)]); shape(h,sk,sh=lin((cx-56,0),(cx+56,0),['#e8324a','#b5142f','#6a0618'],[0,.45,1]),w=7)
    with clip(h,sk):
        for i in range(17): q=i/16*2-1; brush(h,smooth([(cx+q*27,356),(cx+q*40,440),(cx+q*54,536)],20),3.4,'#3d0310' if i%3 else '#ff8d97',.85,wob=.6)
    A=sobre(A,h.array()); M=dibujo(W,H,lambda h:h.c.drawPath(path(smooth([(cx-20,286),(cx+20,286),(cx+37,318),(cx+33,356),(cx,364),(cx-33,356),(cx-37,318)],140,True)),pt('#ffffff'))); A=sobre(A,metal(M,20,dibujo(W,H,lambda h:[graba(h,[(cx-34,y),(cx+34,y)],5) for y in(312,342)]),6,(3,7,5),8,.04)); sale(A,'cadena',90,(85,280))
# ---------------------------------------------------------------- Madera
def rect(h,x0,y0,x1,y1,r=3): h.c.drawRRect(skia.RRect.MakeRectXY(skia.Rect(x0,y0,x1,y1),r,r),pt('#ffffff'))
def filete(w,h,f,g,b=4,s=1): return metal(dibujo(w,h,f),b,None,g,(1,3,2),s,.02)
def cornisa(W,H,n):
    k=H/190; cx=W/2; A=vacio(W,H); e=1.25*k
    X=np.linspace(0,1,200); cur=lambda x:np.where(x<.5,0,0)
    # cubierta: sube al centro y levanta las puntas
    def perfil(base,amp,pun): u=np.linspace(-1,1,500); return u,base-amp*np.exp(-(u/.20)**2)-pun*np.abs(u)**7+8*k*np.cos(u*np.pi)*.5
    # friso
    M=dibujo(W,H,lambda h:h.c.drawPath(path([(W*.055,92*k),(W*.945,92*k),(W*.928,184*k),(W*.072,184*k)]),pt('#ffffff'))); A=sobre(A,pieza(M,madera(W,H,31,e,nudos=3,claro=-.12),5*k,9*k,.35,.5,.0))
    n_=int(round(W*.82/(58*k))); pas=W*.82/n_
    def olas(h):
        for i in range(n_):
            x=W*.09+pas*(i+.5)
            for r in(.47,.30,.13):
                p=pt('#ffffff'); p.setStyle(skia.Paint.kStroke_Style); p.setStrokeWidth(6.4*k if r>.2 else 7*k); h.c.drawArc(skia.Rect(x-pas*r,156*k-pas*r,x+pas*r,156*k+pas*r),180,180,False,p)
    A=sobre(A,metal(dibujo(W,H,olas),3.6*k,None,3*k,(2,5*k,4*k),3,.04)); A=sobre(A,filete(W,H,lambda h:rect(h,W*.066,158*k,W*.934,172*k,5),4*k,6*k,4))
    # sombra del alero
    s=vacio(W,H); s[...,:3]=hx('#080201'); yy,xx=np.mgrid[0:H,0:W]; s[...,3]=np.clip(1-(yy-92*k)/(34*k),0,1)*(yy>88*k)*.75*(A[...,3]>.5); A=sobre(A,s)
    u,t=perfil(52*k,34*k,26*k); _,b=perfil(98*k,22*k,34*k); x=cx+u*(W/2-9*k); x2=cx+u*(W/2-26*k); P=np.vstack([np.stack([x,t],1),np.stack([x2,b],1)[::-1]]); M=dibujo(W,H,lambda h:h.c.drawPath(path(P),pt('#ffffff')))
    C=madera(W,H,7,e*1.1,nudos=4,claro=.05); yo=np.interp(np.arange(W),x,t); C=np.stack([map_coordinates(C[...,c],[np.clip(yy-yo[None,:]+40*k,0,H-1),xx],order=1,mode='reflect') for c in range(3)],-1).astype(np.float32); sh=np.clip((yy-yo[None,:])/(50*k),0,1)[...,None]; C=C*(1.16-.5*sh**2); A=sobre(A,pieza(M,C,6*k,10*k,.55,.6,.75))
    for off,g in((34,7.5),): A=sobre(A,metal(dibujo(W,H,lambda h:linea(h,np.stack([cx+u*(W/2-30*k),t+off*k+np.abs(u)**7*8*k],1),g*k*1.3)),5*k,None,3.4*k,(1,4*k,3*k),5,.04))
    for sg in(-1,1):   # remates de oro en las puntas
        o=np.array([cx+sg*(W/2-9*k),t[-1]]); Q=smooth([(o[0],o[1]-2*k),(o[0]-sg*60*k,o[1]+17*k),(o[0]-sg*84*k,o[1]+34*k),(o[0]-sg*62*k,o[1]+46*k),(o[0]-sg*56*k,o[1]+58*k),(o[0]-sg*18*k,o[1]+50*k)],160,True); M=dibujo(W,H,lambda h:h.c.drawPath(path(Q),pt('#ffffff'))); A=sobre(A,metal(M,10*k,dibujo(W,H,lambda h:graba(h,espiral(o[0]-sg*34*k,o[1]+31*k,15*k,1.8*sg,0 if sg>0 else np.pi),4*k)),4*k,(2,5*k,4*k),6))
    rn=np.random.default_rng(8); pts=[(px,np.interp(px,x,t)+rn.uniform(0,9)*k) for px in (W*q for q in(.10,.17,.185,.31,.66,.73,.86,.90))]; sale(petalos(A,pts,11*k),n,86)
def gaveta():
    W,H=720,230; M=dibujo(W,H,lambda h:rect(h,6,6,W-6,H-6,6)); C=madera(W,H,12,2.1,claro=-.02,nudos=0); A=pieza(M,C,5,20,.5,.6,.35); m=dibujo(W,H,lambda h:rect(h,42,38,W-42,H-38,5)); C2=madera(W,H,18,2.1,claro=.10,nudos=1); yy=np.linspace(0,1,H)[:,None,None]; B=pieza(m,C2*(1.12-.32*yy),4,13,.6,.6,.5); mar=filete(W,H,lambda h:(lambda p:(p.setStyle(skia.Paint.kStroke_Style),p.setStrokeWidth(9),h.c.drawRect(skia.Rect(34,30,W-34,H-30),p)))(pt('#ffffff')),3,4.5); sale(sobre(sobre(A,B),mar),'gaveta',86,(540,172))
def marco():
    """Nueve partes: postes y travesaños; al centro, tabla a lo alto."""
    S=600; b=72; A=np.ones((S,S,4),np.float32); A[...,:3]=madera(S,S,22,2.4,True,-.06,2); 
    for i,(P,v) in enumerate([([(0,0),(b,b),(b,S-b),(0,S)],1),([(S,0),(S-b,b),(S-b,S-b),(S,S)],1),([(0,0),(S,0),(S-b,b),(b,b)],0),([(0,S),(S,S),(S-b,S-b),(b,S-b)],0)]):
        M=dibujo(S,S,lambda h:h.c.drawPath(path(P),pt('#ffffff'))); A=sobre(A,pieza(M,madera(S,S,40+i,2.5,bool(v),.06,0),3,16,.5,.6,.4 if i!=3 else 0))
    A=sobre(A,filete(S,S,lambda h:(lambda p:(p.setStyle(skia.Paint.kStroke_Style),p.setStrokeWidth(12),h.c.drawRect(skia.Rect(b-9,b-9,S-b+9,S-b+9),p)))(pt('#ffffff')),4,6)); h=Hoja(S,S,1); brush(h,[(3,3),(S-3,3),(S-3,S-3),(3,S-3)],9,close=True); sale(sobre(A,h.array()),'marco',86)
def moldura():
    """Cordón de cuentas de oro para el borde de cada pintura (nueve partes, se repite)."""
    S,b=240,40; h=Hoja(S,S,1); A=vacio(S,S); f=lambda h:(lambda p:(p.setStyle(skia.Paint.kStroke_Style),p.setStrokeWidth(26),h.c.drawRect(skia.Rect(19,19,S-19,S-19),p)))(pt('#ffffff')); A=sobre(A,metal(dibujo(S,S,f),8,None,6,None,2,-.12)); M=np.zeros((S,S),np.float32)
    def cu(h):
        for i in range(12):
            q=i*20+10
            for x,y in((q,19),(q,S-19),(19,q),(S-19,q)):
                if 1<i<10: h.c.drawCircle(x,y,8.4,pt('#ffffff'))
        for x in(19,S-19):
            for y in(19,S-19): h.c.drawCircle(x,y,15,pt('#ffffff'))
    A=sobre(A,metal(dibujo(S,S,cu),8.5,None,2.4,None,5,.12)); sale(A,'moldura',92)
def larguero():
    W,H=1100,130; M=dibujo(W,H,lambda h:rect(h,5,5,W-5,H-8,5)); A=pieza(M,madera(W,H,61,2.2,claro=.0,nudos=2),5,16,.5,.6,.5); A=sobre(A,filete(W,H,lambda h:rect(h,12,H-36,W-12,H-25,4),3.5,5)); sale(A,'larguero',86)
def pata():
    W,H=420,360; P=np.vstack([[(8,0),(W-8,0)],smooth([(W-8,0),(W-18,70),(W-70,112),(W-150,132),(W-176,190),(W-160,262),(W-118,318),(W-100,346)],90),[(20,346)],smooth([(20,346),(34,250),(30,150),(8,0)],40)]); M=dibujo(W,H,lambda h:h.c.drawPath(path(P),pt('#ffffff'))); C=madera(W,H,71,2.6,True,.02,1); yy=np.linspace(0,1,H)[:,None,None]; C=C*(1-.45*yy)+hx('#8a1c34')*.22*yy**2; A=pieza(M,C,7,20,.45,.6,.25)
    def ro(h):
        graba(h,espiral(W-110,66,40,1.9,.3),1)
    v=dibujo(W,H,lambda h:[linea(h,espiral(W-100,62,34,1.8,0),10),linea(h,smooth([(W-66,62),(W-100,104),(W-190,112),(W-232,180),(W-222,270)],80),10),linea(h,espiral(W-246,268,24,-1.5,0),9)]); A=sobre(A,metal(v,5,None,4,(2,5,4),3)); z=dibujo(W,H,lambda h:h.c.drawPath(path([(22,318),(W-120,318),(W-98,348),(18,348)]),pt('#ffffff'))); A=sobre(A,metal(z,9,None,5,None,4,-.05)); sale(A,'pata',88,(300,257))
def puerta():
    W,H=640,1000; b=74; A=np.ones((H,W,4),np.float32); A[...,:3]=madera(W,H,81,2.9,True,.02,3)
    for i,(P,v) in enumerate([([(0,0),(b,0),(b,H),(0,H)],1),([(W-b,0),(W,0),(W,H),(W-b,H)],1),([(b,0),(W-b,0),(W-b,b),(b,b)],0),([(b,H-b),(W-b,H-b),(W-b,H),(b,H)],0)]): M=dibujo(W,H,lambda h:h.c.drawPath(path(P),pt('#ffffff'))); A=sobre(A,pieza(M,madera(W,H,90+i,2.6,bool(v),.07,0),3,14,.5,.6,.35))
    A=sobre(A,filete(W,H,lambda h:(lambda p:(p.setStyle(skia.Paint.kStroke_Style),p.setStrokeWidth(13),h.c.drawRect(skia.Rect(b+16,b+16,W-b-16,H-b-16),p)))(pt('#ffffff')),4,6)); h=Hoja(W,H,1); brush(h,[(4,4),(W-4,4),(W-4,H-4),(4,H-4)],10,close=True); sale(sobre(A,h.array())[...,:3],'puerta',84)
def canto():
    W,H=110,900; M=np.ones((H,W),np.float32); A=np.ones((H,W,4),np.float32); A[...,:3]=madera(W,H,95,2.6,True,.0,1)*np.linspace(.65,1.1,W)[None,:,None]; A=sobre(A,filete(W,H,lambda h:rect(h,14,-9,25,H+9),4,5)); h=Hoja(W,H,1); brush(h,[(4,0),(4,H)],9,taper=0); brush(h,[(W-4,0),(W-4,H)],9,taper=0); sale(sobre(A,h.array())[...,:3],'canto',84)
def hierba():
    W,H=1500,150; h=Hoja(W,H,1); r=np.random.default_rng(3)
    for i in range(760):
        x=r.uniform(0,W); e=abs(x/W*2-1); s=r.uniform(24,62)*(.55+.75*e**2); y=H-r.uniform(0,34); b=r.uniform(-.5,.5); col=['#8a1c34','#64112a','#b22a42','#430a20','#e2766a'][r.choice(5,p=[.3,.27,.2,.18,.05])]; q=smooth([(x,y),(x+b*s*.3,y-s*.6),(x+b*s,y-s)],10); brush(h,q,5.6,'#1d0410',.8,taper=.5,wob=0,seed=1); brush(h,q,3.4,col,taper=.5,wob=0,seed=1)
    A=petalos(h.array(),[(r.uniform(0,W),H-r.uniform(6,40)) for _ in range(34)],10); sale(A,'hierba',84)
F=dict(emblema=emblema,esquina=esquina,tirador=tirador,cadena=cadena,cornisa=lambda:(cornisa(1400,206,'cornisa'),cornisa(1900,190,'cornisa-ancha')),gaveta=gaveta,marco=marco,moldura=moldura,larguero=larguero,pata=pata,puerta=puerta,canto=canto,hierba=hierba)
if __name__=='__main__':
    for n in sys.argv[1:] or F: F[n]()
