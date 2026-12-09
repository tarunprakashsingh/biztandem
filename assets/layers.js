/* Scroll-scrubbed layers: every [data-scrub] gets --p from 0 to 1 while its sticky stage is pinned.
   One value drives every plane; CSS decides how fast each one moves. */
(function () {
  var els = [].slice.call(document.querySelectorAll('[data-scrub]'));
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var ticking = false;
  function frame() {
    ticking = false;
    var vh = window.innerHeight;
    els.forEach(function (el) {
      if (reduce.matches) { el.style.setProperty('--p', el.dataset.rest || 0); return; }
      var r = el.getBoundingClientRect();
      if (r.bottom < -50 || r.top > vh + 50) return;
      var dist = r.height - vh * (parseFloat(el.dataset.view) || 1);
      var p = dist > 0 ? -r.top / dist : (vh - r.top) / (vh + r.height);
      p = Math.max(0, Math.min(1, p));
      el.style.setProperty('--p', p.toFixed(4));
      var steps = el.dataset.steps;
      if (steps) el.setAttribute('data-step', Math.min(+steps - 1, Math.floor(p * +steps)));
    });
  }
  function on() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
  if (els.length) {
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    frame();
  }
  /* scale fixed-size app demos (a 1280px laptop screen) to fit their frame */
  var fits = [].slice.call(document.querySelectorAll('.sx-laptop .sx-glass'));
  function fit() { fits.forEach(function (g) { var f = g.querySelector('iframe'); if (f) f.style.setProperty('--s', (g.clientWidth / 1280).toFixed(4)); }); }
  if (fits.length) { fit(); window.addEventListener('resize', fit); if ('ResizeObserver' in window) new ResizeObserver(fit).observe(fits[0]); }
  /* play muted loops only while on screen */
  var vids = [].slice.call(document.querySelectorAll('[data-scrub] video, video[data-autoplay]'));
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (en) {
      en.forEach(function (e) {
        var v = e.target;
        if (e.isIntersecting && !reduce.matches) { var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); }
        else if (!v.paused) v.pause();
      });
    }, { threshold: 0.2 });
    vids.forEach(function (v) { v.preload = 'metadata'; io.observe(v); });
  }
})();
