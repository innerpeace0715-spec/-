# Shared-machine gate for Blender (bpy) jobs. Installed by the session owner; harmless if removed.
# When a script imports bpy: (1) mark this process as the first to be killed if the machine runs out
# of memory, so test browsers survive; (2) wait until there is room before starting.
import sys, os, time
_done = False
NEED = int(os.environ.get('BPY_GATE_NEED_MB', '4000'))   # free memory required to start
GAP = 20                                                  # seconds between two job starts
D = '/tmp/bpygate'
def _avail():
    try:
        for l in open('/proc/meminfo'):
            if l.startswith('MemAvailable'):
                return int(l.split()[1]) // 1024
    except Exception:
        pass
    return 99999
def _gate():
    global _done
    if _done or os.environ.get('BPY_GATE') == '0':
        return
    _done = True
    try:
        open('/proc/self/oom_score_adj', 'w').write('800')
    except Exception:
        pass
    try:
        import fcntl
        os.makedirs(D, exist_ok=True)
        lk = open(D + '/lock', 'a+')
        t0 = time.time(); told = 0
        while True:
            fcntl.flock(lk, fcntl.LOCK_EX)
            try:
                last = float(open(D + '/last').read() or 0)
            except Exception:
                last = 0
            a = _avail(); now = time.time()
            if a >= NEED and now - last >= GAP:
                open(D + '/last', 'w').write(str(now))
                fcntl.flock(lk, fcntl.LOCK_UN)
                break
            fcntl.flock(lk, fcntl.LOCK_UN)
            if now - told > 30:
                told = now
                sys.stderr.write('[bpy-gate] waiting to start: %d MB free, need %d MB (16 GB machine shared by several Blender jobs and test browsers; waited %ds). This is a queue, not an error.\n' % (a, NEED, now - t0)); sys.stderr.flush()
            time.sleep(4)
        lk.close()
        sys.stderr.write('[bpy-gate] shared 16 GB machine: keep this job under about 3 GB (tiles, lower subdivision, smaller textures). A job that grows too large is killed first (exit 137).\n'); sys.stderr.flush()
    except Exception:
        pass
class _F:
    def find_spec(self, name, path=None, target=None):
        if name == 'bpy':
            try:
                _gate()
            except Exception:
                pass
        return None
try:
    sys.meta_path.insert(0, _F())
except Exception:
    pass
