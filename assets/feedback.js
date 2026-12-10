// BizTandem client feedback form: posts to our server, which holds it until Tarun approves anything for the site.
// Link to it with details filled in: /feedback/?name=Kathy%20Rana&business=Jersey%20Girl%20Cafe&service=Video%20ad%20or%20Reel
(function () {
  var form = document.getElementById('fb-form');
  if (!form) return;
  var status = form.querySelector('.form-status');
  var btn = form.querySelector('button[type=submit]');
  var openedAt = Date.now();
  var q = new URLSearchParams(location.search);
  ['name', 'business', 'email', 'role'].forEach(function (k) { if (q.get(k)) form.elements[k].value = q.get(k); });
  if (q.get('service')) {
    var sel = form.elements.service;
    for (var i = 0; i < sel.options.length; i++) if (sel.options[i].value === q.get('service')) sel.selectedIndex = i;
  }

  function say(msg, kind) { status.textContent = msg; status.className = 'form-status' + (kind ? ' ' + kind : ''); }
  function val(n) { return form.elements[n].value.trim(); }
  function checked(n) { var el = form.querySelector('input[name="' + n + '"]:checked'); return el ? el.value : ''; }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (form.elements.website.value) return; // spam trap
    var first = null;
    ['name', 'business'].forEach(function (n) {
      var bad = !val(n);
      form.elements[n].setAttribute('aria-invalid', bad ? 'true' : 'false');
      if (bad && !first) first = form.elements[n];
    });
    var email = val('email');
    var badEmail = email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    form.elements.email.setAttribute('aria-invalid', badEmail ? 'true' : 'false');
    if (badEmail && !first) first = form.elements.email;
    var rating = checked('rating');
    var rate = form.querySelector('.fb-rate');
    rate.classList.toggle('bad', !rating);
    if (first) { first.focus(); say('Please add your name and business.', 'err'); return; }
    if (badEmail) { say('That email looks incomplete.', 'err'); return; }
    if (!rating) { rate.querySelector('input').focus(); say('Please pick a star rating.', 'err'); return; }
    var url = val('url');
    if (url && !/^https?:\/\//i.test(url)) url = 'https://' + url;
    var review = val('review');
    var consentReview = form.elements.consentReview.checked;
    if (consentReview && !review) { form.elements.review.focus(); say('Add a sentence or two for the review, or untick the first box.', 'err'); return; }

    btn.disabled = true;
    say('Sending…');
    fetch(form.dataset.endpoint + '/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: val('name'), business: val('business'), role: val('role'), email: email,
        service: form.elements.service.value, rating: Number(rating), recommend: checked('recommend'),
        liked: val('liked'), improve: val('improve'), review: review, url: url,
        consentReview: consentReview, consentClient: form.elements.consentClient.checked,
        website: form.elements.website.value, openedAt: openedAt
      })
    }).then(function (r) { return r.json().then(function (j) { return [r.status, j]; }); }).then(function (res) {
      if (res[0] === 429 && res[1].error === 'too fast') throw new Error('fast');
      if (!res[1] || !res[1].ok) throw new Error('server');
      form.reset();
      form.hidden = true;
      var done = document.createElement('div');
      done.className = 'lead-form fb-done';
      done.setAttribute('role', 'status');
      done.innerHTML = '<svg class="ic" aria-hidden="true"><use href="#i-check"/></svg><h2>Thank you</h2><p>We got your feedback. Tarun will read it today.</p><a class="text-link" href="../">Back to biztandemstudio.com</a>';
      form.parentNode.insertBefore(done, form.nextSibling);
      done.setAttribute("tabindex", "-1"); done.focus();
    }).catch(function (err) {
      say(err && err.message === 'fast' ? 'That was quick. Please wait a moment and send again.'
        : 'Something went wrong sending that. Please try again, or email tarun@biztandemstudio.com.', 'err');
    }).then(function () { btn.disabled = false; });
  });
})();
