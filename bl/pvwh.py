import sys,json;from prev import *
from mathutils import Matrix,Vector
S=setup(1500,820,14);M=mats('#8a1f1c');R=json.load(open('out/wheels.json'))['g']
for k in range(11):
    x=(k%6-2.5)*2.3;z=1.05+(1-k//6)*2.3
    if f'wheel{k}' not in R:continue
    T=Matrix.Translation((x,0,z))@Matrix.Rotation(-math.pi/2+(.55 if k%2 else .25),4,'Z');add(R[f'wheel{k}'],M,T);add(R['cal_red'],M,T)
cam=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',cam);S.collection.objects.link(co);S.camera=co;p=Vector((0,-13,2.4));co.location=p;co.rotation_euler=(Vector((0,0,2.1))-p).to_track_quat('-Z','Y').to_euler();cam.angle=math.radians(58);S.render.filepath=sys.argv[1];bpy.ops.render.render(write_still=True)
