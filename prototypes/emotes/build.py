"""Puts page.html, the fonts, sounds and pictures into one file: python prototypes/emotes/build.py"""
import base64, json, re
from pathlib import Path
HERE = Path(__file__).resolve().parent; ROOT = HERE.parent.parent
b64 = lambda p: base64.b64encode(p.read_bytes()).decode()
fonts = ''.join(f"@font-face{{font-family:'{n}';font-weight:{w};src:url(data:font/woff2;base64,{b64(ROOT / 'src/ui/theme/fonts' / f)})}}\n"
    for n, w, f in [('Bagel Fat One', '400', 'bagel-fat-one-latin-400-normal.woff2'), ('Nunito', '200 1000', 'nunito-latin-wght-normal.woff2')])
text = (ROOT / 'src/i18n/badges-en.ts').read_text(encoding='utf-8')
ids = re.findall(r"^  '([a-z-]+)\.name':", text, re.M)
name = lambda i: re.search(rf"^  '{i}\.name': (['\"])(.*)\1,", text, re.M)[2]
pic = lambda p: 'data:image/webp;base64,' + b64(p)
P = HERE / 'pictures'
data = {
    'sounds': {p.stem: b64(p) for p in sorted((HERE / 'sounds').glob('*.mp3'))},
    'shots': {p.stem: pic(p) for p in sorted((P / 'screens').glob('*.webp'))},
    'badges': {i: [pic(P / 'badges' / f'{i}.webp'), pic(P / 'badges' / f'{i}-small.webp'), name(i)] for i in ids},
    'hot': json.loads((P / 'hot.json').read_text()),
}
html = (HERE / 'page.html').read_text(encoding='utf-8').replace('/*FONTS*/', fonts).replace('/*DATA*/{}', json.dumps(data))
(HERE / 'index.html').write_text(html, encoding='utf-8', newline='\n')
print(len(ids), 'badges,', len(html) // 1024, 'KB')
