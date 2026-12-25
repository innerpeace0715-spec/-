import sys;from PIL import Image
o=sys.argv[1];w=int(sys.argv[2]);I=[Image.open(f'/home/user/-/w/{a}.png').convert('RGB') for a in sys.argv[3:]];h=round(I[0].height*w/I[0].width);n=len(I);C=Image.new('RGB',(w*2,h*((n+1)//2)))
for i,a in enumerate(I):C.paste(a.resize((w,h),Image.LANCZOS),(w*(i%2),h*(i//2)))
C.save(f'/home/user/-/w/{o}.png')
