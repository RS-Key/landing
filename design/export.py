# SPDX-License-Identifier: AGPL-3.0-only
# Copyright (C) 2026 RS-Key contributors

"""Run with Blender 5.1. Export the parts that cast a silhouette during a turn."""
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


def paint(material):
    node = next((n for n in material.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if not node:
        return (26, 26, 28)
    color = node.inputs['Base Color'].default_value
    return tuple(round(245 * min(1, x) ** (1 / 2.2)) for x in color[:3])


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
            if mod.type == 'BEVEL':
                if max(obj.dimensions) < 5:
                    obj.modifiers.remove(mod)
                else:
                    mod.segments = 2 if max(obj.dimensions) > 10 else 1
        if obj.type == 'MESH' and len(obj.data.vertices) > 80:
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
        if (reverse and high > -0.98) or (high - low < 0.095 and not panel):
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
            finish = (151, 108, 57) if metal else color
            face = []
            for xyz, loop in zip(corners, triangle.loops):
                # The LCD uses the colour bytes for texture coordinates. Its fourth byte marks the panel.
                if panel:
                    u, v = mesh.uv_layers.active.data[loop].uv
                    finish = (round(255 * u), round(255 * (1 - v)), 0)
                face.append(vertices.setdefault((*xyz, *finish, 255 if panel else 0), len(vertices)))
            if len(set(face)) == 3:
                indices.extend(face)
        evaluated.to_mesh_clear()


def export(name):
    vertices, indices, views = {}, [], []

    def load(stem):
        bpy.ops.wm.open_mainfile(filepath=str(DESIGN / (stem + '.blend')), use_scripts=False)

    if name == 'one':
        for reverse in (False, True):
            load('board-back' if reverse else 'board-front')
            scene = bpy.context.scene
            local = (BACK if reverse else IDENTITY) @ bpy.data.objects['PCB'].rotation_euler.to_matrix().transposed().to_4x4()
            views.extend(camera(scene, local))
            parts(scene, local, vertices, indices, reverse)
    else:
        load('display-board')
        local = BACK @ Matrix.Translation((0, 0, 1.7))
        front = bpy.data.scenes['Front - approve']
        for view in (front, bpy.data.scenes['Rear - components']):
            views.extend(camera(view, local))
        parts(front, local, vertices, indices, False)
    assert 0 < len(vertices) < 65536
    payload = struct.pack('<24fI', *views, len(vertices))
    payload += b''.join(struct.pack('<hhhBBBB', *v) for v in vertices)
    payload += struct.pack(f'<{len(indices)}H', *indices)
    path = ASSETS / (name + '.mesh')
    path.write_bytes(gzip.compress(payload, compresslevel=9, mtime=0))
    print(f'{name}: {len(vertices)} vertices, {len(indices) // 3} triangles, {path.stat().st_size} bytes')


export('one')
export('lcd')
for screen in (DESIGN / 'screens').glob('display-*.png'):
    copyfile(screen, ASSETS / screen.name)
