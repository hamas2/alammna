/* المجرة: آلاف النجوم على أذرع حلزونية (WebGL)، تتحرك مع كل قسم */
(function () {
  var cv = document.getElementById("galaxy"), still = matchMedia("(prefers-reduced-motion:reduce)").matches;
  var gl = cv.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" });
  var G = window.Galaxy = { set: function () {}, jump: function () {} };
  if (!gl) { cv.remove(); document.documentElement.classList.add("no-gl"); return; }

  var VS = [
    "attribute vec4 a;attribute vec4 c;attribute vec2 k;", /* a: r,angle,y,size  c: rgb,alpha  k: kind,seed */
    "uniform vec2 res,cen;uniform float t,scale,tilt,roll,amp,px,shift;varying vec4 v;",
    "void main(){",
    " if(k.x>.5){float tw=.62+.38*sin(t*(.5+k.y*1.6)+k.y*40.);",
    "  vec2 p=a.xy;p.y=mod(p.y+shift*(.03+.05*k.y)+1.,2.)-1.;",
    "  gl_Position=vec4(p,0.,1.);gl_PointSize=a.w*px;v=vec4(c.rgb,c.a*tw);return;}",
    " float an=a.y+t*.045/(.22+a.x);",
    " vec3 p=vec3(a.x*cos(an),a.z,a.x*sin(an));",
    " float ct=cos(tilt),st=sin(tilt);p=vec3(p.x,p.y*ct-p.z*st,p.y*st+p.z*ct);",
    " float cr=cos(roll),sr=sin(roll);p.xy=vec2(p.x*cr-p.y*sr,p.x*sr+p.y*cr);",
    " float w=1./(1.+p.z*.28);",
    " vec2 s=cen+p.xy*scale*w;",
    " gl_Position=vec4(s/res*2.-1.,0.,1.);gl_Position.y*=-1.;",
    " gl_PointSize=(k.x<-.5?a.w*scale:a.w*px*(.75+scale/res.y*.5))*w;",
    " v=vec4(c.rgb,c.a*amp);}"
  ].join("\n");
  var FS = "precision mediump float;varying vec4 v;void main(){float d=length(gl_PointCoord-.5)*2.;float g=max(0.,1.-d);gl_FragColor=vec4(v.rgb*v.a*g*g,1.);}";
  function sh(ty, s) { var o = gl.createShader(ty); gl.shaderSource(o, s); gl.compileShader(o); return o; }
  var P, buf, n = 0, U = {};

  var seed = 7; function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
  function gs() { return (rnd() + rnd() + rnd() + rnd() - 2) / 1.0; }
  function mix(a, b, x) { return [a[0] + (b[0] - a[0]) * x, a[1] + (b[1] - a[1]) * x, a[2] + (b[2] - a[2]) * x]; }
  var CORE = [1, .86, .62], MID = [.93, .55, .42], ROSE = [.86, .33, .4], RIM = [.56, .66, .92], data = [];
  function push(r, an, y, s, c, al, kind) { data.push(r, an, y, s, c[0], c[1], c[2], al, kind, rnd()); n++; }
  function arm(r, spread) { return (rnd() < .5 ? 0 : Math.PI) + (r > .32 && rnd() < .3 ? 1.5 : 0) + Math.log(r + .1) * 3.7 + gs() * spread * (1 + .25 / (r + .25)); }
  var count = Math.min(innerWidth, innerHeight) < 600 ? 13000 : 20000;
  (function build() {
    var i, r, c;
    for (i = 0; i < 620; i++) { r = .08 + Math.pow(rnd(), .8) * .85; c = r < .35 ? mix(CORE, MID, r / .35) : mix(rnd() < .4 ? ROSE : MID, RIM, Math.min(1, (r - .35) / .6)); push(r, arm(r, .28), gs() * .02, .12 + rnd() * .2, c, .05 * (1.2 - r), -1); }
    for (i = 0; i < 10; i++) push(rnd() * .03, rnd() * 6.28, 0, .28 + i * .07, mix(CORE, MID, i / 14), .085, -1);
    for (i = 0; i < count; i++) {
      var bulge = rnd() < .2; r = bulge ? Math.abs(gs()) * .16 : Math.pow(rnd(), .72);
      c = r < .3 ? mix(CORE, MID, r / .4) : mix(rnd() < .22 ? ROSE : MID, RIM, Math.min(1, (r - .25) / .55));
      if (rnd() < .3) c = mix(c, [1, 1, 1], .6);
      push(r + .01, bulge || rnd() < .2 ? rnd() * 6.28 : arm(r, .42), gs() * (bulge ? .09 : .025), rnd() < .03 ? 3.6 + rnd() * 2 : 1.3 + rnd() * 1.3, c, (rnd() < .04 ? 1 : .26 + rnd() * .6) * (1.1 - r * .55), 0);
    }
    for (i = 0; i < 520; i++) push(rnd() * 2 - 1, rnd() * 2 - 1, 0, rnd() < .06 ? 4.5 + rnd() * 2 : 1.3 + rnd() * 1.7, mix([1, .9, .78], [.75, .82, 1], rnd()), .22 + rnd() * .6, 1);
  })();
  data = new Float32Array(data);

  function init() {
    P = gl.createProgram(); gl.attachShader(P, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(P); gl.useProgram(P);
    buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    [["a", 4, 0], ["c", 4, 16], ["k", 2, 32]].forEach(function (x) { var l = gl.getAttribLocation(P, x[0]); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, x[1], gl.FLOAT, false, 40, x[2]); });
    ["res", "cen", "t", "scale", "tilt", "roll", "amp", "px", "shift"].forEach(function (u) { U[u] = gl.getUniformLocation(P, u); });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.clearColor(.032, .02, .026, 1);
  }
  init();
  cv.addEventListener("webglcontextlost", function (e) { e.preventDefault(); });
  cv.addEventListener("webglcontextrestored", init);

  var dpr = 1, W = 0, H = 0;
  function size() { dpr = Math.min(devicePixelRatio || 1, 2); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; gl.viewport(0, 0, cv.width, cv.height); }
  addEventListener("resize", size); size();

  /* x,y,scale بالبكسل */
  var cur = null, to = { x: W / 2, y: H * .3, scale: 200, tilt: 1.1, roll: -.35, amp: 1 };
  G.set = function (s) { to = s; if (!cur) G.jump(); };
  G.jump = function () { cur = Object.assign({}, to); };
  var last = 0, T = 40;
  function draw(now) {
    requestAnimationFrame(draw);
    if (document.hidden) { last = now; return; }
    var dt = Math.min(.05, (now - last) / 1000); last = now; if (!still) T += dt;
    if (G.frame) G.frame();
    if (!cur) G.jump();
    var e = still ? 1 : 1 - Math.exp(-dt * 3.4), q; for (q in to) cur[q] += (to[q] - cur[q]) * e;
    if (cv.clientHeight !== H || cv.clientWidth !== W) size();
    gl.uniform2f(U.res, cv.width, cv.height); gl.uniform2f(U.cen, cur.x * dpr, cur.y * dpr);
    gl.uniform1f(U.t, T); gl.uniform1f(U.scale, cur.scale * dpr); gl.uniform1f(U.tilt, cur.tilt); gl.uniform1f(U.roll, cur.roll);
    gl.uniform1f(U.amp, cur.amp); gl.uniform1f(U.px, dpr); gl.uniform1f(U.shift, still ? 0 : scrollY / Math.max(1, H));
    gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.POINTS, 0, n);
  }
  requestAnimationFrame(draw);
})();
