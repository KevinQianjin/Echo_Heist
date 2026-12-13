"""Build the in-game mesh from the supplied nailong_colored.blend using bpy 5.2."""
import json
from pathlib import Path
import sys
import bpy
import numpy as np

bpy.ops.wm.open_mainfile(filepath=str(Path(sys.argv[-1]).resolve()), load_ui=False, use_scripts=False)
actor = next(o for o in bpy.context.scene.objects if o.type == "MESH")
bpy.context.view_layer.objects.active = actor
modifier = actor.modifiers.new("Game", "DECIMATE")
modifier.ratio = .09
bpy.ops.object.modifier_apply(modifier=modifier.name)
mesh = actor.data
mesh.calc_loop_triangles()
vertices = np.array([actor.matrix_world @ vertex.co for vertex in mesh.vertices])
vertices[:, :2] -= (vertices[:, :2].min(0) + vertices[:, :2].max(0)) / 2
vertices[:, 2] -= vertices[:, 2].min()
# Isolate the two arms below the shoulder line. Their silhouettes overlap the body.
links = [[] for _ in mesh.vertices]
for edge in mesh.edges:
    a, b = edge.vertices
    links[a].append(b)
    links[b].append(a)
arms = set()
frontier = [int(vertices[:, 0].argmin()), int(vertices[:, 0].argmax())]
while frontier:
    index = frontier.pop()
    if index in arms or vertices[index, 2] > 1.21:
        continue
    arms.add(index)
    frontier.extend(links[index])
assert 400 < len(arms) < 700

parts = []
for material in range(len(mesh.materials)):
    faces = [i for face in mesh.loop_triangles if face.material_index == material for i in face.vertices]
    indices = sorted(set(faces))
    lookup = {j: i for i, j in enumerate(indices)}
    # Blender +Y faces forward, three.js +Y is up. Keep the winding.
    points = vertices[indices][:, [0, 2, 1]] * [-1, 1, 1]
    parts.append(dict(points=np.rint(points * 10000).astype(int).flatten().tolist(),
                      faces=[lookup[i] for i in faces],
                      arms=[lookup[i] for i in indices if i in arms]))
out = Path(__file__).resolve().parents[1] / "dist" / "nailong-mesh.js"
out.write_text("// Adapted from WeDai's nailong_colored.blend for non-commercial study. Character rights remain with the rights holder.\n"
               "// https://github.com/bigdiu/naiwa-nailoong-blender-model\n"
               "globalThis.NailongMesh=" + json.dumps(parts, separators=(",", ":")) + ";\n")
print(len(vertices), "vertices,", len(mesh.loop_triangles), "triangles")
