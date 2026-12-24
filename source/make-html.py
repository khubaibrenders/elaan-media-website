# writes dist/index.html: styles, words and the outline of the É are in the page itself, so it shows something at once.  python make-html.py <version>
import os, re, sys, gzip
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
os.chdir(os.path.dirname(os.path.abspath(__file__)))
v = sys.argv[1]
rd = lambda p: open(p, encoding='utf-8').read()
f = TTFont('dist/fonts/instrument-serif.woff2'); g = f.getGlyphSet(); p = SVGPathPen(g, ntos=lambda x: f'{x:g}'); g[f.getBestCmap()[ord('E')]].draw(p)
MARK = f'<path transform="scale(.1 -.1)" d="{p.getCommands()}"/><path class="acc" d="M19.03 -77.9L29.9 -95.9L42.9 -93.9L26.03 -77.9Z"/>'
svg = lambda c: f'<svg class="{c}" viewBox="0 -70.9 45.3 70.9">{MARK}</svg>'
screens = re.search(r'\[([\d.]+), END\]\], TALL', rd('src/compose.js'))[1]
css = re.sub(r'/\*.*?\*/|\n\s*', '', rd('src/story.css') + rd('src/site.css').replace('{{screens}}', screens).replace('{{screens2}}', re.search(r'TALL = .*?\[([\d.]+), END\]\];', rd('src/compose.js'))[1]), flags=re.S)
html = rd('src/index.src.html').replace('{{css}}', css).replace('{{v}}', v)
html = re.sub(r'\{\{mark (.*?)\}\}', lambda m: svg(m[1]), html)
FLY = [int(n) + 1 for n in re.search(r'FLY = \[([\d, ]+)\]', rd('src/page.js'))[1].split(',')]      # only the pictures the opening shows
pre = ''.join(f'<link rel="preload" as="image" fetchpriority="low" href="cards/{i:02d}{x}.webp" media="{m}">' for x, m in (('-s', '(pointer: coarse), (max-width: 640px)'), ('', '(not (pointer: coarse)) and (min-width: 640.02px)')) for i in FLY)
html = html.replace('{{pictures}}', pre)
missing = {c for c in re.sub(r'<(style|script|svg).*?</\1>|<[^>]*>', '', html, flags=re.S) if ord(c) > 32 and ord(c) not in f.getBestCmap()}
open('dist/index.html', 'w', encoding='utf-8', newline='').write(html)
print('index.html', len(html.encode()) // 1024, 'KB, packed', len(gzip.compress(html.encode())) // 1024, 'KB', '| letters missing from the fonts:', missing or 'none')
