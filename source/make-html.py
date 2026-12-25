# writes dist/index.html: styles, words and the outline of the É are in the page itself, so it shows something at once.  python make-html.py <version>
import os, re, sys, gzip
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
os.chdir(os.path.dirname(os.path.abspath(__file__)))
v = sys.argv[1]
rd = lambda p: open(p, encoding='utf-8').read()
import json
J = json.load(open('src/logo.json')); f = TTFont('dist/fonts/elaan-display-swing.woff2'); f2 = TTFont('dist/fonts/inter-tight.woff2')
x, y, w, h = J['symbol']['box']; BOX = f'{x:.0f} {y:.0f} {w:.0f} {h:.0f}'
LOGO = '<g id="lb">' + ''.join(f'<path data-n="{n}" d="{d}"/>' for n, d in J['logo'].items() if n != 'accent') + f'</g><path id="la" data-n="accent" d="{J["logo"]["accent"]}"/>'; SYM = f'<path d="{J["symbol"]["parts"]["e"]}"/><path class="acc" d="{J["symbol"]["parts"]["accent"]}"/>'
DEFS = f'<svg width="0" height="0" style="position:absolute" aria-hidden="true"><symbol id="logo" viewBox="0 0 853.4 1068">{LOGO}</symbol></svg>'
full = lambda c: f'<svg class="{c}" viewBox="0 0 853.4 1068" aria-hidden="true"><use href="#logo"/></svg>'
import urllib.parse
ICON = 'data:image/svg+xml,' + urllib.parse.quote(open('src/favicon.svg').read(), safe="/:=' ()-,.").replace('"', "'")
screens = re.search(r'SCREENS = ([\d.]+);', rd('src/compose.js'))[1]
css = re.sub(r'/\*.*?\*/|\n\s*', '', rd('src/story.css') + rd('src/site.css').replace('{{screens}}', screens).replace('{{screens2}}', screens), flags=re.S)
html = rd('src/index.src.html').replace('{{css}}', css).replace('{{v}}', v)
html = re.sub(r'\{\{logo (.*?)\}\}', lambda m: full(m[1]), html).replace('{{defs}}', DEFS).replace('{{icon}}', ICON)
FLY = [int(n) + 1 for n in re.search(r'FLY = \[([\d, ]+)\]', rd('src/page.js'))[1].split(',')]      # only the pictures the opening shows
pre = ''.join(f'<link rel="preload" as="image" fetchpriority="low" href="cards/{i:02d}{x}.webp" media="{m}">' for x, m in (('-s', '(pointer: coarse), (max-width: 640px)'), ('', '(not (pointer: coarse)) and (min-width: 640.02px)')) for i in FLY)
html = html.replace('{{pictures}}', pre)
missing = {c for c in re.sub(r'<(style|script|svg).*?</\1>|<[^>]*>', '', html, flags=re.S) if ord(c) > 32 and ord(c) not in f.getBestCmap() and ord(c) not in f2.getBestCmap()}
open('dist/index.html', 'w', encoding='utf-8', newline='').write(html)
print('index.html', len(html.encode()) // 1024, 'KB, packed', len(gzip.compress(html.encode())) // 1024, 'KB', '| letters missing from the fonts:', missing or 'none')
