/* 이 파일은 고치지 않아도 됩니다.
   - 사진 파일이 없으면 회색 안내 상자가 보이게 합니다.
   - 문의 버튼에 config.js 의 주소를 연결합니다.
   - "문의 문구 복사" 버튼을 동작시킵니다. */
(function () {
  // 1) 사진이 없으면 <img>를 숨겨서 회색 안내 상자가 보이게
  document.querySelectorAll(".photo img").forEach(function (img) {
    function hide() { img.style.display = "none"; }
    if (img.complete && img.naturalWidth === 0) hide();
    img.addEventListener("error", hide);
  });

  // 2) 문의 버튼 연결
  //    오픈채팅 주소가 있으면 → 카카오톡 버튼
  //    없으면 → 카카오톡 표시를 숨기고 삼삼엠투 페이지로 연결
  var cfg = window.SITE_CONFIG || {};
  var url = (cfg.kakaoOpenChatUrl || "").trim();
  var fallback = (cfg.bookingUrl || "").trim();
  document.documentElement.classList.add(url ? "has-kakao" : "no-kakao");
  document.querySelectorAll("[data-kakao]").forEach(function (btn) {
    if (!url) {
      btn.classList.remove("btn-kakao");
      btn.classList.add("btn-primary");
      var icon = btn.querySelector("svg");
      if (icon) icon.remove();
      var label = btn.querySelector(".label");
      if (label && label.dataset.alt) label.textContent = label.dataset.alt;
    }
    btn.setAttribute("href", url || fallback || "#");
    btn.setAttribute("target", "_blank");
    btn.setAttribute("rel", "noopener");
  });

  // 3) 문의 문구 복사
  var toast = document.querySelector(".toast");
  function showToast(msg) {
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add("show");
    setTimeout(function () { toast.classList.remove("show"); }, 1800);
  }
  document.querySelectorAll("[data-copy]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var target = document.querySelector(btn.getAttribute("data-copy"));
      if (!target) return;
      var text = target.innerText;
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(function () {
          showToast("문의 문구를 복사했어요. 채팅창에 붙여 넣어 주세요!");
        });
      } else {
        var ta = document.createElement("textarea");
        ta.value = text; document.body.appendChild(ta); ta.select();
        try { document.execCommand("copy"); showToast("문의 문구를 복사했어요. 채팅창에 붙여 넣어 주세요!"); }
        catch (e) { showToast("복사가 안 되면 길게 눌러 직접 복사해 주세요."); }
        document.body.removeChild(ta);
      }
    });
  });
})();
