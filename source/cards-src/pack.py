# the cards for the story (greys), the four service pictures, the calendar's little pictures and the wide photo (navy and cream)
import cv2, glob, os, sys, numpy as np
T = os.path.abspath(sys.argv[1]); os.chdir(os.path.dirname(os.path.abspath(__file__))); D = '../dist/'; navy, light = np.array([0x44, 0x1F, 0x0B]), np.array([0xE2, 0xEF, 0xF6]); Q = lambda q: [cv2.IMWRITE_WEBP_QUALITY, q]
tint = lambda g: np.clip(navy + (g.astype(np.float32) / 255)[..., None] * (light - navy), 0, 255).astype(np.uint8); size = lambda f: os.path.getsize(f) // 1024; C = [cv2.imread(f, 0) for f in sorted(glob.glob(T + '/[0-9][0-9].png'))]
for i, g in enumerate(C):
    for x, w, h, q in (('', 600, 849, 80), ('-s', 256, 362, 74)): cv2.imwrite(f'{D}cards/{i+1:02d}{x}.webp', cv2.resize(g, (w, h), interpolation=cv2.INTER_AREA), Q(q))
for n, i in enumerate((1, 13, 14, 15)): cv2.imwrite(f'{D}img/aim-{n+1}.webp', tint(C[i]), Q(80))
def crop(k, w, h, x=.5, y=.5): g = cv2.imread(f'grey/{k}.jpg', 0); H, W = g.shape; s = min(W / w, H / h); a, b = int(w * s), int(h * s); u, v = int((W - a) * x), int((H - b) * y); return cv2.resize(g[v:v + b, u:u + a], (w, h), interpolation=cv2.INTER_AREA)
S = [('028', .5, .25), ('066', .56, .5), ('050', .5, .1), ('080', .4, .5), ('042', .92, .5), ('064', .5, .5), ('104', .2, .5), ('026', .1, .5), ('000', .36, .5), ('020', .93, .5), ('062', .8, .5), ('055', .46, .5), ('030', .52, .5), ('074', .6, .5), ('044', .6, .5), ('100', .62, .5)]
m = [crop(k, 200, 283, x, y) for k, x, y in S]; cv2.imwrite(D + 'img/month.webp', tint(np.vstack([np.hstack(m[:8]), np.hstack(m[8:])])), Q(76))
for w in (640, 1280): cv2.imwrite(f'{D}img/table-{w}.webp', tint(crop('056', w, w * 5 // 7, .5, .6)), Q(80))
print('KB: cards', sum(size(f) for f in glob.glob(D + 'cards/??.webp')), 'small', sum(size(f) for f in glob.glob(D + 'cards/*-s.webp')), {os.path.basename(f): size(f) for f in glob.glob(D + 'img/*')}); r = [cv2.resize(tint(g), (240, 340), interpolation=cv2.INTER_AREA) for g in C]; cv2.imwrite(T + '/sheet.jpg', np.vstack([np.hstack(r[:8]), np.hstack(r[8:])]))
