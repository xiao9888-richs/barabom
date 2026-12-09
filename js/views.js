/* 창밖 풍경 사진 고리 (02 — VIEW)
   이 파일은 고치지 않아도 됩니다. 방 정보는 index.html 의 data-… 글자에서 바꿔요.
   - 사진을 옆으로 끌거나 ← → 버튼(또는 키보드 화살표)으로 돌려요.
   - 사진을 누르면 크게 보기 + 방 정보 창이 열려요.
   - 자바스크립트가 꺼져 있으면 원래처럼 사진 3장이 나란히 보여요. */
(function () {
  var views = document.querySelector("#view .views");
  if (!views || !window.requestAnimationFrame) return;
  var originals = Array.prototype.slice.call(views.querySelectorAll(":scope > .photo"));
  var COUNT = originals.length;
  if (COUNT < 2) return;

  // 디자인 파일(style.css)이 옛날 것이면 고리 대신 원래처럼 3장 나란히 둬요.
  views.classList.add("is-ring");
  var cssReady = getComputedStyle(views).perspective !== "none";
  views.classList.remove("is-ring");
  if (!cssReady) return;

  var ctrl = document.querySelector("#view .views-ctrl");
  var hint = document.querySelector("#view .views-hint");
  var countEl = ctrl && ctrl.querySelector(".views-count");
  var nameEl = ctrl && ctrl.querySelector(".views-name");
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // 고리 만들기: 사진 3장 → 6자리(복제본 포함). 복제본은 화면 읽기·탭 순서에서 빼요.
  var COPIES = COUNT < 5 ? 2 : 1;
  var N = COUNT * COPIES;
  var STEP = (Math.PI * 2) / N;
  var ring = document.createElement("div");
  ring.className = "views-ring";
  var items = [];
  for (var c = 0; c < COPIES; c++) {
    originals.forEach(function (photo, k) {
      var el = c === 0 ? photo : photo.cloneNode(true);
      var item = document.createElement("div");
      item.className = "ring-item";
      item.appendChild(el);
      if (c === 0) {
        el.setAttribute("role", "button");
        el.setAttribute("tabindex", "0");
        el.setAttribute("aria-label", (photo.dataset.view || "풍경") + " 크게 보기");
      } else {
        item.setAttribute("aria-hidden", "true");
        el.removeAttribute("tabindex");
      }
      ring.appendChild(item);
      items.push({ item: item, photo: el, data: k });
    });
  }
  views.appendChild(ring);
  views.classList.add("is-ring");
  if (ctrl) ctrl.hidden = false;
  if (hint) hint.hidden = false;

  // 크기 계산 (화면 폭이 바뀌면 다시)
  var W = 0, R = 0, slot = 1, RAIL = 28;
  function measure() {
    W = views.clientWidth;
    var phone = W < 640;
    var cardW = phone ? W * 0.58 : Math.min(W * 0.34, 380);
    var cardH = cardW * 4 / 3;
    // 옆 사진의 가운데가 앞 사진 가운데에서 이만큼 떨어지게
    var gap = phone ? W * 0.5 : cardW * 1.12;
    R = gap / Math.sin(STEP);
    slot = gap;
    views.style.setProperty("--card-w", cardW + "px");
    views.style.setProperty("--card-h", cardH + "px");
    views.style.setProperty("--rail", RAIL + "px");
    views.style.height = Math.round(cardH + RAIL + 22 + (phone ? 10 : 28)) + "px";
    render();
  }

  // 움직임 상태: pos = 지금 앞에 있는 자리(소수), target = 가야 할 자리
  var pos = 0, vel = 0, target = 0;
  var sway = 0, swayVel = 0;
  var dragging = false, running = false, last = 0;

  function wrap(o) { o = o % N; if (o > N / 2) o -= N; if (o < -N / 2) o += N; return o; }
  function mod(a, n) { return ((a % n) + n) % n; }

  function render() {
    for (var i = 0; i < items.length; i++) {
      var o = wrap(i - pos);
      var a = o * STEP;
      var x = Math.sin(a) * R;
      var z = (Math.cos(a) - 1) * R;
      var ao = Math.abs(o);
      var op = ao <= 1 ? 1 - 0.28 * ao : Math.max(0, 0.72 - (ao - 1) * 1.6);
      var it = items[i].item;
      it.style.transform =
        "translate3d(" + x.toFixed(1) + "px,0," + z.toFixed(1) + "px) rotateY(" + (a * 0.62 * 180 / Math.PI).toFixed(2) + "deg)" +
        " rotateZ(" + sway.toFixed(2) + "deg)";
      it.style.opacity = op.toFixed(3);
      it.style.zIndex = String(100 - Math.round(ao * 10));
      it.style.visibility = op < 0.02 ? "hidden" : "visible";
      it.classList.toggle("is-front", ao < 0.5);
    }
    updateLabel();
  }

  var shown = -1;
  function updateLabel() {
    var k = mod(Math.round(pos), N) % COUNT;
    if (k === shown) return;
    shown = k;
    var p = originals[k];
    if (countEl) countEl.textContent = pad(k + 1) + " / " + pad(COUNT);
    if (nameEl) nameEl.textContent = (p.dataset.view || "") + (p.dataset.rooms ? " · " + p.dataset.rooms : "");
  }
  function pad(n) { return (n < 10 ? "0" : "") + n; }

  // 스프링 애니메이션 (움직이는 동안에만 돌아요)
  var OMEGA = 11;         // 회전이 따라가는 빠르기 (약 0.6초)
  var SW_OMEGA = 9, SW_DAMP = 0.42; // 흔들림: 살짝 출렁이다 멈춰요
  function tick(now) {
    var dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    if (!dragging) {
      var acc = OMEGA * OMEGA * (target - pos) - 2 * OMEGA * vel;
      vel += acc * dt;
      pos += vel * dt;
    }
    if (!reduce) {
      var swayTarget = Math.max(-4, Math.min(4, -vel * 3));
      var sacc = SW_OMEGA * SW_OMEGA * (swayTarget - sway) - 2 * SW_DAMP * SW_OMEGA * swayVel;
      swayVel += sacc * dt;
      sway += swayVel * dt;
    }
    if (dragging) vel *= Math.pow(0.02, dt); // 손을 멈추면 흔들림 목표도 0으로
    var still = !dragging && Math.abs(target - pos) < 0.0008 && Math.abs(vel) < 0.002 &&
      Math.abs(sway) < 0.02 && Math.abs(swayVel) < 0.05;
    if (still) { pos = target; vel = 0; sway = 0; swayVel = 0; }
    render();
    if (still) { running = false; return; }
    requestAnimationFrame(tick);
  }
  function kick() {
    if (reduce && !dragging) { pos = target; vel = 0; render(); return; }
    if (running) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(tick);
  }
  function go(step) { target = Math.round(target) + step; kick(); }
  // 원본 k번 사진을 가장 가까운 쪽으로 앞으로
  function goTo(itemIndex) {
    target = Math.round(pos) + Math.round(wrap(itemIndex - Math.round(pos)));
    kick();
  }

  // 버튼
  if (ctrl) ctrl.querySelectorAll(".views-btn").forEach(function (b) {
    b.addEventListener("click", function () { go(Number(b.getAttribute("data-dir"))); });
  });

  // 키보드: 사진에 포커스가 있을 때 ← →, Enter/Space 는 크게 보기
  views.addEventListener("keydown", function (e) {
    if (e.key === "ArrowRight") { e.preventDefault(); go(1); focusFront(); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); focusFront(); }
    else if ((e.key === "Enter" || e.key === " ") && e.target.classList.contains("photo")) {
      e.preventDefault(); openFor(e.target);
    }
  });
  function focusFront() {
    var k = mod(Math.round(target), N) % COUNT;
    if (originals[k] && document.activeElement !== originals[k]) originals[k].focus({ preventScroll: true });
  }
  originals.forEach(function (p, k) {
    p.addEventListener("focus", function () {
      if (mod(Math.round(target), N) % COUNT !== k) goTo(nearestIndexOf(k));
    });
  });
  function nearestIndexOf(k) {
    var best = k, bestD = 1e9;
    for (var i = 0; i < items.length; i++) {
      if (items[i].data !== k) continue;
      var d = Math.abs(wrap(i - target));
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  // 끌기 (마우스·손가락). 세로로 움직이면 원래대로 페이지가 내려가요.
  var startX = 0, startY = 0, startPos = 0, lastX = 0, lastT = 0, moved = false, pid = null, decided = false;
  views.addEventListener("pointerdown", function (e) {
    if (e.button !== 0) return;
    pid = e.pointerId; startX = lastX = e.clientX; startY = e.clientY;
    lastT = performance.now(); moved = false; decided = false;
  });
  views.addEventListener("pointermove", function (e) {
    if (e.pointerId !== pid) return;
    var dx = e.clientX - startX, dy = e.clientY - startY;
    if (!decided) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      decided = true;
      if (Math.abs(dy) > Math.abs(dx)) { pid = null; return; } // 세로 스크롤
      moved = true; dragging = true; startPos = pos; startX = e.clientX;
      try { views.setPointerCapture(e.pointerId); } catch (err) {}
      views.classList.add("is-dragging");
      if (hint) hint.classList.add("is-used");
      kick();
      dx = 0;
    }
    if (!dragging) return;
    var now = performance.now();
    var dtm = Math.max(1, now - lastT) / 1000;
    var instV = -(e.clientX - lastX) / slot / dtm;
    vel = vel * 0.6 + instV * 0.4;
    lastX = e.clientX; lastT = now;
    pos = startPos - dx / slot;
    target = pos;
    if (reduce) render();
  });
  function endDrag(e) {
    if (e.pointerId !== pid) return;
    pid = null;
    if (!dragging) return;
    dragging = false;
    views.classList.remove("is-dragging");
    if (performance.now() - lastT > 120) vel = 0; // 손을 멈추고 놓았으면 튕기지 않음
    var proj = pos + Math.max(-1.2, Math.min(1.2, vel * 0.18));
    target = Math.round(proj);
    // 한 번에 한 칸 넘게는 안 가게
    var base = Math.round(startPos);
    target = Math.max(base - 2, Math.min(base + 2, target));
    kick();
  }
  views.addEventListener("pointerup", endDrag);
  views.addEventListener("pointercancel", endDrag);
  // 끌다가 놓을 때 '누르기'로 처리되지 않게
  views.addEventListener("click", function (e) {
    if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; return; }
    var ph = e.target.closest(".photo");
    if (ph) openFor(ph);
  }, true);
  views.addEventListener("dragstart", function (e) { e.preventDefault(); });

  // 크게 보기 창
  var dlg = document.querySelector("#view .view-dialog");
  var lastOpener = null;
  function openFor(ph) {
    var idx = -1;
    for (var i = 0; i < items.length; i++) if (items[i].photo === ph) idx = i;
    if (idx < 0) return;
    var k = items[idx].data;
    goTo(idx);
    if (!dlg || typeof dlg.showModal !== "function") return;
    var p = originals[k], d = p.dataset, img = p.querySelector("img");
    var dImg = dlg.querySelector(".view-dialog-photo img");
    if (img && img.style.display !== "none") {
      dImg.src = img.getAttribute("src"); dImg.alt = img.alt; dImg.hidden = false;
    } else { dImg.removeAttribute("src"); dImg.hidden = true; }
    dlg.querySelector("h3").textContent = (d.view || "") + (d.rooms ? " · " + d.rooms : "");
    var ul = dlg.querySelector(".view-dialog-info");
    ul.textContent = "";
    (d.info || "").split("|").forEach(function (t) {
      if (!t.trim()) return;
      var li = document.createElement("li"); li.textContent = t.trim(); ul.appendChild(li);
    });
    dlg.querySelector(".price strong").textContent = d.price || "";
    dlg.querySelector(".price").hidden = !d.price;
    dlg.querySelector(".view-dialog-book").href = "reservation.html" + (d.room ? "?room=" + encodeURIComponent(d.room) : "") + "#book";
    lastOpener = originals[k];
    dlg.showModal();
    document.documentElement.classList.add("dialog-open");
  }
  if (dlg) {
    dlg.querySelector(".view-dialog-close").addEventListener("click", function () { dlg.close(); });
    dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); }); // 바깥 누르면 닫기
    dlg.addEventListener("close", function () {
      document.documentElement.classList.remove("dialog-open");
      if (lastOpener) lastOpener.focus({ preventScroll: true });
    });
  }

  window.addEventListener("resize", measure);
  measure();
})();
