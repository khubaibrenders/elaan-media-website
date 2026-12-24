# the founders' portraits: same crop, same tonal range, navy and cream. Nothing in the pictures is changed.  python portraits.py
import cv2, os, numpy as np
os.chdir(os.path.dirname(os.path.abspath(__file__))); F, D = '../../../assets/founders/', '../dist/img/'; navy, light = np.array([0x44, 0x1F, 0x0B]), np.array([0xE2, 0xEF, 0xF6])
for name, f, eyes in (('masifa', 'masifa-khurram-portrait-01.jpg', (462, 623, 106)), ('ali', 'ali-imran-portrait-01.jpg', (466, 686, 111))):
    x, y, d = eyes; w = d / .235; h = w * 1.25; a, b = int(x - .47 * w), int(y - .36 * h); g = cv2.cvtColor(cv2.imread(F + f), cv2.COLOR_BGR2GRAY)[b:b + int(h), a:a + int(w)].astype(np.float32); lo, hi = np.percentile(g, (.5, 99.5)); g = np.clip((g - lo) / (hi - lo), 0, 1); u, v = .3, 3.
    for _ in range(30):
        m = (u + v) / 2
        if (g ** m).mean() > .5: u = m
        else: v = m
    g = g ** m
    for W in (720, 420): t = cv2.resize(g, (W, W * 5 // 4), interpolation=cv2.INTER_AREA if W < w else cv2.INTER_CUBIC); cv2.imwrite(f'{D}{name}-{W}.webp', np.clip(navy + np.clip(t, 0, 1)[..., None] * (light - navy), 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 82])
    print(name, a, b, int(w), int(h), round(float(m), 2))
