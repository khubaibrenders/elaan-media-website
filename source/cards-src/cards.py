# the drawn cards in the sizes the story uses.  bun render.ts <temp>, then python cards.py <temp>
import cv2, glob, os, sys, numpy as np
T = os.path.abspath(sys.argv[1]); os.chdir(os.path.dirname(os.path.abspath(__file__))); C = [cv2.imread(f) for f in sorted(glob.glob(T + '/[0-9][0-9].png'))]; n = [0, 0]
for i, g in enumerate(C):
    for j, (x, w, h, q) in enumerate((('', 600, 849, 78), ('-s', 256, 362, 72))): f = f'../dist/cards/{i+1:02d}{x}.webp'; cv2.imwrite(f, cv2.resize(g, (w, h), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, q]); n[j] += os.path.getsize(f) // 1024
print('KB large, small', n); r = [cv2.resize(g, (225, 318), interpolation=cv2.INTER_AREA) for g in C]; cv2.imwrite(T + '/sheet.jpg', np.vstack([np.hstack(r[:8]), np.hstack(r[8:])]))
