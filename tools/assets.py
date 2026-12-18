# Builds img/ (4K + 1920 webp stills, phone 9:16 crops, product crops) and film/ (frame atlases) from the approved assets.
# Run from the repo root: python tools/assets.py   (PIL + cv2; no ffmpeg)
import cv2, sys
import numpy as np
from PIL import Image, ImageFilter
from concurrent.futures import ProcessPoolExecutor
A = 'C:/Users/uriya/fb-reels/wa/sites/chocolate/assets/'
FOCAL = {'c1': .50, 'c2': .50, 'c3': .55}   # phone focal x per hold (brief)
CLIPS = {'k1': ('c1', 'c2'), 'k2': ('c2', 'c3')}
C = 9 / 16 * 9 / 16                          # a 9:16 crop of a 16:9 frame, as a share of its width
# phones (round 2): a wide band, x 5%..95% of the frame at full height (1.6:1), so the whole subject reads:
# the full ribbon, both halves of the bar, the open box. The page tone fills above and below at runtime.
BAND = (.05, .95)
def band(im):
    S, H = im.size
    return im.crop((round(BAND[0] * S), 0, round(BAND[1] * S), H))
# product card crops from the 4K stills: (still, centre x, centre y, width share); 4:5 portrait, native pixels
CARDS = {
    'b1': ('c2', .43, .52, .30), 'b2': ('c2', .62, .50, .30), 'b3': ('c3', .40, .58, .26),
    'b4': ('c3', .66, .40, .24), 'b5': ('c1', .50, .45, .30), 'b6': ('c3', .86, .73, .16),
}

def crop916(im, fx):
    S, H = im.size; cw = round(C * S); x0 = max(0, min(S - cw, round(fx * S - cw / 2)))
    return im.crop((x0, 0, x0 + cw, H))

def still(n):
    im = Image.open(A + n + '.png').convert('RGB')
    assert im.size == (3840, 2160), im.size
    im.save(f'img/{n}-3840.webp', quality=88, method=6)
    im.resize((1920, 1080), Image.LANCZOS).save(f'img/{n}-1920.webp', quality=86, method=6)
    m = band(im)  # 3456 x 2160
    m.resize((1728, 1080), Image.LANCZOS).save(f'img/{n}-m1728.webp', quality=86, method=6)
    m.resize((1080, 675), Image.LANCZOS).save(f'img/{n}-m1080.webp', quality=84, method=6)
    if n == 'c3':
        im.resize((1200, 675), Image.LANCZOS).crop((0, 22, 1200, 652)).save('img/og.jpg', quality=86)
    return n

B = 'C:/Users/uriya/fb-reels/wa/sites/chocolate/assets/bars/'
def bar(k):  # the six dedicated bar shots (2480 x 3312, 3:4)
    im = Image.open(B + k + '.png').convert('RGB')
    im.save(f'img/{k}.webp', quality=86, method=6)
    im.resize((1240, 1656), Image.LANCZOS).save(f'img/{k}-1240.webp', quality=86, method=6)
    im.resize((620, 828), Image.LANCZOS).save(f'img/{k}-620.webp', quality=84, method=6)
    return k, im.size

def card(k):
    n, cx, cy, ws = CARDS[k]
    im = Image.open(A + n + '.png').convert('RGB'); S, H = im.size
    w = round(ws * S); h = round(w * 5 / 4); h = min(h, H); w = round(h * 4 / 5)
    x0 = max(0, min(S - w, round(cx * S - w / 2))); y0 = max(0, min(H - h, round(cy * H - h / 2)))
    c = im.crop((x0, y0, x0 + w, y0 + h))
    c.resize((min(w, 1200), round(min(w, 1200) * 5 / 4)), Image.LANCZOS).save(f'img/{k}.webp', quality=86, method=6)
    c.resize((560, 700), Image.LANCZOS).save(f'img/{k}-560.webp', quality=84, method=6)
    return k, w, h

PER, COLS = 8, 4
def save_atlas(frames, path, q):
    w, h = frames[0].size; rows = (len(frames) + COLS - 1) // COLS
    at = Image.new('RGB', (w * COLS, h * rows))
    for j, fr in enumerate(frames): at.paste(fr, ((j % COLS) * w, (j // COLS) * h))
    at.save(path, quality=q, method=4)

def clip(k):
    cap = cv2.VideoCapture(A + k + '.mp4'); n = int(cap.get(7)); a, b = FOCAL[CLIPS[k][0]], FOCAL[CLIPS[k][1]]
    D, M = [], []; i = 0
    while True:
        ok, fr = cap.read()
        if not ok: break
        im = Image.fromarray(cv2.cvtColor(fr, cv2.COLOR_BGR2RGB))
        t = i / max(1, n - 1); t = t * t * (3 - 2 * t); i += 1
        D.append(im.filter(ImageFilter.UnsharpMask(1.2, 40, 2)))
        M.append(band(im).resize((1080, 675), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1, 40, 2)))  # 1080 x 675
    for x in range(0, i, PER):
        save_atlas(D[x:x + PER], f'film/d/{k}_a{x // PER:02d}.webp', 84)
        save_atlas(M[x:x + PER], f'film/m/{k}_a{x // PER:02d}.webp', 82)
    return k, i, M[0].size

if __name__ == '__main__':
    with ProcessPoolExecutor(6) as ex:
        print(list(ex.map(still, ['c1', 'c2', 'c3'])))
        print(list(ex.map(bar, ['b1', 'b2', 'b3', 'b4', 'b5', 'b6'])))
        print(list(ex.map(clip, ['k1', 'k2'])))
