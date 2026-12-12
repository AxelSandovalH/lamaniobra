from render import *
wide='ancho' in sys.argv; W,H=(1280,720) if wide else (800,1200); s=float(sys.argv[1]); spp=int(sys.argv[2]); W,H=int(W*s),int(H*s)
def folds(x): return .13*np.sin(x*4.3)+.07*np.sin(x*9.7+1.3)+.035*np.sin(x*17+2)
def cloth(u,v):
    x=(u-.5)*9; y=(v-.5)*7; return np.stack([x,y,-.62+folds(x+.12*np.sin(y*.9)+y*.06)*(1+.1*np.sin(y+x))],-1)
tela=grid('tela',1100,80,cloth)
R=T().rotate([0,0,1],-3).rotate([0,1,0],11 if wide else 9).rotate([1,0,0],-6)
ply=lambda m,b,**k: mesh(f'm/ojo-{m}.ply',b,R,**k)
sc={'type':'scene','integrator':{'type':'volpath','max_depth':18,'rr_depth':12},
 'amb':{'type':'constant','radiance':rgb(.022,.01,.016)},
 'a':ply('pulido',oro(.05,(1,.84,.56))),'b':ply('satinado',oro(.2,(.78,.53,.25))),'c':ply('globo',oro(.1,(1,.88,.64))),
 'd':ply('copa',{'type':'twosided','b':{'type':'roughconductor','material':'Ag','alpha':.06}}),
 'e':ply('rubi',{'type':'dielectric','int_ior':1.77,'ext_ior':1.0},face_normals=True,interior={'type':'homogeneous','albedo':0.,'scale':9.,'sigma_t':rgb(.03,1.,.72)}),
 'tela':mesh(tela,{'type':'twosided','b':{'type':'principled','base_color':rgb(.06,.008,.1),'roughness':.75,'sheen':1.,'sheen_tint':.9,'specular':.2}}),
 'l1':box([-.8,.7,.75],.34,.42,[1,.93,.82],9),'l2':box([.95,.3,.5],.1,.8,[1,.84,.62],11),'l3':box([.1,-.8,.7],.6,.1,[1,.36,.3],3.5),
 'l4':box([-.97,-.15,.25],.1,.8,[.6,.35,1],7),'l5':box([.12,.42,1],.1,.07,[1,1,1],22),'l6':box([.45,.95,.25],.4,.12,[1,.95,.9],8),
 'sensor':camera([1.12,.07,7.3],[1.12,.07,0],22,W,H,spp) if wide else camera([0,-.12,8.6],[0,-.12,0],24,W,H,spp)}
n='ojo-ancho' if wide else 'ojo'
im=render(sc,n); im=despeckle(im)
h,w=im.shape[:2]; y,x=np.mgrid[0:h,0:w]; cx,cy=(.5,.46) if not wide else (.3,.5)
r=np.hypot((x/w-cx)/(.62 if not wide else .55),(y/h-cy)/(.6 if not wide else .8)); im=im*(1-.75*np.clip((r-.45)/.75,0,1)**1.3)[...,None]
from scipy.ndimage import gaussian_filter
br=np.maximum(im-1.6,0); br=np.minimum(br,14); glow=sum(gaussian_filter(br,(q*w/800,q*w/800,0)) for q in (3,10,30))*.10
save(aces(im+glow,.95),f'out/{n}.png')
