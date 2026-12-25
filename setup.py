#!/usr/bin/env python3
"""처음 한 번 실행한다. 스크립트에 박힌 작업 폴더 경로를 지금 폴더로 바꾼다. 폴더를 옮기면 다시 실행한다.
   python3 setup.py          경로 맞추기
   python3 setup.py fetch    사람 모델과 실제 동작 기록 원본 받기 (npm, git 필요, 약 700MB)"""
import os,sys,glob,subprocess,shutil
R=os.path.dirname(os.path.abspath(__file__)).replace('\\','/');K=R+'/.root';old=open(K,encoding='utf8').read().strip() if os.path.exists(K) else '/home/claude';n=0
if old!=R:
    for e in('js','py','sh'):
        for f in glob.glob(R+f'/*/**/*.{e}',recursive=True):
            if 'node_modules' in f or '/ext/' in f or '/cmu/' in f or f.endswith('/site/app.js') or f.endswith('/pub/app.js') or f.endswith('/f/f.js'):continue
            s=open(f,encoding='utf8',newline='').read()
            if old in s:open(f,'w',encoding='utf8',newline='').write(s.replace(old,R));n+=1
    open(K,'w',encoding='utf8').write(R)
print('작업 폴더',R,'고친 파일',n)
if os.path.exists(R+'/bl/out.zip') and not os.path.isdir(R+'/bl/out'):
    import zipfile;zipfile.ZipFile(R+'/bl/out.zip').extractall(R+'/bl');print('차 모형 원본 풀기 끝')
if 'fetch' in sys.argv:
    sh=os.name=='nt';d=R+'/ext/ara3d-data-1.4.0'
    if not os.path.isdir(d+'/package'):
        os.makedirs(d,exist_ok=True);subprocess.check_call(['npm','pack','ara3d-data@1.4.0'],cwd=d,shell=sh);t=glob.glob(d+'/*.tgz')[0];import tarfile;tarfile.open(t).extractall(d,filter='data');os.remove(t)
    c=R+'/cmu'
    if not os.path.isdir(c+'/data'):
        if not os.path.isdir(c):subprocess.check_call(['git','clone','--filter=blob:none','--no-checkout','https://github.com/una-dinosauria/cmu-mocap',c])
        L=''.join('/'+l.strip()+'\n' for l in open(R+'/hum/mocap_list.txt') if l.strip())+'/*.txt\n'
        subprocess.run(['git','sparse-checkout','set','--no-cone','--stdin'],cwd=c,input=L.encode(),check=True);subprocess.check_call(['git','checkout'],cwd=c)
    print('받기 끝')
