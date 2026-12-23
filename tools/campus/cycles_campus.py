"""Cycles path tracing for the campus (run with `python cycles_campus.py ...` where `pip install bpy` is available).

  ao      <export> <out.png>                         bake sky occlusion of the whole ground plan (used live by the game)
  render  <export> <textures> <out.jpg> <view> [WxH] [spp]   path-traced beauty shot, 4K scans from fetch_polyhaven.py
"""
import bpy, json, math, os, sys
import numpy as np
from mathutils import Matrix, Vector

C = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))      # three.js Y-up -> Blender Z-up
P = lambda x, y, z: Vector((x, -z, y))
VIEWS = {  # camera position, target (game coordinates), focal length in mm, sun elevation in degrees
    'clocktower': ((38, 13, 44), (64, 25, 82), 21, 28), 'cloister': ((91, 2.2, 68), (108, 4.4, 91), 22, 40),
    'biergarten': ((90, 2.6, 33), (112, 2.6, 13), 28, 30), 'park': ((74, 2.9, 195), (90, .9, 214), 26, 28),
    'brick': ((8, 6, -146), (-16, 14, -108), 24, 38), 'aerial': ((-5, 85, 185), (82, 4, 72), 32, 28)}
EXPOSE = {'brick': 1.0, 'biergarten': .75, 'park': .45}    # photographer's exposure per view (stops)
SUN_AZ = -140.0      # raking afternoon sun, same azimuth as in the game


def load(folder):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(folder, 'scene.glb'))
    inst = json.load(open(os.path.join(folder, 'instances.json')))
    col = bpy.context.scene.collection
    protos = {o.name.split('.')[0]: o for o in list(bpy.data.objects) if o.name.startswith('INST')}
    Ci = C.inverted()
    for i, d in enumerate(inst):
        src = protos.get(f'INST{i}')
        if src is None: continue
        M = np.array(d['M'], dtype=float).reshape(-1, 4, 4).transpose(0, 2, 1)
        for k in range(d['n']):
            o = bpy.data.objects.new(f'i{i}', src.data)
            o.matrix_world = C @ Matrix(M[k].tolist()) @ Ci
            if d['C']: o.color = (*d['C'][k * 3:k * 3 + 3], 1)
            col.objects.link(o)
        bpy.data.objects.remove(src)
    print('objects', len(bpy.data.objects), flush=True)


def cycles(spp, denoise=True):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; c = s.cycles
    c.device = 'CPU'; c.samples = spp; c.use_adaptive_sampling = True; c.adaptive_threshold = .02
    c.use_denoising = denoise; c.max_bounces = 8; c.diffuse_bounces = 4; c.glossy_bounces = 4; c.transmission_bounces = 6; c.transparent_max_bounces = 16
    c.caustics_reflective = c.caustics_refractive = False; c.sample_clamp_indirect = 8
    s.render.use_persistent_data = False
    return s


def bake_ao(folder, out):
    load(folder); s = cycles(48, False)
    x0, z0, w, h, ppm = -170, -223, 340, 446, 3
    me = bpy.data.meshes.new('plan')
    me.from_pydata([P(x0, .13, z0), P(x0, .13, z0 + h), P(x0 + w, .13, z0 + h), P(x0 + w, .13, z0)], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new(); [setattr(uv.data[i], 'uv', t) for i, t in enumerate([(0, 1), (0, 0), (1, 0), (1, 1)])]
    ob = bpy.data.objects.new('plan', me); s.collection.objects.link(ob)
    img = bpy.data.images.new('ao', w * ppm, h * ppm, alpha=False); img.colorspace_settings.name = 'Non-Color'
    m = bpy.data.materials.new('bake'); m.use_nodes = True; n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = img; m.node_tree.nodes.active = n; me.materials.append(m)
    s.world = bpy.data.worlds.new('w'); s.world.light_settings.distance = 22
    bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    bpy.ops.object.bake(type='AO', margin=0)
    img.filepath_raw = out; img.file_format = 'PNG'; img.save()


def pbr_nodes(m, tex, info):
    """Base colour (sRGB) x tint -> BSDF; roughness (non-colour); normal map (GL) -> bump (height) -> BSDF normal."""
    t = m.node_tree; N, Lk = t.nodes, t.links; b = next(n for n in N if n.type == 'BSDF_PRINCIPLED')
    f = b.inputs; tint = tuple(a * b for a, b in zip(f['Base Color'].default_value, (*info['gain'], 1)))
    for l in list(f['Base Color'].links): t.links.remove(l)
    uv = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1 / info['metres'][0], 1 / info['metres'][1], 1); Lk.new(uv.outputs['UV'], mp.inputs[0])
    def img(ch, srgb=False):
        path = os.path.join(tex, m['pbr'], info['files'][ch]); n = N.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(path, check_existing=True)
        n.image.colorspace_settings.name = 'sRGB' if srgb else 'Non-Color'; Lk.new(mp.outputs[0], n.inputs[0]); return n
    c = img('color', True); mul = N.new('ShaderNodeMix'); mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'; mul.inputs[0].default_value = 1
    Lk.new(c.outputs[0], mul.inputs[6]); mul.inputs[7].default_value = tint; out = mul.outputs[2]
    if m.get('vcol'):
        a = N.new('ShaderNodeVertexColor'); m2 = N.new('ShaderNodeMix'); m2.data_type = 'RGBA'; m2.blend_type = 'MULTIPLY'; m2.inputs[0].default_value = 1; Lk.new(out, m2.inputs[6]); Lk.new(a.outputs[0], m2.inputs[7]); out = m2.outputs[2]
    if m['pbr'] == 'metal': f['Base Color'].default_value = tuple(a / b * .75 for a, b in zip(tint, (*info['gain'], 1)))   # bare metal: no paint colour, only wear in roughness and relief
    else: Lk.new(out, f['Base Color'])
    Lk.new(img('rough').outputs[0], f['Roughness'])
    nm = N.new('ShaderNodeNormalMap'); Lk.new(img('normal').outputs[0], nm.inputs['Color']); nrm = nm.outputs[0]
    if 'height' in info['files']:
        bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .35; bp.inputs['Distance'].default_value = info.get('relief', .01); Lk.new(img('height').outputs[0], bp.inputs['Height']); Lk.new(nrm, bp.inputs['Normal']); nrm = bp.outputs[0]
    Lk.new(nrm, f['Normal']); return b


def materials(tex):
    man = json.load(open(os.path.join(tex, 'sources.json')))
    for m in bpy.data.materials:
        if not m.use_nodes: continue
        b = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if b is None: continue
        N, Lk, f = m.node_tree.nodes, m.node_tree.links, b.inputs; kind, set_ = m.get('kind', ''), m.get('pbr', '')
        if set_ in man: pbr_nodes(m, tex, man[set_])
        # per-instance tint (leaves, petals, paint, cloth)
        if m.get('inst'):
            oi = N.new('ShaderNodeObjectInfo'); mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1
            src = f['Base Color'].links[0].from_socket if f['Base Color'].links else None
            if src: Lk.new(src, mx.inputs[6])
            else: mx.inputs[6].default_value = f['Base Color'].default_value
            vm = N.new('ShaderNodeVectorMath'); vm.operation = 'SCALE'; vm.inputs[3].default_value = m.get('leaf') or 1   # leaf albedo: the game adds hemisphere fill instead
            Lk.new(oi.outputs['Color'], vm.inputs[0]); Lk.new(vm.outputs[0], mx.inputs[7]); Lk.new(mx.outputs[2], f['Base Color'])
        if kind == 'glass': f['Transmission Weight'].default_value = 1; f['Alpha'].default_value = 1; f['Roughness'].default_value = .02; f['Base Color'].default_value = (.86, .95, .93, 1); f['Metallic'].default_value = 0; [Lk.remove(l) for l in list(f['Alpha'].links)]
        if kind == 'water':
            f['Base Color'].default_value = (.018, .045, .05, 1); f['Metallic'].default_value = 0; f['Roughness'].default_value = .04; f['IOR'].default_value = 1.333
            tc = N.new('ShaderNodeTexCoord'); nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 1.6; nz.inputs['Detail'].default_value = 5; bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .12; bp.inputs['Distance'].default_value = .08; Lk.new(tc.outputs['Object'], nz.inputs[0]); Lk.new(nz.outputs[0], bp.inputs['Height']); Lk.new(bp.outputs[0], f['Normal'])
        if kind == 'spray': f['Base Color'].default_value = (.9, .95, 1, 1); f['Transmission Weight'].default_value = 0; f['Roughness'].default_value = .5; [Lk.remove(l) for l in list(f['Alpha'].links)]; f['Alpha'].default_value = .4   # aerated water: a white mist, not solid glass
        if kind == 'fabric': f['Sheen Weight'].default_value = .6; f['Sheen Roughness'].default_value = .5; f['Specular IOR Level'].default_value = .2
        if m.get('leaf'): f['Transmission Weight'].default_value = 0; f['Subsurface Weight'].default_value = 0; leaf(m, b)


def leaf(m, b):  # thin-sheet translucency: sunlight glows through the crown
    t = m.node_tree; out = next(n for n in t.nodes if n.type == 'OUTPUT_MATERIAL'); tr = t.nodes.new('ShaderNodeBsdfTranslucent'); mx = t.nodes.new('ShaderNodeMixShader'); al = t.nodes.new('ShaderNodeMixShader'); tp = t.nodes.new('ShaderNodeBsdfTransparent')
    src = b.inputs['Base Color'].links[0].from_socket if b.inputs['Base Color'].links else None
    if src: t.links.new(src, tr.inputs[0])
    ge = t.nodes.new('ShaderNodeNewGeometry')   # the game's bent crown normals turn black on back faces in a path tracer
    for n in (b, tr): t.links.new(ge.outputs['True Normal'], n.inputs['Normal'])
    a = b.inputs['Alpha'].links[0].from_socket if b.inputs['Alpha'].links else None
    [t.links.remove(l) for l in list(b.inputs['Alpha'].links)]; b.inputs['Alpha'].default_value = 1
    mx.inputs[0].default_value = .38; t.links.new(b.outputs[0], mx.inputs[1]); t.links.new(tr.outputs[0], mx.inputs[2])
    if a: t.links.new(a, al.inputs[0])
    else: al.inputs[0].default_value = 1
    t.links.new(tp.outputs[0], al.inputs[1]); t.links.new(mx.outputs[0], al.inputs[2]); t.links.new(al.outputs[0], out.inputs[0])


def daylight(s, elev):
    s.world = bpy.data.worlds.new('sky'); s.world.use_nodes = True; N = s.world.node_tree.nodes; sky = N.new('ShaderNodeTexSky')
    for kind in ('MULTIPLE_SCATTERING', 'NISHITA'):
        try: sky.sky_type = kind; break
        except TypeError: pass
    # three.js azimuth: theta from +z towards +x
    a = math.radians(SUN_AZ); d = P(math.sin(a), 0, math.cos(a))
    sky.sun_disc = False; sky.sun_elevation = math.radians(elev); sky.sun_rotation = math.atan2(d.x, d.y)
    bg = next(n for n in N if n.type == 'BACKGROUND'); bg.inputs[1].default_value = .11; s.world.node_tree.links.new(sky.outputs[0], bg.inputs[0])
    l = bpy.data.lights.new('sun', 'SUN'); l.energy = 4.2; l.angle = math.radians(.53); l.color = (1, .86, .69); o = bpy.data.objects.new('sun', l); s.collection.objects.link(o)
    e = math.radians(elev); v = Vector((d.x * math.cos(e), d.y * math.cos(e), math.sin(e))); o.rotation_euler = v.to_track_quat('Z', 'Y').to_euler()


def render(folder, tex, out, view, size='1920x1080', spp='160'):
    load(folder); materials(tex); pos, tgt, mm, elev = json.loads(os.environ['VIEW']) if 'VIEW' in os.environ else VIEWS[view]; s = cycles(int(spp)); daylight(s, elev)
    cd = bpy.data.cameras.new('cam'); cd.lens = mm; cd.clip_start = .05; cd.clip_end = 4000; cam = bpy.data.objects.new('cam', cd); s.collection.objects.link(cam); s.camera = cam
    cam.location = P(*pos); cam.rotation_euler = (P(*tgt) - P(*pos)).to_track_quat('-Z', 'Y').to_euler()
    s.render.resolution_x, s.render.resolution_y = map(int, size.split('x')); s.render.film_transparent = False
    s.view_settings.view_transform = 'AgX'
    try: s.view_settings.look = 'AgX - Medium High Contrast'
    except TypeError: pass
    s.view_settings.exposure = float(os.environ.get('EXPOSURE', EXPOSE.get(view, .35))); s.render.image_settings.file_format = 'JPEG'; s.render.image_settings.quality = 92; s.render.filepath = os.path.abspath(out)
    bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    cmd, *a = sys.argv[1:]; {'ao': bake_ao, 'render': render}[cmd](*a)
