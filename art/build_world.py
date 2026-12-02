"""Rebuild the Little Lantern Pond models with Blender 5 in background mode."""
import bpy
import json
import math
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from scene_depth import placement, audit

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
    z,h,role = placement(name,z,h,d,t)
    place = (x,-z,h)
    if shape == "ball":
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, location=place)
    elif shape == "disc":
        bpy.ops.mesh.primitive_cylinder_add(vertices=32, location=place)
    else:
        bpy.ops.mesh.primitive_cube_add(location=place)
    o = bpy.context.object
    o.name = name
    o["surface_role"] = role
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
    bpy.context.view_layer.update()
    audit([o for o in bpy.context.scene.objects if o.type=="MESH"],Path(filename).stem)
    parts = list(bpy.context.scene.objects)
    book = [o for o in parts if o.get("shelf_book")]
    def batch(objects, name):
        bpy.ops.object.select_all(action="DESELECT")
        for o in objects: o.select_set(True)
        bpy.context.view_layer.objects.active = objects[0]
        bpy.ops.object.join()
        bpy.context.object.name = name
    batch([o for o in parts if not o.get("shelf_book")], "Scenery")
    if book: batch(book, "ShelfStorybook")
    bpy.ops.export_scene.gltf(filepath=str(OUT/filename),export_format="GLB",export_yup=True)

def curtain(x, side):
    # Open cotton panels gather towards the outer jamb, then flare below the tie.
    rows = [(2.20,.39,.43), (2.04,.34,.47), (1.85,.26,.53),
            (1.62,.12,.59), (1.56,.11,.59), (1.32,.22,.58), (1.05,.28,.57)]
    cols = 16
    verts, faces = [], []
    z, _, role = placement("gingham curtain",0,0,.08,1)
    for r,(h,width,offset) in enumerate(rows):
        for j in range(cols+1):
            u = j/cols
            pleat = math.cos(u*math.tau*3)
            verts.append((x+side*(offset+(u-.5)*width), -(z+.039*pleat*width/.39),
                          h-(.032*(1+pleat) if r==len(rows)-1 else 0)))
            if r and j:
                k = r*(cols+1)+j
                corners = (k-cols-2,k-cols-1,k,k-1)
                faces.append(corners[::-1] if side==1 else corners)
    mesh=bpy.data.meshes.new("gathered linen")
    mesh.from_pydata(verts,[],faces)
    obj=bpy.data.objects.new("gingham curtain",mesh)
    bpy.context.collection.objects.link(obj)
    obj["surface_role"]=role
    for color in ("rose","berry","cream"): mesh.materials.append(material(color))
    for face in mesh.polygons:
        row,col=divmod(face.index,cols)
        face.material_index=2 if row==len(rows)-2 and col%4==1 else int(col in (1,7,13))
        face.use_smooth=True
    part("curtain tie",x+side*.59,0,1.60,.17,.11,.075,"butter","ball")

def cottage():
    reset()
    # Moss, pebbles and daisies make the cutaway read as a little island.
    part("mossy foundation",0,0,-.39,11.4,8.1,.43,"leaf")
    for side in [-1,1]:
        for i in range(9):
            z=-3.4+i*.84
            part("border stone",side*5.45,z,-.19,.36,.49,.26,"grass","ball")
            if i%3==0: flower(side*5.43,z,-.05,"cream")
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
            if 3.0 < abs(x) < 4.82 and h < 1.35:
                motif=part("wallpaper sprig",x,-3.445,h,.085,.018,.15,"honey","ball")
                motif.rotation_euler.y=.44
    for x in [-2,2]:
        part("window frame",x,-3.38,1.5,1.35,.22,1.48,"wood")
        part("window glass",x,-3.23,1.5,1.12,.08,1.21,"aqua")
        part("mullion",x,-3.16,1.5,.09,.10,1.25,"cream")
        part("crossbar",x,-3.15,1.5,1.14,.10,.09,"cream")
        part("windowsill",x,-3.12,.83,1.52,.4,.12,"cream")
        part("curtain rod",x,0,2.23,1.68,.08,.065,"wood")
        for side in [-1,1]:
            curtain(x,side)
            part("rod finial",x+side*.86,0,2.23,.115,.10,.115,"butter","ball")
    part("mantel",0,-2.99,.98,1.73,.79,.22,"wood")
    part("stove",0,-3,.46,1.55,.8,.95,"rose")
    part("firebox",0,-2.58,.49,1.05,.13,.70,"dark")
    part("chimney",0,-3.31,1.75,.9,.31,1.65,"path")
    for i in range(4):
        part("chimney brick",(-1)**i*.22,-3.13,1.29+i*.27,.31,.065,.115,"honey")
    part("hearth slab",0,-2.57,.09,1.88,1,.18,"honey")
    for i in [-1,1]:
        log=part("hearth log",i*.16,-2.43,.236,.47,.13,.105,"wood","ball")
        log.rotation_euler.z=i*.29
    for i in range(4):
        if i==2:
            x=-4.42+i*.21
            pieces=[part("little storybook",x,-3.12,1.80,.12,.263,.417,"cream")]
            for side in (-1,1):
                pieces.append(part("little storybook",x+side*.071,-3.12,1.802,.018,.298,.434,"lavender"))
            pieces.append(part("little storybook",x,-2.977,1.802,.153,.031,.430,"lavender"))
            for height in (1.67,1.93):
                pieces.append(part("little storybook",x,-2.956,height,.113,.011,.022,"butter"))
            for piece in pieces: piece["shelf_book"]=True
            continue
        book=part("little storybook",-4.42+i*.21,-3.12,1.585+(.43+(i%2)*.12)/2,.16,.30,.43+(i%2)*.12,["leaf","rose","lavender","butter"][i])
        book.rotation_euler.y=.12 if i==3 else 0
    part("bookshelf",-4.04,-3.15,1.52,1.45,.47,.13,"wood")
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
    part("stool seat",3.95,-1.28,.41,.58,.53,.15,"honey","disc")
    for dx in [-.17,.17]:
        for dz in [-.13,.13]: part("stool foot",3.95+dx,-1.28+dz,.20,.09,.09,.4,"wood")
    pot(3.86,-2.3,.94)
    # An unfinished flight of three steps, approached from the rug side.
    for i in range(3):
        z=2.71-i*.40
        top=.25+i*.26
        part("stair block",-4.13,z,top/2,.99,.39,top,"wood")
        part("stair tread",-4.13,z,top+.035,1.07,.405,.07,"honey")
    part("stair upright",-4.62,1.82,.62,.11,.13,1.23,"rose")
    blueprint=part("stair blueprint",-4.04,1.91,.855,.52,.29,.035,"aqua")
    blueprint.rotation_euler.z=.13
    for i in range(3): part("door mat",4.25+i*.18,0,.03,.14,1.45,.06,"leaf")
    export_set("cottage.glb")

def fence_gate(gate):
    x,z = gate["anchor"]
    angle = math.radians(gate["angle"])
    def board(name, u, v, height, width, depth, thick, color, shape="box"):
        obj=part(name, x+u*math.cos(angle)-v*math.sin(angle),
                 z+u*math.sin(angle)+v*math.cos(angle),height,width,depth,thick,color,shape)
        obj.rotation_euler.z=-angle
        return obj
    for side in (-1,1):
        for u in (.68,1.38):
            board("fence post",side*u,0,.41,.15,.19,.82,"honey")
            board("post cap",side*u,0,.85,.19,.22,.09,"rose")
        for h in (.29,.57):
            board("fence rail",side*1.03,-.038,h,.58,.09,.095,"cream")
    for i in range(-2,3):
        h=.64+.10*(1-abs(i)/2)
        board("gate picket",i*.23,.016,h/2,.183,.096,h,"leaf")
        board("picket crown",i*.23,.016,h,.183,.096,.12,"leaf","ball")
    for h in (.22,.52):
        board("gate strap",0,.089,h,1.21,.055,.078,"mint")
    board("gate brace",0,.126,.38,1.09,.039,.075,"mint").rotation_euler.y=-.34
    board("gate latch",.51,.166,.59,.24,.065,.063,"butter")
    for h in (.23,.52):
        board("gate hinge",-.55,.15,h,.18,.042,.055,"dark")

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
    for x,z in [(-4.8,-3.1),(-.25,-3.4),(4.9,-3.2),(-4.9,3.2)]: tree(x,z,.89)
    for x,z in [(-3,.85),(-3.28,1.12),(-1,2.82),(3.9,2.1),(-.78,-2.65)]: flower(x,z,.16,"cream")
    # Low planting keeps the brook gate visible from the cottage path.
    for x,z in [(4.95,3.35),(5.18,3.55),(4.71,3.58)]: flower(x,z,.16,"rose")
    for gate in json.loads((ROOT/"src/game/pond-gates.json").read_text()).values(): fence_gate(gate)
    export_set("pond.glb")

if __name__=="__main__":
    if "--scenery-only" not in sys.argv:
        from build_dragon import build_dragon
        build_dragon()
    cottage()
    outdoors()
