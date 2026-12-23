# 連番から README 用の GIF を作る（Pillow）。使い方: python3 scripts/gif.py
import glob, os
from PIL import Image
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../docs/images/')
fs = sorted(glob.glob(D + '_frames/*.png')); ts = [int(os.path.basename(f)[:-4]) for f in fs]
keep, last = [], -999
for f, t in zip(fs, ts):
    if t - last >= 190: keep.append((f, t)); last = t
S = (720, 428)
ims = [Image.open(f).convert('RGB').resize(S, Image.BOX) for f, _ in keep]
pal = Image.new('RGB', (S[0], S[1] * 5))
for i in range(5): pal.paste(ims[min(len(ims) - 1, len(ims) * i // 5 + 3)], (0, S[1] * i))
pal = pal.quantize(80, method=Image.Quantize.MAXCOVERAGE)
out = [m.quantize(palette=pal, dither=Image.Dither.NONE) for m in ims]
dur = [min(400, b[1] - a[1]) for a, b in zip(keep, keep[1:])] + [2200]
out[0].save(D + 'demo.gif', save_all=True, append_images=out[1:], duration=dur, loop=0)
print('demo.gif', len(out), 'コマ', round(os.path.getsize(D + 'demo.gif') / 1e6, 2), 'MB', sum(dur) / 1000, '秒')
