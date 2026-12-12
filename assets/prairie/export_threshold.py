"""Export the compact door and cat meshes from the saved Blender scene, without saving over the scene."""

from pathlib import Path
import struct

import bpy

root = Path(__file__).resolve().parent
if Path(bpy.data.filepath).resolve() != root / "threshold.blend":
    raise ValueError("Open threshold.blend before running this export.")

# The renderer rotates vertices around the hinge, so export the closed leaf.
pivot = bpy.data.objects["Pivot • swing on Z"]
pivot.rotation_euler.z = 0
graph = bpy.context.evaluated_depsgraph_get()
materials = ["Walnut", "End grain", "Brass", "Amber", "Cat", "Shadow"]
vertices, faces = [], []

for obj in bpy.context.scene.objects:
    if obj.type not in {"CURVE", "MESH"}:
        continue
    evaluated = obj.evaluated_get(graph)
    mesh = evaluated.to_mesh()
    mesh.calc_loop_triangles()
    first = len(vertices)
    material = materials.index(obj.data.materials[0].name)
    for v in mesh.vertices:
        point = evaluated.matrix_world @ v.co
        mm = [round(axis * 1000) for axis in point]
        vertices.append(struct.pack("<hhhBB", *mm, material, obj.parent == pivot))
    for tri in mesh.loop_triangles:
        faces.append(struct.pack("<3H", *(first + i for i in tri.vertices)))
    evaluated.to_mesh_clear()

if not vertices or not faces:
    raise ValueError("Empty geometry")

payload = struct.pack("<I", len(vertices)) + b"".join(vertices + faces)
(root.parents[1] / "public" / "prairie" / "threshold.bin").write_bytes(payload)
