"""Build an editable armature and bake its skin weights for both game renderers.

Run rig_source.mjs first, then blender -b -t 2 --factory-startup --python-exit-code 1
-P tools/rig_nailong.py -- /tmp/rig /tmp/Dragon.blend dist/nailong-rig.js
"""
import sys
import json
from pathlib import Path
import bpy
from mathutils import Vector

source, dest, runtime = (Path(s).resolve() for s in sys.argv[sys.argv.index('--')+1:])
data = json.loads((source/'geometry.json').read_text())
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = 30
scene.frame_end = 60
arm = bpy.data.armatures.new("Echo Heist")
actor = bpy.data.objects.new("Nailong", arm)
scene.collection.objects.link(actor)
actor.show_in_front = True
arm.display_type = 'STICK'
bpy.context.view_layer.objects.active = actor
actor.select_set(True)

def point(co):
    x, y, z = co
    return (-x, z, y)

def bone(name, a, b, parent=None):
    o = arm.edit_bones.new(name)
    o.head, o.tail = point(a), point(b)
    if parent:
        o.parent = arm.edit_bones[parent]
    return o

bpy.ops.object.mode_set(mode='EDIT')
bone('Root', (0,0,0), (0,.19,0)).use_deform = False
bone('Pelvis', (0,.55,0), (0,.89,0), 'Root')
bone('Spine', (0,.89,0), (0,1.31,-.02), 'Pelvis')
bone('Neck', (0,1.31,-.02), (0,1.58,-.045), 'Spine')
bone('Head', (0,1.58,-.045), (0,1.88,.04), 'Neck')
bone('Hem', (0,1.38,0), (0,1.01,0), 'Spine')
bone('Bow', (0,1.34,.27), (0,1.22,.366), 'Spine')
for d, s in [(-1,'.R'), (1,'.L')]:
    shoulder = (.354*d,1.302,-.064)
    elbow, hand = (.415*d,1.04,-.04), (.40*d,.77,.063)
    hip, knee, heel = (.166*d,.628,0), (.2*d,.336,.025), (.213*d,.102,-.018)
    bone('Clavicle'+s,(0,1.31,-.02),shoulder,'Spine')
    bone('Upper'+s,shoulder,elbow,'Clavicle'+s)
    bone('Forearm'+s,elbow,hand,'Upper'+s)
    bone('Hand'+s,hand,(.398*d,.706,.088),'Forearm'+s)
    bone('Thigh'+s,hip,knee,'Pelvis')
    bone('Shin'+s,knee,heel,'Thigh'+s)
    bone('Foot'+s,heel,(.215*d,.05,.20),'Shin'+s)
bpy.ops.object.mode_set(mode='OBJECT')
outfits = {}
arms = set(data['arms'])
materials = {}
baked = {}
def curve(a,b,x):
    t = min(1,max(0,(x-a)/(b-a)))
    return t*t*(3-2*t)

def weights(binding, i, p):
    x,y,z = p
    s = '.R' if x < 0 else '.L'
    if binding == 'Jacket':
        hem = 1-curve(1.012,1.316,y)
        return {'Hem':hem,'Spine':1-hem}
    if binding.startswith('Upper') or binding.startswith('Forearm'):
        mix = curve(.971,1.118,y)
        return {'Upper'+s:mix,'Forearm'+s:1-mix}
    if binding != 'Skin':
        return {binding:1}
    if i in arms or (1.20 < y < 1.42 and abs(x) > .282):
        w = 1 if i in arms else curve(.282,.387,abs(x))*(1-curve(1.22,1.414,y))
        upper = curve(.905,1.14,y)
        wrist = 1-curve(.737,.84,y)
        return {'Spine':1-w,'Upper'+s:w*upper,'Forearm'+s:w*(1-upper-wrist),'Hand'+s:w*wrist}
    if y > 1.30:
        w = curve(1.30,1.61,y)
        return {'Head':w,'Neck':(1-w)*.55,'Spine':(1-w)*.45}
    if y < .72:
        w = (1-curve(.49,.719,y))*curve(.01,.08,abs(x))
        low = 1-curve(.14,.64,y)
        sole = 1-curve(.09,.225,y)
        return {'Pelvis':1-w,'Thigh'+s:w*(1-low),'Shin'+s:w*low*(1-sole),'Foot'+s:w*low*sole}
    w = curve(.72,1.13,y)
    return {'Pelvis':1-w,'Spine':w}

def material(part):
    key = part['map'] or tuple(part['color'])
    if key in materials:
        return materials[key]
    m = bpy.data.materials.new(str(key) if part['map'] else 'Textile')
    m.use_nodes = True
    bs = m.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Roughness'].default_value = .73
    bs.inputs['Base Color'].default_value = (*part['color'],1)
    m.diffuse_color = (*part['color'],1)
    if part['map']:
        tex = m.node_tree.nodes.new('ShaderNodeTexImage')
        tex.image = bpy.data.images.load(str(source/part['map']))
        tex.image.pack()
        tex.location = (-430,340)
        m.node_tree.links.new(tex.outputs['Color'],bs.inputs['Base Color'])
    materials[key] = m
    return m

for part in data['parts']:
    name, points, ix, outfit = (part[k] for k in ['name','points','indices','outfit'])
    if outfit not in outfits:
        c = outfits[outfit] = bpy.data.collections.new(outfit)
        scene.collection.children.link(c)
        c.hide_render = c.hide_viewport = outfit not in ('Dragon','nailong')
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(list(map(point,points)),[],[ix[i:i+3] for i in range(0,len(ix),3)])
    mesh.update()
    for f in mesh.polygons:
        f.use_smooth = True
    if part['uv']:
        layer = mesh.uv_layers.new()
        for loop in mesh.loops:
            j = loop.vertex_index*2
            layer.data[loop.index].uv = part['uv'][j:j+2]
    ob = bpy.data.objects.new(name,mesh)
    outfits[outfit].objects.link(ob)
    ob.parent = actor
    mesh.materials.append(material(part))
    groups = {}
    for i, p in enumerate(points):
        links = weights(part['binding'], i, p)
        assert abs(sum(links.values())-1)<1e-6
        for joint, weight in links.items():
            if weight < 1e-8:
                continue
            assert joint in arm.bones
            if joint not in groups:
                groups[joint] = ob.vertex_groups.new(name=joint)
            groups[joint].add([i],weight,'REPLACE')
    skin = ob.modifiers.new('Echo skin', 'ARMATURE')
    skin.object = actor
    # Extract from the actual Blender groups. Re-baking after a weight edit
    # keeps the runtime independent of the full DCC file.
    if name in ('Body','embroidered-jacket'):
        rows = []
        for v in mesh.vertices:
            row = {ob.vertex_groups[g.group].name.split('.')[0]:g.weight for g in v.groups}
            assert abs(sum(row.values())-1) < .00001
            def byte(*names):
                return round(255*sum(row.get(n,0) for n in names))
            if name == 'Body':
                rows.extend([byte('Head'), byte('Upper','Forearm','Hand'), byte('Forearm','Hand'),
                             byte('Thigh','Shin','Foot'),byte('Shin','Foot'),byte('Foot')])
            else:
                rows.append(byte('Hem'))
        assert name not in baked or baked[name] == rows
        baked[name] = rows
# A loop for inspecting the elbows, jacket, heel and neck in Blender.
for f,d in [(1,0),(8,1),(16,0),(23,-1),(31,0),(38,1),(46,0),(53,-1),(60,0)]:
    scene.frame_set(f)
    for key, mult in [('Thigh.L',.35),('Thigh.R',-.35),('Upper.L',-.43),('Upper.R',.43),
                      ('Shin.R',-.48),('Shin.L',.48),('Bow',.15),('Hem',.08),('Head',.08)]:
        b=actor.pose.bones[key]
        b.rotation_mode='XYZ'
        a=d*mult
        b.rotation_euler.x=min(0,a) if key.startswith('Shin') else a
        b.keyframe_insert(data_path='rotation_euler')
actor.animation_data.action.name = 'Stride inspection • 30 fps'
scene.frame_set(1)
for view in bpy.context.screen.areas:
    if view.type == 'VIEW_3D':
        region=view.spaces.active.region_3d
        region.view_location=(0,0,1.03)
        region.view_distance=3.5
        view.spaces.active.shading.color_type='TEXTURE'
runtime.write_text('// Blender export • tools/rig_nailong.py • head, arm, forearm, leg, shin, sole\n'
    +'globalThis.NailongRig='+json.dumps(dict(body=baked['Body'],hem=baked['embroidered-jacket']),
                                       separators=(',',':'))+';\n')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(dest),compress=True)
print(len(arm.bones),'bones,',len(data['parts']),'parts,',len(baked['Body'])//6,'weighted body vertices')
