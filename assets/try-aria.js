// "Try Aria": talk to the AI receptionist in the browser (Vapi web call), or ask her to call your phone.
// Config lives on #try-aria:
//   data-vapi-key   Vapi PUBLIC key (safe in a web page; restrict it to this domain in the Vapi dashboard)
//   data-assistant  the front-desk assistant id
//   data-callback   base URL of the receptionist server (POST /demo-callback)
(function () {
  var root = document.getElementById('try-aria');
  if (!root) return;
  var key = root.dataset.vapiKey, assistant = root.dataset.assistant, server = root.dataset.callback;
  var talk = root.querySelector('.try-talk'), label = root.querySelector('.try-label'), note = root.querySelector('.try-note');
  var details = root.querySelector('.try-cb'), form = root.querySelector('.cb-form'), msg = root.querySelector('.cb-msg');
  var dial = root.closest('.dial');
  var canTalk = !!(key && assistant && navigator.mediaDevices && window.isSecureContext);

  if (canTalk) { talk.hidden = false; note.hidden = false; } else { details.open = true; }
  if (!server) details.hidden = true; // no receptionist server configured: hide the callback form

  // ---- talk in the browser ----
  var vapi = null, state = 'idle';
  function setState(s, text) {
    state = s; root.dataset.state = s;
    if (dial) dial.classList.toggle('is-live', s === 'live');
    label.textContent = { idle: 'Talk to Aria now', connecting: 'Connecting…', live: 'End call' }[s];
    talk.classList.toggle('ghost', s === 'live');
    if (text) note.textContent = text;
  }
  function loadVapi() {
    return import('https://esm.sh/@vapi-ai/web@3.1.1').then(function (m) {
      var Vapi = (m.default && m.default.default) || m.default;
      var v = new Vapi(key);
      v.on('call-start', function () { setState('live', 'You\'re live with Aria. Say hi, then ask for the demo'); });
      v.on('call-end', function () { setState('idle', 'Call ended. Thanks for trying Aria'); });
      v.on('error', function (e) {
        console.warn('[try-aria]', e);
        setState('idle', 'The call dropped. Check your microphone, or have Aria call your phone instead');
      });
      return v;
    });
  }
  talk.addEventListener('click', function () {
    if (state === 'live' || state === 'connecting') { if (vapi) vapi.stop(); setState('idle', 'Call ended'); return; }
    setState('connecting', 'Allow the microphone when your browser asks');
    (vapi ? Promise.resolve(vapi) : loadVapi()).then(function (v) {
      vapi = v;
      return v.start(assistant, {
        firstMessage: 'Hi, this is Aria, BizTandem\'s AI receptionist. You\'re talking to me from our website, and this call may be recorded. What can I do for you?',
        metadata: { source: 'web' },
      });
    }).catch(function (e) {
      console.warn('[try-aria]', e);
      var denied = e && /permission|notallowed|denied/i.test(String(e.name || e.message || e));
      setState('idle', denied ? 'Aria needs your microphone. Allow it in your browser, or have her call your phone instead'
                              : 'Couldn\'t connect. Try again, or have Aria call your phone instead');
      if (server) details.open = true;
    });
  });

  // ---- have Aria call you ----
  var openedAt = Date.now();
  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var send = form.querySelector('.cb-send');
    var f = form.elements;
    var data = { name: f.name.value.trim(), phone: f.phone.value.trim(), consent: f.consent.checked,
                 website: f.website.value, openedAt: openedAt };
    var digits = data.phone.replace(/\D/g, '');
    if (!(digits.length === 10 || (digits.length === 11 && digits[0] === '1'))) { show('Please enter a 10-digit US phone number', true); f.phone.focus(); return; }
    if (!data.consent) { show('Please tick the box to agree to the call', true); return; }
    send.disabled = true; show('Requesting your call…');
    fetch(server.replace(/\/$/, '') + '/demo-callback', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
    }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (res) {
        if (res.ok) { show('Aria is calling you now from a New Jersey number. Pick up and say hi'); form.reset(); }
        else { show(res.j.error || 'Something went wrong. Please try again', true); send.disabled = false; }
      })
      .catch(function () { show('Couldn\'t reach Aria right now. Please try again in a minute', true); send.disabled = false; });
  });
  function show(text, bad) { msg.textContent = text; msg.classList.toggle('bad', !!bad); }
})();
