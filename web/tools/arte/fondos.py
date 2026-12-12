"""Fondo de cada tabla, en vertical (460 x 700). El objeto va en la mitad de arriba, centrado en x=230."""
from tinta import *
W,H,CX=460,700,230
def sale(h,n,seed): A=grano(h.array(),seed,.025,.018 if 'para' in n else .035); guardar(A[...,:3],f'out/{n}.webp',(W*2,H*2),84)
def oro_nube(h,bandas):
    """Nubes doradas de biombo, con hoja de oro."""
    u=None
    for x0,x1,y,hh in bandas: q=skia.Path(); q.addRRect(skia.RRect.MakeRectXY(skia.Rect(x0,y-hh/2,x1,y+hh/2),hh/2,hh/2)); u=q if u is None else skia.Op(u,q,skia.PathOp.kUnion_PathOp)
    h.c.save(); h.c.translate(2,4); h.c.drawPath(u,pt('#140c12',.35)); h.c.restore(); ys=[b[2] for b in bandas]; h.c.drawPath(u,pt(sh=lin((0,min(ys)-14),(0,max(ys)+14),['#f7d464','#dda62b','#b87a18']))); h.c.save(); h.c.clipPath(u,skia.ClipOp.kIntersect,True); r=np.random.default_rng(int(ys[0]))
    for x in range(-40,W+40,14):
        for y in range(int(min(ys))-20,int(max(ys))+20,14): h.c.drawRect(skia.Rect(x,y,x+13.6,y+13.6),pt('#fff3b8' if r.uniform()<.5 else '#7a4a08',r.uniform(0,.14)))
    h.c.restore(); p=pt(INK); p.setStyle(skia.Paint.kStroke_Style); p.setStrokeWidth(2.2); h.c.drawPath(u,p)
# Entrenamiento: sol naciente
h=Hoja(W,H,3); h.c.drawRect(skia.Rect(0,0,W,H),pt(sh=lin((0,0),(0,430),['#2f0c58','#6a4790','#d8bfae','#f0dcb4','#e8a264','#c9606a'],[0,.2,.42,.58,.78,1]))); S=(CX,166); R=122
for i in range(28): a=i/28*TAU; brush(h,[(S[0]+np.cos(a)*(R+10),S[1]+np.sin(a)*(R+10)),(S[0]+np.cos(a)*(R+26+14*(i%2)),S[1]+np.sin(a)*(R+26+14*(i%2)))],2.2,'#f3c96a',.55,taper=.5,wob=0)
shape(h,ring(*S,R,n=300),sh=lin((0,S[1]-R),(0,S[1]+R),['#b40f20','#c9182a','#e0442f','#ef8a42'],[0,.45,.75,1]),w=2.6)
for i in range(7): hw=R*np.sqrt(max(0,1-(.12+.11*i)**2))*.95; brush(h,np.stack([np.linspace(CX-hw,CX+hw,50),np.full(50,S[1]+R*(.12+i*.11))],1),1.2+i*.35,'#f6c27a',.55,wob=.8)
oro_nube(h,[(-40,132,58,20),(-40,168,78,22),(-40,108,98,18)]); oro_nube(h,[(318,520,96,20),(284,520,116,22),(336,520,136,18)]); oro_nube(h,[(300,390,28,15),(328,440,42,15)]); oro_nube(h,[(-40,118,212,17),(-40,92,228,15)])
for x,y,s in((196,24,8),(216,15,6),(178,14,5)):
    q=np.linspace(0,1,20)
    for sg in(1,-1): brush(h,np.stack([x+sg*q*s,y-np.sin(q*np.pi*.75)*s*.6+q*s*.1],1),1.8,'#f6ead0')
sale(h,'fondo-paralela',3)
# Análisis: resplandor entre la noche
h=Hoja(W,H,3); C=(CX,250); h.c.drawRect(skia.Rect(0,0,W,H),pt(sh=rad(C,520,['#b066ea','#6a2ab2','#33105f','#150528'],[0,.25,.6,1])))
for i in range(36):
    a0=i/36*TAU; a1=a0+TAU/72; h.c.drawPath(path([C,(C[0]+np.cos(a0)*900,C[1]+np.sin(a0)*900),(C[0]+np.cos(a1)*900,C[1]+np.sin(a1)*900)]),pt(sh=rad(C,520,[('#f0c8ff',.0),('#d49bff',.26),('#b06af0',.14),('#b06af0',0.)],[0,.25,.6,1])))
    b=a0+TAU/144; r=np.random.default_rng(i); r0,r1=r.uniform(128,150),r.uniform(190,360); brush(h,[(C[0]+np.cos(b)*r0,C[1]+np.sin(b)*r0),(C[0]+np.cos(b)*r1,C[1]+np.sin(b)*r1)],1.7,'#f2c65a',.7,taper=.5,wob=0)
r=np.random.default_rng(2)
for i in range(70):
    x,y,s=r.uniform(0,W),r.uniform(0,400),r.uniform(.9,2.8)
    if np.hypot(x-CX,y-250)<130: continue
    q=np.arange(8)/8*TAU; rr=np.where(np.arange(8)%2==0,s*1.9,s*.55); h.c.drawPath(path(np.stack([x+np.cos(q)*rr,y+np.sin(q)*rr],1)),pt('#ffe9ac',.85))
sale(h,'fondo-ojo',5)
# Información: tablones a la luz de la vela
h=Hoja(W,H,3); h.c.drawRect(skia.Rect(0,0,W,H),pt('#1c0a1e')); r=np.random.default_rng(6); V=(CX,78); xs=[-20,62,146,230,314,398,480]
for j in range(6):
    x0,x1=xs[j],xs[j+1]; h.c.drawRect(skia.Rect(x0,0,x1,H),pt(sh=lin((x0,0),(x1,0),[['#4a2230','#361624'],['#3f1c2a','#2e1220'],['#512836','#3a1928']][j%3])))
    for k in range(9): xx=x0+6+(x1-x0-12)*k/8; f=r.uniform(0,6,2); y=np.linspace(0,H,120); ky=r.uniform(0,H); brush(h,np.stack([xx+2.4*np.sin(y*.012+f[0])+9*np.exp(-((y-ky)/46)**2)*np.sign(k-4)*.5,y],1),r.uniform(.8,1.7),'#12050c',.6,taper=.05,wob=0)
    brush(h,[(x0,0),(x0,H)],3.4,'#0a0308',taper=0); brush(h,[(x0+3,0),(x0+3,H)],1.1,'#a8604a',.45,taper=0)
h.c.drawRect(skia.Rect(0,0,W,H),pt(sh=rad(V,420,[('#ffb347',.70),('#e0662a',.38),('#8a1f2a',.14),('#12041f',0.)],[0,.25,.6,1]),blend=skia.BlendMode.kPlus))
for i in range(44):   # rayos de la vela, como en el boceto
    a=i/44*TAU; r0=78+18*(i%2); r1=r0+r.uniform(24,90); brush(h,[(V[0]+np.cos(a)*r0,V[1]+np.sin(a)*r0),(V[0]+np.cos(a)*r1,V[1]+np.sin(a)*r1)],1.7,'#ffd27a',.5,taper=.5,wob=0)
for x,y,s in((70,262,.34),(392,236,.30)):
    t=np.linspace(-1,1,40)
    for sg in(1,-1): brush(h,np.stack([x+t*80*s,y+sg*36*s*(1-np.abs(t)**2)],1),1.5,'#f0bd55',.6)
    for rr in(22,10): brush(h,ring(x,y,rr*s),1.4,'#f0bd55',.6,close=True)
    for k in range(9): a=-np.pi+.3+k*(np.pi-.6)/8; brush(h,[(x+np.cos(a)*90*s,y+np.sin(a)*54*s),(x+np.cos(a)*122*s,y+np.sin(a)*78*s)],1.4,'#f0bd55',.5)
h.c.drawRect(skia.Rect(0,0,W,H),pt(sh=rad((CX,230),520,[('#05010c',0.),('#05010c',.1),('#05010c',.7)],[0,.45,1])))
sale(h,'fondo-pergamino',7)
