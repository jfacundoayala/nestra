"""
The pictures of Inspire: every written idea, finished, in every material.
They are our own renders, so there are no photo rights to ask for.

    blender -b --factory-startup -P scripts/idea_pictures.py -- <folder> [idea] [material]

One unit is 100 mm, so the parts have the sizes of web/src/data/ideas.ts.
"""
import math
import random
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Vector

LILAC, YELLOW, GREEN, BRICK, INK, CREAM = '#c5acd7', '#f6c451', '#a4c2aa', '#b33922', '#35211e', '#faf4e6'
THICK = {'mdf': .03, 'eucalyptus': .15, 'greyboard': .02, 'acrylic': .03, 'reams': .004, 'ceramic': .08, 'marble': .2}


def rgb(code):
    """Screen colour to the linear light that Blender works with."""
    values = [int(code[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in values]


# ---------------------------------------------------------------- materials

class Nodes:
    def __init__(self, name):
        self.mat = bpy.data.materials.new(name)
        self.mat.use_nodes = True
        self.tree = self.mat.node_tree
        self.main = next(n for n in self.tree.nodes if n.type == 'BSDF_PRINCIPLED')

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


def plain(color, rough=.6, grain=0., **more):
    n = Nodes(color)
    n.main.inputs['Base Color'].default_value = (*rgb(color), 1)
    n.main.inputs['Roughness'].default_value = rough
    for key, value in more.items():
        n.main.inputs[key.replace('_', ' ')].default_value = value
    if grain:
        where = n.add('ShaderNodeTexCoord')
        noise = n.add('ShaderNodeTexNoise', Scale=90., Detail=6.)
        n.link(where.outputs['Object'], noise.inputs['Vector'])
        n.bump(noise.outputs['Fac'], grain)
    return n.mat


def sheet_material(kind):
    if kind == 'reams':
        return plain('#fbf8f1', .92, .08)
    n = Nodes(kind)
    where = n.add('ShaderNodeTexCoord')
    if kind == 'acrylic':
        n.main.inputs['Roughness'].default_value = .04
        n.main.inputs['IOR'].default_value = 1.49
        n.main.inputs['Transmission Weight'].default_value = .72
        face, edge = None, '#2f9d9b'
        base = n.add('ShaderNodeRGB')
        base.outputs[0].default_value = (*rgb('#a9dcdc'), 1)
        face = base.outputs[0]
    elif kind == 'eucalyptus':
        stretch = n.add('ShaderNodeMapping')
        stretch.inputs['Scale'].default_value = (.35, 4.2, 4.2)
        n.link(where.outputs['Object'], stretch.inputs['Vector'])
        veins = n.add('ShaderNodeTexNoise', Scale=2.6, Detail=9., Roughness=.62, Distortion=1.1)
        n.link(stretch.outputs['Vector'], veins.inputs['Vector'])
        face, edge = n.ramp(veins.outputs['Fac'], (.28, '#a8734f'), (.5, '#c99572'), (.72, '#dcb08c')), '#a8744f'
        n.main.inputs['Roughness'].default_value = .5
        n.bump(veins.outputs['Fac'], .12)
    elif kind == 'ceramic':  # blue glaze over clay
        cloud = n.add('ShaderNodeTexNoise', Scale=1.6, Detail=4.)
        n.link(where.outputs['Object'], cloud.inputs['Vector'])
        face, edge = n.ramp(cloud.outputs['Fac'], (.35, '#7f9cc4'), (.65, '#9db5d6')), '#b5694c'
        n.main.inputs['Roughness'].default_value = .12
        n.main.inputs['Coat Weight'].default_value = .6
    elif kind == 'marble':
        veins = n.add('ShaderNodeTexNoise', Scale=1.1, Detail=12., Roughness=.6, Distortion=2.2)
        n.link(where.outputs['Object'], veins.inputs['Vector'])
        face = n.ramp(veins.outputs['Fac'], (.4, '#f3f1ed'), (.485, '#e4e1dc'), (.5, '#8d8b8a'), (.515, '#e6e3de'), (.62, '#f5f3ef'))
        edge = '#dedbd5'
        n.main.inputs['Roughness'].default_value = .1
    else:
        speck = n.add('ShaderNodeTexNoise', Scale=55., Detail=8., Roughness=.75)
        n.link(where.outputs['Object'], speck.inputs['Vector'])
        tones = [(.3, '#b58a5e'), (.5, '#c79c6e'), (.7, '#d6af82')] if kind == 'mdf' else [(.3, '#8f8a80'), (.5, '#a39d92'), (.7, '#b7b1a5')]
        face, edge = n.ramp(speck.outputs['Fac'], *tones), '#4b2f1c' if kind == 'mdf' else '#77726a'
        n.main.inputs['Roughness'].default_value = .78
        n.bump(speck.outputs['Fac'], .1)
    # A laser leaves the edges of the board darker. In the object's own axes the faces look up and down.
    split = n.add('ShaderNodeSeparateXYZ')
    n.link(where.outputs['Normal'], split.inputs['Vector'])
    flat = n.add('ShaderNodeMath', operation='ABSOLUTE')
    n.link(split.outputs['Z'], flat.inputs[0])
    mix = n.add('ShaderNodeMix', data_type='RGBA')
    n.link(flat.outputs[0], mix.inputs['Factor'])
    mix.inputs[6].default_value = (*rgb(edge), 1)
    n.link(face, mix.inputs[7])
    n.link(mix.outputs[2], n.main.inputs['Base Color'])
    return n.mat


def painted(pixels, rough=.55):
    """A painting: rows of colour, from the top."""
    h, w = pixels.shape[:2]
    image = bpy.data.images.new('art', w, h)
    image.pixels.foreach_set(np.dstack([pixels[::-1], np.ones((h, w))]).astype(np.float32).ravel())
    image.pack()
    n = Nodes('art')
    texture = n.add('ShaderNodeTexImage', image=image)
    n.link(texture.outputs['Color'], n.main.inputs['Base Color'])
    n.main.inputs['Roughness'].default_value = rough
    return n.mat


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


def solid(points, high, material, at=(0, 0, 0), turn=(0, 0, 0), soft=.004):
    """A flat shape, cut out of something `high` thick."""
    def build(shape):
        face = shape.faces.new([shape.verts.new((x, y, 0)) for x, y in points])
        up = bmesh.ops.extrude_face_region(shape, geom=[face])['geom']
        bmesh.ops.translate(shape, verts=[v for v in up if isinstance(v, bmesh.types.BMVert)], vec=(0, 0, high))
    return bevel(mesh('solid', material, build, at, turn), soft)


def corners(w, d, radius=0.):
    if not radius:
        return [(-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2)]
    out = []
    for cx, cy, start in ((1, -1, -90), (1, 1, 0), (-1, 1, 90), (-1, -1, 180)):
        for step in range(9):
            a = math.radians(start + step * 11.25)
            out.append((cx * (w / 2 - radius) + radius * math.cos(a), cy * (d / 2 - radius) + radius * math.sin(a)))
    return out


def box(w, d, h, material, at=(0, 0, 0), turn=(0, 0, 0), radius=0., soft=.004):
    return solid(corners(w, d, radius), h, material, at, turn, soft)


def circle(r, n=64, cx=0., cy=0.):
    return [(cx + r * math.cos(i * math.tau / n), cy + r * math.sin(i * math.tau / n)) for i in range(n)]


def turned(profile, material, at=(0, 0, 0), n=72):
    """Something round, like on a potter's wheel."""
    def build(shape):
        rings = [[shape.verts.new((r * math.cos(i * math.tau / n), r * math.sin(i * math.tau / n), z)) for i in range(n)] for r, z in profile]
        for a, b in zip(rings, rings[1:]):
            for i in range(n):
                shape.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
        bmesh.ops.remove_doubles(shape, verts=shape.verts, dist=1e-5)
    return mesh('turned', material, build, at, smooth=True)


def ball(r, material, at, rough=False):
    def build(shape):
        bmesh.ops.create_icosphere(shape, subdivisions=4, radius=r)
        if rough:
            for v in shape.verts:
                v.co *= 1 + .12 * math.sin(v.co.x * 31 / r / 6 + at[0] * 9) * math.sin(v.co.y * 37 / r / 6) * math.cos(v.co.z * 29 / r / 6)
    return mesh('ball', material, build, at, smooth=True)


def flat_art(w, h, material, parent, lift):
    """A painting on the front of a sheet."""
    def build(shape):
        verts = [shape.verts.new((x * w / 2, y * h / 2, 0)) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        face = shape.faces.new(verts)
        uv = shape.loops.layers.uv.new()
        for loop, at in zip(face.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
            loop[uv].uv = at
    thing = mesh('art', material, build, (0, 0, lift))
    thing.parent = parent
    return thing


def words(text, size, material, parent, at, bold=True):
    data = bpy.data.curves.new('words', 'FONT')
    data.body, data.size, data.extrude, data.align_x, data.align_y = text, size, .002, 'CENTER', 'CENTER'
    data.font = bpy.data.fonts.load('C:/Windows/Fonts/georgiab.ttf' if bold else 'C:/Windows/Fonts/georgia.ttf')
    thing = bpy.data.objects.new('words', data)
    bpy.context.collection.objects.link(thing)
    thing.location, thing.parent = at, parent
    data.materials.append(material)


# ------------------------------------------------------------------- scenes

def room(wall_at=None):
    top = plain('#e9e2d6', .7, .05)
    box(40, 40, .1, top, (0, 0, -.1))
    if wall_at is not None:
        box(40, .1, 30, plain('#efe8dc', .9, .12), (0, wall_at + .05, -5))


def look(at, target, lens=70, blur=4.):
    data = bpy.data.cameras.new('camera')
    camera = bpy.data.objects.new('camera', data)
    bpy.context.collection.objects.link(camera)
    camera.location = at
    toward = Vector(target) - Vector(at)
    camera.rotation_euler = toward.to_track_quat('-Z', 'Y').to_euler()
    data.lens = lens
    data.dof.use_dof, data.dof.focus_distance, data.dof.aperture_fstop = True, toward.length, blur / 10
    bpy.context.scene.camera = camera


def light(turn=(48, 0, -52), power=3.6):
    data = bpy.data.lights.new('sun', 'SUN')
    data.energy, data.angle, data.color = power, math.radians(5), (1, .93, .83)
    sun = bpy.data.objects.new('sun', data)
    sun.rotation_euler = [math.radians(a) for a in turn]
    bpy.context.collection.objects.link(sun)
    world = bpy.data.worlds.new('world')
    world.use_nodes = True
    sky = next(n for n in world.node_tree.nodes if n.type == 'BACKGROUND')
    sky.inputs['Color'].default_value, sky.inputs['Strength'].default_value = (.88, .93, 1, 1), .62
    bpy.context.scene.world = world


def model_base(board, high):
    room()
    base = box(2.97, 2.1, high, board, turn=(0, 0, 14))
    card, glass, wood = plain('#f7f4ee', .85), plain('#4a4642', .25), plain('#d9b88f', .7)

    def on(thing):
        thing.parent = base
        thing.location.z += high
        return thing
    for i, size in enumerate(((1.55, .62), (1.25, .46))):  # the ground goes up in layers
        on(box(*size, .03, card, (-.58 + i * .05, .62 + i * .04, i * .03), radius=.2))
    on(box(1.25, .82, .4, card, (.42, -.18, 0)))
    on(box(1.33, .9, .025, card, (.42, -.18, .4)))
    on(box(.92, .74, .36, card, (.1, -.12, .425)))
    on(box(1.02, .84, .025, card, (.1, -.12, .785)))
    on(box(.96, .012, .2, glass, (.46, -.592, .1)))
    on(box(.012, .56, .2, glass, (1.048, -.16, .1)))
    on(box(.66, .012, .2, glass, (.08, -.494, .5)))
    for x in (.12, .3, .48, .66, .84):
        on(box(.012, .02, .22, card, (x, -.596, .09)))
    for i in range(6):  # stairs
        on(box(.3, .07, .05 * (i + 1), card, (-.42, -.62 + i * .07, 0)))
    on(box(.62, .42, .012, wood, (-.98, -.62, 0)))
    leaf, stick = plain(GREEN, .9, .3), plain('#8a6a4c', .8)
    for x, y, s in ((-1.22, .1, .13), (-.9, .55, .16), (-.52, .72, .12), (-1.18, .72, .11), (1.2, .72, .15), (.92, .8, .11), (-1.28, -.3, .1)):
        on(box(.016, .016, .26, stick, (x, y, 0)))
        on(ball(s, leaf, (x, y, .26 + s * .6), rough=True))
    for x, y in ((-.72, -.86), (-.62, -.84), (.3, -.86)):  # people, to scale
        on(box(.035, .02, .1, card, (x, y, 0), radius=.009))
        on(ball(.017, card, (x, y, .122)))
    look((2.8, -6.05, 3.75), (-.03, -.02, .22), 74)
    light()


def coasters(board, high, stack=4):
    room()
    colors = [LILAC, YELLOW, GREEN, BRICK]

    def coaster(at, turn, color):
        one = box(.9, .9, high, board, at, (0, 0, turn), radius=.14)
        ring = solid(circle(.34), .003, plain(color, .5), (0, 0, high))
        ring.parent = one
        solid(circle(.2), .003, plain(CREAM, .5), (0, 0, high + .003)).parent = one
    gap = .004
    for i, turn in enumerate((4, -7, 11, -2)[:stack]):
        coaster((.78, .3, i * (high + gap)), turn, colors[i])
    coaster((-.62, .28, 0), 12, YELLOW)
    coaster((.12, -.72, 0), -16, LILAC)
    clay = plain(BRICK, .28, Coat_Weight=.5)
    cup = (-.62, .28, high + .003)
    turned([(0, 0), (.3, 0), (.36, .03), (.385, .12), (.39, .78), (.375, .795), (.36, .78), (.355, .1), (0, .08)], clay, cup)
    turned([(0, .64), (.357, .64)], plain('#2a140b', .12), cup)

    def handle(shape):
        n, m = 40, 16
        rings = []
        for i in range(n):
            a = math.radians(-100 + 200 * i / (n - 1))
            c = Vector((.36 + .25 * max(0, math.cos(a)), 0, .42 + .25 * math.sin(a)))
            out = Vector((math.cos(a), 0, math.sin(a)))
            rings.append([shape.verts.new(c + out * .045 * math.cos(j * math.tau / m) + Vector((0, 1, 0)) * .06 * math.sin(j * math.tau / m)) for j in range(m)])
        for a, b in zip(rings, rings[1:]):
            for j in range(m):
                shape.faces.new((a[j], a[(j + 1) % m], b[(j + 1) % m], b[j]))
    mesh('handle', clay, handle, cup, (0, 0, -140), smooth=True)
    look((1.3, -4.6, 3.0), (.06, .08, .2), 72)
    light()


def signs(board, high):
    room()
    shown = [('$ 3', YELLOW, INK, -1.12, .1, 12), ('$ 5', BRICK, CREAM, .3, .42, -3), ('2 x 1', GREEN, INK, 1.42, -.42, -16)]
    for text, color, ink, x, y, turn in shown:
        sign = box(1.5, 1, high, board, (x, y, .53), (78, 0, turn), radius=.05)
        panel = box(1.36, .86, .003, plain(color, .6), (0, 0, high), radius=.03)
        panel.parent = sign
        words(text, .56 if len(text) < 4 else .46, plain(ink, .6), sign, (0, .01, high + .005))
        for side in (-.45, .45):
            foot = box(.05, .42, .1, board, (x + side * math.cos(math.radians(turn)), y + side * math.sin(math.radians(turn)), 0), (0, 0, turn))
            foot.location.z = 0
    orange, lime, stalk = plain('#ee8a2a', .42, .25), plain('#8db24a', .4, .2), plain('#5b4a2a', .8)
    random.seed(4)
    for x, y, z, r, material in ((-.52, -.72, .27, .27, orange), (.02, -.84, .26, .26, orange), (-.26, -1.2, .25, .25, orange),
                                 (-.27, -.86, .66, .25, orange), (.5, -1.1, .19, .19, lime), (.78, -.86, .18, .18, lime), (-1.02, -1.02, .19, .19, lime)):
        ball(r, material, (x, y, z))
        box(.03, .03, .03, stalk, (x + r * .1, y, z + r - .015))
    look((.4, -8.7, 3.0), (.12, -.1, .5), 70)
    light()


def landscape(w, h, sky, sun, hills):
    art, x, y = canvas(w, h, sky)
    paint(art, np.hypot(x - sun[0], y - sun[1]) - sun[2], sun[3])
    for base, size, wave, shift, color in hills:
        paint(art, base - size * np.sin(x * wave + shift) - y, color)
    return art


def hang(board, high, w, h, x, z, wall):
    return box(w, h, high, board, (x, wall - .03, z), (90, 0, 0), soft=.005)


def shelf(wall):
    box(9, .9, .12, plain('#f4efe6', .6), (0, wall - .45, -.12))
    clay = plain(LILAC, .5)
    turned([(0, 0), (.16, 0), (.26, .16), (.27, .34), (.15, .56), (.1, .66), (.12, .74), (.1, .74), (.08, .66), (0, .6)], clay, (2.02, wall - .42, 0))
    stem, leaf = plain('#7b6a45', .8), plain('#7d9a78', .7)
    random.seed(8)
    for i in range(5):
        lean, turn = 6 + i * 5, i * 77
        twig = box(.014, .014, 1.05 - i * .07, stem, (2.02, wall - .42, .6), (lean, 0, turn))
        for j in range(5):
            one = solid([(0, 0), (.05, .06), (.055, .13), (0, .22), (-.055, .13), (-.05, .06)], .004, leaf, (0, 0, .42 + j * .13), (62, 0, 90 * j + i * 40))
            one.parent = twig


def panels(board, high):
    room(1.2)
    shelf(1.2)
    art = landscape(2100, 700, '#f6ecd9', (1.02, .37, .19, BRICK), [
        (.62, .16, 2.3, .3, LILAC), (.74, .13, 2.9, 2.2, YELLOW), (.88, .1, 3.7, 4.1, '#7d9f8a')])
    for side in (0, 1):
        one = hang(board, high, 1.8, 1.3, -1.42 + side * 1.98, 1.72, 1.2)
        half = art[:, 0:1000] if not side else art[:, 1100:]
        flat_art(1.64, 1.14, painted(half), one, high + .002)
    look((.75, -7.4, 1.75), (-.2, 1.2, 1.2), 62)
    light((56, 0, -44))


def relief(board, high):
    room(1.2)
    shelf(1.2)
    one = box(3, 2, high, board, (-.38, .78, .0), (0, 0, 0))
    one.rotation_euler = (math.radians(82), 0, 0)
    one.location = (-.45, .86, .99)
    paper = lambda color: plain(color, .95, .08)
    for i, (base, size, wave, shift, color) in enumerate([
            (.42, .2, 1.9, .3, LILAC), (.12, .17, 2.3, 2.4, YELLOW), (-.2, .15, 2.7, 4.4, GREEN), (-.52, .12, 3.3, .8, BRICK)]):
        top = [(1.38 - 2.76 * k / 80, base + size * math.sin((1.38 - 2.76 * k / 80) * wave + shift)) for k in range(81)]
        solid([(-1.38, -.88), (1.38, -.88), *top], .02, paper(color), (0, 0, high + .015 + i * .055), soft=.002).parent = one
    solid(circle(.27, cx=.62, cy=.55), .02, paper('#f7e3a6'), (0, 0, high + .004), soft=.002).parent = one
    look((1.0, -6.4, 2.15), (-.05, 1, .92), 64)
    light((58, 0, -48))


def painted_sign(board, high):
    room(1.2)
    shelf(1.2)
    one = hang(board, high, 3, 2, -.42, 1.55, 1.2)
    border = box(2.78, 1.78, .003, plain(CREAM, .6), (0, 0, high), radius=.12)
    border.parent = one
    ink, brick = plain(INK, .6), plain(BRICK, .6)
    words('CAFÉ', .74, brick, one, (.02, -.42, high + .005))
    cup = [(-.36, .16), (-.3, -.16), (-.2, -.24), (.2, -.24), (.3, -.16), (.36, .16)]
    solid(cup, .003, ink, (-.02, .44, high + .004)).parent = one
    ring = turned([(.13, 0), (.13, .003), (.185, .003), (.185, 0)], ink, (.36, .43, high + .004))
    ring.parent = one
    for i, x in enumerate((-.16, 0, .16)):
        steam = [(x - .02 + .035 * math.sin(k / 3), .24 + k * .016) for k in range(16)]
        solid([*steam, *[(a + .035, b) for a, b in reversed(steam)]], .003, ink, (-.02, .44, high + .004), soft=.001).parent = one
    look((.95, -6.4, 1.75), (-.1, 1.2, 1.18), 62)
    light((56, 0, -44))


def photos(board, high):
    room(1.2)
    shelf(1.2)
    one = hang(board, high, 3, 2, -.42, 1.55, 1.2)
    views = [
        ('#f7c98b', (.9, .55, .16, '#fff1cf'), [(.62, .05, 5, 0, '#8c5a7a'), (.76, .05, 7, 2, '#4b3553')]),
        ('#a9d3e6', (.4, .25, .09, '#fffbe8'), [(.55, .004, 9, 0, '#3f8fae'), (.8, .03, 4, 1, '#ead7a8')]),
        ('#cfe3ee', (1.1, .28, .1, '#fff6d8'), [(.48, .16, 4.5, 1, '#8aa0ad'), (.7, .06, 6, 3, '#6f9a6a'), (.86, .03, 5, 0, '#4d7a52')]),
        ('#f3d9e2', (.7, .4, .2, '#ea7f5a'), [(.7, .02, 9, 0, '#7f6d9e'), (.84, .03, 5, 2, '#54487a')]),
        ('#bfe0d2', (.35, .3, .1, '#fffbe8'), [(.6, .09, 4, 4, '#77a86f'), (.76, .07, 5, 1, '#e2b84c'), (.9, .03, 6, 0, '#8a6a3c')]),
        ('#33425f', (1.0, .28, .09, '#f6f0d8'), [(.62, .1, 5, 2, '#1f2a42'), (.82, .03, 4, 0, '#141b2d')]),
    ]
    spots = [(-.95, .46, -4), (.02, .5, 3), (.98, .44, -2), (-.93, -.44, 3), (.04, -.42, -3), (.97, -.46, 4)]
    tapes = [YELLOW, LILAC, GREEN, BRICK, YELLOW, LILAC]
    for (sky, sun, hills), (x, y, turn), tape in zip(views, spots, tapes):
        print_ = box(.84, .66, .006, plain('#fbfaf6', .4), (x, y, high + .004), (0, 0, turn), soft=.001)
        print_.parent = one
        flat_art(.76, .52, painted(landscape(730, 500, sky, sun, hills), .3), print_, .0075)
        box(.3, .1, .003, plain(tape, .7), (0, .33, .008), (0, 0, turn * -2.5), soft=.001).parent = print_
    look((.95, -6.4, 1.75), (-.1, 1.2, 1.18), 62)
    light((56, 0, -44))


def group(at=(0, 0, 0), turn=0):
    thing = bpy.data.objects.new('group', None)
    bpy.context.collection.objects.link(thing)
    thing.location, thing.rotation_euler = at, (0, 0, math.radians(turn))
    return thing


def standing(w, h, high, material, at, parent, turn=0):
    """A board on its edge: `at` is the middle of its foot, and its front face looks to -y."""
    one = box(w, h, high, material, (at[0], at[1], at[2] + h / 2), (90, 0, turn))
    one.parent = parent
    return one


def lying(w, d, high, material, at, parent, turn=0):
    one = box(w, d, high, material, at, (0, 0, turn))
    one.parent = parent
    return one


def rod(r, long, material, at, parent, lean=(0, 0, 0), tip=None):
    one = turned([(0, 0), (r, 0), (r, long), (0, long)], material, at, 24)
    one.rotation_euler, one.parent = [math.radians(a) for a in lean], parent
    if tip:
        wood, lead = tip
        turned([(r, long), (r * .3, long + r * 2.6)], wood, n=24).parent = one
        turned([(r * .3, long + r * 2.6), (0, long + r * 3.6)], lead, n=24).parent = one
    return one


def organizer(board, high):
    room()
    all_ = group((-.1, .1, 0), 20)
    lying(2, 1, high, board, (0, 0, 0), all_)
    standing(2, 1, high, board, (0, .5, high), all_)
    standing(2, .5, high, board, (0, -.5 + high, high), all_)
    for x in (-1 + high, .22, 1):  # two sides and the divider
        standing(1 - 2 * high, .5, high, board, (x, 0, high), all_, 90)
    wood, lead = plain('#e2c39a', .8), plain(INK, .5)
    for i, (x, y, long, lean, turn, color) in enumerate((
            (.42, .1, 1.42, 7, 30, YELLOW), (.56, .22, 1.3, 5, 200, BRICK), (.7, .02, 1.36, 9, 120, GREEN),
            (.8, .24, 1.2, 6, 300, LILAC), (.5, -.14, 1.24, 8, 80, INK))):
        rod(.036, long, plain(color, .35), (x, y, high + .01), all_, (lean, 0, turn), (wood, lead))
    for i, (w, h, color, x) in enumerate(((.98, .86, CREAM, 0), (.96, .8, LILAC, .1), (.98, .72, YELLOW, .2))):
        standing(w, h, .07, plain(color, .8), (-.4, .34 - x, high + .005), all_)
    pad = lying(.62, .62, .1, plain(YELLOW, .9), (.35, -1.15, 0), None, -12)
    lying(.62, .62, .02, plain('#f9d987', .9), (0, .02, .1), pad, 2)
    pencil = rod(.036, 1.1, plain(BRICK, .35), (-1.35, -1.0, .04), None, (90, 0, 62), (wood, lead))
    look((2.4, -5.6, 3.2), (-.05, .02, .55), 70)
    light()


def box_with_lid(board, high):
    room()
    all_ = group((-.2, .05, 0), 24)
    lying(1.6, 1.1, high, board, (0, 0, 0), all_)
    for y in (-.55 + high, .55):
        standing(1.6, .6, high, board, (0, y, high), all_)
    for x in (-.8 + high, .8):
        standing(1.1 - 2 * high, .6, high, board, (x, 0, high), all_, 90)
    paper = plain('#fbf3e4', .95, .4)
    random.seed(3)
    for i in range(34):  # paper strips
        a = random.random() * 180
        strip = lying(.5, .05, .012, paper, (random.uniform(-.5, .5), random.uniform(-.28, .28), .36 + random.random() * .1), all_, a)
        strip.rotation_euler = (math.radians(random.uniform(-14, 14)), math.radians(random.uniform(-14, 14)), math.radians(a))
    for x, y, r, color in ((-.36, .05, .2, BRICK), (.02, -.08, .19, YELLOW), (.38, .1, .2, LILAC)):
        ball(r, plain(color, .25, Coat_Weight=.4), (x, y, .5)).parent = all_
    lid = group((1.0, -.62, .0), 0)
    lid.rotation_euler = (math.radians(0), math.radians(-52), math.radians(24))
    lid.location = (1.12, .12, .0)
    top = lying(1.6, 1.1, high, board, (.8, 0, 0), lid)
    lying(1.52, 1.02, high, board, (.8, 0, high), lid)
    ribbon = plain(BRICK, .5)
    # a leaf painted on a card, and its ribbon
    card = lying(.8, .55, .012, plain(CREAM, .7), (-.55, -1.2, 0), None, -14)
    solid(heart(.17), .004, ribbon, (0, 0, .012)).parent = card
    look((1.5, -6.6, 3.9), (.4, -.12, .42), 70)
    light()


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


def frame(board, high):
    room(1.2)
    shelf(1.2)
    all_ = box(1.9, 1.4, high, board, (0, 0, 0))
    all_.rotation_euler, all_.location = (math.radians(78), 0, math.radians(10)), (-.35, .46, .7)
    photo = painted(landscape(1500, 1000, '#f7c98b', (1.0, .5, .17, '#fff1cf'), [
        (.56, .06, 4.2, .4, '#c98a86'), (.7, .05, 6, 2, '#8c5a7a'), (.86, .04, 5, .6, '#4b3553')]), .25)
    flat_art(1.5, 1, photo, all_, high + .002)
    for y in (-.575, .575):
        lying(1.9, .25, high, board, (0, y, high + .004), all_)
    for x in (-.825, .825):
        lying(.9, .25, high, board, (x, 0, high + .004), all_, 90)
    look((.9, -5.2, 1.6), (.12, .5, .72), 68)
    light((56, 0, -44))


def clock(board, high):
    room(1.2)
    shelf(1.2)
    one = hang(board, high, 2.5, 2.5, -.45, 1.75, 1.2)
    ink, brick = plain(INK, .5), plain(BRICK, .45)
    for i in range(12):
        a = i * math.tau / 12
        long = .24 if i % 3 == 0 else .12
        mark = lying(.045, long, .006, ink, (math.sin(a) * (1.04 - long / 2), math.cos(a) * (1.04 - long / 2), high), one)
        mark.rotation_euler = (0, 0, -a)
    for long, wide, a, z in ((.56, .07, 304, .02), (.84, .05, 54, .035)):  # ten past ten
        hand = lying(wide, long, .01, ink, (0, 0, 0), one)
        r = math.radians(a)
        hand.location, hand.rotation_euler = (math.sin(r) * long * .42, math.cos(r) * long * .42, high + z), (0, 0, -r)
    solid(circle(.075), .06, brick, (0, 0, high)).parent = one
    second = lying(.018, 1.05, .008, brick, (0, 0, 0), one)
    r = math.radians(180)
    second.location, second.rotation_euler = (math.sin(r) * .3, math.cos(r) * .3, high + .05), (0, 0, -r)
    look((.95, -6.6, 1.75), (-.05, 1.2, 1.38), 62)
    light((56, 0, -44))


def tangram(board, high):
    room()
    s = 1.6
    q = s / 4
    pieces = [  # the seven pieces of a square, seen from its corner
        ([(0, 0), (2 * q, 2 * q), (0, 4 * q)], BRICK), ([(0, 4 * q), (2 * q, 2 * q), (4 * q, 4 * q)], LILAC),
        ([(0, 0), (2 * q, 0), (q, q)], YELLOW), ([(2 * q, 0), (3 * q, q), (2 * q, 2 * q), (q, q)], GREEN),
        ([(2 * q, 0), (4 * q, 0), (4 * q, 2 * q)], '#6d8fb3'), ([(4 * q, 2 * q), (4 * q, 4 * q), (3 * q, 3 * q)], YELLOW),
        ([(3 * q, q), (4 * q, 2 * q), (3 * q, 3 * q), (2 * q, 2 * q)], '#e08a5a')]

    def put(points, color, at, turn, parent=None):
        cx, cy = sum(x for x, _ in points) / len(points), sum(y for _, y in points) / len(points)
        local = [((x - cx) * .985, (y - cy) * .985) for x, y in points]
        one = solid(local, high, board, at, (0, 0, turn), soft=.006)
        if parent:
            one.parent = parent
            one.location = (cx - s / 2, cy - s / 2, 0)
        solid([(x * .9, y * .9) for x, y in local], .004, plain(color, .5), (0, 0, high), soft=.001).parent = one
    whole = group((-.3, .3, 0), 10)
    for i, (points, color) in enumerate(pieces):
        if i not in (3, 5):
            put(points, color, (0, 0, 0), 0, whole)
    put(pieces[3][0], pieces[3][1], (1.02, .1, 0), 28)
    put(pieces[5][0], pieces[5][1], (.86, -.72, 0), 70)
    look((.7, -4.2, 4.0), (.12, .04, 0), 74)
    light()


def display(board, high):
    room()
    pots = [LILAC, YELLOW, GREEN, BRICK, CREAM]
    leaf = plain('#7d9a78', .8)
    spots = [(-.95, -.62, .4, 6), (.05, -.05, .8, 0), (1.05, .5, 1.2, -4)]
    for i, (x, y, tall, turn) in enumerate(spots):
        step = group((x, y, 0), turn)
        for side in (-.9 + high / 2, .9 - high / 2):
            standing(.8, tall, high, board, (side + high / 2, 0, 0), step, 90)
        lying(1.8, .8, high, board, (0, 0, tall), step)
        for j, dx in enumerate((-.5, .1, .62) if i != 1 else (-.55, .5)):
            clay = plain(pots[(i * 2 + j) % 5], .5)
            z, r = tall + high, .17 + .03 * ((i + j) % 2)
            if (i + j) % 2:  # a pot with a plant
                turned([(0, 0), (r * .72, 0), (r, r * 1.5), (r * .88, r * 1.5), (r * .84, r * 1.3), (0, r * 1.3)], clay, (dx, 0, z), 48).parent = step
                for k in range(11):
                    a = k * 137.5
                    blade = solid([(0, 0), (.04, .07), (.035, .16), (0, .25), (-.035, .16), (-.04, .07)], .012, leaf, (dx, 0, z + r * 1.3), (68 - k * 4, 0, a))
                    blade.parent = step
            else:  # a jar with its lid
                turned([(0, 0), (r * .9, 0), (r, .04), (r, .3), (r * .86, .36), (0, .36)], clay, (dx, 0, z), 48).parent = step
                turned([(0, .36), (r * .74, .36), (r * .74, .44), (0, .44)], plain('#c79c6e', .6), (dx, 0, z), 48).parent = step
    look((1.9, -8.9, 3.7), (.05, .0, .78), 70)
    light()


def tags(board, high):
    room()
    cord = plain('#e9dcc0', .95, .3)
    drawings = [(heart(.13), BRICK), (star(.15), YELLOW), (leaf_shape(.15), GREEN), (circle(.12), LILAC)]
    random.seed(11)
    places = [(-1.15, .62, 12), (-.38, .72, -8), (.42, .62, 6), (1.18, .7, -14), (-.8, -.02, -10), (0, .06, 9), (.8, 0, -5),
              (-.7, -.66, 7), (.1, -.62, -12), (.9, -.66, 10)]
    for i, (x, y, turn) in enumerate(places):
        one = box(.6, .4, high, board, (x, y, 0), (0, 0, turn), radius=.07)
        shape, color = drawings[(i + i // 4) % 4]
        solid([(a + .07, b) for a, b in shape], .004, plain(color, .5), (0, 0, high), soft=.001).parent = one
        solid(circle(.034, 24), .002, plain('#2b211c', .9), (-.225, 0, high), soft=0.0005).parent = one
        curve = bpy.data.curves.new('cord', 'CURVE')
        curve.dimensions, curve.bevel_depth = '3D', .011
        line = curve.splines.new('BEZIER')
        line.bezier_points.add(3)
        bend = random.uniform(-.12, .12)
        for point, at in zip(line.bezier_points, ((-.225, .0, high + .012), (-.36, .07 + bend, .02), (-.5, bend, .014), (-.36, -.07 + bend, .02))):
            point.co, point.handle_left_type, point.handle_right_type = at, 'AUTO', 'AUTO'
        line.use_cyclic_u = True
        string = bpy.data.objects.new('cord', curve)
        bpy.context.collection.objects.link(string)
        curve.materials.append(cord)
        string.parent = one
    look((.7, -5.5, 4.2), (-.08, -.02, 0), 74)
    light()


def phone_stand(board, high):
    room()
    all_ = group((-.15, .1, 0), -28)
    lying(.8, .9, high, board, (0, 0, 0), all_)
    lean = math.degrees(math.atan2(1.1, .4))
    for x in (-.4 + high, .4):  # one 110 x 40 part, cut along its diagonal
        side = solid([(0, 0), (.4, 0), (.4, 1.1)], high, board, (x, 0, high), (90, 0, 90))
        side.location, side.parent = (x - high, .0, high), all_
    back = box(.8, 1.2, high, board, (0, 0, 0))
    back.parent = all_
    r = math.radians(lean)
    back.rotation_euler = (r, 0, 0)
    back.location = (0, .6 * math.cos(r) - 0, high + .6 * math.sin(r))
    ledge = standing(.8, .2, high, board, (0, -.17, high), all_)
    phone = box(.74, 1.5, .08, plain('#1d1b1f', .25, Coat_Weight=.5), radius=.1)
    phone.parent = all_
    phone.rotation_euler = (r, 0, 0)
    off = high + .012
    phone.location = (0, .75 * math.cos(r) - off * math.sin(r) + .0, high + .75 * math.sin(r) + off * math.cos(r) + .01)
    art = landscape(680, 1440, '#f6ecd9', (.3, .3, .1, BRICK), [(.56, .06, 9, .3, LILAC), (.68, .05, 12, 2.2, YELLOW), (.84, .04, 15, 4.1, '#7d9f8a')])
    flat_art(.68, 1.44, painted(art, .12), phone, .082)
    note = lying(1.0, .7, .1, plain(LILAC, .8), (1.15, -.35, 0), None, 14)
    lying(.96, .66, .012, plain(CREAM, .9), (0, 0, .1), note)
    rod(.036, 1.0, plain(YELLOW, .35), (1.05, -.9, .16), None, (90, 0, -160), (plain('#e2c39a', .8), plain(INK, .5)))
    plant = plain('#7d9a78', .8)
    pot = (-1.4, .5, 0)
    turned([(0, 0), (.24, 0), (.33, .5), (.29, .5), (.28, .44), (0, .44)], plain(BRICK, .6), pot)
    for k in range(16):
        solid([(0, 0), (.07, .14), (.06, .34), (0, .56), (-.06, .34), (-.07, .14)], .012, plant, (pot[0], pot[1], .42), (74 - k * 3, 0, k * 137.5))
    look((.5, -5.8, 2.6), (-.08, .02, .72), 70)
    light()


def bookends(board, high):
    room(1.2)
    shelf(1.2)
    colors = [BRICK, CREAM, LILAC, '#6d8fb3', YELLOW, GREEN, INK]
    left, y = -1.7, .62
    x = left
    for side in (0, 1):
        if side:  # the books go between the two
            random.seed(5)
            for i in range(8):
                w, h, d = random.uniform(.16, .3), random.uniform(1.35, 1.9), 1.05
                book = plain(colors[(i * 3) % 7], .6, .1)
                box(w, d, h, book, (x + w / 2, y - .02, .001), soft=.012)
                box(w - .05, d - .06, h - .06, plain('#f6f0e2', .9), (x + w / 2, y + .02, .035), soft=.002)
                strip = box(w * .7, .004, h * .1, plain(CREAM if colors[(i * 3) % 7] != CREAM else BRICK, .6), (x + w / 2, y - .02 - d / 2 - .001, h * .72), soft=0.0005)
                x += w + .006
        up = box(1.2, 1.5, high, board, (0, 0, 0))
        up.rotation_euler = (math.radians(90), 0, math.radians(90))
        up.location = (x, y, .75 + high)
        foot = 1.0
        box(foot, 1.2, high, board, ((x - foot / 2 + high) if not side else (x + foot / 2), y, 0))
        x += high
    look((.6, -6.4, 2.2), (-.18, .7, .82), 60)
    light((56, 0, -44))


def notebook(paper, high):
    room()
    # Ten sheets folded in half: open, each side is a pile that bends towards the middle.
    opened = group((-.5, .28, 0), 13)
    for side in (-1, 1):
        top = [(1.48 - 1.48 * k / 40, .055 + .035 * math.sin(math.pi * min(1, k / 40)) ** 2 * (1 if k < 40 else 0)) for k in range(41)]
        page = solid([(0, 0), (1.48, 0), *top], 2.1, paper, (0, 1.05, 0), (90, 0, 0), soft=.002)
        page.parent = opened
        page.scale.x = side
        for i in range(9):  # what somebody wrote
            long = (1.0, .9, 1.04, .7, 1.0, .96, .5, .98, .8)[i]
            if side < 0 or i > 4:
                lying(long, .012, .002, plain('#8d86a8', .9), (side * .76 - (1.04 - long) / 2, .72 - i * .17, .093), opened)
    drawing = lying(.92, .66, .002, plain('#fbf3e4', .9), (.76, .56, .091), opened)
    flat_art(.9, .64, painted(landscape(900, 640, '#f6ecd9', (1.0, .34, .15, BRICK), [(.6, .1, 4, .3, LILAC), (.76, .07, 5.4, 2.2, YELLOW), (.9, .05, 7, 4.1, '#7d9f8a')])), drawing, .003)
    cover = lambda color: plain(color, .85, .12)
    for i, (color, turn) in enumerate(((GREEN, -20), (LILAC, -13))):
        book = lying(1.05, 1.48, .06, paper, (1.5, -.42, i * .08), None, turn)
        for z in (-.006, .06):
            lying(1.08, 1.51, .007, cover(color), (0, 0, z), book)
        box(.02, 1.51, .072, cover(color), (-.54, 0, -.005)).parent = book
        for y in (-.5, -.1, .3):  # sewn with thread
            box(.012, .2, .012, plain(BRICK, .7), (-.556, y + .1, .03)).parent = book
        label = lying(.62, .3, .004, plain(CREAM, .9), (.02, .34, .067), book)
        lying(.4, .014, .002, plain(INK, .8), (0, .03, .004), label)
        lying(.26, .014, .002, plain(INK, .8), (-.07, -.05, .004), label)
    rod(.036, 1.3, plain(YELLOW, .35), (-1.55, -1.12, .04), None, (90, 0, 74), (plain('#e2c39a', .8), plain(INK, .5)))
    look((.9, -5.4, 4.3), (.16, .06, .02), 60)
    light()


def envelopes(paper, high):
    room()
    colors = [plain(c, .9, .1) for c in (YELLOW, '#fbf8f1', LILAC)]
    seal = plain(BRICK, .4)

    def envelope(at, turn, shell, closed=True):
        one = lying(1.9, 1.25, .014, shell, at, None, turn)
        for side in (-1, 1):  # the two side flaps meet in the middle
            solid([(side * .95, -.625), (side * .95, .625), (side * .06, -.02)], .004, shell, (0, 0, .015), soft=.001).parent = one
        solid([(-.95, -.625), (.95, -.625), (0, .1)], .004, shell, (0, 0, .028), soft=.001).parent = one
        if closed:
            solid([(-.95, .625), (.95, .625), (0, -.16)], .005, shell, (0, 0, .033), soft=.001).parent = one
            solid(circle(.13), .014, seal, (0, -.1, .038)).parent = one
            solid(heart(.06), .003, plain('#d2705b', .4), (0, -.1, .053)).parent = one
        return one
    envelope((.95, .62, 0), -16, colors[0])
    envelope((.72, -.42, .05), 9, colors[1])
    third = envelope((-1.12, -.2, 0), 14, colors[2], closed=False)
    letter = lying(1.7, 1.1, .006, paper, (0, .5, .02), third)
    for i, long in enumerate((1.1, 1.3, .9)):
        lying(long, .014, .002, plain('#8d86a8', .9), (-(1.3 - long) / 2, .38 - i * .15, .007), letter)
    flap = solid([(-.95, 0), (.95, 0), (0, .78)], .005, colors[2], (0, .625, .004), (24, 0, 0), soft=.001)
    flap.parent = third
    pen = rod(.036, 1.2, plain(INK, .3), (-.42, -1.32, .04), None, (90, 0, -64), (plain('#c9a13c', .3), plain(INK, .5)))
    look((.6, -5.2, 4.5), (-.02, .06, 0), 60)
    light()


def templates(paper, high):
    room()
    wood = sheet_material('mdf')
    sheet = lying(3.9, 2.6, .03, wood, (.1, .1, 0), None, 8)
    page = lying(2.97, 2.1, .004, paper, (-.3, .12, .031), sheet)
    art, x, y = canvas(1414, 1000, '#fdfbf6')
    # The parts of a small box, one against the other, so that little is left over.
    parts = [(.1, .1, .5, .34), (.62, .1, .5, .34), (.1, .46, .5, .2), (.62, .46, .5, .2), (.1, .68, .33, .2), (.45, .68, .33, .2), (.8, .68, .32, .2), (1.14, .1, .18, .78)]
    for i, (px, py, w, h) in enumerate(parts):
        inside = np.maximum(np.abs(x - px - w / 2) - w / 2, np.abs(y - py - h / 2) - h / 2)
        paint(art, inside, ('#ece2f3', '#fbeac0', '#dce8de')[i % 3])
        paint(art, np.abs(inside + .004) - .003, INK)
        paint(art, np.hypot(x - px - w / 2, y - py - h / 2) - .012, BRICK)
    flat_art(2.97, 2.1, painted(art, .9), page, .0055)
    for x_, y_, turn in ((-1.42, 1.0, 42), (1.42, 1.0, -42), (-1.42, -1.0, -42), (1.42, -1.0, 42)):
        lying(.42, .15, .002, plain(YELLOW, .6), (x_, y_, .007), page, turn)
    for at, w, d, turn in (((1.32, -1.86, 0), 1.05, .7, -8), ((1.42, -1.8, .031), 1.0, .42, 14)):  # two parts already cut
        lying(w, d, .03, wood, at, None, turn)
    steel = plain('#b9bcc0', .28, Metallic=.9)
    ruler = lying(3.0, .26, .018, steel, (-.72, -1.66, .0), None, 5)
    for i in range(29):
        lying(.008, .11 if i % 5 == 0 else .06, .001, plain(INK, .7), (-1.4 + i * .1, .13 - (.055 if i % 5 == 0 else .03), .018), ruler)
    rod(.036, 1.2, plain(BRICK, .35), (.55, .72, .085), None, (90, 0, 52), (plain('#e2c39a', .8), plain(INK, .5)))
    look((.8, -5.6, 5.0), (.06, -.3, 0), 60)
    light()


def folded_box(paper, high):
    room()
    colors = [plain(c, .9, .1) for c in (LILAC, YELLOW, BRICK, GREEN)]

    def masu(size, shell, at, turn, parent=None):
        """A square folded into a box: its sides have the paper twice, and inside the four corners meet."""
        one, tall, wall = group(at, turn), size / 2, .022
        lying(size, size, .012, shell, (0, 0, 0), one)
        for k in range(4):
            side = group((0, 0, 0), k * 90)
            side.parent = one
            standing(size, tall, wall, shell, (0, -size / 2 + wall, .0), side)
            solid([(-size / 2 + .03, 0), (size / 2 - .03, 0), (0, size / 2 - .03)], .004, shell, (0, -size / 2 + .02, .013), soft=.001).parent = side
            solid([(-size * .5, 0), (-size * .5, tall), (-size * .5 + tall, 0)], .004, shell, (0, -size / 2 - .001, 0), (90, 0, 0), soft=.001).parent = side
        return one
    masu(1.35, colors[0], (-.62, .1, 0), 24)
    masu(.95, colors[1], (.98, .42, 0), -14)
    lid = masu(1.0, colors[3], (.92, -.92, .0), 32)
    lid.rotation_euler = (math.radians(180), 0, math.radians(32))
    lid.location = (.96, -.86, .5)
    random.seed(6)
    clip = [plain(c, .35) for c in (BRICK, YELLOW, GREEN, CREAM)]
    for i in range(26):  # buttons, for something to keep
        a, r = i * 2.4, .1 + .4 * math.sqrt(i / 26)
        button = turned([(0, 0), (.1, 0), (.115, .015), (.115, .035), (.1, .045), (.07, .03), (0, .03)], clip[i % 4], (-.62 + r * math.cos(a), .1 + r * math.sin(a), .05 + (i % 4) * .05 + .06), 32)
        button.rotation_euler = (random.uniform(-.4, .4), random.uniform(-.4, .4), 0)
    for i in range(3):
        a = i * 2.1
        turned([(0, 0), (.1, 0), (.115, .015), (.115, .035), (.1, .045), (.07, .03), (0, .03)], clip[i], (-.5 + i * .27, -1.18 - .1 * (i % 2), 0), 32)
    for i in range(9):  # paper clips in the small one
        rod(.02, .5, clip[(i + 1) % 4], (.98 + random.uniform(-.2, .2), .42 + random.uniform(-.25, .1), .1 + i * .02), None, (90, 0, random.uniform(0, 180)))
    look((.9, -5.4, 3.9), (.1, -.12, .22), 72)
    light()


def pennants(paper, high):
    room(1.2)
    shelf(1.2)
    colors = [BRICK, None, YELLOW, None, LILAC, None, GREEN]
    dip = lambda x: 2.18 + .11 * (x + .35) ** 2
    cord = plain('#e9dcc0', .95, .3)
    curve = bpy.data.curves.new('cord', 'CURVE')
    curve.dimensions, curve.bevel_depth = '3D', .012
    line = curve.splines.new('POLY')
    line.points.add(60)
    for i, point in enumerate(line.points):
        x = -3.6 + i * .11
        point.co = (x, 1.14, dip(x), 1)
    string = bpy.data.objects.new('cord', curve)
    bpy.context.collection.objects.link(string)
    curve.materials.append(cord)
    for i, color in enumerate(colors):
        x = -2.45 + i * .72
        shade = plain(color, .9, .1) if color else paper
        flag = solid([(-.32, 0), (.32, 0), (0, -.95)], .008, shade, (x, 1.13, dip(x) + .01), (90, 0, 0), soft=.001)
        flag.rotation_euler = (math.radians(90), 0, 0)
        flag.rotation_euler.rotate_axis('Z', math.atan(.22 * (x + .35)))
        lying(.64, .07, .004, shade, (0, -.035, .009), flag)
        mark = plain(CREAM if color else (BRICK, LILAC, GREEN)[i // 2 % 3], .8)
        shape = (star(.13), circle(.1), heart(.12))[i % 3]
        solid([(a, b - .32) for a, b in shape], .004, mark, (0, 0, .009), soft=.001).parent = flag
    pile = [solid([(-.32, .45), (.32, .45), (0, -.5)], .008, plain(c, .9, .1) if c else paper, (-.9 + k * .05, .72, .002 + k * .009), (0, 0, k * 17 - 30), soft=.001) for k, c in enumerate((LILAC, None, YELLOW))]
    look((.75, -7.0, 2.1), (-.2, 1.1, 1.5), 58)
    light((56, 0, -44))


THIN = ('mdf', 'greyboard', 'acrylic')
SHEETS = ('mdf', 'eucalyptus', 'greyboard', 'acrylic')
def stone_coasters(board, high):
    coasters(board, high, 2)


def house_number(board, high):
    room(1.2)
    shelf(1.2)
    one = hang(board, high, 3, 1.7, -.42, 1.55, 1.2)
    words('24', 1.25, plain(INK, .5), one, (0, -.02, high + .004))
    look((.95, -6.4, 1.75), (-.1, 1.2, 1.18), 62)
    light((56, 0, -44))


def plant_base(board, high):
    room(1.4)
    box(2, 2, high, board, (0, 0, 0), (0, 0, 14))
    turned([(0, 0), (.5, 0), (.56, .04), (.7, .82), (.76, .84), (.76, .98), (.68, .98), (.66, .86), (0, .84)], plain(BRICK, .75, .15), (0, 0, high))
    turned([(0, 0), (.66, 0)], plain('#3b2a20', .95, .4), (0, 0, high + .87))
    leaf, stem = plain('#6f9a6a', .5), plain('#7b8a55', .8)
    for i in range(11):
        lean, turn, long = 12 + (i % 4) * 13, i * 137.5, 1.25 - (i % 4) * .14
        twig = box(.03, .03, long, stem, (0, 0, high + .85), (lean, 0, turn))
        blade = [(0, 0), (.12, .14), (.17, .34), (.12, .56), (0, .74), (-.12, .56), (-.17, .34), (-.12, .14)]
        solid(blade, .008, leaf, (0, 0, long - .08), (68, 0, 0)).parent = twig
    look((2.6, -7.2, 3.4), (0, .05, .95), 62)
    light()


def show_base(board, high):
    room(1.6)
    one = group(turn=8)
    lying(3, 1.7, high, board, (0, 0, 0), one)
    glass = plain('#c98d4e', .06, Transmission_Weight=.55)
    cap, label = plain(INK, .35), plain(CREAM, .6)
    for x, y, r, tall in ((-.9, .2, .26, .72), (-.32, .32, .2, .95)):
        turned([(0, 0), (r, 0), (r, tall), (r * .42, tall + .1), (r * .42, tall + .16), (0, tall + .16)], glass, (x, y, high)).parent = one
        turned([(0, 0), (r * .5, 0), (r * .5, .2), (0, .2)], cap, (x, y, high + tall + .16)).parent = one
        turned([(r + .004, .16), (r + .004, tall - .2)], label, (x, y, high)).parent = one
    for i, color in enumerate((LILAC, GREEN)):  # two bars of soap
        soap = lying(.72, .46, .2, plain(color, .5), (.72 + i * .03, .05, high + i * .2), one, 8 - i * 17)
        soap.modifiers['edge'].width = .05
    for x, y in ((.2, -.5), (.36, -.44), (.28, -.6)):
        ball(.055, plain(YELLOW, .4), (x, y, high + .05)).parent = one
    look((1.5, -7.0, 3.0), (.02, .05, .5), 68)
    light()


SCENES = {
    'model-base': (model_base, SHEETS), 'coasters': (coasters, SHEETS), 'signs': (signs, SHEETS), 'panels': (panels, SHEETS),
    'relief': (relief, SHEETS), 'painted-sign': (painted_sign, SHEETS), 'photos': (photos, SHEETS), 'tangram': (tangram, SHEETS), 'display': (display, SHEETS),
    'organizer': (organizer, THIN), 'box': (box_with_lid, THIN), 'frame': (frame, THIN), 'clock': (clock, THIN), 'tags': (tags, THIN),
    'phone-stand': (phone_stand, THIN), 'bookends': (bookends, ('eucalyptus',)),
    **{name: (build, ('reams',)) for name, build in (('notebook', notebook), ('envelopes', envelopes), ('templates', templates), ('folded-box', folded_box), ('pennants', pennants))},
    **{name: (build, ('ceramic', 'marble')) for name, build in (('stone-coasters', stone_coasters), ('house-number', house_number), ('plant-base', plant_base), ('show-base', show_base))},
}


def main():
    folder, *only = sys.argv[sys.argv.index('--') + 1:]
    for idea, (build, kinds) in SCENES.items():
        for kind in kinds:
            high = THICK[kind]
            if (only and idea != only[0]) or (len(only) > 1 and kind != only[1]):
                continue
            bpy.ops.wm.read_factory_settings(use_empty=True)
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
            scene.cycles.samples, scene.cycles.use_denoising = 220, True
            scene.render.resolution_x, scene.render.resolution_y = 840, 630
            scene.view_settings.view_transform, scene.view_settings.look = 'AgX', 'AgX - Medium High Contrast'
            scene.view_settings.exposure = .35
            build(sheet_material(kind), high)
            scene.render.image_settings.file_format = 'WEBP'
            scene.render.image_settings.quality = 82
            scene.render.filepath = f'{folder}/{idea}-{kind}.webp'
            bpy.ops.render.render(write_still=True)


main()
