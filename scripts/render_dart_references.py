"""Draw the canonical top-corner reference diagrams (development only, Pillow)."""
from math import sqrt
from pathlib import Path
from random import Random

from PIL import Image, ImageDraw, ImageFilter


SIZE = (660, 460)
SCALE = 2
OUTPUT = Path(__file__).resolve().parents[1] / "web/assets/paper-dart"
STATES = ("one_corner", "both_corners", "unclear", "later_stage")


def draw_reference(state):
    # Draw at twice the target resolution to keep diagonal folds and pencil lines smooth.
    width, height = SIZE
    size = (width * SCALE, height * SCALE)
    rng = Random(231)
    desk = Image.new("RGB", (width, height))
    desk.putdata([
        tuple(channel + delta for channel in (50, 77, 77))
        for delta in (rng.randint(-2, 2) for _ in range(width * height))
    ])
    image = desk.resize(size, Image.Resampling.BILINEAR).convert("RGBA")
    draw = ImageDraw.Draw(image)

    def pts(coords):
        return [(round(x*SCALE),round(y*SCALE)) for x,y in coords]

    def line(coords, color, thickness, pen=draw):
        pen.line(pts(coords), fill=color, width=round(thickness*SCALE), joint="curve")

    for x in range(-30, width+35, 34):
        line([(x,0),(x,height)], "#385555", .55)
    for y in range(-10, height+35, 34):
        line([(0,y),(width,y)], "#385555", .55)

    top, bottom = 35, 425
    # A4 width is length / sqrt(2). Triangle legs span half the width.
    mid, left, right = 330, 192, 468
    half_width = mid - left
    # Folding the sloping edges a second time bisects the first 45-degree
    # angle at the nose. The resulting outline has 22.5-degree sides.
    later = state == "later_stage"
    shoulder = top + round(half_width * (1 + sqrt(2) if later else 1))
    flap_end = top + round(half_width * (sqrt(2) if later else 1))
    tip, left_hip, right_hip = (mid,top), (left,shoulder), (right,shoulder)
    silhouette = [tip, (right,top) if state=="one_corner" else right_hip,
                  (right,bottom), (left,bottom), left_hip]
    shadow = Image.new("RGBA",size)
    ImageDraw.Draw(shadow).polygon(pts([(x+3,y+5) for x,y in silhouette]), fill=(10,28,26,150))
    image = Image.alpha_composite(image, shadow.filter(ImageFilter.GaussianBlur(5*SCALE)))
    draw = ImageDraw.Draw(image)
    draw.polygon(pts(silhouette), fill="#f5f1df", outline="#ded7bd", width=2*SCALE)
    for x in range(left+8,right-7,13):
        slope = (shoulder - top) / half_width
        start = top + round(abs(mid - x) * slope)
        if state == "one_corner" and x > mid:
            start = top
        line([(x,start+4),(x,bottom-3)], "#f3efdf", .5,draw)
    line([(mid,top),(mid,bottom-2)], "#464d45",2.8,draw)
    for side, tint in [(left_hip,"#d4dfd6"), (right_hip,"#e2e7d8")]:
        if side==right_hip and state=="one_corner":
            continue
        fold = [tip,side,(mid,flap_end)]
        draw.polygon(pts(fold),fill=tint)
        line([tip,side,(mid,flap_end)], "#868f7e",1.7,draw)
        line([(mid,flap_end),(mid,top+2)], "#646d60",2,draw)
    if state=="unclear":
        # A palm and four fingers cover the right half of the corner checkpoint.
        hand=Image.new("RGBA",size)
        ink=ImageDraw.Draw(hand)
        skin="#b98569"
        fingers=[(319,17,521,79),(319,66,528,121),
                 (324,111,528,167),(341,152,536,207)]
        for x1,y1,x2,y2 in fingers:
            ink.rounded_rectangle((x1*SCALE,y1*SCALE,x2*SCALE,y2*SCALE), radius=22*SCALE,
                                  fill=skin,outline="#8c624e",width=SCALE)
        ink.rounded_rectangle((424*SCALE,21*SCALE,610*SCALE,211*SCALE),radius=48*SCALE,
                              fill=skin)
        ink.polygon(pts([(520,50),(660,61),(660,181),(526,201)]),fill=skin)
        ink.polygon(pts([(578,49),(660,53),(660,193),(566,205)]),fill="#a04e38")
        ink.line(pts([(580,53),(568,202)]),fill="#dca98b",width=4*SCALE)
        for x,y in [(330,35),(330,82),(336,126),(352,168)]:
            ink.rounded_rectangle((x*SCALE,y*SCALE,(x+20)*SCALE,(y+15)*SCALE),
                                  radius=6*SCALE,fill="#ce9d83")
        drop=Image.new("RGBA",size,(24,31,27,0))
        drop.putalpha(hand.getchannel("A").point(lambda a:a//3))
        shadow=Image.new("RGBA",size)
        shadow.paste(drop,(4*SCALE,4*SCALE))
        image=Image.alpha_composite(image,shadow.filter(ImageFilter.GaussianBlur(4*SCALE)))
        image=Image.alpha_composite(image,hand)
    return image.convert("RGB").resize(SIZE,Image.Resampling.LANCZOS)


if __name__ == "__main__":
    OUTPUT.mkdir(parents=True,exist_ok=True)
    for state in STATES:
        draw_reference(state).save(OUTPUT / (state + ".png"), optimize=True)
