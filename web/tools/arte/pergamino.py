from render import *
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import gaussian_filter, distance_transform_edt, zoom
wide='ancho' in sys.argv; W,H=(1280,720) if wide else (800,1200); s=float(sys.argv[1]); spp=int(sys.argv[2]); W,H=int(W*s),int(H*s)
rn=np.random.default_rng(7); TAU=2*np.pi
def noise(h,w,sc,seed):
    r=np.random.default_rng(seed); out=np.zeros((h,w)); a=1
    for q in sc: n=gaussian_filter(r.standard_normal((h,w)),q,mode='wrap'); out+=a*n/n.std(); a*=.6
    return out/out.std()
def tex(a,name):
    Image.fromarray((np.clip(a,0,1)*255).astype(np.uint8)).save(f'm/{name}.png'); return {'type':'bitmap','filename':f'm/{name}.png'}
# --- Pergamino: piel envejecida, más oscura hacia los cantos
h,w=512,1024; n=noise(h,w,(40,12,4,1.2),1); f=noise(h,w,(60,),2)
u=np.linspace(0,1,w)[None]; canto=np.exp(-np.minimum(u,1-u)/.035)
b=.86+.045*n-.06*np.maximum(f-.7,0)-.32*canto
pap=tex(np.stack([b,b*.83-.02*n*.5,b*.58-.03*n],-1),'pergamino')
paper={'type':'twosided','b':{'type':'principled','base_color':pap,'roughness':.62,'specular':.35}}
LX,RR,YY=.80,.25,.285
def roll(y,seed,dirn):
    k=np.random.default_rng(seed).uniform(0,6,6)
    def f(u,v):
        x=(u*2-1)*LX; a=v*TAU; r=RR*(1+.006*np.sin(3*a+k[0])+.005*np.sin(x*7+k[1])+.004*np.sin(x*19+a*2+k[2])) + .012*(v)   # la hoja termina con un escalón
        return np.stack([x+.008*np.sin(a*2+k[3])*np.abs(u*2-1)**8*np.sign(u-.5),y+np.cos(a*dirn+2.3)*r,np.sin(a*dirn+2.3)*r],-1)
    return f
def cap(y,sgn):
    def f(u,v):
        r=.02+(RR*1.0-.02)*u; a=v*TAU; return np.stack([sgn*(LX-.012+.011*np.sin((u*9+v)*TAU)),y+np.cos(a)*r,np.sin(a)*r],-1)
    return f
def lathe(prof,n=64,rib=0,ribd=0):
    P=np.array(prof); t=np.linspace(0,1,len(P)); 
    def f(u,v):
        x=np.interp(u,t,P[:,0]); r=np.interp(u,t,P[:,1]); a=v*TAU; r=r*(1+ribd*np.cos(a*rib)); return np.stack([x,np.cos(a)*r,np.sin(a)*r],-1)
    return f
q=np.linspace(0,1,120)
# Perilla como en el boceto: cuello que se ensancha en un bulbo
knob=lambda t: (.085*(1-t/.16)**.5+.062 if t<.16 else .062+.078*np.sin(np.clip((t-.16)/.84,0,1)*np.pi*.5)**2*np.sqrt(max(0,1-max(0,(t-.6)/.4)**2)) + (.0 if t<.6 else -.062*(1-np.sqrt(max(0,1-((t-.6)/.4)**2)))))
prof=[(t*.34,max(knob(t),1e-4)) for t in q]
kn=grid('perilla',120,64,lambda u,v: lathe(prof)(u,v)); anillo=grid('anillo',60,64,lambda u,v: lathe([(.0+.03*np.sin(t*np.pi),.135+.02*np.cos(t*np.pi)) for t in np.linspace(0,1,30)])(u,v))
# --- Lazos: pasan tensos sobre los dos rollos
def lazo(sl,z,wd=.066):
    R=RR+.022+z; arc=R*1.75; tot=2*arc+2*YY
    def f(u,v):
        l=u*tot-tot/2; y=np.where(np.abs(l)<=YY,l,np.sign(l)*(YY+R*np.sin((np.abs(l)-YY)/R))); zz=np.where(np.abs(l)<=YY,R,R*np.cos((np.abs(l)-YY)/R))
        o=(v*2-1); x=sl*l+o*wd; bulge=.007*(1-o**2)+.0035*np.sin(o*8+l*5)
        return np.stack([x,y+0*x,zz+bulge],-1)
    return f
la=grid('lazo1',260,24,lazo(.42,0)); lb=grid('lazo2',260,24,lazo(-.46,.014))
satin=lambda *c:{'type':'twosided','b':{'type':'principled','base_color':rgb(*c),'roughness':.32,'specular':.7,'sheen':.6,'anisotropic':.6}}
# --- Sello de cera con la L
font=ImageFont.truetype('PetitFormalScript.ttf',560); im=Image.new('L',(800,800)); d=ImageDraw.Draw(im); bb=d.textbbox((0,0),'L',font=font); d.text((400-(bb[0]+bb[2])/2,400-(bb[1]+bb[3])/2),'L',font=font,fill=255,stroke_width=17,stroke_fill=255)
m=np.array(im)/255.; D=distance_transform_edt(m>.5); emb=gaussian_filter(np.minimum(D/13,1)**.6,3.2)
RS=.235; k1=rn.uniform(0,6,8)
def sello(u,v):
    a=v*TAU; e=1+.045*np.cos(a*17+.8*np.sin(a*2))+.05*np.sin(a*2+k1[0])+.04*np.sin(a*3+k1[1]); r=u**.8; x=np.cos(a)*r*RS*e; y=np.sin(a)*r*RS*e
    rr=np.hypot(x,y)/RS; z=.052*np.sqrt(np.clip(1-r**6,0,1)); ins=1/(1+np.exp((rr-.70)/.018)); z=z-.024*ins; lip=np.exp(-((rr-.76)/.055)**2); z+=.016*lip
    z+=.005*np.exp(-((rr-.60)/.018)**2)
    ix=np.clip(400+x/RS*640,0,799).astype(int); iy=np.clip(400-y/RS*640,0,799).astype(int); z+=.03*emb[iy,ix]*(rr<.62)
    return np.stack([x,y,z],-1)
se=grid('sello',420,900,sello)
uu,vv=np.meshgrid(np.linspace(0,1,700),np.linspace(0,1,1800)); S3=sello(uu,vv); ix=np.clip(400+S3[...,0]/RS*640,0,799).astype(int); iy=np.clip(400-S3[...,1]/RS*640,0,799).astype(int)
lm=gaussian_filter(m,2)[iy,ix][...,None]*(np.hypot(S3[...,0],S3[...,1])/RS<.62)[...,None]
cera=tex(srgb(np.array([.42,.004,.014])*(1-lm)+np.array([.95,.55,.16])*lm),'cera'); wax={'type':'twosided','b':{'type':'principled','base_color':cera,'roughness':.27,'specular':.6,'clearcoat':.6,'clearcoat_gloss':.9}}
# --- Cojín de terciopelo con cordón y borlas
CW,CH=1.06,.93
def contorno(a):
    c,s_=np.cos(a),np.sin(a); p=5.; r=(np.abs(c)**p+np.abs(s_)**p)**(-1/p); r*=1-.085*(1-np.abs(np.sin(2*a))**1.5); return c*r*CW,s_*r*CH
arr=noise(400,1200,(26,9),5)
def cojin(u,v):
    a=v*TAU; X,Y=contorno(a); t=u; z=.5*np.clip(1-t**2.6,0,1)**.55; pl=.02*np.cos(a*44+3*np.sin(a*5))*np.clip((t-.45)/.5,0,1)**1.5*np.clip((1-t)*9,0,1)
    nn=arr[np.clip((u*399).astype(int),0,399),np.clip((v*1199).astype(int),0,1199)]; return np.stack([X*t,Y*t,z+pl+.008*nn*np.sin(np.pi*t)],-1)
co=grid('cojin',300,1400,cojin)
def cordon(u,v):
    a=u*TAU; X,Y=contorno(a); b_=v*TAU; r=.038*(1+.22*np.abs(np.sin(b_*1.5+a*150))); nrm=np.stack([np.cos(a),np.sin(a)],0); return np.stack([X+nrm[0]*np.cos(b_)*r,Y+nrm[1]*np.cos(b_)*r,np.sin(b_)*r],-1)
cr=grid('cordon',3600,28,cordon)
bp=[(0,.02),(.05,.03),(.09,.075),(.15,.095),(.2,.06),(.225,.05),(.25,.085),(.3,.1),(.62,.15),(.64,.0)]
bo=grid('borla',160,400,lathe(bp,rib=34,ribd=.06))
# --- Damasco del fondo
S=900; t=Image.new('L',(S,S)); d=ImageDraw.Draw(t); g=ImageFont.truetype('C:/Windows/Fonts/seguisym.ttf',300)
for cx,cy in [(S/2,S/2),(0,0),(S,0),(0,S),(S,S)]:
    bb=d.textbbox((0,0),'\u269c',font=g); d.text((cx-(bb[0]+bb[2])/2,cy-(bb[1]+bb[3])/2),'\u269c',font=g,fill=255)
    yy=np.linspace(-S/2,S/2,200); xx=(S/4)*(1+np.cos(yy/(S/2)*np.pi))
    for sg in (1,-1):
        for o,wd in ((0,16),(30,5)): d.line([(cx+sg*(max(x-o,0)),cy+y) for x,y in zip(xx,yy)],fill=200,width=wd)
        for i in range(14,186,12): px,py=cx+sg*(xx[i]-62),cy+yy[i]; d.ellipse((px-9,py-9,px+9,py+9),fill=170)
t=gaussian_filter(np.array(t)/255.,1.5)[...,None]; nn=noise(S,S,(2,.8),9)[...,None]
wall=tex(srgb(np.clip(np.array([.045,.010,.075])*(1-t)+np.array([.21,.085,.035])*t,0,1)*(1+.12*nn)),'damasco'); wall['to_uv']=T().scale([6.5,6.5,1])
# --- Escena
tilt=-13
S0=T().translate([0,.10,.62])@T().rotate([0,0,1],tilt)@T().rotate([1,0,0],-4)
C0=T().translate([0,0,0])@T().rotate([0,0,1],5)
sc={'type':'scene','integrator':{'type':'path','max_depth':9},'amb':{'type':'constant','radiance':rgb(.02,.011,.012)},
 'r1':mesh(grid('rollo1',260,300,roll(YY,1,1)),paper,S0),'r2':mesh(grid('rollo2',260,300,roll(-YY,2,-1)),paper,S0),
 'tira':mesh(grid('tira',60,10,lambda u,v:np.stack([(u*2-1)*LX*.985,(v*2-1)*YY,-.10+0*u],-1)),paper,S0),
 'l1':mesh(la,satin(.16,.03,.36),S0),'l2':mesh(lb,satin(.17,.032,.38),S0),
 'sello':mesh(se,wax,S0@T().translate([0,0,RR+.034])@T().rotate([0,0,1],9)),
 'cojin':mesh(co,{'type':'twosided','b':{'type':'principled','base_color':rgb(.20,.004,.012),'roughness':.7,'sheen':1.,'sheen_tint':.8,'specular':.25}},C0),'cordon':mesh(cr,oro(.22,(.95,.75,.45)),C0),
 'muro':{'type':'rectangle','to_world':T().translate([0,0,-.62])@T().scale([4.2,4.2,1]),'bsdf':{'type':'principled','base_color':wall,'roughness':.55,'specular':.4}},
 'k1':box([-.75,.85,.75],.24,.24,[1,.82,.58],30),'k2':box([.9,-.1,.6],.2,.6,[.75,.45,.85],1.1),'k3':box([-.2,.2,1],.12,.2,[1,.9,.75],5),
 'sensor':camera([1.26,.02,8.8],[1.26,.02,0],20.5,W,H,spp) if wide else camera([0,-.22,9],[0,-.22,0],24,W,H,spp)}
for i,(y,sg) in enumerate([(YY,1),(YY,-1),(-YY,1),(-YY,-1)]):
    M=S0@T().translate([sg*(LX-.01),y,0])@T().scale([sg,1,1]); sc[f'p{i}']=mesh(kn,oro(.12,(1,.82,.55)),M); sc[f'a{i}']=mesh(anillo,oro(.12,(1,.82,.55)),M); sc[f'c{i}']=mesh(grid(f'tapa{i}',60,160,cap(y,sg)),paper,S0)
for i in range(4):
    a=[40.5,139.5,220.5,319.5][i]; x,y=contorno(np.array(np.radians(a))); sc[f'b{i}']=mesh(bo,oro(.2,(1,.8,.5)),C0@T().translate([float(x)*.99,float(y)*.99,-.05])@T().rotate([0,0,1],[18,-200+0,-118,-62][i] if not wide else [18,162,-118,-62][i]))
nm='pergamino-ancho' if wide else 'pergamino'
im=despeckle(render(sc,nm)); h,w=im.shape[:2]; y,x=np.mgrid[0:h,0:w]; cx,cy=(.47,.42) if not wide else (.28,.48)
r=np.hypot((x/w-cx)/(.62 if not wide else .5),(y/h-cy)/(.5 if not wide else .75)); im=im*(1-.88*np.clip((r-.5)/.75,0,1)**1.1)[...,None]
save(aces(im,1.08),f'out/{nm}-crudo.png')
from oleo import oleo
q0=np.clip(srgb(aces(im,1.08)),0,1); o=oleo(q0,max(3,round(6*s)))
cx_,cy_,cz_,fv=(0,-.22,9,24) if not wide else (1.26,.02,8.8,20.5); e=2*np.tan(np.radians(fv/2))*(cz_-.93); sx,sy,sr=.5-cx_/(e*w/h),.5-(.12-cy_)/e,.27/(e*w/h); mk=np.clip((1-np.hypot(x-sx*w,y-sy*h)/(sr*w))*9,0,1)[...,None]*.8; fino=oleo(q0,2); o=o*(1-mk)+fino*mk; from PIL import Image as I; I.fromarray((o*255).astype(np.uint8)).save(f'out/{nm}.png')
