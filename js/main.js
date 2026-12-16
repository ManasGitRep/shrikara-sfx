/* =========================================================
   Shrikara SFX · interface and motion
   No libraries. Every animation respects reduced motion.
   ========================================================= */
(function () {
  "use strict";

  var root = document.documentElement;
  var CFG = window.SHRIKARA || {};
  var reduceMQ = window.matchMedia("(prefers-reduced-motion: reduce)");
  var REDUCED = reduceMQ.matches;
  var DPR = Math.min(window.devicePixelRatio || 1, 2);
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };

  root.classList.add("anim-ok");
  requestAnimationFrame(function () { requestAnimationFrame(function () { root.classList.add("intro-run"); }); });

  /* Shared hooks for js/motion.js */
  var FX = window.ShrikaraFX = {};

  /* ---------- Small helpers ---------- */
  function sizeCanvas(cv, cap) {
    var r = cv.getBoundingClientRect(), d = Math.min(DPR, cap || DPR);
    cv.width = Math.max(1, Math.round(r.width * d));
    cv.height = Math.max(1, Math.round(r.height * d));
    var ctx = cv.getContext("2d");
    ctx.setTransform(d, 0, 0, d, 0, 0);
    return { w: r.width, h: r.height, ctx: ctx };
  }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function onVisible(el, cb, opts) {
    if (!("IntersectionObserver" in window)) { cb(true); return; }
    new IntersectionObserver(function (es) { es.forEach(function (e) { cb(e.isIntersecting, e); }); }, opts || {}).observe(el);
  }
  function sparkColor(life, alpha) {
    // white-hot core cooling to gold then ember
    var g = Math.round(150 + 100 * life), b = Math.round(40 + 150 * Math.max(0, life - 0.55));
    return "rgba(255," + g + "," + b + "," + alpha + ")";
  }

  /* ---------- Navigation ---------- */
  var nav = $("[data-nav]");
  function navState() { nav.classList.toggle("is-solid", window.scrollY > 40); }
  navState();
  window.addEventListener("scroll", navState, { passive: true });

  var menuBtn = $("[data-menu-toggle]"), menu = $("[data-menu]");
  function setMenu(open) {
    menuBtn.setAttribute("aria-expanded", String(open));
    menu.hidden = !open;
    document.body.style.overflow = open ? "hidden" : "";
    if (open) { var first = $("a", menu); if (first) first.focus(); }
  }
  menuBtn.addEventListener("click", function () { setMenu(menuBtn.getAttribute("aria-expanded") !== "true"); });
  menu.addEventListener("click", function (e) { if (e.target.closest("a")) setMenu(false); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !menu.hidden) { setMenu(false); menuBtn.focus(); }
  });
  window.addEventListener("resize", function () { if (window.innerWidth > 860 && !menu.hidden) setMenu(false); });

  /* ---------- Hero: fireworks show ----------
     A short, calm show that is different on every load. Each firework
     has a random distance: far ones are small and soft and may sit
     anywhere in the sky, even faintly behind the headline; near ones
     are large and bright and keep to open sky away from the text.
     Positions spread across the whole sky (not just the edges) and
     away from recent bursts. Every phase is eased and time-based:
     the rocket decelerates as it climbs, the burst blooms out and
     slows, droops gently and fades. Bursts shed fine twinkling glitter
     that never settles on the logo, text or buttons. ~10 s, then it stops. */
  (function heroShow() {
    var cv = $("[data-fountains]");
    if (!cv || REDUCED) return;
    var hero = cv.parentNode, content = $(".hero-content", hero), ctas = $(".hero-ctas", hero);
    var bloom = document.createElement("div");
    bloom.className = "hero-bloom"; bloom.setAttribute("aria-hidden", "true");
    hero.insertBefore(bloom, cv);

    var cap = function () { return window.innerWidth < 900 ? 1.5 : 2; };
    var s = sizeCanvas(cv, cap()), rockets = [], shells = [], sparks = [], glitter = [], queue = [], recent = [];
    var running = false, visible = true, last = 0, flash = 0;
        /* real firework colours */
    var C = {
      red: [255, 72, 72], green: [96, 255, 128], blue: [104, 150, 255], purple: [192, 112, 255],
      pink: [255, 112, 200], orange: [255, 150, 52], gold: [255, 204, 100], silver: [236, 240, 255], cyan: [96, 228, 255]
    };
    var BRIGHT = ["red", "green", "blue", "purple", "pink", "orange", "cyan", "gold"];
    var CHANGES = [["green", "gold"], ["red", "silver"], ["blue", "purple"], ["purple", "pink"], ["orange", "red"], ["cyan", "green"], ["gold", "red"]];
    var pick = function (list) { return list[(Math.random() * list.length) | 0]; };
    var lastW = window.innerWidth, touch = window.matchMedia("(hover: none)").matches;
    window.addEventListener("resize", function () {
      if (touch && window.innerWidth === lastW) return;        // phone address bar showing/hiding: keep the canvas steady
      lastW = window.innerWidth; s = sizeCanvas(cv, cap());
    });
    var mobile = function () { return s.w < 720; };

    var easeOutCubic = function (t) { return 1 - Math.pow(1 - t, 3); };
    var easeOutExpo = function (t) { return t >= 1 ? 1 : 1 - Math.pow(2, -9 * t); };
    var easeInOutSine = function (t) { return -(Math.cos(Math.PI * t) - 1) / 2; };
    var smooth = function (a, b, t) { t = Math.min(1, Math.max(0, (t - a) / (b - a))); return t * t * (3 - 2 * t); };
    function navH() { return parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--nav-h")) || 76; }

    /* ---- placement with depth ---- */
    function boxOf(el, h) {
      var r = el.getBoundingClientRect();
      return { l: r.left - h.left, r: r.right - h.left, t: r.top - h.top, b: r.bottom - h.top, w: r.width };
    }
    function gap(b, x, y) {
      var dx = Math.max(b.l - x, 0, x - b.r), dy = Math.max(b.t - y, 0, y - b.b);
      return Math.sqrt(dx * dx + dy * dy);
    }
    function textRects(h) {                // the actual lines of text, not the whole text block
      var out = [];
      [".hero-logo", ".hero-title", ".hero-sub"].forEach(function (sel) {
        var el = $(sel, hero); if (!el) return;
        var rg = document.createRange(); rg.selectNodeContents(el);
        Array.prototype.forEach.call(rg.getClientRects(), function (r) {
          if (r.width > 2) out.push({ l: r.left - h.left - 6, r: r.right - h.left + 6, t: r.top - h.top - 4, b: r.bottom - h.top + 4 });
        });
      });
      return out;
    }
    function pickSpot(z) {
      var h = hero.getBoundingClientRect(), lines = textRects(h), btns = boxOf(ctas, h);
      var nav = $$(".nav-left, .nav-logo, .nav-right").map(function (el) { return boxOf(el, h); }).filter(function (b) { return b.w > 0; });
      var top = navH(), base = Math.max(60, Math.min(200, Math.min(s.w, s.h) * 0.3));
      var R = base * (0.5 + 0.5 * z), near = z > 0.55, best = null, bestScore = -1e9;
      for (var i = 0; i < 48; i++) {
        var x = rand(0.06, 0.94) * s.w, y = rand(top + R * 0.55, s.h * (mobile() ? 0.86 : 0.72));
        if (nav.some(function (b) { return gap(b, x, y) < R * 0.55; })) continue;        // never on the menu
        if (gap(btns, x, y) < R * 0.6) continue;                                           // never on the buttons
        var keep = near ? 0.62 : 0.22;                                                      // near ones stay well clear; far ones may sit just behind
        if (lines.some(function (b) { return gap(b, x, y) < R * keep; })) continue;
        var spread = 600;
        recent.forEach(function (o) { spread = Math.min(spread, Math.hypot(o.x - x, o.y - y) - (o.R + R) * 0.7); });
        var edge = Math.min(x, s.w - x) / s.w;                                              // 0 at the edge, 0.5 in the middle
        var score = spread + (edge < 0.12 ? -120 : 0) + rand(0, 90);
        if (score > bestScore) { bestScore = score; best = { x: x, y: y, R: R, z: z }; }
      }
      if (!best) {                                                                           // no room for a near one: make it far
        if (near) return pickSpot(rand(0.3, 0.5));
        best = { x: rand(0.25, 0.75) * s.w, y: top + R, R: R, z: z };
      }
      recent.push(best); if (recent.length > 4) recent.shift();
      return best;
    }

    /* ---- schedule: fewer, unhurried; spots are chosen at launch ---- */
    function plan(count, delay, span) {
      var now = performance.now();
      for (var i = 0; i < count; i++) {
        var at = now + delay + span * (i + rand(-0.25, 0.25)) / count;
        queue.push({ at: at });
        if (Math.random() < 0.15) queue.push({ at: at + rand(250, 450) });   // now and then a second one follows
      }
      queue.sort(function (a, b) { return a.at - b.at; });
    }
    function launch(now) {
      var z = 0.3 + 0.7 * Math.random();                     // depth: mostly mid and near, some far
      var spot = pickSpot(z);
      var roll = Math.random(), type, a, b;
      if (roll < 0.26) { type = "peony"; a = b = pick(BRIGHT); }
      else if (roll < 0.44) { type = "twotone"; a = pick(["silver", "gold"]); b = pick(BRIGHT); }
      else if (roll < 0.58) { type = "change"; var ch = pick(CHANGES); a = ch[0]; b = ch[1]; }
      else if (roll < 0.68) { type = "ring"; a = b = pick(BRIGHT); }
      else if (roll < 0.80) { type = "willow"; a = b = "gold"; }
      else if (roll < 0.90) { type = "strobe"; a = b = pick(["gold", "silver"]); }
      else { type = "crackle"; a = b = "silver"; }
      rockets.push({ x0: spot.x + rand(-30, 30) * spot.z, y0: s.h + 6, x1: spot.x, y1: spot.y, born: now,
        dur: rand(1150, 1500), spot: spot, type: type, a: C[a], b: C[b], lastTrail: now });
    }

    /* ---- burst ---- */
    function explode(r, now) {
      var R = r.spot.R, z = r.spot.z, n, i, ang, dur;
      if (r.type === "ring") n = 44; else if (r.type === "willow") n = 60; else if (r.type === "crackle") n = 64; else n = 84;
      n = Math.round(n * (0.6 + 0.4 * z) * (mobile() ? 0.8 : 1));
      dur = (r.type === "willow" ? rand(3200, 3600) : rand(2300, 2800)) * (0.9 + 0.2 * z);
      var stars = [];
      for (i = 0; i < n; i++) {
        ang = r.type === "ring" ? (i / n) * 6.283 : rand(0, 6.283);
        var dist = r.type === "ring" ? R * rand(0.95, 1.02) : R * Math.sqrt(rand(0.12, 1));
        stars.push({ dx: Math.cos(ang), dy: Math.sin(ang), d: dist, size: rand(0.9, 1.6) * (0.65 + 0.35 * z), tw: rand(0, 6.28), w: rand(0.88, 1.08), inner: dist < R * 0.55 });
      }
      var h = hero.getBoundingClientRect(), keep = textRects(h), bt = boxOf(ctas, h);
      keep.push({ l: bt.l - 10, r: bt.r + 10, t: bt.t - 10, b: bt.b + 10 });
      shells.push({ x: r.x1, y: r.y1, R: R, z: z, born: now, dur: dur, type: r.type, a: r.a, b: r.b, stars: stars,
        glow: 0.72 + 0.28 * z, keep: keep });
      flash = Math.min(1, flash + 0.22 * z);
    }
    function starPos(sh, st, t) {
      var e = easeOutExpo(Math.min(1, t / (sh.type === "willow" ? 0.6 : 0.5))) * st.w;   // blooms out fast, then slows to a hang
      var droop = (sh.type === "willow" ? 0.7 : 0.26) * sh.R * easeInOutSine(smooth(0.2, 1, t));
      return { x: sh.x + st.dx * st.d * e, y: sh.y + st.dy * st.d * e + droop };
    }

    var inKeep = function (sh, x, y) { return sh.keep.some(function (b) { return x > b.l && x < b.r && y > b.t && y < b.b; }); };
    var flare = function (c, x, y, len, rgb, a) {                       // tiny four-point glint
      c.strokeStyle = "rgba(" + rgb + "," + a.toFixed(3) + ")"; c.lineWidth = 0.6;
      c.beginPath(); c.moveTo(x - len, y); c.lineTo(x + len, y); c.moveTo(x, y - len); c.lineTo(x, y + len); c.stroke();
    };

    function tick(now) {
      if (!running) return;
      var dt = last ? Math.min(3, (now - last) / 16.667) : 1; last = now;
      while (queue.length && queue[0].at <= now) { queue.shift(); launch(now); }
      flash *= Math.pow(0.92, dt);
      bloom.style.opacity = Math.min(0.4, 0.4 * flash).toFixed(3);

      var c = s.ctx, i, j;
      c.globalCompositeOperation = "source-over";
      c.clearRect(0, 0, s.w, s.h);
      c.globalCompositeOperation = "lighter";
      c.lineCap = "round";

      /* rockets: fade in, decelerate as they climb, soft head, thin fading trail */
      for (i = rockets.length - 1; i >= 0; i--) {
        var r = rockets[i], t = Math.min(1, (now - r.born) / r.dur), e = easeOutCubic(t), z = r.spot.z;
        var x = r.x0 + (r.x1 - r.x0) * e + Math.sin(t * 7 + r.born) * (1 - t), y = r.y0 + (r.y1 - r.y0) * e;
        var vis = smooth(0, 0.12, t) * (0.55 + 0.45 * z);
        if (now - r.lastTrail > 22) { r.lastTrail = now; sparks.push({ x: x, y: y, vx: rand(-0.15, 0.15), vy: rand(0.2, 0.6), life: 0.6 * vis, d: 0.03, r: 0.8, g: 0.015 }); }
        var hr = 4 + 3 * z, head = c.createRadialGradient(x, y, 0, x, y, hr);
        head.addColorStop(0, "rgba(255,240,205," + (0.85 * vis * (1 - 0.4 * t)).toFixed(3) + ")"); head.addColorStop(1, "rgba(255,200,120,0)");
        c.fillStyle = head; c.beginPath(); c.arc(x, y, hr, 0, 6.283); c.fill();
        if (t >= 1) { explode(r, now); rockets.splice(i, 1); }
      }

      /* bursts */
      for (i = shells.length - 1; i >= 0; i--) {
        var sh = shells[i], st0 = (now - sh.born) / sh.dur;
        if (st0 >= 1) { shells.splice(i, 1); continue; }
        // opening glow: swells softly and fades
        var fl = smooth(0, 0.06, st0) * (1 - smooth(0.06, 0.3, st0));
        if (fl > 0.01) {
          var fr = sh.R * (0.3 + 0.5 * easeOutCubic(Math.min(1, st0 / 0.3))), fc = sh.b;
          var g = c.createRadialGradient(sh.x, sh.y, 0, sh.x, sh.y, fr);
          g.addColorStop(0, "rgba(" + ((255 + fc[0]) >> 1) + "," + ((255 + fc[1]) >> 1) + "," + ((255 + fc[2]) >> 1) + "," + (0.26 * fl * sh.glow).toFixed(3) + ")");
          g.addColorStop(1, "rgba(" + fc[0] + "," + fc[1] + "," + fc[2] + ",0)");
          c.fillStyle = g; c.beginPath(); c.arc(sh.x, sh.y, fr, 0, 6.283); c.fill();
        }
        var fadeIn = smooth(0, 0.04, st0), fadeOut = 1 - Math.pow(smooth(sh.type === "willow" ? 0.4 : 0.45, 1, st0), 1.3);
        var alpha = fadeIn * fadeOut * sh.glow, tail = sh.type === "willow" ? 0.09 : 0.04;
        var rgbA = sh.a.join(","), rgbB = sh.b.join(",");
        if (sh.type === "change") {                                  // the whole burst shifts colour as it opens
          var m = smooth(0.3, 0.6, st0);
          rgbA = rgbB = Math.round(sh.a[0] + (sh.b[0] - sh.a[0]) * m) + "," + Math.round(sh.a[1] + (sh.b[1] - sh.a[1]) * m) + "," + Math.round(sh.a[2] + (sh.b[2] - sh.a[2]) * m);
        }
        var shrink = 0.5 + 0.5 * (1 - easeOutCubic(st0));
        for (j = 0; j < sh.stars.length; j++) {
          var st = sh.stars[j], p = starPos(sh, st, st0), q = starPos(sh, st, Math.max(0, st0 - tail));
          var a = alpha;
          if (sh.type === "crackle" && st0 > 0.45) a *= 0.4 + 0.6 * Math.abs(Math.sin(now * 0.025 + st.tw));
          else if (sh.type === "strobe" && st0 > 0.28) a *= 0.15 + 0.85 * Math.pow(Math.abs(Math.sin(now * 0.016 + st.tw)), 6);
          else a *= 0.9 + 0.1 * Math.sin(now * 0.01 + st.tw);
          var rgb = sh.type === "twotone" && st.inner ? rgbA : rgbB;
          c.strokeStyle = "rgba(" + rgb + "," + (a * 0.45).toFixed(3) + ")"; c.lineWidth = st.size * 0.85;   // streak
          c.beginPath(); c.moveTo(q.x, q.y); c.lineTo(p.x, p.y); c.stroke();
          c.fillStyle = "rgba(" + rgb + "," + (a * 0.13).toFixed(3) + ")";                                    // glow
          c.beginPath(); c.arc(p.x, p.y, st.size * 3.2, 0, 6.283); c.fill();
          c.fillStyle = "rgba(" + rgb + "," + a.toFixed(3) + ")";                                             // core
          c.beginPath(); c.arc(p.x, p.y, st.size * shrink, 0, 6.283); c.fill();
          if (j % 4 === 0 && st0 > 0.08 && st0 < 0.7) {                                                   // the odd star glints
            var gl = Math.pow(Math.max(0, Math.sin(now * 0.009 + st.tw * 3)), 10);
            if (gl > 0.05) flare(c, p.x, p.y, st.size * (3 + 3 * sh.z), "255,248,230", a * 0.55 * gl);
          }
        }
        /* glitter: fine twinkling dust shed by the stars as they hang, kept off the text and buttons */
        if (st0 > 0.12 && st0 < 0.78 && glitter.length < (mobile() ? 260 : 520)) {
          var rate = (sh.type === "willow" || sh.type === "strobe" || sh.type === "crackle" ? 2.6 : 1.4) * (0.5 + 0.5 * sh.z) * (mobile() ? 0.5 : 0.75) * dt;
          var nG = Math.floor(rate) + (Math.random() < rate % 1 ? 1 : 0);
          for (var g2 = 0; g2 < nG; g2++) {
            var gs = sh.stars[(Math.random() * sh.stars.length) | 0], gp = starPos(sh, gs, st0);
            if (inKeep(sh, gp.x, gp.y)) continue;
            var col = Math.random() < 0.55 ? "255,238,196" : (sh.type === "twotone" && gs.inner ? rgbA : rgbB);
            glitter.push({ x: gp.x, y: gp.y, vx: rand(-0.12, 0.12), vy: rand(0.05, 0.3), life: 1, d: rand(0.011, 0.02),
              r: rand(0.45, 1) * (0.6 + 0.4 * sh.z), rgb: col, ph: rand(0, 6.28), sp: rand(0.01, 0.022), sh: sh, k: alpha });
          }
        }
      }

      /* glitter */
      for (i = glitter.length - 1; i >= 0; i--) {
        var gt = glitter[i];
        gt.vy += 0.004 * dt; gt.vx *= Math.pow(0.985, dt);
        gt.x += gt.vx * dt; gt.y += gt.vy * dt; gt.life -= gt.d * dt;
        if (gt.life <= 0) { glitter.splice(i, 1); continue; }
        if (inKeep(gt.sh, gt.x, gt.y)) { gt.life -= 0.08 * dt; continue; }        // drifting onto text: let it go out
        var tw = Math.pow(0.5 + 0.5 * Math.sin(now * gt.sp + gt.ph), 3), ga = gt.life * tw * 0.9 * gt.k;
        if (ga < 0.02) continue;
        c.fillStyle = "rgba(" + gt.rgb + "," + ga.toFixed(3) + ")";
        c.beginPath(); c.arc(gt.x, gt.y, gt.r, 0, 6.283); c.fill();
        if (tw > 0.8 && gt.r > 0.75) flare(c, gt.x, gt.y, gt.r * 4, gt.rgb, ga * 0.45);
      }

      /* loose sparks: rocket trails */
      for (i = sparks.length - 1; i >= 0; i--) {
        var sp = sparks[i];
        sp.vy += sp.g * dt; sp.vx *= Math.pow(0.99, dt);
        sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.life -= sp.d * dt;
        if (sp.life <= 0 || sp.y > s.h + 8) { sparks.splice(i, 1); continue; }
        c.strokeStyle = sparkColor(sp.life, sp.life * 0.75); c.lineWidth = sp.r;
        c.beginPath(); c.moveTo(sp.x, sp.y); c.lineTo(sp.x - sp.vx * 2, sp.y - sp.vy * 2); c.stroke();
      }

      if (!queue.length && !rockets.length && !shells.length && !sparks.length && !glitter.length && flash < 0.01) {
        running = false; last = 0; c.clearRect(0, 0, s.w, s.h); bloom.style.opacity = "0"; return;
      }
      requestAnimationFrame(tick);
    }
    function start() { if (!running && visible && !document.hidden) { running = true; last = 0; requestAnimationFrame(tick); } }
    function encore(count) {
      if (queue.length > 1) return;
      plan(count, 200, count * 700);
      start();
    }
    FX.heroEncore = encore;

    plan(mobile() ? 6 : 10, 700, mobile() ? 7500 : 9000);

    var seenAway = false;
    onVisible(cv, function (vis) {
      visible = vis;
      if (!vis) { seenAway = true; running = false; queue = []; return; }
      if (seenAway) { seenAway = false; encore(mobile() ? 2 : 3); } else start();
    });
    document.addEventListener("visibilitychange", function () { if (document.hidden) { running = false; } else start(); });
    var cta = $(".hero .btn-gold");
    if (cta && window.matchMedia("(hover: hover)").matches) cta.addEventListener("mouseenter", function () { encore(2); });
    start();
  })();

  /* ---------- Burst layer (end of each spark rule) ---------- */
  var burst = (function () {
    var cv = $("[data-burst]");
    if (!cv || REDUCED) return function () {};
    var s = sizeCanvas(cv), parts = [], active = false;
    window.addEventListener("resize", function () { s = sizeCanvas(cv); });
    function tick() {
      var c = s.ctx;
      c.globalCompositeOperation = "source-over";
      c.clearRect(0, 0, s.w, s.h);
      c.globalCompositeOperation = "lighter";
      for (var i = parts.length - 1; i >= 0; i--) {
        var p = parts[i];
        p.x += p.vx; p.y += p.vy; p.vy += 0.06; p.vx *= 0.97; p.life -= p.d;
        if (p.life <= 0) { parts.splice(i, 1); continue; }
        c.fillStyle = sparkColor(p.life, p.life);
        c.beginPath(); c.arc(p.x, p.y, p.r * p.life + 0.3, 0, 6.283); c.fill();
      }
      if (parts.length) requestAnimationFrame(tick); else { active = false; c.clearRect(0, 0, s.w, s.h); }
    }
    return function (x, y) {
      for (var i = 0; i < 34; i++) {
        var a = rand(-Math.PI, 0.25), v = rand(0.8, 3.4);
        parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, d: rand(0.015, 0.03), r: rand(0.8, 1.8) });
      }
      if (!active) { active = true; requestAnimationFrame(tick); }
    };
  })();

  FX.burst = burst;
  FX.reduced = REDUCED;

  /* ---------- Scroll reveals ---------- */
  $$(".spark-rule").forEach(function (rule) {
    onVisible(rule, function (vis) {
      if (!vis || rule.classList.contains("is-lit")) return;
      rule.classList.add("is-lit");
      var line = rule.firstElementChild;
      setTimeout(function () {
        var r = line.getBoundingClientRect();
        if (r.bottom > 0 && r.top < window.innerHeight) burst(r.right - r.width * 0.1, r.top);
      }, 950);
    }, { rootMargin: "0px 0px -18% 0px" });
  });
  $$("[data-reveal], [data-track]").forEach(function (el) {
    onVisible(el, function (vis) { if (vis) el.classList.add("is-in"); }, { rootMargin: "0px 0px -12% 0px" });
  });

  /* ---------- Effects: list + illustrated stage ---------- */
  var Stage = (function () {
    var fig = $("[data-stage]"), cv = $("[data-stage-canvas]"), label = $("[data-stage-label]"),
        note = $("[data-stage-note]"), photo = $("[data-stage-photo]"), home = $("[data-stage-home]");
    if (!fig) return null;
    var s, mode = "pyro", parts = [], glitN = 0, running = false, visible = false, t = 0, flash = 0, MAX = 2600;
    var GOLDS = ["#e2b75c", "#f6e3b0", "#c9973f", "#fff3d1", "#a8742a"], CONF = ["#e2b75c", "#f3e6c4", "#c9973f", "#7a2a2c", "#fff6dc", "#b8862f"];

    /* smoke: an offscreen layer (so stage light can shine through it) and puff textures */
    var fogCv = document.createElement("canvas"), fctx = fogCv.getContext("2d"), puffs = null;
    function resize() { s = sizeCanvas(cv); fogCv.width = cv.width; fogCv.height = cv.height; fctx.setTransform(cv.width / s.w, 0, 0, cv.height / s.h, 0, 0); }
    function makePuffs() {                    // billowy smoke textures from layered value noise, built once
      var out = [], N = 144;
      for (var k = 0; k < 5; k++) {
        var grid = [], G = 9;
        for (var gi = 0; gi < (G + 1) * (G + 1) * 4; gi++) grid.push(Math.random());
        var noise = function (x, y, o) {
          var g = G, xi = Math.floor(x * g), yi = Math.floor(y * g), xf = x * g - xi, yf = y * g - yi;
          var sx = xf * xf * (3 - 2 * xf), sy = yf * yf * (3 - 2 * yf), off = o * (G + 1) * (G + 1);
          var at = function (a, b) { return grid[off + ((b % (G + 1)) * (G + 1) + (a % (G + 1)))]; };
          var top = at(xi, yi) + (at(xi + 1, yi) - at(xi, yi)) * sx, bot = at(xi, yi + 1) + (at(xi + 1, yi + 1) - at(xi, yi + 1)) * sx;
          return top + (bot - top) * sy;
        };
        var pc = document.createElement("canvas"); pc.width = pc.height = N;
        var px = pc.getContext("2d"), img = px.createImageData(N, N), d = img.data;
        for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
          var u = x / N, v = y / N, n = 0, amp = 0.5, f = 1, tot = 0;
          for (var o = 0; o < 4; o++) { n += amp * noise((u * f) % 1, (v * f) % 1, o); tot += amp; amp *= 0.5; f *= 2; }
          n /= tot;
          var dx = u - 0.5, dy = v - 0.5, r = Math.sqrt(dx * dx + dy * dy) * 2;
          var fall = Math.max(0, 1 - r); fall = fall * fall * (3 - 2 * fall);
          var a = Math.max(0, Math.min(1, (n * fall - 0.17) * 2.6));
          var i = (y * N + x) * 4;
          d[i] = 238; d[i + 1] = 230; d[i + 2] = 216; d[i + 3] = Math.round(a * 255);
        }
        px.putImageData(img, 0, 0); out.push(pc);
      }
      return out;
    }
    function floorY() { return s.h * 0.86; }
    function scale() { return s.h / 420; }

    var emit = {
      fountain: function (x, power, n, spread, life) {
        if (parts.length - glitN > MAX) return;
        for (var i = 0; i < n; i++) parts.push({ k: "spark", x: x + rand(-2.5, 2.5), y: floorY(), vx: rand(-spread, spread), vy: -rand(0.85, 1) * power, life: 1, d: rand(0.007, 0.014) / (life || 1), r: rand(0.7, 1.8), g: 0.075 });
      },
      glitter: function (x, y, gold) {          // fine twinkling dust that hangs and drifts down
        if (glitN > 240) return;              // its own small budget, so the effects themselves never go short
        glitN++;
        parts.push({ k: "glit", x: x, y: y, vx: rand(-0.12, 0.12), vy: rand(0.05, 0.28), life: 1, d: rand(0.012, 0.022), r: rand(0.5, 1.05), tw: rand(0, 6.28), sp: rand(0.12, 0.26), gold: gold });
      },
      crackle: function (x, y, n) {
        for (var i = 0; i < n; i++) parts.push({ k: "glint", x: x + rand(-14, 14), y: y + rand(-14, 14), vx: rand(-0.8, 0.8), vy: rand(-0.8, 0.4), life: 1, d: rand(0.03, 0.06), r: rand(0.6, 1.3), tw: rand(0, 6.28) });
      },
      vapour: function (x, n, big) {
        if (parts.length > MAX) return;
        for (var i = 0; i < n; i++) parts.push({ k: "vapour", x: x + rand(-4, 4), y: floorY(), vx: rand(-0.7, 0.7), vy: -rand(6.5, 10) * scale() * (big || 1), life: 1, d: rand(0.011, 0.018), r: rand(5, 11), grow: rand(0.8, 1.6) });
      },
      confetti: function (x, n, angle) {
        for (var i = 0; i < n; i++) {
          var a = (angle || -Math.PI / 2) + rand(-0.55, 0.55), v = rand(6, 12) * scale();
          parts.push({ k: "conf", x: x, y: floorY(), vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, d: rand(0.0022, 0.0036), rot: rand(0, 6.28), vr: rand(-0.25, 0.25), w: rand(4, 9), h: rand(2, 4.5), c: CONF[(Math.random() * CONF.length) | 0], ph: rand(0, 6.28), foil: Math.random() < 0.35 });
        }
      },
      fog: function (x, dir, power) {          // a fog machine puff: pushed along the floor, then rolls and spreads
        var u = s.w / 420;
        parts.push({ k: "fog", layer: 2, x: x, y: floorY() - rand(4, 14) * u, vx: dir * rand(1.6, 3.4) * u * (power || 1), vy: rand(-0.1, 0.02),
          size: rand(24, 40) * u, grow: rand(0.6, 1.0) * u, rot: rand(0, 6.28), vr: rand(-0.006, 0.006), life: 1, d: rand(0.0016, 0.0024),
          amax: rand(0.11, 0.19), spr: (Math.random() * 5) | 0 });
      },
      wisp: function () {                       // thin curls lifting off the top of the fog
        var u = s.w / 420;
        parts.push({ k: "fog", layer: 1, x: rand(0.12, 0.88) * s.w, y: floorY() - rand(18, 40) * u, vx: rand(-0.25, 0.25) * u, vy: -rand(0.12, 0.3) * u,
          size: rand(30, 56) * u, grow: rand(0.25, 0.45) * u, rot: rand(0, 6.28), vr: rand(-0.008, 0.008), life: 1, d: rand(0.0035, 0.005),
          amax: rand(0.12, 0.2), spr: (Math.random() * 5) | 0, sway: rand(0, 6.28) });
      },
      haze: function () {                       // light haze hanging higher up, where the beams show
        var u = s.w / 420;
        parts.push({ k: "fog", layer: 0, x: rand(-0.1, 1.1) * s.w, y: rand(0.15, 0.6) * s.h, vx: rand(-0.18, 0.18) * u, vy: rand(-0.04, 0.02),
          size: rand(120, 200) * u, grow: 0.1 * u, rot: rand(0, 6.28), vr: rand(-0.002, 0.002), life: 1, d: rand(0.0016, 0.0024),
          amax: rand(0.07, 0.12), spr: (Math.random() * 5) | 0 });
      },
      rocket: function (x) {
        parts.push({ k: "rocket", x: (x || rand(0.2, 0.8)) * s.w, y: floorY(), vx: rand(-0.5, 0.5), vy: -rand(6.8, 8.2) * scale(), life: 1, d: 0, r: 1.5, burstAt: rand(0.1, 0.3) * s.h, type: (Math.random() * 3) | 0 });
      },
      shell: function (x, y, type) {
        var n = type === 1 ? 90 : 120, sp = (type === 1 ? 2.2 : 3) * scale();
        for (var i = 0; i < n; i++) {
          var a = (i / n) * 6.283 + rand(-0.06, 0.06), v = rand(0.7, 1) * sp;
          parts.push({ k: "star", x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1,
            d: type === 1 ? rand(0.005, 0.008) : rand(0.009, 0.014), r: type === 1 ? 1 : 1.5, hue: type === 2 ? "white" : "gold", g: type === 1 ? 0.045 : 0.03, trail: type === 1, tw: rand(0, 6.28) });
        }
        if (type === 2) for (var j = 0; j < 40; j++) emit.crackle(x + rand(-50, 50), y + rand(-50, 50), 1);
        flash = Math.min(1, flash + 0.75);
      }
    };

    /* light beams through haze (stage + smoke) */
    function beams(c, strength) {
      var fy = floorY();
      [0.22, 0.78].forEach(function (bx, i) {
        var sway = Math.sin(t * 0.012 + i * 2.1) * 0.22;
        var x0 = s.w * bx, x1 = s.w * (0.5 + sway), half = s.w * 0.13;
        var g = c.createLinearGradient(x0, 0, x1, fy);
        g.addColorStop(0, "rgba(255,215,140," + (0.22 * strength) + ")");
        g.addColorStop(1, "rgba(255,215,140,0)");
        c.fillStyle = g;
        c.beginPath(); c.moveTo(x0 - 3, 0); c.lineTo(x0 + 3, 0); c.lineTo(x1 + half, fy); c.lineTo(x1 - half, fy); c.closePath(); c.fill();
      });
    }

    var modes = {
      pyro: function () {
        var p = s.h * 0.027;
        emit.fountain(s.w * 0.16, p * 0.86, 5, 0.75);
        emit.fountain(s.w * 0.36, p, 7, 0.6);
        emit.fountain(s.w * 0.64, p, 7, 0.6);
        emit.fountain(s.w * 0.84, p * 0.86, 5, 0.75);
        if (t % 9 === 0) emit.crackle(s.w * (Math.random() < 0.5 ? 0.36 : 0.64), s.h * rand(0.08, 0.3), 4);
      },
      sparkular: function () {
        var c = t % 240, n = 7, p = s.h * 0.022;
        for (var i = 0; i < n; i++) {
          var on = c < 120 ? Math.abs(((c / 6) % (n * 2)) - i * 2) < 3 : c < 220;   // chase, then all together
          if (on) emit.fountain(s.w * (0.1 + i * (0.8 / (n - 1))), p * (c >= 120 ? 1.08 : 0.9), 3, 0.4);
        }
        if (c === 120) flash = 0.6;
      },
      co2: function () {
        var c = t % 100;
        if (c === 0) flash = 0.55;
        if (c < 30) [0.12, 0.31, 0.5, 0.69, 0.88].forEach(function (x, i) { emit.vapour(s.w * x, i === 2 ? 5 : 3, i === 2 ? 1.15 : 1); });
      },
      confetti: function () {
        var c = t % 200;
        if (c === 1) { emit.confetti(s.w * 0.3, 200, -Math.PI / 2 + 0.25); emit.confetti(s.w * 0.7, 200, -Math.PI / 2 - 0.25); emit.vapour(s.w * 0.3, 8); emit.vapour(s.w * 0.7, 8); flash = 0.8; }
      },
      smoke: function () {
        var c = t % 260, on = c < 190;                         // machines run in pulses
        if (on && t % 2 === 0) { emit.fog(s.w * 0.06, 1, 1); emit.fog(s.w * 0.94, -1, 1); }
        if (on && t % 5 === 0) { emit.fog(s.w * 0.06, 1, 0.6); emit.fog(s.w * 0.94, -1, 0.6); }
        if (t % 7 === 0 && t > 60) emit.wisp();
        if (t % 45 === 0) emit.haze();
      },
      fireworks: function () {
        if (t % 42 === 1) emit.rocket();
        if (t % 126 === 64) { emit.rocket(0.3); emit.rocket(0.7); }
      },
      stage: function () {
        var c = t % 300, p = s.h * 0.024;
        if (t % 40 === 0) emit.haze();
        if (t % 4 === 0) { emit.fog(s.w * 0.04, 1, 0.75); emit.fog(s.w * 0.96, -1, 0.75); }
        if (t % 11 === 0 && t > 60) emit.wisp();
        if (c < 170) { emit.fountain(s.w * 0.1, p, 4, 0.45); emit.fountain(s.w * 0.9, p, 4, 0.45); }
        if (c > 60 && c < 150 && c % 2 === 0) { emit.fountain(s.w * 0.32, p * 0.8, 2, 0.35); emit.fountain(s.w * 0.68, p * 0.8, 2, 0.35); }
        if (c === 180) flash = 0.6;
        if (c > 180 && c < 202) { emit.vapour(s.w * 0.38, 3); emit.vapour(s.w * 0.62, 3); }
        if (c === 230) { emit.confetti(s.w * 0.5, 160); flash = 0.7; }
      }
    };
    /* ---- flame projectors ---- */
    var flameSprites = null, heat = 0;
    function makeFlameSprites() {             // ragged, noise-textured fire licks in the colours fire passes through as it cools
      var cols = [[255, 214, 128], [255, 172, 52], [255, 108, 20], [190, 40, 10], [26, 14, 8]], N = 64, out = [];
      cols.forEach(function (c, ci) {
        var set = [];
        for (var v = 0; v < 3; v++) {
          var G = 6, grid = [];
          for (var gi = 0; gi < (G + 1) * (G + 1) * 3; gi++) grid.push(Math.random());
          var noise = function (x, y, o) {
            var xi = Math.floor(x * G), yi = Math.floor(y * G), xf = x * G - xi, yf = y * G - yi;
            var sx = xf * xf * (3 - 2 * xf), sy = yf * yf * (3 - 2 * yf), off = o * (G + 1) * (G + 1);
            var at = function (a2, b2) { return grid[off + ((b2 % (G + 1)) * (G + 1) + (a2 % (G + 1)))]; };
            var top = at(xi, yi) + (at(xi + 1, yi) - at(xi, yi)) * sx, bot = at(xi, yi + 1) + (at(xi + 1, yi + 1) - at(xi, yi + 1)) * sx;
            return top + (bot - top) * sy;
          };
          var cv2 = document.createElement("canvas"); cv2.width = cv2.height = N;
          var x2 = cv2.getContext("2d"), img = x2.createImageData(N, N), d = img.data;
          for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
            var u = x / N, w = y / N, n = 0.55 * noise(u % 1, w % 1, 0) + 0.3 * noise((u * 2) % 1, (w * 2) % 1, 1) + 0.15 * noise((u * 4) % 1, (w * 4) % 1, 2);
            var dx = u - 0.5, dy = w - 0.5, r = Math.sqrt(dx * dx + dy * dy) * 2, fall = Math.max(0, 1 - r);
            var a3 = ci === 4 ? fall * fall * (0.5 + 0.5 * n) : Math.max(0, Math.min(1, (fall * (0.45 + 0.9 * n) - 0.12) * 1.6));
            var k = (y * N + x) * 4, br = ci === 4 ? 1 : 0.75 + 0.45 * n;
            d[k] = Math.min(255, c[0] * br); d[k + 1] = Math.min(255, c[1] * br); d[k + 2] = Math.min(255, c[2] * br); d[k + 3] = Math.round(a3 * 255);
          }
          x2.putImageData(img, 0, 0); set.push(cv2);
        }
        out.push(set);
      });
      return out;
    }
    /* Flame projectors along an aisle, as at a real entry: two rows of machines receding into the distance
       (near ones bigger), firing tall, slender, ragged columns in pairs and sequences. */
    function nozzles() {
      var rows = [[0.33, 0.705, 0.58], [0.225, 0.785, 0.78], [0.1, 0.9, 1]];   // [x from edge, box top y, depth scale]: far → near
      var out = [];
      rows.forEach(function (r, i) {
        out.push({ x: s.w * r[0], y: s.h * r[1], sc: r[2], id: "L" + i });
        out.push({ x: s.w * (1 - r[0]), y: s.h * r[1], sc: r[2], id: "R" + i });
      });
      return out;   // order: L0 R0 L1 R1 L2 R2 (far pair, mid pair, near pair)
    }
    var nozzleHeat = {};
    emit.flame = function (nz, n) {
      var u = s.w / 420;
      for (var i = 0; i < n; i++) parts.push({ k: "flame", x: nz.x + rand(-3, 3) * u * nz.sc, y: nz.y - 2, vx: rand(-0.55, 0.55) * u * nz.sc, vy: -rand(22, 27) * scale() * nz.sc,
        size: rand(10, 15) * u * nz.sc, sc: nz.sc, life: 1, d: rand(0.028, 0.04), ph: rand(0, 6.28), fl: rand(0.9, 1.7), v: (Math.random() * 3) | 0, rot: rand(-0.15, 0.15) });
      if (Math.random() < 0.35) parts.push({ k: "spark", x: nz.x + rand(-6, 6) * nz.sc, y: nz.y - rand(0.35, 0.6) * s.h * nz.sc, vx: rand(-1.2, 1.2), vy: -rand(2, 5) * scale(), life: 0.8, d: rand(0.02, 0.035), r: rand(0.6, 1.2), g: 0.05 });
      nozzleHeat[nz.id] = 1;
    };
    modes.flame = function () {
      var c = t % 300, nz = nozzles(), fire = [];
      if (c < 32) fire = [0, 1];                      // far pair
      else if (c >= 38 && c < 70) fire = [2, 3];      // mid pair
      else if (c >= 76 && c < 108) fire = [4, 5];     // near pair
      else if (c >= 130 && c < 166) fire = [0, 2, 4]; // left row
      else if (c >= 172 && c < 208) fire = [1, 3, 5]; // right row
      else if (c >= 228 && c < 276) fire = [0, 1, 2, 3, 4, 5];
      if (c === 76 || c === 228) flash = Math.min(1, flash + (c === 220 ? 0.45 : 0.25));
      fire.forEach(function (k) { emit.flame(nz[k], 13); });
      for (var id in nozzleHeat) nozzleHeat[id] *= 0.9;
    };
    var hazy = { smoke: 1, stage: 0.8 };

    function step() {
      t++;
      modes[mode]();
      for (var i = parts.length - 1; i >= 0; i--) {
        var p = parts[i];
        if (p.k === "spark" || p.k === "star") {
          p.x += p.vx; p.y += p.vy; p.vy += p.g; p.vx *= 0.995;
          if (p.k === "star") {
            p.vx *= 0.982; p.vy *= 0.982;
            if (p.trail && t % 3 === 0 && p.life > 0.3) parts.push({ k: "spark", x: p.x, y: p.y, vx: 0, vy: 0.3, life: p.life * 0.5, d: 0.04, r: 0.7, g: 0.01 });
            if (p.life > 0.2 && p.life < 0.85 && Math.random() < 0.06) emit.glitter(p.x, p.y, p.hue === "gold");
          } else if (p.g > 0.05 && (mode === "pyro" || mode === "sparkular") && p.y < s.h * 0.4 && Math.random() < 0.02) {
            emit.glitter(p.x + rand(-6, 6), p.y, true);   // sparks shed a little glitter high up the fountain
          }
        }
        else if (p.k === "glit") { p.vx *= 0.985; p.x += p.vx; p.y += p.vy; p.vy += 0.004; }
        else if (p.k === "glint") { p.x += p.vx; p.y += p.vy; p.vy += 0.02; }
        else if (p.k === "vapour") { p.x += p.vx; p.y += p.vy; p.vy *= 0.94; p.r += p.grow; }
        else if (p.k === "conf") { p.vy += 0.075; p.vx *= 0.975; p.vy *= 0.975; if (p.vy > 0) { p.vy = Math.min(p.vy, 0.95); p.x += Math.sin(t * 0.06 + p.ph) * 0.7; } p.x += p.vx; p.y += p.vy; p.rot += p.vr; }
        else if (p.k === "flame") {           // shoots up in a slender column, ragged and flickering, tearing into tongues at the top
          var age = 1 - p.life;
          p.vy = p.vy * 0.91 - 0.17 * scale() * p.sc;
          p.vx = p.vx * 0.88 + (Math.sin(p.y * 0.06 + t * 0.7 + p.ph) * 0.5 + rand(-0.45, 0.45)) * age * age * 2 * p.sc;
          p.x += p.vx; p.y += p.vy; p.size *= 1.042;
        }
        else if (p.k === "fog") {
          p.vx *= 0.986; p.vy *= 0.992; p.x += p.vx; p.rot += p.vr; p.size += p.grow; p.grow *= 0.998;
          if (p.layer === 1) p.x += Math.sin(t * 0.02 + p.sway) * 0.25;
          p.y += p.vy;
          if (p.layer === 2) p.y = Math.min(p.y, floorY() - p.size * 0.12);     // fog hugs the floor
        }
        else if (p.k === "rocket") {
          p.x += p.vx; p.y += p.vy; p.vy += 0.045;
          if (t % 2 === 0) parts.push({ k: "spark", x: p.x, y: p.y, vx: rand(-0.3, 0.3), vy: rand(0.2, 0.8), life: 0.7, d: 0.035, r: 0.9, g: 0.02 });
          if (p.y <= p.burstAt || p.vy >= 0) { emit.shell(p.x, p.y, p.type); p.life = 0; }
        }
        p.life -= p.d;
        if (p.life <= 0 || p.y > s.h + 20 || (p.k === "spark" && p.y > floorY() + 1 && p.vy > 0)) { if (p.k === "glit") glitN--; parts.splice(i, 1); }
      }
      flash *= 0.9;
    }

    function drawAisle(c) {                   // perspective aisle with the projector machines and their glow
      var nz = nozzles(), u = s.w / 420;
      var vg = c.createRadialGradient(s.w / 2, s.h * 0.66, 0, s.w / 2, s.h * 0.66, s.w * 0.22);   // warm light at the far end
      vg.addColorStop(0, "rgba(226,183,92,0.10)"); vg.addColorStop(1, "rgba(226,183,92,0)");
      c.fillStyle = vg; c.fillRect(0, 0, s.w, s.h);
      c.strokeStyle = "rgba(226,183,92,0.22)"; c.lineWidth = 1;
      c.beginPath(); c.moveTo(s.w * 0.3, s.h); c.lineTo(s.w * 0.45, s.h * 0.66); c.moveTo(s.w * 0.7, s.h); c.lineTo(s.w * 0.55, s.h * 0.66); c.stroke();
      nz.forEach(function (n) {
        var h = nozzleHeat[n.id] || 0;
        if (h > 0.02) {                                                   // the ground lights up under a firing machine
          var gl = c.createRadialGradient(n.x, n.y, 0, n.x, n.y, 70 * u * n.sc);
          gl.addColorStop(0, "rgba(255,150,50," + (0.35 * h).toFixed(3) + ")"); gl.addColorStop(1, "rgba(255,150,50,0)");
          c.fillStyle = gl; c.beginPath(); c.arc(n.x, n.y, 70 * u * n.sc, 0, 6.283); c.fill();
        }
        var bw = 26 * u * n.sc, bh = 20 * u * n.sc;
        c.fillStyle = "#121009"; c.fillRect(n.x - bw / 2, n.y, bw, bh);
        c.fillStyle = "rgba(226,183,92," + (0.45 + 0.5 * h).toFixed(3) + ")"; c.fillRect(n.x - bw / 2, n.y, bw, Math.max(1, 1.2 * n.sc));
        c.fillStyle = "rgba(255,210,140," + (0.5 + 0.5 * h).toFixed(3) + ")"; c.fillRect(n.x - 2 * n.sc, n.y - 1, 4 * n.sc, 2);   // nozzle
      });
    }

    function draw() {
      var c = s.ctx, fy = floorY(), energy = Math.min(1, parts.length / 900);
      c.globalCompositeOperation = "source-over";
      c.clearRect(0, 0, s.w, s.h);

      if (mode === "flame") {
        drawAisle(c);
      } else {
        // stage floor light, brighter with activity
        var g = c.createLinearGradient(0, fy - 70, 0, s.h);
        var fa = 0.05 + 0.2 * energy + 0.25 * flash;
        g.addColorStop(0, "rgba(226,183,92,0)"); g.addColorStop(0.55, "rgba(226,183,92," + fa.toFixed(3) + ")"); g.addColorStop(1, "rgba(226,183,92,0)");
        c.fillStyle = g; c.fillRect(0, fy - 70, s.w, s.h - fy + 70);
        c.fillStyle = "rgba(226,183,92,0.6)"; c.fillRect(s.w * 0.05, fy, s.w * 0.9, 1);
      }

      if (hazy[mode]) { c.globalCompositeOperation = "lighter"; beams(c, hazy[mode] * 0.45); c.globalCompositeOperation = "source-over"; }

      // smoke: drawn on its own layer, then lit by the beams and the floor light, then laid over the stage
      var hasFog = false;
      for (var fi = 0; fi < parts.length; fi++) if (parts[fi].k === "fog") { hasFog = true; break; }
      if (hasFog) {
        if (!puffs) puffs = makePuffs();
        fctx.globalCompositeOperation = "source-over";
        fctx.clearRect(0, 0, s.w, s.h);
        for (var layer = 0; layer < 3; layer++) {
          parts.forEach(function (p) {
            if (p.k !== "fog" || p.layer !== layer) return;
            var age = 1 - p.life, env = Math.min(1, age / 0.12) * Math.min(1, p.life / 0.45);
            fctx.globalAlpha = env * p.amax * (mode === "stage" ? 0.8 : 1);
            fctx.save(); fctx.translate(p.x, p.y); fctx.rotate(p.rot);
            fctx.drawImage(puffs[p.spr], -p.size / 2, -p.size / 2, p.size, p.size * (p.layer === 2 ? 0.72 : 1));
            fctx.restore();
          });
        }
        fctx.globalAlpha = 1;
        fctx.globalCompositeOperation = "source-atop";             // light only where there is smoke
        beams(fctx, 2.4);
        var up = fctx.createLinearGradient(0, fy - s.h * 0.3, 0, fy);
        up.addColorStop(0, "rgba(226,183,92,0)"); up.addColorStop(1, "rgba(240,190,100,0.16)");
        fctx.fillStyle = up; fctx.fillRect(0, fy - s.h * 0.3, s.w, s.h * 0.3 + 2);
        fctx.globalCompositeOperation = "destination-out";        // fade the smoke out just below the stage edge
        var cut = fctx.createLinearGradient(0, fy - 4, 0, fy + 26);
        cut.addColorStop(0, "rgba(0,0,0,0)"); cut.addColorStop(1, "rgba(0,0,0,1)");
        fctx.fillStyle = cut; fctx.fillRect(0, fy - 4, s.w, s.h - fy + 4);
        fctx.globalCompositeOperation = "source-over";
        c.drawImage(fogCv, 0, 0, s.w, s.h);
      }
      // CO2 vapour
      parts.forEach(function (p) {
        if (p.k !== "vapour") return;
        var a = p.life * 0.3, col = "240,236,228";
        var rg = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
        rg.addColorStop(0, "rgba(" + col + "," + a.toFixed(3) + ")"); rg.addColorStop(1, "rgba(" + col + ",0)");
        c.fillStyle = rg; c.beginPath(); c.arc(p.x, p.y, p.r, 0, 6.283); c.fill();
      });
      // flames: bright yellow-white inside, orange ragged edges; additive so dense parts burn white
      var nFlame = 0;
      for (var fl = 0; fl < parts.length; fl++) if (parts[fl].k === "flame") nFlame++;
      heat += (Math.min(1, nFlame / 200) - heat) * 0.25;
      if (heat > 0.01) {
        if (!flameSprites) flameSprites = makeFlameSprites();
        c.globalCompositeOperation = "lighter";
        parts.forEach(function (p) {
          if (p.k !== "flame") return;
          var age = 1 - p.life, idx = age < 0.14 ? 0 : age < 0.5 ? 1 : age < 0.88 ? 2 : 3;
          var flick = 0.65 + 0.35 * Math.sin(t * 1.9 * p.fl + p.ph * 3);            // fast flicker
          var stretch = 2 + Math.min(3.4, Math.abs(p.vy) * 0.2);                  // long licks while fast: slender columns
          c.globalAlpha = Math.pow(p.life, 0.6) * flick * (idx === 0 ? 0.3 : idx === 3 ? 0.24 : 0.32);
          c.save(); c.translate(p.x, p.y); c.rotate(p.rot + p.vx * 0.04);
          c.drawImage(flameSprites[idx][p.v], -p.size, -p.size * stretch * 0.6, p.size * 2, p.size * stretch);
          c.restore();
        });
        c.globalAlpha = 1; c.globalCompositeOperation = "source-over";
      }
      // confetti (foil pieces glint as they turn)
      parts.forEach(function (p) {
        if (p.k !== "conf") return;
        var turn = Math.cos(p.rot * 2);
        c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.scale(1, turn);
        c.globalAlpha = Math.min(1, p.life * 1.5);
        c.fillStyle = p.foil && Math.abs(turn) > 0.85 ? "#fff8e2" : p.c;
        c.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); c.restore();
      });
      c.globalAlpha = 1;

      // sparks and stars, with glow
      c.globalCompositeOperation = "lighter";
      c.lineCap = "round";
      parts.forEach(function (p) {
        if (p.k === "spark") {
          c.strokeStyle = sparkColor(p.life, p.life * 0.13); c.lineWidth = p.r * 4;
          c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * 2.2, p.y - p.vy * 2.2); c.stroke();
          c.strokeStyle = sparkColor(p.life, Math.min(1, p.life * 1.1)); c.lineWidth = p.r;
          c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * 2.2, p.y - p.vy * 2.2); c.stroke();
        } else if (p.k === "star") {
          var col = p.hue === "gold" ? sparkColor(p.life, p.life) : "rgba(255,248,230," + p.life + ")";
          c.fillStyle = p.hue === "gold" ? sparkColor(p.life, p.life * 0.15) : "rgba(255,248,230," + (p.life * 0.15) + ")";
          c.beginPath(); c.arc(p.x, p.y, p.r * 3.2, 0, 6.283); c.fill();
          c.fillStyle = col; c.beginPath(); c.arc(p.x, p.y, p.r * (0.5 + p.life), 0, 6.283); c.fill();
          if (p.life > 0.3 && Math.sin(t * 0.13 + p.tw) > 0.96) {                 // the odd star glints
            var gl = p.r * 4.5; c.strokeStyle = "rgba(255,250,236," + (p.life * 0.5).toFixed(3) + ")"; c.lineWidth = 0.6;
            c.beginPath(); c.moveTo(p.x - gl, p.y); c.lineTo(p.x + gl, p.y); c.moveTo(p.x, p.y - gl); c.lineTo(p.x, p.y + gl); c.stroke();
          }
        } else if (p.k === "glit") {
          var tw = Math.pow(0.5 + 0.5 * Math.sin(t * p.sp + p.tw), 3), ga = p.life * tw * 0.9;
          if (ga > 0.02) {
            var gc = p.gold ? "255,226,160" : "250,248,255";
            c.fillStyle = "rgba(" + gc + "," + ga.toFixed(3) + ")"; c.beginPath(); c.arc(p.x, p.y, p.r, 0, 6.283); c.fill();
            if (tw > 0.8 && p.r > 0.8) {
              var fl2 = p.r * 4; c.strokeStyle = "rgba(" + gc + "," + (ga * 0.45).toFixed(3) + ")"; c.lineWidth = 0.6;
              c.beginPath(); c.moveTo(p.x - fl2, p.y); c.lineTo(p.x + fl2, p.y); c.moveTo(p.x, p.y - fl2); c.lineTo(p.x, p.y + fl2); c.stroke();
            }
          }
        } else if (p.k === "glint") {
          var a = p.life * (0.4 + 0.6 * Math.abs(Math.sin(t * 0.5 + p.tw)));
          c.fillStyle = "rgba(255,252,240," + a + ")"; c.beginPath(); c.arc(p.x, p.y, p.r, 0, 6.283); c.fill();
        } else if (p.k === "rocket") {
          c.fillStyle = "rgba(255,230,170,0.95)"; c.beginPath(); c.arc(p.x, p.y, 2, 0, 6.283); c.fill();
        }
      });
      // camera flash on big moments
      if (flash > 0.02) {
        var fl = c.createRadialGradient(s.w / 2, s.h * 0.45, 0, s.w / 2, s.h * 0.45, s.w * 0.75);
        fl.addColorStop(0, "rgba(255,225,160," + (0.14 * flash).toFixed(3) + ")"); fl.addColorStop(1, "rgba(255,225,160,0)");
        c.fillStyle = fl; c.fillRect(0, 0, s.w, s.h);
      }
      c.globalCompositeOperation = "source-over";
    }

    function loop() {
      if (!running) return;
      step(); draw();
      requestAnimationFrame(loop);
    }
    function sync() {
      var should = visible && !document.hidden && !REDUCED;
      if (should && !running) { running = true; requestAnimationFrame(loop); }
      if (!should) running = false;
    }
    function still() {          // reduced motion: draw one settled frame
      parts = []; glitN = 0; t = 0;
      for (var i = 0; i < (mode === "confetti" ? 60 : mode === "fireworks" ? 95 : mode === "smoke" || mode === "stage" ? 320 : mode === "flame" ? 190 : 70); i++) step();
      flash = 0; draw();
    }

    resize();
    window.addEventListener("resize", function () { resize(); if (REDUCED) still(); });
    onVisible(cv, function (vis) { visible = vis; sync(); });
    document.addEventListener("visibilitychange", sync);

    return {
      set: function (key, name, photoSrc) {
        mode = modes[key] ? key : "pyro"; parts = []; glitN = 0; t = 0; flash = 0;
        label.textContent = name;
        if (photoSrc) { photo.src = photoSrc; photo.alt = name; photo.hidden = false; cv.hidden = true; note.textContent = ""; }
        else { photo.hidden = true; cv.hidden = false; note.textContent = "Illustration"; }
        if (REDUCED) still();
      },
      moveTo: function (slot) {
        var target = slot || home;
        if (fig.parentNode !== target) { target.appendChild(fig); resize(); if (REDUCED) still(); }
      }
    };
  })();

  FX.stage = Stage;

  (function effects() {
    var list = $("[data-effects]");
    if (!list) return;
    var items = $$(".effect", list), mobileMQ = window.matchMedia("(max-width: 860px)"), current = items[0];

    function activate(li, focusName) {
      current = li;
      items.forEach(function (it) {
        var on = it === li, btn = $(".effect-name", it), det = $(".effect-detail", it);
        btn.setAttribute("aria-expanded", String(on));
        det.hidden = !on;
      });
      var name = $(".effect-name", li).textContent.trim().replace(/^[IVX]+/, "").trim();
      if (Stage && !FX.storyActive) {
        Stage.set(li.dataset.effect, name, li.dataset.photo || "");
        Stage.moveTo(mobileMQ.matches ? $("[data-slot]", li) : null);
      }
      if (focusName) $(".effect-name", li).focus();
    }
    items.forEach(function (li) {
      var btn = $(".effect-name", li);
      btn.addEventListener("click", function () { activate(li); });
      btn.addEventListener("keydown", function (e) {
        var i = items.indexOf(li);
        if (e.key === "ArrowDown") { e.preventDefault(); activate(items[Math.min(items.length - 1, i + 1)], true); }
        if (e.key === "ArrowUp") { e.preventDefault(); activate(items[Math.max(0, i - 1)], true); }
      });
    });
    (mobileMQ.addEventListener ? mobileMQ.addEventListener("change", function () { activate(current); }) : mobileMQ.addListener(function () { activate(current); }));
    $$("[data-open-effect]").forEach(function (a) {
      a.addEventListener("click", function () {
        var li = $('.effect[data-effect="' + a.dataset.openEffect + '"]');
        if (li) activate(li);
      });
    });
    activate(items[0]);
    FX.activateEffect = function (key) { var li = $('.effect[data-effect="' + key + '"]'); if (li) activate(li); };
  })();

  /* ---------- Work gallery ---------- */
  (function gallery() {
    var wrap = $("[data-gallery]");
    if (!wrap) return;
    var track = $("[data-track]", wrap), frames = $$(".frame", track),
        prev = $("[data-prev]", wrap), next = $("[data-next]", wrap),
        cur = $("[data-count-current]", wrap), tot = $("[data-count-total]", wrap);
    var pad = function (n) { return (n < 10 ? "0" : "") + n; };
    tot.textContent = pad(frames.length);

    function index() {
      var left = track.scrollLeft, best = 0, bestD = Infinity, base = frames[0].offsetLeft;
      frames.forEach(function (f, i) { var d = Math.abs(f.offsetLeft - base - left); if (d < bestD) { bestD = d; best = i; } });
      return best;
    }
    function update() {
      var i = index();
      cur.textContent = pad(i + 1);
      prev.disabled = track.scrollLeft <= 2;
      next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 2;
    }
    function go(dir) {
      var i = Math.max(0, Math.min(frames.length - 1, index() + dir));
      track.scrollTo({ left: frames[i].offsetLeft - frames[0].offsetLeft, behavior: REDUCED ? "auto" : "smooth" });
    }
    prev.addEventListener("click", function () { go(-1); });
    next.addEventListener("click", function () { go(1); });
    track.addEventListener("scroll", function () { window.requestAnimationFrame(update); }, { passive: true });
    track.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight") { e.preventDefault(); go(1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); }
    });
    window.addEventListener("resize", update);
    update();

    // mouse drag (touch uses native scrolling)
    var down = false, startX = 0, startL = 0, moved = false;
    track.addEventListener("pointerdown", function (e) {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      down = true; moved = false; startX = e.clientX; startL = track.scrollLeft;
    });
    window.addEventListener("pointermove", function (e) {
      if (!down) return;
      var dx = e.clientX - startX;
      if (Math.abs(dx) > 4) { moved = true; track.classList.add("is-dragging"); }
      if (moved) track.scrollLeft = startL - dx;
    });
    window.addEventListener("pointerup", function () {
      if (!down) return;
      down = false;
      if (moved) { track.classList.remove("is-dragging"); go(0); }
    });
    track.addEventListener("click", function (e) { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);

    // lightbox for real photos and videos
    var lb = $("[data-lightbox]"), body = $("[data-lightbox-body]");
    function open(node) {
      body.innerHTML = "";
      body.appendChild(node);
      if (lb.showModal) lb.showModal(); else lb.setAttribute("open", "");
    }
    function close() {
      var v = $("video", body); if (v) v.pause();
      if (lb.close) lb.close(); else lb.removeAttribute("open");
      body.innerHTML = "";
    }
    $("[data-lightbox-close]").addEventListener("click", close);
    lb.addEventListener("click", function (e) { if (e.target === lb) close(); });
    lb.addEventListener("close", function () { body.innerHTML = ""; });
    track.addEventListener("click", function (e) {
      var media = e.target.closest(".frame-media");
      if (!media || media.classList.contains("placeholder")) return;
      if (media.dataset.video) {
        var v = document.createElement("video");
        v.src = media.dataset.video; v.controls = true; v.autoplay = true; v.playsInline = true;
        open(v);
      } else {
        var img = $("img", media); if (!img) return;
        var big = document.createElement("img"); big.src = img.currentSrc || img.src; big.alt = img.alt;
        open(big);
      }
    });
    // make real media keyboard-openable
    frames.forEach(function (f) {
      var m = $(".frame-media", f);
      if (m && !m.classList.contains("placeholder") && m.tagName !== "BUTTON") { m.tabIndex = 0; m.setAttribute("role", "button"); m.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); m.click(); } }); }
    });

    // ember cursor (desktop mouse only, cosmetic)
    var ember = $("[data-ember]");
    if (ember && !REDUCED && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      var ex = 0, ey = 0, tx = 0, ty = 0, on = false;
      track.addEventListener("pointerenter", function () { on = true; ember.classList.add("is-on"); loop(); });
      track.addEventListener("pointerleave", function () { on = false; ember.classList.remove("is-on"); });
      track.addEventListener("pointermove", function (e) { tx = e.clientX; ty = e.clientY; });
      function loop() {
        ex += (tx - ex) * 0.22; ey += (ty - ey) * 0.22;
        ember.style.transform = "translate(" + ex + "px," + ey + "px)";
        if (on) requestAnimationFrame(loop);
      }
    }
  })();

  /* ---------- Mobile booking bar: hide over the form ---------- */
  (function mobileBar() {
    var bar = $("[data-mobile-book]"), book = $("#book"), foot = $(".footer");
    if (!bar || !book) return;
    var hideFor = { book: false, foot: false };
    function apply() { bar.classList.toggle("is-hidden", hideFor.book || hideFor.foot); }
    onVisible(book, function (v) { hideFor.book = v; apply(); });
    onVisible(foot, function (v) { hideFor.foot = v; apply(); });
  })();

  /* ---------- Map embed (optional) ---------- */
  (function map() {
    $$("[data-maps-link]").forEach(function (a) { if (CFG.mapsLink) a.href = CFG.mapsLink; });
    var slot = $("[data-map-slot]");
    if (!slot || !CFG.mapEmbedSrc) return;
    var card = slot.innerHTML;
    var f = document.createElement("iframe");
    f.src = CFG.mapEmbedSrc; f.title = "Shrikara SFX office on Google Maps";
    f.loading = "lazy"; f.referrerPolicy = "no-referrer-when-downgrade"; f.allowFullscreen = true;
    f.addEventListener("error", function () { slot.innerHTML = card; });
    slot.innerHTML = ""; slot.appendChild(f);
  })();

  /* ---------- Misc ---------- */
  var y = $("[data-year]"); if (y) y.textContent = String(new Date().getFullYear());
  $$("img").forEach(function (img) {
    img.addEventListener("error", function () {
      var fm = img.closest(".frame-media");
      if (fm) { fm.classList.add("placeholder"); fm.innerHTML = "<span>Image unavailable</span>"; }
      else img.style.visibility = "hidden";
    });
  });
})();
