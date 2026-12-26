"""
The collage of materials for the home page. Two steps, same file:

    blender -b --factory-startup -P scripts/home_picture.py -- WORK [samples] [scale]
        renders WORK/full.exr, floor.exr and geometry.json
    python scripts/home_picture.py WORK
        writes web/public/materials.webp, and WORK/preview.png and WORK/paths.json for the outlines

The composition is by Lucía Paz. The render is ours.

Only our own textures (web/public/materials) and what is drawn here. Units: 100 px of the mockup at 3x.
Every rectangle is given as it is seen on the picture (x to the right, y down); the scene is solved from it.
"""
import json, math, os, sys

PUBLIC = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'web/public')
TEX = f'{PUBLIC}/materials'
FRAME = (.16, .40, 13.27, 13.51)          # what the picture shows: left, top, right, bottom
OUT = 1240
TILT = math.radians(25)                   # the front edges show, the rectangles stay square
S, C = math.sin(TILT), math.cos(TILT)
# seen: left, top, right, bottom (with its front edge); height from the table: low, high
BOARDS = {
    'melamine': ((3.83, 6.78, 12.97, 13.18), (0, .38)),
    'mdf': ((.42, 4.93, 7.35, 8.90), (.38, .60)),
    'eucalyptus': ((4.82, 2.13, 12.35, 7.48), (.60, .90)),
    'clear': ((2.02, 8.00, 8.64, 11.94), (.61, .90)),
    'red': ((6.63, 6.68, 9.53, 9.60), (.91, 1.14)),
}
LEATHER = (1.02, .57, 8.42, 5.80)
SKIN = .16                                # how thick the leather is
FOLD = ((8.42, 1.95), (4.05, 5.80))       # the fold goes from the right side to the bottom


def seen_to_world(x, y, z):
    return x, (-y - z * S) / C, z


def world_to_seen(x, y, z):
    return x, -(y * C + z * S)


try:
    import bpy
except ImportError:
    bpy = None


# ================================================================= Blender
if bpy:
    import bmesh
    import numpy as np
    from mathutils import Matrix, Vector

    args = sys.argv[sys.argv.index('--') + 1:]
    WORK, SAMPLES, SCALE = args[0], int(args[1]) if len(args) > 1 else 96, float(args[2]) if len(args) > 2 else 1.
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene

    def lin(code):
        v = [int(code[i:i + 2], 16) / 255 for i in (1, 3, 5)]
        return np.array([a / 12.92 if a <= .04045 else ((a + .055) / 1.055) ** 2.4 for a in v], np.float32)

    class Mat:
        """A material, and short ways to add nodes to it."""
        def __init__(self, name, **main):
            self.mat = bpy.data.materials.new(name)
            self.mat.use_nodes = True
            self.nodes, self.links = self.mat.node_tree.nodes, self.mat.node_tree.links
            self.main = next(n for n in self.nodes if n.type == 'BSDF_PRINCIPLED')
            self.end = next(n for n in self.nodes if n.type == 'OUTPUT_MATERIAL')
            self.place = self.add('ShaderNodeAttribute', attribute_name='place').outputs['Vector']
            self.set(**main)

        def add(self, kind, inputs=(), **settings):
            node = self.nodes.new(kind)
            for k, v in settings.items():
                setattr(node, k, v)
            for k, v in dict(inputs).items():
                self.plug(node.inputs[k], v)
            return node

        def plug(self, socket, v):
            if isinstance(v, bpy.types.NodeSocket):
                self.links.new(v, socket)
            elif isinstance(v, str):
                socket.default_value = (*lin(v), 1)
            else:
                socket.default_value = v

        def set(self, **main):
            for k, v in main.items():
                self.plug(self.main.inputs[k.replace('_', ' ')], v)
            return self

        def math(self, how, a, b=0., c=0.):
            return self.add('ShaderNodeMath', {0: a, 1: b, 2: c}, operation=how).outputs[0]

        def step(self, v, a, b, lo=0., hi=1.):
            return self.add('ShaderNodeMapRange', {0: v, 1: a, 2: b, 3: lo, 4: hi}, interpolation_type='SMOOTHSTEP').outputs[0]

        def moved(self, scale=(1, 1, 1), by=(0, 0, 0), turn=0.):
            return self.add('ShaderNodeMapping', {'Vector': self.place, 'Scale': scale, 'Location': by, 'Rotation': (0, 0, turn)}).outputs[0]

        def noise(self, scale, detail=4., rough=.55, where=None):
            return self.add('ShaderNodeTexNoise', {'Vector': where or self.place, 'Scale': scale, 'Detail': detail, 'Roughness': rough}).outputs[0]

        def cells(self, scale, where):
            return self.add('ShaderNodeTexVoronoi', {'Vector': where, 'Scale': scale}, feature='DISTANCE_TO_EDGE').outputs['Distance']

        def mix(self, t, a, b, how='MIX'):
            return self.add('ShaderNodeMix', {0: t, 6: a, 7: b}, data_type='RGBA', blend_type=how).outputs[2]

        def image(self, img, wide, by=(0, 0, 0)):
            tall = wide * img.size[1] / img.size[0]
            return self.add('ShaderNodeTexImage', {'Vector': self.moved((1 / wide, 1 / tall, 1), by)}, image=img, interpolation='Cubic', extension='MIRROR').outputs[0]

        def bump(self, height, deep, over=None):
            inputs = {'Height': height, 'Distance': deep, 'Strength': 1.}
            if over is not None:
                inputs['Normal'] = over
            return self.add('ShaderNodeBump', inputs).outputs[0]

    def texture(name):
        """One of our photos as an array, linear, first row at the bottom."""
        img = bpy.data.images.load(f'{TEX}/{name}.webp', check_existing=True)
        px = np.empty(len(img.pixels), np.float32)
        img.pixels.foreach_get(px)
        px = px.reshape(img.size[1], img.size[0], -1)[..., :3]
        return np.where(px <= .04045, px / 12.92, ((px + .055) / 1.055) ** 2.4)

    def as_image(name, a):
        h, w = a.shape[:2]
        if a.ndim == 2:
            a = np.repeat(a[..., None], 3, 2)
        img = bpy.data.images.new(name, w, h, float_buffer=True)
        img.colorspace_settings.name = 'Linear Rec.709'
        img.pixels.foreach_set(np.concatenate([a, np.ones((h, w, 1))], 2).astype(np.float32).ravel())
        return img

    def soft_noise(rng, h, w, wide, tall):
        """Smooth noise with spots of `wide` x `tall` pixels, mean 0 and deviation 1."""
        f = np.fft.rfft2(rng.normal(0, 1, (h, w)))
        fy, fx = np.fft.fftfreq(h)[:, None], np.fft.rfftfreq(w)[None]
        n = np.fft.irfft2(f * np.exp(-(fx * wide) ** 2 * 2 - (fy * tall) ** 2 * 2), (h, w))
        return n / n.std()

    def sample(a, y, x):
        """Read `a` between its pixels, mirrored at the borders."""
        h, w = a.shape[:2]
        def fold(v, n):
            v = np.mod(v, 2 * n - 2)
            return np.where(v > n - 1, 2 * n - 2 - v, v)
        y, x = fold(y, h), fold(x, w)
        y0, x0 = np.floor(y).astype(int), np.floor(x).astype(int)
        y1, x1 = np.minimum(y0 + 1, h - 1), np.minimum(x0 + 1, w - 1)
        fy, fx = y - y0, x - x0
        if a.ndim == 3:
            fy, fx = fy[..., None], fx[..., None]
        return (a[y0, x0] * (1 - fx) + a[y0, x1] * fx) * (1 - fy) + (a[y1, x0] * (1 - fx) + a[y1, x1] * fx) * fy

    def wood():
        """Eucalyptus with the grain flowing across the board: our photo gives the fibre, bent along lines drawn here."""
        rng = np.random.default_rng(11)
        w, h = 2000, 1440
        X, Y = np.meshgrid(np.linspace(0, 7.53, w), np.linspace(0, 5.4, h))      # units, y up
        # The lines climb from the left to the right around the middle of the board and lie down again.
        rise = 1.15 / (1 + np.exp(-(X - 3.5) * 1.5)) * np.exp(-((Y - 2.9 - .16 * X) / 1.7) ** 2)
        rise += .10 * np.sin(X * .9 + .6)
        rise += .085 * soft_noise(rng, h, w, 800, 300) + .010 * soft_noise(rng, h, w, 240, 60)
        V = Y - rise                                                              # the same along each line
        tall = 1400
        at = (V + 1.6) / 8.4 * tall
        run = X / 7.53 * w
        def along(wide, thick):
            return sample(soft_noise(rng, tall, w, wide, thick), at, run)
        fibre = along(260, 1.3) * .5 + along(420, 3.) * .5
        streak = along(700, 9.) * .55 + along(900, 26.) * .45
        broad = along(1200, 80.)
        photo = texture('eucalyptus-top')[20:300]                                 # the part without the knot
        grain = photo.mean(2)
        grain = grain / grain.mean()
        own = sample(grain, V * 105 + 60, X * 118)
        t = np.clip(.5 + .07 * streak + .085 * fibre + .08 * broad + .75 * (own - 1), 0, 1)
        stops = np.array([0, .3, .5, .72, 1])
        tones = np.array([lin(c) for c in ('#a5633a', '#c5834f', '#d3955f', '#dea771', '#e9bb8a')])
        color = np.stack([np.interp(t, stops, tones[:, i]) for i in range(3)], 2)
        # The late wood: dark lines, sharp on one side and fading on the other, thicker here and thinner there.
        dark = np.zeros_like(V)
        for v, much, wide in ((-.70, .6, .10), (-.22, .5, .08), (.10, .95, .13), (.55, .35, .05), (.98, .6, .08), (1.36, 1., .22), (1.50, .8, .07),
                              (1.98, 1., .26), (2.16, .8, .09), (2.62, .5, .06), (2.92, .95, .16), (3.38, .4, .05), (3.70, .8, .12), (4.20, .6, .08), (4.62, .75, .11)):
            s = rng.uniform(0, 6)
            swell = .62 + .38 * np.sin(X * rng.uniform(.5, 1.1) + s)
            d = (V - v - .035 * np.sin(X * rng.uniform(.8, 1.6) + s * 2)) / (wide * (.30 + .60 * swell))
            line = np.where(d < 0, np.exp(-(d * 5) ** 2), .55 * np.exp(-np.abs(d) * 1.8) + .45 * np.exp(-(d * 4) ** 2))
            dark = np.maximum(dark, much * line * (.45 + .55 * swell))
        dark = np.clip(1.5 * dark * (1 + .20 * fibre + .12 * streak), 0, 1)
        color = color ** (1 + .25 * dark[..., None]) * (1 - dark[..., None] * np.float32([.62, .80, .89]))
        pores = np.clip(-along(60, 1.1) - 1.5, 0, 1) * .35
        color *= (1 - pores)[..., None]
        return as_image('wood', color)

    # ------------------------------------------------------------- materials
    def leather_face():
        m = Mat('leather', Roughness=.5, Specular_IOR_Level=.30)
        flat = m.moved((1, 1, 0))
        drift = m.add('ShaderNodeVectorMath', {0: m.add('ShaderNodeTexNoise', {'Vector': flat, 'Scale': 2.2, 'Detail': 4.}).outputs[1], 'Scale': .22}, operation='SCALE').outputs[0]
        there = m.add('ShaderNodeVectorMath', {0: flat, 1: drift}, operation='ADD').outputs[0]
        coarse, fine = m.step(m.cells(8.5, there), 0, .22), m.step(m.cells(14.5, there), 0, .24)
        kind = m.step(m.noise(.7, 3, where=flat), .35, .65)
        grain = m.math('ADD', m.math('MULTIPLY', coarse, m.math('MULTIPLY_ADD', kind, .5, .35)), m.math('MULTIPLY', fine, .45))
        cloud = m.add('ShaderNodeRGBToBW', {0: m.image(bpy.data.images.load(f'{TEX}/leather-top.webp', check_existing=True), 7.4)}).outputs[0]
        cloud = m.step(cloud, .02, .42)
        tone = m.mix(cloud, '#2c120a', '#451d11')
        tone = m.mix(m.step(grain, .05, .5, .6, 0), tone, '#180804')
        m.set(Base_Color=tone, Specular_Tint='#e9bda3', Roughness=m.step(grain, 0, 1, .55, .40), Normal=m.bump(grain, .0055))
        return m.mat

    def leather_back():
        m = Mat('suede', Roughness=1., Specular_IOR_Level=.1, Sheen_Weight=.10)
        nap = m.noise(38, 5, .75)
        brushed = m.noise(1.6, 6, .65, where=m.moved((1, 1.8, 1), turn=.6))
        t = m.math('MULTIPLY_ADD', nap, .55, m.math('MULTIPLY', brushed, .45))
        m.set(Base_Color=m.mix(m.step(t, .34, .66), '#4c2a1a', '#734830'), Normal=m.bump(nap, .030))
        return m.mat

    def leather_edge():
        m = Mat('cut', Roughness=.9, Specular_IOR_Level=.2)
        f = m.noise(30, 4, .7)
        m.set(Base_Color=m.mix(m.step(f, .3, .7), '#6e432b', '#9b6c48'), Normal=m.bump(f, .02))
        return m.mat

    def plain(name, file, wide, tint, rough=.6, bump=0., fine=None):
        """One of our photos with its mean colour moved to `tint`."""
        a = texture(file)
        a = a / a.mean((0, 1)) * lin(tint)
        m = Mat(name, Roughness=rough, Specular_IOR_Level=.3)
        color = m.image(as_image(name, a), wide)
        if fine:
            n = m.noise(60, 5, .8)
            color = m.mix(m.step(n, .3, .7, fine, 0), color, '#6b4524')
            m.set(Normal=m.bump(n, bump))
        m.set(Base_Color=color)
        return m.mat

    def board_edge(name, a, b, stretch=(1, 1, 1)):
        m = Mat(name, Roughness=.85, Specular_IOR_Level=.2)
        n = m.noise(34, 5, .75, where=m.moved(stretch))
        m.set(Base_Color=m.mix(m.step(n, .32, .68), a, b), Normal=m.bump(n, .012))
        return m.mat

    def clear(name, tint, shade, rim, lines, gloss):
        """Acrylic. The face lets the light through with its colour and hardly shines. The polished rim is drawn: streaks that run
        along it, a light line outside and another inside. `rim`: its dark and light tones. `lines`: how much of it hides what is behind."""
        looks = []
        for part in ('face', 'rim'):
            m = Mat(f'{name} {part}')
            color = lambda c: m.add('ShaderNodeCombineColor', dict(enumerate(map(float, c)))).outputs[0]
            see = m.add('ShaderNodeBsdfTransparent', {0: color(tint)}).outputs[0]
            shine = m.add('ShaderNodeBsdfGlossy', {'Roughness': .15}).outputs[0]
            seen = m.add('ShaderNodeMixShader', {0: gloss, 1: see, 2: shine}).outputs[0]
            if part == 'rim':
                info = m.add('ShaderNodeSeparateXYZ', {0: m.add('ShaderNodeAttribute', attribute_name='rim').outputs['Vector']}).outputs
                across, along = info[0], info[1]
                more = m.add('ShaderNodeSeparateXYZ', {0: m.add('ShaderNodeAttribute', attribute_name='rim2').outputs['Vector']}).outputs
                side = info[2]
                spot = m.add('ShaderNodeCombineXYZ', {0: m.math('MULTIPLY', along, .55), 1: m.math('MULTIPLY', across, .35), 2: side}).outputs[0]
                streak = m.step(m.noise(1.5, 2.5, .5, where=spot), .38, .68)
                ends = m.math('MINIMUM', more[0], more[1])
                miter = m.step(ends, .035, .015)
                light = m.math('MULTIPLY_ADD', streak, .75, .10)
                near = lambda at, wide: m.step(m.math('ABSOLUTE', m.math('SUBTRACT', across, at)), wide, wide * .4)
                light = m.math('MAXIMUM', light, m.math('MAXIMUM', near(.16, .16), near(.90, .12)))
                light = m.math('MULTIPLY', light, m.math('SUBTRACT', 1., m.math('MULTIPLY', m.math('MAXIMUM', m.math('MAXIMUM', near(.0, .07), near(.74, .10)), miter), .68)))
                glow = m.add('ShaderNodeEmission', {0: m.mix(light, (*rim[0], 1), (*rim[1], 1)), 1: FLOOR}).outputs[0]
                seen = m.add('ShaderNodeMixShader', {0: lines, 1: seen, 2: glow}).outputs[0]
            ray = m.add('ShaderNodeLightPath').outputs
            far = m.math('MAXIMUM', ray['Is Shadow Ray'], ray['Is Diffuse Ray'])
            dim = .975 if part == 'face' else .85
            m.plug(m.end.inputs['Surface'], m.add('ShaderNodeMixShader', {0: far, 1: seen, 2: m.add('ShaderNodeBsdfTransparent', {0: color([c * dim for c in shade])}).outputs[0]}).outputs[0])
            looks.append(m.mat)
        return looks

    def sheet(name, looks, wide, narrow):
        """A clear piece: its face and, around it, the rim as one sees it, wider on the left and at the front."""
        (l, t, r, b), (z0, z) = BOARDS[name]
        outer = [(l, t), (r, t), (r, b), (l, b)]
        inner = [(l + wide, t + narrow), (r - narrow, t + narrow), (r - narrow, b - wide), (l + wide, b - wide)]
        verts, faces, rims, ends = [], [], [], [(0, 0, 0)] * 4
        def add(p, info):
            verts.append(seen_to_world(*p, z)); rims.append(info)
            return len(verts) - 1
        faces.append([add(p, (1, 0, 0)) for p in reversed(inner)])
        for i in range(4):
            j = (i + 1) % 4
            long = math.dist(outer[i], outer[j])
            ends += [(long, 0, 0), (0, long, 0), (0, long, 0), (long, 0, 0)]
            faces.append([add(outer[j], (0, long, i * 7.3)), add(outer[i], (0, 0, i * 7.3)), add(inner[i], (1, wide, i * 7.3)), add(inner[j], (1, long - wide, i * 7.3))])
        me = bpy.data.meshes.new(name)
        me.from_pydata(verts, [], faces)
        me.polygons.foreach_set('material_index', [0, 1, 1, 1, 1])
        me.attributes.new('rim', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', np.array(rims, np.float32).ravel())
        me.attributes.new('rim2', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', np.array(ends, np.float32).ravel())
        for m in looks:
            me.materials.append(m)
        ob = bpy.data.objects.new(name, me)
        scene.collection.objects.link(ob)
        corners[name] = outer
        return ob

    # ------------------------------------------------------------- pieces
    corners = {}

    def board(name, looks, soft, segments=3, corner=.05):
        """looks: the face, the front edge and the other edges."""
        (l, t, r, b), (z0, z1) = BOARDS[name]
        front = b - (z1 - z0) * S
        x0, y1, _ = seen_to_world(l, t, z1)
        x1, y0, _ = seen_to_world(r, front, z1)
        # Rings from the middle of the back to the middle of the face: each one a rectangle with round corners.
        arc = [math.pi / 2 * i / segments for i in range(segments + 1)]
        low = [(soft * (1 - math.sin(t)), z0 + soft * (1 - math.cos(t))) for t in arc]
        rings = low + [(i, z0 + z1 - z) for i, z in reversed(low)]
        bm = bmesh.new()
        loops = []
        for inset, z in rings:
            rad, loop = max(corner - inset, .012), []
            for cx, cy, first in ((x1, y1, 0), (x0, y1, 90), (x0, y0, 180), (x1, y0, 270)):
                sx, sy = (1 if cx == x1 else -1), (1 if cy == y1 else -1)
                for i in range(7):
                    t = math.radians(first + 15 * i)
                    loop.append(bm.verts.new((cx - sx * (inset + rad) + rad * math.cos(t), cy - sy * (inset + rad) + rad * math.sin(t), z)))
            loops.append(loop)
        for p, q in zip(loops, loops[1:]):
            for i in range(len(p)):
                j = (i + 1) % len(p)
                bm.faces.new((p[i], p[j], q[j], q[i]))
        for loop, up in ((loops[0], False), (loops[-1], True)):
            heart = bm.verts.new((sum(v.co.x for v in loop) / len(loop), sum(v.co.y for v in loop) / len(loop), loop[0].co.z))
            for i in range(len(loop)):
                j = (i + 1) % len(loop)
                bm.faces.new((loop[i], loop[j], heart) if up else (loop[j], loop[i], heart))
        bm.normal_update()
        for f in bm.faces:
            n = f.normal
            f.material_index = 0 if n.z > .8 else 1 if n.y < -.4 else 2
        me = bpy.data.meshes.new(name)
        bm.to_mesh(me)
        place = me.attributes.new('place', 'FLOAT_VECTOR', 'POINT')
        for i, v in enumerate(me.vertices):
            place.data[i].vector = (v.co.x - x0, v.co.y - y0, v.co.z)
        for m in looks:
            me.materials.append(m)
        ob = bpy.data.objects.new(name, me)
        scene.collection.objects.link(ob)
        corners[name] = [world_to_seen(*p) for p in ((x0, y1, z1), (x1, y1, z1), (x1, y0, z0), (x0, y0, z0))]
        return ob

    def leather(z):
        """A flat sheet with one corner turned over. The bend is a cone, so nothing in it is stretched: thick leather cannot be."""
        l, t, r, b = LEATHER
        x0, y1, _ = seen_to_world(l, t, z)
        x1, y0, _ = seen_to_world(r, b, z)
        q0, q1 = (np.array(seen_to_world(*q, z)[:2]) for q in FOLD)
        e1 = (q1 - q0) / np.linalg.norm(q1 - q0)
        e2 = np.array((-e1[1], e1[0]))
        if e2 @ (np.array((x1, y0)) - q0) < 0:
            e2 = -e2
        apex = q0 - e1 * 9.
        # d(a): where a line from the apex points, for each angle. It turns by itself at the rate k(a).
        N = 6000
        a_max = .75
        da = (a_max - A0) / N
        a = A0 + np.arange(N + 1) * da
        def hump(a, lo, hi, soft):
            s = lambda v: np.clip(v, 0, 1) ** 2 * (3 - 2 * np.clip(v, 0, 1))
            return s((a - lo) / soft) * s((hi - a) / soft)
        k = hump(a, 0, BEND[0], BEND[0] * .3)
        k *= math.radians(BEND[1]) / (k.sum() * da)
        k += hump(a, BEND[0], a_max, .1) * BEND[2]
        rise = hump(a, A0, 0, -A0 * .45)
        k += rise * math.radians(LIFT) / (rise.sum() * da)
        d, tt, n = np.array((math.cos(A0), math.sin(A0), 0)), np.array((-math.sin(A0), math.cos(A0), 0)), np.array((0, 0, 1.))
        D, NN = [d], [n]
        for i in range(N):
            w = tt * 0
            # turn the frame (d, t, n): d' = t, t' = -d + k n, n' = -k t
            M = Matrix.Rotation(da * math.hypot(1, k[i]), 3, Vector(n * 1 + d * k[i]))
            d, tt, n = (np.array(M @ Vector(v)) for v in (d, tt, n))
            D.append(d); NN.append(n)
        D, NN = np.array(D), np.array(NN)

        def bent(p, off):
            """Points of the flat sheet to the space, `off` above the middle of the skin."""
            v = p - apex
            u, w = v @ e1, v @ e2
            far, ang = np.hypot(u, w), np.arctan2(w, u)
            f = np.clip((ang - A0) / da, 0, N)
            i = np.minimum(f.astype(int), N - 1)
            m = (f - i)[:, None]
            dd, nn = D[i] * (1 - m) + D[i + 1] * m, NN[i] * (1 - m) + NN[i + 1] * m
            flat = ang <= A0
            dd[flat] = np.stack([np.cos(ang[flat]), np.sin(ang[flat]), 0 * ang[flat]], 1)
            nn[flat] = (0, 0, 1)
            nn /= np.linalg.norm(nn, axis=1)[:, None]
            q = dd * far[:, None] + nn * np.asarray(off).reshape(-1, 1)
            return np.stack([apex[0] + q[:, 0] * e1[0] + q[:, 1] * e2[0], apex[1] + q[:, 0] * e1[1] + q[:, 1] * e2[1], z + q[:, 2]], 1)

        nx, ny = int((x1 - x0) / .03), int((y1 - y0) / .03)
        gx, gy = np.meshgrid(np.linspace(x0, x1, nx + 1), np.linspace(y0, y1, ny + 1))
        # Corners barely rounded, as a knife leaves them.
        P = np.stack([gx.ravel(), gy.ravel()], 1)
        c, h = np.array(((x0 + x1) / 2, (y0 + y1) / 2)), np.array(((x1 - x0) / 2, (y1 - y0) / 2))
        R = .10
        q = np.abs(P - c) - (h - R)
        inn = (q > 0).all(1)
        m = np.maximum(q[inn, 0], q[inn, 1]); ln = np.hypot(q[inn, 0], q[inn, 1])
        q2 = q[inn] * (m / ln)[:, None]
        P[inn] = c + np.sign(P[inn] - c) * (h - R + q2)
        idx = np.arange((nx + 1) * (ny + 1)).reshape(ny + 1, nx + 1)
        quads = np.stack([idx[:-1, :-1], idx[:-1, 1:], idx[1:, 1:], idx[1:, :-1]], 2).reshape(-1, 4)
        loop = np.concatenate([idx[0, :-1], idx[:-1, -1], idx[-1, :0:-1], idx[:0:-1, 0]])
        e = P[loop]
        tan = np.roll(e, -1, 0) - np.roll(e, 1, 0)
        out = np.stack([tan[:, 1], -tan[:, 0]], 1)
        out /= np.linalg.norm(out, axis=1)[:, None]
        verts, faces, mats, places = [], [], [], []
        def push(p3, fs, mat, pl):
            base = sum(len(v) for v in verts)
            verts.append(p3); faces.append(fs + base); mats.extend([mat] * len(fs)); places.append(pl)
        flat3 = np.concatenate([P - (x0, y0), np.zeros((len(P), 1))], 1)
        push(bent(P, SKIN / 2), quads, 0, flat3)
        push(bent(P, -SKIN / 2), quads[:, ::-1], 1, flat3)
        s = np.sin(np.linspace(-math.pi / 2, math.pi / 2, 9))
        L = len(loop)
        ring = np.concatenate([bent(e + out * (.22 * SKIN * math.sqrt(max(0, 1 - v * v))), v * SKIN / 2) for v in s])
        rp = np.concatenate([np.stack([*(e - (x0, y0)).T, np.full(L, v * SKIN / 2)], 1) for v in s])
        i = np.arange(L); j = (i + 1) % L
        fs = np.concatenate([np.stack([i + r * L, j + r * L, j + (r + 1) * L, i + (r + 1) * L], 1) for r in range(len(s) - 1)])
        push(ring, fs, 2, rp)
        V, F = np.concatenate(verts), np.concatenate(faces)
        me = bpy.data.meshes.new('leather')
        me.from_pydata(V.tolist(), [], F.tolist())
        me.polygons.foreach_set('material_index', np.array(mats, np.int32))
        me.polygons.foreach_set('use_smooth', np.ones(len(F), bool))
        me.attributes.new('place', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', np.concatenate(places).astype(np.float32).ravel())
        for m in (leather_face(), leather_back(), leather_edge()):
            me.materials.append(m)
        me.update()
        ob = bpy.data.objects.new('leather', me)
        scene.collection.objects.link(ob)
        print('leather z', V[:, 2].min(), V[:, 2].max())
        np.savez(f'{WORK}/leather.npz', v=np.stack(world_to_seen(*V.T), 1), f=F)
        return ob

    # how wide the bend is as an angle from the apex, how many degrees it turns, and how much the corner goes on curving
    FLOOR = 1.61                                # light of the empty table, measured on floor.npy
    A0, LIFT = -.34, 17
    BEND = (.150, 180, -.35)

    cream = plain('cream', 'melamine-top', 9.2, '#e7dbce', .42)
    mdf_side = board_edge('mdf side', '#8a5f3a', '#b98c5e')
    board('melamine', (cream, board_edge('mel side', '#a3764a', '#c69c6b'), cream), .035)
    mdf = plain('mdf', 'mdf-top', 7.0, '#cf9e70', .7, .008, .30)
    board('mdf', (mdf, mdf_side, mdf), .05)
    top = Mat('eucalyptus', Roughness=.48, Specular_IOR_Level=.35)
    grain = top.image(wood(), 7.53)
    top.set(Base_Color=grain, Normal=top.bump(top.add('ShaderNodeRGBToBW', {0: grain}).outputs[0], .010))
    side = board_edge('wood side', '#6d3d1c', '#96592c', (.08, 1, 1.6))
    board('eucalyptus', (top.mat, side, side), .085, 4)
    sheet('clear', clear('clear', (.985, .985, .985), (1, 1, 1), ((.30, .295, .29), (1.02, 1.02, 1.02)), .68, .0), .25, .15)
    sheet('red', clear('red', (.205, .0085, .036), (.84, .60, .62), ((.035, .0, .003), (.42, .010, .035)), .66, .0), .15, .12)
    leather(BOARDS['eucalyptus'][1][1] + SKIN / 2 + .005)
    things = [o for o in scene.objects]

    floor = Mat('floor', Roughness=1., Base_Color='#f7f7f7', Specular_IOR_Level=0.)
    bpy.ops.mesh.primitive_plane_add(size=200)
    bpy.context.object.data.materials.append(floor.mat)

    # ------------------------------------------------------------- light and camera
    middle = Vector((6.7, -7.2, .5))
    for at, size, power, tint in (((-2.6, 3.5, 15.), 10., 3900, '#fff8ef'), ((9, -6, 14), 10, 420, '#eef3ff')):
        lamp = bpy.data.lights.new('lamp', 'AREA')
        lamp.shape, lamp.size, lamp.energy, lamp.color = 'DISK', size, power, lin(tint)
        ob = bpy.data.objects.new('lamp', lamp)
        ob.matrix_world = Matrix.Translation(middle + Vector(at)) @ (-Vector(at)).to_track_quat('-Z', 'Y').to_matrix().to_4x4()
        ob.visible_transmission = False
        scene.collection.objects.link(ob)
    # A small lamp that only the leather sees: its soft shine runs along the rise before the fold.
    only = bpy.data.collections.new('only the leather')
    only.objects.link(bpy.data.objects['leather'])
    # The second one comes low from the upper left and draws the grain and the roundness of the fold.
    for way, far, aim, size, power, spread in (((-.20, .62, .76), 5., (4.1, -3.3, 1.2), 1.4, 250, .12), ((-.68, .60, .42), 14, (4.6, -3.4, 1.2), 2.5, 800, 1.)):
        lamp = bpy.data.lights.new('shine', 'AREA')
        lamp.shape, lamp.size, lamp.energy, lamp.diffuse_factor, lamp.color = 'DISK', size, power, spread, lin('#fff4ea')
        ob = bpy.data.objects.new('shine', lamp)
        at, aim = Vector(way) * far, Vector(aim)
        ob.matrix_world = Matrix.Translation(aim + at) @ (-at).to_track_quat('-Z', 'Y').to_matrix().to_4x4()
        scene.collection.objects.link(ob)
        ob.light_linking.receiver_collection = only
    world = bpy.data.worlds.new('room')
    world.use_nodes = True
    wn, wl = world.node_tree.nodes, world.node_tree.links
    back = next(n for n in wn if n.type == 'BACKGROUND')
    where, turn, fade = wn.new('ShaderNodeTexCoord'), wn.new('ShaderNodeVectorMath'), wn.new('ShaderNodeValToRGB')
    turn.operation = 'DOT_PRODUCT'
    turn.inputs[1].default_value = Vector((-.6, .55, .5)).normalized()
    wl.new(where.outputs['Generated'], turn.inputs[0])
    wl.new(turn.outputs['Value'], fade.inputs[0])
    fade.color_ramp.interpolation = 'EASE'
    fade.color_ramp.elements.new(.5)
    for el, (at, c) in zip(fade.color_ramp.elements, ((.0, .30), (.45, .7), (.95, 1.))):
        el.position, el.color = at, (c, c, c, 1)
    wl.new(fade.outputs[0], back.inputs[0])
    back.inputs[1].default_value = 1.1
    scene.world = world

    cam = bpy.data.cameras.new('camera')
    cam.type, cam.ortho_scale, cam.clip_end = 'ORTHO', FRAME[2] - FRAME[0], 200
    eye = bpy.data.objects.new('camera', cam)
    cx, cy = (FRAME[0] + FRAME[2]) / 2, -(FRAME[1] + FRAME[3]) / 2
    eye.location = Vector((cx, 0, 0)) + Vector((0, C, S)) * cy + Vector((0, -S, C)) * 60
    eye.rotation_euler = (TILT, 0, 0)
    scene.collection.objects.link(eye)
    scene.camera = eye

    # ------------------------------------------------------------- render
    scene.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    try:
        prefs.compute_device_type = 'HIP'
        prefs.get_devices()
        for dev in prefs.devices:
            dev.use = dev.type != 'CPU' and 'RX' in dev.name
        scene.cycles.device = 'GPU'
    except TypeError:
        pass
    cy_ = scene.cycles
    cy_.samples, cy_.use_adaptive_sampling, cy_.adaptive_threshold = SAMPLES, True, .01
    cy_.use_denoising, cy_.denoiser = True, 'OPENIMAGEDENOISE'
    cy_.max_bounces, cy_.transmission_bounces, cy_.transparent_max_bounces, cy_.sample_clamp_indirect = 12, 12, 16, 4
    cy_.caustics_reflective = cy_.caustics_refractive = False
    r = scene.render
    r.resolution_x = round(OUT * SCALE)
    r.resolution_y = round(OUT * SCALE * (FRAME[3] - FRAME[1]) / (FRAME[2] - FRAME[0]))
    scene.view_settings.view_transform = 'Standard'
    r.image_settings.file_format, r.image_settings.color_depth = 'OPEN_EXR', '16'
    r.filepath = f'{WORK}/full.exr'
    bpy.ops.render.render(write_still=True)
    for o in things:
        o.hide_render = True
    r.resolution_percentage, cy_.samples = 25, 64
    r.filepath = f'{WORK}/floor.exr'
    bpy.ops.render.render(write_still=True)
    for n in ('full', 'floor'):                       # plain arrays, so the second step needs no EXR reader
        img = bpy.data.images.load(f'{WORK}/{n}.exr')
        px = np.empty(len(img.pixels), np.float32)
        img.pixels.foreach_get(px)
        np.save(f'{WORK}/{n}.npy', px.reshape(img.size[1], img.size[0], -1)[::-1, :, :3])
        os.remove(f'{WORK}/{n}.exr')
    json.dump(corners, open(f'{WORK}/geometry.json', 'w'))


# ================================================================= plain Python: alpha, files, outlines
else:
    import cv2
    import numpy as np
    from PIL import Image

    WORK = sys.argv[1]
    geo = json.load(open(f'{WORK}/geometry.json'))
    full, floor = np.load(f'{WORK}/full.npy'), np.load(f'{WORK}/floor.npy')
    h, w = full.shape[:2]
    empty = cv2.GaussianBlur(cv2.resize(floor, (w, h), interpolation=cv2.INTER_CUBIC), (0, 0), w / 60)
    lit = full / empty                                  # the empty table becomes pure white
    W0, H0 = FRAME[2] - FRAME[0], FRAME[3] - FRAME[1]

    # ---- the outline of the leather, from the points of its mesh
    fine = 5000 / W0
    data = np.load(f'{WORK}/leather.npz')
    pts = np.round((data['v'] - FRAME[:2]) * fine).astype(np.int32)
    sheet = np.zeros((round(H0 * fine), 5000), np.uint8)
    for f in data['f']:
        cv2.fillConvexPoly(sheet, pts[f], 255)
    found, _ = cv2.findContours(sheet, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    skin = max(found, key=cv2.contourArea)

    def mask(polys, size):
        """Coverage of each piece at `size` pixels wide."""
        k = 4 * size / W0
        m = np.zeros((round(H0 * k), round(W0 * k)), np.uint8)
        for p in polys:
            cv2.fillPoly(m, [np.round((p - FRAME[:2]) * k).astype(np.int32)], 255)
        return cv2.resize(m, (size, round(size * H0 / W0)), interpolation=cv2.INTER_AREA) / 255.

    shapes = {n: np.array(p) for n, p in geo.items()}
    shapes['leather'] = skin[:, 0] / fine + FRAME[:2]
    solid = mask([shapes[n] for n in ('leather', 'eucalyptus', 'mdf', 'melamine', 'red')], w)
    solid = cv2.erode(solid, np.ones((3, 3)))           # their own borders keep the alpha of the picture

    def screen(v):
        v = np.clip(v, 0, 1)
        return np.where(v <= .0031308, v * 12.92, 1.055 * v ** (1 / 2.4) - .055)

    color = screen(lit)
    floor_only = 1 - mask([shapes[n] for n in shapes], w)
    lift = np.clip(color / .986, 0, 1)            # noise near white is white
    color = color * (1 - floor_only[..., None]) + lift * floor_only[..., None]
    alpha = np.maximum(1 - color.min(2), solid)
    alpha[alpha < .006] = 0
    # The shadow fades to nothing before the border of the picture.
    yy, xx = np.mgrid[:h, :w]
    edge = np.minimum.reduce([xx, yy, w - 1 - xx, h - 1 - yy]) / w
    alpha *= np.clip(edge / .012, 0, 1) ** .7
    ink = np.where(alpha[..., None] > 0, (color - (1 - alpha[..., None])) / np.maximum(alpha[..., None], 1e-4), 0)
    rgba = np.concatenate([np.clip(ink, 0, 1), alpha[..., None]], 2)
    img = Image.fromarray(np.round(rgba * 255).astype(np.uint8), 'RGBA')
    if w != OUT:
        img = img.resize((OUT, round(OUT * h / w)), Image.LANCZOS)
    for q in range(93, 40, -3):
        img.save(f'{PUBLIC}/materials.webp', quality=q, method=6, alpha_quality=90)
        if os.path.getsize(f'{PUBLIC}/materials.webp') < 212_000:
            break
    back = Image.open(f'{PUBLIC}/materials.webp').convert('RGBA')
    over = Image.new('RGBA', back.size, 'white')
    over.alpha_composite(back)
    over.convert('RGB').save(f'{WORK}/preview.png', optimize=True)
    print('materials.webp', back.size, os.path.getsize(f'{PUBLIC}/materials.webp'), 'bytes, quality', q)

    # ---- the outline of what one sees of each piece, in a box 600 wide
    K = 600 / W0
    big = 10                                            # the areas are cut on a grid ten times finer than the box
    order = ['melamine', 'mdf', 'eucalyptus', 'leather', 'clear', 'red']
    label = np.zeros((round(H0 * K * big), 600 * big), np.uint8)
    for i, n in enumerate(order):
        cv2.fillPoly(label, [np.round((shapes[n] - FRAME[:2]) * K * big).astype(np.int32)], i + 1)
    xs = {round((p[0] - FRAME[0]) * K, 1) for n in order if n != 'leather' for p in shapes[n]}
    ys = {round((p[1] - FRAME[1]) * K, 1) for n in order if n != 'leather' for p in shapes[n]}
    def snap(v, lines):
        near = min(lines, key=lambda c: abs(c - v))
        return near if abs(near - v) < .35 else round(v, 1)
    paths = {}
    for i, n in enumerate(order):
        part = cv2.findContours((label == i + 1).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0]
        d = ''
        for c in sorted(part, key=cv2.contourArea, reverse=True):
            if cv2.contourArea(c) < 12 * big * big:      # slivers nobody can point at
                continue
            c = cv2.approxPolyDP(c, .35 * big, True)[:, 0] / big
            pts = []
            for x, y in c:
                p = (snap(x, xs), snap(y, ys))
                if not pts or p != pts[-1]:
                    pts.append(p)
            d += 'M' + 'L'.join(f'{x:g} {y:g}' for x, y in pts) + 'Z'
        paths[n] = d
    box = f'0 0 600 {round(600 * H0 / W0, 1):g}'
    json.dump({'viewBox': box, 'paths': paths}, open(f'{WORK}/paths.json', 'w'), indent=1)
    print(box)
    for n, d in paths.items():
        print(n, d)
    # A picture to check them: each outline in its colour over the render.
    look = cv2.cvtColor(np.array(over.convert('RGB')), cv2.COLOR_RGB2BGR)
    for n, c in zip(order, ((0, 160, 0), (255, 0, 0), (0, 0, 255), (0, 220, 255), (255, 0, 255), (255, 200, 0))):
        for piece in paths[n].strip('MZ').split('ZM'):
            q = np.array([[float(v) for v in p.split()] for p in piece.split('L')]) * OUT / 600
            cv2.polylines(look, [np.round(q).astype(np.int32)], True, c, 3)
    cv2.imwrite(f'{WORK}/outlines.png', look)
