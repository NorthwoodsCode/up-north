# Ran under Blender 4.3 in OLD to produce art/sculpt.json.gz; Blender is not on this machine, so the JSON is carried, not regenerated.
"""Blender 4.3 in background mode. Coordinates are local to the runtime joints."""
import bpy, bmesh, gzip, json, math, sys
from mathutils import Vector
from pathlib import Path
from math import sin, cos, pi

root = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0

def project():
    # Preserve the four animation clips as NLA tracks. A bone copies each
    # rigid pivot, so editors can attach extra geometry to the skeleton.
    bpy.context.scene.render.fps = 30
    bpy.ops.import_scene.gltf(filepath=str(root/'art/timber.glb'))
    pivots = [o for o in bpy.context.scene.objects if o.type == 'EMPTY']
    arm = bpy.data.armatures.new("Timber")
    rig = bpy.data.objects.new("Timber skeleton", arm)
    bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    for pivot in pivots:
        bone = arm.edit_bones.new(pivot.name)
        bone.head = pivot.matrix_world.translation
        bone.tail = pivot.matrix_world @ Vector((.09,0,0))
    for pivot in pivots:
        if pivot.parent in pivots:
            arm.edit_bones[pivot.name].parent = arm.edit_bones[pivot.parent.name]
    bpy.ops.object.mode_set(mode='POSE')
    for p in pivots:
        constraint = rig.pose.bones[p.name].constraints.new('COPY_TRANSFORMS')
        constraint.target = p
    bpy.ops.object.mode_set(mode='OBJECT')
    # The armature drives the original rigid meshes through bone parenting.
    bpy.context.view_layer.update()
    for o in list(bpy.context.scene.objects):
        if o.type == 'MESH' and o.parent in pivots:
            p = o.parent
            m = o.matrix_world.copy()
            o.parent, o.parent_type, o.parent_bone = rig, 'BONE', p.name
            o.matrix_world = m
    bpy.context.scene.frame_end = 258
    bpy.ops.object.select_all(action='DESELECT')
    bpy.ops.wm.save_as_mainfile(filepath=str(root/'art/timber.blend'), compress=True)

parts = {}
def loft(joint, rings, tint, n=10, upright=False, sharp=False):
    # Five parameters per section: along-axis coordinate, two offsets and
    # two radii. A flattened underside and raised keel form a folded plate.
    points, faces = [], []
    for k,(x,y,z,h,w) in enumerate(rings):
        for i in range(n):
            a = i*2*pi/n
            height=cos(a)
            if sharp:
                height = 1.45 if i==0 else height*(.32 if height<0 else .83)
            vx,vy,vz=x,y+h*height,z+w*sin(a)
            points.append((vy,-vx,vz) if upright else (vx,vy,vz))
            if k:
                left,right=k*n+i,k*n+(i+1)%n
                faces.append((left-n,right-n,right,left))
    faces += [list(reversed(range(n))),list(range(len(points)-n,len(points)))]
    surface(joint,points,faces,tint)

def surface(joint,points,faces,tint):
    mesh=bpy.data.meshes.new(joint)
    mesh.from_pydata(points,[],faces)
    mesh.update()
    obj=bpy.data.objects.new(joint,mesh)
    bpy.context.collection.objects.link(obj)
    mod=obj.modifiers.new('Milled radius','SUBSURF')
    mod.levels=1
    mod.render_levels=1
    parts.setdefault(joint,[]).append((obj,tint))

def mantle(k,tint):
    # A thin curved shell with a pointed trailing edge and swept cutouts.
    # Paired inner and outer skins keep the part closed when lifted.
    width=(.279,.355,.318,.287,.319,.361,.417,.417)[k]
    slices=20
    sections=(0,.043,.17,.42,.73,.95,1)
    verts,faces=[],[]
    row=slices+1
    for skin in (0,1):
        for j,u in enumerate(sections):
            for i in range(row):
                a=(2*i/slices-1)*1.97
                wing=abs(a)/1.97
                x=.154-.486*u+.086*wing-.103*(1-wing)**3*u
                x+=.059*math.sin(wing*pi*2)*u
                radius=1-.082*skin+.081*math.sin(u*pi)-.195*u**5
                y=.041+.274*radius*cos(a)+.059*u*math.cos(a*.77)
                z=width*radius*sin(a)
                verts.append((x,y,z))
                if i and j:
                    n=len(verts)-1
                    f=(n-row-1,n-1,n,n-row)
                    faces.append(f if not skin else f[::-1])
    back=row*len(sections)
    boundary=list(range(row))+list(range(2*row-1,back,row))
    boundary+=list(range(back-2,back-row-1,-1))+list(range(back-2*row,0,-row))
    for a,b in zip(boundary,boundary[1:]+boundary[:1]):
        faces.append((a,b,b+back,a+back))
    surface('Vertebra '+str(k),verts,faces,tint)

def sculpt():
    dark,graphite,steel,bright=0x19232e,0x384555,0x55687c,0x96aabe
    # Domed nasal bridge, broad muzzle and lower jaw.
    loft('Skull',[(-.21,.19,0,.19,.254),(.04,.185,0,.242,.298),
          (.22,.166,0,.163,.208),(.36,.066,0,.116,.183),
          (.55,-.039,0,.177,.188),(.704,-.082,0,.144,.158),
          (.754,-.083,0,.12,.134)],graphite,16)
    loft('Skull',[(.684,-.08,0,.1,.135),(.74,-.058,0,.112,.17),
          (.811,-.045,0,.109,.176),(.854,-.049,0,.098,.145),
          (.884,-.058,0,.054,.093)],0x16191d,20)
    loft('Mandible',[(.062,-.085,0,.113,.21),(.27,-.112,0,.115,.196),
          (.47,-.085,0,.11,.173),(.69,-.065,0,.095,.14),
          (.778,-.047,0,.052,.123)],graphite,12)
    # Swept scapular shields and haunches. The arcs leave a circular
    # recess for the exposed rotor on each shoulder.
    for s in (-1,1):
        # Layered cheek and bridge shields taper into a dark rubber nose.
        # Leave a recess for the independent iris and the under-eye seal.
        loft('Skull',[(x,y,s*z,h,w) for x,y,z,h,w in [
            (.055,-.096,.377,.013,.008),(.162,-.095,.347,.056,.035),
            (.332,-.079,.237,.105,.058),(.496,-.076,.182,.134,.051),
            (.661,-.086,.154,.094,.045),(.755,-.083,.147,.064,.018),
            (.795,-.094,.132,.029,.011)]],graphite,16)
        loft('Skull',[(x,y,s*z,h,w) for x,y,z,h,w in [
            (.167,.045,.362,.006,.009),(.247,.011,.349,.029,.023),
            (.317,-.004,.273,.033,.035),(.41,.021,.206,.04,.04),
            (.614,.021,.134,.034,.032),(.724,.008,.109,.012,.007)]],steel,10,sharp=True)
        loft('Skull',[(x,y,s*z,h,w) for x,y,z,h,w in [
            (-.25,.333,.463,.003,.003),(-.082,.271,.453,.072,.054),
            (.114,.191,.422,.074,.063),(.221,.154,.379,.062,.061),
            (.317,.112,.302,.052,.045),(.413,.091,.228,.032,.012)]],
            graphite,12,sharp=True)
        loft('Mandible',[(x,y,s*z,h,w) for x,y,z,h,w in [
            (.042,-.022,.204,.045,.012),(.23,-.056,.195,.099,.041),
            (.453,-.053,.177,.092,.043),(.629,-.031,.141,.075,.035),
            (.738,-.024,.115,.05,.022)]],dark,12)
        for k in range(5):
            t=k/4
            loft('Skull',[(x,y-.075*k,s*z,h,w) for x,y,z,h,w in [
                (-.52+.18*t,.27-.31*t,.477,.004,.004),
                (-.32,.31-.23*t,.456,.061,.047),
                (-.08,.247-.123*t,.411,.099,.085),
                (.13,.155-.042*t,.338,.081,.068),(.205,.135,.287,.017,.029)]],
                [steel,graphite,steel,graphite,dark][k],8,sharp=True)
        # Curved triangular ear shell, thick along the outer edge.
        loft('Pinna '+str(s),[(a,x,s*z,h,w) for a,x,z,h,w in [
            (-.562,-.063,.114,.007,.005),(-.486,-.047,.106,.033,.043),
            (-.33,-.019,.072,.061,.102),(-.177,.004,.045,.081,.149),
            (-.01,.01,.012,.077,.165),(.067,-.025,.01,.041,.137)]],graphite,12,True)
        for front in (True,False):
            base=('Fore' if front else 'Hind')+str(s)+' '
            width=.218 if front else .275
            loft(base+'motor',[(-.154,0,.02*s,.149,.088),(.047,0,0,width,.136),
                 (.25,.013,.025*s,width*1.07,.18),(.38,.031,.031*s,width,.159),
                 (.54,-.012,.01*s,.14,.142),(.65,-.043,0,.103,.10)],
                 graphite,14,True)
            for k in range(3):
                x=-.16+k*.126
                loft(base+'motor',[(.168,x,.12*s,.076,.037),(.246,x+.047,.166*s,.11,.063),
                     (.35,x+.068,.194*s,.119,.056),(.45,x+.05,.183*s,.082,.051),
                     (.593,x-.076,.128*s,.039,.017),(.653,x-.14,.111*s,.005,.005)],
                     [graphite,steel,graphite][k],8,True,True)
            loft(base+'knee',[(.025,0,-.026*s,.094,.108),(.12,-.017,-.041*s,.137,.099),
                 (.28,-.01,-.045*s,.109,.085),(.41,0,-.025*s,.082,.064),(.58,0,0,.062,.061)],
                 graphite,10,True)
            loft(base+'ankle',[(.036,0,0,.095,.075),(.097,0,.018*s,.115,.108),
                 (.193,.035,.035*s,.119,.082),(.297,.073,.018*s,.084,.087)],steel,10,True)
            for toe in (-1,0,1):
                z=toe*.106
                loft(base+'paw',[(.014,.026,z*.56,.058,.061),(.09,.023,z*.89,.106,.072),
                     (.20,.003,z,.11,.064),(.27,-.012,z,.084,.056),(.292,-.021,z,.046,.045)],graphite,8)
                loft(base+'paw',[(.223,-.012,z,.04,.028),(.266,.013,z,.047,.036),
                     (.328,.002,z,.035,.026),(.36,-.046,z,.024,.019),
                     (.367,-.106,z,.003,.003)],bright,8)
        for k in range(4):
            x=.04+.205*k
            loft('Cervical pivot',[(x-.62,.18+.49*x,.57*s,.007,.006),
                (x-.45,.305+.49*x,.53*s,.085,.074),
                (x-.22,.35+.49*x,.405*s,.154,.12),
                (x,.278+.49*x,.24*s,.154,.138),(x+.128,.22+.49*x,.208*s,.082,.073)],
                steel if k%2 else graphite,10,sharp=True)
        # Overlapping curved flanks continue the spine into the pelvis.
        loft('Thorax',[(x,y,z*s,h,w) for x,y,z,h,w in [
            (-1.304,.107,.09,.046,.061),(-1.197,.112,.183,.219,.128),
            (-1.016,.13,.216,.322,.174),(-.799,.147,.247,.324,.137),
            (-.586,.09,.23,.259,.101),(-.398,.06,.196,.161,.051)]],graphite,14)
        for front in (True,False):
            joint=('Fore' if front else 'Hind')+str(s)+' motor'
            # The bellies of the muscles sit inside the visible circular hub.
            loft(joint,[(-.39,-.098,-.041*s,.059,.057),
                (-.256,-.072,-.058*s,.219,.152),(-.045,-.02,-.081*s,.356,.238),
                (.166,-.026,-.064*s,.321,.22),(.407,-.029,-.021*s,.221,.149),
                (.556,.008,-.016*s,.077,.055)],steel if front else graphite,16,True)
    for k in range(8):
        mantle(k,graphite if k%3 else steel)
    for k in range(7):
        r=(.16,.166,.18,.19,.154,.105,.049)[k]
        loft('Tail '+str(k),[(-.412,.041,0,r*.59,r*.52),(-.235,.023,0,r*1.28,r*1.12),
             (-.11,0,0,r*1.3,r*1.22),(.02,0,0,r*.99,r*.92)],graphite,10)
    bpy.context.view_layer.update()
    graph=bpy.context.evaluated_depsgraph_get()
    data={}
    for joint,items in parts.items():
        pos,norm,col,idx=[],[],[],[]
        for obj,tint in items:
            m=obj.evaluated_get(graph).data
            m.calc_loop_triangles()
            start=len(pos)//3
            for vert in m.vertices:
                pos.extend(round(v,6) for v in vert.co)
                norm.extend(round(v,6) for v in vert.normal)
                col.append(tint)
            for tri in m.loop_triangles:
                idx.extend(start+v for v in tri.vertices)
        data[joint]=[pos,norm,col,idx]
    packed=json.dumps(data,separators=(',',':')).encode()
    (root/'art/sculpt.json.gz').write_bytes(gzip.compress(packed,mtime=0))
    print('Sculpted',len(parts),'groups',sum(len(a[3])//3 for a in data.values()),'triangles')

if '--project' in sys.argv:
    project()
else:
    sculpt()
