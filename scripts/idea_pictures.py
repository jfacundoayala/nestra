"""
The pictures of Inspire: every written idea, finished, in every material.
They are our own renders, made to look like photos. The light of the room and the printed photos
come from the free (CC0) files that Blender brings, so there are no photo rights to ask for.

    blender -b --factory-startup -P scripts/idea_pictures.py -- <folder> [idea] [material] [--scans FOLDER]

With --scans, denim and leather also take the light and dark places of two photographs of real ones,
denim_fabric_04 and leather_white from https://polyhaven.com (CC0, 1K JPG, one folder each).
They stay out of the repository. Without the folder, every surface is drawn here.

One unit is 100 mm, so the parts have the sizes of web/src/data/ideas.ts.
"""
import functools
import glob
import math
import os
import random
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector, noise as cloud

# Paint and paper as they look beside a window, less bright than on a screen.
LILAC, YELLOW, GREEN, BRICK, INK, CREAM, BLUE = '#8d7f9b', '#c0954a', '#54695b', '#803629', '#2a2120', '#e9e1d0', '#4f6c86'
BONE, CLAY, STONE, KRAFT = '#d6ccba', '#996247', '#857f73', '#b08a60'
THICK = {'mdf': .03, 'eucalyptus': .15, 'greyboard': .02, 'acrylic': .03, 'ceramic': .08, 'marble': .2,
         'plywood': .18, 'melamine': .18, 'osb': .09, 'fibercement': .08, 'granite': .2, 'glass': .04, 'pvc': .03, 'aluminium': .01,
         'denim': .01, 'fauxleather': .01, 'tarp': .01, 'leather': .02}
FAUX, TARP = '#184a38', '#cc9500'  # bottle green and yellow, so that nobody takes one for the other
THREAD = {'denim': '#d08a3a', 'fauxleather': '#e4dcc6', 'tarp': '#f1efe8', 'leather': '#ead9bb'}
SCANS = None  # the folder of the photographs of real surfaces, if there is one
SKIES = os.path.join(bpy.utils.system_resource('DATAFILES'), 'studiolights', 'world')
WALL = 1.2  # how far the wall is when something hangs on it
SIZE, SAMPLES, MARGIN = (1200, 900), 64, .075
HAND = random.Random()  # nothing made by hand is perfectly straight


def rgb(code):
    """Screen colour to the linear light that Blender works with."""
    values = [int(code[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in values]


# ---------------------------------------------------------------- materials

class Nodes:
    def __init__(self, name, source='Object'):
        self.source = source  # 'UV' goes along a piece that bends
        self.mat = bpy.data.materials.new(name)
        self.mat.use_nodes = True
        self.tree = self.mat.node_tree
        self.main = next(n for n in self.tree.nodes if n.type == 'BSDF_PRINCIPLED')
        self.out = next(n for n in self.tree.nodes if n.type == 'OUTPUT_MATERIAL')
        self.where = self.add('ShaderNodeTexCoord')
        # Each part comes from another place of the sheet.
        self.apart = self.add('ShaderNodeVectorMath', operation='SCALE')
        self.apart.inputs[0].default_value = (37, 23, 11)
        self.link(self.add('ShaderNodeObjectInfo').outputs['Random'], self.apart.inputs['Scale'])

    def add(self, kind, **settings):
        node = self.tree.nodes.new(kind)
        for key, value in settings.items():
            if hasattr(node, key):
                setattr(node, key, value)
            else:
                node.inputs[key.replace('_', ' ')].default_value = value
        return node

    def link(self, a, b):
        self.tree.links.new(a, b)

    def put(self, value, socket):
        """A number, a screen colour or the output of another node."""
        if isinstance(value, str):
            socket.default_value = (*rgb(value), 1)
        elif isinstance(value, (int, float)):
            socket.default_value = value
        else:
            self.link(value, socket)

    def spot(self, *scale, turn=0.):
        around, place = self.add('ShaderNodeVectorRotate', rotation_type='Z_AXIS', Angle=turn), self.add('ShaderNodeMapping', Scale=scale)
        self.link(self.where.outputs[self.source], around.inputs['Vector'])
        self.link(around.outputs[0], place.inputs['Vector'])
        self.link(self.apart.outputs[0], place.inputs['Location'])
        return place.outputs['Vector']

    def noise(self, scale, turn=0., **settings):
        node = self.add('ShaderNodeTexNoise', **settings)
        self.link(self.spot(*scale, turn=turn), node.inputs['Vector'])
        return node.outputs['Fac']

    def axis(self, name, source='Object'):
        axes = self.add('ShaderNodeSeparateXYZ')
        self.link(self.where.outputs[source], axes.inputs['Vector'])
        return axes.outputs[name]

    def blend(self, a, b, factor, how='MIX'):
        node = self.add('ShaderNodeMix', data_type='RGBA', blend_type=how)
        for value, socket in ((factor, 0), (a, 6), (b, 7)):
            self.put(value, node.inputs[socket])
        return node.outputs[2]

    def sums(self, how, a, b=0.):
        node = self.add('ShaderNodeMath', operation=how)
        self.put(a, node.inputs[0])
        self.put(b, node.inputs[1])
        return node.outputs[0]

    def between(self, source, low, high, start=.3, end=.7):
        """The same wave, now from `low` to `high`."""
        node = self.add('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP')
        for key, value in (('Value', source), ('From Min', start), ('From Max', end), ('To Min', low), ('To Max', high)):
            self.put(value, node.inputs[key])
        return node.outputs[0]

    def ramp(self, source, *stops):
        node = self.add('ShaderNodeValToRGB')
        while len(node.color_ramp.elements) < len(stops):
            node.color_ramp.elements.new(.5)
        for element, (at, color) in zip(node.color_ramp.elements, stops):
            element.position, element.color = at, (*rgb(color), 1)
        self.link(source, node.inputs['Fac'])
        return node.outputs['Color']

    def bump(self, source, strength, distance=.01):
        node = self.add('ShaderNodeBump', Strength=strength, Distance=distance)
        self.link(source, node.inputs['Height'])
        self.link(node.outputs['Normal'], self.main.inputs['Normal'])

    def let_through(self, shader, tint):
        """The light of the room goes straight through, so what is under the glass is not dark."""
        ray, through, out = self.add('ShaderNodeLightPath'), self.add('ShaderNodeBsdfTransparent'), self.add('ShaderNodeMixShader')
        through.inputs[0].default_value = (*rgb(tint), 1)
        self.link(self.sums('MAXIMUM', ray.outputs['Is Shadow Ray'], ray.outputs['Is Diffuse Ray']), out.inputs[0])
        self.link(shader.outputs[0], out.inputs[1])
        self.link(through.outputs[0], out.inputs[2])
        self.link(out.outputs[0], self.out.inputs['Surface'])

    def finish(self, color, rough):
        self.put(color, self.main.inputs['Base Color'])
        self.put(rough, self.main.inputs['Roughness'])
        return self.mat


def plain(color, rough=.6, grain=.04, **more):
    """One colour, with the small stains and the uneven shine that everything has."""
    n = Nodes(color)
    for key, value in more.items():
        n.main.inputs[key.replace('_', ' ')].default_value = value
    stain = n.noise((1., 1., 1.), Scale=2.3, Detail=6., Roughness=.65)
    n.bump(n.noise((1., 1., 1.), Scale=90., Detail=6.), grain)
    return n.finish(n.blend(color, n.ramp(stain, (.3, '#d8d5d0'), (.65, '#ffffff')), .6, 'MULTIPLY'), n.between(stain, rough * .85, min(1, rough * 1.15)))


def brushed(color, rough=.5):
    """Paint put on by hand: the brush leaves lines, and some places have less."""
    n = Nodes('paint')
    lines = n.noise((.7, 13., 1.), turn=.06, Scale=2.6, Detail=8., Roughness=.7)
    thin = n.noise((.8, 2., 1.), Scale=1.6, Detail=5., Roughness=.6)
    n.bump(lines, .3, .006)
    n.main.inputs['Specular IOR Level'].default_value = .25
    tone = n.blend(color, n.ramp(lines, (.32, '#cfcac4'), (.6, '#ffffff')), .55, 'MULTIPLY')
    return n.finish(n.blend(tone, n.ramp(thin, (.3, '#d9d5cf'), (.6, '#ffffff')), .8, 'MULTIPLY'), n.between(lines, rough + .1, rough - .08))


def paper(color='#efebe1', rough=.93):
    n = Nodes('paper')
    pulp, fibre = n.noise((1., 1., 1.), Scale=5., Detail=8., Roughness=.75), n.noise((3., 9., 3.), Scale=9., Detail=6., Roughness=.7)
    n.bump(fibre, .14, .006)
    return n.finish(n.blend(color, n.ramp(pulp, (.32, '#dfdbd4'), (.62, '#ffffff')), .5, 'MULTIPLY'), rough)


def pages():
    """The side of many sheets together."""
    n = Nodes('pages')
    lines = n.noise((.35, .35, 34.), Scale=3., Detail=6., Roughness=.7)
    n.bump(lines, .5, .006)
    return n.finish(n.ramp(lines, (.35, '#b3a68d'), (.55, '#e3dac6')), .95)


def cloth(color):
    n = Nodes('cloth')
    weave = n.sums('MULTIPLY', n.noise((60., 5., 60.), Scale=2.), n.noise((5., 60., 5.), Scale=2.))
    worn = n.noise((1., 1., 1.), Scale=3., Detail=6., Roughness=.7)
    n.bump(weave, .4, .008)
    return n.finish(n.blend(color, n.ramp(worn, (.3, '#cfcac4'), (.65, '#ffffff')), .7, 'MULTIPLY'), .85)


def wool(color):
    """A knitted jumper: rows of stitches, and loose hairs over them."""
    n = Nodes('wool')
    stitch = n.sums('ADD', n.sums('MULTIPLY', n.sums('SINE', n.sums('MULTIPLY', n.axis('X'), 150.)), .3), n.sums('MULTIPLY', n.sums('SINE', n.sums('MULTIPLY', n.axis('Y'), 110.)), .2))
    hair, worn = n.noise((1., 1., 1.), Scale=30., Detail=8., Roughness=.8, Distortion=1.5), n.noise((1., 1., 1.), Scale=1.6, Detail=5., Roughness=.6)
    knit = n.sums('ADD', n.sums('ADD', stitch, .5), hair)
    n.bump(knit, .8, .022)
    n.main.inputs['Sheen Weight'].default_value = .3
    tone = n.blend(color, n.ramp(n.sums('DIVIDE', knit, 2.), (.25, '#8f8a84'), (.65, '#ffffff')), .75, 'MULTIPLY')
    return n.finish(n.blend(tone, n.ramp(worn, (.3, '#d5d0ca'), (.65, '#ffffff')), .7, 'MULTIPLY'), 1.)


def felt(color):
    n = Nodes('felt')
    hair = n.noise((1., 1., 1.), Scale=26., Detail=9., Roughness=.8, Distortion=1.8)
    n.bump(hair, .8, .02)
    n.main.inputs['Sheen Weight'].default_value = .35
    return n.finish(n.blend(color, n.ramp(hair, (.3, '#a9a39c'), (.6, '#ffffff')), .8, 'MULTIPLY'), 1.)


def clay(color, foot=0., raw=False):
    """Stoneware: uneven glaze with iron specks, and `foot` is how high the bare clay goes. Raw is a clay pot without glaze."""
    n = Nodes('clay')
    pool, wheel = n.noise((1., 1., 1.), Scale=3.2, Detail=6., Roughness=.6), n.noise((.5, .5, 11.), Scale=2.4, Detail=4., Roughness=.6)
    grit = n.noise((1., 1., 1.), Scale=34., Detail=3., Roughness=.6)
    if raw:
        n.bump(n.blend(wheel, grit, .4), .35, .012)
        chalk = n.blend(color, '#d2b8a0', n.between(pool, 0., .5, .48, .75))
        return n.finish(n.blend(chalk, n.ramp(grit, (.3, '#c4bab2'), (.6, '#ffffff')), .7, 'MULTIPLY'), .92)
    n.bump(n.blend(wheel, pool, .5), .3, .02)
    glaze = n.blend(color, n.ramp(pool, (.3, '#cdc5ba'), (.62, '#ffffff')), .7, 'MULTIPLY')
    glaze = n.blend(glaze, '#4b3a2c', n.between(grit, 0., .75, .665, .71))
    bare = n.sums('LESS_THAN', n.sums('ADD', n.axis('Z'), n.sums('MULTIPLY', pool, .04)), foot + .02) if foot else 0.
    return n.finish(n.blend(glaze, n.blend('#9a7455', '#7f5c42', pool), bare), n.sums('MAXIMUM', n.between(pool, .2, .36), n.sums('MULTIPLY', bare, .9)) if foot else n.between(pool, .2, .36))


def foliage(color, young='#8f9a4e'):
    """Two greens, a lighter nerve in the middle, and some light goes through."""
    n = Nodes('leaf')
    apart, age = n.add('ShaderNodeSeparateXYZ'), n.add('ShaderNodeObjectInfo').outputs['Random']
    n.link(n.where.outputs['UV'], apart.inputs['Vector'])
    middle = n.sums('ABSOLUTE', n.sums('SUBTRACT', apart.outputs['X'], .5))
    veins = n.sums('SINE', n.sums('MULTIPLY', n.sums('SUBTRACT', apart.outputs['Y'], n.sums('MULTIPLY', middle, .35)), 75.))
    tone = n.blend(color, young, n.sums('MULTIPLY', n.sums('ADD', age, n.between(apart.outputs['Y'], 0., .5, .3, 1.)), .4))
    tone = n.blend(tone, n.ramp(n.noise((1., 1., 1.), Scale=6., Detail=5.), (.3, '#a8a8a0'), (.65, '#ffffff')), .8, 'MULTIPLY')
    tone = n.blend(tone, '#b9c08f', n.between(middle, .55, 0., .012, .05))
    n.bump(veins, .18, .006)
    n.finish(tone, .42)
    through, mix = n.add('ShaderNodeBsdfTranslucent'), n.add('ShaderNodeMixShader')
    n.link(n.blend(tone, '#c3cf5e', .35), through.inputs[0])
    mix.inputs[0].default_value = .25
    n.link(n.main.outputs[0], mix.inputs[1])
    n.link(through.outputs[0], mix.inputs[2])
    n.link(mix.outputs[0], n.out.inputs['Surface'])
    return n.mat


def steel(color='#b8b1a6', rough=.3):
    n = Nodes('steel')
    n.main.inputs['Metallic'].default_value = 1
    worn = n.noise((1., 1., 1.), Scale=9., Detail=6., Roughness=.7)
    return n.finish(color, n.between(worn, rough * .94, rough * 1.08))


def planks():
    """The table and the shelf: old walnut boards, with oil."""
    n = Nodes('planks')
    wide = n.sums('ADD', n.sums('DIVIDE', n.axis('Y'), 1.9), .5)
    each = n.add('ShaderNodeTexWhiteNoise', noise_dimensions='1D')
    n.link(n.sums('FLOOR', wide), each.inputs['W'])
    moved = n.add('ShaderNodeVectorMath', operation='MULTIPLY_ADD')
    n.link(each.outputs['Color'], moved.inputs[0])
    moved.inputs[1].default_value = (60, 8, 30)
    n.link(n.where.outputs['Object'], moved.inputs[2])

    def grain(scale, **settings):
        place, node = n.add('ShaderNodeMapping', Scale=scale), n.add('ShaderNodeTexNoise', **settings)
        n.link(moved.outputs[0], place.inputs['Vector'])
        n.link(place.outputs['Vector'], node.inputs['Vector'])
        return node.outputs['Fac']
    rings, pores = grain((.14, 1.7, 1.7), Scale=2.2, Detail=12., Roughness=.66, Distortion=.8), grain((.5, 26., 26.), Scale=3., Detail=6., Roughness=.6)
    tone = n.ramp(rings, (.3, '#4a3222'), (.5, '#6a4b32'), (.7, '#876243'))
    years = n.sums('SINE', n.sums('MULTIPLY', grain((.1, 1.1, 1.1), Scale=1.5, Detail=3., Roughness=.45, Distortion=.4), 150.))
    tone = n.blend(tone, n.ramp(years, (0, '#ffffff'), (1, '#8d7765')), .5, 'MULTIPLY')
    tone = n.blend(tone, n.ramp(pores, (.38, '#4a382b'), (.5, '#ffffff')), .7, 'MULTIPLY')
    tone = n.blend(tone, n.ramp(each.outputs['Value'], (0, '#c9beb4'), (1, '#ffffff')), .8, 'MULTIPLY')
    gap = n.sums('LESS_THAN', n.sums('PINGPONG', wide, .5), .0045)
    worn = n.noise((1., 1., 1.), Scale=.9, Detail=7., Roughness=.65)
    n.bump(n.sums('SUBTRACT', pores, n.sums('MULTIPLY', gap, 3.)), .2, .01)
    return n.finish(n.blend(tone, '#150e0a', gap), n.between(worn, .36, .58))


def plaster():
    n = Nodes('plaster')
    old, trowel = n.noise((1., 1., 1.), Scale=.4, Detail=9., Roughness=.62), n.noise((1., 1., 1.), Scale=5., Detail=10., Roughness=.68)
    n.bump(trowel, .3, .03)
    return n.finish(n.ramp(old, (.3, '#aaa295'), (.7, '#c6beb1')), .92)


def tiles(color='#d3d6cd', wide=2., tall=1.):
    """Glazed tiles on a wall, each one a little different, with their joints."""
    n = Nodes('tiles')
    place, each = n.add('ShaderNodeCombineXYZ'), n.add('ShaderNodeTexBrick', offset=.5, Scale=1., Brick_Width=wide, Row_Height=tall, Mortar_Size=.022, Mortar_Smooth=.25, Bias=-.1)
    n.link(n.axis('X'), place.inputs[0])
    n.link(n.axis('Z'), place.inputs[1])
    n.link(place.outputs[0], each.inputs['Vector'])
    for name, shade in (('Color1', color), ('Color2', '#bcc3b8'), ('Mortar', '#a9a69c')):
        n.put(shade, each.inputs[name])
    glaze, joint = n.noise((1., 1., 1.), Scale=2.2, Detail=3.), each.outputs['Fac']
    n.bump(n.sums('SUBTRACT', n.sums('MULTIPLY', glaze, .35), joint), .35, .03)
    return n.finish(n.blend(each.outputs['Color'], n.ramp(glaze, (.3, '#e4e2dc'), (.65, '#ffffff')), .8, 'MULTIPLY'), n.between(joint, .16, .9, 0., 1.))


def concrete():
    """A floor of smooth cement, with its stains and its small pores."""
    n = Nodes('concrete')
    stain, sand = n.noise((1., 1., 1.), Scale=.55, Detail=9., Roughness=.62), n.noise((1., 1., 1.), Scale=26., Detail=5., Roughness=.7)
    pores = n.between(n.noise((1., 1., 1.), Scale=11., Detail=2.), 1., 0., .27, .31)
    n.bump(n.sums('SUBTRACT', n.sums('MULTIPLY', sand, .4), pores), .3, .02)
    tone = n.blend(n.ramp(stain, (.28, '#5f6061'), (.5, '#737475'), (.72, '#858585')), n.ramp(sand, (.3, '#dddcd8'), (.65, '#ffffff')), .8, 'MULTIPLY')
    return n.finish(n.blend(tone, '#444545', n.sums('MULTIPLY', pores, .5)), n.between(stain, .75, .5))


def clear(name, color='#ffffff', bend=1.5, rough=0., waves=0.):
    """Thin glass, water or ice: `bend` is how much it bends the light."""
    n = Nodes(name)
    n.main.inputs['Transmission Weight'].default_value, n.main.inputs['IOR'].default_value = 1, bend
    if waves:
        n.bump(n.noise((1., 1., 1.), Scale=7., Detail=4., Roughness=.6), waves, .03)
    n.let_through(n.main, color)
    return n.finish(color, rough)


def earth():
    """Black soil, still a bit damp."""
    n = Nodes('earth')
    lumps, dust = n.noise((1., 1., 1.), Scale=5., Detail=9., Roughness=.75), n.noise((1., 1., 1.), Scale=40., Detail=5., Roughness=.8)
    n.bump(dust, .7, .03)
    return n.finish(n.blend(n.ramp(lumps, (.32, '#1c130d'), (.52, '#33241a'), (.7, '#4d3a2a')), n.ramp(dust, (.35, '#8d857d'), (.6, '#ffffff')), .8, 'MULTIPLY'), .95)


def juicy(color, tip):
    """The skin of a succulent: pale powder over it, and another colour at the tip."""
    n = Nodes('juicy')
    apart = n.add('ShaderNodeSeparateXYZ')
    n.link(n.where.outputs['UV'], apart.inputs['Vector'])
    powder = n.noise((1., 1., 1.), Scale=7., Detail=6., Roughness=.65)
    n.main.inputs['Subsurface Weight'].default_value, n.main.inputs['Subsurface Scale'].default_value = .12, .04
    tone = n.blend(color, n.ramp(powder, (.3, '#b9beb2'), (.65, '#ffffff')), .7, 'MULTIPLY')
    return n.finish(n.blend(tone, tip, n.between(apart.outputs['Y'], 0., .85, .8, 1.)), .5)


@functools.lru_cache
def strands(size=2048, wide=5.):
    """The face of an OSB board, colour and height: flakes of wood pressed one over the other. It repeats without a seam."""
    rng = np.random.default_rng(5)
    unit = size / wide
    art, tall = np.ones((size, size, 3)) * screen('#a5814f'), np.zeros((size, size))
    tones = [screen(c) for c in ('#b8915c', '#c4a06c', '#cfae7c', '#ad8650', '#bd9862', '#c9a877', '#a07a48')]

    def wave(count, step):
        """Uneven values, one for each pixel, with small and big changes."""
        return sum(np.interp(np.arange(count) / s, np.arange(count // s + 2), rng.uniform(-1, 1, count // s + 2)) * w for s, w in step)
    for _ in range(2600):
        long = rng.uniform(.35, 1.35) * unit
        across = min(long * .6, rng.gamma(2.2, .075) * unit + .05 * unit)
        turn, reach = rng.normal(0, .55) if rng.random() < .8 else rng.uniform(0, 3.2), int(long / 2 + across / 2) + 8
        y, x = np.mgrid[-reach:reach, -reach:reach]
        u, v = x * math.cos(turn) + y * math.sin(turn), y * math.cos(turn) - x * math.sin(turn)
        row, column = np.clip(v + reach * 1.5, 0, reach * 3 - 1).astype(int), np.clip(u + reach * 1.5, 0, reach * 3 - 1).astype(int)
        torn, side = wave(reach * 3, ((3, .5), (14, 1.))), wave(reach * 3, ((9, .4), (60, 1.)))
        bent = np.clip(v + reach * 1.5 + side[column] * 5, 0, reach * 3 - 1).astype(int)
        fibre = wave(reach * 3, ((1, .5), (4, .7), (22, .8)))[bent]
        far = np.maximum(np.abs(v + side[column] * across * .06) - across / 2 * (1 - rng.uniform(0, .5) * np.abs(u / long)), np.abs(u) - long / 2 + (torn[row] - .5) * across * .22)
        shade = 1 + .1 * fibre + .03 * side[column]
        flake = tones[rng.integers(len(tones))] * rng.uniform(.88, 1.06) * shade[..., None]
        alpha, near = np.clip(.5 - far / 1.6, 0, 1), np.clip(1 - (far - 1) / 5, 0, 1) * (far > 0)
        rows, columns = np.ix_((rng.integers(size) + np.arange(-reach, reach)) % size, (rng.integers(size) + np.arange(-reach, reach)) % size)
        under = art[rows, columns] * (1 - .16 * near)[..., None]  # a soft shadow on what is below
        art[rows, columns] = under * (1 - alpha)[..., None] + flake * alpha[..., None]
        level = tall[rows, columns]
        tall[rows, columns] = level * (1 - alpha) + (level * .55 + rng.uniform(.1, .5) + .05 * fibre) * alpha
    return np.clip(art, 0, 1), np.repeat((tall / tall.max())[..., None], 3, axis=2)


def sheet_material(kind, calm=False):
    """`calm` is a stone without polish and with finer grains, to write on it."""
    if kind in SOFT:
        return soft_material(kind)
    n, high = Nodes(kind), THICK[kind]
    noise, blend, sums, rough = n.noise, n.blend, n.sums, .5
    flat = sums('GREATER_THAN', sums('ABSOLUTE', n.axis('Z', 'Normal')), .7)

    def bands(*stops):
        """What the edge shows from one face of the sheet to the other."""
        color = n.ramp(sums('DIVIDE', n.axis('Z'), high), *stops)
        color.node.color_ramp.interpolation = 'CONSTANT'
        return color

    if kind == 'mdf':  # pressed fibres, and an edge that the laser left dark
        fibre, speck = noise((5., 9., 5.), turn=.6, Scale=9., Detail=8., Roughness=.75), noise((1., 1., 1.), Scale=60., Detail=6., Roughness=.75)
        mottle = noise((1., 1., 1.), Scale=2.4, Detail=5.)
        face = blend(n.ramp(fibre, (.3, '#86694a'), (.5, '#9c7d5a'), (.7, '#ae906c')), n.ramp(speck, (.3, '#a89a8a'), (.5, '#ffffff')), .55, 'MULTIPLY')
        face = blend(face, n.ramp(mottle, (.3, '#d9d2ca'), (.7, '#ffffff')), .7, 'MULTIPLY')
        edge, rough = n.ramp(speck, (.35, '#2e1c10'), (.65, '#55371f')), .72
        n.bump(fibre, .12)
    elif kind == 'greyboard':  # old paper pressed again: even, with loose fibres of other tones
        pulp, mottle = noise((1., 1., 1.), Scale=34., Detail=6., Roughness=.75), noise((1., 1., 1.), Scale=1.8, Detail=3.)
        dark, pale = noise((5., 16., 5.), turn=.9, Scale=7., Detail=2.), noise((16., 5., 5.), turn=.4, Scale=6., Detail=2.)
        face = blend(n.ramp(pulp, (.3, '#746c60'), (.7, '#8d8577')), n.ramp(mottle, (.3, '#eeebe6'), (.7, '#ffffff')), .8, 'MULTIPLY')
        face = blend(blend(face, '#554c41', n.between(dark, 0., .55, .64, .7)), '#aca394', n.between(pale, 0., .6, .64, .7))
        edge, rough = n.ramp(noise((2., 2., 30.), Scale=5., Detail=5.), (.35, '#5f574c'), (.65, '#847b6d')), .95
        n.bump(pulp, .2)
    elif kind == 'acrylic':
        n.main.inputs['IOR'].default_value, n.main.inputs['Transmission Weight'].default_value = 1.49, .9
        face, edge, rough = '#8fd6d4', '#1f9c98', .03
    elif kind == 'eucalyptus':
        rings, pores = noise((.3, 3.4, 3.4), Scale=2.2, Detail=9., Roughness=.6, Distortion=.9), noise((.7, 26., 26.), Scale=3., Detail=6., Roughness=.6)
        face = blend(n.ramp(rings, (.28, '#875c42'), (.5, '#a37857'), (.72, '#b99170')), n.ramp(pores, (.36, '#8a6a54'), (.52, '#ffffff')), .5, 'MULTIPLY')
        edge, rough = blend(face, '#8a5a3c', .5), .5
        n.bump(pores, .15)
    elif kind == 'ceramic':  # blue glaze over clay
        pool, wave = noise((1., 1., 1.), Scale=5., Detail=8., Roughness=.7), noise((1., 1., 1.), Scale=2.8, Detail=1.)
        face = blend(n.ramp(pool, (.3, '#5d7b9c'), (.7, '#6b88a7')), '#2f4056', n.between(noise((1., 1., 1.), Scale=40., Detail=2.), 0., .5, .69, .74))
        edge, rough = n.ramp(noise((1., 1., 1.), Scale=30., Detail=5.), (.3, '#8d6048'), (.7, '#ab7e62')), .16
        n.bump(wave, .12, .03)
    elif kind == 'marble':  # soft clouds, and a few veins that come and go
        def vein(scale, width, turn, **settings):
            far = sums('ABSOLUTE', sums('SUBTRACT', noise(scale, turn=turn, **settings), .5))
            return sums('MULTIPLY', n.between(far, 1., 0., 0., width), n.between(noise((1., 1., 1.), Scale=1.4, Detail=3.), 0., 1., .42, .62))
        soft = noise((.7, 1.9, 1.), turn=.7, Scale=1.3, Detail=8., Roughness=.6, Distortion=.6)
        face = n.ramp(soft, (.3, '#b9b7b4'), (.48, '#dcdad6'), (.62, '#e9e7e2'))
        face = blend(face, '#7e7d7e', sums('MULTIPLY', vein((.35, 1.3, .7), .035, .75, Scale=1.5, Detail=5., Roughness=.55, Distortion=.5), .75))
        face = edge = blend(face, '#8f8c8a', sums('MULTIPLY', vein((.9, 2., 1.), .012, .5, Scale=2.6, Detail=6., Roughness=.6, Distortion=.4), .6))
        rough = n.between(soft, .18, .28)
    elif kind == 'plywood':  # veneer peeled from a log: the rings draw long waves
        rings = sums('SINE', sums('MULTIPLY', noise((.16, .8, .8), Scale=1.5, Detail=2.5, Roughness=.42), 95.))
        fibre = noise((.5, 16., 16.), Scale=3., Detail=5.)
        face = blend(n.ramp(fibre, (.3, '#bf9a66'), (.7, '#d8bb8a')), '#a9793f', sums('MULTIPLY', sums('SMOOTH_MAX', rings, .0), .34))
        layer = bands(*[(i / 7, '#cfae7c' if i % 2 == 0 else '#8f6540') for i in range(7)])
        edge = blend(layer, n.ramp(noise((4., 4., 40.), Scale=4., Detail=4.), (.3, '#a89d90'), (.65, '#ffffff')), .8, 'MULTIPLY')
        n.bump(fibre, .1)
    elif kind == 'melamine':  # white faces, and chipboard inside
        face = '#e9e7e1'
        bits, pick = n.add('ShaderNodeTexVoronoi', Scale=36.), n.add('ShaderNodeSeparateColor')
        n.link(n.spot(1., 1., 2.4), bits.inputs['Vector'])
        n.link(bits.outputs['Color'], pick.inputs[0])
        chips = n.ramp(pick.outputs[0], (0, '#957a59'), (.5, '#a98e69'), (1, '#bfa783'))
        chips = blend(chips, n.ramp(noise((3., 3., 9.), Scale=16., Detail=6., Roughness=.75), (.36, '#8f7c68'), (.55, '#ffffff')), .8, 'MULTIPLY')
        edge, rough = blend(chips, face, bands((0, '#ffffff'), (.075, '#000000'), (.925, '#ffffff'))), .34
        n.bump(noise((1., 1., 1.), Scale=50., Detail=3.), .05)
    elif kind == 'osb':
        art, tall = strands()
        flakes, height = (n.add('ShaderNodeTexImage', image=picture(layer), extension='REPEAT') for layer in (art, tall))
        for texture in (flakes, height):
            n.link(n.spot(.2, .2, .2), texture.inputs['Vector'])
        face = blend(flakes.outputs['Color'], n.ramp(noise((1., 1., 1.), Scale=1.1, Detail=6.), (.3, '#cdbfae'), (.65, '#ffffff')), .8, 'MULTIPLY')
        # Where it was cut the flakes are seen from the side: long thin lines, and a dark gap here and there.
        layers, gaps = noise((.5, .5, 34.), Scale=2., Detail=3., Roughness=.5, Distortion=.3), noise((1.1, 1.1, 22.), Scale=2.6, Detail=2., Roughness=.4)
        edge = blend(n.ramp(layers, (.34, '#8a6438'), (.46, '#b48b58'), (.56, '#9c7343'), (.68, '#cfae7c')), '#33200f', n.between(gaps, 0., .85, .6, .66))
        rough = .62
        n.bump(sums('MULTIPLY', height.outputs['Color'], flat), .55, .025)
    elif kind == 'fibercement':
        stain, grit = noise((1., 1., 1.), Scale=1.3, Detail=7., Roughness=.65), noise((1., 1., 1.), Scale=60., Detail=5., Roughness=.7)
        face = blend(n.ramp(stain, (.3, '#8b8c89'), (.7, '#acada8')), n.ramp(grit, (.3, '#c4c4c2'), (.55, '#ffffff')), .8, 'MULTIPLY')
        edge, rough = n.ramp(noise((3., 3., 40.), Scale=3., Detail=4.), (.3, '#6d6f6d'), (.7, '#90928f')), .92
        n.bump(grit, .22)
    elif kind == 'granite':  # crystals of black mica, grey quartz and pale feldspar, big and small together and none equal to the next
        def crystals(scale, *stops):
            node, wobble = n.add('ShaderNodeTexVoronoi', Scale=scale), n.add('ShaderNodeTexNoise', Scale=scale * 1.6, Detail=2.)
            n.link(n.spot(1., 1., 1.), wobble.inputs['Vector'])
            shift = n.add('ShaderNodeMix', data_type='RGBA', blend_type='LINEAR_LIGHT')
            shift.inputs[0].default_value = .35 / scale
            n.link(n.spot(1., 1., 1.), shift.inputs[6])
            n.link(wobble.outputs['Color'], shift.inputs[7])
            n.link(shift.outputs[2], node.inputs['Vector'])
            pick = n.add('ShaderNodeSeparateColor')
            n.link(node.outputs['Color'], pick.inputs[0])
            mineral = n.ramp(pick.outputs[0], *stops)
            mineral.node.color_ramp.interpolation = 'CONSTANT'
            return blend(mineral, n.ramp(pick.outputs[1], (0, '#a5a2a0'), (1, '#ffffff')), .8, 'MULTIPLY')
        if calm:
            big = crystals(44., (0, '#232326'), (.45, '#2e2e32'), (.8, '#3d3c3f'), (.955, '#77706b'))
            small = crystals(90., (0, '#1f1f22'), (.55, '#343338'), (.94, '#6b6560'))
        else:
            big = crystals(38., (0, '#1d1d20'), (.2, '#4b4a4c'), (.4, '#747170'), (.62, '#948c87'), (.84, '#b5aaa3'))
            small = crystals(88., (0, '#161618'), (.36, '#55534f'), (.58, '#827c78'), (.8, '#aaa099'), (.95, '#c9c1ba'))
        face = edge = blend(small, big, n.between(noise((1., 1., 1.), Scale=16., Detail=4., Roughness=.7), 0., 1., .47, .51))
        rough = .5 if calm else .16
    elif kind == 'pvc':  # white and matte, with fine foam where it was cut
        foam = noise((1., 1., 1.), Scale=90., Detail=4., Roughness=.7)
        face, edge, rough = '#e8e7e2', n.ramp(foam, (.36, '#aeaca4'), (.6, '#dcdad3')), .55
        n.bump(foam, .08)
    elif kind == 'aluminium':  # brushed: fine lines along the sheet
        lines = noise((.1, 14., 1.), Scale=16., Detail=12., Roughness=.8)
        face, edge = n.ramp(lines, (.32, '#a9a8a6'), (.68, '#ebeae7')), '#dddcd9'
        n.main.inputs['Metallic'].default_value = 1
        n.main.inputs['Anisotropic'].default_value = .5
        along = n.add('ShaderNodeVectorTransform', vector_type='VECTOR', convert_from='OBJECT', convert_to='WORLD')
        along.inputs[0].default_value = (1, 0, 0)
        n.link(along.outputs[0], n.main.inputs['Tangent'])
        rough = n.between(lines, .38, .52)
        n.bump(lines, .15, .004)
    if kind == 'glass':
        face, edge = '#f6fcf9', None
    if kind == 'acrylic':
        n.let_through(n.main, '#a9dedb')
    if kind != 'glass':
        return n.finish(blend(edge, face, flat), rough)
    clear, side = n.main, n.add('ShaderNodeBsdfPrincipled', name='side', Roughness=.12, IOR=1.5, Transmission_Weight=.35)
    clear.inputs['Transmission Weight'].default_value, clear.inputs['IOR'].default_value = 1, 1.52
    side.inputs['Base Color'].default_value = (*rgb('#3f8f76'), 1)
    body = n.add('ShaderNodeMixShader')
    n.link(flat, body.inputs[0])
    n.link(side.outputs[0], body.inputs[1])
    n.link(clear.outputs[0], body.inputs[2])
    n.let_through(body, '#f1f8f5')
    return n.finish(face, 0.)


# ----------------------------------------------------------- flat pictures

def picture(pixels):
    """Rows of colour, from the top, as an image."""
    h, w = pixels.shape[:2]
    image = bpy.data.images.new('art', w, h)
    image.pixels.foreach_set(np.dstack([pixels[::-1], np.ones((h, w))]).astype(np.float32).ravel())
    image.pack()
    return image


def printed(pixels, rough=.3, glow=0.):
    """Something printed: rows of colour, from the top. A screen also gives light."""
    n = Nodes('print')
    color = n.add('ShaderNodeTexImage', image=picture(pixels)).outputs['Color']
    if glow:
        n.link(color, n.main.inputs['Emission Color'])
        n.main.inputs['Emission Strength'].default_value, n.main.inputs['Specular IOR Level'].default_value = glow, .15
        color = '#0c0c0e'
    return n.finish(color, rough)


def photo(sky, turn, up, wide, w, h):
    """A real photo: what a camera sees inside one of the round pictures that Blender brings. `wide` is its angle."""
    image = bpy.data.images.load(f'{SKIES}/{sky}.exr', check_existing=True)
    tall, long = image.size[1], image.size[0]
    around = np.empty(long * tall * 4, np.float32)
    image.pixels.foreach_get(around)
    around = around.reshape(tall, long, 4)[..., :3]
    y, x = np.mgrid[0:h, 0:w].astype(np.float64)
    reach = math.tan(math.radians(wide / 2))
    x, y = (x / w * 2 - 1) * reach, (1 - y / h * 2) * reach * h / w
    a = math.radians(up)
    ahead, above = math.cos(a) - y * math.sin(a), math.sin(a) + y * math.cos(a)
    column = ((np.arctan2(x, ahead) / math.tau + turn / 360) % 1) * long - .5
    row = np.clip((np.arctan2(above, np.hypot(x, ahead)) / math.pi + .5) * tall - .5, 0, tall - 1.001)
    c, r = np.floor(column).astype(int), np.floor(row).astype(int)
    # Eased steps between pixels look less like squares than straight ones.
    fc, fr = [(t * t * (3 - 2 * t))[..., None] for t in (column - c, row - r)]
    seen = sum(around[r + i, (c + j) % long] * (fr if i else 1 - fr) * (fc if j else 1 - fc) for i in (0, 1) for j in (0, 1))
    seen = seen / np.percentile(seen, 70) * .5
    seen = np.clip(seen * (1 + seen / 6) / (1 + seen), 0, 1) ** (1 / 2.2)
    return np.clip(seen + np.random.default_rng(1).normal(0, .012, (h, w, 1)), 0, 1)


def canvas(w, h, background):
    y, x = np.mgrid[0:h, 0:w].astype(np.float64)
    return np.ones((h, w, 3)) * screen(background), x / h, y / h


def screen(code):
    return np.array([int(code[i:i + 2], 16) / 255 for i in (1, 3, 5)])


def paint(art, mask, color, soft=.004):
    """`mask` is a distance: negative is inside."""
    alpha = np.clip(.5 - mask / soft, 0, 1)[..., None]
    art[:] = art * (1 - alpha) + screen(color) * alpha


# ------------------------------------------------------------------- shapes

def mesh(name, material, build, at=(0, 0, 0), turn=(0, 0, 0), smooth=False):
    data, shape = bpy.data.meshes.new(name), bmesh.new()
    build(shape)
    bmesh.ops.recalc_face_normals(shape, faces=shape.faces)
    shape.to_mesh(data)
    shape.free()
    if smooth:
        data.shade_smooth()
    thing = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(thing)
    thing.location, thing.rotation_euler = at, [math.radians(a) for a in turn]
    data.materials.append(material)
    return thing


def bevel(thing, width=.006, segments=2):
    edge = thing.modifiers.new('edge', 'BEVEL')
    edge.width, edge.segments, edge.limit_method = width, segments, 'ANGLE'
    return thing


def solid(points, high, material, at=(0, 0, 0), turn=(0, 0, 0), soft=.005, parent=None):
    """A flat shape, cut out of something `high` thick."""
    def build(shape):
        face = shape.faces.new([shape.verts.new((x, y, 0)) for x, y in points])
        up = bmesh.ops.extrude_face_region(shape, geom=[face])['geom']
        bmesh.ops.translate(shape, verts=[v for v in up if isinstance(v, bmesh.types.BMVert)], vec=(0, 0, high))
    one = bevel(mesh('solid', material, build, at, turn, smooth=len(points) > 12), min(soft, high / 3))
    if len(points) > 12:  # round corners, without flat steps
        one.data.set_sharp_from_angle(angle=math.radians(30))
        one.modifiers['edge'].harden_normals = True
    one.parent = parent
    return one


def corners(w, d, radius=0.):
    if not radius:
        return [(-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2)]
    out = []
    for cx, cy, start in ((1, -1, -90), (1, 1, 0), (-1, 1, 90), (-1, -1, 180)):
        for step in range(9):
            a = math.radians(start + step * 11.25)
            out.append((cx * (w / 2 - radius) + radius * math.cos(a), cy * (d / 2 - radius) + radius * math.sin(a)))
    return out


def box(w, d, h, material, at=(0, 0, 0), turn=(0, 0, 0), radius=0., soft=.005, parent=None):
    return solid(corners(w, d, radius), h, material, at, turn, soft, parent)


def circle(r, n=64, cx=0., cy=0.):
    return [(cx + r * math.cos(i * math.tau / n), cy + r * math.sin(i * math.tau / n)) for i in range(n)]


def eased(points, steps=6):
    """A smooth line that goes through all the points."""
    points, out = [Vector(p) for p in points], []
    for i in range(len(points) - 1):
        a, b, c, d = points[max(0, i - 1)], points[i], points[i + 1], points[min(len(points) - 1, i + 2)]
        for k in range(steps):
            t = k / steps
            out.append(b + (c - a) * t / 2 + (a - b * 2.5 + c * 2 - d / 2) * t * t + (b * 1.5 - a / 2 - c * 1.5 + d / 2) * t ** 3)
    return [*out, points[-1]]


def turned(profile, material, at=(0, 0, 0), n=72, parent=None, hand=0.):
    """Something round, like on a potter's wheel. `hand` is how much it moves away from a perfect circle."""
    def build(shape):
        rings = []
        for r, z in profile:
            ring = []
            for i in range(n):
                a = i * math.tau / n
                off = 1 + hand * cloud.noise((math.cos(a) * .9 + at[0] * 7, math.sin(a) * .9, z * 2.2))
                ring.append(shape.verts.new((max(0, r) * off * math.cos(a), max(0, r) * off * math.sin(a), z)))
            rings.append(ring)
        for a, b in zip(rings, rings[1:]):
            for i in range(n):
                shape.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
        bmesh.ops.remove_doubles(shape, verts=shape.verts, dist=1e-5)
    one = mesh('turned', material, build, at, smooth=True)
    one.data.set_sharp_from_angle(angle=math.radians(50))
    one.parent = parent
    return one


def ball(r, material, at, parent=None, rough=0., flat=1., small=3.):
    """`rough` is how much its surface goes in and out, and `small` how many times."""
    def build(shape):
        bmesh.ops.create_icosphere(shape, subdivisions=6 if rough > .1 else 5, radius=r)
        for v in shape.verts:
            v.co *= 1 + rough * cloud.fractal(v.co / r * small + Vector(at) * 9, .8, 2.1, 5 if rough > .1 else 1)
            v.co.z *= flat
    one = mesh('ball', material, build, at, smooth=True)
    one.parent = parent
    return one


def wire(points, r, material, parent=None, at=(0, 0, 0), closed=False, flat=1.):
    """A cord, a stem or a line of ink."""
    curve = bpy.data.curves.new('wire', 'CURVE')
    curve.dimensions, curve.bevel_depth, curve.bevel_resolution = '3D', r, 4
    line = curve.splines.new('POLY')
    line.points.add(len(points) - 1)
    line.use_cyclic_u, line.use_smooth = closed, True
    for point, (x, y, z) in zip(line.points, points):
        point.co = (x, y, z, 1)
    thing = bpy.data.objects.new('wire', curve)
    bpy.context.collection.objects.link(thing)
    curve.materials.append(material)
    thing.parent, thing.location, thing.scale = parent, at, (1, 1, flat)
    return thing


def again(thing, at, size=1., turn=None):
    """One more of the same thing, turned in any way."""
    one = thing.copy()
    bpy.context.collection.objects.link(one)
    one.location, one.scale = at, [size] * 3
    one.rotation_euler = [HAND.uniform(0, math.tau) for _ in range(3)] if turn is None else turn
    return one


def flat_art(w, h, material, parent, lift):
    """A picture on the front of a sheet."""
    def build(shape):
        verts = [shape.verts.new((x * w / 2, y * h / 2, 0)) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        face = shape.faces.new(verts)
        uv = shape.loops.layers.uv.new()
        for loop, at in zip(face.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
            loop[uv].uv = at
    thing = mesh('art', material, build, (0, 0, lift))
    thing.parent = parent
    return thing


def words(text, size, material, parent, at, font='georgiab.ttf'):
    data = bpy.data.curves.new('words', 'FONT')
    data.body, data.size, data.extrude, data.align_x, data.align_y = text, size, .002, 'CENTER', 'CENTER'
    data.font = bpy.data.fonts.load(f'C:/Windows/Fonts/{font}')
    thing = bpy.data.objects.new('words', data)
    bpy.context.collection.objects.link(thing)
    thing.location, thing.parent = at, parent
    data.materials.append(material)
    return thing


def group(at=(0, 0, 0), turn=0, parent=None):
    thing = bpy.data.objects.new('group', None)
    bpy.context.collection.objects.link(thing)
    thing.location, thing.rotation_euler, thing.parent = at, (0, 0, math.radians(turn)), parent
    return thing


def standing(w, h, high, material, at, parent, turn=0):
    """A board on its edge: `at` is the middle of its foot, and its front face looks to -y."""
    return box(w, h, high, material, (at[0], at[1], at[2] + h / 2), (90 + HAND.gauss(0, .12), 0, turn + HAND.gauss(0, .15)), parent=parent)


def lying(w, d, high, material, at, parent, turn=0):
    return box(w, d, high, material, at, (0, 0, turn + HAND.gauss(0, .15)), parent=parent)


def heart(size, cx=0., cy=0.):
    out = []
    for i in range(72):
        a = i * math.tau / 72
        out.append((cx + size * math.sin(a) ** 3, cy + size * (13 * math.cos(a) - 5 * math.cos(2 * a) - 2 * math.cos(3 * a) - math.cos(4 * a)) / 16))
    return out


def star(size, points=5):
    return [((size if i % 2 == 0 else size * .45) * math.sin(i * math.pi / points), (size if i % 2 == 0 else size * .45) * math.cos(i * math.pi / points)) for i in range(points * 2)]


def leaf_shape(size):
    side = [(size * .42 * math.sin(math.pi * k / 16), size * (k / 8 - 1)) for k in range(17)]
    return [*side, *[(-x, y) for x, y in reversed(side[1:-1])]]


# ------------------------------------------------------------------- things

def mug(at, turn=-140):
    glaze = clay(BONE, foot=.07)
    turned(eased([(0, .012), (.3, .012), (.315, 0), (.345, 0), (.375, .05), (.392, .2), (.39, .5), (.394, .77), (.382, .797), (.362, .775), (.352, .5), (.35, .12), (.3, .07), (0, .06)]), glaze, at, 96, hand=.02)
    turned([(0, .645), (.33, .645), (.356, .652)], plain('#20110a', .1, 0.), at)

    def handle(shape):
        n, m, rings = 48, 20, []
        for i in range(n):
            a = math.radians(-105 + 210 * i / (n - 1))
            c = Vector((.35 + .24 * max(-.05, math.cos(a)), 0, .42 + .235 * math.sin(a) + .02 * math.cos(a)))
            out, thick = Vector((math.cos(a), 0, math.sin(a))), 1 + .35 * abs(math.sin(a)) ** 4
            rings.append([shape.verts.new(c + out * .034 * thick * math.cos(j * math.tau / m) + Vector((0, 1, 0)) * .062 * thick * math.sin(j * math.tau / m)) for j in range(m)])
            for v in rings[-1]:  # it ends inside the wall, so nothing comes out into the coffee
                v.co.x = max(v.co.x, math.sqrt(.374 ** 2 - v.co.y ** 2))
        for a, b in zip(rings, rings[1:]):
            for j in range(m):
                shape.faces.new((a[j], a[(j + 1) % m], b[(j + 1) % m], b[j]))
    mesh('handle', glaze, handle, at, (0, 0, turn), smooth=True)


def pencil(long, color, at, parent=None, lean=(0, 0, 0)):
    one = turned([(0, 0), (.036, 0), (.036, long)], plain(color, .32), at, 6, parent)
    one.rotation_euler = [math.radians(a) for a in lean]
    turned([(.037, long - .012), (.012, long + .09)], plain('#c59c6c', .8, .2), n=24, parent=one)
    turned([(.012, long + .09), (.003, long + .122), (0, long + .124)], plain(INK, .45), n=16, parent=one)
    return one


def book(w, d, thick, color, at, parent=None, turn=0):
    """It lies, with its spine to -x. The pages are a bit smaller than the covers."""
    one, cover = group(at, turn + HAND.gauss(0, .4), parent), cloth(color)
    box(w, d, thick - .05, pages(), (0, 0, .025), parent=one)
    for z in (0, thick - .025):
        box(w + .06, d + .07, .025, cover, (.01, 0, z), soft=.008, parent=one)
    back = [(-w / 2 - .02 - .035 * math.cos(math.pi * (k / 12 - .5)), thick * k / 12) for k in range(13)]
    solid([(-w / 2 + .01, thick), (-w / 2 + .01, 0), *back], d + .07, cover, (0, d / 2 + .035, 0), (90, 0, 0), parent=one)
    return one


def frond(long, wide, up, down, material, at, turn, parent=None):
    """A leaf that goes up at the angle `up` and bends until `down`, with a fold in the middle."""
    lean = HAND.uniform(-.12, .12)

    def build(shape):
        x, z, rows, uv = 0., 0., [], shape.loops.layers.uv.new()
        for k in range(17):
            t = k / 16
            a = math.radians(up + (down - up) * t)
            half = wide / 2 * math.sin(math.pi * min(1, .05 + t * .95)) ** .75
            row = []
            for u in range(5):
                side = u / 2 - 1
                lift = half * .4 * abs(side) ** 1.4 + half * .06 * math.sin(t * 17 + side * 2)
                row.append((shape.verts.new((x - math.sin(a) * lift, side * half + lean * long * t * t, z + math.cos(a) * lift)), (u / 4, t)))
            rows.append(row)
            x, z = x + math.cos(a) * long / 16, z + math.sin(a) * long / 16
        for a, b in zip(rows, rows[1:]):
            for i in range(4):
                spots = (a[i], a[i + 1], b[i + 1], b[i])
                for loop, (_, place) in zip(shape.faces.new([v for v, _ in spots]).loops, spots):
                    loop[uv].uv = place
    one = mesh('frond', material, build, at, (0, 0, turn), smooth=True)
    one.modifiers.new('thick', 'SOLIDIFY').thickness = min(.006, wide * .025)
    one.parent = parent
    return one


def fleshy(long, wide, thick, up, down, material, at, turn, parent=None, broad=0.):
    """The leaf of a succulent, flat above and round below. `broad` is where it is widest: 0 is its foot."""
    def build(shape):
        x, z, rows, uv = 0., 0., [], shape.loops.layers.uv.new()
        for k in range(17):
            t = k / 16
            a = math.radians(up + (down - up) * t)
            size = .5 + .5 * math.sin(t / broad * math.pi / 2) if t < broad else 1 - ((t - broad) / (1 - broad)) ** (2.6 if broad else 1.5)
            row = []
            for i in range(12):
                b = i * math.tau / 12
                lift = math.sin(b) * thick * max(size, .02) ** .7 * (.25 if math.sin(b) > 0 else .75)
                row.append((shape.verts.new((x - math.sin(a) * lift, math.cos(b) * wide / 2 * max(size, .02), z + math.cos(a) * lift)), t))
            rows.append(row)
            x, z = x + math.cos(a) * long / 16, z + math.sin(a) * long / 16
        for a, b in zip(rows, rows[1:]):
            for i in range(12):
                spots = (a[i], a[(i + 1) % 12], b[(i + 1) % 12], b[i])
                for loop, (_, t) in zip(shape.faces.new([v for v, _ in spots]).loops, spots):
                    loop[uv].uv = i / 12, t
        for row in (rows[0], rows[-1]):
            shape.faces.new([v for v, _ in row])
    one = mesh('fleshy', material, build, at, (0, 0, turn), smooth=True)
    one.parent = parent
    return one


def rosette(at, r, material, parent=None, leaves=34):
    """A small succulent that opens like a flower."""
    for i in range(leaves):
        out = i / leaves  # the old leaves are below, long and open
        fleshy(r * (1 - .62 * out), r * (.5 - .2 * out), r * .16, 18 + 62 * out, 42 + 46 * out, material, Vector(at) + Vector((0, 0, r * .3 * out)), i * 137.5, parent, .62)


def herb(at, stems, tall, size, slim, leaf, lean=24, pairs=5):
    """Stems with pairs of leaves, and each pair crosses the one below."""
    stalk = plain('#6d7a48', .7)
    for i in range(stems):
        turn, bend, long = math.radians(i * 137.5 + 30), math.radians(HAND.uniform(.25, 1) * lean), tall * HAND.uniform(.72, 1)
        path = [Vector((math.cos(turn) * math.sin(bend) * t * (.5 + .7 * t), math.sin(turn) * math.sin(bend) * t * (.5 + .7 * t), math.cos(bend) * t)) * long for t in [k / 20 for k in range(21)]]
        wire(path, .014, stalk, at=at)
        for j in range(pairs + 1):
            big = size * (1 - .55 * (j / pairs) ** 2) * HAND.uniform(.85, 1.1)
            for side in (0, 180):
                frond(big, big * slim, 28 + j * 6, -28 + j * 9, leaf, Vector(at) + path[4 + int(j * 16 / pairs)], math.degrees(turn) + j * 90 + side + HAND.uniform(-14, 14))


def soil_in(at, r, parent=None):
    earth = plain('#2a1d15', 1., 0.)
    ball(r, earth, at, parent, rough=.2, flat=.12, small=9.)


def pot_on_saucer(at, r, tall, pot, parent=None):
    """A pot that stands in its own saucer. It gives back how high the soil is."""
    x, y, z = at
    rim = tall - r * .3
    turned([(0, 0), (r * .92, 0), (r * 1.08, .09), (r * 1.02, .09), (r * .88, .03), (0, .03)], pot, at, 56, parent, .02)
    turned([(0, 0), (r * .68, 0), (r * .72, .03), (r * .9, rim - .02), (r * .98, rim), (r, rim + .03), (r, tall - .02), (r * .97, tall), (r * .91, tall), (r * .88, rim)], pot, (x, y, z + .03), 56, parent, .02)
    soil_in((x, y, z + .03 + tall - r * .24), r * .8, parent)
    return z + .05 + tall - r * .22


def screws(places, high, parent, lean=0):
    for x, y in places:
        turned([(0, .001), (.01, .003), (.028, .003), (.034, 0)], steel(), (x, y, high), 24, parent)


def marker(at, turn, color):
    pen = turned([(0, 0), (.07, 0), (.075, .01), (.075, 1.0), (0, 1.0)], plain('#dedbd3', .35), at, 32)
    pen.rotation_euler = math.radians(90), 0, math.radians(turn)
    cap = plain(color, .35)
    turned([(.078, 0), (.078, .4), (.066, .45), (.058, .46), (0, .46)], cap, (0, 0, 1.0), 32, pen)
    turned([(0, -.02), (.06, -.02), (.076, 0), (.076, .06)], cap, n=32, parent=pen)


def button(shade, hole, at, lean=(0., 0.), size=1., parent=None):
    one = turned(eased([(0, 0), (.095, 0), (.115, .012), (.118, .03), (.105, .042), (.085, .036), (.07, .026), (0, .024)], 3), shade, at, 40, parent)
    one.rotation_euler, one.scale = (*lean, HAND.uniform(0, 3)), [size] * 3
    for a in range(4):
        solid(circle(.012, 12), .002, hole, (.024 * math.cos(a * math.pi / 2), .024 * math.sin(a * math.pi / 2), .0245), soft=.0003, parent=one)


def screen_photo(*view, w, h):
    return printed(photo(*view, w, h), .16, 1.1)


# ------------------------------------------------------------------- scenes

def around(thing):
    """Part of the place. It may go out of the picture, and everything else has to be whole."""
    thing['around'] = True


def room(wall=9, low=0, face=None):
    """A wooden table and a plaster wall. With `low`, the table is a floor far below."""
    around(box(40, 40, .1, planks(), (0, 0, -.1 - low)))
    around(box(60, .1, 40, face or plaster(), (0, wall + .05, -5)))


def framed(camera, wide, tall):
    """Moves the camera, without turning it, until all the things are in the middle of the picture."""
    seen, turn = bpy.context.evaluated_depsgraph_get(), np.array(camera.rotation_euler.to_matrix())
    corners_ = []
    for thing in bpy.context.scene.objects:
        if thing.type in ('MESH', 'CURVE', 'FONT') and 'around' not in thing:
            shape = thing.evaluated_get(seen)
            data = shape.to_mesh()
            points = np.empty(len(data.vertices) * 3, np.float32)
            data.vertices.foreach_get('co', points)
            corners_.append(np.c_[points.reshape(-1, 3), np.ones(len(data.vertices))] @ np.array(shape.matrix_world).T[:, :3])
            shape.to_mesh_clear()
    points, at = np.concatenate(corners_) @ turn, np.array(camera.location) @ turn
    for _ in range(40):
        away = at[2] - points[:, 2]
        x, y = (points[:, 0] - at[0]) / away / wide, (points[:, 1] - at[1]) / away / tall
        far, size = away.mean(), max(np.ptp(x), np.ptp(y)) / 2
        at += (x.max() + x.min()) / 2 * wide * far, (y.max() + y.min()) / 2 * tall * far, far * (size / (1 - 2 * MARGIN) - 1)
    camera.location = turn @ at
    free = [(1 + x.min()) / 2, (1 - x.max()) / 2, (1 + y.min()) / 2, (1 - y.max()) / 2]
    print('free at the left, right, bottom and top:', *(f'{100 * side:.1f}%' for side in free), 'IT TOUCHES AN EDGE' if min(free) < MARGIN * .8 else '')


def look(at, target, lens=70, stop=.55):
    """From `at` towards `target`, both only for the angle, and sharp at `target`. `stop` is the opening of the lens: less, and the far things are softer."""
    data = bpy.data.cameras.new('camera')
    camera = bpy.data.objects.new('camera', data)
    bpy.context.collection.objects.link(camera)
    toward = (Vector(target) - Vector(at)) * Vector((1, 1, .8))
    camera.location, camera.rotation_euler = Vector(target) - toward, toward.to_track_quat('-Z', 'Y').to_euler()
    data.lens = lens
    wide = data.sensor_width / 2 / lens
    bpy.context.view_layer.update()
    framed(camera, wide, wide * SIZE[1] / SIZE[0])
    data.dof.use_dof, data.dof.aperture_fstop = True, stop
    data.dof.focus_distance = (Vector(target) - camera.location).dot(toward.normalized()) * .985
    bpy.context.scene.camera = camera


def light():
    """A real room around, with little colour, and a tall window at the left."""
    world = bpy.data.worlds.new('world')
    world.use_nodes = True
    nodes, links = world.node_tree.nodes, world.node_tree.links
    sky, around, calm = next(n for n in nodes if n.type == 'BACKGROUND'), nodes.new('ShaderNodeTexEnvironment'), nodes.new('ShaderNodeHueSaturation')
    around.image = bpy.data.images.load(f'{SKIES}/interior.exr')
    calm.inputs['Saturation'].default_value = .35
    where, turned_ = nodes.new('ShaderNodeTexCoord'), nodes.new('ShaderNodeVectorRotate')  # its window is at the left too
    turned_.rotation_type, turned_.inputs['Angle'].default_value = 'Z_AXIS', math.radians(126)
    links.new(where.outputs['Generated'], turned_.inputs['Vector'])
    links.new(turned_.outputs[0], around.inputs['Vector'])
    links.new(around.outputs[0], calm.inputs['Color'])
    links.new(calm.outputs[0], sky.inputs['Color'])
    sky.inputs['Strength'].default_value = .42
    bpy.context.scene.world = world
    data = bpy.data.lights.new('window', 'AREA')
    data.shape, data.size, data.size_y, data.energy, data.color = 'RECTANGLE', 3.6, 5.5, 2900, (1, .955, .89)
    window = bpy.data.objects.new('window', data)
    window.location = (-9, -1.5, 6.5)
    window.rotation_euler = (Vector((0, 0, .3)) - window.location).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.collection.objects.link(window)


def glow(at, target, size, strength):
    """Daylight from the other side of the room, so that the metal looks like metal."""
    data = bpy.data.lights.new('glow', 'AREA')
    data.shape, data.size, data.size_y, data.energy, data.color = 'RECTANGLE', *size, strength, (.74, .86, 1)
    lamp = bpy.data.objects.new('glow', data)
    lamp.location, lamp.rotation_euler = at, (Vector(target) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.collection.objects.link(lamp)


def shelf(x=1.75, deep=.9):
    """A shelf on the wall, with a vase and some eucalyptus."""
    room(WALL, low=3)
    around(box(9, deep, .16, planks(), (0, WALL - deep / 2, -.16), soft=.012))
    spot = (x, WALL - .42, 0)
    turned(eased([(0, .01), (.13, 0), (.165, .015), (.235, .12), (.272, .28), (.235, .45), (.14, .585), (.098, .66), (.1, .715), (.122, .75), (.108, .752), (.08, .7), (.08, .6), (.05, .5)]), clay(BONE, foot=.09), spot, 96, hand=.05)
    stem, leaf = plain('#5d4c34', .8), foliage('#7b8f83', '#a3ae92')
    rng = random.Random(8)
    for i in range(6):
        turn, lean, long = math.radians(i * 77 + 20), math.radians(5 + i * 4.5), 1.25 - i * .08
        path = [Vector((math.sin(lean) * long * t * (.45 + .75 * t) * math.cos(turn), math.sin(lean) * long * t * (.45 + .75 * t) * math.sin(turn), .5 + long * math.cos(lean) * t)) for t in [k / 24 for k in range(25)]]
        wire(path, .0085, stem, at=spot)
        for j in range(9):
            place = path[9 + int(j * 15 / 8)]
            size = rng.uniform(.17, .25) * (1 - j * .045)
            frond(size, size * .68, rng.uniform(15, 55), rng.uniform(-25, 15), leaf, Vector(spot) + place, j * 180 + i * 40 + rng.uniform(-40, 40))


def hang(board, high, w, h, x, z):
    return box(w, h, high, board, (x, WALL - .03, z), (90, HAND.gauss(0, .15), 0))


def model_tree(tall, r, at, parent):
    """Moss on a twig, as in the shops for models."""
    x, y, z = at
    wire([(x, y, z), (x + r * .08, y, z + tall * .5), (x, y + r * .1, z + tall + r * .4)], .011, plain('#4d3a28', .9), parent)
    n = Nodes('moss')
    tuft = n.noise((1., 1., 1.), Scale=24., Detail=6., Roughness=.8)
    n.bump(tuft, 1., .05)
    moss = n.finish(n.ramp(tuft, (.34, '#28301c'), (.5, '#56633a'), (.66, '#8a925c')), 1.)
    for dx, dz, size in ((0, .75, 1.), (-.55, .35, .62), (.5, .45, .66), (.1, 1.35, .6)):
        ball(r * size, moss, (x + r * dx, y + r * dx * .6, z + tall + r * dz), parent, rough=.75, flat=.85, small=2.6)


def model_base(board, high):
    room()
    base = box(2.97, 2.1, high, board, turn=(0, 0, 14))
    card, dark, wood, grey = paper('#d3cdc0'), plain('#26262a', .12), sheet_material('eucalyptus'), paper('#97917f')

    def on(w, d, h, material, x, y, z, radius=0.):
        return box(w, d, h, material, (x + HAND.gauss(0, .003), y, z + high), (0, 0, HAND.gauss(0, .25)), radius, .003, base)
    for i, (w, d) in enumerate(((1.55, .62), (1.25, .46))):  # the ground goes up in layers
        on(w, d, .03, grey, -.58 + i * .05, .62 + i * .04, i * .03, .2)
    on(1.25, .82, .4, card, .42, -.18, 0)
    on(1.33, .9, .025, wood, .42, -.18, .4)
    on(.92, .74, .36, card, .1, -.12, .425)
    on(1.02, .84, .025, wood, .1, -.12, .785)
    on(.96, .012, .2, dark, .46, -.592, .1)
    on(.012, .56, .2, dark, 1.048, -.16, .1)
    on(.66, .012, .2, dark, .08, -.494, .5)
    for x in (-.02, .14, .3, .46, .62, .78, .94):
        on(.014, .02, .22, card, x, -.598, .09)
    for x in (-.25, -.03, .19, .41):
        on(.014, .02, .22, card, x, -.5, .49)
    for z in (.09, .3):
        on(.98, .022, .014, card, .46, -.598, z)
    for i in range(6):  # stairs
        on(.3, .07, .05 * (i + 1), card, -.42, -.62 + i * .07, 0)
    for i in range(7):  # a wooden deck
        on(.62, .055, .014, wood, -.98, -.8 + i * .06, 0)
    for x, y, s in ((-1.22, .1, .12), (-.9, .55, .15), (-.52, .72, .115), (-1.18, .72, .1), (1.2, .72, .14), (.92, .8, .1), (-1.28, -.3, .095)):
        model_tree(.2, s, (x, y, high + (.05 if -1.3 < x < 0 and y > .4 else 0)), base)
    half = [(.0, .089), (.007, .087), (.0105, .08), (.0105, .074), (.005, .067), (.016, .062), (.019, .035), (.013, .034), (.011, 0), (.002, 0)]
    person = [(x, y * 1.35) for x, y in [*half, *[(-x, y) for x, y in reversed(half)][:-1]]]
    for i, (x, y) in enumerate(((-.72, -.86), (-.62, -.84), (.3, -.86))):  # people cut out of card, to scale
        solid(person, .008, plain('#3a3532', .9), (x, y, high), (90, 0, (12, -20, 8)[i]), .001, base)
    look((2.8, -6.05, 4.0), (-.03, -.02, .22), 74, .9)
    light()


def coasters(board, high, stack=4):
    room()
    colors = [LILAC, YELLOW, GREEN, BRICK]

    def coaster(at, turn, color):
        one = box(.9, .9, high, board, at, (0, 0, turn), .14, .012 if high > .1 else .004)
        solid(circle(.34), .003, brushed(color), (0, 0, high), parent=one)
        solid(circle(.2), .003, brushed(CREAM), (0, 0, high + .003), parent=one)
    for i, turn in enumerate((4, -7, 11, -2)[:stack]):
        coaster((.78 + .02 * (i % 2), .3, i * (high + .004)), turn, colors[i])
    coaster((-.62, .28, 0), 12, YELLOW)
    coaster((.12, -.72, 0), -16, LILAC)
    mug((-.62, .28, high + .003))
    look((1.3, -4.6, 3.2), (.06, -.02, .24), 68, 1.1)
    light()


def stone_coasters(board, high):
    coasters(board, high, 2)


def fruit(r, at, color, flat):
    n = Nodes('fruit')
    pores, ripe = n.noise((1., 1., 1.), Scale=38., Detail=2., Roughness=.5), n.noise((1., 1., 1.), Scale=1.7, Detail=6., Roughness=.6)
    n.bump(pores, .55, .012)
    n.main.inputs['Subsurface Weight'].default_value, n.main.inputs['Subsurface Scale'].default_value = .12, .05
    one = ball(r, n.finish(n.blend(color, n.ramp(ripe, (.3, '#c9b49a'), (.62, '#ffffff')), .8, 'MULTIPLY'), .38), at, rough=.03, flat=flat, small=.8)
    one.rotation_euler = [math.radians(a) for a in (HAND.uniform(-22, 22), HAND.uniform(-22, 22), HAND.uniform(0, 360))]
    top = r * flat
    solid(star(.035, 5), .012, plain('#5c6136', .9), (0, 0, top - .004), soft=.002, parent=one)
    turned([(0, 0), (.012, 0), (.01, .016), (0, .018)], plain('#6b5a38', .9), (0, 0, top + .004), 12, one)


def signs(board, high):
    room(7)
    for text, color, ink, x, y, turn in (('$ 3', YELLOW, INK, -1.12, .1, 12), ('$ 5', BRICK, CREAM, .3, .42, -3), ('2 x 1', GREEN, INK, 1.42, -.42, -16)):
        sign = box(1.5, 1, high, board, (x, y, .53), (78, 0, turn), .05)
        box(1.36, .86, .003, brushed(color), (0, 0, high), radius=.03, parent=sign)
        words(text, .56 if len(text) < 4 else .46, brushed(ink), sign, (0, .01, high + .005))
        for side in (-.45, .45):
            box(.05, .42, .1, board, (x + side * math.cos(math.radians(turn)), y + side * math.sin(math.radians(turn)), 0), (0, 0, turn))
    orange, lime = '#c0682a', '#728540'
    for x, y, z, r, color in ((-.52, -.72, .255, .27, orange), (.02, -.84, .245, .26, orange), (-.26, -1.2, .235, .25, orange),
                              (-.27, -.9, .63, .25, orange), (.5, -1.1, .185, .19, lime), (.78, -.86, .175, .18, lime), (-1.02, -1.02, .185, .19, lime)):
        fruit(r, (x, y, z), color, .94 if color == orange else 1.02)
    look((.4, -8.7, 3.0), (.12, -.1, .5), 70, .75)
    light()


def panels(board, high):
    """One drawing over both, with the board itself as the sky, so the material is seen."""
    shelf()
    tall = 1.3
    for side in (0, 1):
        one, left = hang(board, high, 1.8, tall, -1.42 + side * 1.98, 1.72), (side * 1.1 - .5) * 1.98
        if not side:  # away from the screws
            solid(circle(.27, cx=.02 if board.name == 'fibercement' else .3, cy=.17), .001, brushed(BRICK), (0, 0, high), parent=one)
        for i, (base, size, wave, shift, color) in enumerate(((.6, .14, 1.3, .3, LILAC), (.74, .12, 1.7, 2.2, YELLOW), (.88, .09, 2.1, 4.1, GREEN))):
            xs = [.9 - 1.8 * k / 150 for k in range(151)]
            top = [(x, tall / 2 - (base - size * math.sin((x + left + 1.4) * wave + shift)) * tall + .012 * cloud.fractal(((x + left) * 3, i * 5, 0), .9, 2., 5)) for x in xs]
            solid([(-.9, -tall / 2), (.9, -tall / 2), *top], .002, brushed(color), (0, 0, high + .001 + i * .0015), parent=one)
        if board.name == 'fibercement':  # too heavy for tape
            screws([(x, tall / 2 - .3) for x in (-.6, .6)], high, one)
    look((1.05, -7.4, 1.75), (.12, 1.2, 1.2), 54)
    light()


def relief(board, high):
    shelf(1.78, 1.2)
    one = box(3, 2, high, board, (-.45, .86, .99), (82, 0, 0))
    for i, (base, size, wave, shift, color) in enumerate([
            (.42, .2, 1.9, .3, LILAC), (.12, .17, 2.3, 2.4, YELLOW), (-.2, .15, 2.7, 4.4, GREEN), (-.52, .12, 3.3, .8, BRICK)]):
        top = [(1.38 - 2.76 * k / 80, base + size * math.sin((1.38 - 2.76 * k / 80) * wave + shift)) for k in range(81)]
        solid([(-1.38, -.88), (1.38, -.88), *top], .02, paper(color), (0, 0, high + .015 + i * .055), (0, 0, HAND.gauss(0, .25)), .002, one)
    solid(circle(.27, cx=.62, cy=.55), .02, paper('#ddc991'), (0, 0, high + .004), soft=.002, parent=one)
    look((1.0, -6.4, 2.15), (.12, 1, .92), 58)
    light()


def painted_sign(board, high):
    shelf()
    whole = board.name == 'fibercement'  # it drinks water, so the paint covers its faces and its edges
    one = hang(plain('#55705f', .72, .12) if whole else board, high, 3, 2, -.42, 1.55)
    if not whole:
        box(2.6, 1.6, .003, brushed(CREAM), (0, 0, high), radius=.12, parent=one)
    ink, middle, high = brushed(CREAM if whole else INK), .24, high - (.004 if whole else 0)
    words('CAFÉ', .74, brushed('#d9b263' if whole else BRICK), one, (.02, -.42, high + .005))
    cup = [(-.36, .16), (-.3, -.16), (-.2, -.24), (.2, -.24), (.3, -.16), (.36, .16)]
    solid(cup, .003, ink, (-.02, middle, high + .004), parent=one)
    solid([*circle(.185), (.185, 0), (.13, 0), *reversed(circle(.13))], .002, ink, (.36, middle - .01, high + .004), parent=one)
    for i, x in enumerate((-.16, 0, .16)):
        steam = [(x - .02 + .035 * math.sin(k / 3), .24 + k * .016) for k in range(16)]
        solid([*steam, *[(a + .035, b) for a, b in reversed(steam)]], .003, ink, (-.02, middle, high + .004), parent=one)
    look((1.2, -6.4, 1.75), (.16, 1.2, 1.2), 57)
    light()


def photos(board, high):
    shelf(1.85)
    one = hang(board, high, 3, 2, -.42, 1.55)
    views = [('sunset', 226, 3, 62), ('forest', 78, 16, 75), ('sunrise', 134, 3, 44), ('sunrise', 210, 3, 70), ('forest', 238, 14, 66), ('sunset', 180, 4, 60)]
    spots = [(-.95, .46, -4), (.02, .5, 3), (.98, .44, -2), (-.93, -.44, 3), (.04, -.42, -3), (.97, -.46, 4)]
    tapes = [YELLOW, LILAC, GREEN, BRICK, YELLOW, LILAC]
    for view, (x, y, turn), tape in zip(views, spots, tapes):
        print_ = box(.84, .66, .006, paper('#e9e6df'), (x, y, high + .004), (0, 0, turn), soft=.001, parent=one)
        flat_art(.76, .52, printed(photo(*view, 380, 260)), print_, .0075)
        box(.3, .1, .003, paper(tape), (0, .33, .008), (0, 0, turn * -2.5), soft=.001, parent=print_)
    look((3.4, -5.9, 2.4), (.14, 1.2, 1.15), 55, .7)  # more from the side, to see what the board has inside
    light()


def organizer(board, high):
    room()
    all_ = group((-.1, .1, 0), 6)
    lying(2, 1, high, board, (0, 0, 0), all_)
    standing(2, 1, high, board, (0, .5, high), all_)
    standing(2, .5, high, board, (0, -.5 + high, high), all_)
    for x in (-1, .22 - high, 1 - high):  # two sides and the divider
        standing(1 - 2 * high, .5, high, board, (x, 0, high), all_, 90)
    for x, y, long, lean, turn, color in (
            (.42, .1, 1.42, 7, 30, YELLOW), (.56, .22, 1.3, 5, 200, BRICK), (.7, .02, 1.36, 9, 120, GREEN),
            (.8, .24, 1.2, 6, 300, LILAC), (.5, -.14, 1.24, 8, 80, INK)):
        pencil(long, color, (x, y, high + .01), all_, (lean, 0, turn))
    for w, h, color, x in ((.98, .86, CREAM, 0), (.96, .8, LILAC, .1), (.98, .72, YELLOW, .2)):
        standing(w, h, .07, cloth(color), (-.4, .34 - x, high + .005), all_)
    pad = group((.35, -1.15, 0), -12)
    for i in range(12):  # loose notes, one over the other
        box(.62, .62, .0095, paper('#cfa94c'), (HAND.gauss(0, .004), HAND.gauss(0, .004), i * .01), (0, 0, HAND.gauss(0, .5)), soft=.001, parent=pad)
    pencil(1.1, BRICK, (-1.35, -1.0, .034), None, (90, 0, 62))
    look((2.4, -5.6, 3.2), (-.08, -.1, .48), 62, .75)
    light()


def box_with_lid(board, high):
    """The lid leans on the box."""
    room()
    all_ = group((.3, .2, 0), 24)
    lying(1.6, 1.1, high, board, (0, 0, 0), all_)
    for y in (-.55 + high, .55):
        standing(1.6, .6, high, board, (0, y, high), all_)
    for x in (-.8, .8 - high):
        standing(1.1 - 2 * high, .6, high, board, (x, 0, high), all_, 90)
    straw = paper(KRAFT)
    for _ in range(110):  # paper strips
        curl, long, tall = HAND.uniform(-3, 3), HAND.uniform(.3, .55), HAND.uniform(.012, .03)

        def strip(shape):
            rows = [[shape.verts.new((long * (k / 12 - .5), side * tall, .05 * math.sin(k / 12 * math.pi * 1.6 + curl) + .03 * side * math.sin(k / 3 + curl))) for side in (-1, 1)] for k in range(13)]
            for a, b in zip(rows, rows[1:]):
                shape.faces.new((a[0], a[1], b[1], b[0]))
        mesh('strip', straw, strip, (HAND.uniform(-.52, .52), HAND.uniform(-.3, .3), .3 + HAND.random() * .14), [HAND.uniform(-20, 20), HAND.uniform(-20, 20), HAND.uniform(0, 180)], True).parent = all_
    for x, y, r, color in ((-.36, .05, .2, BRICK), (.02, -.08, .19, YELLOW), (.38, .1, .2, LILAC)):
        ball(r, felt(color), (x, y, .5), all_, rough=.02)
    lean = math.radians(70)
    lid = group((-.8 - ((.6 + high) * math.cos(lean) + high) / math.sin(lean), 0, 0), parent=all_)
    lid.rotation_euler = 0, -lean, 0
    lying(1.1, 1.6, high, board, (.55, 0, 0), lid)
    lying(1.02, 1.52, high, board, (.55, 0, -high), lid)
    ribbon = brushed(BRICK)
    solid([(.55 + y, -x) for x, y in heart(.3)], .003, ribbon, (0, 0, high), parent=lid)
    card = lying(.8, .55, .012, paper(CREAM), (1.05, -1.1, 0), None, 12)
    solid(heart(.17), .003, ribbon, (0, 0, .012), parent=card)
    look((.1, -6.7, 4.2), (.14, -.1, .34), 72, .75)
    light()


def frame(board, high):
    shelf(1.38)
    lean = math.radians(78)
    all_ = box(1.9, 1.4, high, board, (-.35, .72, .7 * math.sin(lean)), (78, 0, 10))
    flat_art(1.5, 1, printed(photo('sunset', 222, 3, 74, 900, 600), .22), all_, high + .002)
    for y in (-.575, .575):
        lying(1.9, .25, high, board, (0, y, high + .004), all_)
    for x in (-.825, .825):
        lying(.9, .25, high, board, (x, 0, high + .004), all_, 90)
    look((1.0, -5.2, 1.7), (.24, .6, .84), 57)
    light()


def clock(board, high):
    shelf(1.62)
    one = hang(board, high, 2.5, 2.5, -.45, 1.75)
    ink, brick = plain(INK, .4), plain(BRICK, .4)
    for i in range(12):
        a = i * math.tau / 12
        long = .24 if i % 3 == 0 else .12
        box(.045, long, .006, ink, (math.sin(a) * (1.04 - long / 2), math.cos(a) * (1.04 - long / 2), high), (0, 0, -math.degrees(a) + HAND.gauss(0, .5)), parent=one)
    for long, wide, a, z, shade in ((.56, .07, 304, .02, ink), (.84, .05, 54, .035, ink), (1.05, .018, 180, .05, brick)):  # ten past ten
        r, back = math.radians(a), .42 if wide > .03 else .286
        box(wide, long, .01, shade, (math.sin(r) * long * back, math.cos(r) * long * back, high + z), (0, 0, -a), parent=one)
    turned([(0, 0), (.075, 0), (.075, .055), (.065, .065), (0, .068)], brick, (0, 0, high), 40, one)
    look((1.05, -6.6, 1.75), (.12, 1.2, 1.38), 56)
    light()


def tangram(board, high):
    room()
    s = 1.6
    q = s / 4
    pieces = [  # the seven pieces of a square, seen from its corner
        ([(0, 0), (2 * q, 2 * q), (0, 4 * q)], BRICK), ([(0, 4 * q), (2 * q, 2 * q), (4 * q, 4 * q)], LILAC),
        ([(0, 0), (2 * q, 0), (q, q)], YELLOW), ([(2 * q, 0), (3 * q, q), (2 * q, 2 * q), (q, q)], GREEN),
        ([(2 * q, 0), (4 * q, 0), (4 * q, 2 * q)], BLUE), ([(2 * q, 2 * q), (3 * q, q), (3 * q, 3 * q)], YELLOW),
        ([(3 * q, q), (4 * q, 2 * q), (4 * q, 4 * q), (3 * q, 3 * q)], '#b96a43')]

    def put(points, color, at=None, turn=0., parent=None):
        cx, cy = sum(x for x, _ in points) / len(points), sum(y for _, y in points) / len(points)
        local = [((x - cx) * .985, (y - cy) * .985) for x, y in points]
        one = solid(local, high, board, at or (cx - s / 2, cy - s / 2, 0), (0, 0, turn or HAND.gauss(0, .5)), .008, parent)
        solid([(x * .9, y * .9) for x, y in local], .003, brushed(color), (0, 0, high), parent=one)
    whole = group((-.3, .3, 0), 10)
    for i, (points, color) in enumerate(pieces):
        if i not in (3, 5):
            put(points, color, parent=whole)
    put(*pieces[3], (1.1, .1, 0), 28)
    put(*pieces[5], (1.0, -.7, 0), -62)
    look((.7, -4.2, 4.4), (.12, .04, 0), 72, 1.)
    light()


def display(board, high):
    room()
    pots, leaf = [clay(BONE), clay(CLAY, raw=True), clay(STONE), clay(GREEN), clay('#b9a88c')], foliage('#4f6b4c')
    cork = plain('#a48861', .9, .5)
    for i, (x, y, tall, turn) in enumerate([(-.95, -.62, .4, 6), (.05, -.05, .8, 0), (1.05, .5, 1.2, -4)]):
        step = group((x, y, 0), turn)
        for side in (-.9, .9 - high):
            standing(.8, tall, high, board, (side, 0, 0), step, 90)
        lying(1.8, .8, high, board, (0, 0, tall), step)
        for j, dx in enumerate((-.5, .1, .62) if i != 1 else (-.55, .5)):
            pot, z, r = pots[(i * 2 + j) % 5], tall + high, .17 + .03 * ((i + j) % 2)
            if (i + j) % 2:  # a pot with a plant
                turned([(0, 0), (r * .7, 0), (r * .74, .02), (r, r * 1.45), (r * .97, r * 1.5), (r * .88, r * 1.5), (r * .84, r * 1.3)], pot, (dx, 0, z), 48, step, .04)
                soil_in((dx, 0, z + r * 1.3), r * .84, step)
                for k in range(18):
                    frond(HAND.uniform(.2, .3), .085, 78 - (k % 6) * 11, 50 - (k % 6) * 14, leaf, (dx, 0, z + r * 1.3), k * 137.5 + 60, step)
            else:  # a jar with its lid
                turned(eased([(0, 0), (r * .86, 0), (r * .98, .03), (r, .15), (r * .98, .28), (r * .8, .35), (r * .74, .37)], 4), pot, (dx, 0, z), 48, step, .03)
                turned([(0, .365), (r * .72, .365), (r * .76, .375), (r * .76, .43), (r * .72, .44), (0, .44)], cork, (dx, 0, z), 48, step)
    look((1.9, -8.9, 3.9), (.05, .0, .78), 70, .9)
    light()


def tags(board, high):
    room()
    cord, hole = plain(BRICK, .95, .3), plain('#1d1613', .9)
    drawings = [(heart(.13), BRICK), (star(.15), YELLOW), (leaf_shape(.15), GREEN), (circle(.12), LILAC)]
    rng = random.Random(11)
    places = [(-1.15, .62, 12), (-.38, .72, -8), (.42, .62, 6), (1.18, .7, -14), (-.8, -.02, -10), (0, .06, 9), (.8, 0, -5),
              (-.7, -.66, 7), (.1, -.62, -12), (.9, -.66, 10)]
    for i, (x, y, turn) in enumerate(places):  # with enough room, so that no cord touches the next one
        one = box(.6, .4, high, board, (x * 1.14 + .1, y * 1.15, 0), (0, 0, turn + HAND.gauss(0, 3)), .07, .004)
        shape, color = drawings[(i + i // 4) % 4]
        solid([(a + .07, b) for a, b in shape], .003, brushed(color), (0, 0, high), parent=one)
        solid(circle(.034, 24), .002, hole, (-.225, 0, high), parent=one)
        bend, up = rng.uniform(-.1, .1), high + .008
        loop = [(-.225, 0, up), (-.29, .045, up + .012), (-.38, .075 + bend * .6, .014), (-.48, .05 + bend, .012), (-.5, bend, .012), (-.46, -.05 + bend, .012), (-.36, -.07 + bend * .6, .014), (-.285, -.035, up + .012), (-.225, 0, up)]
        for strand in (0, 1):  # two threads, one around the other
            wire([p + Vector((0, .0065 * math.cos(k * .9 + strand * math.pi), .0065 * math.sin(k * .9 + strand * math.pi))) for k, p in enumerate(eased(loop, 9))], .0085, cord, one)
    look((4.3, -3.5, 4.2), (.05, -.02, 0), 70, 1.)
    light()


def phone_stand(board, high):
    room()
    all_ = group((-.15, .1, 0), -28)
    lying(.8, .9, high, board, (0, 0, 0), all_)
    r = math.atan2(1.1, .4)
    for x in (-.4, .4 - high):  # one 110 x 40 part, cut along its diagonal
        solid([(0, 0), (.4, 0), (.4, 1.1)], high, board, (x, 0, high), (90, 0, 90), parent=all_)
    back = box(.8, 1.2, high, board, (0, .6 * math.cos(r), high + .6 * math.sin(r)), parent=all_)
    back.rotation_euler = r, 0, 0
    standing(.8, .2, high, board, (0, -.17, high), all_)
    off = high + .012
    phone = box(.74, 1.5, .08, plain('#17171a', .22), (0, .75 * math.cos(r) - off * math.sin(r), high + .75 * math.sin(r) + off * math.cos(r) + .01), radius=.1, soft=.015, parent=all_)
    phone.rotation_euler = r, 0, 0
    flat_art(.68, 1.42, screen_photo('sunrise', 132, 9, 34, w=340, h=710), phone, .082)
    note = lying(1.0, .7, .1, pages(), (1.15, -.35, 0), None, 14)
    lying(1.02, .72, .012, cloth(LILAC), (0, 0, .1), note)
    pencil(1.0, YELLOW, (1.05, -.9, .15), None, (90, 0, -160))
    pot = (-1.4, .5, 0)
    turned([(0, 0), (.22, 0), (.235, .015), (.325, .47), (.32, .5), (.29, .5), (.28, .43)], clay(CLAY, raw=True), pot, 72, hand=.02)
    soil_in((-1.4, .5, .42), .28)
    leaf = foliage('#4c6a4c', '#7f9358')
    for k in range(24):
        frond(HAND.uniform(.5, .66), .15, 86 - (k % 6) * 9, 62 - (k % 6) * 15, leaf, (-1.4, .5, .42), k * 137.5)
    look((.5, -5.8, 2.6), (-.08, .02, .72), 68, .7)
    light()


def standing_books(colors, x, y, z=0., parent=None):
    """A row of books that show their spines, from `x` to the right. It says where the row ends."""
    rng = random.Random(5)
    for color in colors:
        thick, tall, deep = rng.uniform(.16, .3), rng.uniform(1.35, 1.9), 1.0
        one = book(deep, tall, thick, color, (x, y + rng.uniform(-.03, .03), z + tall / 2 + .036), parent)
        one.rotation_euler = Matrix(((0, 0, 1), (1, 0, 0), (0, 1, 0))).to_euler()  # it stands, and shows its spine
        shade = plain(CREAM if color != CREAM else BRICK, .5)
        for at, high_ in ((tall * .24, .16), (tall * .24 - .13, .012), (-tall * .4, .012)):
            box(.004, high_, thick * .72, shade, (-deep / 2 - .057, at, thick * .14), soft=.001, parent=one)
        x += thick + .006
    return x


def bookends(board, high):
    shelf(1.9, 1.5)
    colors, x, y = [BRICK, CREAM, LILAC, BLUE, YELLOW, GREEN, INK], -1.7, .5
    for side in (0, 1):
        if side:  # the books go between the two
            x = standing_books([colors[(i * 3) % 7] for i in range(8)], x, y)
        box(1.2, 1.5, high, board, (x, y, .75 + high), (90, 0, 90))
        box(1, 1.2, high, board, ((x - .5 + high) if not side else (x + .5), y, 0))
        x += high
    if board.name in STONES:
        look((3.6, -6.0, 2.9), (-.1, .7, .82), 58, .8)  # more from the side, to see the veins
    else:
        look((.6, -6.8, 2.3), (-.1, .7, .82), 50, .7)
    light()


def house_number(board, high):
    shelf()
    dark = board.name == 'granite'
    one = hang(sheet_material('granite', calm=True) if dark else board, high, 3, 1.7, -.42, 1.55)
    words('24', 1.25, brushed(CREAM if dark else INK), one, (0, .16, high + .004))
    look((1.2, -6.4, 1.75), (.16, 1.2, 1.2), 57)
    light()


def plant_base(board, high):
    room(6)
    box(2, 2, high, board, (0, 0, 0), (0, 0, 14), soft=.012)
    turned([(0, 0), (.48, 0), (.5, .02), (.68, .78), (.73, .8), (.75, .82), (.76, .95), (.74, .98), (.69, .98), (.67, .95), (.65, .8)], clay(CLAY, raw=True), (0, 0, high), 96, hand=.02)
    soil = high + .86
    soil_in((0, 0, soil - .02), .66)
    leaf, stem = foliage('#3f5f3c', '#7d9250'), plain('#6d7a48', .7)
    for i in range(15):
        lean, turn, long = 8 + (i % 5) * 10, i * 137.5, 1.0 - (i % 5) * .13
        a, b = math.radians(lean), math.radians(turn)
        path = [Vector((math.cos(b), math.sin(b), 0)) * long * math.sin(a) * t * (.5 + .5 * t) + Vector((0, 0, long * math.cos(a) * t)) for t in (0, .2, .4, .6, .8, 1)]
        wire(eased(path, 4), .016, stem, at=(0, 0, soil))
        frond(HAND.uniform(.72, .9), HAND.uniform(.36, .44), 82 - lean * 1.1, 5 - lean, leaf, path[-1] * .985 + Vector((0, 0, soil)), turn)
    look((2.8, -8.0, 3.9), (0, .05, 1.2), 58, .8)
    light()


def show_base(board, high):
    room(6)
    one = group(turn=8)
    lying(3, 1.7, high, board, (0, 0, 0), one)
    amber, cap, label = plain('#8a4a12', .04, 0., Transmission_Weight=.85, IOR=1.45), plain('#1d1a1a', .4), paper('#e4dcc9')
    for x, y, r, tall in ((-.9, .2, .26, .72), (-.32, .32, .2, .95)):
        turned(eased([(0, 0), (r * .9, 0), (r, .04), (r, .3), (r, tall - .06), (r * .9, tall + .02), (r * .5, tall + .1), (r * .42, tall + .14), (r * .42, tall + .17)], 5), amber, (x, y, high), 96, one)
        turned([(0, 0), (r * .5, 0), (r * .52, .02), (r * .52, .18), (r * .48, .2), (0, .2)], cap, (x, y, high + tall + .16), 64, one)
        turned([(r + .003, .14), (r + .003, tall - .16)], label, (x, y, high), 96, one)
    for i, color in enumerate(('#a596ad', '#8e9f86')):  # two bars of soap
        soap = lying(.72, .46, .2, plain(color, .45, .08, Subsurface_Weight=.1, Subsurface_Scale=.05), (.72 + i * .03, .05, high + i * .2), one, 8 - i * 17)
        soap.modifiers['edge'].width, soap.modifiers['edge'].segments = .06, 6
        soap.data.shade_smooth()
    for x, y in ((.2, -.5), (.36, -.44), (.28, -.6)):
        ball(.055, plain('#b9854a', .55, .1), (x, y, high + .055), one)
    look((1.5, -7.0, 3.0), (.02, .05, .5), 68, .75)
    light()


def riser(board, high):
    room()
    all_ = group((-.1, .1, 0), 12)
    for x in (-2.3, 2.3 - high):
        standing(2.4, 1.1, high, board, (x, 0, 0), all_, 90)
    lying(4.6, 2.4, high, board, (0, 0, 1.1), all_)
    screws([(side * (2.3 - high / 2), y) for side in (-1, 1) for y in (-.85, .85)], 1.1 + high, all_)
    metal, dark, key = steel('#a9a7a3', .42), plain('#141416', .35), plain('#1f1f22', .55)
    top = 1.1 + high + .03
    base = box(3.04, 2.1, .08, metal, (0, -.08, top), radius=.1, soft=.012, parent=all_)
    for x in (-1.3, 1.3):
        for y in (-.85, .85):
            lying(.16, .08, .03, dark, (x, y - .08, top - .03), all_)
    box(2.66, .94, .003, dark, (0, .32, .08), radius=.03, parent=base)
    for row in range(5):
        for column in range(13):
            if row or not 3 <= column <= 8:
                box(.17, .15, .012, key, (-1.2 + column * .2, -.05 + row * .18, .083), radius=.02, parent=base)
    box(1.14, .15, .012, key, (-.1, -.05, .083), radius=.02, parent=base)
    box(1.0, .56, .002, steel('#a3a19d', .36), (0, -.62, .08), radius=.04, parent=base)
    lean = math.radians(74)
    lid = box(3.04, 2.0, .05, metal, (0, .95 + math.cos(lean), top + .09 + math.sin(lean)), radius=.1, soft=.01, parent=all_)
    lid.rotation_euler = lean, 0, 0
    box(2.96, 1.92, .003, dark, (0, 0, .05), radius=.07, parent=lid)
    flat_art(2.8, 1.76, screen_photo('sunrise', 150, 4, 84, w=1000, h=628), lid, .0545)
    for i, (color, turn) in enumerate(((LILAC, 4), (YELLOW, -5), (GREEN, 2))):  # the room it leaves under it
        book(1.9, 1.35, .185, color, (-.75, -.35, i * .187), all_, turn)
    mug((2.85, -.75, 0), -30)
    look((3.4, -11.6, 6.2), (.42, .1, 1.5), 66, 1.1)
    light()


def planter(board, high):
    room()
    all_ = group((0, .1, 0), 16)
    long, deep, tall = 4.0, 1.8, 1.4
    lying(long, deep, high, board, (0, 0, 0), all_)
    for y in (-deep / 2 + high, deep / 2):
        standing(long, tall, high, board, (0, y, high), all_)
    for x in (-long / 2, long / 2 - high):
        standing(deep - 2 * high, tall, high, board, (x, 0, high), all_, 90)
    front = group((0, -deep / 2, high), parent=all_)
    front.rotation_euler = math.radians(90), 0, 0
    screws([(side * (long / 2 - high / 2), z) for side in (-1, 1) for z in (.3, 1.2)], .002, front)
    broad, agave, fern = foliage('#33523a', '#5d7a42'), foliage('#5f7a66', '#8a9a72'), foliage('#5b7a36', '#93a84c')
    soil = pot_on_saucer((-1.24, 0, high), .54, 1.52, clay(CLAY, raw=True), all_)
    for i in range(24):  # broad leaves
        frond(HAND.uniform(.95, 1.4), HAND.uniform(.32, .42), 84 - (i % 5) * 10, 5 - (i % 5) * 16, broad, (-1.24, 0, soil), i * 137.5 + HAND.uniform(-15, 15), all_)
    soil = pot_on_saucer((0, 0, high), .54, 1.52, clay(BONE), all_)
    for i in range(26):  # a succulent with straight points
        frond((1.5 - (i % 6) * .13) * HAND.uniform(.88, 1.05), .2, 88 - (i % 6) * 9, 70 - (i % 6) * 10, agave, (0, 0, soil), i * 137.5 + HAND.uniform(-12, 12), all_)
    soil = pot_on_saucer((1.24, 0, high), .54, 1.52, clay(STONE), all_)
    for i in range(80):  # long thin leaves
        frond(HAND.uniform(.7, 1.35), HAND.uniform(.07, .12), HAND.uniform(50, 88), HAND.uniform(-75, -10), fern, (1.24, 0, soil), i * 137.5, all_)
    look((2.8, -9.6, 6.8), (.02, .05, 1.5), 66, 1.)
    light()


def memo_board(glass, high):
    room(6)
    # A small easel for the table: it leans back, and its ledge holds the board.
    wood, slope = sheet_material('eucalyptus'), 78
    easel = group((-.45, -.2, 0), -4)
    face = group(parent=easel)
    face.rotation_euler = math.radians(slope), 0, 0
    lying(4.0, .24, .1, wood, (0, 2.0, -.12), face, 90)  # the veins go along each part
    for side in (-1, 1):
        lying(3.75, .2, .1, wood, (side * .78, 1.85, -.23), face, 90 + side * 21)
    lying(3.0, .16, .42, wood, (0, .42, -.23), face)
    lying(.3, .16, .24, wood, (0, 3.58, -.12), face)
    a = math.radians(slope)
    top, foot = Vector((0, 3.5 * math.cos(a) + .14, 3.5 * math.sin(a))), Vector((0, 2.1, .02))
    back = box(.2, .1, (top - foot).length, wood, foot, parent=easel)
    back.rotation_euler = (top - foot).to_track_quat('Z', 'Y').to_euler()
    one = lying(4, 3, high, glass, (0, 2.0, 0), face)
    # The paint goes almost to the edge, so the board is seen to rest on the ledge. The cut edge of the glass is green.
    side = glass.node_tree.nodes['side'].inputs
    side['Base Color'].default_value, side['Transmission Weight'].default_value = (*rgb('#1f8a6a'), 1), 0
    lying(3.95, 2.95, .006, plain('#9a84a8', .6), (0, 0, -.008), one)
    ink, brick, blue, front = plain(INK, .5), plain('#9c2c1c', .5), plain('#1f4a78', .5), high + .002

    def stroke(points, shade, wide=.022):
        """A line drawn with a marker. The ink has no height."""
        wire([(x, y, 0) for x, y in points], wide, shade, one, (0, 0, front), flat=.012).visible_shadow = False
    for i, (hour, what) in enumerate((('8:30', 'café'), ('10:00', 'yoga'), ('19:00', 'pizza'))):
        y, side = .86 - i * .62, .13
        stroke([(-1.6 - side, y - side), (-1.6 + side, y - side - .01), (-1.6 + side + .01, y + side), (-1.6 - side, y + side - .01), (-1.6 - side, y - side + .01)], ink, .016)
        if i < 2:
            stroke([(-1.69, y + .02), (-1.61, y - .08), (-1.4, y + .2)], brick, .026)
        for text, x, pen in ((hour, -.8, ink), (what, .3, blue)):
            line = words(text, .46, pen, one, (x, y - .02, front), 'segoeprb.ttf')
            line.visible_shadow, line.rotation_euler = False, (0, 0, math.radians(HAND.uniform(-1.5, 2.5)))
    sun = (1.32, .72)
    stroke([(sun[0] + (.22 + .008 * math.sin(a * .7)) * math.cos(a * math.tau / 40), sun[1] + .22 * math.sin(a * math.tau / 40)) for a in range(42)], brick)
    for a in range(10):
        c, s, far = math.cos(a * math.tau / 10), math.sin(a * math.tau / 10), HAND.uniform(.41, .48)
        stroke([(sun[0] + c * .31, sun[1] + s * .31), (sun[0] + c * far, sun[1] + s * far)], brick)
    stroke(heart(.24, 1.36, -.72) + heart(.24, 1.36, -.72)[:1], brick, .026)
    stroke([(-1.72 + k * .025, -1.02 + .05 * math.sin(k * .45)) for k in range(100)], blue)
    marker((-1.9, -1.35, .078), 100, BRICK)
    marker((.2, -1.05, .078), 78, INK)
    soil, leaf = pot_on_saucer((2.45, .75, 0), .5, .9, clay(CLAY, raw=True)), foliage('#3f5f3c', '#7d9250')
    for i in range(22):
        frond((1.5 - (i % 5) * .15) * HAND.uniform(.9, 1.05), .34, 84 - (i % 5) * 10, 30 - (i % 5) * 16, leaf, (2.45, .75, soil), i * 137.5)
    look((2.2, -11.2, 4.4), (.3, 0, 1.72), 61, 1.)
    light()


def glass_frame(glass, high):
    shelf(1.6)
    lean = math.radians(80)  # it rests on the shelf and against the wall
    both = group((-.32, WALL - .02 - .9 * math.cos(lean), .9 * math.sin(lean)))
    both.rotation_euler = lean, 0, 0
    lying(2.4, 1.8, high, glass, (0, 0, 0), both)
    print_ = lying(1.68, 1.12, .006, paper('#e9e6df'), (0, 0, high + .001), both)
    flat_art(1.6, 1.04, printed(photo('sunrise', 128, 3, 62, 900, 585)), print_, .0065)
    lying(2.4, 1.8, high, glass, (0, 0, high + .009), both)
    metal, full = steel(rough=.2), 2 * high + .009
    for x, y, turn in ((-1.2, .45, 0), (-1.2, -.45, 0), (1.2, .45, 180), (1.2, -.45, 180), (-.6, .9, -90), (.6, .9, -90)):
        clip = group((x, y, 0), turn, both)
        for z in (full, -.014):
            box(.12, .15, .014, metal, (.05, 0, z), radius=.035, parent=clip)
        lying(.014, .15, full + .028, metal, (-.008, 0, -.014), clip)
    look((1.7, -5.9, 2.1), (.16, 1.0, .92), 58)
    light()


def glass_top(glass, high):
    room(6)
    wood, table, tall = sheet_material('eucalyptus'), group((0, 0, 0), 24), 3.7
    lying(4.5, 4.5, .22, wood, (0, 0, tall - .22), table)
    for x in (-1.95, 1.95):
        for y in (-1.95, 1.95):
            leg = box(tall - .22, .26, .26, wood, (x - .13, y, 0), parent=table)  # the veins go along the leg
            leg.rotation_euler = 0, math.radians(-90), 0
            leg.location = x + .13, y, (tall - .22) / 2
    for turn in range(4):
        standing(3.66, .4, .12, wood, (0, -1.9, tall - .62), group((0, 0, 0), turn * 90, table))
    rubber = plain('#d9deda', .3, 0., Transmission_Weight=.6)
    for x in (-2.05, 2.05):
        for y in (-2.05, 2.05):
            turned([(0, 0), (.06, 0), (.05, .03), (0, .03)], rubber, (x, y, tall), 24, table)
    lying(4.5, 4.5, high, glass, (0, 0, tall + .03), table)
    top = tall + high + .032
    tumbler((.95, -.6, top), .4, 1.15)  # cold water: a very hot mug can crack ordinary glass
    book(1.5, 1.05, .18, LILAC, (-.75, -.75, top), table, 14)
    vase = clay(STONE, foot=.1)
    turned(eased([(0, 0), (.26, 0), (.31, .02), (.43, .22), (.45, .42), (.3, .74), (.19, .92), (.19, 1.02), (.215, 1.06), (.19, 1.06), (.155, 1.0), (.15, .9)]), vase, (-.35, 1.0, top), 96, hand=.03)
    leaf = foliage('#3f5f3c', '#7d9250')
    for i in range(16):
        frond((1.5 - (i % 4) * .16) * HAND.uniform(.9, 1.05), .32, 84 - (i % 4) * 11, 30 - (i % 4) * 18, leaf, (-.35, 1.0, top + .9), i * 137.5)
    look((2.6, -14.0, 10.4), (.0, .1, 2.5), 55, 1.2)
    light()


def tic_tac_toe(board, high):
    """A game that has already begun: six buttons on the board and four waiting."""
    room()
    line, one, two = {'marble': (INK, '#a8402a', '#2f4f6e')}.get(board.name, (CREAM, '#b0502e', '#e4dac6'))
    hole = plain('#1a1412', .9)
    base = group((-.35, .12, 0), 13)
    box(1.94, 1.94, .014, felt('#5b554c'), parent=base)
    slab = box(2, 2, high, board, (0, 0, .014), soft=.012, parent=base)
    if board.name == 'fibercement':  # this one is painted, because it drinks water
        box(1.985, 1.985, .004, plain('#4d6857', .7, .12), (0, 0, high), soft=.002, parent=slab)
    top, ink = high + (.004 if board.name == 'fibercement' else 0), plain(line, .42)
    for turn in (0, 90):
        for side in (-1, 1):
            across = [(-.86, .33 * side), *[(-.86 + 1.72 * k / 24, .33 * side + .004 * math.sin(k * .7 + side + turn)) for k in range(25)]]
            stroke = solid([*[(x, y - .021) for x, y in across[1:]], *[(x, y + .021) for x, y in reversed(across[1:])]], .0015, ink, (0, 0, top + (.0005 if turn else 0)), (0, 0, turn), .0005, slab)
            stroke.visible_shadow = False
    first, second = plain(one, .28), plain(two, .28)
    for shade, places in ((first, ((0, 0), (.66, .65), (-.65, .02))), (second, ((-.64, -.66), (.65, -.02), (-.02, .66)))):
        for x, y in places:
            button(shade, hole, (x + HAND.gauss(0, .02), y + HAND.gauss(0, .02), top + .002), size=1.5, parent=slab)
    for shade, x, y in ((first, 1.12, -.5), (second, 1.4, -.1), (second, 1.2, -.98), (first, 1.56, -.6)):
        button(shade, hole, (x, y, .001), size=1.5)
    look((1.0, -4.5, 4.7), (.05, -.1, .05), 72, 1.)
    light()


def pump_bottle(at, r, tall, shell, metal, parent=None):
    """Liquid soap, with its pump."""
    x, y, z = at
    turned(eased([(0, 0), (r * .94, 0), (r, .035), (r * 1.01, tall * .5), (r, tall - .1), (r * .93, tall - .02), (r * .6, tall + .03), (r * .4, tall + .035)], 5), shell, at, 96, parent, .012)
    turned([(0, 0), (r * .5, 0), (r * .52, .015), (r * .52, .14), (r * .48, .155), (.055, .16), (.055, .36), (0, .36)], metal, (x, y, z + tall + .02), 48, parent)
    turned([(0, 0), (.12, 0), (.13, .015), (.125, .085), (.11, .1), (0, .105)], metal, (x, y, z + tall + .34), 48, parent)
    wire(eased([(0, 0, 0), (.16, 0, .012), (.3, 0, .004), (.37, 0, -.035), (.385, 0, -.085)], 6), .036, metal, parent, (x, y, z + tall + .4))


def cream_tube(at, r, tall, shell, cap, parent=None, turn=0):
    """A tube of cream that stands on its cap: round below and flat above. Its drawing goes around it."""
    def build(shape):
        uv, rows, n = shape.loops.layers.uv.new(), [], 64
        for k in range(33):
            t = min(1, k / 30)
            a, b = r * (1 + .52 * t ** 1.2), r * (1 - t ** 1.5) + .012
            rows.append([shape.verts.new((-a * math.sin(i * math.tau / n), b * math.cos(i * math.tau / n), tall * k / 32)) for i in range(n)])
        for k, (a, b) in enumerate(zip(rows, rows[1:])):
            for i in range(n):
                face = shape.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
                for loop, at_ in zip(face.loops, ((i / n, k / 32), ((i + 1) / n, k / 32), ((i + 1) / n, (k + 1) / 32), (i / n, (k + 1) / 32))):
                    loop[uv].uv = 1 - at_[0], at_[1]
        shape.faces.new(rows[-1])
    x, y, z = at
    turned([(0, 0), (r * .9, 0), (r * .93, .02), (r * .93, .24), (r * .9, .26), (0, .26)], cap, at, 64, parent)
    one = mesh('tube', shell, build, (x, y, z + .255), (0, 0, turn), smooth=True)
    one.data.set_sharp_from_angle(angle=math.radians(40))
    one.parent = parent


def soap_base(board, high):
    """Beside the sink of a bathroom: a white basin, its tap and tiles behind."""
    room(3.1, face=tiles())
    china, chrome, black = plain('#dedcd5', .13, 0.), steel('#c9c8c5', .12), plain('#1d1b1b', .35)
    sink, drain = (-2.15, 1.0, 0), .16
    around(turned(eased([(0, .02), (.9, 0), (1.2, .03), (1.52, .42), (1.7, .95), (1.72, 1.03), (1.68, 1.07), (1.62, 1.05), (1.5, .7), (1.2, .3), (.8, .17), (.25, drain), (0, drain)], 8), china, sink, 160))
    around(turned([(0, 0), (.2, 0), (.2, .012), (.17, .02), (0, .016)], chrome, (sink[0], sink[1], drain), 48))
    x, y = -.2, 2.35  # the tap: it goes up and bends over the basin
    turned([(0, 0), (.24, 0), (.24, .03), (.17, .05), (.17, .5), (.15, .53), (0, .53)], chrome, (x, y, 0), 64)
    aim = Vector((sink[0] - x, sink[1] - y, 0)).normalized()
    bow = [Vector((0, 0, 1.45)) + aim * (.52 - .52 * math.cos(a * math.pi / 20)) + Vector((0, 0, .52 * math.sin(a * math.pi / 20))) for a in range(21)]
    wire([(0, 0, .4), *bow, bow[-1] - Vector((0, 0, .22))], .085, chrome, at=(x, y, 0))
    wire([(.1, 0, .33), (.34, -.05, .36), (.52, -.09, .42)], .04, chrome, at=(x, y, 0))
    base = group((.62, -.62, 0), 7)
    glassy = board.name == 'glass'
    rubber = plain('#d9deda', .3, 0., Transmission_Weight=.6) if glassy else plain('#232021', .7)
    for a in (-1.12, 1.12):
        for b in (-.47, .47):
            turned([(0, 0), (.055, 0), (.065, .05), (0, .05)], rubber, (a, b, 0), 32, base)
    lying(2.5, 1.2, high, board, (0, 0, .05), base)
    top = .05 + high
    pump_bottle((-.78, .08, top), .33, 1.0, clay(BONE), black, base)
    jar = plain('#cdd4cf', .08, 0., Transmission_Weight=.35, IOR=1.45)
    turned(eased([(0, 0), (.3, 0), (.33, .03), (.335, .2), (.32, .3), (.3, .32)], 5), jar, (.06, -.1, top), 80, base)
    turned([(0, .3), (.335, .3), (.34, .31), (.34, .46), (.33, .475), (0, .475)], sheet_material('eucalyptus'), (.06, -.1, top), 80, base)
    art, u, v = canvas(1000, 600, '#8d7f9b')
    paint(art, .36 - v, CREAM)
    paint(art, np.maximum(np.hypot(u - .833 - .1, v - .6) - .17, np.hypot(u - .833 + .1, v - .6) - .17), '#54695b')
    paint(art, np.maximum(np.abs(u - .833) - .003, np.abs(v - .6) - .12), CREAM)
    for k, long in enumerate((.09, .06)):
        paint(art, np.maximum(np.abs(u - .833) - long, np.abs(v - .82 - k * .045) - .007), INK)
    cream_tube((.84, .1, top), .21, 1.02, printed(art, .34), plain(CREAM, .3), base, 4)
    look((1.5, -7.0, 2.9), (.0, .2, .75), 68, .8)
    light()


def soil_bed(wide, deep, at, material, rough=.07):
    """Loose soil: a floor with lumps, and crumbs over it."""
    def height(x, y):
        return rough * (.8 * cloud.fractal((x * 1.1, y * 1.1, 0), .9, 2., 5) + .5 * cloud.fractal((x * 5, y * 5, 3), .5, 2.2, 5))

    def build(shape):
        n, m = int(wide * 30), int(deep * 30)
        rows = [[shape.verts.new((x := wide * (i / n - .5), y := deep * (j / m - .5), height(x, y))) for i in range(n + 1)] for j in range(m + 1)]
        for a, b in zip(rows, rows[1:]):
            for i in range(n):
                shape.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    around(mesh('soil', material, build, at, smooth=True))
    places = []
    for _ in range(int(wide * deep * 420)):
        x, y, size = HAND.uniform(-.49, .49) * wide, HAND.uniform(-.49, .49) * deep, .007 + .016 * HAND.random() + .055 * HAND.random() ** 14
        places.append((at[0] + x, at[1] + y, at[2] + height(x, y) + size * .3, size))
    around(crumbs(places, material))


def garden_labels(board, high):
    """A bed with young plants, and the name of each one beside it."""
    room(7, low=1.1)
    ground = earth()
    soil_bed(11, 8.4, (0, -1.2, 0), ground)
    for z in (-.5, .06):
        around(box(16, .22, .54, sheet_material('eucalyptus'), (0, 3.1, z), (0, 0, 0), soft=.02))
    mint, sage, aloe = foliage('#3f7038', '#8fb04e'), foliage('#75886f', '#a9b596'), juicy('#5f8260', '#8d8a52')
    herb((-1.3, .5, 0), 12, 1.3, .46, .62, mint, 30, 5)
    herb((.38, .55, 0), 10, 1.25, .72, .34, sage, 34, 4)
    for i in range(17):
        fleshy(1.25 - i * .035, .24, .13, 24 + i * 3.6, 58 + i * 1.8, aloe, (1.95, .5, .0), i * 137.5)
    young = foliage('#5d8a3a', '#9dbb58')
    for x, y in ((-2.0, 2.0), (-.45, 2.15), (1.2, 2.0), (2.65, 2.15)):  # lettuce behind
        for i in range(20):
            frond(HAND.uniform(.55, .8), .5, 84 - (i % 10) * 8, 24 - (i % 10) * 9, young, (x, y, 0), i * 137.5)
    metal = board.name == 'aluminium'
    for name, x, y, turn, lean, color in (('Menta', -1.32, -.4, 7, 6, '#2f5f8a'), ('Salvia', .34, -.46, -5, 9, '#a63a26'), ('Aloe', 1.85, -.4, 4, 5, '#3d6b3a'), ('Kale', .1, -2.05, -78, 90, '#7a4a8a')):
        cut = corners(.4, 2, .1) if metal else [(-.2, -.72), (0, -1), (.2, -.72), (.2, 1), (-.2, 1)]
        waits = lean == 90  # the last one lies on the soil, so its point is seen
        one = solid(cut, high, board, (x, y, .135 if waits else .04), (90 - lean, 0, turn + HAND.gauss(0, 1)), .004)
        text = words(name, .32, plain('#0d0a09' if metal else color, .5), one, (.01, .1 if waits else .5, high + .001), 'segoeprb.ttf')
        text.rotation_euler, text.data.extrude, text.data.offset = (0, 0, math.pi / 2), .001, .004
        if not waits:  # the soil that the strip pushed up
            crumbs([(x + HAND.gauss(0, .16), y + HAND.gauss(-.03, .06), HAND.uniform(0, .05), HAND.uniform(.012, .05)) for _ in range(150)], ground)
    look((1.0, -6.2, 3.7), (.1, .0, .5), 70, .75)
    light()
    if metal:  # it mirrors the dark soil, and then the names are hard to read
        glow((-1.5, -9, 1.2), (0, 0, .6), (4, 1.6), 190)


def tumbler(at, r, tall):
    """Cold water: ice in it, and drops on the outside."""
    x, y, z = at
    wall, foot, level, inside = .026, .1, tall * .8, lambda h: r * (.9 + .1 * h / tall)
    turned([(0, 0), (inside(0) - .03, 0), (inside(0), .02), *[(inside(tall * k / 8), tall * k / 8) for k in range(1, 8)], (r, tall - .012), (r - wall * .3, tall), (r - wall * .8, tall - .004),
            *[(inside(tall * k / 8) - wall, tall * k / 8) for k in range(7, 0, -1)], (inside(foot) - wall - .05, foot + .004), (0, foot)], clear('glass'), at, 128)
    water, ice = clear('water', '#f4fafb', 1.33), clear('ice', '#f3f9fb', 1.31, .04, .9)
    turned([(0, foot - .002), (inside(foot) - wall - .046, foot + .002), *[(inside(tall * k / 8) - wall + .003, tall * k / 8) for k in range(1, 6)], (inside(level) - wall + .003, level), (inside(level) - wall - .02, level - .008), (0, level - .008)], water, at, 128)
    for dx, dy, h, turn in ((-.12, .06, level - .16, 20), (.13, .09, level - .12, 66), (.03, -.13, level - .19, 48), (-.04, .05, level - .43, 10)):
        cube = box(.23, .23, .23, ice, (x + dx, y + dy, z + h), (HAND.uniform(-20, 20), HAND.uniform(-20, 20), turn))
        cube.modifiers['edge'].width, cube.modifiers['edge'].segments = .045, 5
        cube.data.shade_smooth()
    drop = ball(.03, water, (x, y, z - 5))
    drop.modifiers.clear()
    for i in range(230):
        a, h, size = HAND.uniform(0, math.tau), HAND.uniform(.06, level + .05), .16 + .75 * HAND.random() ** 3
        out = inside(h) + .002
        one = again(drop, (x + out * math.cos(a), y + out * math.sin(a), z + h), size, (0, 0, a))
        one.scale.x, one.scale.z = size * .5, size * HAND.uniform(1, 1.5)
    bpy.data.objects.remove(drop)


def glass_coasters(glass, high):
    """Slices of fruit, painted on the back. They are for cold drinks, so nothing in the picture is hot."""
    room()
    side = glass.node_tree.nodes['side'].inputs
    side['Base Color'].default_value, side['Transmission Weight'].default_value = (*rgb('#478c78'), 1), .3
    foot, white = clear('foot', '#eef2f0', 1.45, .15), plain('#ece6d6', .5)

    def coaster(at, turn, skin, flesh):
        one = group(at, turn)
        for x in (-.375, .375):
            for y in (-.375, .375):
                turned([(0, 0), (.045, 0), (.05, .01), (.045, .03), (0, .03)], foot, (x, y, 0), 32, one)
        for r, z, shade in ((.375, .023, plain(skin, .5)), (.335, .0255, white)):
            solid(circle(r, 96), .002, shade, (0, 0, z), soft=.0005, parent=one)
        pulp = plain(flesh, .5, .1)
        for k in range(9):
            a = k * 40 + 5
            piece = [(.045 * math.cos(math.radians(a)), .045 * math.sin(math.radians(a))), *[(.3 * math.cos(math.radians(a + d)), .3 * math.sin(math.radians(a + d))) for d in range(-16, 17, 4)]]
            solid(piece, .0015, pulp, (0, 0, .028), soft=.0004, parent=one)
        box(.9, .9, high, glass, (0, 0, .03), radius=.03, soft=.006, parent=one)
    coaster((-.42, .42, 0), 8, '#cf7a22', '#e08e2e')
    coaster((.72, .42, 0), -14, '#7d9a2c', '#a3bd4a')
    coaster((-.05, -.62, 0), -9, '#c79a1e', '#e2bd45')
    coaster((1.13, -.6, 0), 12, '#c4623c', '#c9473a')
    tumbler((-.42, .42, .03 + high), .33, 1.18)
    look((1.2, -4.8, 3.5), (.06, -.02, .24), 68, 1.1)
    light()


def terrarium(glass, high):
    """Five pieces of glass and no lid. From below: small stones, soil and plants."""
    room(7)
    long, deep, tall = 2., 1.2, 1.2
    side = glass.node_tree.nodes['side'].inputs
    side['Base Color'].default_value, side['Transmission Weight'].default_value = (*rgb('#478c78'), 1), .3
    all_ = group((-.1, 0, 0), 16)
    lying(long, deep, high, glass, (0, 0, 0), all_)
    for y in (-deep / 2 + high, deep / 2):
        standing(long, tall, high, glass, (0, y, high), all_)
    for x in (-long / 2, long / 2 - high):
        standing(deep - 2 * high, tall, high, glass, (x, 0, high), all_, 90)
    seal = plain('#dfe3df', .3, 0., Transmission_Weight=.5)
    for a in (-1, 1):  # the silicone in the corners
        for b in (-1, 1):
            solid([(0, 0), (-.018 * a, 0), (0, -.018 * b)], tall - .02, seal, (a * (long / 2 - high), b * (deep / 2 - high), high + .01), soft=.002, parent=all_)
    w, d = long / 2 - high - .012, deep / 2 - high - .012
    pebbles = [ball(.055, plain(c, .55, .1), (0, 0, -9), all_, rough=.09, flat=.7, small=.8) for c in ('#cfc8ba', '#b3aa9b', '#e0dace', '#96897a')]
    lying(2 * w - .1, 2 * d - .1, .2, plain('#8f8678', .9), (0, 0, high), all_)
    for i in range(1500):  # stones against the four sides, and a few in between
        x, y = HAND.uniform(-w, w), HAND.uniform(-d, d)
        if i % 5:
            x, y = (x, math.copysign(d - .035, HAND.uniform(-1, .6))) if i % 3 else (math.copysign(w - .035, x), y)
        x, y = max(-w + .035, min(w - .035, x)), max(-d + .035, min(d - .035, y))
        again(pebbles[i % 4], (x, y, high + .035 + HAND.random() * .2), HAND.uniform(.6, 1.05))
    soil, level = earth(), high + .56

    def ground(shape):
        n, m, foot = 60, 36, high + .21
        rows = [[(2 * w * (i / n - .5), 2 * d * (j / m - .5)) for i in range(n + 1)] for j in range(m + 1)]
        up = [[shape.verts.new((x, y, level + .07 * cloud.fractal((x * 2.2, y * 2.2, 1), .8, 2., 6) + .05 * x)) for x, y in row] for row in rows]
        for a, b in zip(up, up[1:]):
            for i in range(n):
                shape.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
        edge = [*up[0], *[row[-1] for row in up[1:]], *reversed(up[-1][:-1]), *[row[0] for row in reversed(up[1:-1])]]
        low = [shape.verts.new((v.co.x, v.co.y, foot + .03 * cloud.fractal((v.co.x * 5, v.co.y * 5, 7), .8, 2., 4))) for v in edge]
        for i in range(len(edge)):
            j = (i + 1) % len(edge)
            shape.faces.new((edge[i], edge[j], low[j], low[i]))
    mesh('ground', soil, ground, smooth=True).parent = all_
    grains = []
    for i in range(9000):  # against the front glass, against the two short ones and on top
        x, y, z = HAND.uniform(-w, w) * .985, HAND.uniform(-d, d) * .97, HAND.uniform(high + .21, level - .01)
        size = .008 + .01 * HAND.random() + (.022 * HAND.random() ** 8 if i % 5 > 2 else 0)
        x, y, z = ((x, -d + .01, z + .05 * x), (math.copysign(w - .01, x), y, z + .05 * x), (x, y, level + .05 * x + .01))[(0, 0, 1, 2, 2)[i % 5]]
        grains.append((x, y, z, size))
    crumbs(grains, soil, all_)
    n = Nodes('moss')
    tuft = n.noise((1., 1., 1.), Scale=30., Detail=7., Roughness=.8)
    n.bump(tuft, 1., .05)
    moss = n.finish(n.ramp(tuft, (.34, '#2b3a18'), (.52, '#5a7431'), (.68, '#93a552')), 1.)
    for x, y, r in ((-.78, -.3, .17), (-.6, -.42, .13), (.05, -.42, .15), (.2, -.36, .11), (.8, .3, .17), (-.15, .4, .2), (.62, -.44, .1), (-.42, .34, .13)):
        tufts = []
        for _ in range(int(r * 1700)):  # a cushion of small points
            a, far = HAND.uniform(0, math.tau), r * math.sqrt(HAND.random())
            tufts.append((max(-w + .03, min(w - .03, x + far * math.cos(a) * 1.25)), max(-d + .03, min(d - .03, y + far * math.sin(a) * .8)), level + .05 * x + .55 * r * math.sqrt(1 - (far / r) ** 2) - .02 + HAND.gauss(0, .006), HAND.uniform(.012, .026)))
        crumbs(tufts, moss, all_)
    rosette((-.38, -.08, level + .02), .4, juicy('#8fa98f', '#b07a78'), all_)
    rosette((.42, -.16, level + .05), .3, juicy('#a98fa6', '#8a5a78'), all_, 28)
    rosette((-.62, .3, level), .22, juicy('#a9b878', '#c08a52'), all_, 26)
    spiky = juicy('#4f7a4c', '#93a85e')
    for i in range(16):  # and a taller one
        fleshy(.72 - i * .012, .13, .07, 56 + i * 2, 74 + i, spiky, (.55, .22, level + .04), i * 137.5, all_)
    for x, y, k in ((1.2, -.42, 0), (1.33, -.27, 2), (1.1, -.6, 1), (1.42, -.5, 3)):  # some stones were left over
        again(pebbles[k], (x, y, .035), 1.1, (0, 0, k))
    for thing in pebbles:
        around(thing)
    look((1.3, -5.6, 2.7), (.05, 0, .62), 70, .9)
    light()


def edge_band(board, w, d, high):
    """A thin white band glued on the four edges of a board, so that nobody sees the chips inside."""
    band = plain('#e9e7e1', .34, .02)
    for long, x, y, turn in ((w, 0, -d / 2, 0), (d, w / 2, 0, 90), (w, 0, d / 2, 180), (d, -w / 2, 0, 270)):
        box(long + .008, .008, high + .002, band, (x, y, -.001), (0, 0, turn), soft=.002, parent=board)


def bunch(at, turn, metals, tag, parent=None):
    """Two keys and a tag on a ring. `at` is the point of the hook that holds it."""
    r, thin, all_ = .135, .011, group(at, turn, parent)
    wire([(r * math.sin(a * math.tau / 48), .006 * math.sin(a * math.tau / 48 * .5), -r + r * math.cos(a * math.tau / 48)) for a in range(48)], thin, steel('#c4c2bd', .18), all_, closed=True)
    foot = -2 * r

    def swing(angle, out, twist):
        """Something that hangs from the lowest part of the ring."""
        a = math.radians(angle)
        one = group((r * math.sin(a), out, foot + r - r * math.cos(a)), 0, all_)
        one.rotation_euler = 0, -a * .8, math.radians(twist)
        return one
    for k, (angle, out, twist, metal) in enumerate(((-16, -.03, -52, metals[0]), (3, .012, -38, metals[1]))):
        key = swing(angle, out, twist)
        head = circle(.125, 40) if k == 0 else [(x, y) for x, y in corners(.25, .23, .07)]
        teeth = [(.045, -.12), (.045, -.2), (.045, -.3), (.022, -.33), (.045, -.36), (.045, -.39), (.018, -.42), (.045, -.455), (.026, -.49), (.045, -.52), (.04, -.56), (0, -.59), (-.045, -.55), (-.045, -.12)]
        ring = [(x, y) for x, y in head if y > -.105 or abs(x) > .045]
        middle = .055 if k == 0 else .05
        outline = [p for p in sorted(ring, key=lambda p: (math.atan2(p[0], -p[1])) % math.tau)]
        hole = circle(.036, 24, 0, middle)
        whole = [*teeth[::-1], *outline]
        flat = solid([(x, y) for x, y in whole], .022, metal, (0, .011, -middle - .025), (90, 0, 0), .004, key)
        solid(hole, .0235, plain('#191614', .9), (0, .0118, -middle - .025), (90, 0, 0), .0004, key)
        box(.02, .36, .0238, plain('#6d675d', .5), (-.012, .0119, -middle - .025 - .33), (90, 0, 0), soft=.0005, parent=key)
    note = swing(24, -.055, -58)
    box(.26, .46, .03, tag, (0, .015, -.24), (90, 0, 0), radius=.06, soft=.008, parent=note)
    solid(circle(.03, 24), .032, plain('#191614', .9), (0, .016, -.075), (90, 0, 0), .0004, note)


def key_rack(board, high):
    shelf(1.9)
    w, h, x, z = 4., 1., -.6, 1.98
    one = hang(board, high, w, h, x, z)
    if board.name == 'melamine':
        edge_band(one, w, h, high)
    for side in (-1, 1):
        turned([(0, .018), (.02, .02), (.045, .012), (.055, 0)], steel(), (side * 1.82, 0, high), 40, one)
        for turn in (0, 90):
            box(.05, .009, .002, plain('#26221f', .8), (side * 1.82, 0, high + .0185), (0, 0, turn + 20 * side), soft=.0004, parent=one)
    brass, front = steel('#b89658', .24), WALL - .03 - high
    hooks = [-1.36, -.68, 0, .68, 1.36]
    for hx in hooks:  # each one is screwed into the board, and bends up at the end
        turned([(0, 0), (.075, 0), (.075, .012), (.05, .022), (.026, .03), (0, .03)], brass, (hx, .02, high), 40, one)
        bend = [(hx, .02, high), (hx, .02, high + .06), (hx, .01, high + .1), *[(hx, -.075 - .1 * math.sin(a * math.pi / 10), high + .2 - .1 * math.cos(a * math.pi / 10)) for a in range(11)], (hx, -.02, high + .3), (hx, .03, high + .305)]
        wire(eased(bend, 4), .02, brass, one)
        ball(.028, brass, (hx, .04, high + .305), one)
    nickel, gold = steel('#bdbbb6', .26), steel('#b7975c', .28)
    low = z - .175 + .031
    for k, (color, turn, metals) in enumerate(((BRICK, 38, (nickel, gold)), (GREEN, 24, (gold, nickel)), (YELLOW, 46, (nickel, nickel)))):
        bunch((x + hooks[(0, 2, 3)[k]], front - .2, low), turn, metals, plain(color, .5, .1))
    look((1.25, -6.5, 1.9), (.12, 1.1, 1.3), 57)
    light()


def folded_cloth(w, d, high, color, at, parent, turn=0):
    """Clothes folded in three: the edge shows the folds."""
    one, fabric = group(at, turn + HAND.gauss(0, 1.5), parent), wool(color)
    for k in range(2):
        half, r, at_ = Vector((w * HAND.uniform(.93, 1) / 2, d * HAND.uniform(.93, 1) / 2, high / 4 * 1.1)), high / 4, Vector((k, high * 9, w)) * 7

        def build(shape):
            bmesh.ops.create_cube(shape, size=2)
            bmesh.ops.subdivide_edges(shape, edges=shape.edges, cuts=44, use_grid_fill=True)
            for v in shape.verts:
                p = Vector([a * b for a, b in zip(v.co, half)])
                inner = Vector([max(-b + r, min(b - r, a)) for a, b in zip(p, half)])
                p = inner + (p - inner).normalized() * r if (p - inner).length > 1e-6 else p
                sag = (abs(p.x / half.x) ** 6 + abs(p.y / half.y) ** 6) * .14 * high
                soft = Vector((cloud.fractal((p.y * 2.4 + at_.x, p.z, at_.y), .8, 2., 3), cloud.fractal((p.x * 2.4 + at_.y, p.z, at_.x), .8, 2., 3), 0)) * .035
                v.co = p + soft + Vector((0, 0, .05 * high * cloud.fractal((p.x * 2 + at_.x, p.y * 2 + at_.y, 0), .8, 2., 4) - sag))
        mesh('layer', fabric, build, (HAND.gauss(0, .015), HAND.gauss(0, .015), (k + .5) * high / 2), (0, 0, HAND.gauss(0, .8)), smooth=True).parent = one


def crate(board, high):
    """An open box on the floor, with clothes and folders in it."""
    room()
    all_ = group((0, 0, 0), -15)
    long, deep, tall = 3.5, 2.5, 1.5
    edge_band(lying(long, deep, high, board, (0, 0, 0), all_), long, deep, high)
    band = plain('#e9e7e1', .34, .02)
    for y in (-deep / 2 + high, deep / 2):
        standing(long, tall, high, board, (0, y, high), all_)
        lying(long + .01, high + .004, .008, band, (0, y - high / 2, high + tall), all_)
        for x in (-1, 1):
            standing(high, tall, .008, band, (x * (long / 2 + .003), y - high / 2, high), all_, 90)
    for x in (-long / 2, long / 2 - high):
        standing(deep - 2 * high, tall, high, board, (x, 0, high), all_, 90)
        lying(high + .004, deep - 2 * high, .008, band, (x + high / 2, 0, high + tall), all_)
    front = group((0, -deep / 2, high), parent=all_)
    front.rotation_euler = math.radians(90), 0, 0
    screws([(side * (long / 2 - high / 2), z) for side in (-1, 1) for z in (.25, .75, 1.25)], .001, front)
    floor = high
    for k, color in enumerate((INK, BONE, BLUE, STONE, BONE, BLUE)):  # a pile of clothes
        folded_cloth(1.3 - .05 * (k % 3), 1.75 - .06 * (k % 2), .3, color, (-.84, -.05, floor + k * .29), all_, 0)
    standing_books((GREEN, BONE, YELLOW, INK, STONE, BRICK), .02, -.62, floor, all_)
    toys = sheet_material('eucalyptus'), sheet_material('plywood')
    for at, turn, kind in (((2.66, -1.2, 0), 21, 0), ((2.04, -1.36, 0), -9, 1), ((2.33, -1.28, .465), 38, 0)):  # bare wood
        box(.46, .46, .46, toys[kind], at, (0, 0, turn), radius=.03, soft=.02)
    look((-1.6, -7.4, 5.2), (.1, 0, .8), 66, 1.)
    light()


def door_plate(board, high):
    """The lower part of a door. The plate takes the knocks of the shoes."""
    around(box(40, 40, .1, concrete(), (0, 0, -.1)))  # the plate mirrors the floor, so on wood it would look like wood
    wall, white, color = 1.0, plain('#cfcabd', .5, .05), brushed('#5a7566')
    for x in (-13.35, 13.35):
        around(box(17.2, .4, 30, plaster(), (x, wall + .2, 0)))
    around(box(12, .1, 30, plain('#1c1815', .9), (0, wall + 1.2, 0)))
    for side in (-1, 1):  # the frame of the door and the skirting board of the wall
        around(box(.85, .5, 30, white, (side * 4.52, wall + .1, 0), soft=.02))
        around(box(12, .14, 1.0, white, (side * (4.95 + 6), wall - .06, 0), soft=.03))
    face = wall + .02
    around(box(8.1, .3, 24, color, (0, face + .27, .06)))
    for x in (-3.45, 3.45):  # two sides, the lower part and the panels between them
        around(box(24, 1.2, .14, color, (x, face + .14, 12.06), (90, 90, 0), soft=.02))
    around(box(5.7, 2.35, .14, color, (0, face + .14, 1.235), (90, 0, 0), soft=.02))
    around(box(21, .9, .14, color, (0, face + .14, 12.92), (90, 90, 0), soft=.02))
    for x in (-1.65, 1.65):
        around(box(14, 1.85, .09, color, (x, face + .14, 9.95), (90, 90, 0), soft=.05))
    box(7, 1.5, high, board, (0, face - .001, 1.0), (90, 0, 0), radius=.07, parent=None)
    coir = Nodes('coir')  # a coarse mat, for the feet
    hairs = coir.noise((1., 1., .4), Scale=34., Detail=6., Roughness=.8, Distortion=1.2)
    coir.bump(hairs, 1., .06)
    mat = box(5.3, 2.7, .05, plain('#26221f', .85, .3), (-.75, -1.95, 0), (0, 0, 1.2), radius=.06, soft=.02)
    box(4.9, 2.3, .11, coir.finish(coir.ramp(hairs, (.32, '#4b3822'), (.5, '#8a6a42'), (.66, '#b8955f')), 1.), (0, 0, .03), radius=.04, soft=.03, parent=mat)
    box(.01, .01, .01, white, (0, wall + .9, 4.6))  # behind the door, so that the frame is not only floor
    look((-1.6, -12.5, 4.4), (.4, .4, 1.3), 62, 1.2)
    light()
    glow((-4.5, -11, 1.9), (0, 1, .9), (3, 2), 300)


def crumbs(places, material, parent=None):
    """Many small lumps as one thing. Each place is x, y, z and the size."""
    rng, shape = np.random.default_rng(3), bmesh.new()
    bmesh.ops.create_icosphere(shape, subdivisions=2, radius=1)
    faces, points = np.array([[v.index for v in f.verts] for f in shape.faces]), np.array([v.co for v in shape.verts])
    shape.free()
    places = np.array(places)
    many, each = len(places), len(points)
    lumps = points[None] * (1 + rng.normal(0, .2, (many, each, 1))) * rng.uniform(.65, 1.2, (many, 1, 3))
    data = bpy.data.meshes.new('crumbs')
    data.from_pydata((lumps * places[:, None, 3:] + places[:, None, :3]).reshape(-1, 3).tolist(), [], (faces[None] + np.arange(many)[:, None, None] * each).reshape(-1, 3).tolist())
    data.materials.append(material)
    thing = bpy.data.objects.new('crumbs', data)
    bpy.context.collection.objects.link(thing)
    thing.parent = parent
    return thing


# ------------------------------------------------- fabric and leather

def soft_material(kind, side='front'):
    """Fabric, faux leather, tarpaulin or leather, seen on its good side, on its `back` or where it was cut (`edge`). It is laid along the piece, so it bends with it."""
    n = Nodes(kind if side == 'front' else f'{kind} {side}', 'UV')
    noise, blend, sums, between = n.noise, n.blend, n.sums, n.between
    at = n.add('ShaderNodeSeparateXYZ')
    n.link(n.spot(1., 1., 1.), at.inputs['Vector'])
    across, along = at.outputs[0], at.outputs[1]
    worn, fuzz = noise((1., 1., 1.), Scale=1.3, Detail=6., Roughness=.6), noise((1., 1., 1.), Scale=70., Detail=5., Roughness=.75)

    def threads(source, wide):
        """Rounded threads side by side, from 0 in the gap to 1 in the middle."""
        return sums('DIVIDE', sums('PINGPONG', source, wide / 2), wide / 2)
    if kind == 'denim':
        slub, weft = noise((55., 1.1, 1.), Scale=1., Detail=4., Roughness=.7), threads(along, .013)
        twill = between(threads(sums('ADD', across, sums('MULTIPLY', along, .8)), .034), 0., 1., .42, .95)
        if side == 'edge':
            return n.finish(n.ramp(fuzz, (.35, '#aab3bd'), (.6, '#e6e7e6')), .95)
        dark, pale = ('#1c3350', '#7392b4') if side == 'front' else ('#7f94ab', '#c6d0d9')
        tone = blend(dark, pale, sums('MULTIPLY', twill, between(weft, .35, .95, .2, .8)))
        tone = blend(tone, n.ramp(slub, (.34, '#8f9cab'), (.52, '#ffffff'), (.68, '#ffffff')), .8, 'MULTIPLY')
        tone = blend(tone, pale, sums('MULTIPLY', between(slub, 0., .5, .6, .74), between(worn, .4, 1.)))
        n.bump(sums('ADD', twill, sums('MULTIPLY', slub, .8)), .5, .006)
        n.main.inputs['Sheen Weight'].default_value, n.main.inputs['Specular IOR Level'].default_value = .12, .2
        scan = scanned(n, 'denim_fabric_04', 4.)
        if scan:
            tone = blend(tone, n.ramp(scan, (.32, '#a9b2bd'), (.52, '#ffffff')), .8, 'MULTIPLY')
        return n.finish(blend(tone, n.ramp(worn, (.3, '#c3c8cf'), (.68, '#ffffff')), .8, 'MULTIPLY'), .92)
    if kind == 'fauxleather':
        if side != 'front':  # a thin knitted cloth holds the plastic
            knit = sums('MULTIPLY', threads(across, .022), threads(along, .03))
            n.bump(knit, .6, .006)
            return n.finish(blend('#a89c86', '#d9cfba', knit), .95)
        pebbles, far = n.add('ShaderNodeTexVoronoi', Scale=34., feature='SMOOTH_F1', Randomness=.85), n.add('ShaderNodeTexVoronoi', Scale=34., feature='DISTANCE_TO_EDGE', Randomness=.85)
        for cell in (pebbles, far):
            n.link(n.spot(1., 1., 1.), cell.inputs['Vector'])
        grain = between(far.outputs['Distance'], 0., 1., 0., .3)
        n.bump(grain, .5, .008)
        n.main.inputs['Coat Weight'].default_value, n.main.inputs['Coat Roughness'].default_value = .18, .3
        tone = blend(n.ramp(grain, (0, '#c2b8b0'), (.5, '#ffffff')), FAUX, 1., 'MULTIPLY')
        return n.finish(blend(tone, n.ramp(worn, (.3, '#e2ddd8'), (.68, '#ffffff')), .6, 'MULTIPLY'), between(grain, .52, .34, 0., 1.))
    if kind == 'tarp':
        mesh_ = sums('MAXIMUM', between(threads(across, .042), 0., 1., .45, .8), between(threads(along, .042), 0., 1., .45, .8))
        if side == 'edge':  # the net of threads inside the plastic
            return n.finish(blend(TARP, '#e4e2da', mesh_), .7)
        n.bump(sums('ADD', sums('MULTIPLY', mesh_, .35), worn), .16, .01)
        n.main.inputs['Coat Weight'].default_value, n.main.inputs['Coat Roughness'].default_value = .25, .16
        tone = blend(TARP, n.ramp(mesh_, (0, '#e3e3df'), (1, '#ffffff')), .8, 'MULTIPLY')
        tone = tone if side == 'front' else blend(tone, '#dddbd2', .14)
        return n.finish(blend(tone, n.ramp(worn, (.3, '#dfdfdb'), (.7, '#ffffff')), .5, 'MULTIPLY'), .34)
    # The skin of a cow: no two places are equal, and it keeps some marks of its life.
    if side == 'edge':
        return n.finish(n.ramp(noise((3., 40., 3.), Scale=2., Detail=6., Roughness=.7), (.32, '#6b4527'), (.65, '#b98a5b')), .95)
    if side == 'back':
        n.bump(fuzz, .7, .012)
        n.main.inputs['Sheen Weight'].default_value = .25
        return n.finish(blend(n.ramp(fuzz, (.32, '#97724d'), (.6, '#c59e72')), n.ramp(worn, (.3, '#d6cdc2'), (.66, '#ffffff')), .8, 'MULTIPLY'), 1.)
    skin_, crease = n.add('ShaderNodeTexVoronoi', Scale=40., feature='DISTANCE_TO_EDGE'), noise((1.6, 5., 1.), turn=.5, Scale=3., Detail=7., Roughness=.65, Distortion=1.2)
    bent = n.add('ShaderNodeMix', data_type='RGBA', blend_type='LINEAR_LIGHT')
    wobble = n.add('ShaderNodeTexNoise', Scale=14., Detail=4.)
    n.link(n.spot(1., 1., 1.), wobble.inputs['Vector'])
    bent.inputs[0].default_value = .03
    n.link(n.spot(1., 1.25, 1.), bent.inputs[6])
    n.link(wobble.outputs['Color'], bent.inputs[7])
    n.link(bent.outputs[2], skin_.inputs['Vector'])
    grain = sums('MULTIPLY', between(skin_.outputs['Distance'], 0., 1., 0., .22), between(worn, .35, 1.))
    n.main.inputs['Specular IOR Level'].default_value = .35
    n.bump(sums('ADD', sums('MULTIPLY', grain, .5), crease), .45, .012)
    tone = n.ramp(noise((1., 1., 1.), Scale=1.9, Detail=8., Roughness=.68), (.28, '#74461c'), (.5, '#915a25'), (.72, '#ab7434'))
    tone = blend(tone, n.ramp(crease, (.32, '#b9a593'), (.55, '#ffffff')), .55, 'MULTIPLY')
    tone = blend(tone, n.ramp(grain, (0, '#c9b7a6'), (.5, '#ffffff')), .6, 'MULTIPLY')
    pore = scanned(n, 'leather_white', 3.)
    if pore:
        tone = blend(tone, n.ramp(pore, (.42, '#a18d7b'), (.56, '#ffffff')), .8, 'MULTIPLY')
    tone = blend(tone, '#6d4224', between(noise((1., 1., 1.), Scale=17., Detail=2.), 0., .6, .7, .76))
    return n.finish(tone, between(crease, .66, .52))


def scanned(n, name, wide):
    """How light the photograph of a real surface is, `wide` units from side to side. None if it is not here."""
    found = glob.glob(f'{SCANS}/{name}/*_diff*.jpg')
    if not found:
        return None
    texture, grey = n.add('ShaderNodeTexImage', image=bpy.data.images.load(found[0], check_existing=True)), n.add('ShaderNodeSeparateColor', mode='HSV')
    n.link(n.spot(1 / wide, 1 / wide, 1.), texture.inputs['Vector'])
    n.link(texture.outputs['Color'], grey.inputs[0])
    return n.sums('POWER', grey.outputs[2], 1 / 2.2)


def sides_of(board):
    """The same material on its back and where it was cut."""
    return [bpy.data.materials.get(f'{board.name} {side}') or soft_material(board.name, side) for side in ('back', 'edge')]


def bent(shape, rows=60, columns=60):
    """A piece of fabric: `shape` says where each point of it goes, with both ways from 0 to 1."""
    v, u = np.mgrid[0:1:rows * 1j, 0:1:columns * 1j]
    return np.stack(np.broadcast_arrays(*shape(u, v), u)[:3], -1).astype(float)


def long(points):
    """How far each point of a line is from its start."""
    return np.r_[0, np.cumsum(np.linalg.norm(np.diff(points, axis=0), axis=1))]


def wavy(points, much, small, seed=0.):
    """Soft waves, as nothing sewn is flat."""
    return points + np.array([[Vector((0, 0, much * cloud.fractal(Vector(p) * small + Vector((seed, seed * 2, 0)), .7, 2., 3))) for p in row] for row in points])


def skin(points, board, parent=None, hidden=False):
    """The fabric itself, with its two sides and its cut edge. `hidden` is a hem: the cut edge is folded inside."""
    rows, columns = points.shape[:2]
    spots = np.arange(rows * columns).reshape(rows, columns)
    data = bpy.data.meshes.new('skin')
    data.from_pydata(points.reshape(-1, 3).tolist(), [], np.stack([spots[:-1, :-1], spots[:-1, 1:], spots[1:, 1:], spots[1:, :-1]], -1).reshape(-1, 4).tolist())
    u, v = np.meshgrid(long(points[rows // 2]), long(points[:, columns // 2]))
    order = np.empty(len(data.loops), np.int32)
    data.loops.foreach_get('vertex_index', order)
    data.uv_layers.new(name='flat').data.foreach_set('uv', np.stack([u, v], -1).reshape(-1, 2)[order].astype(np.float32).ravel())
    data.shade_smooth()
    back, edge = sides_of(board)
    for material in (board, back, board if hidden else edge):
        data.materials.append(material)
    thing = bpy.data.objects.new('skin', data)
    bpy.context.collection.objects.link(thing)
    thing.parent = parent
    body = thing.modifiers.new('thick', 'SOLIDIFY')
    body.thickness, body.offset, body.material_offset, body.material_offset_rim = max(.014, THICK[board.name]), 0, 1, 2
    return thing


def spots_on(points, u, v, lift=0.):
    """Points on a bent piece, `lift` over its good side."""
    rows, columns = points.shape[:2]
    x, y = np.clip(np.asarray(u, float), 0, 1) * (columns - 1.0001), np.clip(np.asarray(v, float), 0, 1) * (rows - 1.0001)
    i, j = x.astype(int), y.astype(int)
    a, b = (x - i)[..., None], (y - j)[..., None]
    p, q, r, s = points[j, i], points[j, i + 1], points[j + 1, i], points[j + 1, i + 1]
    out = np.cross(q - p + s - r, r - p + s - q)
    return (p * (1 - a) + q * a) * (1 - b) + (r * (1 - a) + s * a) * b + out / np.maximum(np.linalg.norm(out, axis=-1, keepdims=True), 1e-9) * lift


def stitches(points, board, *lines, parent=None, size=1., under=False):
    """Seams: small dashes of thread along lines of the piece, each one a list of corners from 0 to 1."""
    verts, faces, half, count = [], [], THICK[board.name] / 2, 0
    for line in lines:
        corners_ = np.array(line, float)
        uv = np.concatenate([a + (b - a) * np.linspace(0, 1, 300)[:, None] for a, b in zip(corners_, corners_[1:])])
        way = spots_on(points, uv[:, 0], uv[:, 1], (max(.007, half) + .001) * (-1 if under else 1))
        up = way - spots_on(points, uv[:, 0], uv[:, 1])
        up /= np.linalg.norm(up, axis=1, keepdims=True)
        far = long(way)
        for start in np.arange(.02, far[-1] - .05 * size, .064 * size):
            steps = start + np.linspace(0, .042, 6) * size
            middle, lift = (np.stack([np.interp(steps, far, part[:, k]) for k in range(3)], 1) for part in (way, up))
            ahead = middle[-1] - middle[0]
            side = np.cross(ahead / np.linalg.norm(ahead), lift)
            for c, l, s, fat in zip(middle, lift, side, (.35, .85, 1, 1, .85, .35)):
                for a in range(6):
                    verts.append(c + (l * math.sin(a * math.tau / 6) * .7 + s * math.cos(a * math.tau / 6)) * .0085 * size * fat)
            faces += [(count + k * 6 + a, count + k * 6 + (a + 1) % 6, count + k * 6 + 6 + (a + 1) % 6, count + k * 6 + 6 + a) for k in range(5) for a in range(6)]
            faces += [tuple(range(count, count + 6)), tuple(range(count + 30, count + 36))]
            count += 36
    data = bpy.data.meshes.new('thread')
    data.from_pydata([tuple(v) for v in verts], [], faces)
    data.shade_smooth()
    data.materials.append(bpy.data.materials.get('thread') or named(plain(THREAD[board.name], .7, .1), 'thread'))
    thing = bpy.data.objects.new('thread', data)
    bpy.context.collection.objects.link(thing)
    thing.parent = parent
    return thing


def named(material, name):
    material.name = name
    return material


def fray(points, board, sides, parent=None, many=45):
    """The loose white threads of a cut in denim. The other materials do not have any."""
    if board.name != 'denim':
        return
    curve = bpy.data.curves.new('fray', 'CURVE')
    curve.dimensions, curve.bevel_depth, curve.bevel_resolution = '3D', .0026, 1
    for side in sides:
        rows = {'l': points[:, 0::1], 'r': points[:, ::-1], 'b': points.transpose(1, 0, 2), 't': points[::-1].transpose(1, 0, 2)}[side]
        far = long(rows[:, 0])
        for _ in range(int(far[-1] * many)):
            at = HAND.uniform(0, far[-1])
            k = min(len(far) - 2, max(0, int(np.searchsorted(far, at)) - 1))
            root, inner, ahead = Vector(rows[k, 0] + (rows[k + 1, 0] - rows[k, 0]) * HAND.random()), Vector(rows[k, 1]), Vector(rows[k + 1, 0] - rows[k, 0]).normalized()
            out, size = (Vector(rows[k, 0]) - inner).normalized(), HAND.uniform(.015, .055)
            line = curve.splines.new('POLY')
            line.points.add(3)
            lean, drop = HAND.gauss(0, .6), HAND.uniform(-.15, .25)
            for point, t in zip(line.points, (-.3, .3, .7, 1)):
                point.co = (*(root + (out + ahead * lean * t + Vector((0, 0, drop * t))) * size * t), 1)
    curve.materials.append(plain('#d9dcdc', .95, .1))
    thing = bpy.data.objects.new('fray', curve)
    bpy.context.collection.objects.link(thing)
    thing.parent = parent


def rounding(far, r):
    """How much a round corner of radius `r` takes from the width, `far` from the end."""
    return r - np.sqrt(np.maximum(r * r - (r - np.minimum(far, r)) ** 2, 0))


def strap(path, side, wide, board, parent=None, raw=False):
    """A long narrow strip along `path`. `side` is the way of its width, one for all or one for each point. `raw` ends are cut round."""
    path, r = np.array([tuple(p) for p in path], float), wide * .3
    far, side = long(path), np.broadcast_to(np.array(side, float), path.shape)
    if raw:  # with round corners
        steps = np.unique(np.concatenate([np.linspace(0, far[-1], len(path)), r * np.linspace(0, 1, 8) ** 2, far[-1] - r * np.linspace(0, 1, 8) ** 2]))
        path, side = (np.stack([np.interp(steps, far, part[:, k]) for k in range(3)], 1) for part in (path, side))
        far = steps
    half = wide / 2 - (rounding(np.minimum(far, far[-1] - far), r) if raw else 0 * far)
    points = path[:, None] + (side * half[:, None])[:, None] * np.linspace(-1, 1, 9)[None, :, None]
    skin(points, board, parent)
    edge = .045 / wide
    stitches(points, board, [(edge, .01), (edge, .99)], [(1 - edge, .01), (1 - edge, .99)], parent=parent, size=.8)
    if raw:
        fray(points, board, 'lrbt', parent, 30)
    return points


def snap(at, parent=None, turn=(0, 0, 0), size=1.):
    """A metal button that closes with a click."""
    one = turned(eased([(0, 0), (.085, 0), (.092, .012), (.082, .03), (.066, .034), (.058, .026), (.03, .03), (0, .032)], 3), steel('#c7c3ba', .24), at, 40, parent)
    one.rotation_euler, one.scale = [math.radians(a) for a in turn], [size] * 3


def puffed(w, h, sewn, air, pins, wall, stiff=1., frames=60):
    """Two rectangles sewn together at the sides `sewn` (l, r, b, t), with something soft inside. Blender lets them fall and fold as cloth does.
    It gives back the front, that looks to -y, and the back. `pins` are places from 0 to 1 that hang from something, and `wall` is how far the wall is."""
    columns, rows = int(w * 17), int(h * 17)
    ids, verts, faces, hung = {}, [], [], []
    for side in (0, 1):
        for j in range(rows):
            for i in range(columns):
                closed = (i == 0 and 'l' in sewn) or (i == columns - 1 and 'r' in sewn) or (j == 0 and 'b' in sewn) or (j == rows - 1 and 't' in sewn)
                key = 0 if closed else side, i, j
                if key not in ids:
                    u, v = i / (columns - 1), j / (rows - 1)
                    ids[key] = len(verts)
                    verts.append(((u - .5) * w, 0 if closed else (side * 2 - 1) * (.03 + .1 * math.sin(math.pi * u)), v * h))
                    if any(abs(u - a) * w < .16 and abs(v - b) * h < .1 for a, b in pins):
                        hung.append(ids[key])
                ids[side, i, j] = ids[key]
        for j in range(rows - 1):
            for i in range(columns - 1):
                spots = [ids[side, i, j], ids[side, i + 1, j], ids[side, i + 1, j + 1], ids[side, i, j + 1]]
                faces.append(spots[::-1] if side else spots)
    data = bpy.data.meshes.new('puffed')
    data.from_pydata(verts, [], faces)
    thing = bpy.data.objects.new('puffed', data)
    bpy.context.collection.objects.link(thing)
    fall = thing.modifiers.new('cloth', 'CLOTH')
    cloth_, hits = fall.settings, fall.collision_settings
    cloth_.quality, cloth_.mass, cloth_.air_damping = 8, .3, 3
    cloth_.tension_stiffness = cloth_.compression_stiffness = cloth_.shear_stiffness = 20 * stiff
    cloth_.bending_stiffness = .5 * stiff
    cloth_.use_pressure, cloth_.uniform_pressure_force = True, air
    hits.use_collision, hits.distance_min = True, .02
    thing.vertex_groups.new(name='pins').add(hung, 1, 'REPLACE')
    cloth_.vertex_group_mass = 'pins'
    behind = box(40, 40, .5, plain('#ffffff'), (0, wall + .5, 0), (90, 0, 0))
    behind.modifiers.clear()
    behind.modifiers.new('hit', 'COLLISION')
    behind.collision.thickness_outer = .02
    scene = bpy.context.scene
    fall.point_cache.frame_end = scene.frame_end = frames
    for frame in range(1, frames + 1):
        scene.frame_set(frame)
    found = thing.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
    where = np.empty(len(found.vertices) * 3, np.float32)
    found.vertices.foreach_get('co', where)
    where = where.reshape(-1, 3).astype(float)
    for old in (thing, behind):
        bpy.data.objects.remove(old)
    scene.frame_set(1)
    front, back = (np.array([[where[ids[side, i, j]] for i in range(columns)] for j in range(rows)]) for side in (0, 1))
    return front, back[:, ::-1]


def cushion(board, high):
    """It leans on the wall, on a wooden bench."""
    lean = math.radians(17)

    def half(way):
        def shape(u, v):
            a, b = np.sin((u * 2 - 1) * math.pi / 2) * way, np.sin((v * 2 - 1) * math.pi / 2)  # more points near the seam
            fat = .82 * ((1 - a * a) * (1 - b * b)) ** .5
            pull = .2 * np.exp(-((1 - np.abs(a)) / .13)), .2 * np.exp(-((1 - np.abs(b)) / .13))  # small folds that start at the seam
            fat = fat * (1 + pull[0] * np.sin(b * 17 + 2 * np.sin(b * 5 + way)) + pull[1] * np.sin(a * 15 + 2 * np.sin(a * 6 + 1 + way)))
            sag = 1 + .035 * (1 - b) / 2
            return a * 2 * sag * (1 - .075 * (1 - b * b) ** .8), -way * fat, b * 2 * (1 - .07 * (1 - a * a) ** .8)
        points = bent(shape, 110, 110)
        soft = np.array([[cloud.fractal(Vector(p) * .8 + Vector((way * 3, 0, 1)), .7, 2., 3) for p in row] for row in points])
        points[..., 1] += .08 * soft * np.minimum(np.abs(points[..., 1]) / .5, 1)
        return points

    def rests(points):
        x, y, z = np.moveaxis(points, -1, 0)
        return np.stack([x, y * math.cos(lean) + z * math.sin(lean), z * math.cos(lean) - y * math.sin(lean)], -1)
    front, back = rests(half(1)), rests(half(-1))
    low, wall = min(front[..., 2].min(), back[..., 2].min()) + .07, back[..., 1].max()
    all_ = group((-.35, 0, 0), -6)
    for points in (front, back):
        points[..., 2] = np.maximum(points[..., 2] - low, .01)
        skin(points, board, all_).modifiers.clear()  # closed, so only its outside is seen
    room(wall + .16)
    pile = group((2.75, .1, 0), 9)
    book(1.5, 2.1, .3, CREAM, (0, 0, 0), pile)
    book(1.35, 1.9, .24, BRICK if board.name != 'fauxleather' else YELLOW, (-.03, .03, .305), pile, 9)
    mug((2.72, .06, .545))
    look((-1.0, -9.5, 3.7), (.3, -.2, 1.7), 66, .8)
    light()


def tote(board, high):
    """It hangs from a rail with hooks, with some things inside."""
    around(box(60, .1, 40, plaster(), (0, WALL + .05, -5)))
    around(box(40, 40, .1, planks(), (0, 0, -9)))
    wood, brass = sheet_material('eucalyptus'), steel('#b89658', .24)
    top, middle = 6.0, WALL - .52
    rail = box(4.9, .55, .16, wood, (.35, WALL, top), (90, 0, 0), radius=.06, soft=.012)
    pegs = (-1.45, .35, 2.15)
    for x in pegs:
        turned([(0, 0), (.13, 0), (.13, .02), (.05, .035), (.05, .72), (.085, .74), (.1, .79), (.085, .84), (0, .85)], brass, (x - .35, 0, .16), 40, rail)
    all_ = group((pegs[1], middle, top - 5.7))
    grips = .3, .7
    front, back = puffed(3.6, 3.9, 'lrb', 1.1, [(u, 1) for u in grips], wall=.42, stiff={'leather': 2.2, 'tarp': 1.8}.get(board.name, 1.))
    for points in (front, back):
        skin(points, board, all_, hidden=board.name == 'denim')
    if board.name != 'leather':  # the hem
        stitches(front, board, [(.012, .945), (.988, .945)], [(.012, .957), (.988, .957)], parent=all_, size=1.2)
    if board.name != 'denim':  # denim is sewn inside out, so its seams do not show
        stitches(front, board, [(.026, .99), (.026, .024), (.974, .024), (.974, .99)], parent=all_, size=1.2)
    for points, near, turn in ((front, -.2, 1), (back, .1, -1)):
        a, b = (grips if turn > 0 else grips[::-1])
        path = [spots_on(points, a, v, .012 + high) for v in (.84, .88, .92, .96, 1.)]
        foot, other = np.array(path), np.array([spots_on(points, b, v, .012 + high) for v in (1., .96, .92, .88, .84)])
        hook = np.array([0, near, 5.7 + .075])
        s = 1 if foot[0, 0] < 0 else -1
        rise = [foot[-1] * (1 - t) + (hook - [s * .1, 0, .13]) * t for t in (.3, .6, .88)]
        fall = [other[0] * (1 - t) + (hook + [s * .1, 0, -.13]) * t for t in (.88, .6, .3)]
        path = np.array([tuple(p) for p in eased([*foot, *rise, hook, *fall, *other], 8)])
        far = long(path) / long(path)[-1]
        spin = np.radians(np.interp(far, [0, .2, .46, .54, .8, 1], [0, 0, 80, 100, 180, 180]))
        side = np.stack([np.cos(spin) * s, -np.sin(spin) * turn, spin * 0], -1) * turn * s
        points_ = strap(path, side, .3, board, all_)
        if turn > 0:
            cut = .3 / long(path)[-1]
            for lo, hi in ((.006, cut), (1 - cut, .994)):
                stitches(points_, board, [(.15, lo), (.85, lo), (.85, hi), (.15, hi), (.15, lo)], [(.15, lo), (.85, hi)], [(.85, lo), (.15, hi)], parent=all_, size=.8)
    bunch((pegs[2], WALL - .16 - .5, top + .02 - .05 + .02), 24, (steel('#bdbbb6', .26), steel('#b7975c', .28)), plain(BRICK, .5, .1))
    look((1.7, -11.5, 4.6), (.2, .8, 3.4), 66, .9)
    light()


def pouch(board, high):
    """One rectangle folded in three: the front, the back and the flap."""
    room()
    all_ = group((-.12, .12, 0), 14)
    wide, deep, fat = 2.3, 1.3, .36
    reach = deep / 2

    narrow, tip, r = wide / 2 - .15, -.16, .3  # half of the flap, where it ends and its round corners

    def end(x):
        return tip + rounding(narrow - np.abs(x), r)

    def shape(u, v):
        part = np.minimum((v * 3).astype(int), 2)  # 0 flap, 1 below, 2 front
        t = v * 3 - part
        ease = .5 - .5 * np.cos(math.pi * t)
        side = -np.cos(math.pi * u)  # from -1 to 1, with more points near the sides
        last = end(side * narrow)
        flap = last + (reach - last) * np.sin(t * math.pi / 2)
        y = np.select([part == 0, part == 1], [flap, reach - deep * ease], -reach + (deep - .025) * (1 - np.cos(t * math.pi / 2)))
        cut = np.clip((reach - y) / .025, 0, 1)  # the flap is narrower than the rest, from the fold on
        x = side * np.where(part == 0, wide / 2 + (narrow - wide / 2) * cut * cut * (3 - 2 * cut), wide / 2)
        round_ = np.maximum(1 - np.abs(2 * x / wide) ** 5, 0) ** .65 * np.maximum(1 - np.abs(y / reach) ** 3.2, 0) ** .55
        up = cut * (.012 + .015 * side ** 6 + .075 * side ** 2 * np.clip(1 - (y - tip) / .7, 0, 1) ** 2)  # only the button holds it
        z = .3 * fat * (1 - round_) + np.select([part == 0, part == 1], [.05 * cut + fat * round_ + up, 0 * u], .025 + fat * round_)
        pull = 1 - .035 * np.maximum(1 - np.abs(y / reach) ** 2, 0)
        return x * pull, y, z + .01
    points = wavy(bent(shape, 180, 130), .035, 2.1, 3.)
    points[..., 2] = np.maximum(points[..., 2], .008)
    skin(points, board, all_)

    def on_flap(x, y):
        return math.acos(-x / narrow) / math.pi, math.asin((y - end(x)) / (reach - end(x))) * 2 / math.pi / 3
    e, inner = math.acos(1 - 2 * .065 / wide) / math.pi, .055
    turn = [math.radians(a) for a in range(0, 91, 9)]
    corner = [(narrow - r + (r - inner) * math.cos(a), tip + r - (r - inner) * math.sin(a)) for a in turn]
    hem = [(narrow - inner, reach - .09), *corner]
    stitches(points, board, [on_flap(x, y) for x, y in (*hem, *[(-x, y) for x, y in reversed(hem)])], [(e, .675), (e, .985)], [(1 - e, .675), (1 - e, .985)], parent=all_)
    fray(points[:54], board, 'blr', all_)
    snap(tuple(spots_on(points, .5, .06, .008)), all_, (9, 0, 0))
    pencil(1.55, YELLOW if board.name != 'tarp' else BRICK, (.62, -1.14, .036), None, (90, 0, 112))
    pencil(1.3, INK, (.05, -.86, .036), None, (90, 0, 104))
    box(.42, .2, .12, plain('#e4dfd6', .7), (-.95, -1.02, 0), (0, 0, 28), radius=.03, soft=.015)
    look((.7, -3.7, 3.9), (.05, -.1, .12), 70, 1.1)
    light()


def screwdriver(long_, r, color, parent, at, turn):
    one = turned(eased([(0, .0), (r * .7, .01), (r, .08), (r * .92, .3), (r, .62), (r * .8, .74), (r * .5, .8), (r * .5, .82)], 5), plain(color, .3), at, 40, parent)
    one.rotation_euler = math.radians(90), 0, math.radians(turn)
    turned([(.03, .8), (.03, long_), (0, long_)], steel(), n=20, parent=one)


def tool_roll(board, high):
    """Half open: the pockets hold the tools, and the other end is still rolled."""
    room()
    all_, left, right, front, back = group((0, 0, 0), 24), -2.35, 1.35, -1.35, 1.25
    flat, turns, r = right - left, 2.1, .4
    around_ = turns * math.tau * r * .82

    def ground(u, v):
        s = u * (flat + around_)
        a = np.maximum(s - flat, 0) / (r * .82)
        far = r * (1 - .36 * a / (turns * math.tau))
        x = np.where(s < flat, left + s, right + far * np.sin(a))
        z = np.where(s < flat, 0, r - far * np.cos(a))
        lift = .06 * np.maximum(1 - s / .5, 0) ** 2  # the free end does not lie quite flat
        return x, back - (back - front) * v + .03 * a / math.tau, z + lift + .012
    points = bent(ground, 40, 260)
    skin(points, board, all_)
    stitches(points, board, [(.004, .03), (.996, .03)], [(.012, .03), (.012, .97)], parent=all_, size=1.15, under=True)
    tools = [(-1.95, .105), (-1.35, .15), (-.72, .13), (-.12, .1), (.42, .07), (.88, .06)]
    mouth = .02

    def pockets(u, v):
        x, y = left + .06 + u * (right - .22 - left), front + (mouth - front) * v
        rise = np.clip((y - front) / .32, 0, 1)
        rise = rise * rise * (3 - 2 * rise)
        lumps = sum((2 * t + .02) * np.exp(-np.abs((x - at) / (t * 1.45 + .03)) ** 3) for at, t in tools)
        gape = .05 * np.maximum(v - .8, 0) * 5 * np.abs(np.sin(x * 9))
        return x, y, .032 + lumps * rise + gape * .4
    points = wavy(bent(pockets, 60, 260), .022, 2.6, 1.)
    points[..., 2] = np.maximum(points[..., 2], .034)
    points[..., 2] = .036 + (points[..., 2] - .036) * np.clip(np.linspace(0, 1, 260) / .04, 0, 1)  # its first side is sewn flat
    points[..., 2] += .06 * np.maximum(1 - (points[..., 0] - left) / .5, 0) ** 2  # and goes up with the free end
    skin(points, board, all_)
    span = right - .22 - left

    def at_x(x):
        return (x - left - .06) / span
    seams = [(a[0] + b[0]) / 2 for a, b in zip(tools, tools[1:])]
    stitches(points, board, *[[(at_x(x), .01), (at_x(x), .985)] for x in seams], [(.012, .03), (.988, .03)], [(.012, .01), (.012, .985)], [(.985, .01), (.985, .985)], [(.012, .95), (.985, .95)], parent=all_, size=1.1)
    screwdriver(1.75, .105, BRICK, all_, (tools[0][0], .95, .13), 0)
    wood, iron = plain('#c59c6c', .5, .1), steel('#aaa8a4', .32)
    brush = group((tools[1][0], 0, .1), parent=all_)  # a flat brush, with its hairs out
    box(.2, 1.0, .07, wood, (0, -.45, 0), radius=.08, soft=.02, parent=brush)
    box(.3, .3, .09, iron, (0, .2, -.01), soft=.012, parent=brush)
    hair = Nodes('hair')
    lines = hair.noise((40., .8, 40.), Scale=2., Detail=5., Roughness=.7)
    hair.bump(lines, .8, .01)
    box(.29, .48, .08, hair.finish(hair.ramp(lines, (.35, '#2c211a'), (.65, '#6d5440')), .8), (0, .57, -.005), soft=.02, parent=brush)
    key = [(math.cos(math.radians(a)) * .2, math.sin(math.radians(a)) * .2 + .72) for a in range(118, 423, 12)]  # a spanner
    jaw = [(.1, .72 + .2 * math.sin(math.radians(62))), (.085, .66), (0, .62), (-.085, .66), (-.1, .72 + .2 * math.sin(math.radians(118)))]
    head = [p for p in key if p[1] > .57 or abs(p[0]) > .085]
    low = [i for i in range(len(head) - 1) if head[i][0] < 0 <= head[i + 1][0] and head[i][1] < .72][0]
    solid([*head[:low + 1], (-.085, .5), (-.085, -.9), (.085, -.9), (.085, .5), *head[low + 1:], *jaw[1:-1]], .06, iron, (tools[2][0], 0, .1), soft=.012, parent=all_)
    screwdriver(1.6, .09, YELLOW, all_, (tools[3][0], .78, .12), 0)
    one = pencil(1.75, GREEN if board.name != 'fauxleather' else BLUE, (tools[4][0], -.95, .075), all_, (-90, 0, 0))
    one.scale = 1.2, 1.2, 1
    box(.17, 1.7, .025, steel('#c2c0bb', .35), (tools[5][0], -.1, .06), soft=.004, parent=all_)
    r_, y = r + .025, -.05  # the strap that closes it
    path = [(right + math.cos(math.radians(a)) * r_, y + .0006 * a, .012 + r + math.sin(math.radians(a)) * r_) for a in range(100, -61, -20)]
    path += [(right + .42, y - .08, .02), (right + .75, y - .14, .025), (right + 1.05, y - .26, .05), (right + 1.3, y - .42, .02), (right + 1.55, y - .5, .06)]
    strap(np.array([tuple(p) for p in eased(path, 6)]), (0, -1, 0), .24, board, all_)
    look((1.2, -5.6, 6.2), (.1, -.05, .1), 66, 1.1)
    light()


def laptop_sleeve(board, high):
    """The computer comes half out of it."""
    room()
    all_, wide, deep, fat = group((0, .1, 0), -25), 3.45, 2.55, .2
    left, inside = -2.05, board.name == 'denim'  # denim is sewn inside out, so its seams do not show

    def panel(up):
        def shape(u, v):
            v = .5 - .5 * np.cos(v * math.pi)  # more points near the seams
            x, y = left + u * wide, -deep / 2 + v * deep
            seam = np.clip(np.minimum(np.minimum(x - left, deep / 2 - y), y + deep / 2) / (.18 if inside else .24), 0, 1)
            fill = np.sin(seam * math.pi / 2) ** (.6 if inside else 1.3)
            gape = .07 * np.clip((x - left - wide + .8) / .8, 0, 1) ** 2 * np.sin(np.clip(v, 0, 1) * math.pi)
            return x + .05 * np.sin(v * math.pi) * np.clip(u * 3 - 2, 0, 1), y, fat / 2 + .02 + up * (THICK[board.name] / 2 * (not inside) + (fat / 2 + .02) * fill + gape * (up > 0))
        return bent(shape, 90, 120)
    top, below = (wavy(panel(up), .055, 1.5, 6.) for up in (1, -1))
    for points in (top, below[:, ::-1]):
        points[..., 2] = np.maximum(points[..., 2], .008)
        skin(points, board, all_, hidden=inside)
    if inside:
        stitches(top, board, [(.972, .09), (.972, .91)], parent=all_, size=1.15)
    else:
        stitches(top, board, [(.99, .87), (.03, .87), (.03, .13), (.99, .13)], parent=all_, size=1.15)
    grey, dark = steel('#b4b6b9', .36), plain('#1b1b1d', .5)
    machine = group((left + .3, -.02, .035), parent=all_)
    x = 3.15 / 2 + 1.05
    box(3.15, 2.06, .085, grey, (x, 0, 0), radius=.14, soft=.02, parent=machine)
    box(3.1, 2.01, .012, dark, (x, 0, .085), radius=.13, soft=.002, parent=machine)
    box(3.15, 2.06, .06, grey, (x, 0, .097), radius=.14, soft=.02, parent=machine)
    note = lying(.95, .66, .1, pages(), (-2.35, -1.75, 0), None, 20)
    lying(.97, .68, .012, cloth(LILAC), (0, 0, .1), note)
    pencil(1.1, BRICK, (-1.55, -2.12, .036), None, (90, 0, 118))
    look((1.1, -5.4, 5.8), (.1, -.1, .1), 68, 1.1)
    light()


def notebook_cover(board, high):
    """The front is a bit open, so that one sees how the notebook goes inside the fold."""
    room()
    all_, wide, tall, thick = group((-.2, .1, 0), 17), 1.62, 2.25, .26
    bend = np.linspace(0, wide, 80)
    angle = np.radians(27) * np.minimum(bend / .55, 1) ** 1.3 - np.radians(9) * bend / wide
    step = np.diff(bend, prepend=0)
    lid = np.stack([np.cumsum(np.cos(angle) * step), np.cumsum(np.sin(angle) * step)], 1)
    out = np.stack([-np.sin(angle), np.cos(angle)], 1)
    spine = [(-.02 - (thick / 2 + .03) * math.sin(a), thick / 2 + .02 + (thick / 2 + .03) * math.cos(a)) for a in np.linspace(.15, math.pi - .15, 24)]
    lid = lid + [-.02, thick + .05]
    fold = np.stack([lid[-1] + out[-1] * -.02 + (lid[-1] - lid[-2]) / np.linalg.norm(lid[-1] - lid[-2]) * .02 * s for s in (1,)])
    inside = (lid - out * .042)[::-1][:int(80 * .42)]
    path = np.concatenate([inside[::-1], fold, lid[::-1], spine, [(x, .008) for x in np.linspace(.02, wide, 40)], [(wide + .02, .025)], [(x, .042) for x in np.linspace(wide, wide * .6, 20)]])
    y = np.linspace(-tall / 2, tall / 2, 70)
    points = np.stack([np.broadcast_to(path[:, None, 0], (len(path), 70)), np.broadcast_to(y, (len(path), 70)), np.broadcast_to(path[:, None, 1], (len(path), 70))], -1).copy()
    lifted = np.clip((points[..., 0] - .2) / wide, 0, 1) * (points[..., 2] > thick)
    points[..., 2] += lifted * .06 * np.sin(points[..., 1] * 2.1 + .6)
    skin(points, board, all_)
    first, last = len(inside), len(inside) + 1 + len(lid)
    a, b, e = (first + 2) / len(path), (last - 2) / len(path), .022
    stitches(points, board, [(e, b), (e, a), (1 - e, a), (1 - e, b)], parent=all_, size=1.1)
    stitches(points, board, [(e, .004), (e, a - .01)], [(1 - e, .004), (1 - e, a - .01)], parent=all_, size=1.1)
    box(wide - .1, tall - .14, thick - .05, pages(), ((wide - .1) / 2, 0, .055), soft=.008, parent=all_)
    box(wide - .1, tall - .14, .006, paper('#f3efe6'), ((wide - .1) / 2, 0, thick + .006), soft=.001, parent=all_)
    ink = plain('#8fa3b5', .8)
    for k in range(20):
        box(wide - .3, .004, .001, ink, ((wide - .1) / 2, .85 - k * .095, thick + .0125), soft=.0002, parent=all_)
    pencil(1.6, YELLOW if board.name != 'tarp' else BRICK, (2.0, -1.0, .036), None, (90, 0, 156))
    mug((-1.35, .95, 0), 160)
    look((3.0, -4.6, 3.1), (.35, .05, .25), 70, 1.1)
    light()


def cable_coil(at, turn, color, r, parent=None, loops=7):
    """A cable tied up: many turns, none over the last one."""
    all_, line = group(at, turn, parent), []
    for i in range(loops * 60 + 1):
        a, k = i * math.tau / 60 - math.pi / 2, i / 60
        far = r * 1.7
        off = .1 * cloud.noise((k * 1.7, math.cos(a) * .6, 4.2)) * 1.5
        rise = .06 + r * 1.6 + .11 * cloud.noise((k * 1.3 + 9, math.sin(a) * .6, 1.)) * 1.6
        grow = 1 + off
        line.append((math.cos(a) * .82 * grow, math.sin(a) * .55 * grow, max(r, rise - .02)))
    wire(line, r, plain(color, .5, .05), all_)
    tail = [line[-1], (.35, -.62, .1), (.8, -.66, r), (1.12, -.5, r), (1.35, -.52, r)]
    wire(eased(tail, 8), r, plain(color, .5, .05), all_)
    plug = box(.17, .3, .09, plain('#e6e3dc' if color == CREAM else '#26262a', .35), (1.47, -.55, .0), (0, 0, 82), radius=.03, soft=.02, parent=all_)
    box(.12, .13, .05, steel(), (0, .2, .02), soft=.004, parent=plug)
    return all_


def cable_wraps(board, high):
    room()
    for (x, y, turn), color in zip(((-1.55, 1.2, 9), (1.1, 1.2, -7), (-.85, -1.0, -6)), (CREAM, INK, BRICK if board.name in ('denim', 'tarp') else BLUE)):
        coil = cable_coil((x, y, 0), turn, color, .045)
        near = -.55
        path = [(near - .82, .03), (near - .62, .04), (near - .4, .06), (near - .24, .16), (near - .08, .285), (near + .1, .29), (near + .235, .19), (near + .24, .08), (near + .1, .01), (near - .15, .008), (near - .4, .012), (near - .62, .012), (near - .8, .01)]
        strap([(-.05, a, b) for a, b in [tuple(p)[:2] for p in eased([(a, b, 0) for a, b in path], 8)]], (1, 0, 0), .42, board, coil, raw=True)
        snap((-.05, near - .56, .055), coil, (4, 0, 0), 1.15)
    path = [(-.85, .22), (-.72, .1), (-.5, .03), (-.2, .012), (.2, .012), (.5, .05), (.72, .16), (.84, .32)]  # one that nobody uses yet
    free = group((1.62, -1.42, 0), 24)
    strap([(a, 0, b) for a, b in [tuple(p)[:2] for p in eased([(a, b, 0) for a, b in path], 8)]], (0, -1, 0), .42, board, free, raw=True)
    snap((-.55, 0, .055), free, (0, 18, 0), 1.15)
    look((.9, -4.8, 5.4), (0, -.1, .1), 70, 1.1)
    light()


def desk_mat(board, high):
    """A desk seen from the chair. One corner comes up, and there one sees its back."""
    room()
    all_, wide, deep, r, start = group((0, 0, 0), -15), 7., 3.5, .3, 2.72

    def shape(u, v):
        y = np.sin((v - .5) * math.pi) * deep / 2
        x = (u - .5) * (wide - 2 * rounding(deep / 2 - np.abs(y), .22))
        d = (x - y) / math.sqrt(2)
        far = np.maximum(d - start, 0)
        a = np.minimum(far / r, math.radians(165))
        flat = far - a * r
        gone = r * np.sin(a) + flat * np.cos(a) - far
        wave = .02 * np.maximum(np.sin(x * 1.3 + 1), 0) * np.clip((y + deep / 2 - 2.9) / .6, 0, 1)
        return x + gone / math.sqrt(2), y - gone / math.sqrt(2), .012 + r * (1 - np.cos(a)) + flat * np.sin(a) + wave
    points = bent(shape, 130, 220)
    skin(points, board, all_)
    e, f = .075 / wide, .096
    stitches(points, board, [(e, f), (1 - e, f), (1 - e, 1 - f), (e, 1 - f), (e, f)], parent=all_, size=1.7)
    stitches(points, board, [(1 - e, f), (1 - e, .3)], [(1 - e, f), (.8, f)], parent=all_, size=1.7, under=True)
    base, key, pale = plain('#c9c6bf', .4, .02), plain('#efece4', .45, .02), plain(STONE, .5, .02)
    board_ = group((-1.0, .12, .024), 0, all_)
    box(2.95, 1.14, .06, base, radius=.07, soft=.02, parent=board_)
    keys = {}
    for row, spans in enumerate((((1.25,), (1.,), (1.,), (5.2,), (1.,), (1.,), (1.25,), (1.3,)), tuple((s,) for s in (1.9, *[1.] * 10, 2.1)), tuple((s,) for s in (1.6, *[1.] * 11, 1.4)), tuple((s,) for s in (1.3, *[1.] * 11, 1.7)), tuple((1.,) for _ in range(14)))):
        total, x = sum(s[0] for s in spans), -1.4
        for k, (s,) in enumerate(spans):
            w = s / total * 2.8
            if (row, s) not in keys:
                keys[row, s] = one = box(w - .03, .175, .05, pale if k == 0 and row else key, radius=.025, soft=.012, parent=board_)
                one.location = x + w / 2, -.42 + row * .21, .058
            else:
                again(keys[row, s], (x + w / 2, -.42 + row * .21, .058), turn=(0, 0, 0))
            x += w
    mouse = ball(.34, plain('#efece4', .35, .02), (1.15, .1, .08), all_, flat=.34)
    mouse.scale = .6, 1, 1
    box(.035, .11, .03, plain('#55524d', .5), (1.15, .3, .155), radius=.015, soft=.008, parent=all_)
    book(1.05, 1.5, .16, YELLOW if board.name != 'tarp' else CREAM, (2.55, .7, .024), all_, -9)
    pencil(1.2, BRICK, (2.2, .1, .22), all_, (90, 0, 192))
    look((.9, -8.0, 8.4), (0, -.1, 0), 68, 1.2)
    light()


def pennants(board, high):
    """A row of little flags on a cord, over a shelf."""
    shelf(2.35, 1.6)
    left, right, tall, sag = -3.1, 3.1, 3.75, .62

    def cord_at(x):
        return tall - sag * (1 - (2 * (x - left) / (right - left) - 1) ** 2)
    front = WALL - .13
    wire([(x, front, cord_at(x)) for x in np.linspace(left, right, 80)], .016, plain(CREAM, .95, .3))
    for x in (left, right):
        turned([(0, 0), (.05, 0), (.05, .03), (.02, .04), (.02, .12), (.045, .13), (.045, .16), (0, .165)], steel('#b89658', .24), (x, WALL, cord_at(x)), 32).rotation_euler = math.radians(90), 0, 0
    many, wide, drop = 6, .88, 1.12
    for k in range(many):
        middle = left + .25 + (k + .5) * (right - left - .5) / many
        tilt, curl, twist = HAND.gauss(0, .03), HAND.uniform(.05, .13) * HAND.choice((-1, 1)), HAND.uniform(-.09, .09)

        def shape(u, v):
            a = np.minimum(v / .07, 1) * math.pi * 1.35  # it goes over the cord and down
            far = np.maximum(v - .07, 0) / .93
            half = (u - .5) * wide * np.maximum(1 - far, .012)
            top = cord_at(middle + (u - .5) * wide)
            y = front + .034 * np.cos(a) - .02 * far - curl * (2 * u - 1) ** 2 * (1 - far) * np.minimum(far * 4, 1) - .16 * far ** 2 + twist * (2 * u - 1) * far * (1 - far) * 2
            return middle + half + tilt * far, y, top * (1 - far) + cord_at(middle) * far + .034 * np.sin(a) * (v < .07) - .03 * np.minimum(far * 30, 1) - far * drop
        points = bent(shape, 90, 40)[::-1]
        points[..., 1] = np.minimum(points[..., 1], WALL - .02)
        pale = k % 2 and board.name == 'denim'  # the other side of the same fabric
        if pale:
            points = points[:, ::-1]
        skin(points, board)
        fray(points, board, 'lr', None, 40)
        stitches(points, board, [(.03, .905), (.97, .905)], size=1.1, under=bool(pale))
        if board.name == 'denim':  # it frays only up to this seam
            inner = [(.05 / wide / (1 - t), 1 - (.07 + .93 * t)) for t in np.linspace(.06, .82, 20)]
            stitches(points, board, inner, [(1 - a, b) for a, b in inner], under=bool(pale))
    book(1.45, 2.0, .26, GREEN if board.name == 'denim' else CREAM, (-1.9, .38, 0), turn=90)
    book(1.3, 1.8, .2, CREAM if board.name == 'denim' else BLUE, (-1.86, .36, .265), turn=84)
    look((.9, -9.5, 2.9), (0, 1.1, 1.7), 62)
    light()


THIN = ('mdf', 'greyboard', 'acrylic')
SHEETS = ('mdf', 'eucalyptus', 'greyboard', 'acrylic')
STONES = ('ceramic', 'marble', 'fibercement', 'granite')
SOFT = ('denim', 'fauxleather', 'tarp', 'leather')
SCENES = {
    'model-base': (model_base, (*SHEETS, 'melamine', 'pvc')), 'coasters': (coasters, (*SHEETS, 'plywood')), 'signs': (signs, (*SHEETS, 'pvc')),
    'panels': (panels, (*SHEETS, 'osb', 'pvc', 'aluminium', 'fibercement')), 'relief': (relief, SHEETS),
    'painted-sign': (painted_sign, (*SHEETS, 'plywood', 'osb', 'aluminium', 'fibercement')), 'photos': (photos, (*SHEETS, 'melamine')),
    'tangram': (tangram, (*SHEETS, 'plywood')), 'display': (display, (*SHEETS, 'plywood', 'melamine', 'osb')),
    'organizer': (organizer, (*THIN, 'pvc')), 'box': (box_with_lid, (*THIN, 'pvc')), 'frame': (frame, (*THIN, 'pvc')), 'clock': (clock, THIN),
    'tags': (tags, (*THIN, 'pvc', 'aluminium')), 'phone-stand': (phone_stand, THIN), 'bookends': (bookends, ('eucalyptus', 'plywood', 'marble', 'granite')),
    'stone-coasters': (stone_coasters, ('ceramic', 'marble', 'granite')), 'house-number': (house_number, (*STONES, 'aluminium')),
    'plant-base': (plant_base, STONES), 'show-base': (show_base, STONES),
    'riser': (riser, ('plywood', 'melamine', 'osb')), 'planter': (planter, ('plywood', 'osb')),
    'memo-board': (memo_board, ('glass',)), 'glass-frame': (glass_frame, ('glass',)), 'glass-top': (glass_top, ('glass',)),
    'tic-tac-toe': (tic_tac_toe, STONES), 'soap-base': (soap_base, ('ceramic', 'marble', 'granite', 'glass')),
    'garden-labels': (garden_labels, ('pvc', 'aluminium')), 'glass-coasters': (glass_coasters, ('glass',)), 'terrarium': (terrarium, ('glass',)),
    'key-rack': (key_rack, ('eucalyptus', 'plywood', 'melamine', 'osb')), 'crate': (crate, ('melamine',)),
    'door-plate': (door_plate, ('aluminium',)),
    'pouch': (pouch, SOFT), 'tool-roll': (tool_roll, SOFT), 'tote': (tote, SOFT), 'laptop-sleeve': (laptop_sleeve, SOFT),
    'notebook-cover': (notebook_cover, SOFT), 'cable-wraps': (cable_wraps, SOFT), 'desk-mat': (desk_mat, ('fauxleather', 'tarp', 'leather')),
    'cushion': (cushion, ('denim', 'fauxleather')), 'pennants': (pennants, ('denim', 'tarp')),
}


def render(idea, build, kind, folder):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    HAND.seed(idea)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    devices = bpy.context.preferences.addons['cycles'].preferences
    try:
        devices.compute_device_type = 'HIP'
        devices.get_devices()
        scene.cycles.device = 'GPU'
        for device in devices.devices:
            device.use = device.type != 'CPU' and 'RX' in device.name
    except TypeError:
        pass  # no such graphics card: slower, and the same picture
    scene.cycles.samples, scene.cycles.use_denoising = SAMPLES, True
    scene.render.resolution_x, scene.render.resolution_y = SIZE
    scene.view_settings.view_transform, scene.view_settings.look = 'AgX', 'AgX - Medium High Contrast'
    scene.view_settings.exposure = .22
    build(sheet_material(kind), THICK[kind])
    bpy.ops.render.render()
    scene.render.image_settings.file_format = 'WEBP'
    file = f'{folder}/{idea}-{kind}.webp'
    for quality in range(84, 28, -6):  # wood, grains and threads make big files
        scene.render.image_settings.quality = quality
        bpy.data.images['Render Result'].save_render(file, scene=scene)
        if os.path.getsize(file) < 60_000:
            break


def main():
    global SCANS
    folder, *only = sys.argv[sys.argv.index('--') + 1:]
    if '--scans' in only:
        at = only.index('--scans')
        _, SCANS = only[at:at + 2]
        del only[at:at + 2]
    folder = os.path.abspath(folder)  # Blender would look for it at the top of the disk
    for idea, (build, kinds) in SCENES.items():
        for kind in kinds:
            if only[:1] in ([], [idea]) and only[1:2] in ([], [kind]):
                render(idea, build, kind, folder)


main()
