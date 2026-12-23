"""Download the campus PBR scans (CC0) from Poly Haven: python fetch_polyhaven.py <outDir> [4k|2k]

Writes <outDir>/<set>/<channel>.jpg and sources.json with, per set: the scan's real size in metres and a linear
colour gain that maps its mean onto the campus palette, so new scans do not change the look of the buildings.
"""
import io, json, os, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image

API = 'https://api.polyhaven.com'; HDR = {'User-Agent': 'campus-texture-fetch/1.0'}
SETS = {  # set: (asset, palette mean or None = keep the scan's own colour, bump relief in metres)
    'brick': ('brick_wall_10', '#664031', .008), 'sandstone': ('sandstone_blocks_08', '#d8cfba', .01), 'plaster': ('beige_wall_001', '#d0c5ae', .002),
    'concrete': ('concrete_wall_001', '#c9c5bc', .004), 'slate': ('roof_slates_02', '#8a8d8f', .012), 'paving': ('concrete_pavement_02', '#968f83', .006),
    'pavers': ('concrete_tiles_02', '#a8a396', .008), 'lawn': ('grass_ground', '#6b8042', .02), 'gravel': ('gravel_floor_02', '#b3a893', .015),
    'asphalt': ('clean_asphalt', '#4c4e52', .006), 'bark': ('bark_brown_02', '#6b5a48', .02), 'oak': ('oak_veneer_01', '#a37a4e', .001),
    'deck': ('hinoki_planks', '#94704c', .004), 'fabric': ('cotton_jersey', '#ebebe8', .0006), 'metal': ('metal_plate_02', '#c4c8cc', .001)}
CH = {'color': ('Diffuse', 'diffuse', 'col_1', 'col1', 'coll1'), 'normal': ('nor_gl',), 'rough': ('Rough', 'rough'), 'ao': ('AO', 'ao'), 'height': ('Displacement', 'displacement', 'disp')}
get = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers=HDR), timeout=120).read()
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)


def one(name, out, res):
    asset, mean, relief = SETS[name]; files = json.loads(get(f'{API}/files/{asset}')); info = json.loads(get(f'{API}/info/{asset}')); d = os.path.join(out, name); os.makedirs(d, exist_ok=True); have = {}
    for ch, keys in CH.items():
        k = next((k for k in keys if k in files), None)
        if not k: print(name, 'has no', ch); continue
        r = files[k].get(res) or files[k]['2k']; f = r.get('jpg') or r['png']; ext = 'jpg' if 'jpg' in r else 'png'; p = os.path.join(d, f'{ch}.{ext}')
        if not os.path.exists(p) or os.path.getsize(p) != f['size']: open(p, 'wb').write(get(f['url']))
        have[ch] = f'{ch}.{ext}'
    gain = [1, 1, 1]
    if mean:
        im = np.asarray(Image.open(os.path.join(d, have['color'])).convert('RGB').resize((256, 256), Image.BOX)) / 255.; tgt = lin(np.array([int(mean[i:i + 2], 16) for i in (1, 3, 5)]) / 255.); gain = [round(float(g), 3) for g in tgt / lin(im).reshape(-1, 3).mean(0)]
    return name, {'asset': asset, 'url': f'https://polyhaven.com/a/{asset}', 'authors': list(info.get('authors', {})), 'metres': [round(x / 1000, 3) for x in info['dimensions'][:2]], 'gain': gain, 'relief': relief, 'res': res, 'files': have}


if __name__ == '__main__':
    out, res = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else '4k'); os.makedirs(out, exist_ok=True)
    with ThreadPoolExecutor(5) as ex: man = dict(ex.map(lambda n: one(n, out, res), SETS))
    json.dump(man, open(os.path.join(out, 'sources.json'), 'w'), indent=1)
    for n, m in man.items(): print(n, m['asset'], m['metres'], m['gain'], list(m['files']))
