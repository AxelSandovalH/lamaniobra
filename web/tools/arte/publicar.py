from PIL import Image; import os,sys
d=sys.argv[1]; os.makedirs(d,exist_ok=True)
for n in ('ojo','paralela','pergamino'):
    for s in ('','-ancho'): im=Image.open(f'out/{n}{s}.png').convert('RGB'); im.save(f'{d}/{n}{s}.webp',quality=86,method=6); print(n+s,im.size,os.path.getsize(f'{d}/{n}{s}.webp')//1024,'KB')
