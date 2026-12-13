from PIL import Image
import sys, os
src, dst = sys.argv[1], sys.argv[2]
im = Image.open(src).convert('RGB').resize((64,64), Image.BOX).convert('RGBA')
def faces(u,v,w,h,d):
    return [(u+d,v,w,d),(u+d+w,v,w,d),(u,v+d,2*(d+w),h)]
base = faces(0,0,8,8,8)+faces(16,16,8,12,4)+faces(40,16,4,12,4)+faces(32,48,4,12,4)+faces(0,16,4,12,4)+faces(16,48,4,12,4)
over = faces(32,0,8,8,8)+faces(16,32,8,12,4)+faces(40,32,4,12,4)+faces(48,48,4,12,4)+faces(0,32,4,12,4)+faces(0,48,4,12,4)
def inside(x,y,R): return any(a<=x<a+w and b<=y<b+h for a,b,w,h in R)
out = Image.new('RGBA',(64,64),(0,0,0,0))
for y in range(64):
    for x in range(64):
        r,g,b,a = im.getpixel((x,y))
        if inside(x,y,base): out.putpixel((x,y),(r,g,b,255))
        elif inside(x,y,over):
            if min(r,g,b) >= 240: continue
            out.putpixel((x,y),(r,g,b,255))
out.save(dst)
