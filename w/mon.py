import sys
from PIL import Image
o=sys.argv[1];w=int(sys.argv[2]);f=sys.argv[3:]
I=[Image.open(x+'.png').convert('RGB') for x in f];h=int(I[0].height*w/I[0].width);n=2 if len(I)>1 else 1
C=Image.new('RGB',(w*n,h*((len(I)+n-1)//n)))
for i,m in enumerate(I):C.paste(m.resize((w,h),Image.LANCZOS),((i%n)*w,(i//n)*h))
C.save(o+'.png')
