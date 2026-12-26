"""
The pictures of the 18 materials: offcuts on a table by a window, each one arranged
the way a shop would show it. Four files for each material:

    <id>.webp        960x640    the photo for the cards
    <id>-top.webp    960x640    its surface from above, 300 mm across, for the open spot on drawings
    <id>-turn.webp   3360x2244  36 frames of 560x374, 6 by 6: one sample turned 10 degrees each time
    <id>-close.webp  1440x960   an edge or a corner from very near

    blender -b --factory-startup -P scripts/material_samples.py -- web/public/materials
            [--scans FOLDER] [--views photo top turn close] [--draft] [material ...]

The renders are ours. With --scans, some surfaces use photographs of real ones, all of them
CC0 (free to use, no credit needed): Wood087, Chipboard004, Marble012, Granite002A, Metal009,
Paper006, Concrete034 and GlazedTerracotta002 from https://ambientcg.com, and plywood,
okoume_veneer, denim_fabric_04 and leather_white from https://polyhaven.com, in 1K JPG and one
folder each. They stay out of the repository. Without the folder, every surface is drawn here.

One unit is 100 mm, so each board has its real thickness.
"""
import argparse
import functools
import glob
import math
import os
import sys
import tempfile
import time

import bmesh
import bpy
import numpy as np
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Vector, noise

THICK = {'mdf': .03, 'eucalyptus': .15, 'greyboard': .02, 'acrylic': .03, 'ceramic': .08, 'marble': .2, 'plywood': .18,
         'melamine': .18, 'osb': .09, 'fibercement': .08, 'granite': .2, 'glass': .04, 'aluminium': .01, 'pvc': .03,
         'denim': .01, 'fauxleather': .01, 'tarp': .01, 'leather': .02}
SCANS = None  # the folder of the scans, if there is one


# ---------------------------------------------------------------- shading

def rgb(code):
    """Screen colour to the linear light that Blender works with."""
    values = [int(code[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in values]


class Value:
    """What comes out of a node, and one can do sums with it."""

    def __init__(self, look, socket):
        self.look, self.socket = look, socket

    def sum(self, how, *others):
        return self.look.node('ShaderNodeMath', dict(enumerate((self, *others))), operation=how)

    def __add__(self, other): return self.sum('ADD', other)
    def __sub__(self, other): return self.sum('SUBTRACT', other)
    def __mul__(self, other): return self.sum('MULTIPLY', other)
    def __truediv__(self, other): return self.sum('DIVIDE', other)
    def __pow__(self, other): return self.sum('POWER', other)
    def __abs__(self): return self.sum('ABSOLUTE')
    def __rsub__(self, other): return self * -1. + other
    __radd__, __rmul__ = __add__, __mul__

    def step(self, low, high):
        """0 below `low`, 1 above `high`, smooth in between. The other way round if low > high."""
        flip = low > high
        return self.look.node('ShaderNodeMapRange', {0: self, 1: min(low, high), 2: max(low, high), 3: float(flip), 4: float(not flip)}, interpolation_type='SMOOTHSTEP')

    def between(self, low, high):
        return self * (high - low) + low

    def moved(self, scale=(1, 1, 1), turn=0., by=(0, 0, 0)):
        return self.look.node('ShaderNodeMapping', {'Vector': self, 'Scale': scale, 'Rotation': (0, 0, math.radians(turn)), 'Location': by})

    @functools.cached_property
    def axes(self):
        node = self.look.node('ShaderNodeSeparateXYZ', {0: self}).socket.node
        return [Value(self.look, out) for out in node.outputs]


class Look:
    """A material and short names for the nodes it is made of."""

    def __init__(self, name, rough=.5, **main):
        self.mat = bpy.data.materials.new(name)
        self.mat.use_nodes = True
        self.tree = self.mat.node_tree
        self.main = next(n for n in self.tree.nodes if n.type == 'BSDF_PRINCIPLED')
        self.set(Roughness=rough, **main)
        # Where each point was on the flat board, before it was turned, bent or broken.
        self.where = self.node('ShaderNodeAttribute', attribute_name='place', out='Vector')
        self.uv = self.node('ShaderNodeUVMap', uv_map='flat')
        # Which way its face looked then: 0 along the board and up on the sides, 1 on the faces.
        self.facing = self.node('ShaderNodeAttribute', attribute_name='rest', out='Vector')

    def node(self, kind, inputs=(), out=0, **settings):
        node = self.tree.nodes.new(kind)
        for key, value in settings.items():
            setattr(node, key, value)
        for key, value in dict(inputs).items():
            self.plug(node.inputs[key], value)
        return Value(self, node.outputs[out])

    def plug(self, socket, value):
        if isinstance(value, Value):
            self.tree.links.new(value.socket, socket)
        elif isinstance(value, str):
            socket.default_value = (*rgb(value), 1)
        else:
            socket.default_value = value

    def set(self, **main):
        for key, value in main.items():
            self.plug(self.main.inputs[key.replace('_', ' ')], value)
        return self

    def noise(self, scale, detail=5., rough=.55, bent=0., where=None, out=0):
        return self.node('ShaderNodeTexNoise', {'Vector': where or self.where, 'Scale': scale, 'Detail': detail, 'Roughness': rough, 'Distortion': bent}, out)

    def cells(self, scale, where=None, out='Color', **settings):
        """A random value for each grain, or how far its centre or its border is."""
        found = self.node('ShaderNodeTexVoronoi', {'Vector': where or self.where, 'Scale': scale}, out, **settings)
        return found.axes[0] if out == 'Color' else found

    def ramp(self, source, *stops, hard=False):
        found = self.node('ShaderNodeValToRGB', {'Fac': source})
        ramp = found.socket.node.color_ramp
        if hard:
            ramp.interpolation = 'CONSTANT'
        while len(ramp.elements) < len(stops):
            ramp.elements.new(.5)
        for element, (at, color) in zip(ramp.elements, stops):
            element.position, element.color = at, (*rgb(color), 1)
        return found

    def mix(self, amount, a, b, how='MIX'):
        return self.node('ShaderNodeMix', {0: amount, 6: a, 7: b}, 2, data_type='RGBA', blend_type=how)

    def light(self, color):
        """How light a colour is, from 0 to 1."""
        return self.node('ShaderNodeRGBToBW', {0: color})

    def relief(self, height, deep, over=None):
        """Bumps of `deep` units where the height goes from 0 to 1, on top of the relief of a scan."""
        inputs = {'Height': height, 'Distance': deep, 'Strength': 1.}
        if over:
            inputs['Normal'] = over
        return self.set(Normal=self.node('ShaderNodeBump', inputs))

    def picture(self, image, across, where=None, raw=False):
        """An image laid on the surface, `across` units wide."""
        if raw and image.source == 'FILE':
            image.colorspace_settings.name = 'Non-Color'
        tall = across * image.size[1] / image.size[0]
        return self.node('ShaderNodeTexImage', {'Vector': (where or self.uv).moved((1 / across, 1 / tall, 1), by=(.5, .5, 0))}, image=image, interpolation='Cubic')

    def folded(self, high):
        """The face goes on down the sides, as the veins of a stone do."""
        down = self.where.axes[2] * -1. + high
        out = self.node('ShaderNodeVectorMath', {0: self.facing, 3: down}, operation='SCALE')
        return self.node('ShaderNodeVectorMath', {0: self.where, 1: out}, operation='ADD').moved((1, 1, 0))

    def scan(self, name, across, strength=1., where=None):
        """The photograph of a real surface: its colour and its relief. None if it is not here."""
        color, bumps = scan_file(name, '_Color', '_diff'), scan_file(name, 'NormalGL', 'nor_gl')
        if not color:
            return None
        relief = self.node('ShaderNodeNormalMap', {'Strength': strength, 'Color': self.picture(bumps, across, where, raw=True)}, uv_map='flat')
        return self.picture(color, across, where), relief


def scan_file(name, *ends):
    found = [file for end in ends for file in glob.glob(f'{SCANS}/{name}/*{end}*.jpg')]
    return bpy.data.images.load(found[0], check_existing=True) if found else None


# ---------------------------------------------------------------- surfaces drawn here

def as_image(name, values, raw=False):
    h, w = values.shape[:2]
    if values.ndim == 2:
        values = np.repeat(values[..., None], 3, 2)
    image = bpy.data.images.new(name, w, h, float_buffer=True)
    image.colorspace_settings.name = 'Non-Color' if raw else 'Linear Rec.709'
    image.pixels.foreach_set(np.concatenate([values, np.ones((h, w, 1), np.float32)], 2).astype(np.float32).ravel())
    return image


@functools.cache
def felt(many, long, bend=.35, size=2048, seed=1):
    """Fibres pressed one over another, as in paper or MDF: a height map that repeats without a seam. `long` in pixels."""
    rng = np.random.default_rng(seed)
    steps = np.arange(int(long[1]))
    length = rng.uniform(*long, many)
    turn = rng.uniform(0, 2 * math.pi, many)[:, None] + np.cumsum(rng.normal(0, bend / 8, (many, len(steps))), 1)
    x = rng.uniform(0, size, many)[:, None] + np.cumsum(np.cos(turn), 1)
    y = rng.uniform(0, size, many)[:, None] + np.cumsum(np.sin(turn), 1)
    tone = np.repeat(rng.uniform(0, 1, many)[:, None], len(steps), 1)
    there = steps[None] < length[:, None]
    sheet = np.full((size, size), .5, np.float32)
    sheet[y[there].astype(int) % size, x[there].astype(int) % size] = tone[there]
    return sheet


@functools.cache
def weave(over, yarns=256, px=8, seed=1):
    """Cloth: each thread that goes up passes over `over` of those that go across and under one, so 3 is the twill of jeans.
    Where the upright thread is on top, the height and the tone of each thread. It repeats without a seam."""
    rng = np.random.default_rng(seed)
    at = np.arange(yarns * px)
    x, y = np.meshgrid(at, at)
    u, v = (x % px + .5) / px - .5, (y % px + .5) / px - .5
    step = (x // px + y // px) % (over + 1)
    upright = step > 0
    long = np.sin(math.pi * np.clip((step - 1 + v + .5) / over, 0, 1))
    high = np.where(upright, np.cos(u * math.pi) * (.6 + .4 * long), np.cos(v * math.pi) * (.35 + .4 * np.cos(u * math.pi)))
    # No thread is even: it gets thicker and thinner along the way.
    slub = np.fft.irfft(np.fft.rfft(rng.normal(0, 1, (yarns, yarns * px))) * np.exp(-(np.fft.rfftfreq(yarns * px) * 90) ** 2), yarns * px)
    slub = slub / slub.std() * .6 + rng.normal(0, .8, (yarns, 1))
    tone = np.where(upright, slub[x // px, y], slub[y // px, x])
    return upright.astype(np.float32), high.astype(np.float32), np.clip(.5 + tone * .17, 0, 1).astype(np.float32)


def streaks(rng, w=2048, h=512):
    """The lines of the grain of wood, along x."""
    lines = np.zeros((h, w), np.float32)
    for long, wide, much in ((900, 24, .5), (420, 6, .8), (160, 2.2, 1.)):
        soft = np.fft.rfft2(rng.normal(0, 1, (h, w)))
        fy, fx = np.fft.fftfreq(h)[:, None], np.fft.rfftfreq(w)[None]
        band = np.fft.irfft2(soft * np.exp(-(fx * long) ** 2 - (fy * wide) ** 2), (h, w))
        lines += much * (band / band.std()).astype(np.float32)
    return lines / lines.std()


@functools.cache
def chips(w, h, many, long, wide, tones, spread, seed=3, ragged=.12, dark=.04, bed=None):
    """Pieces of wood pressed one over another, seen from the front: their colour and their height.
    `spread` is how far they turn from lying along x, in degrees. With `bed`, a scan of a real board and its width
    in units for `w`, they take their tones from it and leave some of it in sight between them."""
    rng = np.random.default_rng(seed)
    grain = streaks(rng)
    tones = np.array([rgb(c) for c in tones], np.float32)
    color, high = np.zeros((h, w, 3), np.float32) + tones[0] * .25, np.zeros((h, w), np.float32)
    real = bed and scan_file(bed[0], '_Color')
    if real:
        photo = np.empty(len(real.pixels), np.float32)
        real.pixels.foreach_get(photo)
        photo = photo.reshape(*real.size[::-1], 4)[..., :3] ** 2.2
        tones = photo[rng.integers(0, len(photo), 400), rng.integers(0, len(photo), 400)]
        color = photo[np.ix_(np.arange(h) * len(photo) * bed[1] // w % len(photo), np.arange(w) * len(photo) * bed[1] // w % len(photo))]
    for n in range(many):
        size_u, size_v = rng.uniform(*long), rng.triangular(wide[0], wide[0] + (wide[1] - wide[0]) * .3, wide[1])
        turn = math.radians(rng.normal(0, spread))
        cx, cy = rng.uniform(0, w), rng.uniform(0, h)
        co, si = math.cos(turn), math.sin(turn)
        rx, ry = int((abs(co) * size_u + abs(si) * size_v) * .53) + 2, int((abs(si) * size_u + abs(co) * size_v) * .53) + 2
        ys, xs = np.arange(int(cy) - ry, int(cy) + ry), np.arange(int(cx) - rx, int(cx) + rx)
        x, y = np.meshgrid((xs - cx).astype(np.float32), (ys - cy).astype(np.float32))
        u, v = x * co + y * si, -x * si + y * co
        v = v + rng.normal(0, .05) * size_v * np.sin(u / size_u * 4)
        gx, gy = rng.integers(0, grain.shape[1]), rng.integers(0, grain.shape[0])
        fibre = grain[(v.astype(int) + gy) % grain.shape[0], (u.astype(int) + gx) % grain.shape[1]]
        ends = size_u * (.5 - ragged * np.abs(np.sin(v * rng.uniform(.25, .5) * 12 / size_v + rng.uniform(0, 6))) * rng.uniform(.2, 1)) + fibre * size_u * ragged * .12
        sides = size_v * (.5 - rng.uniform(0, .3) * (u / size_u + .5))
        away = np.minimum(ends - np.abs(u), sides - np.abs(v))
        inside = away > 0
        at = np.ix_(ys % h, xs % w)
        rim = 1 - .13 * np.exp(-np.maximum(away, 0) / 1.6)
        tone = tones[rng.integers(len(tones))] * rng.uniform(.82, 1.12) * (np.float32([.62, .50, .38]) if rng.random() < dark else 1)
        # Darker wood is also redder: raise to a power rather than multiply.
        shade = np.clip(tone, .004, 1) ** (1 - .08 * fibre)[..., None] * rim[..., None]
        color[at] = np.where(inside[..., None], shade, color[at])
        high[at] = np.where(inside, rng.uniform(.1, .9) + .02 * fibre - .1 * np.exp(-np.maximum(away, 0) / 3), high[at])
    return color, high


def wood_rings(look, pith=(-.9, -1.4), knot=None, every=.045):
    """A board sawn from a trunk that lies along x: the rings go on from the face to the edge and to the end.
    A knot is a branch, with its own rings, that pushes those of the trunk aside."""
    x, y, z = look.where.axes
    slow = look.noise(.9, 3, .45, where=look.where.moved((.16, 1, 1))) - .5
    y, z = y - pith[0] + x * .10, z - pith[1] + x * .16
    old = (y * y + z * z).sum('SQRT') + slow * .5
    inside = None
    if knot:
        kx, ky, wide = knot
        dx, dy = look.where.axes[0] - kx + (look.where.axes[2] * .3), look.where.axes[1] - ky
        out = (dx * dx * .40 + dy * dy).sum('SQRT') + (look.noise(7, 4, .6) - .5) * .11
        age = math.hypot(ky - pith[0] + kx * .10, pith[1] - kx * .16)
        branch = out * 3. + (age - wide * 3.)
        inside = (old - branch).step(-.05, .07)
        old = old.sum('SMOOTH_MIN', branch, .30)
    return old / every, inside


# ---------------------------------------------------------------- the 18 materials: the face, the edge and, if they differ, the end and the back

def mdf():
    face, edge = Look('mdf', .6, Sheen_Weight=.1), Look('mdf edge', .95, Sheen_Weight=.3)
    for look, deep, tones in ((face, .0016, ('#856242', '#a27e59', '#af8b64', '#c4a27c')), (edge, .006, ('#6f5034', '#946f4b', '#a78259', '#c09c74'))):
        fibre = look.picture(as_image('fibres', felt(200000, (8, 50)), raw=True), 1.6)
        bundle = look.picture(as_image('bundles', felt(9000, (6, 30), seed=2), raw=True), 2.9)
        cloud = look.noise(1.6, 4, .6)
        height = fibre * .45 + look.noise(200, 3, .7) * .55
        tone = look.mix(cloud * .3, look.ramp(height, (.2, tones[0]), (.4, tones[1]), (.55, tones[2]), (.8, tones[3])), tones[1])
        tone = look.mix(bundle.step(.32, .05) * .7, tone, '#5f432b')
        tone = look.mix(bundle.step(.68, .95) * .7, tone, '#e2c9a8')
        look.set(Base_Color=tone).relief(height, deep)
    return {'face': face, 'edge': edge}


def plywood():
    face = Look('plywood', .55)
    scan = face.scan('plywood', 4.2, strength=.6)
    old, _ = wood_rings(face, (-.4, -.75), every=.07)
    late = (old.sum('FRACT') ** 3) * old.sum('FRACT').step(1., .94)
    pores = face.noise(150, 4, .7, where=face.where.moved((.035, 1, 1)))
    if scan:
        fibre = face.light(scan[0]).step(.03, .22)
        tone = face.ramp(fibre, (.0, '#8f643f'), (.3, '#c9a173'), (.62, '#dcbb90'), (1, '#ead2ae'))
        face.set(Base_Color=face.mix(late * .48, tone, '#a77547')).relief(pores, .0015, scan[1])
    else:
        tone = face.mix(late * .6, '#dfbd8e', '#b07a48')
        face.set(Base_Color=face.mix(pores.step(.42, .3) * .6, tone, '#7d5231')).relief(pores, .002)

    def side(name, first):
        """The layers cross: where one shows the length of its fibres, the next one shows their ends."""
        look = Look(name, .85)
        along, up, _ = look.uv.axes
        ply = up / .02 + (look.noise(2.2, 3, where=look.uv.moved((1, .6, 1))) - .5) * .55
        which, inside = ply.sum('FLOOR'), ply.sum('FRACT')
        ends = ((which + first) * .5).sum('FRACT').step(.2, .3)
        own = look.node('ShaderNodeTexWhiteNoise', {'W': which + 3.7}, noise_dimensions='1D')
        long_fibre = look.noise(70, 5, .7, where=look.uv.moved((.05, 1.4, 1)))
        pore = look.noise(300, 4, .7, where=look.uv.moved((.8, 1, 1)))
        check = look.noise(60, 3, .6, .6, where=look.uv.moved((1, .16, 1), 14))
        layers = look.scan('Wood087', 1.28, strength=.7)
        if layers:
            grain = look.light(layers[0]).step(.12, .75)
            lengthwise = look.ramp(grain * .6 + long_fibre * .4, (.2, '#b98a55'), (.5, '#dcbb8a'), (.85, '#efd9b3'))
            endwise = look.ramp(grain * .3 + pore * .7, (.34, '#4f321d'), (.46, '#916740'), (.60, '#bd9565'))
        else:
            lengthwise = look.ramp(long_fibre, (.3, '#bb8b57'), (.5, '#dcbb8a'), (.75, '#ecd3aa'))
            endwise = look.ramp(pore, (.3, '#5f3f26'), (.48, '#9a7048'), (.7, '#c19a6a'))
        endwise = look.mix(check.step(.42, .30) * .55, endwise, '#4b2f1b')
        tone = look.mix(ends, lengthwise, endwise)
        tone = look.mix(own.between(0, .35), tone, '#a8794a', 'MULTIPLY')
        glue = (abs(inside - .5) + (long_fibre - .5) * .08).step(.42, .49)
        tone = look.mix(glue * .75, tone, '#3f2716')
        # Now and then two pieces of an inner layer do not meet and leave a dark gap.
        gap = look.node('ShaderNodeTexVoronoi', {'W': along * .27 + which * 7.31, 'Scale': 1.}, 'Distance', voronoi_dimensions='1D')
        open_ = ((gap / own.between(.2, 1.)) + (long_fibre - .5) * .012 + abs(inside - .5) * .004).step(.017, .013) * ends * glue.step(.6, .2)
        height = (1 - ends) * .5 + ends * (pore * .5) + long_fibre * .15 - glue * .25 - open_ * 4
        return look.set(Base_Color=look.mix(open_, tone, '#120a05')).relief(height, .006)
    return {'face': face, 'edge': side('plywood edge', 0), 'end': side('plywood end', 1)}


def melamine():
    face = Look('melamine', .38, Base_Color='#eeede9')
    face.relief(face.noise(70, 3, .6), .0009)  # the fine orange peel of a melamine press
    edge = Look('chipboard', .9)
    color, high = chips(4096, 360, 11000, (18, 130), (5, 26), ('#8f6940', '#b58c5b', '#c9a472', '#d9bb8d', '#e6cda5', '#a87c4c'), 9, dark=.10)
    fine, fine_high = chips(2048, 360, 14000, (8, 36), (3, 9), ('#a98253', '#c19b69', '#cfae7f', '#b48c5b'), 14, seed=5, dark=.05)
    up = edge.uv.axes[1]
    outer = abs(up - .09).step(.050, .066)  # fine dust near the faces, large chips in the middle
    body = edge.mix(outer, edge.picture(as_image('chips', color), 2.05), edge.picture(as_image('dust', fine), 1.02))
    height = edge.picture(as_image('chips high', high, raw=True), 2.05) * (1 - outer) + edge.picture(as_image('dust high', fine_high, raw=True), 1.02) * outer
    holes = edge.noise(26, 4, .6, where=edge.uv.moved((.45, 1, 1))).step(.40, .33) * (1 - outer)
    skin = abs(up - .09).step(.0855, .0862)
    body = edge.mix(holes * .85, body, '#2c1b0d')
    edge.set(Base_Color=edge.mix(skin, body, '#e9e8e3')).relief(height * .7 - holes * 1.6, .012)
    return {'face': face, 'edge': edge}


def eucalyptus():
    wood = Look('eucalyptus', .5)
    at = (.42, .08)
    old, knot = wood_rings(wood, (-.75, -1.25), (*at, .075), .055)
    x, y, z = wood.where.axes
    # The fibres go around the knot.
    dx, dy = (x - at[0]) + z * .3, y - at[1]
    near = (dx * dx * -7. + dy * dy * -22.).sum('EXPONENT')
    stain = (dx * dx * -2.2 + dy * dy * -90.).sum('EXPONENT')
    flow = wood.node('ShaderNodeCombineXYZ', {0: x, 1: dy * (1 - near * .78) + at[1], 2: z})
    ring = old.sum('FRACT')
    own = wood.node('ShaderNodeTexWhiteNoise', {'W': old.sum('FLOOR')}, noise_dimensions='1D')
    late = (ring ** 2.) * ring.step(1., .90) * own.between(.1, 1.)
    fibre = wood.noise(80, 6, .74, where=flow.moved((.016, 1, 1)))
    streak = wood.noise(16, 5, .62, where=flow.moved((.016, 1, 1)))
    pores = wood.noise(190, 2, .6, where=flow.moved((.03, 1, 1)))
    end, top = (abs(wood.facing.axes[n]).step(.5, .7) for n in (0, 2))
    tone = wood.ramp(streak * .55 + fibre * .45, (.30, '#87604a'), (.44, '#a57b61'), (.56, '#ba9177'), (.72, '#d0ac94'))
    scan = wood.scan('okoume_veneer', 5., strength=.6, where=flow)
    if scan:
        # The veneer has the grain and hardly any contrast, so its own tone goes over the streaks.
        tone = wood.mix(top * .9, tone, wood.ramp(wood.light(scan[0]), (.34, '#7d6a62'), (.46, '#ffffff')), 'MULTIPLY')
    tone = wood.mix(late * (end * .35 + .38), tone, '#7c4c38')
    tone = wood.mix(pores.step(.42, .32) * .8, tone, '#4d2e22')
    tone = wood.mix(end * .85, tone, '#a08069', 'MULTIPLY')
    core = wood.ramp(ring * .16 + wood.noise(12, 6, .75) * .84, (.36, '#4a2d20'), (.5, '#744b38'), (.64, '#a0745c'))
    # A dry knot opens from its heart.
    star = wood.noise(3.4, 2, .5, where=wood.node('ShaderNodeCombineXYZ', {0: dy.sum('ARCTAN2', dx), 1: 7.3}))
    crack = abs(star - .5).step(.012, .004) * (dx * dx + dy * dy).sum('SQRT').step(.075, .02) * knot
    bark = knot * (1 - knot) * 4
    tone = wood.mix(knot * .82, tone, core)
    tone = wood.mix(stain * (streak + .25) * .75 * (1 - knot), tone, '#5a3525')
    tone = wood.mix(bark * wood.noise(9, 3).between(.2, 1.1) * .7 + crack * .9, tone, '#1c0f09')
    wood.set(Base_Color=tone, Roughness=fibre * .25 + .38)
    wood.relief(fibre * .5 + pores.step(.28, .42) * .5 + late * .3 - bark * .4 - crack * 2., .005, scan and scan[1])
    return {'face': wood, 'edge': wood}


def osb():
    face = Look('osb', .55)
    tones = ('#b9854c', '#cb9a5e', '#d9ae74', '#e6c28c', '#c08d52', '#d2a469', '#a8743f', '#edcf9f')
    color, high = chips(4096, 3072, 1700, (160, 900), (24, 200), tones, 50, seed=11, dark=.04, bed=('Chipboard004', 1))
    body, height = face.picture(as_image('strands', color), 4.1), face.picture(as_image('strands high', high, raw=True), 4.1)
    face.set(Base_Color=body).relief(height, .024)
    edge = Look('osb edge', .9)
    color, high = chips(4096, 420, 2300, (200, 1000), (8, 30), ('#a5733f', '#c3925a', '#d6aa70', '#e6c28c', '#b5824a', '#cfa066'), 2.4, seed=12, dark=.14)
    body, height = edge.picture(as_image('edge strands', color), 1.6), edge.picture(as_image('edge strands high', high, raw=True), 1.6)
    holes = edge.noise(9, 4, .6, where=edge.uv.moved((.28, 2.4, 1))).step(.40, .34)
    edge.set(Base_Color=edge.mix(holes * .92, body, '#1f1208')).relief(height - holes * 2, .02)
    return {'face': face, 'edge': edge}


def greyboard():
    face, edge = Look('greyboard', .93), Look('greyboard edge', .97)
    fibre = face.picture(as_image('pulp', felt(120000, (14, 150), .8, seed=4), raw=True), 1.9)
    cloud = face.noise(7, 6, .7)
    height = fibre * .5 + cloud * .5
    tone = face.ramp(height, (.15, '#6d6d69'), (.4, '#898985'), (.65, '#9a9a96'), (.95, '#b7b7b2'))
    scan = face.scan('Paper006', 2.6, strength=.6)
    if scan:
        pulp = face.light(scan[0]).step(.08, .55)
        tone = face.mix(.55, tone, face.ramp(pulp, (.2, '#5d5d59'), (.55, '#939390'), (.9, '#bebeb9')))
    fleck = face.picture(as_image('flecks', felt(5200, (6, 26), .7, seed=9), raw=True), 2.9)
    tone = face.mix(fleck.step(.42, .2) * .75, tone, '#3d3c3a')
    tone = face.mix(fleck.step(.66, .95) * .5, tone, '#dcdad4')
    face.set(Base_Color=tone).relief(height, .002, scan and scan[1])
    layer = edge.noise(60, 6, .8, where=edge.uv.moved((.12, 2.2, 1)))
    fuzz = edge.noise(240, 3, .7)
    edge.set(Base_Color=edge.ramp(layer * .6 + fuzz * .4, (.3, '#5f5f5d'), (.5, '#888885'), (.7, '#a8a8a4'))).relief(layer + fuzz * .6, .012)
    return {'face': face, 'edge': edge}


def clear(name, tint, edge_tint, dense, polish, glow=0.):
    """Something one sees through. The deeper the light goes, the more colour it takes, so the edge has the most.
    The light that crosses it goes straight and reaches the table with its colour, instead of leaving a black shadow."""
    looks = []
    for part, rough in (('face', .0), ('edge', polish)):
        look = Look(f'{name} {part}', rough, IOR=1.49, Transmission_Weight=1., Base_Color='#ffffff')
        if part == 'edge' and glow:
            look.set(Emission_Color=edge_tint, Emission_Strength=glow)
        tree, end = look.tree, next(n for n in look.tree.nodes if n.type == 'OUTPUT_MATERIAL')
        shadow = look.node('ShaderNodeBsdfTransparent', {0: tint})
        ray = look.node('ShaderNodeLightPath', out='Is Shadow Ray')
        bounced = Value(look, ray.socket.node.outputs['Is Diffuse Ray'])
        both = look.node('ShaderNodeMixShader', {0: ray.sum('MAXIMUM', bounced), 1: Value(look, look.main.outputs[0]), 2: shadow})
        tree.links.new(both.socket, end.inputs['Surface'])
        tree.links.new(look.node('ShaderNodeVolumeAbsorption', {'Color': edge_tint, 'Density': dense}).socket, end.inputs['Volume'])
        looks.append(look)
    return dict(zip(('face', 'edge'), looks))


ACRYLIC = {'clear': ('#f2fbfb', '#a8e3ea', .25, .35), 'orange': ('#ff9a4a', '#ff5a10', 22., .55), 'blue': ('#7cc3f0', '#1583d8', 14., .45), 'yellow': ('#ffe26a', '#ffc400', 14., .5)}


def acrylic(color='blue'):
    tint, edge_tint, dense, glow = ACRYLIC[color]
    looks = clear('acrylic ' + color, tint, edge_tint, dense, .12, glow)
    edge = looks['edge']
    edge.relief(edge.noise(40, 3, .6, where=edge.uv.moved((.05, 2, 1))), .002)
    return looks


def glass():
    looks = clear('glass', '#e6f4ee', '#58b796', .7, .3, .14)
    edge = looks['edge']
    edge.relief(edge.noise(150, 4, .7), .003)
    return looks


def aluminium():
    face, edge = Look('aluminium', .3, Metallic=1.), Look('aluminium edge', .35, Metallic=1., Base_Color='#d5d8da')
    lines = face.noise(300, 5, .75, where=face.where.moved((.006, 1, 1)))
    broad = face.noise(24, 4, .7, where=face.where.moved((.03, 1, 1)))
    scan = face.scan('Metal009', 3.2, strength=.8)
    tone = face.ramp(lines * .7 + broad * .3, (.32, '#8f9396'), (.5, '#c3c6c8'), (.68, '#eceeef'))
    if scan:
        tone = face.mix(.5, tone, face.ramp(face.light(scan[0]), (.18, '#9da1a4'), (.33, '#e2e4e5')))
    face.set(Base_Color=tone, Roughness=lines * .26 + .10, Anisotropic=.7, Tangent=face.node('ShaderNodeTangent', direction_type='UV_MAP', uv_map='flat'))
    face.relief(lines + broad * .4, .0006, scan and scan[1])
    return {'face': face, 'edge': edge}


def ceramic():
    glaze = Look('glaze', .12, Coat_Weight=.6, Coat_Roughness=.04)
    piece = glaze.node('ShaderNodeObjectInfo', out='Random')
    cloud = glaze.noise(2.2, 6, .62)
    scan = glaze.scan('GlazedTerracotta002', 2.2, strength=.6)
    tone = glaze.ramp(cloud, (.3, '#1d5070'), (.55, '#2f7391'), (.8, '#5d9db2'))
    if scan:
        tone = glaze.mix(.65, tone, glaze.ramp(glaze.light(scan[0]), (.01, '#123f5e'), (.05, '#25688a'), (.12, '#6fa9ba')))
    tone = glaze.mix(piece.between(.0, .45), tone, '#7fb5bf')
    glaze.set(Base_Color=glaze.mix(glaze.noise(90, 3, .6).step(.34, .27) * .5, tone, '#0f3146')).relief(glaze.noise(2.6, 2) + glaze.noise(16, 2) * .12, .02)
    clay = Look('clay', .93)
    grit, cloud = clay.noise(110, 6, .8), clay.noise(3, 5, .6)
    grog = clay.cells(85)
    tone = clay.ramp(grit * .6 + cloud * .4, (.3, '#94523a'), (.5, '#b8704f'), (.7, '#cf9070'))
    tone = clay.mix(grog.step(.90, .92) * .6, tone, '#e2b898')
    clay.set(Base_Color=clay.mix(grog.step(.06, .04) * .6, tone, '#5c2f20')).relief(grit + grog * .3, .012)
    return {'face': glaze, 'edge': clay, 'back': clay}


def marble():
    stone = Look('marble', .14, Subsurface_Weight=.12, Subsurface_Radius=(.03, .03, .03), Subsurface_Scale=.4, Coat_Weight=.3, Coat_Roughness=.05)
    drift = stone.noise(.9, 6, .6, out='Color')
    warped = stone.node('ShaderNodeVectorMath', {0: stone.where.moved(turn=32), 1: stone.node('ShaderNodeVectorMath', {0: drift, 3: .9}, operation='SCALE')}, operation='ADD')

    def vein(scale, wide, by, squash=(.38, 1.25, .8)):
        field = stone.noise(scale, 6, .52, where=warped.moved(squash, by=(by, by / 2, by / 3)))
        return abs(field - .5) / wide
    cloud = stone.noise(1.5, 7, .62)
    base = stone.ramp(cloud, (.3, '#dcdbd9'), (.5, '#ebe9e6'), (.7, '#f5f3f0'))
    haze = vein(.8, .11, 3.1).step(1., 0.) * cloud.step(.35, .7)
    thick = vein(.8, .020, 3.1).step(1., 0.) * stone.noise(2.4, 5, .6).step(.32, .62)
    thin = vein(2.2, .011, 8.4).step(1., 0.) * stone.noise(1.7, 3).step(.44, .62)
    hair = vein(5., .012, 5.2, (.5, 1.1, 1)).step(1., 0.) * stone.noise(1.9, 3).step(.52, .7)
    crystal = stone.cells(75)
    tone = stone.mix(haze * .34, base, '#a3a7ac')
    tone = stone.mix(thick * .82, tone, '#575b62')
    tone = stone.mix(thin * .6, tone, '#74777c')
    tone = stone.mix(hair * .35, tone, '#8d8a86')
    scan = stone.scan('Marble012', 5., strength=.15, where=stone.folded(THICK['marble']))
    if scan:
        tone = stone.mix(.55, tone, stone.ramp(stone.light(scan[0]), (.10, '#6d7076'), (.32, '#c4c4c4'), (.50, '#ffffff')), 'MULTIPLY')
    tone = stone.mix(crystal.between(0, .10), tone, '#b9bbbd')
    stone.set(Base_Color=tone, Roughness=crystal * .06 + .10)
    return {'face': stone, 'edge': stone}


def granite():
    """Crystals of feldspar, quartz and mica, cut flat and polished on the face, and split along their planes where it broke."""
    def stone(name, rough, polished):
        look = Look(name, rough)
        bend = look.node('ShaderNodeVectorMath', {0: look.noise(26, 2, .5, out='Color'), 3: .045}, operation='SCALE')
        there = look.node('ShaderNodeVectorMath', {0: look.where, 1: bend}, operation='ADD')
        big, own = look.cells(20, there), look.cells(46, there)
        fine = look.noise(90, 5, .7)
        cleave = look.noise(60, 3, .6, where=there.moved((.2, 1, 1), 35))
        tone = look.ramp(big, (0, '#bfbab2'), (.26, '#7f7c79'), (.44, '#b3806a'), (.60, '#d2cdc4'), (.76, '#5f5e5d'), (.90, '#a5705c'), hard=True)
        tone = look.mix(fine.step(.35, .65) * .25, tone, '#e4e0da')
        tone = look.mix(cleave.step(.45, .30) * .35, tone, '#77726d')
        rim = look.cells(20, there, 'Distance', feature='DISTANCE_TO_EDGE').step(.05, .0)
        tone = look.mix(rim * .45, tone, '#6a6764')
        mica = look.ramp(own, (0, '#0b0b0d'), (.5, '#18191c'), (1, '#2b2b2f'))
        dark = own.step(.36, .34) * look.noise(7, 3, .6).step(.34, .44)
        tone = look.mix(dark * .95, tone, mica)
        scan = look.scan('Granite002A', 3.4, where=look.folded(THICK['granite']))
        if scan:
            tone = look.mix(.3, tone, look.mix(1., scan[0], '#d8cbc2', 'MULTIPLY'))
        look.set(Base_Color=tone)
        if polished:
            look.set(Roughness=own * .08 + .06, Coat_Weight=.3, Coat_Roughness=.03)
        else:
            look.set(Base_Color=look.mix(.22, tone, '#ece9e4')).relief(big * .5 + own * .5 + fine * .4, .035)
        return look
    return {'face': stone('granite', .1, True), 'edge': stone('granite split', .6, False)}


def fibercement():
    face, edge = Look('fibercement', .9), Look('fibercement edge', .97)
    for look, broken in ((face, False), (edge, True)):
        grit, cloud = look.noise(170, 5, .8), look.noise(1.5, 7, .65)
        hairs = look.picture(as_image('hairs', felt(5000, (60, 260), .5, seed=21), raw=True), 1.6)
        pits = look.cells(16, out='Distance').step(.085, .05) * look.cells(16).step(.62, .64)
        layer = look.noise(52, 5, .7, where=look.where.moved((.12, .12, 1.8)))
        height = grit * .5 + cloud * .25
        tone = look.ramp(cloud * .55 + grit * .45, (.3, '#868887'), (.5, '#a0a2a0'), (.7, '#b7b8b5'))
        scan = None if broken else look.scan('Concrete034', 6., strength=.7)
        if scan:
            tone = look.mix(.6, tone, look.ramp(look.light(scan[0]), (.30, '#838686'), (.50, '#a4a6a4'), (.68, '#c0c1bd')))
        if broken:
            tone = look.mix(.55, tone, look.ramp(layer, (.32, '#7a7c7b'), (.5, '#9a9c99'), (.68, '#bcbcb7')))
            height = height * .6 + layer * 1.4
        tone = look.mix(hairs.step(.34, .1) * .35, tone, '#5f605e')
        tone = look.mix(hairs.step(.74, .95) * .55, tone, '#d8d6cd')
        tone = look.mix(pits * .75, tone, '#4c4e4e')
        look.set(Base_Color=tone).relief(height - pits * .8 + abs(hairs - .5) * .5, .022 if broken else .007, scan and scan[1])
    return {'face': face, 'edge': edge}


def pvc():
    face = Look('pvc', .62, Base_Color='#f1f1ee')
    face.relief(face.noise(34, 5, .7) + face.noise(230, 2) * .3, .0020)
    edge = Look('pvc edge', .9)
    cell = edge.cells(210, out='Distance')
    big = edge.cells(90, out='Distance')
    bubble = cell.step(.55, .1) * .7 + big.step(.35, .05) * .5
    edge.set(Base_Color=edge.mix(bubble * .5, '#f0f0ec', '#b9b9b3')).relief(bubble * -1., .006)
    return {'face': face, 'edge': edge}


def cloth(look, over, thread, turn=0., name='cloth'):
    """A weave laid on a look, each thread `thread` units wide: which one is on top, the height and the tone."""
    loose = look.node('ShaderNodeVectorMath', {0: look.noise(5, 3, out='Color'), 3: thread * 3}, operation='SCALE')
    where = look.node('ShaderNodeVectorMath', {0: look.uv, 1: loose}, operation='ADD').moved(turn=turn)
    return [look.picture(as_image(f'{name} {n}', part, raw=True), thread * 256, where) for n, part in enumerate(weave(over))]


def denim():
    """Blue threads along it and white ones across. On the back it is the other way round."""
    looks = {}
    for part in ('face', 'back'):
        look = Look('denim ' + part, .95, Sheen_Weight=.03, Specular_IOR_Level=.2)
        blue, high, tone = cloth(look, 3, .0042, 90, 'denim ' + part)
        if part == 'back':
            blue = 1 - blue.step(.2, .8) * .85
        worn = look.noise(2.2, 6, .65)
        dye = look.ramp(tone * .75 + worn * .25, (.2, '#08152c'), (.5, '#112c50'), (.8, '#234d7a'))
        scan = look.scan('denim_fabric_04', 3.1, strength=.5, where=look.uv.moved(turn=90))
        if scan:
            dye = look.mix(.8, dye, look.ramp(look.light(scan[0]), (.06, '#8f9aa8'), (.13, '#dfe6ee'), (.24, '#ffffff')), 'MULTIPLY')
        white = look.ramp(tone, *(((.2, '#3b5c82'), (.8, '#7391b0')) if part == 'face' else ((.2, '#a3b0bf'), (.8, '#dfe3e6'))))
        look.set(Base_Color=look.mix(high.step(.55, .1) * .55, look.mix(blue, white, dye), '#0a1c3a')).relief(high, .0022, scan and scan[1])
        looks[part] = look
    looks['edge'] = Look('denim edge', 1.)
    fuzz = looks['edge'].noise(160, 4, .7)
    looks['edge'].set(Base_Color=looks['edge'].ramp(fuzz, (.35, '#4a6d96'), (.5, '#a9bccf'), (.6, '#eceae4'))).relief(fuzz, .006)
    return looks


def backing(name, tint, shade):
    """The cloth that holds a skin of plastic from behind."""
    look = Look(name, .95, Sheen_Weight=.3)
    _, high, tone = cloth(look, 1, .006, name=name)
    look.set(Base_Color=look.mix(high.step(.6, .1) * .7, look.ramp(tone, (.1, shade), (.7, tint)), shade)).relief(high, .003)
    return look


def fauxleather():
    """Plastic pressed with a grain that is the same everywhere, over a thin cloth."""
    face = Look('faux leather', .4, Coat_Weight=.25, Coat_Roughness=.25)
    bend = face.node('ShaderNodeVectorMath', {0: face.noise(24, 3, out='Color'), 3: .03}, operation='SCALE')
    there = face.node('ShaderNodeVectorMath', {0: face.where.moved((1, 1, 0)), 1: bend}, operation='ADD')
    groove = face.cells(46, there, 'Distance', feature='DISTANCE_TO_EDGE').step(.0, .22)
    fine = face.cells(120, there, 'Distance', feature='DISTANCE_TO_EDGE').step(.0, .2)
    high = groove * .8 + fine * .2
    scan = face.scan('leather_white', 2.2, strength=.3)
    tone = face.mix(high.step(.55, .05) * .6, '#134434', '#071f17')
    if scan:
        tone = face.mix(.5, tone, face.ramp(face.light(scan[0]), (.18, '#a0a0a0'), (.34, '#ffffff')), 'MULTIPLY')
    face.set(Base_Color=tone, Roughness=high * -.14 + .5).relief(high, .0045, scan and scan[1])
    edge = Look('faux leather edge', .95)
    fuzz = edge.noise(130, 4, .7)
    skin = (edge.uv.axes[1] + (fuzz - .5) * .002).step(.0055, .0062)
    edge.set(Base_Color=edge.mix(skin, edge.ramp(fuzz, (.35, '#9a907e'), (.6, '#e9e2d2')), '#134434')).relief(fuzz * (1 - skin), .006)
    return {'face': face, 'edge': edge, 'back': backing('faux leather back', '#ddd5c5', '#a89e8b')}


def tarp():
    """Two skins of vinyl with a mesh of threads in between, that one can guess from outside."""
    face = Look('tarp', .5, Specular_IOR_Level=.05, Coat_Weight=.45, Coat_Roughness=.12)
    every = .024
    x, y, _ = face.uv.axes
    across, along = (abs((v / every).sum('FRACT') - .5).step(.42, .16) for v in (x, y))
    mesh = across.sum('MAXIMUM', along)
    soft = face.noise(3., 4, .5)
    tone = face.mix(mesh * .26, face.mix(soft, '#b08000', '#ba8800'), '#cb9c0a')
    face.set(Base_Color=tone, Roughness=face.noise(40, 4, .6) * .10 + .45).relief(mesh * .5 + soft * 6, .0009)
    edge = Look('tarp edge', .7)
    at, up, _ = edge.uv.axes
    cut = ((at / every).sum('FRACT') - .5) * every
    thread = (cut * cut * .35 + (up - .005) * (up - .005)).sum('SQRT').step(.0036, .0026)
    fuzz = edge.noise(170, 4, .7)
    edge.set(Base_Color=edge.mix(thread, '#ab8000', edge.ramp(fuzz, (.3, '#a8a49a'), (.6, '#f4f2ea')))).relief(thread * fuzz, .005)
    return {'face': face, 'edge': edge}


def leather(tint='#ffffff'):
    """The skin of a cow: a grain that is never the same twice, with folds and marks of its life, and suede behind.
    `tint` makes a second hide darker than the first."""
    face = Look('leather', .62)
    flat = face.where.moved((1, 1, 0))
    drift = face.node('ShaderNodeVectorMath', {0: face.noise(4, 5, .6, out='Color'), 3: .10}, operation='SCALE')
    there = face.node('ShaderNodeVectorMath', {0: flat, 1: drift}, operation='ADD')
    coarse, fine = (face.cells(scale, there, 'Distance', feature='DISTANCE_TO_EDGE').step(.0, .34) for scale in (52, 105))
    kind = face.noise(1.3, 4, .6).step(.38, .62)
    grain = coarse * kind + fine * (1 - kind)
    creases = face.noise(2.6, 7, .62, 1.2, where=flat.moved((.45, 1.5, 1), 24))
    crease = abs(creases - .5).step(.012, .0) * face.noise(1.7, 3).step(.48, .66)
    pores = face.cells(95, out='Distance').step(.22, .08) * face.noise(6, 3).step(.4, .6)
    cloud = face.noise(1.1, 7, .62)
    tone = face.ramp(cloud * .7 + face.noise(9, 6, .7) * .3, (.32, '#653c22'), (.48, '#845533'), (.62, '#99683f'), (.78, '#b07f52'))
    scan = face.scan('leather_white', 3.4, strength=.8)
    if scan:
        tone = face.mix(.75, tone, face.ramp(face.light(scan[0]), (.16, '#8d8178'), (.27, '#e6dfd8'), (.36, '#ffffff')), 'MULTIPLY')
    # A scratch from a wire fence that healed, far from the middle so the picture from above does not have it, and the bites of insects.
    x, y, _ = flat.moved(turn=17).axes
    scar = abs(y + face.noise(2.4, 3) * .5 - .47).step(.012, .002) * abs(x - 6.).step(.62, .3) * face.noise(9, 3).step(.36, .5)
    bite = face.cells(3.1, out='Distance').step(.08, .02) * face.cells(3.1).step(.60, .62)
    tone = face.mix(grain.step(.75, .0) * .34, tone, '#51290f')
    tone = face.mix(crease * .22 + pores * .3, tone, '#46230d')
    tone = face.mix(scar * .3 + bite * .06, tone, '#d9a878')
    face.set(Base_Color=face.mix(1., tone, tint, 'MULTIPLY'), Roughness=cloud * .2 + .52).relief(grain * .55 - crease * .35 - pores * .4 + scar * .7 + bite * .5, .0036, scan and scan[1])

    edge, back = Look('leather edge', .97), Look('leather suede', 1., Sheen_Weight=.12, Sheen_Tint='#e8c49a')
    up = edge.uv.axes[1]
    fibre = edge.noise(95, 6, .75, 1.5, where=edge.uv.moved((.5, 1.3, 1)))
    skin = (up + (fibre - .5) * .004).step(.0155, .0172)
    edge.set(Base_Color=edge.mix(skin * .8, edge.ramp(fibre, (.32, '#7d5535'), (.5, '#b98a5f'), (.66, '#dcb68c')), '#6b3a1b')).relief(fibre, .014)
    nap = back.picture(as_image('nap', felt(150000, (8, 60), 1., seed=31), raw=True), 1.5)
    brushed = back.noise(2.8, 6, .65, .8)
    back.set(Base_Color=back.ramp(nap * .35 + brushed * .65, (.28, '#96694a'), (.5, '#c09168'), (.72, '#dcb48c'))).relief(nap + back.noise(60, 4, .7) * .6, .007)
    return {'face': face, 'edge': edge, 'back': back}


# ---------------------------------------------------------------- the pieces

def outline(w, d, corner=0., cut=0.):
    """The edge of a board as a list of points, from the right at the back and against the clock.
    With round corners, or with the one at the right in front sawn off."""
    right, back = w / 2, d / 2
    points = []
    for x, y, first in ((right, back, 0), (-right, back, 90), (-right, -back, 180), (right, -back, 270)):
        if cut and first == 270:
            points += [(right - cut * 1.15, -back), (right, -back + cut)]
        elif corner:
            cx, cy = math.copysign(right - corner, x), math.copysign(back - corner, y)
            points += [(cx + corner * math.cos(math.radians(first + a)), cy + corner * math.sin(math.radians(first + a))) for a in range(0, 91, 6)]
        else:
            points.append((x, y))
    return points


def disc(x, y, r, many=72):
    return [(x + r * math.cos(2 * math.pi * n / many), y + r * math.sin(2 * math.pi * n / many)) for n in range(many)]


def prism(loops, high, soft):
    """A board with this outline, the holes after it, and its edges just a little round."""
    curve = bpy.data.curves.new('outline', 'CURVE')
    curve.dimensions, curve.fill_mode = '2D', 'BOTH'
    curve.extrude, curve.bevel_depth, curve.bevel_resolution, curve.offset = high / 2 - soft, soft, 2, -soft
    for loop in loops:
        line = curve.splines.new('POLY')
        line.points.add(len(loop) - 1)
        line.points.foreach_set('co', [c for x, y in loop for c in (x, y, 0, 1)])
        line.use_cyclic_u = True
    thing = bpy.data.objects.new('outline', curve)
    bpy.context.collection.objects.link(thing)
    mesh = bpy.data.meshes.new_from_object(thing, depsgraph=bpy.context.evaluated_depsgraph_get())
    bpy.data.objects.remove(thing)
    shape = bmesh.new()
    shape.from_mesh(mesh)
    bmesh.ops.remove_doubles(shape, verts=shape.verts, dist=1e-5)
    bmesh.ops.translate(shape, verts=shape.verts, vec=(0, 0, high / 2))
    bmesh.ops.recalc_face_normals(shape, faces=shape.faces)
    bpy.data.meshes.remove(mesh)
    return shape


def sliced(shape, normal, places):
    """Cut the faces into strips, so the board can bend or break there."""
    for at in places:
        bmesh.ops.bisect_plane(shape, geom=shape.verts[:] + shape.edges[:] + shape.faces[:], plane_co=Vector(normal) * at, plane_no=normal)
    return shape


def piece(shape, looks, shift=(0, 0), move=None):
    """The object: each face gets its look, and keeps where it was on the flat board. `move` then bends or breaks it."""
    slots = {'face': looks['face'], 'edge': looks['edge'], 'end': looks.get('end', looks['edge']), 'back': looks.get('back', looks['face'])}
    order = list(slots)
    uv = shape.loops.layers.uv.new('flat')
    shape.normal_update()
    top = max(v.co.z for v in shape.verts)
    for face in shape.faces:
        n = face.normal
        side = abs(n.z) < .7
        kind = ('end' if abs(n.x) > abs(n.y) else 'edge') if side else 'back' if n.z < 0 else 'face' if face.calc_center_median().z > top - .012 else 'edge'
        face.material_index = order.index(kind)
        # Only what is round is shaded as round: the soft edges, and the short faces of a curve or of a break.
        long = max((e.verts[0].co - e.verts[1].co).to_2d().length for e in face.edges)
        face.smooth = .001 < abs(n.z) < .999 or (side and long < .06)
        for loop in face.loops:
            x, y, z = loop.vert.co
            loop[uv].uv = (x + y + shift[0], z) if side else (x + shift[0], y + shift[1])
    mesh = bpy.data.meshes.new('piece')
    shape.to_mesh(mesh)
    shape.free()
    rest = np.empty(len(mesh.vertices) * 3, np.float32)
    mesh.vertices.foreach_get('co', rest)
    flat = rest.reshape(-1, 3) + np.float32([*shift, 0])
    mesh.attributes.new('place', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', flat.ravel())
    normals = np.empty(len(mesh.polygons) * 3, np.float32)
    mesh.polygons.foreach_get('normal', normals)
    mesh.attributes.new('rest', 'FLOAT_VECTOR', 'FACE').data.foreach_set('vector', normals)
    if move:
        for vertex in mesh.vertices:
            vertex.co = move(vertex.co)
    thing = bpy.data.objects.new('piece', mesh)
    for look in slots.values():
        mesh.materials.append(look.mat)
    bpy.context.collection.objects.link(thing)
    return thing


def board(w, d, high, looks, shift=(0, 0), corner=0., cut=0., soft=.004, holes=(), move=None):
    return piece(prism([outline(w, d, corner, cut), *holes], high, min(soft, high * .3)), looks, shift, move)


def put(thing, x=0., y=0., z=0., turn=0., lean=0., about=0.):
    """Lay a piece on the table. `lean` lifts its far side, turning around the line y = `about` of the piece.
    It stays a hair above what is below, because two surfaces in the same place leave patches in what is clear."""
    stand = Matrix.Translation((0, about, 0)) @ Matrix.Rotation(math.radians(lean), 4, 'X') @ Matrix.Translation((0, -about, 0))
    thing.matrix_world = Matrix.Translation((x, y, z + .002)) @ Matrix.Rotation(math.radians(turn), 4, 'Z') @ stand
    return thing


def bend(at, radius, degrees, turn=0.):
    """Bend up what lies beyond the line at distance `at`, around a cylinder."""
    way, most = Vector((math.cos(math.radians(turn)), math.sin(math.radians(turn)), 0)), math.radians(degrees)

    def move(co):
        far = co.dot(way) - at
        if far <= 0:
            return co
        angle = min(far / radius, most)
        rest = far - radius * angle
        along = (radius - co.z) * math.sin(angle) + rest * math.cos(angle)
        up = radius - (radius - co.z) * math.cos(angle) + rest * math.sin(angle)
        flat = co - way * co.dot(way)
        return Vector((flat.x, flat.y, 0)) + way * (at + along) + Vector((0, 0, up))
    return move


class Break:
    """One side of an outline, from the point `first` to the next, that broke instead of being sawn: up to `deep` units inwards.
    With `layer`, it broke sheet by sheet."""

    def __init__(self, points, first, high, deep, layer=None, seed=0.):
        self.a, b = Vector((*points[first], 0)), Vector((*points[first + 1], 0))
        self.high, self.deep, self.layer, self.seed, self.long = high, deep, layer, seed, (b - self.a).length
        self.way = (b - self.a).normalized()
        self.inwards = Vector((-self.way.y, self.way.x, 0))
        steps = np.arange(.01, self.long - .005, .01)
        side = [self.a + self.way * at + self.inwards * self.push(at, high) for at in steps]
        self.outline = points[:first + 1] + [(p.x, p.y) for p in side] + points[first + 1:]

    def push(self, at, z):
        up = math.floor(min(z, self.high - .001) / self.layer) * self.layer * 6 if self.layer else z
        p = Vector((at + self.seed, up, self.seed * 1.7))
        rough = .45 + noise.fractal(p * 1.3, 1., 2., 2) * .8 + noise.fractal(p * 5, .9, 2.1, 5) * .4 + noise.fractal(Vector((at, z, 0)) * 24, .7, 2., 3) * .10
        return self.deep * max(0, rough) * min(1, at * 8, (self.long - at) * 8)

    def move(self, co):
        """The outline above is the break at the top. Further down it goes in and out on its own."""
        at, top = (co - self.a).dot(self.way), None
        if 0 < at < self.long and co.z < self.high - .004:
            top = self.push(at, self.high)
        if top is None or abs((co - self.a).dot(self.inwards) - top) > .02:
            return co
        return co + self.inwards * (self.push(at, co.z) - top)


def carved(shape, cutters):
    """Take the shape of each cutter off a board."""
    things = []
    for one in (shape, *cutters):
        mesh = bpy.data.meshes.new('carved')
        one.to_mesh(mesh)
        one.free()
        things.append(bpy.data.objects.new('carved', mesh))
        bpy.context.collection.objects.link(things[-1])
    for cutter in things[1:]:
        cut = things[0].modifiers.new('cut', 'BOOLEAN')
        cut.object, cut.operation, cut.solver = cutter, 'DIFFERENCE', 'EXACT'
    done = bmesh.new()
    done.from_object(things[0], bpy.context.evaluated_depsgraph_get())
    for thing in things:
        bpy.data.objects.remove(thing)
    return done


def rod(start, end, radius, sides=24):
    """A round cutter from one point to another."""
    shape = bmesh.new()
    a, b = Vector(start), Vector(end)
    bmesh.ops.create_cone(shape, cap_ends=True, segments=sides, radius1=radius, radius2=radius, depth=(b - a).length)
    bmesh.ops.transform(shape, verts=shape.verts, matrix=Matrix.Translation((a + b) / 2) @ (b - a).to_track_quat('Z', 'Y').to_matrix().to_4x4())
    return shape


# ---------------------------------------------------------------- the table, the light and the camera

def studio():
    """A table by a window. The light comes low from the left, so every fibre and every scratch throws its shadow."""
    table = Look('table', .75)
    dust, cloud = table.noise(120, 5, .75), table.noise(.8, 5, .6)
    table.set(Base_Color=table.mix(.35, table.ramp(cloud, (.3, '#a89f93'), (.7, '#b9b1a5')), table.ramp(dust, (.3, '#8f877c'), (.7, '#c9c1b5')))).relief(dust, .0025)
    put(board(60, 60, .1, {'face': table, 'edge': table}), z=-.1)

    # The lamps do not show in what is polished: it mirrors the soft room below, and nothing shines like a stripe.
    for at, size, power, tint in (((-5., -4.2, 3.4), 2.6, 900, '#fff6ea'), ((5, -5, 6), 8, 70, '#e8f0ff')):
        lamp = bpy.data.lights.new('window', 'AREA')
        lamp.size, lamp.energy, lamp.color = size, power, rgb(tint)
        thing = bpy.data.objects.new('window', lamp)
        thing.matrix_world = Matrix.Translation(at) @ (-Vector(at)).to_track_quat('-Z', 'Y').to_matrix().to_4x4()
        thing.visible_glossy = thing.visible_transmission = False
        bpy.context.collection.objects.link(thing)
    room('#d9d6d0', .5)


def room(tint, power, sides=True):
    """What surrounds the table: light on the side of the window, dim on the other, without any sharp shape."""
    world = bpy.data.worlds.new('room')
    world.use_nodes = True
    nodes, links = world.node_tree.nodes, world.node_tree.links
    back = nodes['Background']
    back.inputs[0].default_value, back.inputs[1].default_value = (*rgb(tint), 1), power
    if sides:
        where, turn, fade = nodes.new('ShaderNodeTexCoord'), nodes.new('ShaderNodeVectorMath'), nodes.new('ShaderNodeValToRGB')
        turn.operation = 'DOT_PRODUCT'
        turn.inputs[1].default_value = Vector((-.8, .1, .45)).normalized()
        links.new(where.outputs['Generated'], turn.inputs[0])
        links.new(turn.outputs['Value'], fade.inputs[0])
        stops = fade.color_ramp
        stops.interpolation = 'EASE'
        stops.elements.new(.5)
        for element, (at, color) in zip(stops.elements, ((.0, '#4b4845'), (.5, '#c4c1bb'), (.95, '#fffdf8'))):
            element.position, element.color = at, (*rgb(color), 1)
        links.new(fade.outputs[0], back.inputs[0])
        # Seen in what shines, the room is brighter: metal and polished stone need something to mirror.
        ray, more = nodes.new('ShaderNodeLightPath'), nodes.new('ShaderNodeMapRange')
        more.inputs['To Min'].default_value, more.inputs['To Max'].default_value = power, power * 1.6
        links.new(ray.outputs['Is Glossy Ray'], more.inputs['Value'])
        links.new(more.outputs[0], back.inputs[1])
    bpy.context.scene.world = world


def camera(target, across, up, around=0., lens=80., stop=None):
    """Look at `target` from `up` degrees above the table, with `across` units in the width of the picture.
    `stop` is the aperture of a real camera; without it all is sharp."""
    data = bpy.data.cameras.new('camera')
    data.lens = lens
    target = Vector(target)
    far = across * lens / data.sensor_width
    a, b = math.radians(up), math.radians(around)
    eye = target + far * Vector((math.sin(b) * math.cos(a), -math.cos(b) * math.cos(a), math.sin(a)))
    if stop:
        # Ten times wider than the number says, because one unit here is 100 mm and Blender takes it for a metre.
        data.dof.use_dof, data.dof.focus_distance, data.dof.aperture_fstop = True, far, stop / 10
    thing = bpy.data.objects.new('camera', data)
    thing.matrix_world = Matrix.Translation(eye) @ (target - eye).to_track_quat('-Z', 'Y').to_matrix().to_4x4()
    bpy.context.collection.objects.link(thing)
    bpy.context.scene.camera = thing


# ---------------------------------------------------------------- how a shop would show each one: the pieces, and where to look at them from

def fan(things, high, pivot, at, first, step):
    """Sheets one on top of another, opened like a hand of cards around one corner."""
    for n, thing in enumerate(things):
        thing.matrix_world = (Matrix.Translation((*at, n * (high + .0015))) @ Matrix.Rotation(math.radians(first + n * step), 4, 'Z')
                              @ Matrix.Translation((-pivot[0], -pivot[1], 0)))


def mdf_top(looks, high, w, d, shift=(0, 0)):
    """The board on top went through the router: two grooves, and a round hole."""
    shape = prism([outline(w, d, .22), disc(w / 2 - .5, d / 2 - .48, .19)], high, .003)
    grooves = [rod((-w, y, high + .008), (w, y, high + .008), .024) for y in (-d * .22, -d * .34)]
    return piece(carved(shape, grooves), looks, shift)


def show_mdf(looks, high):
    w, d = 2.3, 1.5
    sheets = [board(w, d, high, looks, (n * 1.3, n * .7), .22, soft=.003) for n in range(6)] + [mdf_top(looks, high, w, d, (5, 2))]
    fan(sheets, high, (-w / 2 + .2, d / 2 - .2), (-1.05, .55), 4, 5)
    return {'photo': dict(target=(.0, -.02, .1), across=2.6, up=34, stop=8), 'close': dict(target=(.36, -.2, .16), across=1.05, up=27, around=8, stop=14)}


def show_plywood(looks, high):
    put(board(2.6, 1.6, high, looks, (0, 0)), -.1, .35, 0, 30)
    put(board(2.3, 1.4, high, looks, (4, 1.3)), -.05, .42, high + .002, 24)
    put(board(1.5, 1.2, high, looks, (8, .4)), -.02, .45, 2 * high + .004, 37)
    return {'photo': dict(target=(.05, -.1, .27), across=2.0, up=20, stop=8), 'close': dict(target=(.02, -.34, .36), across=1.0, up=22, around=-4, stop=14)}


def show_melamine(looks, high):
    put(board(3.2, 2., high, looks), .25, .5, 0, 27)
    top = put(board(1.35, 1.1, high, looks, (5, 3)), -.22, .28, high + .002, 36)
    # The thin band of the edge, glued on one side and still loose beyond the corner.
    band = {'face': looks['face'], 'edge': looks['face']}
    strip = piece(sliced(prism([outline(2.2, .188)], .008, .001), (1, 0, 0), np.linspace(.27, 1.09, 60)), band, move=bend(.27, .23, 220))
    strip.matrix_world = top.matrix_world @ Matrix.Translation((.425, -.55, .09)) @ Matrix.Rotation(math.radians(90), 4, 'X')
    return {'photo': dict(target=(.1, -.05, .2), across=2.5, up=30, stop=8), 'close': dict(target=(-.36, -.42, .24), across=1.0, up=27, around=-14, stop=14)}


def show_eucalyptus(looks, high):
    put(board(3.6, 1.15, high, looks, (.1, .1), soft=.008), .35, .75, 0, 12)
    put(board(2.6, .95, high, looks, (.62, -.02), soft=.008), .22, .22, high + .002, 38)
    return {'photo': dict(target=(-.02, .08, .15), across=2.45, up=33, stop=9), 'close': dict(target=(-.55, -.42, .24), across=1.05, up=30, around=-16, stop=14)}


def show_osb(looks, high):
    put(board(3., 2.2, high, looks, (0, 0)), .1, .62, 0, 24)
    put(board(2.6, 1.9, high, looks, (2.1, 1.3)), .05, .66, high + .003, 29)
    put(board(1.9, 1.5, high, looks, (1.2, 2.9)), .1, .5, 2 * high + .006, 38)
    return {'photo': dict(target=(.1, .02, .2), across=2.5, up=33, stop=8), 'close': dict(target=(.1, -.5, .22), across=1.1, up=26, stop=14)}


def show_greyboard(looks, high):
    w, d = 2.2, 1.5
    fan([board(w, d, high, looks, (n * .9, n * 2.3), .012, soft=.004) for n in range(8)], high, (-w / 2 + .12, d / 2 - .12), (-1.15, .5), -32, 8.5)
    return {'photo': dict(target=(-.02, .0, .06), across=2.7, up=42, stop=10), 'close': dict(target=(.5, -.42, .12), across=.95, up=30, around=18, stop=14)}


def show_acrylic(looks, high):
    w, d = 1.1, 1.5
    hole = disc(-w / 2 + .17, d / 2 - .17, .045, 40)
    put(board(w, d, high, looks, (2, 1), .1, holes=[hole]), -.45, -.05, 0, 66)
    put(board(w, d, high, acrylic('orange'), (0, 0), .1, holes=[hole]), .12, -.12, high + .002, 28)
    put(board(.5, .3, .30, acrylic('clear'), soft=.01), .52, .66, 0, -22)
    put(board(1.15, .92, high, acrylic('clear'), (3, 3), .1, holes=[disc(.42, .3, .045, 40)]), .45, .50, 2 * high + .004, -22, 52, -.46)
    return {'photo': dict(target=(-.05, .12, .22), across=2.5, up=33, stop=10), 'close': dict(target=(.0, -.5, .06), across=1.05, up=28, stop=14)}


def show_glass(looks, high):
    for n in range(3):
        put(board(1.9, 1.15, high, looks, (n, n), soft=.008), -.15 + n * .04, -.05 + n * .03, n * (high + .003), 22 + n * 4)
    put(board(.42, .42, .5, eucalyptus(), (1.5, .3), soft=.01), .42, .82, 0, -12)
    put(board(1.3, .95, high, looks, (3, 3), soft=.008), .32, .56, 3 * (high + .003), -20, 58, -.475)
    return {'photo': dict(target=(-.02, .16, .3), across=2.6, up=30, stop=10), 'close': dict(target=(.35, -.28, .1), across=1., up=26, around=6, stop=14)}


def show_aluminium(looks, high):
    put(board(2.6, 1.7, high, looks, (0, 0), soft=.002), .0, .3, 0, 16)
    curl = sliced(prism([outline(2.6, 1.2)], high, .002), (1, 0, 0), np.linspace(.2, 1.28, 70))
    put(piece(curl, looks, (3, 0), bend(.2, .52, 130)), -.05, .12, high + .002, 30)
    return {'photo': dict(target=(.0, .14, .32), across=2.7, up=30, stop=8), 'close': dict(target=(.22, -.02, .12), across=1.15, up=24, around=16, stop=16)}


def ribbed(looks, high, side, shift):
    """A tile upside down: the ribs of the back hold the glue."""
    ribs = [rod((-side, y, high + .012), (side, y, high + .012), .032, 4) for y in np.arange(-side / 2 + .07, side / 2, .072)]
    clay = {'face': looks['edge'], 'edge': looks['edge'], 'back': looks['face']}
    return piece(carved(prism([outline(side, side, .02)], high, .006), ribs), clay, shift)


def show_ceramic(looks, high):
    side, joint = 1., .035
    for n, (x, y) in enumerate(((0, 0), (1, 0), (0, 1), (1, 1))):
        tile = board(side, side, high, looks, (n * 2.1, n * 1.3), .02, soft=.016)
        tile.matrix_world = Matrix.Rotation(math.radians(24), 4, 'Z') @ Matrix.Translation(((x - .95) * (side + joint), (y - .15) * (side + joint), 0))
    put(ribbed(looks, high, side, (7, 3)), .55, -.05, high + .004, 47)
    return {'photo': dict(target=(-.08, .1, .1), across=2.6, up=36, stop=9), 'close': dict(target=(.3, -.34, .1), across=1.05, up=30, stop=14)}


def show_marble(looks, high):
    put(board(3.2, 2.2, high, looks, (0, 0), soft=.012), .1, .6, 0, 28)
    put(board(.9, .62, high, looks, (3.3, 1.2), soft=.012), .5, .62, high + .002, 14, 90, -.31)
    return {'photo': dict(target=(.0, .02, .1), across=2.4, up=30, stop=8), 'close': dict(target=(.62, -.36, .16), across=1.1, up=27, around=6, stop=14)}


def split_slab(looks, high, w, d, shift=(0, 0), seed=0.):
    """A slab whose front was split with a wedge instead of sawn."""
    side = Break(outline(w, d), 2, high, .10, seed=seed)
    return piece(sliced(prism([side.outline], high, .003), (0, 0, 1), np.linspace(.01, high - .006, 20)), looks, shift, side.move)


def show_granite(looks, high):
    put(split_slab(looks, high, 3., 1.8, (0, 0), 1.), .1, .55, 0, 26)
    put(split_slab(looks, high, 2.1, 1.3, (4, 1), 5.), .0, .55, high + .002, 33)
    return {'photo': dict(target=(.05, .0, .2), across=2.2, up=27, stop=8), 'close': dict(target=(.05, -.12, .3), across=1., up=27, stop=14)}


def chipped(looks, high, w, d, cut, shift=(0, 0), seed=0.):
    """A sheet that lost a corner: it breaks layer by layer."""
    side = Break(outline(w, d, cut=cut), 3, high, .09, .014, seed)
    return piece(sliced(prism([side.outline], high, .003), (0, 0, 1), np.linspace(.006, high - .006, 22)), looks, shift, side.move)


def show_fibercement(looks, high):
    for n, (x, y, turn, cut) in enumerate(((.2, .5, 26, 0), (.12, .52, 21, 0), (.1, .5, 30, .5), (.0, .5, 24, .75))):
        thing = chipped(looks, high, 2.8, 1.9, cut, (n * 2.3, n * 1.1), n * 3.) if cut else board(2.8, 1.9, high, looks, (n, n))
        put(thing, x, y, n * (high + .002), turn)
    return {'photo': dict(target=(.2, .0, .2), across=2.3, up=31, stop=8), 'close': dict(target=(.72, .06, .3), across=1., up=28, around=10, stop=14)}


def bowed(looks, high, w, d, radius, shift=(0, 0), corner=0.):
    """A sheet that one bends by hand and rests on its two ends."""
    shape = sliced(prism([outline(w, d, corner)], high, high * .15), (1, 0, 0), np.linspace(-w / 2 + .02, w / 2 - .02, 70))
    low = radius * (1 - math.cos(w / 2 / radius))

    def move(co):
        angle = co.x / radius
        return Vector(((radius + co.z) * math.sin(angle), co.y, (radius + co.z) * math.cos(angle) - radius + low))
    return piece(shape, looks, shift, move)


# ---------------------------------------------------------------- what is soft: rolls and turned corners

def ribbon(w, *parts):
    """Take a sheet along a line seen from its side: how far it goes and how many degrees it turns up on the way, part by part."""
    line, x, z, angle, gone = [], 0., 0., 0., -w / 2
    for long, degrees in parts:
        turned = math.radians(degrees)
        line.append((gone, x, z, angle, turned / long))
        x += long * (math.sin(angle + turned) - math.sin(angle)) / turned if degrees else long * math.cos(angle)
        z += long * (math.cos(angle) - math.cos(angle + turned)) / turned if degrees else long * math.sin(angle)
        gone, angle = gone + long, angle + turned
    middle = (min(p[1] for p in line) + max(p[1] for p in line)) / 2

    def move(co):
        start, x, z, angle, curve = next((p for p in reversed(line) if co.x >= p[0]), line[0])
        far = co.x - start
        now = angle + far * curve
        x += (math.sin(now) - math.sin(angle)) / curve if curve else far * math.cos(angle)
        z += (math.cos(angle) - math.cos(now)) / curve if curve else far * math.sin(angle)
        return Vector((x - middle - co.z * math.sin(now), co.y, z + co.z * math.cos(now)))
    return move


def spiral(w, first, last, many=160):
    """The parts of a roll for `ribbon`, from its outer radius to the inner one."""
    radii = np.linspace(first, last, many)
    return [(w / many, math.degrees(w / many / r)) for r in radii]


def uneven(most, seed=0.):
    """Something soft that somebody smoothed with the hand: nearly flat, and not a board."""
    def move(co):
        return co + Vector((0, 0, most * (noise.fractal(Vector((co.x, co.y, seed)) * 1.3, 1., 2., 2) + .8)))
    return move


def stacked(w, long, folds, every=.13):
    """Cloth folded to and fro, `long` units each time. Its own weight closes it: a layer rests on the one below,
    and only next to the fold it stays open, more in one place than in another."""
    def much(x, y, seed, scale=1.6):
        return min(1., max(0., noise.noise(Vector((x * scale, y * scale, seed * 7.3))) + .5))

    def end(n, y):
        """Which end of the stack the layer n folds at, and it is never right above the one below."""
        return (1 if n % 2 == 0 else -1) * (long / 2 + .035 * (much(0, y, n + 20, .8) - .5) - .012 * n)

    def loop(n, y):
        return .055 + .05 * much(0, y, n + 40, 1.1)

    def height(n, x, y):
        z = .012 + .014 * much(x, y, 60, .9)
        for k in range(n):
            far = min(1., abs(end(k, y) - x) / .75)
            rest = .013 + .016 * much(x, y, k + 80) * min(1., far * 3)
            z += rest + (loop(k, y) - rest) * (1 - far * far * (3 - 2 * far))
        return z

    def middle(at, y):
        n = min(folds, int(at // (long + every)))
        gone = at - n * (long + every)
        way = 1 if n % 2 == 0 else -1
        first = end(n - 1, y) if n else -long / 2
        if gone <= long or n == folds:
            x = first + (end(n, y) - first) * gone / long
            return Vector((x, y, height(n, x, y)))
        angle, x = math.pi * (gone - long) / every, end(n, y)
        low, high = height(n, x, y), height(n + 1, x, y)
        return Vector((x + way * math.sin(angle) * (high - low) / 2, y, (low + high) / 2 - math.cos(angle) * (high - low) / 2))

    def move(co):
        at = co.x + w / 2
        before, after = middle(max(0., at - .004), co.y), middle(at + .004, co.y)
        along = (after - before).normalized()
        side = .02 * math.sin(at * .9 + 1.)  # nobody folds it perfectly square
        return middle(max(0., at), co.y) + Vector((-along.z * (co.z - .005), side, along.x * (co.z - .005)))
    return move


def then(*moves):
    def move(co):
        for one in moves:
            co = one(co)
        return co
    return move


# The soft pieces: how wide and deep, and how each one lies on the table. They look as in a shop: smooth, cut straight and with one corner turned to show the back.
SOFT = {
    # Folded as on a shelf. The last layer is short, so it shows the pale back next to the good side.
    'denim': (10.9, 1.6, stacked(10.9, 1.95, 5)),
    'fauxleather': (2.9, 2., then(bend(.92, .11, 168, -40), uneven(.016, 5.))),
    # It comes out of its own roll.
    'tarp': (9.1, 1.9, then(bend(3.55, .13, 160, -140), ribbon(9.1, (2.1, 0), *spiral(7., .36, .16)), uneven(.02, 4.))),
    'leather': (3.3, 2.5, uneven(.03, 7.)),
    'leather-second': (2.05, 1.3, then(bend(.62, .18, 140, -38), uneven(.014, 9.))),
}


def sheet(name, looks, high, shift=(0, 0), cell=.03, points=None):
    """A soft piece, cut straight unless it has an outline of its own."""
    w, d, move = SOFT[name]
    shape = prism([points or outline(w, d)], high, high * .25)
    sliced(shape, (1, 0, 0), np.linspace(-w / 2, w / 2, round(w / cell) + 1)[1:-1])
    sliced(shape, (0, 1, 0), np.linspace(-d / 2, d / 2, round(d / cell) + 1)[1:-1])
    return round_(piece(shape, looks, shift, move))


def round_(thing):
    thing.data.polygons.foreach_set('use_smooth', [True] * len(thing.data.polygons))
    return thing


def frayed(thing, name, high, sides, seed=1):
    """Loose threads that stick out of a cut edge. For each side: its colour, how far one is from the next, how long and how thick."""
    rng = np.random.default_rng(seed)
    w, d, move = SOFT[name]
    for (x, y), (tint, every, long, thick) in sides.items():
        curve = bpy.data.curves.new('threads', 'CURVE')
        curve.dimensions, curve.bevel_depth, curve.bevel_resolution = '3D', thick, 1
        out, side, half = Vector((x, y, 0)), Vector((-y, x, 0)), (d if x else w) / 2
        edge = (w if x else d) / 2
        for at in np.arange(-half + .01, half - .01, every):
            far, lean, curl = long * rng.uniform(.35, 1.) * (1.9 if rng.random() < .04 else 1), rng.normal(0, .22), rng.normal(0, 2.6)
            points = [move(out * (edge - .02 + s * (far + .02)) + side * (at + s * far * lean + s * s * far * curl * .22 + .005 * math.sin(s * 7 + curl * 3) * s)
                           + Vector((0, 0, high * (.5 + rng.uniform(-.2, .2)) + s * far * rng.uniform(-.05, .22)))) for s in np.linspace(0, 1, 10)]
            line = curve.splines.new('NURBS')
            line.points.add(len(points) - 1)
            line.order_u, line.use_endpoint_u, line.resolution_u = 4, True, 3
            for spot, p in zip(line.points, points):
                spot.co = (p.x, p.y, max(p.z, thick), 1)
        look = Look('thread', .95, Base_Color=tint, Sheen_Weight=.3)
        curve.materials.append(look.mat)
        threads = bpy.data.objects.new('threads', curve)
        bpy.context.collection.objects.link(threads)
        threads.parent = thing
    return thing


WHITE, BLUE = '#ecebe6', '#35567f'


def with_roll(name, looks, high):
    """The piece, and on it the roll it was cut from. Its good side is outside, as it comes from the shop, so its end shows the back in between."""
    thing = sheet(name, looks, high)
    w, d = 4.6, 1.8
    roll = sliced(prism([outline(w, d)], high, high * .25), (1, 0, 0), np.linspace(-w / 2, w / 2, 400)[1:-1])
    inside_out = {**looks, 'face': looks.get('back', looks['face']), 'back': looks['face']}
    roll = round_(piece(roll, inside_out, (5, 0), ribbon(w, *spiral(w, .25, .12))))
    roll.parent = thing
    roll.matrix_local = Matrix.Translation((-.36, .46, high + .05)) @ Matrix.Rotation(math.radians(-74), 4, 'Z')
    return thing


def denim_piece(looks, high):
    thread = {side: (tint, .0036, .014, .0011) for side, tint in {(0, -1): WHITE, (0, 1): WHITE, (1, 0): BLUE, (-1, 0): BLUE}.items()}
    return frayed(sheet('denim', looks, high, cell=.024), 'denim', high, thread)


def hide(w, d, seed, many=260):
    """The outline of a hide: it is longer where the legs were, it goes in between them, and no side is like another."""
    points = []
    for n in range(many):
        a = 2 * math.pi * n / many
        x, y = math.cos(a), math.sin(a)
        far = (abs(x) ** 3 + abs(y) ** 3) ** (-1 / 3)
        legs = sum(much * math.exp(-(math.remainder(a - math.radians(at), 2 * math.pi) / .17) ** 2)
                   for at, much in ((38, .15), (139, .12), (221, .15), (318, .12), (182, .07)))
        rough = noise.fractal(Vector((x * 1.5, y * 1.5, seed)), 1., 2., 3) * .06
        points.append((x * far * (.86 + legs + rough), y * far * (.86 + legs + rough)))
    left, right, low, up = (pick(p[k] for p in points) for k in (0, 1) for pick in (min, max))
    return [((x - (left + right) / 2) * w / (right - left), (y - (low + up) / 2) * d / (up - low)) for x, y in points]


def leather_pieces(looks, high):
    """The straight piece that is useful, on the hide it comes from."""
    thing = sheet('leather', leather('#cdb9ab'), high, shift=(5.4, -1.8), points=hide(3.3, 2.5, 3.))
    second = sheet('leather-second', looks, high, shift=(1.2, 2.6))
    second.parent = thing
    second.matrix_local = Matrix.Translation((.02, -.02, high + .045)) @ Matrix.Rotation(math.radians(-7), 4, 'Z')
    return thing


SHOP = {'photo': dict(target=(-.02, .08, .16), across=3.35, up=33, stop=9), 'close': dict(target=(.42, -.45, .1), across=1., up=28, stop=14)}


def show_denim(looks, high):
    put(denim_piece(looks, high), .0, .1, 0, 24)
    return {'photo': dict(target=(.0, .06, .16), across=3., up=30, stop=9), 'close': dict(target=(-.42, -.74, .2), across=1., up=26, stop=14)}


def show_fauxleather(looks, high):
    put(with_roll('fauxleather', looks, high), .0, .1, 0, 18)
    return SHOP


def shiny(thing):
    """Vinyl needs the glare of a second window, behind it, or one takes it for paper. It only shows in what shines.
    It is low and narrow, so it draws a line on the roll and on the turned corner, and what lies flat keeps its colour."""
    lamp = bpy.data.lights.new('glare', 'AREA')
    lamp.shape, lamp.size, lamp.size_y, lamp.energy, lamp.diffuse_factor = 'RECTANGLE', 1.6, 1.2, 55, 0.
    glare = bpy.data.objects.new('glare', lamp)
    at = Vector((-2.1, 8., 2.2))
    glare.matrix_world = Matrix.Translation(at) @ (-at).to_track_quat('-Z', 'Y').to_matrix().to_4x4()
    bpy.context.collection.objects.link(glare)
    return thing


def show_tarp(looks, high):
    put(shiny(sheet('tarp', looks, high)), .0, .1, 0, -16)
    return {'photo': dict(target=(.0, .08, .2), across=3.5, up=30, stop=9), 'close': dict(target=(.75, -.84, .26), across=1.2, up=26, stop=14)}


def show_leather(looks, high):
    put(leather_pieces(looks, high), .0, .1, 0, 18)
    return {'photo': dict(target=(.0, .08, .1), across=3.9, up=36, stop=9), 'close': dict(target=(.35, -.35, .14), across=1., up=28, stop=14)}


def show_pvc(looks, high):
    put(board(2.7, 1.7, high, looks, (0, 0)), .1, .3, 0, 20)
    put(board(2.5, 1.5, high, looks, (3, 0)), .12, .32, high + .002, 26)
    put(bowed(looks, high, 2.1, 1., 1.5, (6, 1)), .1, .25, 2 * high + .004, 32)
    return {'photo': dict(target=(.08, .08, .2), across=2.6, up=28, stop=8), 'close': dict(target=(-.38, -.42, .12), across=1., up=25, stop=14)}


# ---------------------------------------------------------------- the sample that turns

def banded(looks, high):
    """Three sides show the chips, and the long one in front has its thin band."""
    thing = board(3., 2., high, looks)
    strip = board(3., high, .008, {'face': looks['face'], 'edge': looks['face']})
    strip.parent = thing
    strip.matrix_local = Matrix.Translation((0, -1., high / 2)) @ Matrix.Rotation(math.radians(90), 4, 'X')
    return thing


def folded(looks, high):
    """A sheet with one end folded up, so the light changes from one part to the other."""
    shape = sliced(prism([outline(3., 2.)], high, .002), (1, 0, 0), np.linspace(1.05, 1.25, 24))
    return piece(shape, looks, move=bend(1.05, .1, 75))


SAMPLES = {
    'melamine': banded,
    'aluminium': folded,
    'mdf': lambda looks, high: mdf_top(looks, high, 3., 2.),
    'ceramic': lambda looks, high: board(3., 2., high, looks, corner=.03, soft=.016),
    'marble': lambda looks, high: board(3., 2., high, looks, soft=.012),
    'granite': lambda looks, high: split_slab(looks, high, 3., 2., seed=1.),
    'fibercement': lambda looks, high: chipped(looks, high, 3., 2., .55, seed=6.),
    'acrylic': lambda looks, high: board(3., 2., high, looks, corner=.12, holes=[disc(x, .82, .045, 40) for x in (-1.32, 1.32)]),
    'pvc': lambda looks, high: bowed(looks, high, 3., 2., 4.5),
    'denim': denim_piece,
    'fauxleather': lambda looks, high: with_roll('fauxleather', looks, high),
    'tarp': lambda looks, high: shiny(sheet('tarp', looks, high)),
    'leather': leather_pieces,
}


def sample(name, looks, high):
    return SAMPLES.get(name, lambda looks, high: board(3., 2., high, looks, cut=.45))(looks, high)


def fit_turn(thing, up=32.):
    """The nearest camera that never cuts the piece in any of its 36 positions."""
    bpy.context.view_layer.update()
    corners = [one.matrix_local @ Vector(c) if one.parent else Vector(c) for one in (thing, *thing.children) if one.type == 'MESH' for c in one.bound_box]
    points = [Matrix.Rotation(math.radians(n * 10), 4, 'Z') @ c for n in range(36) for c in corners]
    y, across = 0., 3.4
    while True:
        camera((0, y, .05), across, up)
        bpy.context.view_layer.update()
        seen = [world_to_camera_view(bpy.context.scene, bpy.context.scene.camera, p) for p in points]
        low, high = min(p.y for p in seen), max(p.y for p in seen)
        if abs(low + high - 1) > .01:
            y += (low + high - 1) * 1.2
        elif low < .035 or min(p.x for p in seen) < .03 or max(p.x for p in seen) > .97:
            across += .04
        else:
            return
        bpy.data.objects.remove(bpy.context.scene.camera)


# ---------------------------------------------------------------- the four pictures

EXPOSURE = .8


CLEAR = 'acrylic', 'glass'  # nothing to lose there if the noise is cleaned, and they are the ones that have it


def start(name, size, samples):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    cycles = bpy.context.preferences.addons['cycles'].preferences
    try:
        cycles.compute_device_type = 'HIP'
        cycles.get_devices()
        for device in cycles.devices:
            device.use = device.type != 'CPU' and 'RX' in device.name
        scene.cycles.device = 'GPU'
    except TypeError:
        pass  # no such graphics card: slower, and the same picture
    scene.cycles.samples, scene.cycles.use_adaptive_sampling, scene.cycles.adaptive_threshold = samples, True, .008
    scene.cycles.use_denoising = name in CLEAR
    scene.cycles.max_bounces, scene.cycles.transmission_bounces, scene.cycles.transparent_max_bounces = 12, 12, 16
    scene.cycles.sample_clamp_indirect = 4
    scene.render.use_persistent_data = True
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.render.image_settings.file_format = 'PNG'
    scene.view_settings.view_transform, scene.view_settings.look = 'AgX', 'AgX - Medium High Contrast'
    scene.view_settings.exposure = EXPOSURE


def shoot():
    """Render, and hand over the pixels."""
    path = os.path.join(tempfile.gettempdir(), f'nestra-material-{os.getpid()}.png')
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    image = bpy.data.images.load(path)
    pixels = np.empty(len(image.pixels), np.float32)
    image.pixels.foreach_get(pixels)
    w, h = image.size
    bpy.data.images.remove(image)
    os.remove(path)
    return pixels.reshape(h, w, 4)


def keep(pixels, path, most):
    """Save as WebP with the best quality that weighs less than `most` kB."""
    h, w = pixels.shape[:2]
    image = bpy.data.images.new('result', w, h)
    image.pixels.foreach_set(pixels.ravel())
    image.filepath_raw, image.file_format = path, 'WEBP'
    for quality in range(92, 20, -4):
        image.save(quality=quality)
        if os.path.getsize(path) <= most * 1000:
            break
    bpy.data.images.remove(image)
    return f'{os.path.getsize(path) / 1000:.0f} kB, quality {quality}'


def photo(name, view='photo', size=(960, 640), samples=600):
    start(name, size, samples)
    looks = globals()[name]()
    studio()
    camera(**globals()['show_' + name](looks, THICK[name])[view])
    return shoot()


def close(name, size=(1440, 960), samples=500):
    return photo(name, 'close', size, samples)


def top(name, size=(960, 640), samples=400):
    """Only the surface, larger than the picture, with the same low light but even: a sun instead of a window."""
    start(name, size, samples)
    looks = globals()[name]()
    studio()
    for thing in [t for t in bpy.data.objects if t.type == 'LIGHT']:
        bpy.data.objects.remove(thing)
    sun = bpy.data.lights.new('sun', 'SUN')
    sun.energy, sun.angle = 3.6, math.radians(12)
    thing = bpy.data.objects.new('sun', sun)
    thing.matrix_world = Vector((5., 4.2, -3.8)).to_track_quat('-Z', 'Y').to_matrix().to_4x4()
    thing.visible_glossy = False
    bpy.context.collection.objects.link(thing)
    room('#e8e6e1', .6, sides=False)
    if name in CLEAR:
        paper = Look('paper', .9, Base_Color='#f4f3ef')
        put(board(9, 9, .01, {'face': paper, 'edge': paper}), z=-.005)
    for n in range(3 if name in CLEAR else 1):  # one clear sheet alone has hardly any colour
        put(board(8, 8, THICK[name], looks), z=.006 + n * (THICK[name] + .002))
    lens = bpy.data.cameras.new('camera')
    lens.type, lens.ortho_scale = 'ORTHO', 3.
    eye = bpy.data.objects.new('camera', lens)
    eye.location = (0, 0, 6)
    bpy.context.collection.objects.link(eye)
    bpy.context.scene.camera = eye
    if name == 'denim':
        bpy.context.scene.cycles.filter_width = 2.4  # threads this thin weigh too much if each one is sharp
    return shoot()


def turn(name, size=(560, 374), samples=220):
    start(name, size, samples)
    looks = globals()[name]()
    studio()
    thing = sample(name, looks, THICK[name])
    fit_turn(thing)
    w, h = size
    sheet = np.ones((h * 6, w * 6, 4), np.float32)
    for n in range(36):
        put(thing, turn=n * 10)
        row, column = divmod(n, 6)
        # Blender counts the rows of an image from the bottom.
        sheet[(5 - row) * h:(6 - row) * h, column * w:(column + 1) * w] = shoot()
    return sheet


VIEWS = {'photo': (photo, '', 90), 'top': (top, '-top', 60), 'turn': (turn, '-turn', 450), 'close': (close, '-close', 160)}


def main():
    global SCANS
    asked = argparse.ArgumentParser(prog='material_samples.py')
    asked.add_argument('folder')
    asked.add_argument('materials', nargs='*', default=[])
    asked.add_argument('--scans')
    asked.add_argument('--views', nargs='+', choices=VIEWS, default=list(VIEWS))
    asked.add_argument('--draft', action='store_true', help='small and quick, to look at an arrangement')
    asked = asked.parse_args(sys.argv[sys.argv.index('--') + 1:])
    SCANS = asked.scans
    asked.folder = os.path.abspath(asked.folder)  # Blender would count a relative one from the root of the disk
    for name in asked.materials or THICK:
        for view in asked.views:
            make, end, most = VIEWS[view]
            began = time.time()
            pixels = make(name, **({} if not asked.draft else dict(samples=24) if view == 'turn' else dict(size=(720, 480), samples=96)))
            if (name, view) == ('denim', 'top'):
                most = 90  # every thread is a line, and with less the twill is lost
            print(f'{name}{end}: {keep(pixels, f"{asked.folder}/{name}{end}.webp", most)}, {time.time() - began:.0f} s', flush=True)


main()
