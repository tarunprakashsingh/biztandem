// BizTandem lead form: posts to a Google Apps Script web app that emails the lead and saves files to Drive.
(function () {
  var form = document.getElementById('lead-form');
  if (!form) return;
  var status = form.querySelector('.form-status');
  var btn = form.querySelector('button[type=submit]');
  var MAX_FILES = 3, MAX_BYTES = 20 * 1024 * 1024;

  var from = new URLSearchParams(location.search).get('from');
  if (from) form.dataset.from = from;
  var interest = new URLSearchParams(location.search).get('interest') || form.dataset.interest;
  if (interest) { var sel = form.elements.interest; for (var i = 0; i < sel.options.length; i++) if (sel.options[i].value === interest) sel.selectedIndex = i; }

  function say(msg, kind) { status.textContent = msg; status.className = 'form-status' + (kind ? ' ' + kind : ''); }

  function readFile(f) {
    return new Promise(function (res, rej) {
      var r = new FileReader();
      r.onload = function () { res({ name: f.name, type: f.type || 'application/octet-stream', data: String(r.result).split(',')[1] }); };
      r.onerror = function () { rej(new Error('Could not read ' + f.name)); };
      r.readAsDataURL(f);
    });
  }

  function check() {
    var ok = true, first = null;
    ['name', 'email', 'phone', 'message'].forEach(function (n) {
      var el = form.elements[n], v = el.value.trim();
      var bad = !v || (n === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) || (n === 'phone' && v.replace(/\D/g, '').length < 7);
      el.setAttribute('aria-invalid', bad ? 'true' : 'false');
      if (bad && !first) first = el;
      if (bad) ok = false;
    });
    var link = form.elements.link;
    if (link.value.trim() && !/^https?:\/\//i.test(link.value.trim())) { link.setAttribute('aria-invalid', 'true'); ok = false; first = first || link; }
    else link.setAttribute('aria-invalid', 'false');
    if (first) first.focus();
    return ok;
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (form.elements.website.value) return; // spam trap
    if (!check()) { say('Please fill in your name, email, phone and a short description.', 'err'); return; }
    var files = Array.prototype.slice.call(form.elements.files.files || []);
    if (files.length > MAX_FILES) { say('Please attach up to 3 files, or paste a link instead.', 'err'); return; }
    var total = files.reduce(function (a, f) { return a + f.size; }, 0);
    if (total > MAX_BYTES) { say('Those files are over 20 MB. Please attach smaller ones, or paste a Google Drive or Instagram link.', 'err'); return; }
    var endpoint = form.dataset.endpoint;
    if (!endpoint) { say('The form is not connected yet. Please write to tarun@biztandemstudio.com.', 'err'); return; }

    btn.disabled = true;
    say(files.length ? 'Uploading your files…' : 'Sending…');
    Promise.all(files.map(readFile)).then(function (encoded) {
      var payload = {
        name: form.elements.name.value.trim(),
        business: form.elements.business.value.trim(),
        email: form.elements.email.value.trim(),
        phone: form.elements.phone.value.trim(),
        interest: form.elements.interest.value,
        message: form.elements.message.value.trim(),
        link: form.elements.link.value.trim(),
        from: form.dataset.from || '',
        page: location.href,
        files: encoded
      };
      // text/plain keeps this a simple request (no CORS preflight), which Apps Script needs.
      return fetch(endpoint, { method: 'POST', body: JSON.stringify(payload) });
    }).then(function (r) { return r.json(); }).then(function (j) {
      if (!j || !j.ok) throw new Error(j && j.error || 'Server error');
      form.reset();
      say('Thanks, we got it. We’ll reply within one business day.', 'ok');
    }).catch(function () {
      say('Something went wrong sending that. Please try again, or write to tarun@biztandemstudio.com.', 'err');
    }).then(function () { btn.disabled = false; });
  });
})();
