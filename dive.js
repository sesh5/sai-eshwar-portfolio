/* ============================================================================
   dive.js: into the laptop, then "who is Sai?".

   Four moves, all scrubbed by the story's smoothed playhead (story.js calls
   update() every frame and layout() on resize):

   1. The dive (the intro beat). The laptop straightens and rises to centre
      while the name behind it parts left and right, then the camera zooms
      into the screen on a log scale, so the zoom feels like constant speed.
      The screen is a full-size viewport scaled into the lid, holding the real
      hero, so when the zoom reaches 1 every transform is dropped and the hero
      is exactly where it would have been. Nothing is swapped.
   2. The exit. The hero falls back and softens as the narrator takes over.
   3. Who. "Sai?" rises letter by letter, fills with saffron from the bottom,
      then splits down the middle like a curtain.
   4. The answer. Out of the gap grows "an engineer", which rolls on like an
      odometer to "an analyst" and "a builder", each with its proof, while a
      route underneath lights SSN, Everstage, NUS one stop at a time.
   ========================================================================== */
(function () {
  'use strict';

  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s) { return document.querySelector(s); };

  var rig = $('#rig'), lap = $('#lap'), screen = $('#screen');
  if (!rig || !lap || !screen) return;
  var deck = lap.querySelector('.lap__deck'), notch = lap.querySelector('.lap__notch');
  var glare = lap.querySelector('.lap__glare'), heroPart = screen.querySelector('.hero');
  var intro = $('.intro'), dim = $('.intro__dim');
  var wordL = $('.intro__w--l'), wordR = $('.intro__w--r');
  var chrome = [$('.intro__kick'), $('.intro__hint'), $('.intro__geo')];
  var who = $('.who'), ask = $('#whoAsk');
  var trio = $('.trio'), stack = $('#trioStack'), tEnd = $('#trioEnd'), tLine = $('.trio__line');
  var tWords = [].slice.call(document.querySelectorAll('.trio__w'));
  var tBy = [].slice.call(document.querySelectorAll('.trio__by > p'));
  var tCap = [].slice.call(document.querySelectorAll('.trio__cap > p'));
  var tStops = [].slice.call(document.querySelectorAll('.trio__line li'));
  var letters = Array.prototype.map.call(document.querySelectorAll('.who__c'), function (c) {
    return { el: c, fill: c.querySelector('.who__f'), line: c.querySelector('.who__o') };
  });

  var clamp = function (x, a, b) { return x < a ? a : x > b ? b : x; };
  var smooth = function (x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  var win = function (q, a, b) { return smooth((q - a) / (b - a)); };
  var f2 = function (n) { return n.toFixed(2); };

  // The first screen animates in only on a fresh visit at the top.
  if (!reduce && scrollY < 40) {
    document.documentElement.classList.add('dive-enter');
    setTimeout(function () { document.documentElement.classList.remove('dive-enter'); }, 2600);
  }

  // ---- geometry ---------------------------------------------------------------
  var W = 1, H = 1, P = null, wordPx = 100;
  function layout(w, h) {
    W = w; H = h;
    var phone = W / H < 1.05;
    rig.classList.toggle('rig--phone', phone);
    rig.style.setProperty('--lw', W + 'px');
    rig.style.setProperty('--lh', H + 'px');
    rig.style.perspective = Math.round(Math.max(W, H) * (phone ? 2.2 : 1.7)) + 'px';
    if (phone) {
      // a phone, held at a three-quarter turn
      var s0p = Math.min(0.56, (H * 0.58) / H, (W * 0.66) / W);
      P = { phone: true, s0: s0p, ty: H * 0.63 - H / 2, rx: 9, ry: -17, rz: -5, r0: W * 0.13 };
    } else {
      // a laptop, lid leaning back, slightly turned, the deck running off the bottom
      var s0 = Math.min(0.56, 940 / W, (H * 0.5) / H);
      P = { phone: false, s0: s0, ty: H * 0.64 - H / 2, rx: 15, ry: 0, rz: -4, r0: W * 0.011 };
    }
    var c = letters[0] && getComputedStyle(letters[0].el);
    wordPx = c ? parseFloat(c.fontSize) || 100 : 100;
    last = '';
  }

  // ---- a little life while you're still at the desk ---------------------------
  var tx = 0, ty = 0, mx = 0, my = 0;
  addEventListener('pointermove', function (e) {
    if (e.pointerType !== 'mouse') return;
    tx = e.clientX / innerWidth * 2 - 1;
    ty = e.clientY / innerHeight * 2 - 1;
  }, { passive: true });

  var landed = null, last = '';

  // The header wears the room's colours while the lights go down. Once the
  // story's palette has switched (q 0.875), the bar goes back to it.
  var bar = $('#bar'), barK = -1;
  function hx(h) { return [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16); }); }
  function mix(a, b, k) {
    var A = hx(a), B = hx(b);
    return '#' + A.map(function (v, i) { return ('0' + Math.round(v + (B[i] - v) * k).toString(16)).slice(-2); }).join('');
  }
  function barTone(k) {
    k = Math.round(k * 50) / 50;
    if (!bar || k === barK) return;
    barK = k;
    if (k <= 0) { ['--g', '--ink', '--soft', '--a', '--ai'].forEach(function (p) { bar.style.removeProperty(p); }); return; }
    bar.style.setProperty('--g', mix('#ffb547', '#070918', k));
    bar.style.setProperty('--ink', mix('#0f1430', '#f3efe6', k));
    bar.style.setProperty('--soft', mix('#3a2a10', '#b5b2c4', k));
    bar.style.setProperty('--a', mix('#0f1430', '#ffb547', k));
    bar.style.setProperty('--ai', mix('#ffb547', '#0f1430', k));
  }
  function setLanded(v) {
    if (v === landed) return;
    landed = v;
    rig.classList.toggle('is-landed', v);
    if (v) { lap.style.transform = 'none'; screen.style.borderRadius = ''; }
  }

  // u: the story's playhead in travel units. S: the four beats this file reads.
  // t: seconds. Returns a short state string for the verification harness.
  function update(u, S, t) {
    if (!P) return '';
    var I = S.intro, Hr = S.hero, Wh = S.who, M = S.trio;
    var q = (u - I.s) / I.len;

    // ---- 1. the dive
    var A = reduce ? 1 : win(q, 0.04, 0.48);   // straighten, centre
    var Z = reduce ? 1 : win(q, 0.3, 0.9);     // zoom into the glass
    setLanded(Z >= 0.9999);
    if (!landed) {
      mx += (tx - mx) * 0.06; my += (ty - my) * 0.06;
      var free = 1 - A;
      var sb = P.s0 * (1 + 0.1 * A);
      var s = sb * Math.pow(1 / sb, Z);
      var bob = Math.sin(t * 0.9) * H * 0.004 * free;
      var rx = (P.rx - my * 3.5) * free, ry = (P.ry + mx * 6) * free, rz = P.rz * free;
      var y = P.ty * free + bob;
      lap.style.transform = 'translate3d(0,' + f2(y) + 'px,0) rotateZ(' + f2(rz) + 'deg) rotateY(' + f2(ry) + 'deg) rotateX(' + f2(rx) + 'deg) scale(' + s.toFixed(5) + ')';
      if (deck) deck.style.opacity = (1 - win(q, 0.26, 0.5)).toFixed(3);
      if (notch) notch.style.opacity = (1 - win(Z, 0.55, 0.85)).toFixed(3);
      var r = P.r0 * (1 - win(Z, 0.75, 1));
      screen.style.borderRadius = P.phone ? f2(r) + 'px' : f2(r) + 'px ' + f2(r) + 'px 0 0';
      glare.style.backgroundPosition = f2(90 - q * 150) + '% 0';
      glare.style.opacity = (1 - win(Z, 0.5, 0.95)).toFixed(3);
    }

    // the desk and the name: the name parts to let the laptop through
    if (intro) {
      var gone = q > 1.02;
      intro.style.visibility = gone ? 'hidden' : '';
      if (gone || reduce) barTone(0);
      if (!gone) {
        if (reduce) {
          intro.style.opacity = (1 - win(q, 0.15, 0.6)).toFixed(3);
        } else {
          var part = win(q, 0.03, 0.5);
          var spread = W * (P.phone ? 0.5 : 0.34) * part;
          var nameA = 1 - win(q, 0.12, 0.46);
          var blur = f2(part * 7);
          wordL.style.transform = 'translate3d(' + f2(-spread) + 'px,' + f2(-part * H * 0.05) + 'px,0) scale(' + (1 + part * 0.14).toFixed(4) + ')';
          wordR.style.transform = 'translate3d(' + f2(spread) + 'px,' + f2(-part * H * 0.05) + 'px,0) scale(' + (1 + part * 0.14).toFixed(4) + ')';
          wordL.style.opacity = wordR.style.opacity = nameA.toFixed(3);
          wordL.style.filter = wordR.style.filter = part > 0.01 ? 'blur(' + blur + 'px)' : '';
          var cA = (1 - win(q, 0.01, 0.1)).toFixed(3);
          chrome.forEach(function (c) { if (c) c.style.opacity = cA; });
          // the room's lights go down from the edges in as the screen fills
          // the view; the palette only switches once the glass covers it all
          var dk = win(q, 0.42, 0.86);
          if (dim) dim.style.opacity = dk.toFixed(3);
          // the bar dims with the room, so no saffron strip hangs over the dark
          barTone(q < 0.875 ? dk : 0);
        }
      }
    }

    // ---- 2. the hero falls back as the narrator takes over
    if (heroPart) {
      var L = Hr.len, x = reduce ? 0 : win(u, Hr.s + 0.5 * L, Hr.e + 0.1);
      heroPart.style.transform = x > 0.0005 ? 'translate3d(0,' + f2(-x * H * 0.05) + 'px,0) scale(' + (1 - 0.1 * x).toFixed(4) + ')' : '';
      heroPart.style.filter = x > 0.01 ? 'blur(' + f2(x * 8) + 'px)' : '';
    }
    rig.style.visibility = u > Hr.e + 0.25 ? 'hidden' : '';

    // ---- 3. who is Sai?
    var wq = (u - Wh.s) / Wh.len;
    var whoOn = wq > -0.1 && u < M.s + 0.6;
    who.style.visibility = whoOn ? '' : 'hidden';
    var sp = 0;
    if (whoOn) {
      var askIn = win(wq, 0.0, 0.14);
      var fill = reduce ? 1 : win(wq, 0.26, 0.66);
      sp = reduce ? 0 : win(u, Wh.e - 0.3, M.s + 0.22);
      var out = reduce ? win(u, Wh.e - 0.15, Wh.e + 0.1) : win(sp, 0.25, 0.7);
      ask.style.opacity = (askIn * (1 - win(sp, 0, 0.45)) * (1 - out)).toFixed(3);
      ask.style.transform = reduce ? '' : 'translate3d(0,' + f2((1 - askIn) * 14 - sp * H * 0.1) + 'px,0)';
      var n = letters.length, half = n / 2;
      letters.forEach(function (c, k) {
        var rise = reduce ? 1 : win(wq, 0.03 + k * 0.05, 0.22 + k * 0.05);
        var dir = k < half ? -1 : 1;
        var far = k < half ? half - k : k - half + 1;      // outer letters travel further
        var dx = dir * sp * W * (0.26 + 0.14 * far);
        var dy = (1 - rise) * wordPx * 0.5 - sp * H * 0.04;
        // the question mark gives a little shrug once it is full
        var shrug = k === n - 1 ? Math.sin(Math.PI * win(wq, 0.62, 0.8)) * 10 : 0;
        var rot = dir * sp * 7 + (1 - rise) * dir * 8 + shrug;
        var sc = 1 + 0.55 * sp;
        c.el.style.transform = reduce ? '' : 'translate3d(' + f2(dx) + 'px,' + f2(dy) + 'px,0) rotate(' + f2(rot) + 'deg) scale(' + sc.toFixed(4) + ')';
        c.el.style.opacity = (rise * (1 - out)).toFixed(3);
        c.el.style.filter = sp > 0.02 ? 'blur(' + f2(sp * 5) + 'px)' : '';
        var fk = smooth(clamp(fill * (n + 0.6) - k * 0.9, 0, 1));
        c.fill.style.clipPath = 'inset(' + f2((1 - fk) * 100) + '% 0 0 0)';
        // once a letter is full its outline steps back, so no stroke peeks round the fill
        c.line.style.opacity = (1 - win(fk, 0.85, 1)).toFixed(3);
      });
    }

    // ---- 4. the answer: three words roll past like an odometer
    var tq = (u - M.s) / M.len, tOn = tq > -0.2 && tq < 1.08, idx = 0;
    trio.style.visibility = tOn ? '' : 'hidden';
    if (tOn) {
      // the stack grows out of the gap the split letters leave
      var grow = win(u, M.s - 0.25, M.s + 0.12);
      idx = win(tq, 0.3, 0.4) + win(tq, 0.56, 0.66);
      if (reduce) idx = tq < 0.35 ? 0 : tq < 0.61 ? 1 : 2;
      var ex = win(tq, 0.74, 0.84);
      stack.style.opacity = (grow * (1 - ex)).toFixed(3);
      stack.style.transform = reduce ? '' : 'translate3d(0,' + f2(-ex * H * 0.06) + 'px,0) scale(' + (0.72 + 0.28 * grow).toFixed(4) + ')';
      stack.style.filter = !reduce && (grow < 0.98 || ex > 0.02) ? 'blur(' + f2((1 - grow) * 12 + ex * 6) + 'px)' : '';
      tWords.forEach(function (w, k) {
        var d = k - idx;
        w.style.transform = reduce ? '' : 'translate3d(0,' + f2(d * 108) + '%,0)';
        w.style.opacity = (reduce ? (Math.abs(d) < 0.5 ? 1 : 0) : 1 - Math.min(1, Math.abs(d)) * 0.9).toFixed(3);
      });
      [tBy, tCap].forEach(function (list, j) {
        list.forEach(function (p, k) {
          var d = k - idx, a = Math.max(0, 1 - Math.abs(d) * 2.4);
          p.style.opacity = a.toFixed(3);
          p.style.transform = reduce ? '' : 'translate3d(0,' + f2(d * (j ? 10 : 18)) + 'px,0)';
          p.style.visibility = a > 0.002 ? '' : 'hidden';
        });
      });
      // the route draws in with the first word, then runs stop to stop
      var lineIn = win(tq, 0.02, 0.16), lineOut = win(tq, 0.76, 0.86);
      tLine.style.opacity = (lineIn * (1 - lineOut)).toFixed(3);
      tLine.style.transform = reduce ? '' : 'translate3d(0,' + f2((1 - lineIn) * 16 - lineOut * 20) + 'px,0)';
      tLine.style.setProperty('--p', (reduce ? idx / 2 : clamp(0.04 * lineIn + idx / 2, 0, 1)).toFixed(4));
      tStops.forEach(function (li, k) { li.style.setProperty('--on', clamp(idx - k + 1, 0, 1).toFixed(3)); });
      // the narrator, conceding
      var endIn = win(tq, 0.8, 0.88), endOut = win(tq, 0.95, 1.02);
      tEnd.style.opacity = (endIn * (1 - endOut)).toFixed(3);
      tEnd.style.transform = reduce ? '' : 'translate3d(0,' + f2((1 - endIn) * 18 - endOut * 24) + 'px,0)';
    }

    if (tOn && tq > 0) return 'trio:' + f2(clamp(tq, 0, 1)) + ':w' + f2(idx);
    return landed ? (whoOn ? 'who:' + f2(clamp(wq, 0, 1)) : 'landed') : 'dive:' + f2(clamp(q, 0, 1));
  }

  window.DIVE = { layout: layout, update: update };
})();
