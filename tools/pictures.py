# Turns the studio's raw shots in .shots into the web pictures. Needs Pillow.
from PIL import Image
import glob,os
q=dict(method=6)
for f in glob.glob('.shots/[dm]-?.png'): Image.open(f).convert('RGB').save('public/images/day/'+os.path.basename(f)[:-3]+'webp',quality=80,**q)
for f in glob.glob('.shots/[ft]-*.png'):
    n=os.path.basename(f)[:-4]; im=Image.open(f).convert('RGBA')
    if n[0]=='t':
        b=im.getbbox(); im=im.crop(b); s=max(im.size); c=Image.new('RGBA',(s,s)); c.paste(im,((s-im.width)//2,s-im.height)); im=c
        if n=='t-safe': im.resize((800,800),Image.LANCZOS).save('public/images/items/t-safe-big.webp',quality=86,**q)
        im=im.resize((260,260),Image.LANCZOS)
    im.save(f'public/images/items/{n}.webp',quality=84,**q)
Image.open('.shots/truck.png').convert('RGBA').save('public/images/truck-open.webp',quality=86,**q)
Image.open('.shots/share.png').convert('RGB').save('public/images/share.jpg',quality=86,optimize=True)
Image.open('.shots/dusk.png').convert('RGB').save('public/images/dusk.webp',quality=82,**q)
