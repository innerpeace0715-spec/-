// 오래된 브라우저·웹뷰는 이 앱의 화면(app.js)을 읽지 못한다. 그때 빈 화면 대신 까닭을 알린다.
// (이 파일은 옛 문법으로만 쓴다.)
window.addEventListener("error", function (e) {
  if (window.__app || !/SyntaxError/.test(String(e.message)) || document.getElementById("tooOld")) return;
  var d = document.createElement("div");
  d.id = "tooOld";
  d.style.cssText = "position:fixed;top:0;left:0;right:0;bottom:0;z-index:999;display:flex;align-items:center;justify-content:center;padding:32px;background:#eef1f7;color:#1d1d1f;font:16px/1.7 sans-serif;text-align:center;white-space:pre-line";
  d.textContent = "이 기기의 웹 화면 구성 요소가 오래되어 미리보기를 띄울 수 없습니다.\n" +
    (window.MiribogiAndroid ? "Play 스토어에서 ‘Android System WebView’와 ‘Chrome’을 업데이트한 뒤 다시 열어 주세요." : "브라우저를 최신 버전으로 업데이트한 뒤 다시 열어 주세요.");
  document.body.appendChild(d);
});
