// "Try Aria": talk to the AI receptionist in the browser (Vapi web call), type to her (text chat through our
// server's POST /chat, same assistant), or ask her to call your phone.
// Config lives on #try-aria:
//   data-vapi-key   Vapi PUBLIC key (safe in a web page; restrict it to this domain in the Vapi dashboard)
//   data-assistant  the front-desk assistant id
//   data-callback   base URL of the receptionist server (POST /demo-callback, POST /chat, POST /chat/end)
// Links to #chat (or with data-open-chat) open the Type tab. On localhost, ?api=http://localhost:8791 points
// the page at a local receptionist server for testing.
(function () {
  var root = document.getElementById('try-aria');
  if (!root) return;
  var key = root.dataset.vapiKey, assistant = root.dataset.assistant, server = root.dataset.callback;
  var localApi = new URLSearchParams(location.search).get('api');
  if (localApi && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) server = localApi;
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

  // ---- Talk / Type tabs ----
  var tabs = Array.prototype.slice.call(root.querySelectorAll('.try-modes [role=tab]'));
  var panes = { voice: document.getElementById('try-voice'), chat: document.getElementById('try-chat') };
  function setMode(mode, focus) {
    tabs.forEach(function (t) {
      var on = t.dataset.mode === mode;
      t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1;
      if (on && focus) t.focus();
    });
    panes.voice.hidden = mode !== 'voice'; panes.chat.hidden = mode !== 'chat';
    if (dial) dial.classList.toggle('is-chat', mode === 'chat');
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { setMode(t.dataset.mode); });
    t.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault(); setMode(tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length].dataset.mode, true);
    });
  });
  if (!server) { tabs[1].hidden = true; return; } // no receptionist server: voice only

  // ---- Type: text chat with Aria ----
  var chat = panes.chat, log = chat.querySelector('.chat-log'), cform = chat.querySelector('.chat-form');
  var box = cform.elements.text, sendBtn = cform.querySelector('.chat-send'), starts = chat.querySelector('.chat-starts');
  var api = server.replace(/\/$/, ''), STORE = 'bt-aria-chat', busy = false, chatOpened = Date.now();
  var saved = null; try { saved = JSON.parse(sessionStorage.getItem(STORE) || 'null'); } catch (e) {}
  var sid = saved && saved.sid || null, msgs = saved && saved.msgs || [];

  function bubble(who, text, extra) {
    var li = document.createElement('li');
    li.className = 'msg from-' + who + (extra ? ' ' + extra : '');
    if (who === 'aria') { var w = document.createElement('span'); w.className = 'msg-who mono'; w.textContent = 'Aria'; li.appendChild(w); }
    var p = document.createElement('p'); p.textContent = text; li.appendChild(p);
    log.appendChild(li); log.scrollTop = log.scrollHeight;
    return li;
  }
  function remember() { try { sessionStorage.setItem(STORE, JSON.stringify({ sid: sid, msgs: msgs.slice(-60) })); } catch (e) {} }
  msgs.forEach(function (m) { bubble(m.who, m.text); });
  if (msgs.length) { starts.hidden = true; setMode('chat'); } // a chat in progress: reopen it

  function grow() { box.style.height = 'auto'; box.style.height = Math.min(box.scrollHeight, 132) + 'px'; }
  box.addEventListener('input', grow);
  box.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); cform.requestSubmit ? cform.requestSubmit() : send(); }
  });
  starts.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    box.value = b.textContent; send();
  });
  cform.addEventListener('submit', function (e) { e.preventDefault(); send(); });

  function send() {
    var text = box.value.trim();
    if (!text || busy) return;
    busy = true; sendBtn.disabled = true; starts.hidden = true;
    bubble('visitor', text); msgs.push({ who: 'visitor', text: text }); remember();
    box.value = ''; grow();
    var wait = bubble('aria', 'Typing…', 'is-wait');
    fetch(api + '/chat', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sid: sid, text: text, website: cform.elements.website.value, openedAt: chatOpened }),
    }).then(function (r) { return r.json(); }).then(function (j) {
      wait.remove();
      if (j.sid) sid = j.sid;
      if (j.reply) { bubble('aria', j.reply); msgs.push({ who: 'aria', text: j.reply }); }
      else bubble('aria', j.error || 'Something went wrong. Please try again', 'is-err');
      remember();
    }).catch(function () {
      wait.remove();
      bubble('aria', "I can't reach the front desk right now. Try again in a minute, or use the contact form below", 'is-err');
    }).then(function () { busy = false; sendBtn.disabled = false; });
  }

  // Closing the page sends the transcript to Tarun now (if it needs him) instead of after a few quiet minutes.
  window.addEventListener('pagehide', function () {
    if (sid && navigator.sendBeacon) navigator.sendBeacon(api + '/chat/end', new Blob([JSON.stringify({ sid: sid })], { type: 'text/plain' }));
  });

  function openChat() {
    setMode('chat');
    var sec = root.closest('.stage') || document.getElementById('front-desk');
    if (sec) sec.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    setTimeout(function () { box.focus({ preventScroll: true }); }, 400);
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[data-open-chat], a[href="#chat"]'); if (!a) return;
    e.preventDefault(); window.history.replaceState(null, '', '#chat'); openChat();
  });
  if (location.hash === '#chat') openChat();
  window.addEventListener('hashchange', function () { if (location.hash === '#chat') openChat(); });
})();
