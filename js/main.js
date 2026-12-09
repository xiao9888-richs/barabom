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

  // 4) 첫 화면: 풍경 탭 · 빈 방 찾기
  var scene = document.getElementById("hero-scene");
  var finder = document.querySelector(".finder");
  if (scene && finder) {
    var VIEWS = {
      peak: { wide: "images/ilchul-wide.jpg", tall: "images/ilchul-street.jpg", pos: "50% 86%", mpos: "50% 60%",
              place: "성산일출봉", coord: "33.46° N 126.94° E", alt: "바라봄 창밖으로 보이는 성산일출봉과 성산 마을" },
      sea:  { wide: "images/view-udo.jpg", tall: "images/view-udo.jpg", pos: "50% 38%", mpos: "50% 45%",
              place: "우도 방향 바다", coord: "33.50° N 126.95° E", alt: "객실 창밖으로 보이는 우도 방향 바다" },
      town: { wide: "images/view-village.jpg", tall: "images/view-village.jpg", pos: "50% 45%", mpos: "50% 50%",
              place: "성산 마을", coord: "33.46° N 126.93° E", alt: "객실 창밖으로 보이는 성산 마을" }
    };
    var img = scene.querySelector("img"), src = scene.querySelector("source");
    var chipB = scene.querySelector(".scene-chip b"), chipS = scene.querySelector(".scene-chip span");
    var roomSel = document.getElementById("hf-room"), guestSel = document.getElementById("hf-guests");
    var allRooms = [].map.call(roomSel.options, function (o) {
      return { value: o.value, text: o.textContent, view: o.dataset.view, max: +o.dataset.max };
    });
    var tabs = document.querySelectorAll(".view-tab");

    function fillGuests() {
      var r = allRooms.filter(function (x) { return x.value === roomSel.value; })[0];
      var max = r ? r.max : 2, cur = guestSel.value;
      guestSel.innerHTML = "";
      for (var i = 1; i <= max; i++) {
        var o = document.createElement("option"); o.value = i; o.textContent = i + "명"; guestSel.appendChild(o);
      }
      if (+cur <= max) guestSel.value = cur;
    }
    function showView(key) {
      var v = VIEWS[key]; if (!v) return;
      tabs.forEach(function (t) { t.setAttribute("aria-selected", t.dataset.view === key ? "true" : "false"); });
      src.srcset = v.tall; img.src = v.wide; img.alt = v.alt;
      scene.style.setProperty("--pos", v.pos); scene.style.setProperty("--mpos", v.mpos);
      chipB.textContent = v.place; chipS.textContent = v.coord;
      roomSel.innerHTML = "";
      allRooms.forEach(function (r) {
        if (r.view !== key) return;
        var o = document.createElement("option"); o.value = r.value; o.textContent = r.text; roomSel.appendChild(o);
      });
      fillGuests();
    }
    tabs.forEach(function (t, i) {
      t.addEventListener("click", function () { showView(t.dataset.view); });
      t.addEventListener("keydown", function (e) {   // 왼쪽·오른쪽 화살표로 탭 이동
        var d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (!d) return;
        var n = tabs[(i + d + tabs.length) % tabs.length]; n.focus(); n.click(); e.preventDefault();
      });
    });
    roomSel.addEventListener("change", fillGuests);
    var d = new Date(), p = function (n) { return (n < 10 ? "0" : "") + n; };
    document.getElementById("hf-checkin").min = d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
    showView("peak");

    // 휴대폰: 첫 화면(빈 방 찾기 창)이 보이는 동안에는 아래 고정 버튼을 숨겨서 가리지 않게
    var sticky = document.querySelector(".sticky-cta");
    if (sticky && "IntersectionObserver" in window) {
      new IntersectionObserver(function (es) {
        sticky.classList.toggle("is-hidden", es[0].isIntersecting);
      }, { rootMargin: "0px 0px -120px 0px" }).observe(finder);
    }

    finder.addEventListener("submit", function (e) {
      e.preventDefault();
      var q = new URLSearchParams();
      q.set("room", roomSel.value);
      var ci = document.getElementById("hf-checkin").value;
      if (ci) q.set("checkin", ci);
      q.set("weeks", document.getElementById("hf-weeks").value);
      q.set("guests", guestSel.value);
      location.href = "reservation.html?" + q.toString() + "#book";
    });
  }
})();
