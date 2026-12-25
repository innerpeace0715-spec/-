import json,urllib.request,time,sys
try: import websocket
except ImportError:
    import subprocess;subprocess.run([sys.executable,'-m','pip','install','-q','--break-system-packages','websocket-client']);import websocket
t=[x for x in json.load(urllib.request.urlopen('http://127.0.0.1:9333/json')) if x['type']=='page'][0]
w=websocket.create_connection(t['webSocketDebuggerUrl'],suppress_origin=True,max_size=None);i=0
def s(m,**p):
    global i;i+=1;w.send(json.dumps(dict(id=i,method=m,params=p)));return i
s('Debugger.enable');s('Debugger.pause');w.settimeout(20)
while 1:
    r=json.loads(w.recv())
    if r.get('method')=='Debugger.paused':
        for f in r['params']['callFrames'][:9]:print(f['functionName'],f['url'][-12:],f['location'].get('lineNumber'),f['location'].get('columnNumber'))
        f=r['params']['callFrames'][0]['callFrameId']
        for e in sys.argv[1:]:
            k=s('Debugger.evaluateOnCallFrame',callFrameId=f,expression=e,returnByValue=True)
            while 1:
                q=json.loads(w.recv())
                if q.get('id')==k:print(e,json.dumps(q.get('result',{}).get('result',{}).get('value'))[:400]);break
        s('Debugger.resume');break
