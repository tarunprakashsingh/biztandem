// "What clients say": approved reviews and client names from our server. The section stays hidden when there are none.
(function () {
  var sec = document.getElementById('clients');
  if (!sec || !window.fetch) return;
  var src = sec.getAttribute('data-reviews-src');

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function stars(n) {
    var s = el('p', 'rv-stars');
    s.setAttribute('aria-label', n + ' out of 5 stars');
    for (var i = 1; i <= 5; i++) {
      var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'ic' + (i <= n ? ' on' : ''));
      svg.setAttribute('aria-hidden', 'true');
      var use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
      use.setAttribute('href', '#i-star');
      svg.appendChild(use);
      s.appendChild(svg);
    }
    return s;
  }

  fetch(src).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
    if (!d) return;
    var reviews = d.reviews || [], clients = d.clients || [];
    if (!reviews.length && !clients.length) return;
    var grid = sec.querySelector('[data-reviews]');
    reviews.slice(0, 6).forEach(function (r) {
      var card = el('figure', 'rv-card');
      card.appendChild(stars(r.rating));
      var q = el('blockquote');
      q.appendChild(el('p', null, r.text));
      card.appendChild(q);
      var cap = el('figcaption');
      cap.appendChild(el('strong', null, r.name));
      cap.appendChild(el('span', null, [r.role, r.business].filter(Boolean).join(', ')));
      if (r.service) cap.appendChild(el('span', 'mono rv-svc', r.service));
      card.appendChild(cap);
      grid.appendChild(card);
    });
    if (!reviews.length) {
      grid.remove();
      sec.querySelector('h2').innerHTML = 'Businesses we’ve <em class="ser">worked with</em>';
    }
    if (clients.length) {
      var row = sec.querySelector('[data-clients]');
      if (!reviews.length) row.querySelector('p').remove();
      var ul = row.querySelector('ul');
      clients.forEach(function (c) {
        var li = el('li');
        if (c.url) {
          var a = el('a', null, c.business);
          a.href = c.url; a.target = '_blank'; a.rel = 'noopener';
          li.appendChild(a);
        } else li.textContent = c.business;
        ul.appendChild(li);
      });
      row.hidden = false;
    }
    sec.hidden = false;
  }).catch(function () {});
})();
