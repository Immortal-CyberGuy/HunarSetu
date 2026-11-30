"""Generate the original HunarSetu studio textile. Art-tool dependencies: Pillow and NumPy."""
import argparse
import math
import random
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps

WIDTH, HEIGHT = 720, 1056
FRINGE = 37
NAVY, SEA, RUST, OCHRE, CREAM, CELADON, INK, CLAY = (
    "#263d46", "#345e60", "#ab4f37", "#c48c4d",
    "#e7cda0", "#8da89a", "#23343a", "#c9774c",
)
TAU = math.tau


def make_face(palette):
    navy, sea, rust, ochre, cream, celadon, ink, clay = palette
    image = Image.new("RGB", (WIDTH, HEIGHT), navy)
    pen = ImageDraw.Draw(image)

    def band(inset, color):
        pen.rectangle((inset, inset, WIDTH-1-inset, HEIGHT-1-inset), fill=color)

    def diamond(x, y, w, h, color):
        pen.polygon([(x-w,y),(x,y-h),(x+w,y),(x,y+h)], fill=color)

    def flower(x,y,size,colors,turn=0):
        # Pointed alternating lobes give the rosettes a woven, geometric edge.
        dark, mid, pale = colors
        for scale, shade in ((1,dark),(.78,mid),(.45,pale)):
            pts=[]
            for k in range(16):
                angle=TAU*k/16+turn
                r=size*scale*(1 if k%2==0 else .54)
                pts.append((x+r*math.cos(angle),y+r*math.sin(angle)))
            pen.polygon(pts,fill=shade)
        diamond(x,y,size*.21,size*.21,dark)

    def leaf(a,b,w,color):
        x,y=a; ex,ey=b
        dx,dy=ex-x,ey-y
        length=max(math.hypot(dx,dy),1)
        nx,ny=-dy*w/length,dx*w/length
        pen.polygon([(x,y),(x+dx*.4+nx,y+dy*.4+ny),(ex,ey),
                     (x+dx*.62-nx,y+dy*.62-ny)],fill=color)

    for margin,color in ((1,ink),(4,ochre),(7,navy),(11,cream),(15,rust),
                         (24,cream),(27,ink),(30,ochre),(32,sea),(76,ochre),
                         (79,ink),(82,cream),(86,rust),(96,cream),(99,ink),
                         (102,ochre),(105,navy)):
        band(margin,color)

    def border_repeat(horizontal,edge,along):
        # A sinuous broken vine runs between alternating florets in the wide band.
        def xy(t,n):
            if horizontal: return (t,edge+n)
            return (edge+n,t)
        for a in range(52,along-48,43):
            alt = (a-52)//43 % 2
            si = 1 if alt else -1
            pts=[xy(a-21,si*7),xy(a,-si*4),xy(a+21,-si*7)]
            pen.line(pts,fill=celadon,width=2)
            x,y=xy(a,0)
            flower(x,y,14 if alt else 12,
                   (cream,clay,navy) if alt else (ochre,cream,rust),TAU/16)
            leaf(xy(a+10,si*2),xy(a+17,si*12),2.8,ochre)
        for a in range(13,along-13,13):
            x,y=xy(a,0)
            for inset in (20,91):
                shift=inset-54
                if edge>along/2 or (horizontal and edge>HEIGHT/2): shift=-shift
                cx,cy=xy(a,shift)
                diamond(cx,cy,3,3,ochre if inset==20 else cream)

    for edge in (54,HEIGHT-55): border_repeat(True,edge,WIDTH)
    for edge in (54,WIDTH-55): border_repeat(False,edge,HEIGHT)
    for x in (54,WIDTH-55):
        for y in (54,HEIGHT-55): flower(x,y,21,(cream,rust,ochre))

    # Hundreds of linked buds wrap a clearly readable larger medallion.
    for row,y in enumerate(range(132,HEIGHT-115,46)):
        for col,x in enumerate(range(124+(row%2)*25,WIDTH-113,51)):
            sign=(-1)**(row+col)
            if x+22<WIDTH-105 and y+31<HEIGHT-105:
                pen.line([(x,y),(x+8,y+17),(x+22,y+28)],fill=sea,width=2)
                leaf((x+9,y+17),(x+20,y+12),3,celadon if col%3 else ochre)
                leaf((x+6,y+12),(x-2,y+17),2,clay)
            flower(x,y,7+(row+col)%4,(sea,clay if sign==1 else ochre,cream),TAU/16)
            diamond(x-10,y+11,2,3,celadon)

    cx,cy=WIDTH/2,HEIGHT/2
    for sx in (1,-1):
        for sy in (1,-1):
            def corner(x,y): return ((x if sx==1 else WIDTH-1-x),(y if sy==1 else HEIGHT-1-y))
            for shift,shade in ((0,cream),(4,ochre),(8,rust),(15,clay)):
                curve=[(105,105),(239-shift,105),(225-shift,120),(227-shift,129),
                       (200-shift,132),(191-shift,151),(167-shift,153),(156,167-shift),
                       (151,191-shift),(132,201-shift),(129,225-shift),(118,224-shift),(105,239-shift)]
                pen.polygon([corner(x,y) for x,y in curve],fill=shade)
            x,y=corner(133,133); flower(x,y,19,(ink,ochre,cream))
            for k in range(3):
                x,y=corner(119+20*k,172-15*k); flower(x,y,6,(navy,cream,rust))

    def medallion(x,y,w,h,shade):
        points=[]
        for k in range(256):
            a=TAU*k/256
            # Diamond footprint with 32 small scallops in the outer profile.
            rr=1/(abs(math.cos(a))+abs(math.sin(a)))
            rr*=1+.038*math.cos(32*a)+.038*math.cos(12*a)
            points.append((x+w*math.cos(a)*rr,y+h*math.sin(a)*rr))
        pen.polygon(points,fill=shade)

    for sign in (-1,1):
        for yy,ww,hh,shade in ((196,32,60,cream),(194,25,52,clay),(195,15,36,navy),
                               (245,16,26,ochre),(260,6,18,clay)):
            medallion(cx,cy+sign*yy,ww,hh,shade)
        flower(cx,cy+sign*200,11,(ochre,cream,rust))
    for w,h,shade in ((187,205,ink),(182,202,ochre),(177,195,cream),(167,184,sea),
                      (159,174,ochre),(154,169,rust),(146,160,clay)):
        medallion(cx,cy,w,h,shade)
    for k in range(16):
        a=k*TAU/16; r=1/(abs(math.cos(a))+abs(math.sin(a)))
        x,y=cx+math.cos(a)*123*r,cy+math.sin(a)*137*r
        flower(x,y,10 if k%2 else 13,(rust,cream,ink),a)
    for w,h,shade in ((88,103,cream),(80,93,sea),(73,84,navy),(62,72,ochre),
                      (56,66,cream),(48,58,rust)):
        medallion(cx,cy,w,h,shade)
    flower(cx,cy,32,(ochre,navy,cream),TAU/16)
    flower(cx,cy,14,(rust,clay,cream))
    for x,y in ((cx,HEIGHT*.24),(cx,HEIGHT*.76),
                (WIDTH*.26,cy),(WIDTH*.74,cy)):
        flower(x,y,19,(ochre,sea,cream),TAU/16)
        for sgn in (-1,1):
            leaf((x,y+sgn*18),(x+8,y+sgn*32),4,sea)
    # Simulate discrete dyed knots, alternating weft rows and sparse loose pile.
    rng=np.random.default_rng(1747)
    arr=np.asarray(image,dtype=np.float32)
    yy,xx=np.indices((HEIGHT,WIDTH))
    weft=(np.sin(yy*math.pi*.82+np.sin(xx*.18)*.35)*.036
          +np.sin(xx*math.pi*.69+yy*.16)*.026)
    dye=rng.normal(0,.025,(HEIGHT,1))+rng.normal(0,.035,(HEIGHT,WIDTH))
    arr*=1+(weft+dye)[:,:,None]
    body=Image.fromarray(np.clip(arr,0,255).astype('uint8')).convert('RGBA')
    padded=Image.new('RGBA',(WIDTH,HEIGHT+2*FRINGE))
    padded.paste(body,(0,FRINGE))
    lines=ImageDraw.Draw(padded)
    rnd=random.Random(4092)
    for at,sign in ((FRINGE,-1),(FRINGE+HEIGHT-1,1)):
        for x in range(2,WIDTH-3,5):
            length=rnd.uniform(15,33); sway=rnd.uniform(-3,3)
            for strand in range(3):
                px=x+strand-1
                end=(x+sway+(strand-1)*1.65+rnd.uniform(-1,1),at+sign*(length+rnd.uniform(-2,3)))
                lines.line([(px,at),(x,at+sign*5),(x+sway*.3+strand-1,at+sign*length*.63),end],
                           fill=rnd.choice(('#dbc5a0','#baaa8e','#e8d5b5','#a79b83')),width=1)
    return padded


def surface(u,v):
    ridge=np.exp(-((v-.23+.13*u)/.15)**2)
    lift=.09+.50*ridge*(.45+.55*u)+.65*(1-v)**6*u**3+.33*v**8*(1-u)**3
    lift+=.08*np.sin(u*6+v*4)*(v-.4)**2
    x=(u-.5)*3.15+.055*np.sin(v*5)*(u-.5)+.08*(1-v)**4*u
    z=(v-.5)*4.72-.13*(1-v)**3*u**3-.1*v**5*(1-u)**3
    return np.stack([x,lift,z],axis=-1)


def render_hero(face):
    width,height=1100,760
    camera=np.array([5.0,5.2,6.65]); camera/=np.linalg.norm(camera)
    right=np.cross([0.,1.,0.],camera); right/=np.linalg.norm(right)
    up=np.cross(camera,right)
    def project(points):
        return np.stack((width*.5+(points@right)*187,height*.515-(points@up)*187),axis=-1)
    vg,ug=np.mgrid[0:1:47j,0:1:35j]
    xyz=surface(ug,vg)
    normal=np.cross(surface(ug,vg+.001)-xyz,surface(ug+.001,vg)-xyz)
    normal/=np.linalg.norm(normal,axis=-1,keepdims=True)
    light=np.array([-.5,.78,-.37]); light/=np.linalg.norm(light)
    shade=.66+.40*np.maximum(normal@light,0)+.08*np.exp(-((vg-.18)/.14)**2)
    screen=project(xyz); uv=np.stack((ug,vg),axis=-1)
    U=np.zeros((height,width),np.float32); V=U.copy(); L=U.copy(); depth=np.full_like(U,-100)
    vertex_depth=xyz@camera
    for y in range(vg.shape[0]-1):
        for x in range(vg.shape[1]-1):
            for tri in (((y,x),(y,x+1),(y+1,x+1)),((y,x),(y+1,x+1),(y+1,x))):
                ids=tuple(zip(*tri)); points=screen[ids]; a,b,c=points
                left,top=np.maximum(np.floor(points.min(axis=0)),[0,0]).astype(int)
                right_edge,bottom=np.minimum(np.ceil(points.max(axis=0)),[width-1,height-1]).astype(int)
                yy,xx=np.mgrid[top:bottom+1,left:right_edge+1]
                det=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
                if abs(det)<1e-6: continue
                p=((b[1]-c[1])*(xx-c[0])+(c[0]-b[0])*(yy-c[1]))/det
                q=((c[1]-a[1])*(xx-c[0])+(a[0]-c[0])*(yy-c[1]))/det
                w=1-p-q
                z=p*vertex_depth[ids][0]+q*vertex_depth[ids][1]+w*vertex_depth[ids][2]
                sl=np.s_[top:bottom+1,left:right_edge+1]
                mask=(p>=-.002)&(q>=-.002)&(w>=-.002)&(z>=depth[sl])
                depth[sl][mask]=z[mask]
                for dest,src in ((U,ug),(V,vg),(L,shade)):
                    aa,bb,cc=src[ids]
                    dest[sl][mask]=(p*aa+q*bb+w*cc)[mask]
    f=np.asarray(face)
    xx=np.clip(U*(f.shape[1]-1),0,f.shape[1]-1); yy=np.clip(V*(f.shape[0]-1),0,f.shape[0]-1)
    i,j=xx.astype(int),yy.astype(int); fx=(xx-i)[:,:,None]; fy=(yy-j)[:,:,None]
    i1=np.minimum(i+1,f.shape[1]-1); j1=np.minimum(j+1,f.shape[0]-1)
    rgba=((f[j,i]*(1-fx)+f[j,i1]*fx)*(1-fy)+(f[j1,i]*(1-fx)+f[j1,i1]*fx)*fy)
    rgba[:,:,:3]*=L[:,:,None]
    rgba[:,:,3]*=(depth>-90)
    fabric=Image.fromarray(np.uint8(np.clip(rgba,0,255)))
    # Plane and directional contact shadows are composited separately.
    Y,X=np.mgrid[0:height,0:width]
    fade=np.clip(np.sin(math.pi*X/(width-1))*np.sin(math.pi*Y/(height-1)),0,1)**1.6
    illumination=(np.exp(-((X-width*.34)/(width*.63))**2-((Y-height*.25)/(height*.67))**2)*16)*fade
    ground=np.uint8(np.array([34,38,37])[None,None,:]+illumination[:,:,None]*np.array([1.05,.85,.68]))
    bg=Image.fromarray(ground).convert('RGBA')
    shadow=Image.new('L',(width,height))
    verts=xyz.copy(); verts[:,:,0]+=.34*xyz[:,:,1]; verts[:,:,2]+=.53*xyz[:,:,1]; verts[:,:,1]=0
    projected=project(verts); outline=np.concatenate([projected[0,:],projected[1:,-1],projected[-1,-2::-1],projected[-2:0:-1,0]])
    ImageDraw.Draw(shadow).polygon([tuple(pt) for pt in outline],fill=183)
    for blur,op in ((19,.70),(5,.64)):
        alpha=shadow.filter(ImageFilter.GaussianBlur(blur)).point(lambda n:n*op)
        bg.paste((7,10,11,255),(0,0,width,height),alpha)
    edge=Image.new('RGBA',(width,height),(51,37,29,0)); edge.putalpha(fabric.getchannel('A'))
    bg.alpha_composite(edge,(0,3)); bg.alpha_composite(fabric)
    return bg.convert('RGB')


def render_border(face):
    # A close view of the selvedge, knots and undyed warp ends against a clay loom bed.
    w,h=810,390
    y,x=np.mgrid[0:h,0:w]
    seed=np.random.default_rng(3429)
    glow=np.exp(-((x-w*.28)/(w*.58))**2-((y-h*.16)/(h*.73))**2)
    noise=seed.normal(0,1.6,(h,w))
    backdrop=np.array([98,52,39])[None,None,:] + glow[:,:,None]*np.array([48,29,17])
    backdrop+=noise[:,:,None]
    image=Image.fromarray(np.uint8(np.clip(backdrop,0,255))).convert('RGBA')
    cloth=face.transform((w,h),Image.Transform.AFFINE,(.66,.16,21,-.22,.64,40),
                         resample=Image.Resampling.BICUBIC)
    shadow=Image.new('RGBA',(w,h),(34,23,18,0))
    shadow.putalpha(cloth.getchannel('A').filter(ImageFilter.GaussianBlur(8)).point(lambda a:a*.67))
    image.alpha_composite(shadow,(-4,-7)); image.alpha_composite(cloth)
    return image.convert('RGB').resize((540,260),Image.Resampling.LANCZOS)


def render_bobbins():
    # An axial close-up of wound wool on a wooden winding bobbin. Light falls across each turn.
    w,h=810,390
    y,x=np.mgrid[0:h,0:w]; rng=np.random.default_rng(80153)
    glow=np.exp(-((x-290)/520)**2-((y-80)/290)**2)
    rgb=np.array([35,51,48])[None,None,:]+glow[:,:,None]*np.array([25,34,22])
    rgb+=rng.normal(0,1.4,(h,w))[:,:,None]
    def bobbin(cx,cy,length,radius,angle,palette):
        nonlocal rgb
        cs,sn=math.cos(angle),math.sin(angle)
        u=(x-cx)*cs+(y-cy)*sn; v=-(x-cx)*sn+(y-cy)*cs
        half=length*.5
        def mask_image(mask,blur):
            return np.asarray(Image.fromarray(np.uint8(mask*255)).filter(ImageFilter.GaussianBlur(blur)),dtype=float)/255
        silhouette=(np.abs(u-11)<half+12)&(np.abs(v-15)<radius)
        shadow=mask_image(silhouette,10)*.36
        rgb*=1-shadow[:,:,None]
        # Narrow exposed end of the wooden spindle.
        wood=(np.abs(u)<half+29)&(np.abs(v)<radius*.40)
        woodlight=np.clip(1-((v+radius*.10)/(radius*.47))**2,.05,1)
        grain=np.sin(v*.98+u*.04)*3+np.sin(v*.38+np.sin(u*.08))*5
        woodrgb=np.array([102,68,45])+woodlight[:,:,None]*np.array([98,76,49])+grain[:,:,None]
        rgb=np.where(wood[:,:,None],woodrgb,rgb)
        taper=np.clip((half-np.abs(u))/(radius*.42),0,1)
        r=radius*(.63+.37*np.sin(taper*math.pi*.5))*(1+.014*np.sin(u*.10))
        depth=np.clip(v/np.maximum(r,1),-1,1)
        face=(abs(u)<half)&(abs(v)<r)
        lit=np.clip(.65*np.sqrt(np.maximum(0,1-depth**2))-.53*depth,0,1)
        phase=u/3.7 + .89*np.sin(v/radius*1.56+.06*np.sin(u/19)) + .065*np.sin(v*.27+u*.16)
        turns=np.cos(TAU*phase)
        edge=(1-np.maximum(0,turns)**2)*-.13 + np.maximum(0,turns)*.11
        loose=np.cos(TAU*(u/67-v/148+.19*np.sin(v/radius)))
        raised=np.maximum(loose,0)**52
        amplitude=.50+lit*.64+edge+raised*.11+rng.normal(.0,.026,(h,w))
        thread=np.array(palette)[None,None,:]*amplitude[:,:,None]
        # Individual helices pick up a warmer highlight in the band facing the studio light.
        thread+=np.exp(-((depth+.49)/.29)**2)[:,:,None]*np.array([12,10,5])
        rgb=np.where(face[:,:,None],thread,rgb)
    bobbin(85,10,432,38,-.28,(82,101,87))
    bobbin(455,222,568,76,-.28,(150,166,138))
    img=Image.fromarray(np.uint8(np.clip(rgb,0,255)))
    pen=ImageDraw.Draw(img)
    points=[]
    for i in range(130):
        t=i/129; px=86+t*330;py=307+36*math.sin(t*5.5)+12*t
        points.append((px,py))
    pen.line([(x+1,y+2) for x,y in points],fill='#35453a',width=4)
    pen.line(points,fill='#9da98e',width=2)
    return img.resize((540,260),Image.Resampling.LANCZOS)


def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('directory',type=Path)
    args=cli.parse_args(); args.directory.mkdir(parents=True,exist_ok=True)
    palette=(NAVY,SEA,RUST,OCHRE,CREAM,CELADON,INK,CLAY)
    face=make_face(palette)
    face.save(args.directory/'loom-face.webp',quality=89,method=6)
    render_hero(face).save(args.directory/'loom-hero.webp',quality=91,method=6)
    # Collection thumbnails are individually composed at a wide crop.
    indigo=ImageOps.fit(face.crop((184,FRINGE+323,541,FRINGE+718)).rotate(12,Image.Resampling.BICUBIC),
                        (540,260),method=Image.Resampling.LANCZOS)
    indigo.save(args.directory/'swatch-indigo.webp',quality=88,method=6)
    saffron=make_face((RUST,'#b07447',NAVY,'#c99a62','#ecd5a2','#b7a67e',INK,'#c98556'))
    render_border(saffron).save(args.directory/'swatch-saffron.webp',quality=88,method=6)
    render_bobbins().save(args.directory/'swatch-sage.webp',quality=89,method=6)


if __name__=='__main__':
    main()
