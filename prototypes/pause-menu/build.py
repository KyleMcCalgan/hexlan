"""Puts page.html, the fonts, sounds and pictures into one file: python prototypes/pause-menu/build.py"""
import base64, json
from pathlib import Path
HERE = Path(__file__).resolve().parent; ROOT = HERE.parent.parent
b64 = lambda p: base64.b64encode(p.read_bytes()).decode()
fonts = ''.join(f"@font-face{{font-family:'{n}';font-weight:{w};src:url(data:font/woff2;base64,{b64(ROOT / 'src/ui/theme/fonts' / f)})}}\n"
    for n, w, f in [('Bagel Fat One', '400', 'bagel-fat-one-latin-400-normal.woff2'), ('Nunito', '200 1000', 'nunito-latin-wght-normal.woff2')])
sounds = {p.stem: b64(p) for p in sorted((HERE / 'sounds').glob('*.mp3'))}
sounds |= {'now-' + n: b64(ROOT / f'public/sounds/{n}.mp3') for n in ('turn', 'award', 'win')}
data = {'sounds': sounds, 'shots': {p.stem: 'data:image/webp;base64,' + b64(p) for p in sorted((HERE / 'pictures').glob('*.webp'))}}
html = (HERE / 'page.html').read_text(encoding='utf-8').replace('/*FONTS*/', fonts).replace('/*DATA*/{}', json.dumps(data))
(HERE / 'index.html').write_text(html, encoding='utf-8', newline='\n')
print(len(html) // 1024, 'KB')
