"""Rebuild the Little Lantern Pond models with Blender 5 in background mode."""
import bpy
import math
import sys
from pathlib import Path
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public/game"
OUT.mkdir(exist_ok=True)
palette = dict(cream="fff0cf", honey="efb877", wood="af765c", dark="735362",
               rose="f39d9e", berry="c56380", mint="9ff0c1", leaf="6cb997",
               aqua="7fd9d4", teal="4a9eaa", butter="ffda83", lavender="c3aade",
               grass="a9d69f", path="f6d4a3", white="fff6dd")

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def material(name):
    mat = bpy.data.materials.get(name)
    if mat:
        return mat
    mat = bpy.data.materials.new(name)
    s = palette[name]
    rgb = [((int(s[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4)]
    mat.diffuse_color = (*rgb,1)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*rgb,1)
    shader.inputs["Roughness"].default_value = .89
    return mat

def part(name,x,z,h,w,d,t,color,shape="box"):
    place = (x,-z,h)
    if shape == "ball":
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, location=place)
    elif shape == "disc":
        bpy.ops.mesh.primitive_cylinder_add(vertices=32, location=place)
    else:
        bpy.ops.mesh.primitive_cube_add(location=place)
    o = bpy.context.object
    o.name = name
    o.dimensions = (w,d,t)
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    if shape == "box":
        mod=o.modifiers.new("soft edges","BEVEL")
        mod.width=min(.09,min(w,d,t)*.22)
        mod.segments=2
        bpy.ops.object.modifier_apply(modifier=mod.name)
        o.modifiers.new("flat faces","WEIGHTED_NORMAL")
    elif shape == "ball":
        for p in o.data.polygons: p.use_smooth=True
    o.data.materials.append(material(color))
    return o

def flower(x,z,h,color):
    for i in range(5):
        a=i*math.tau/5
        part("petal",x+.105*math.cos(a),z+.105*math.sin(a),h,.18,.18,.09,color,"ball")
    part("pollen",x,z,h+.045,.13,.13,.1,"butter","ball")

def pot(x,z,h):
    part("terracotta",x,z,h+.18,.54,.54,.36,"rose","disc")
    for i in range(5):
        a=i*math.tau/5
        part("leaf",x+.14*math.cos(a),z+.14*math.sin(a),h+.42,.34,.24,.48,"leaf","ball")

def tree(x,z,r):
    part("trunk",x,z,.55,.45,.45,1.2,"wood","disc")
    for dx,dz,h,s in [(0,0,1.8,1),(-.46,.05,1.55,.78),(.45,.12,1.5,.72)]:
        part("crown",x+dx*r,z+dz*r,h*r,1.85*s*r,1.65*s*r,1.7*s*r,"leaf" if dx<0 else "grass","ball")

def export_set(filename):
    # Batch static scenery by material to keep mobile draw calls low.
    bpy.ops.object.select_all(action="SELECT")
    bpy.context.view_layer.objects.active = bpy.context.selected_objects[0]
    bpy.ops.object.join()
    bpy.ops.export_scene.gltf(filepath=str(OUT/filename),export_format="GLB",export_yup=True)

def cottage():
    reset()
    # Moss, pebbles and daisies make the cutaway read as a little island.
    part("mossy foundation",0,0,-.39,11.4,8.1,.43,"leaf")
    for side in [-1,1]:
        for i in range(9):
            z=-3.4+i*.84
            part("border stone",side*5.45,z,-.19,.36,.49,.26,"grass","ball")
            if i%3==0: flower(side*5.43,z,-.05,"cream")
    tree(-5.65,-3.23,.86)
    tree(5.65,-3.53,.95)
    part("floating floor",0,0,-.26,10.6,7.5,.53,"wood")
    for i in range(12):
        part("floorboard",0,-3.32+i*.60,-.045,10.35,.585,.11,"honey" if i%3 else "path")
    part("wallpaper",0,-3.6,1.2,10.5,.25,2.65,"cream")
    part("skirting",0,-3.4,.18,10.48,.14,.32,"wood")
    for x in [-5,-2.8,2.8,5]: part("timber",x,-3.42,1.2,.18,.18,2.6,"honey")
    part("crown rail",0,-3.59,2.53,10.6,.4,.22,"rose")
    for i in range(23):
        x=-4.74+i*.43
        for h in [.55,1.05,1.55,2.05]:
            if abs(x)>2.8 or abs(x)<1:
                motif=part("wallpaper sprig",x,-3.445,h,.085,.018,.15,"honey","ball")
                motif.rotation_euler.y=.44
    for x in [-2,2]:
        part("window frame",x,-3.38,1.5,1.35,.22,1.48,"wood")
        part("window glass",x,-3.23,1.5,1.12,.08,1.21,"aqua")
        part("mullion",x,-3.16,1.5,.09,.10,1.25,"cream")
        part("crossbar",x,-3.15,1.5,1.14,.10,.09,"cream")
        part("windowsill",x,-3.12,.83,1.52,.4,.12,"cream")
        for side in [-1,1]:
            curtain=part("gingham curtain",x+side*.52,-3.06,1.88,.29,.13,.71,"rose")
            curtain.rotation_euler.y=side*.16
            part("curtain tie",x+side*.55,-2.97,1.63,.27,.10,.09,"butter")
        pot(x+.28,-3.0,.91)
    part("mantel",0,-2.99,.98,1.73,.79,.22,"wood")
    part("stove",0,-3,.46,1.55,.8,.95,"rose")
    part("firebox",0,-2.58,.49,1.05,.13,.70,"dark")
    part("chimney",0,-3.31,1.75,.9,.31,1.65,"path")
    for i in range(4):
        part("chimney brick",(-1)**i*.22,-3.13,1.29+i*.27,.31,.065,.115,"honey")
    part("hearth slab",0,-2.57,.09,1.88,1,.18,"honey")
    for i in range(3): part("fire",(i-1)*.22,-2.46,.36,.32,.19,.39+i%2*.24,"butter","ball")
    for i in range(4):
        book=part("little storybook",-4.42+i*.21,-3.12,1.82,.16,.30,.43+(i%2)*.12,["leaf","rose","lavender","butter"][i])
        book.rotation_euler.y=.12 if i==3 else 0
    part("bookshelf",-4.04,-3.15,1.52,1.45,.47,.13,"wood")
    for i in range(8):
        x=-3.9+i*1.09
        part("bunting cord",x,-3.1,2.37,.99,.045,.045,"wood")
        flag=part("fabric pennant",x,-3.08,2.24,.24,.06,.24,["rose","mint","butter"][i%3])
        flag.rotation_euler.y=math.pi/4
    for x in [-4.85,4.85]:
        for z in [-2.5,2.4]: part("side rail",x,z,.32,.22,2.0,.64,"cream")
    part("woven rug",-.5,0,.03,5.0,3.45,.065,"berry","disc")
    part("rug border",-.5,0,.075,4.8,3.26,.05,"rose","disc")
    part("rug heart",-.5,0,.106,4.45,2.94,.035,"cream","disc")
    for i in range(28):
        a=i*math.tau/28
        stitch=part("rug stitching",-.5+2.18*math.cos(a),1.42*math.sin(a),.135,.12,.045,.02,"honey","ball")
        stitch.rotation_euler.z=-a-math.pi/2
    for i in range(6):
        a=i*math.tau/6
        petal=part("woven petal",-.5+.39*math.cos(a),.39*math.sin(a),.138,.57,.29,.018,"rose","ball")
        petal.rotation_euler.z=-a
    part("woven flower center",-.5,0,.15,.33,.33,.02,"butter","disc")
    for x in [-3.98,-2.75]:
        for z in [-1.3,.3]: part("bed foot",x,z,.22,.18,.18,.42,"wood")
    part("bedstead",-3.35,-.5,.40,1.85,2.25,.32,"wood")
    part("quilt",-3.35,-.50,.60,1.8,2.16,.28,"lavender")
    for i in range(3):
        for j in range(3):
            if (i+j)%2==0: part("quilt patches",-3.90+.53*i,-.82+.53*j,.747,.50,.50,.025,"white")
    part("pillow",-3.35,-1.22,.77,1.35,.65,.24,"cream","ball")
    for x in [2.65,3.85]:
        for z in [-2.5,-1.8]: part("bench foot",x,z,.38,.16,.16,.76,"wood")
    part("workbench",3.25,-2.15,.84,1.85,1.12,.22,"honey")
    part("book",3.22,-2.2,1.01,.61,.46,.14,"berry")
    part("book pages",3.22,-2.22,1.035,.56,.46,.065,"cream")
    for i in range(3):
        part("twine spool",2.66+i*.15,-1.92,.99,.12,.12,.19,["mint","butter","rose"][i],"disc")
    part("stool seat",3.05,-1.28,.41,.58,.53,.15,"honey","disc")
    for dx in [-.17,.17]:
        for dz in [-.13,.13]: part("stool foot",3.05+dx,-1.28+dz,.20,.09,.09,.4,"wood")
    pot(3.86,-2.3,.94)
    pot(-4.40,2.0,0)
    for i in range(3): part("door mat",4.25+i*.18,0,.03,.14,1.45,.06,"leaf")
    export_set("cottage.glb")

def outdoors():
    reset()
    part("meadow",0,0,-.27,11.8,8.5,.54,"grass")
    for i in range(7):
        part("stepping stone",-4.3+i*1.04,.45+math.sin(i*.9)*.3,.025,.95,.71,.07,"path","ball")
    part("pond rim",2.7,-1.28,.055,4.15,3.05,.13,"mint","disc")
    part("water",2.7,-1.28,.125,3.89,2.84,.08,"aqua","disc")
    for x,z in [(2.25,-2),(3.66,-1.8),(3.8,-.85)]:
        part("lily",x,z,.21,.62,.49,.07,"leaf","disc")
        flower(x+.08,z,.31,"rose")
    part("garden bed",-2.4,-2,.11,2.35,1.38,.24,"honey")
    part("soil",-2.4,-2,.245,2.12,1.15,.11,"wood")
    for x in [-2.99,-2.40,-1.81]: part("furrow",x,-2,.31,.17,.82,.06,"dark")
    for i in range(8):
        x=.75+i*.20
        part("reed",x,2.45+.16*math.sin(i),.45,.055,.055,.85,"leaf","disc")
        part("reed tip",x,2.45+.16*math.sin(i),.88,.12,.12,.28,"wood","ball")
    for x,z in [(-4.8,-3.1),(-.25,-3.4),(4.9,-3.2),(-4.9,3.2),(4.9,3.3)]: tree(x,z,.89)
    for x,z in [(-3,.85),(-3.28,1.12),(-1,2.82),(3.9,2.1),(-.78,-2.65)]: flower(x,z,.16,"cream")
    export_set("pond.glb")

def dragon():
    reset()
    bpy.ops.import_scene.gltf(filepath=str(ROOT/"public/models/dragon-pet.glb"))
    rig=next(o for o in bpy.data.objects if o.type=="ARMATURE")
    anim=rig.animation_data
    walk=anim.action or next(iter(bpy.data.actions))
    walk.name="walk"
    for tr in list(anim.nla_tracks): anim.nla_tracks.remove(tr)
    def push(action,name):
        anim.action=None
        tr=anim.nla_tracks.new()
        tr.name=name
        tr.strips.new(name,1,action)
        tr.mute=True
    push(walk,"walk")
    sleep={"tail":(5,0,40),"tailstart":(0,0,48),"tail1":(0,0,45),"tail2":(0,0,32),
           "head":(38,8,-33),"chest":(25,0,-19),"frontleg0":(-24,0,0),"R_frontleg0":(-24,0,0),
           "backleg0":(-19,0,0),"R_backleg0":(-19,0,0)}
    for name,keys in [("sleep",[(1,sleep),(25,{**sleep,"chest":(28,0,-19)}),(49,sleep)]),
                      ("wake",[(1,sleep),(13,{"head":(-16,0,2),"chest":(-7,0,0)}),(26,{})]),
                      ("nuzzle",[(1,{}),(10,{"head":(20,0,9),"tail":(0,0,-19)}),(22,{})])]:
        anim.action=bpy.data.actions.new(name)
        for frame,pose in keys:
            for bone in rig.pose.bones:
                bone.rotation_mode="XYZ"
                bone.rotation_euler=tuple(math.radians(a) for a in pose.get(bone.name,(0,0,0)))
                bone.keyframe_insert("rotation_euler",frame=frame)
        push(anim.action,name)
    for tr in anim.nla_tracks: tr.mute=False
    bpy.ops.export_scene.gltf(filepath=str(OUT/"dragon.glb"),export_format="GLB",export_animation_mode="NLA_TRACKS")
    # Render the actual model as an art reference using its evaluated bounds.
    for tr in anim.nla_tracks: tr.mute=tr.name!="sleep"
    bpy.context.scene.frame_set(1)
    mesh=next(o for o in bpy.data.objects if o.type=="MESH")
    ev=mesh.evaluated_get(bpy.context.evaluated_depsgraph_get())
    pts=[ev.matrix_world@Vector(v) for v in ev.bound_box]
    center=sum(pts,Vector())/8
    size=max(max(p[i] for p in pts)-min(p[i] for p in pts) for i in range(3))
    bpy.ops.object.camera_add(location=center+Vector((1.3,-2.3,1.9))*size)
    cam=bpy.context.object
    cam.rotation_euler=(center-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.type="ORTHO"
    cam.data.ortho_scale=size*1.55
    cam.data.clip_start=size*.001
    scene=bpy.context.scene
    scene.camera=cam
    scene.world=bpy.data.worlds.new("cream studio")
    scene.world.color=(.65,.65,.65)
    scene.render.engine="CYCLES"
    scene.cycles.samples=4
    scene.render.resolution_x=512
    scene.render.resolution_y=512
    scene.render.resolution_percentage=100
    scene.render.filepath=str(ROOT/"art/dragon-reference.png")
    bpy.ops.render.render(write_still=True)

if __name__=="__main__":
    dragon()
    cottage()
    outdoors()

