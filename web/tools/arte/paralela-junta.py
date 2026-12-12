import numpy as np; from tinta import *
o=np.ones((1360,1800,3),np.float32)*[.75,.3,.3]
for k in ('atras','barra','frente'):
    b,n=np.load(f'out/par-{k}-b.npy'),np.load(f'out/par-{k}-n.npy'); a=np.clip(1-(b-n).mean(2),0,1); a[a<.01]=0; S=np.dstack([np.where(a[...,None]>0,n/np.maximum(a,.02)[...,None],0),a]).astype(np.float32); S=grano(np.clip(S,0,1),7); guardar(S,f'out/paralela-{k}.webp',(1260,952)); o=o*(1-S[...,3:])+S[...,:3]*S[...,3:]
guardar(o,'out/par-v.png',(900,680))
