/* الألعاب النارية: سهم يطلع، ينفجر، وشراره يرتّب نفسه ويكتب التاريخ */
(function () {
  var cv = document.getElementById("fire"), x = cv.getContext("2d"), still = matchMedia("(prefers-reduced-motion:reduce)").matches;
  var W, H, d, ps = [], rockets = [], run = false, last = 0;
  var COL = ["255,214,140", "240,140,120", "168,190,255", "255,240,215"];
  function size() { d = Math.min(devicePixelRatio || 1, 2); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * d; cv.height = H * d; }
  addEventListener("resize", size); size();
  function go() { if (!run) { run = true; last = performance.now(); requestAnimationFrame(tick); } }
  function rocket(tx, ty, cb) { rockets.push({ x: tx + (Math.random() - .5) * 30, y: H + 10, tx: tx, ty: ty, t: 0, cb: cb }); go(); }
  function burst(px, py, n, sp, col) {
    for (var i = 0; i < n; i++) { var a = i / n * 6.283 + Math.random() * .1, v = sp * (.75 + Math.random() * .3) * (i % 3 ? 1 : .55); ps.push({ x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 1, f: .5 + Math.random() * .25, c: col, s: 1.5 }); }
    go();
  }
  function tick(now) {
    var dt = Math.min(.04, (now - last) / 1000); last = now;
    x.setTransform(d, 0, 0, d, 0, 0);
    x.globalCompositeOperation = "destination-out"; x.fillStyle = "rgba(0,0,0," + (++fr % 4 ? 1 - Math.exp(-dt * 5) : .4) + ")"; x.fillRect(0, 0, W, H);
    x.globalCompositeOperation = "lighter"; x.lineCap = "round";
    rockets = rockets.filter(function (r) {
      r.t += dt / 1.05; var k = 1 - Math.pow(1 - Math.min(1, r.t), 2.4), ny = H + 10 + (r.ty - H - 10) * k, nx = r.x + (r.tx - r.x) * k * .1;
      x.strokeStyle = "rgba(255,236,205,.95)"; x.lineWidth = 2; x.beginPath(); x.moveTo(r.x, r.y); x.lineTo(nx, ny); x.stroke(); r.x = nx; r.y = ny;
      if (r.t >= 1) { r.cb(r.x, r.y); return false; } return true;
    });
    ps = ps.filter(function (p) {
      var ox = p.x, oy = p.y;
      if (p.tx !== undefined) {
        p.t += dt; var pull = Math.max(0, Math.min(1, (p.t - .35) / .9));
        p.vx *= Math.exp(-dt * (2 + pull * 7)); p.vy *= Math.exp(-dt * (2 + pull * 7));
        p.x += p.vx * dt; p.y += p.vy * dt; var e = 1 - Math.exp(-dt * 7.5 * pull); p.x += (p.tx - p.x) * e; p.y += (p.ty - p.y) * e;
        if (p.t > 2.5) p.l -= dt * 1.1;
      } else { p.vx *= Math.exp(-dt * 1.7); p.vy = p.vy * Math.exp(-dt * 1.7) + 46 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.l -= dt * p.f; }
      if (p.l <= 0) return false;
      x.strokeStyle = "rgba(" + p.c + "," + Math.min(1, p.l * 1.3) + ")"; x.lineWidth = p.s; x.beginPath(); x.moveTo(ox, oy); x.lineTo(p.x + .01, p.y); x.stroke(); return true;
    });
    if (ps.length || rockets.length || now < clearUntil) { if (ps.length || rockets.length) clearUntil = now + 900; requestAnimationFrame(tick); }
    else { run = false; x.clearRect(0, 0, W, H); }
  }
  var clearUntil = 0, fr = 0;
  /* نقاط الكلمة من نفس خط العنوان ومكانه */
  function points(elm) {
    try {
      var r = elm.getBoundingClientRect(), st = getComputedStyle(elm), o = document.createElement("canvas");
      o.width = Math.max(1, Math.ceil(r.width)); o.height = Math.max(1, Math.ceil(r.height));
      if (!r.width || !r.height) return [];
      var c = o.getContext("2d"); c.font = st.fontWeight + " " + st.fontSize + " " + st.fontFamily; c.textAlign = "center"; c.direction = "ltr";
      var m = c.measureText(elm.textContent), fs = parseFloat(st.fontSize) || 48;
      var a = m.fontBoundingBoxAscent || m.actualBoundingBoxAscent || fs * .8;
      var b = m.fontBoundingBoxDescent || m.actualBoundingBoxDescent || fs * .2;
      c.fillText(elm.textContent, o.width / 2, (o.height + a - b) / 2);
      var im = c.getImageData(0, 0, o.width, o.height).data, out = [], g = 2;
      for (var yy = 0; yy < o.height; yy += g) for (var xx = 0; xx < o.width; xx += g) if (im[(yy * o.width + xx) * 4 + 3] > 120) out.push([r.left + xx, r.top + yy]);
      for (var i = out.length - 1; i > 0; i--) { var j = Math.random() * (i + 1) | 0, z = out[i]; out[i] = out[j]; out[j] = z; }
      return out.slice(0, 1300);
    } catch (e) { return []; }
  }
  window.Fire = {
    write: function (elm, done) {
      if (still) { done(); return; }
      var r = elm.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      rocket(cx, cy, function (px, py) {
        points(elm).forEach(function (p, i) { var a = Math.random() * 6.283, v = 120 + Math.random() * 420; ps.push({ x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v, tx: p[0], ty: p[1], t: 0, l: 1, c: COL[i % 5 === 0 ? 1 : i % 7 === 0 ? 2 : 0], s: 1.5 }); });
        burst(px, py, 70, 330, COL[3]); setTimeout(done, 1750);
      });
    },
    one: function () {
      if (still) return; var m = W < 600 ? .78 : 1;
      rocket(W * (.14 + Math.random() * .72), H * (.07 + Math.random() * .1), function (a, b) { burst(a, b, 54, 230 * m, COL[Math.random() * 4 | 0]); });
    },
    pop: function (a, b, n, sp) { if (!still) burst(a, b, n, sp, COL[0]); }
  };
})();
