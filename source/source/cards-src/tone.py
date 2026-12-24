# photos/ → tone/: the colour photos with one tonal range, colours kept. The site turns them into navy and cream itself (version A) or shows them as they are (version B).  python tone.py
import cv2, glob, os, numpy as np
os.chdir(os.path.dirname(os.path.abspath(__file__))); os.makedirs('tone', exist_ok=True)
MEAN = {'036': .24, '066': .38, '064': .38, '030': .68, '026': .72, '080': .76, '104': .76, '028': .54, '000': .5, '020': .48, '102': .38}
for f in sorted(glob.glob('photos/*.jpg')):
    k = os.path.basename(f)[:3]; im = cv2.imread(f); im = cv2.resize(im, None, fx=1.5, fy=1.5, interpolation=cv2.INTER_LANCZOS4) if im.shape[0] < 1000 else im
    lab = cv2.cvtColor(im.astype(np.float32) / 255, cv2.COLOR_BGR2LAB); L = lab[..., 0] / 100; lo, hi = np.percentile(L, (.5, 99.6)); g = np.clip((L - lo) / (hi - lo), 0, 1); a, b = .35, 2.6
    for _ in range(30):
        m = (a + b) / 2
        if (g ** m).mean() > MEAN.get(k, .5): a = m
        else: b = m
    g = g ** m; g = .85 * g + .15 * (g * g * (3 - 2 * g)); g = np.clip(g + .3 * (g - cv2.GaussianBlur(g, (0, 0), 1.4)), 0, 1)
    ratio = np.clip(g / np.maximum(L, .04), .5, 1.6)[..., None]; lab[..., 1:] *= .4 + .6 * ratio; lab[..., 0] = g * 100
    cv2.imwrite(f'tone/{k}.jpg', np.clip(cv2.cvtColor(lab, cv2.COLOR_LAB2BGR) * 255, 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 92])
