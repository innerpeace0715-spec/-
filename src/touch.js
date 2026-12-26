// 터치 화면(갤럭시 탭·터치 크롬북): 두 손가락으로 확대·축소, S펜은 그리고 고르고 손가락은 화면을 옮긴다.

/**
 * o: { viewer, S, setZoom(z, anchor), zoomable(): 확대할 것이 열려 있는가, cancel(): 하던 그리기·옮기기를 그만둔다 }
 * 돌려주는 것: { pen(): 이번에 펜을 쓴 적이 있는가, pinching(): 두 손가락으로 확대하는 중인가, frame(win): 문서 칸(iframe)에도 건다 }
 */
export function installTouch(o) {
  const { viewer, S } = o;
  // 펜이 화면 가까이만 와도 안다. 그때부터 그리기 도구에서 손가락·손바닥은 그리지 않고 화면만 옮긴다.
  let pen = false;
  const seen = (e) => { if (e.pointerType === "pen") pen = true; };
  for (const t of ["pointerdown", "pointermove"]) window.addEventListener(t, seen, { capture: true, passive: true });
  // 펜으로 끌 때는 브라우저가 화면을 옮기지 않게 한다(글자를 고르거나 표시를 옮긴다). 글자 칸·단추는 그대로 둔다.
  viewer.addEventListener("touchstart", (e) => {
    if (!S.pages.length || e.target.closest?.("textarea, input, button, a, [contenteditable]")) return;
    if ([...e.changedTouches].some((t) => t.touchType === "stylus")) e.preventDefault();
  }, { passive: false });

  let pinch = null;
  const two = (e) => { const [a, b] = e.touches; return { d: Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)), x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 }; };
  /** 한 곳(본문 또는 문서 칸)에 두 손가락 확대를 건다. zoom(z, 가운데 x, y), pan(dx, dy): 가운데가 움직인 만큼 옮긴다 */
  function watch(target, zoom, pan) {
    target.addEventListener("touchstart", (e) => {
      if (e.touches.length !== 2 || !o.zoomable()) return void (pinch = null);
      o.cancel();
      pinch = { ...two(e), z: S.zoom || 1, raf: 0, next: null };
      if (e.cancelable) e.preventDefault();
    }, { passive: false });
    target.addEventListener("touchmove", (e) => {
      if (!pinch || e.touches.length !== 2) return;
      const own = e.cancelable;   // 브라우저가 이미 화면을 옮기는 중이면(취소할 수 없으면) 옮기기는 맡기고 크기만 바꾼다
      if (own) e.preventDefault();
      pinch.next = two(e);
      pinch.raf ||= requestAnimationFrame(() => {
        const p = pinch; if (!p) return;
        p.raf = 0;
        const n = p.next;
        if (own) pan(p.x - n.x, p.y - n.y);
        p.x = n.x; p.y = n.y;
        zoom(p.z * n.d / p.d, n.x, n.y);
      });
    }, { passive: false });
    const end = (e) => { if (pinch && e.touches.length < 2) { cancelAnimationFrame(pinch.raf); pinch = null; } };
    target.addEventListener("touchend", end); target.addEventListener("touchcancel", end);
  }
  watch(viewer, (z, x, y) => o.setZoom(z, { x, y }), (dx, dy) => { viewer.scrollLeft += dx; viewer.scrollTop += dy; });
  return {
    pen: () => pen,
    pinching: () => !!pinch,
    frame: (win) => { if (win) watch(win, (z, x, y) => o.setZoom(z, { fx: x, fy: y }), (dx, dy) => win.scrollBy(dx, dy)); },
  };
}
