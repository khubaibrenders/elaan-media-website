# the pictures below the story in their own colours, for the full colour version. Same crops as the navy and cream ones; only light and contrast are evened out.  python colour.py
import cv2, os, numpy as np
os.chdir(os.path.dirname(os.path.abspath(__file__))); D = '../dist/img/'; Q = [cv2.IMWRITE_WEBP_QUALITY, 80]
def crop(k, w, h, x=.5, y=.5):
    g = cv2.imread(f'tone/{k}.jpg'); H, W = g.shape[:2]; s = min(W / w, H / h); a, b = int(w * s), int(h * s); u, v = int((W - a) * x), int((H - b) * y); return cv2.resize(g[v:v + b, u:u + a], (w, h), interpolation=cv2.INTER_AREA)
S = [('028', .5, .25), ('066', .56, .5), ('050', .5, .1), ('080', .4, .5), ('102', .56, .5), ('064', .5, .5), ('104', .2, .5), ('026', .1, .5), ('000', .36, .5), ('020', .93, .5), ('062', .8, .5), ('055', .46, .5), ('030', .52, .5), ('074', .6, .5), ('044', .6, .5), ('100', .62, .5)]
m = [crop(k, 200, 283, x, y) for k, x, y in S]; cv2.imwrite(D + 'month-c.webp', np.vstack([np.hstack(m[:8]), np.hstack(m[8:])]), [cv2.IMWRITE_WEBP_QUALITY, 76])
for w in (640, 1280): cv2.imwrite(f'{D}table-{w}-c.webp', crop('056', w, w * 5 // 7, .5, .6), Q)
F = '../../../assets/founders/'
for name, f, eyes in (('masifa', 'masifa-khurram-portrait-01.jpg', (462, 623, 106)), ('ali', 'ali-imran-portrait-01.jpg', (466, 686, 111))):
    x, y, d = eyes; w = d / .252; h = w * 1.25; a, b = int(x - .47 * w), int(y - .345 * h); p = cv2.imread(F + f)[b:b + int(h), a:a + int(w)].astype(np.float32) / 255
    lab = cv2.cvtColor(p, cv2.COLOR_BGR2LAB); L = lab[..., 0] / 100; lo, hi = np.percentile(L, (.5, 99.5)); g = np.clip((L - lo) / (hi - lo), 0, 1); u, v = .5, 2.
    for _ in range(30):
        k = (u + v) / 2
        if (g ** k).mean() > .56: u = k
        else: v = k
    white = L > np.percentile(L, 88); lab[..., 1:] = .9 * (lab[..., 1:] - .45 * np.median(lab[white][:, 1:], axis=0))      # half of the yellow café light taken out, the same rule for both
    lab[..., 0] = 100 * (.35 * L + .65 * g ** k); p = np.clip(cv2.cvtColor(lab, cv2.COLOR_LAB2BGR) * 255, 0, 255).astype(np.uint8)
    for W in (720, 420): cv2.imwrite(f'{D}{name}-{W}-c.webp', cv2.resize(p, (W, W * 5 // 4), interpolation=cv2.INTER_AREA if W < w else cv2.INTER_CUBIC), Q)
r = [cv2.resize(cv2.imread(D + f), (400, 500 if 'table' not in f else 286)) for f in ('masifa-720-c.webp', 'masifa-720.webp', 'ali-720-c.webp', 'ali-720.webp')]; cv2.imwrite(os.environ['OUT'], np.hstack(r + [cv2.copyMakeBorder(cv2.resize(cv2.imread(D + 'table-1280-c.webp'), (600, 429)), 0, 71, 0, 0, cv2.BORDER_CONSTANT)]))
