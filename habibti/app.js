(function () {
  var G = window.GIFT, $ = function (s) { return document.querySelector(s); }, NS = "http://www.w3.org/2000/svg", root = document.documentElement;
  root.classList.add("js");
  ["gesturestart", "gesturechange", "gestureend", "dblclick", "contextmenu", "copy", "cut", "selectstart"].forEach(function (ev) {
    document.addEventListener(ev, function (e) { e.preventDefault(); }, { passive: false });
  });
  ["lockTitle", "lockLine", "codeTitle", "codeHint", "greetDate", "greetLine", "startTitle", "startLine", "letterTitle", "heartTitle", "heartHint", "songTitle", "songHint", "songName"].forEach(function (k) { $("#" + k).textContent = G[k]; });
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function el(n, a, p) { var e = document.createElementNS(NS, n), k; for (k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; }

  /* ---------- الصوت ---------- */
  var music = $("#music"), song = $("#songAudio"), sound = $("#sound"), wantMusic = true;
  /* نحمّل الملف كامل قبل، عشان الآيفون يشغّله على طول */
  function load(a, src) {
    a.src = src;
    fetch(src).then(function (r) { if (!r.ok) throw 0; return r.blob(); }).then(function (b) {
      var ext = (src.split(".").pop() || "").toLowerCase();
      var mime = ext === "mp3" ? "audio/mpeg" : ext === "ogg" ? "audio/ogg" : ext === "wav" ? "audio/wav" : "audio/mp4";
      var u = URL.createObjectURL(new Blob([b], { type: mime }));
      if (a.paused && !a.currentTime) a.src = u; else a._blob = u;
    }).catch(function () {});
    a.addEventListener("error", function () { if (a._blob && a.src !== a._blob) { a.src = a._blob; a.play().catch(function () {}); } });
  }
  load(music, G.music); load(song, G.song);
  music.volume = .7;
  function musicPlay() { if (wantMusic && song.paused) music.play().catch(function () { wantMusic = false; paintSound(); }); }
  function paintSound() { sound.setAttribute("aria-pressed", wantMusic); sound.setAttribute("aria-label", wantMusic ? "اكتم الموسيقى" : "شغّل الموسيقى"); }
  sound.onclick = function () { wantMusic = !wantMusic; paintSound(); if (wantMusic) { if (!song.paused) song.pause(); musicPlay(); } else music.pause(); };
  paintSound();
  var resume = [];
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) { resume = [music, song].filter(function (a) { return !a.paused; }); resume.forEach(function (a) { a.pause(); }); }
    else { resume.forEach(function (a) { a.play().catch(function () {}); }); resume = []; }
  });

  /* ---------- مكان المجرة في كل قسم ---------- */
  var phase = "lock";
  function mid(sel) { var r = $(sel).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width]; }
  function view(name) {
    var W = innerWidth, H = innerHeight, m = Math.min(W, H), c;
    switch (name) {
      case "lock": return { x: W / 2, y: H * .27, scale: Math.min(W * .56, H * .42), tilt: 1.02, roll: -.42, amp: 1 };
      case "code": return { x: W / 2, y: H * .12, scale: Math.min(W * .5, H * .34), tilt: 1.15, roll: -.3, amp: .8 };
      case "greet": return { x: W * .5, y: H * .8, scale: Math.max(W, H * .55) * .85, tilt: 1.2, roll: -.5, amp: .85 };
      case "start": c = mid("#orbit"); return { x: c[0], y: c[1], scale: c[2] * .8, tilt: 1.3, roll: .4, amp: .9 };
      case "letter": return { x: W * .05, y: H * .5, scale: Math.max(W, H * .6) * .95, tilt: .85, roll: .6, amp: .45 };
      case "heartSec": c = mid("#heart"); return { x: c[0], y: c[1], scale: c[2] * .8, tilt: 1.22, roll: -.35, amp: .8 };
      case "songSec": c = mid("#disc"); return { x: c[0], y: c[1], scale: c[2] * 1.12, tilt: 1.3, roll: .5, amp: 1.25 };
    }
  }
  var secs = ["greet", "start", "letter", "heartSec", "songSec"];
  Galaxy.frame = function () {
    if (phase !== "in") { Galaxy.set(view(phase)); return; }
    var h = innerHeight / 2, best = "greet";
    secs.forEach(function (s) { if ($("#" + s).getBoundingClientRect().top < h) best = s; });
    Galaxy.set(view(best));
  };

  /* ---------- العد التنازلي ---------- */
  function tiles(box, names) { box.innerHTML = ""; return names.map(function (n) { var d = document.createElement("div"); d.className = "tile"; d.innerHTML = "<b>0</b><span>" + n + "</span>"; box.appendChild(d); return d; }); }
  function word(n, one, few, many) { var m = n % 100; return m >= 3 && m <= 10 ? few : one; }
  function fill(t, ms) {
    var s = Math.floor(ms / 1000), v = [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60];
    var w = [["يوم", "أيام"], ["ساعة", "ساعات"], ["دقيقة", "دقائق"], ["ثانية", "ثواني"]];
    t.forEach(function (d, i) { d.firstElementChild.textContent = v[i]; d.lastElementChild.textContent = word(v[i], w[i][0], w[i][1]); });
  }
  var opens = Date.parse(G.opensAt), began = Date.parse(G.startedAt), NAMES = ["يوم", "ساعة", "دقيقة", "ثانية"];
  var lockT = tiles($("#lockTiles"), NAMES), startT = [0, 1, 2, 3].map(function (u) { return $("#orbit [data-u=\"" + u + "\"]"); }), spanTxt = "";
  var sd = new Date(began + 108e5);
  $("#startDate").textContent = sd.getUTCDate() + "-" + (sd.getUTCMonth() + 1) + "-" + sd.getUTCFullYear();
  function part(n, one, two, few, many) { return n === 1 ? one : n === 2 ? two : n <= 10 ? n + " " + few : n + " " + many; }
  function span() {
    var R = 108e5, a = new Date(began + R), b = new Date(Date.now() + R); /* توقيت السعودية */
    var y = b.getUTCFullYear() - a.getUTCFullYear(), m = b.getUTCMonth() - a.getUTCMonth(), d = b.getUTCDate() - a.getUTCDate();
    if (d < 0) { m--; d += new Date(Date.UTC(b.getUTCFullYear(), b.getUTCMonth(), 0)).getUTCDate(); }
    if (m < 0) { y--; m += 12; }
    var o = []; if (y) o.push(part(y, "سنة", "سنتين", "سنوات", "سنة")); if (m) o.push(part(m, "شهر", "شهرين", "شهور", "شهر")); if (d) o.push(part(d, "يوم", "يومين", "أيام", "يوم"));
    return o.join(" و");
  }
  function clock() {
    if (phase === "lock") { var left = opens - Date.now(); if (left <= 0) toCode(); else fill(lockT, left); }
    if (phase === "in") { fill(startT, Date.now() - began); $("#comet").style.transform = "rotate(" + Math.floor((Date.now() - began) / 1000) * 6 + "deg)"; var s = span(); if (s !== spanTxt) $("#span").textContent = spanTxt = s; }
  }
  setInterval(clock, 250);

  /* ---------- الرمز ---------- */
  var slots = $("#slots"), typed = "", busy = false;
  var answer = "" + G.code.year + G.code.month + G.code.day;
  var answer2 = G.code2 ? ("" + G.code2.year + G.code2.month + G.code2.day) : "";
  var maxLen = Math.max(answer.length, answer2.length);
  for (var i = 0; i < maxLen; i++) { var s = document.createElement("i"); if (i === 4) s.className = "gap"; slots.appendChild(s); }
  var pad2 = function (n) { return (n < 10 ? "0" : "") + n; };
  function paint() { [].forEach.call(slots.children, function (e, i) { e.textContent = typed[i] || ""; e.classList.toggle("full", !!typed[i]); }); slots.setAttribute("aria-label", typed ? "كتبت " + typed.split("").join(" ") : "الرمز فاضي"); }
  function key(k) {
    if (busy || phase !== "code") return;
    if (k === "del") typed = typed.slice(0, -1);
    else if (typed.length < maxLen) typed += k;
    $("#wrong").textContent = ""; paint();
    if (typed === answer || (answer2 && typed === answer2)) enter();
    else if (typed.length === maxLen) {
      busy = true; slots.classList.add("bad"); $("#wrong").textContent = G.codeWrong; setTimeout(function () { slots.classList.remove("bad"); typed = ""; busy = false; paint(); }, 650);
    }
  }
  ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "del"].forEach(function (k) {
    if (!k) { $("#pad").appendChild(document.createElement("span")); return; }
    var b = document.createElement("button"); b.type = "button";
    if (k === "del") { b.setAttribute("aria-label", "امسح"); b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5h11v14H9l-6-7zM12.5 9.5l5 5M17.5 9.5l-5 5"/></svg>'; } else b.textContent = k;
    b.onclick = function () { key(k); }; $("#pad").appendChild(b);
  });
  addEventListener("keydown", function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === "Backspace") return key("del");
    var k = "٠١٢٣٤٥٦٧٨٩".indexOf(e.key); if (e.key.length === 1 && k >= 0) key("" + k); else if (/^\d$/.test(e.key)) key(e.key);
  });
  function toCode() {
    if (phase === "code") return; phase = "code"; var l = $("#lock");
    if (l.hidden) { $("#code").hidden = false; return; }
    l.classList.add("leave"); setTimeout(function () { l.hidden = true; $("#code").hidden = false; }, 700);
  }

  /* ---------- الدخول والتهنئة ---------- */
  function enter() {
    busy = true; musicPlay(); sound.hidden = false; $("#code").classList.add("leave");
    var fonts = document.fonts ? Promise.race([document.fonts.load("400 60px RuqaaLatin", "01 Jan 2027").catch(function () {}), wait(1200)]) : wait(0);
    Promise.all([wait(650), fonts]).then(function () {
      $("#code").hidden = true; $("#main").hidden = false; scrollTo(0, 0); phase = "in"; try { clock(); } catch (e) {} watch(); return wait(350);
    }).then(function () {
      var litDone = false;
      function finishGreet() {
        if (litDone) return;
        litDone = true;
        $("#greet").classList.add("lit");
        show();
        setTimeout(function () {
          if (scrollY > 20) return;
          var targetY = $("#start").getBoundingClientRect().top + scrollY;
          smoothScrollTo(targetY, 1500, function () {
            var tip = $("#scrollTip");
            if (!tip) return;
            tip.hidden = false;
            requestAnimationFrame(function () { tip.classList.add("on"); });
            var baseY = scrollY;
            function hideTip() {
              if (Math.abs(scrollY - baseY) > 45) {
                tip.classList.remove("on");
                setTimeout(function () { tip.hidden = true; }, 550);
                removeEventListener("scroll", hideTip);
              }
            }
            addEventListener("scroll", hideTip, { passive: true });
          });
        }, 2100);
      }
      setTimeout(finishGreet, 3200);
      try { Fire.write($("#greetDate"), finishGreet); } catch (e) { finishGreet(); }
    });
  }
  function smoothScrollTo(to, dur, done) {
    var start = scrollY, diff = to - start, t0 = performance.now(), cancelled = false;
    function cancel() { cancelled = true; }
    addEventListener("touchstart", cancel, { once: true, passive: true });
    addEventListener("wheel", cancel, { once: true, passive: true });
    function step(now) {
      if (cancelled) return;
      var p = Math.min(1, (now - t0) / dur);
      var ease = p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      scrollTo(0, start + diff * ease);
      if (p < 1) requestAnimationFrame(step);
      else { removeEventListener("touchstart", cancel); removeEventListener("wheel", cancel); if (done) done(); }
    }
    requestAnimationFrame(step);
  }
  var showT;
  function show() { clearTimeout(showT); showT = setTimeout(function () { if (!document.hidden && scrollY < innerHeight * .45) Fire.one(); show(); }, 1500 + Math.random() * 1700); }

  /* ---------- الرسالة ---------- */
  var words = [], wi = 0;
  G.letter.forEach(function (t) {
    var p = document.createElement("p");
    t.split(" ").forEach(function (w, i) { if (i) p.appendChild(document.createTextNode(" ")); var s = document.createElement("span"); s.className = "w"; s.textContent = w; p.appendChild(s); words.push(s); });
    $("#letterBody").appendChild(p);
  });
  function reveal() { var lim = innerHeight * .82; while (wi < words.length && words[wi].getBoundingClientRect().top < lim) words[wi++].classList.add("on"); }
  function watch() { addEventListener("scroll", reveal, { passive: true }); }

  /* ---------- القلب ---------- */
  var svg = $("#heart"), say = $("#say"), pts = [[150, 80], [198, 36], [252, 46], [280, 98], [256, 160], [150, 262], [44, 160], [20, 98], [48, 46], [102, 36]], next = 0, sayT;
  el("path", { "class": "fill", d: "M" + pts.map(function (p) { return p.join(" "); }).join("L") + "Z" }, svg);
  var links = pts.map(function (p, i) { var q = pts[(i + 1) % 10]; return el("line", { "class": "link", pathLength: 1, x1: p[0], y1: p[1], x2: q[0], y2: q[1] }, svg); });
  var nodes = pts.map(function (p, i) {
    var g = el("g", { "class": "n", transform: "translate(" + p + ")", role: "button", "aria-label": "النجمة " + (i + 1) }, svg);
    el("circle", { "class": "halo", r: 17 }, g); el("path", { "class": "st", d: "M0-9L2.2-2.2 9 0 2.2 2.2 0 9-2.2 2.2-9 0-2.2-2.2z" }, g); el("circle", { "class": "hit", r: 23 }, g);
    g.addEventListener("click", function () { tap(i); });
    g.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); tap(i); if (nodes[next]) nodes[next].focus(); } });
    return g;
  });
  function mark(now) { nodes.forEach(function (n, i) { var can = i <= next; n.setAttribute("class", "n" + (i < next ? " lit" : "") + (i === next ? " next" : "") + (can ? " can" : "") + (i === now ? " now" : "")); n.setAttribute("tabindex", can ? 0 : -1); n.setAttribute("aria-disabled", !can); }); }
  function tap(i) {
    if (i > next) return;
    var r = nodes[i].getBoundingClientRect(), fresh = i === next;
    if (fresh) { if (i) links[i - 1].classList.add("on"); next++; Fire.pop(r.left + r.width / 2, r.top + r.height / 2, 16, 90); }
    mark(i); say.classList.add("out"); clearTimeout(sayT); sayT = setTimeout(function () { say.textContent = G.heart[i]; say.classList.remove("out"); }, 300);
    if (fresh && next === 10) setTimeout(function () {
      links[9].classList.add("on"); svg.classList.add("done"); $("#heartHint").textContent = G.heartDone;
      var h = svg.getBoundingClientRect(); Fire.pop(h.left + h.width / 2, h.top + h.height * .45, 90, 330);
    }, 800);
  }
  mark(-1);

  /* ---------- الأغنية: قمر وسط أسطوانة ذهبية ---------- */
  (function moon() {
    var cv = $("#moon"), x = cv.getContext("2d"), N = 440, R = N / 2, sd = 11, im = x.createImageData(N, N), g = [], i, j, k;
    function rn() { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }
    for (i = 0; i < 4096; i++) g.push(rn());
    function v(a, b) { var p = Math.floor(a), q = Math.floor(b), u = a - p, w = b - q; u = u * u * (3 - 2 * u); w = w * w * (3 - 2 * w); function at(m, n) { return g[((n & 63) << 6) + (m & 63)]; } return (at(p, q) * (1 - u) + at(p + 1, q) * u) * (1 - w) + (at(p, q + 1) * (1 - u) + at(p + 1, q + 1) * u) * w; }
    function f(a, b) { return v(a, b) * .5 + v(a * 2, b * 2) * .25 + v(a * 4, b * 4) * .13 + v(a * 9, b * 9) * .08 + v(a * 20, b * 20) * .04; }
    var cr = []; for (i = 0; i < 80; i++) { var a = rn() * 6.283, d = Math.sqrt(rn()) * .93; cr.push([R + Math.cos(a) * d * R, R + Math.sin(a) * d * R, 3 + Math.pow(rn(), 5) * 26]); }
    for (j = 0; j < N; j++) for (i = 0; i < N; i++) {
      var sea = Math.max(0, Math.min(1, (f(i / 95 + 3, j / 95 + 7) - .47) * 6)), l = 1 - sea * .36 + (f(i / 22, j / 22) - .5) * .26;
      for (k = 0; k < cr.length; k++) { var c = cr[k], dx = i - c[0], dy = j - c[1], q = Math.sqrt(dx * dx + dy * dy) / c[2]; if (q < 1.25) { var s = (dx + dy) / c[2] * .7; l += q < 1 ? s * .13 * q * q - .035 : -s * .05 * (1.25 - q) * 4; } }
      var o = (j * N + i) * 4; im.data[o] = 246 * l; im.data[o + 1] = 226 * l; im.data[o + 2] = 194 * l; im.data[o + 3] = 255;
    }
    x.putImageData(im, 0, 0);
  })();
  var play = $("#play"), bar = $("#bar"), sec = $("#songSec");
  function mmss(t) { t = Math.floor(t || 0); return Math.floor(t / 60) + ":" + pad2(t % 60); }
  function toggle() {
    if (song.paused) { music.pause(); song.play().catch(function () { if (song._blob) { song.src = song._blob; song.play().catch(fail); } else fail(); }); } else song.pause();
  }
  play.onclick = toggle; $("#disc").onclick = toggle;
  function fail() { $("#songHint").textContent = "ما اشتغلت، المس الزر مرة ثانية"; musicPlay(); }
  function where() { var d = song.duration || 0, p = d ? song.currentTime / d * 100 : 0; bar.firstElementChild.style.width = p + "%"; bar.setAttribute("aria-valuenow", Math.round(p)); $("#tNow").textContent = mmss(song.currentTime); if (d) $("#tAll").textContent = mmss(d); }
  function seek(p) { if (song.duration) { song.currentTime = Math.max(0, Math.min(.99, p)) * song.duration; where(); } }
  bar.onclick = function (e) { var r = bar.getBoundingClientRect(); seek((r.right - e.clientX) / r.width); };
  bar.onkeydown = function (e) { var s = { ArrowLeft: 2, ArrowRight: -2 }[e.key]; if (s && song.duration) { e.preventDefault(); seek((song.currentTime + s) / song.duration); } };
  song.onplay = function () { music.pause(); sec.classList.add("playing"); play.setAttribute("aria-label", "وقّف الأغنية"); $("#songHint").textContent = ""; };
  song.onpause = function () { sec.classList.remove("playing"); play.setAttribute("aria-label", "شغّل الأغنية"); $("#songHint").textContent = G.songHint; if (!document.hidden) musicPlay(); };
  song.onended = function () { song.currentTime = 0; where(); };
  song.ontimeupdate = song.onloadedmetadata = where;

  /* ---------- البداية ---------- */
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(function () {});
  var readyFonts = document.fonts ? Promise.race([document.fonts.ready, wait(1200)]) : wait(0);
  var preview = new URLSearchParams(location.search).get("preview") === G.previewKey;
  readyFonts.then(function () {
    if (preview || Date.now() >= opens) toCode(); else { $("#lock").hidden = false; clock(); }
  });
})();
