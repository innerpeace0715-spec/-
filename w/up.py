"""시험용 서버(8123)와 화면 없는 크롬(9333)을 띄운다. 윈도우·맥·리눅스 공용. 이미 떠 있으면 그대로 둔다."""
import subprocess,sys,os,time,urllib.request
W=os.path.dirname(os.path.abspath(__file__));S=os.path.join(os.path.dirname(W),'f','site')
def ok(u):
    try:urllib.request.urlopen(u,timeout=2);return 1
    except Exception:return 0
kw=dict(stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,**({'creationflags':0x208} if os.name=='nt' else {'start_new_session':True}))
if not ok('http://127.0.0.1:8123/index.html'):subprocess.Popen([sys.executable,os.path.join(W,'serve.py'),S,'8123'],**kw)
if not ok('http://127.0.0.1:9333/json/version'):
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:exe=os.environ.get('CHROME') or p.chromium.executable_path
    subprocess.Popen([exe,'--headless=new','--no-sandbox','--remote-debugging-port=9333','--use-angle='+os.environ.get('ANGLE','swiftshader'),'--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--user-data-dir='+os.path.join(W,'prof'),'--window-size=1280,720','about:blank'],**kw)
time.sleep(3);print('서버',ok('http://127.0.0.1:8123/index.html'),'크롬',ok('http://127.0.0.1:9333/json/version'))
