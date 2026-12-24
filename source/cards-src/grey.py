# photos/ → grey/: same tonal range for every photo, in greys (the site turns grey into navy and cream).  python grey.py
import cv2, glob, os, numpy as np
os.chdir(os.path.dirname(os.path.abspath(__file__))); os.makedirs('grey', exist_ok=True)
MEAN = {'036': .2, '042': .17, '066': .36, '064': .38, '030': .66, '026': .7, '080': .74, '104': .74, '028': .52, '000': .46, '020': .46, '102': .36}
for f in sorted(glob.glob('photos/*.jpg')):
    k = os.path.basename(f)[:3]; g = cv2.cvtColor(cv2.imread(f), cv2.COLOR_BGR2GRAY).astype(np.float32); lo, hi = np.percentile(g, (.6, 99.97 if k in ('036', '042') else 99.4)); g = np.clip((g - lo) / (hi - lo), 0, 1)
    a, b = .3, 3.
    for _ in range(30):
        m = (a + b) / 2
        if (g ** m).mean() > MEAN.get(k, .48): a = m
        else: b = m
    g = g ** m; g = g if k == '042' else .8 * g + .2 * (g * g * (3 - 2 * g)); g = cv2.resize(g, None, fx=1.5, fy=1.5, interpolation=cv2.INTER_LANCZOS4) if g.shape[0] < 1000 else g; g = g + .35 * (g - cv2.GaussianBlur(g, (0, 0), 1.4)); cv2.imwrite(f'grey/{k}.jpg', np.clip(g * 255, 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 93])
