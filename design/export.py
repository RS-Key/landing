# SPDX-License-Identifier: AGPL-3.0-only
# Copyright (C) 2026 RS-Key contributors

"""Run with Blender 5.1. Export indexed board geometry and orthographic face textures."""
import gzip
import struct
from pathlib import Path
from shutil import copyfile

import bpy
from mathutils import Matrix

DESIGN = Path(__file__).resolve().parent
ASSETS = DESIGN.parent / 'public' / 'assets'
BACK = Matrix.Diagonal((-1, 1, -1, 1))
IDENTITY = Matrix.Identity(4)


def camera(scene, local):
    cam = scene.camera
    rotation = cam.rotation_euler.to_matrix().transposed() @ local.to_3x3().transposed()
    distance = (local @ cam.location).length
    width, height = scene.render.resolution_x, scene.render.resolution_y
    focal = cam.data.lens * max(width, height) / cam.data.sensor_width
    return [v for col in rotation.col for v in col] + [distance, focal / width, focal / height]


def principled(material):
    return next((node for node in material.node_tree.nodes if node.type == 'BSDF_PRINCIPLED'), None)


def unlit_materials(scene):
    # Store base colour in RGB and 1 - metallic / 2 in alpha. Reserve zero for empty space.
    layer = scene.view_layers[0]
    coating = layer.aovs.add()
    coating.name = 'Coating'
    coating.type = 'VALUE'
    for material in {obj.active_material for obj in scene.objects if obj.active_material}:
        tree = material.node_tree
        surface = principled(material)
        if not surface:
            continue
        colour = tree.nodes.new('ShaderNodeEmission')
        colour.inputs['Color'].default_value = surface.inputs['Base Color'].default_value
        tree.links.new(colour.outputs[0], tree.get_output_node('ALL').inputs['Surface'])
        mask = tree.nodes.new('ShaderNodeOutputAOV')
        mask.aov_name = coating.name
        mask.inputs['Value'].default_value = 1 - surface.inputs['Metallic'].default_value / 2

    tree = bpy.data.node_groups.new('Board material', 'CompositorNodeTree')
    scene.compositing_node_group = tree
    tree.interface.new_socket(name='Image', in_out='OUTPUT', socket_type='NodeSocketColor')
    inputs = tree.nodes.new('CompositorNodeRLayers')
    inputs.scene = scene
    inputs.layer = layer.name
    pack = tree.nodes.new('CompositorNodeSetAlpha')
    output = tree.nodes.new('NodeGroupOutput')
    tree.links.new(inputs.outputs['Image'], pack.inputs['Image'])
    tree.links.new(inputs.outputs[coating.name], pack.inputs['Alpha'])
    tree.links.new(pack.outputs['Image'], output.inputs['Image'])
    scene.view_settings.view_transform = 'Standard'
    scene.view_settings.look = 'None'
    scene.view_settings.exposure = 0
    scene.cycles.use_denoising = False
    scene.cycles.samples = 12


def render_face(scene, local, name, reverse, size, height):
    bpy.context.window.scene = scene
    unlit_materials(scene)
    cam = scene.camera
    distance = (local @ cam.location).length
    rotation = BACK if reverse else IDENTITY
    cam.matrix_world = local.inverted() @ rotation @ Matrix.Translation((0, 0, distance))
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = height
    cam.data.sensor_fit = 'AUTO'
    render = scene.render
    render.resolution_x, render.resolution_y = size
    render.resolution_percentage = 100
    render.film_transparent = True
    render.dither_intensity = 0
    render.image_settings.file_format = 'WEBP'
    render.image_settings.color_mode = 'RGBA'
    render.image_settings.quality = 100  # Lossless WebP keeps solid colours and small labels sharp.
    render.filepath = str(ASSETS / f'{name}-{"rear" if reverse else "face"}.webp')
    bpy.ops.render.render(scene=scene.name, write_still=True)


def paint(material):
    node = principled(material)
    if not node:
        return (26, 26, 28, 0)
    color = node.inputs['Base Color'].default_value
    rgb = tuple(round(255 * min(1, x) ** (1 / 2.2)) for x in color[:3])
    return (*rgb, round(127 * node.inputs['Metallic'].default_value))


def parts(scene, local, vertices, indices, reverse):
    bpy.context.window.scene = scene
    objects = []
    for obj in scene.objects:
        if obj.hide_render or obj.type not in ('CURVE', 'MESH') or not obj.active_material:
            continue
        if obj.active_material.name in ('Traces', 'Etching', 'Silkscreen', 'Via', 'FPC trace', 'Solder mask', 'Substrate'):
            continue
        if obj.type == 'CURVE':
            obj.data.resolution_u = 1
            obj.data.bevel_resolution = 0
        for mod in list(obj.modifiers):
            if mod.type != 'BEVEL':
                continue
            size = max(obj.dimensions)
            if size >= 5:
                mod.segments = 2 if size > 10 else 1
                continue
            # Broad bevels define the outline in the face texture. Keep one segment
            # per 0.1 mm of radius on small parts such as the BOOT and RESET caps.
            segments = round(mod.width / 0.1)
            if segments < 2:
                obj.modifiers.remove(mod)
            else:
                mod.segments = min(mod.segments, segments)
        if obj.type == 'MESH' and len(obj.data.vertices) > 80 and not obj.name.startswith('M2.5 standoff'):
            obj.modifiers.new('Simplify', 'DECIMATE').ratio = 0.28
        objects.append(obj)
    graph = bpy.context.evaluated_depsgraph_get()
    # Give the drilled walls their own finish instead of drawing two coincident faces.
    plated = set()
    for obj in objects:
        if obj.name.startswith('Plating'):
            transform = local @ obj.matrix_world
            plated.update(tuple(round(x * 500) for x in (transform @ v.co).xy) for v in obj.data.vertices)
    for obj in objects:
        if obj.name.startswith('Plating'):
            continue
        evaluated = obj.evaluated_get(graph)
        mesh = evaluated.to_mesh()
        transform = local @ evaluated.matrix_world
        points = [transform @ v.co for v in mesh.vertices]
        if not points:
            evaluated.to_mesh_clear()
            continue
        low, high = min(p.z for p in points), max(p.z for p in points)
        # Both One scenes contain the substrate. Printed details come from the renders.
        panel = obj.name.startswith('LCD -')
        cover = obj.active_material.name == 'Glass surround'
        if (reverse and high > -0.98) or (high - low < 0.095 and not panel and not cover):
            evaluated.to_mesh_clear()
            continue
        substrate = obj.active_material.name == 'FR4 edge'
        if substrate:
            # Include both layers of solder mask without duplicating the drilled outline.
            for point in points:
                point.z += 0.11 if point.z > 0 else -0.11
        color = paint(obj.active_material)
        mesh.calc_loop_triangles()
        fixed = [tuple(round(n * 500) for n in point) for point in points]
        for triangle in mesh.loop_triangles:
            corners = [fixed[i] for i in triangle.vertices]
            metal = substrate and abs(triangle.normal.z) < 0.1 and all(p[:2] in plated for p in corners)
            finish = (151, 108, 57, 110) if metal else color
            face = []
            for xyz, loop in zip(corners, triangle.loops):
                # The fourth byte stores metallic (0–127) or marks the LCD (255).
                if panel:
                    u, v = mesh.uv_layers.active.data[loop].uv
                    finish = (round(255 * u), round(255 * (1 - v)), 0, 255)
                face.append(vertices.setdefault((*xyz, *finish), len(vertices)))
            if len(set(face)) == 3:
                indices.extend(face)
        evaluated.to_mesh_clear()


def export(name):
    vertices, indices = {}, []

    def load(stem):
        bpy.ops.wm.open_mainfile(filepath=str(DESIGN / (stem + '.blend')), use_scripts=False)

    if name == 'one':
        size, height = (608, 1216), 38
        for reverse in (False, True):
            load('board-back' if reverse else 'board-front')
            scene = bpy.context.scene
            local = (BACK if reverse else IDENTITY) @ bpy.data.objects['PCB'].rotation_euler.to_matrix().transposed().to_4x4()
            if not reverse:
                view = camera(scene, local)
            render_face(scene, local, name, reverse, size, height)
            parts(scene, local, vertices, indices, reverse)
    elif name == 'token2':
        size, height = (416, 1408), 44
        for reverse in (False, True):
            load('token2')
            scene = bpy.context.scene
            if not reverse:
                view = camera(scene, IDENTITY)
                parts(scene, IDENTITY, vertices, indices, False)
            render_face(scene, IDENTITY, name, reverse, size, height)
    else:
        load('display-board')
        local = BACK @ Matrix.Translation((0, 0, 1.7))
        front = bpy.data.scenes['Front - approve']
        view = camera(front, local)
        size, height = (832, 1248), 78
        render_face(bpy.data.scenes['Rear - components'], local, name, True, size, height)
        parts(front, local, vertices, indices, False)
    assert 0 < len(vertices) < 65536
    # One unit in board space is one millimetre. Texture rows start at the top.
    scale = (size[1] / (size[0] * height), -1 / height)
    payload = struct.pack('<14fI', *view, *scale, len(vertices))
    payload += b''.join(struct.pack('<hhhBBBB', *v) for v in vertices)
    payload += struct.pack(f'<{len(indices)}H', *indices)
    path = ASSETS / (name + '.mesh')
    path.write_bytes(gzip.compress(payload, compresslevel=9, mtime=0))
    print(f'{name}: {len(vertices)} vertices, {len(indices) // 3} triangles, {path.stat().st_size} bytes')


export('one')
export('token2')
export('lcd')
for screen in (DESIGN / 'screens').glob('display-*.png'):
    copyfile(screen, ASSETS / screen.name)
