// BizTandem site behavior: theme toggle, menus, reveals, hero reel, scroll-linked motion,
// the pinned sample reel, video previews and the pinned process. Vanilla JS, no libraries.
(function () {
  var root = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  var hasIO = 'IntersectionObserver' in window;
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function tryPlay(v) { var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); }

  /* ---- WhatsApp: set the number (country code + digits, e.g. '17325550142') to show every [data-wa] link.
     Empty keeps them all hidden. A page can preview one with <html data-whatsapp="…">. ---- */
  var WHATSAPP = '';
  var wa = String(root.dataset.whatsapp || WHATSAPP).replace(/\D/g, '');
  if (wa) {
    $$('[data-wa]').forEach(function (el) {
      el.hidden = false;
      $$('a', el).concat(el.tagName === 'A' ? [el] : []).forEach(function (a) {
        a.href = 'https://wa.me/' + wa + '?text=' + encodeURIComponent('Hi BizTandem, I found you on your website. ');
      });
    });
  }

  /* ---- theme: system / light / dark, saved in localStorage (applied before paint by the inline head script) ---- */
  var KEY = 'bt-theme';
  function applyTheme(t) {
    if (t === 'light' || t === 'dark') root.setAttribute('data-theme', t); else root.removeAttribute('data-theme');
    try { if (t === 'light' || t === 'dark') localStorage.setItem(KEY, t); else localStorage.removeItem(KEY); } catch (e) {}
    $$('.theme button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.set === t)); });
  }
  var saved = null; try { saved = localStorage.getItem(KEY); } catch (e) {}
  applyTheme(saved === 'light' || saved === 'dark' ? saved : 'system');
  $$('.theme button').forEach(function (b) { b.addEventListener('click', function () { applyTheme(b.dataset.set); }); });

  /* ---- menus ---- */
  var menuBtns = $$('.menu-btn');
  var navBtn = document.querySelector('.nav-toggle');
  var nav = document.getElementById('site-nav');
  function closeMenus(except) {
    menuBtns.forEach(function (b) {
      if (b === except) return;
      b.setAttribute('aria-expanded', 'false');
      var m = document.getElementById(b.getAttribute('aria-controls')); if (m) m.classList.remove('open');
    });
  }
  menuBtns.forEach(function (b) {
    b.addEventListener('click', function (e) {
      e.stopPropagation();
      var open = b.getAttribute('aria-expanded') !== 'true';
      closeMenus(b);
      b.setAttribute('aria-expanded', String(open));
      document.getElementById(b.getAttribute('aria-controls')).classList.toggle('open', open);
    });
  });
  document.addEventListener('click', function (e) { if (!e.target.closest('.has-menu')) closeMenus(); });
  function setNav(open) {
    navBtn.setAttribute('aria-expanded', String(open));
    navBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    nav.classList.toggle('open', open);
    document.body.style.overflow = open ? 'hidden' : '';
  }
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    var openBtn = menuBtns.filter(function (b) { return b.getAttribute('aria-expanded') === 'true'; })[0];
    closeMenus(); if (openBtn) openBtn.focus();
    if (navBtn && navBtn.getAttribute('aria-expanded') === 'true') { setNav(false); navBtn.focus(); }
  });
  if (navBtn && nav) {
    navBtn.addEventListener('click', function () { setNav(navBtn.getAttribute('aria-expanded') !== 'true'); });
    nav.addEventListener('click', function (e) { if (e.target.closest('a')) setNav(false); });
    window.matchMedia('(min-width: 981px)').addEventListener('change', function (m) { if (m.matches) setNav(false); });
  }

  /* ---- reveals (fade-rise blocks + kinetic headlines) ---- */
  var revealEls = $$('.reveal, .kin');
  if (hasIO && !reduce.matches) {
    var ro = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); ro.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    revealEls.forEach(function (el) {
      if (el.getBoundingClientRect().top < window.innerHeight) setTimeout(function () { el.classList.add('in'); }, 40);
      else ro.observe(el);
    });
  } else {
    revealEls.forEach(function (el) { el.classList.add('in'); });
  }

  /* ---- muted autoplay videos that only run while on screen (bento tiles) ---- */
  function autoWhenVisible(v, threshold) {
    if (!hasIO) return;
    new IntersectionObserver(function (entries) {
      var on = entries[0].isIntersecting;
      if (on && !reduce.matches && !v.dataset.userPaused) tryPlay(v); else if (!on && !v.paused) v.pause();
    }, { threshold: threshold || 0.3 }).observe(v);
  }
  $$('video[data-auto]').forEach(function (v) { autoWhenVisible(v, 0.3); });

  /* ---- hero reel: picks the wide or portrait cut, plays while visible, with a pause button ---- */
  function tc(t, fps) {
    t = Math.max(0, t || 0);
    var s = Math.floor(t), f = Math.floor((t - s) * fps);
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return '00:' + p(Math.floor(s / 60)) + ':' + p(s % 60) + ':' + p(f);
  }
  var hx = document.querySelector('.hx');
  var hxv = hx && hx.querySelector('.hx-video');
  if (hxv) {
    var tall = window.matchMedia('(max-aspect-ratio: 4/5)').matches;
    if (tall && hxv.dataset.posterTall) hxv.poster = hxv.dataset.posterTall;
    hxv.src = tall ? hxv.dataset.tall : hxv.dataset.wide;
    var hxBtn = hx.querySelector('.hx-pause');
    var hxTc = document.getElementById('hx-tc');
    var userStop = reduce.matches;
    function hxSync() {
      hx.classList.toggle('paused', hxv.paused);
      hxBtn.setAttribute('aria-label', hxv.paused ? 'Play background video' : 'Pause background video');
    }
    hxv.addEventListener('play', hxSync); hxv.addEventListener('pause', hxSync);
    hxv.addEventListener('timeupdate', function () { if (hxTc) hxTc.textContent = tc(hxv.currentTime, 30); });
    hxBtn.addEventListener('click', function () { if (hxv.paused) { userStop = false; tryPlay(hxv); } else { userStop = true; hxv.pause(); } });
    if (hasIO) new IntersectionObserver(function (en) {
      if (en[0].isIntersecting && !userStop) tryPlay(hxv); else if (!en[0].isIntersecting && !hxv.paused) hxv.pause();
    }, { threshold: 0.15 }).observe(hxv);
    hxSync();
  }

  /* ---- solo clips (service pages): muted loops with timecode + playhead ---- */
  var clips = $$('.clip');
  clips.forEach(function (clip) {
    var v = clip.querySelector('video');
    var btn = clip.querySelector('.clip-toggle');
    var scrub = clip.querySelector('.scrub');
    var tcEl = clip.querySelector('.scrub .tc');
    var userPaused = false, raf = 0;
    if (!v) return;
    function draw() {
      var p = v.duration ? v.currentTime / v.duration : 0;
      if (scrub) scrub.style.setProperty('--p', p.toFixed(4));
      if (tcEl) tcEl.textContent = tc(v.currentTime, 30);
    }
    function loop() { draw(); raf = v.paused ? 0 : requestAnimationFrame(loop); }
    function sync() {
      clip.classList.toggle('playing', !v.paused);
      if (btn) btn.setAttribute('aria-label', v.paused ? 'Play video' : 'Pause video');
    }
    v.addEventListener('play', function () { sync(); if (!raf) raf = requestAnimationFrame(loop); });
    v.addEventListener('pause', sync);
    v.addEventListener('timeupdate', function () { if (!raf) draw(); });
    if (btn) btn.addEventListener('click', function () {
      if (v.paused) { userPaused = false; tryPlay(v); } else { userPaused = true; v.pause(); }
    });
    if (hasIO) new IntersectionObserver(function (entries) {
      var visible = entries[0].isIntersecting;
      if (visible && !userPaused && !reduce.matches) tryPlay(v); else if (!visible && !v.paused) v.pause();
    }, { threshold: 0.35 }).observe(clip);
    sync();
  });

  /* ---- sample reel cards: hover/focus previews muted, the button plays with sound ---- */
  var cards = $$('.rcard');
  function stopOthers(except) {
    cards.forEach(function (c) {
      if (c === except) return;
      var v = c.querySelector('video');
      if (c.classList.contains('sound')) { c.classList.remove('sound'); v.muted = true; setLabel(c); }
      if (!v.paused) v.pause();
    });
    clips.forEach(function (c) { var cv = c.querySelector('video'); if (cv && !cv.paused) cv.pause(); });
  }
  function setLabel(c) {
    var b = c.querySelector('.r-play'), name = c.querySelector('h3').textContent;
    var on = c.classList.contains('sound');
    b.querySelector('span').textContent = on ? 'Pause' : 'Play with sound';
    b.setAttribute('aria-label', (on ? 'Pause ' : 'Play ') + name + (on ? '' : ' with sound'));
  }
  cards.forEach(function (c) {
    var v = c.querySelector('video'), b = c.querySelector('.r-play');
    function toggleSound() {
      if (c.classList.contains('sound')) { c.classList.remove('sound'); v.pause(); v.muted = true; setLabel(c); return; }
      stopOthers(c);
      c.classList.add('sound'); v.muted = false; v.currentTime = 0; tryPlay(v); setLabel(c);
    }
    b.addEventListener('click', toggleSound);
    v.addEventListener('click', toggleSound);
    function preview(on) {
      if (c.classList.contains('sound') || reduce.matches) return;
      if (on) tryPlay(v); else v.pause();
    }
    c.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') preview(true); });
    c.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') preview(false); });
    c.addEventListener('focusin', function () { preview(true); });
    c.addEventListener('focusout', function (e) { if (!c.contains(e.relatedTarget)) preview(false); });
    // touch screens: preview the card that is mostly in view
    if (!finePointer.matches && hasIO) new IntersectionObserver(function (en) { preview(en[0].intersectionRatio > 0.75); }, { threshold: [0, 0.75, 1] }).observe(v);
  });

  /* ---- pinned, scroll-driven sample reel (wide screens with room) ---- */
  var work = document.querySelector('.work');
  var pinX = work && work.querySelector('.reel-x.pinnable');
  var track = pinX && pinX.querySelector('.reel-track');
  var pin = { on: false, dist: 0, top: 0 };
  function setupPin() {
    if (!work || !track) return;
    var want = !reduce.matches && window.innerWidth >= 1024 && window.innerHeight >= 680;
    work.classList.toggle('is-pinned', want);
    pin.on = want;
    if (!want) { work.style.height = ''; track.style.removeProperty('--tx'); return; }
    var lastCard = track.lastElementChild;
    pin.dist = Math.max(0, lastCard.offsetLeft + lastCard.offsetWidth - window.innerWidth + Math.max(40, (window.innerWidth - 1320) / 2 + 40));
    work.style.height = (window.innerHeight + pin.dist) + 'px';
    pin.top = work.getBoundingClientRect().top + window.scrollY - 68;
  }
  if (pinX) {
    // keep keyboard focus visible: scroll the page to the focused card
    track.addEventListener('focusin', function (e) {
      if (!pin.on) return;
      var card = e.target.closest('.rcard'); if (!card) return;
      var target = clamp(card.offsetLeft - window.innerWidth / 2 + card.offsetWidth / 2, 0, pin.dist);
      window.scrollTo({ top: pin.top + target, behavior: 'auto' });
    });
  }

  /* ---- process: light the step in view, fill the meter ---- */
  $$('.proc-sec').forEach(function (sec) {
    var steps = $$('.pstep', sec), cur = sec.querySelector('.pm-cur');
    if (!hasIO) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var i = steps.indexOf(en.target);
        steps.forEach(function (s, j) { s.classList.toggle('on', j <= i); });
        if (cur) cur.textContent = (i + 1 < 10 ? '0' : '') + (i + 1);
      });
    }, { rootMargin: '-45% 0px -45% 0px' });
    steps.forEach(function (s) { io.observe(s); });
  });

  /* ---- scroll-linked values: page progress, hero zoom, stage parallax, reel position ---- */
  var procs = $$('.proc-sec');
  var stages = $$('.stage');
  var ghosts = $$('.ghost-word');
  var mark = document.querySelector('.foot-mark');
  var meter = document.querySelector('.reel-meter');
  var ticking = false;
  function frame() {
    ticking = false;
    var y = window.scrollY, vh = window.innerHeight;
    var max = document.documentElement.scrollHeight - vh;
    root.style.setProperty('--sp', max > 0 ? (y / max).toFixed(4) : 0);
    if (reduce.matches) return;
    if (hx) {
      var h = hx.offsetHeight;
      hx.style.setProperty('--hx', clamp(y / h, 0, 1).toFixed(3));
    }
    if (pin.on) {
      var p = clamp((y - pin.top) / (pin.dist || 1), 0, 1);
      track.style.setProperty('--tx', (p * pin.dist).toFixed(1));
      if (meter) meter.style.setProperty('--rp', p.toFixed(4));
    }
    procs.forEach(function (sec) {
      var r = sec.getBoundingClientRect();
      sec.style.setProperty('--pp', clamp((vh * 0.5 - r.top) / (r.height || 1), 0, 1).toFixed(3));
    });
    stages.forEach(function (s) {
      var r = s.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) return;
      s.style.setProperty('--py', ((r.top + r.height / 2 - vh / 2) * -0.08).toFixed(1));
    });
    ghosts.forEach(function (g) { g.style.setProperty('--gx', (y * 0.25).toFixed(1)); });
    if (mark) {
      var mr = mark.getBoundingClientRect();
      mark.style.setProperty('--fm', clamp((vh - mr.top) / (mr.height * 1.6), 0, 1).toFixed(3));
    }
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', function () { setupPin(); onScroll(); });
  window.addEventListener('load', function () { setupPin(); onScroll(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { setupPin(); onScroll(); });
  reduce.addEventListener && reduce.addEventListener('change', function () { setupPin(); onScroll(); });
  setupPin(); frame();

  /* ---- pointer-only niceties: magnetic CTAs and a light that follows the cursor on tiles ---- */
  if (finePointer.matches && !reduce.matches) {
    $$('.btn.mag').forEach(function (b) {
      b.addEventListener('pointermove', function (e) {
        var r = b.getBoundingClientRect();
        b.style.setProperty('--bx', ((e.clientX - r.left - r.width / 2) * 0.18).toFixed(1) + 'px');
        b.style.setProperty('--by', ((e.clientY - r.top - r.height / 2) * 0.3).toFixed(1) + 'px');
      });
      b.addEventListener('pointerleave', function () { b.style.removeProperty('--bx'); b.style.removeProperty('--by'); });
    });
    $$('.tile').forEach(function (t) {
      t.addEventListener('pointermove', function (e) {
        var r = t.getBoundingClientRect();
        t.style.setProperty('--mx', (e.clientX - r.left) + 'px');
        t.style.setProperty('--my', (e.clientY - r.top) + 'px');
      });
    });
  }
})();
