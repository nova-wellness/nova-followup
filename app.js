/* Nova Wellness — client + doctor app (static, no build step) */
(function () {
  'use strict';

  var SB_URL = 'https://yldcivkctyndbgkdydab.supabase.co';
  var SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InlsZGNpdmtjdHluZGJna2R5ZGFiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY4NDI0NjEsImV4cCI6MjExMjQxODQ2MX0.OCh6g6u7azmvy4qBo-iTLjde3u6c7WtHIqw0zHT2snk';
  var WHATSAPP = '201060713242';
  var MAIL = 'nova-clients.app';
  var LS_CLIENT = 'nova.client.v1';
  var LS_ADMIN = 'nova.admin.v1';
  var ADMIN_DAYS = 7;
  var SESSION_DAYS = 90;

  var S = {
    view: 'landing', err: '', busy: false, code: '', plan: null, session: null, installHidden: false,
    sec: '', sys: '', admin: null, rows: null, open: null, msg: '',
    streak: null, streaks: null, drop: false,
    day: null, hist: null, theme: 'blue', tab: 0, viewDay: null, prompt: null
  };

  /* ---------- helpers ---------- */
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function wa(text) { return 'https://wa.me/' + WHATSAPP + '?text=' + encodeURIComponent(text); }

  /* ---------- digits: one style across the app ---------- */
  var AR_D = /[\u0660-\u0669]/;
  function toWestern(root) {
    if (!root || !document.createTreeWalker) return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    var n;
    while ((n = w.nextNode())) {
      if (AR_D.test(n.nodeValue)) {
        n.nodeValue = n.nodeValue.replace(/[\u0660-\u0669]/g, function (d) {
          return String(d.charCodeAt(0) - 0x0660);
        });
      }
      if (n.nodeValue.indexOf('%') >= 0) {
        n.nodeValue = n.nodeValue.replace(/(\d+(?:\.\d+)?)\s*%/g, '\u2066$1%\u2069');
      }
    }
  }
  function fmt(iso) {
    if (!iso) return '';
    try {
      return new Intl.DateTimeFormat('ar-EG-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso));
    } catch (e) { return String(iso).slice(0, 10); }
  }
  function daysLeft(iso) {
    if (!iso) return 0;
    return Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000);
  }
  function initial(name) { var n = String(name || 'ن').trim(); return n.charAt(0); }

  /* ---------- theme ---------- */
  var THEMES = ['blue', 'rose', 'night', 'galaxy'];
  var THEME_NAME = { blue: 'نوفا', rose: 'ورد', night: 'ليل', galaxy: 'جالاكسي' };
  function readTheme() {
    try { var t = localStorage.getItem('nova.theme.v1'); return THEMES.indexOf(t) >= 0 ? t : 'blue'; } catch (e) { return 'blue'; }
  }
  function applyTheme(t) {
    S.theme = t;
    document.documentElement.setAttribute('data-theme', t);
    try { localStorage.setItem('nova.theme.v1', t); } catch (e) {}
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', t === 'night' ? '#0b1220' : t === 'galaxy' ? '#0a0e22' : t === 'rose' ? '#fbeef1' : '#eaf3fb');
  }
  function cycleTheme() {
    var i = THEMES.indexOf(S.theme);
    applyTheme(THEMES[(i + 1) % THEMES.length]);
    render();
  }
  function themeBtn() {
    var ic = S.theme === 'galaxy'
      ? '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.2" fill="currentColor"/><ellipse cx="12" cy="12" rx="9" ry="3.5" fill="none" stroke="currentColor" stroke-width="1.4" transform="rotate(-24 12 12)"/><g fill="currentColor"><circle cx="4.6" cy="6.2" r=".9"/><circle cx="19.4" cy="7.6" r=".7"/><circle cx="17.2" cy="18.4" r=".8"/></g></svg>'
      : S.theme === 'night'
      ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" fill="currentColor"/></svg>'
      : S.theme === 'rose'
        ? '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="2.4" fill="currentColor"/><g fill="currentColor"><ellipse cx="12" cy="6.4" rx="2.6" ry="3.1"/><ellipse cx="12" cy="17.6" rx="2.6" ry="3.1"/><ellipse cx="6.4" cy="12" rx="3.1" ry="2.6"/><ellipse cx="17.6" cy="12" rx="3.1" ry="2.6"/></g></svg>'
        : '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.4" fill="currentColor"/><g stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.4 5.4l1.6 1.6M17 17l1.6 1.6M18.6 5.4L17 7M7 17l-1.6 1.6"/></g></svg>';
    return '<button class="theme-btn" data-act="theme" aria-label="تغيير الشكل">' + ic + '<span>' + THEME_NAME[S.theme] + '</span></button>';
  }

  /* ---------- arabic ordinals ---------- */
  var ORD = ['الأول','التاني','التالت','الرابع','الخامس','السادس','السابع','التامن','التاسع','العاشر',
    'الحداشر','الاتناشر','التلتاشر','الاربعتاشر','الخمستاشر','الستاشر','السبعتاشر','التمنتاشر','التاسعاشر','العشرين',
    'الحادي والعشرين','التاني والعشرين','التالت والعشرين','الرابع والعشرين','الخامس والعشرين','السادس والعشرين','السابع والعشرين','التامن والعشرين','التاسع والعشرين','التلاتين'];
  function ordinal(n) { n = Math.round(Number(n) || 1); return ORD[Math.max(0, Math.min(ORD.length - 1, n - 1))]; }
  function weekdayAr(iso) {
    if (!iso) return '';
    var d = new Date(iso + 'T00:00:00');
    if (isNaN(d.getTime())) return '';
    return ['الأحد','الاتنين','التلات','الأربع','الخميس','الجمعة','السبت'][d.getDay()];
  }
  function addDays(iso, n) {
    var d = new Date(iso + 'T00:00:00');
    d.setDate(d.getDate() + n);
    return d.toISOString().slice(0, 10);
  }
  function pctOf(ticks, items) {
    items = Number(items) || 5;
    var n = (ticks || []).length;
    return Math.round(100 * n / Math.max(items, 1));
  }
  function pctWord(p) {
    if (p >= 100) return 'كاملة';
    if (p >= 70) return 'تمام';
    if (p >= 40) return 'نص الطريق';
    return 'بداية';
  }

  function api(path, opts) {
    opts = opts || {};
    var headers = { apikey: SB_KEY, 'Content-Type': 'application/json' };
    if (opts.token) headers.Authorization = 'Bearer ' + opts.token;
    return fetch(SB_URL + path, {
      method: opts.method || 'GET',
      headers: headers,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body)
    }).then(function (res) {
      return res.text().then(function (text) {
        var data = null;
        try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }
        if (!res.ok) {
          var raw = data && (data.msg || data.message || data.error_description || data.error || data.hint);
          var err = new Error(typeof raw === 'string' ? raw : 'HTTP ' + res.status);
          err.status = res.status;
          throw err;
        }
        return data;
      });
    });
  }

  function arabicError(message) {
    var m = String(message || '').toLowerCase();
    if (m.indexOf('already registered') >= 0 || m.indexOf('user already') >= 0) return 'الاسم ده محجوز. جرّبي اسم تاني.';
    if (m.indexOf('invalid login') >= 0) return 'الاسم أو الـ PIN غلط.';
    if (m.indexOf('bad_pin') >= 0) return 'الـ PIN لازم ٤ أرقام.';
    if (m.indexOf('password') >= 0) return 'الـ PIN لازم ٤ أرقام.';
    if (m.indexOf('bad_code') >= 0) return 'الكود مش صح. راجعي الكود اللي د. أمنية بعتته.';
    if (m.indexOf('username_taken') >= 0) return 'الاسم ده محجوز. جرّبي اسم تاني.';
    if (m.indexOf('already') >= 0) return 'انت مسجّلة قبل كده. سجّلي دخول من تحت.';
    if (m.indexOf('failed to fetch') >= 0 || m.indexOf('networkerror') >= 0) return 'النت قطع. جرّبي تاني.';
    return 'حصلت مشكلة، جرّبي تاني.';
  }

  /* ---------- api calls ---------- */
  function signUp(username, password) {
    var email = username + '@' + MAIL;
    return api('/auth/v1/signup', { method: 'POST', body: { email: email, password: password } })
      .then(function (d) {
        if (!d || !d.access_token) {
          return signIn(email, password);
        }
        return sessionFrom(d, email);
      });
  }
  function signIn(email, password) {
    return api('/auth/v1/token?grant_type=password', { method: 'POST', body: { email: email, password: password } })
      .then(function (d) { return sessionFrom(d, email); });
  }
  function sessionFrom(d, email) {
    var exp = d && d.expires_at ? Number(d.expires_at) * 1000 : (Date.now() + ((d && d.expires_in ? Number(d.expires_in) : 3600) * 1000));
    return {
      token: d.access_token, refresh: d.refresh_token || '', exp: exp,
      uid: d.user && d.user.id ? d.user.id : '', email: email, seen: Date.now()
    };
  }
  function needsRefresh(s) { return !s || !s.refresh || !s.exp || (s.exp - Date.now()) < 300000; }
  function refreshSession(s) {
    if (!s || !s.refresh) return Promise.reject(new Error('no_refresh'));
    return api('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: s.refresh } })
      .then(function (d) {
        var n = sessionFrom(d, s.email);
        if (!n.uid) n.uid = s.uid;
        saveClient(n);
        return n;
      });
  }
  function withFreshSession(s) {
    if (!needsRefresh(s)) return Promise.resolve(s);
    return refreshSession(s).catch(function () { return s; });
  }
  function planWithRetry(s) {
    return myPlan(s.token).catch(function (e) {
      var msg = String((e && e.message) || '').toLowerCase();
      if (e && (e.status === 401 || msg.indexOf('jwt') >= 0 || msg.indexOf('expired') >= 0)) {
        return refreshSession(s).then(function (n) { S.session = n; return myPlan(n.token); });
      }
      throw e;
    });
  }
  function keepSessionFresh() {
    var s = readClient();
    if (!s || !s.refresh || !needsRefresh(s)) return;
    refreshSession(s).catch(function () {});
  }
  function codeOk(code) { return api('/rest/v1/rpc/nova_code_ok', { method: 'POST', body: { p: code } }); }
  function join(code, name, token) { return api('/rest/v1/rpc/nova_join', { method: 'POST', body: { p: code, nm: name }, token: token }); }
  function pinGate(un, pin) { return api('/rest/v1/rpc/nova_pin_gate', { method: 'POST', body: { p_uname: un, p_pin: pin } }); }
  function pinSet(pin, token) { return api('/rest/v1/rpc/nova_pin_set', { method: 'POST', body: { p_pin: pin }, token: token }); }
  function adminSetPin(token, id, pin) { return api('/rest/v1/rpc/nova_admin_setpin', { method: 'POST', body: { p_token: token, p_id: id, p_pin: pin } }); }
  function tempPw() { return 'n' + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2) + Date.now().toString(36); }
  function triesLeft(n) {
    if (n <= 0) return 'دي آخر محاولة قبل ما نقفل الحساب ربع ساعة.';
    if (n === 1) return 'فاضل محاولة واحدة قبل القفل.';
    if (n === 2) return 'فاضل محاولتين قبل القفل.';
    return 'فاضل ' + n + ' محاولات قبل القفل.';
  }
  function myPlan(token) { return api('/rest/v1/rpc/nova_my_plan', { method: 'POST', body: {}, token: token }); }
  function adminLogin(code) { return api('/rest/v1/rpc/nova_admin_login', { method: 'POST', body: { p_code: code } }); }
  function allRows(token) { return api('/rest/v1/rpc/nova_admin_rows', { method: 'POST', body: { p_token: token } }); }
  function patchRow(token, id, body) { return api('/rest/v1/rpc/nova_admin_patch', { method: 'POST', body: { p_token: token, p_id: id, p_body: body } }); }
  function setClientPassword(token, id, pw) { return api('/rest/v1/rpc/nova_admin_setpw', { method: 'POST', body: { p_token: token, p_id: id, p_new: pw } }); }
  function rotateCode(token, code) { return api('/rest/v1/rpc/nova_admin_rotate', { method: 'POST', body: { p_token: token, p_code: code } }); }
  function newAdminCode(token) { return api('/rest/v1/rpc/nova_admin_newcode', { method: 'POST', body: { p_token: token } }); }
  function adminLogout(token) { return api('/rest/v1/rpc/nova_admin_logout', { method: 'POST', body: { p_token: token } }); }

  /* ---------- session storage ---------- */
  function saveClient(s) { try { localStorage.setItem(LS_CLIENT, JSON.stringify(s)); } catch (e) {} }
  function readClient() {
    try {
      var raw = localStorage.getItem(LS_CLIENT);
      if (!raw) return null;
      var o = JSON.parse(raw);
      if (!o || !o.token) return null;
      return o;
    } catch (e) { return null; }
  }
  function clearClient() { try { localStorage.removeItem(LS_CLIENT); } catch (e) {} }
  function saveAdmin(s) {
    try { localStorage.setItem(LS_ADMIN, JSON.stringify({ token: s.token, until: Date.now() + ADMIN_DAYS * 86400000 })); } catch (e) {}
  }
  function readAdmin() {
    try {
      var raw = localStorage.getItem(LS_ADMIN);
      if (!raw) return null;
      var o = JSON.parse(raw);
      if (!o || !o.token || !o.until || o.until < Date.now()) { localStorage.removeItem(LS_ADMIN); return null; }
      return o;
    } catch (e) { return null; }
  }
  function clearAdmin() { try { localStorage.removeItem(LS_ADMIN); } catch (e) {} }

  /* ---------- ui atoms ---------- */
  function toast(text) {
    var t = $('toast');
    if (!t) return;
    t.textContent = text;
    t.className = 'toast show';
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.className = 'toast'; }, 2600);
  }

  var ICONS = {
    sport: '<svg viewBox="0 0 24 24"><path d="M4 9v6M20 9v6M7 12h10M5.5 9v6M18.5 9v6"/></svg>',
    gain: '<svg viewBox="0 0 24 24"><path d="M4 17l5-5 3 3 7-7"/><path d="M14 8h5v5"/></svg>',
    tips: '<svg viewBox="0 0 24 24"><path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.5.4.8 1 .8 1.6V16h5.4v-.5c0-.6.3-1.2.8-1.6A6 6 0 0 0 12 3z"/></svg>',
    diets: '<svg viewBox="0 0 24 24"><path d="M4 12h16"/><path d="M6 12a6 6 0 0 0 12 0"/><path d="M9 7c0-1.2 1-1.6 1-2.6M13 7c0-1.2 1-1.6 1-2.6"/></svg>',
    lock: '<svg viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="10" rx="3"/><path d="M8 10V7.5a4 4 0 0 1 8 0V10"/></svg>',
    back: '<svg viewBox="0 0 24 24" style="width:14px;height:14px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round"><path d="M9 6l6 6-6 6"/></svg>',
    berry: '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="br-f" d="M12 21.4c-4.3-2.5-7.2-6.2-7.2-9.6 0-2.8 2.7-4.7 7.2-4.7s7.2 1.9 7.2 4.7c0 3.4-2.9 7.1-7.2 9.6z"/><path class="br-l" d="M12 7.1C10.7 5.3 8.9 4.6 7.4 4.9c1 .9 1.7 2 1.9 2.7M12 7.1c1.3-1.8 3.1-2.5 4.6-2.2-1 .9-1.7 2-1.9 2.7" fill="none" stroke-width="1.5" stroke-linecap="round"/><g class="br-s"><circle cx="10" cy="11.2" r=".75"/><circle cx="14" cy="11.6" r=".75"/><circle cx="12" cy="14" r=".75"/><circle cx="9.4" cy="15.6" r=".65"/><circle cx="14.6" cy="15.2" r=".65"/></g></svg>',
    wa: '<svg viewBox="0 0 24 24" style="width:18px;height:18px;fill:currentColor;stroke:none"><path d="M12 2a10 10 0 0 0-8.5 15.2L2 22l4.9-1.4A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.2 1.2-1.7 1.2-.4 0-1 .1-3.2-.9-2.7-1.2-4.4-4-4.5-4.2-.1-.2-1.1-1.5-1.1-2.8 0-1.3.7-2 .9-2.2.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 1.9c.1.2.1.4 0 .5l-.4.6c-.1.2-.3.3-.1.6.1.3.6 1.1 1.3 1.7.9.8 1.6 1 1.9 1.2.2.1.4.1.6-.1l.8-1c.2-.2.3-.2.5-.1l1.8.9c.2.1.4.2.4.3.1.2.1.7-.1 1.2z"/></svg>'
  };

  function monogram(name) { return '<div class="mono">' + esc(initial(name)) + '</div>'; }

  function topbar(name, sub, action) {
    return '<div class="bar">' + monogram(name) +
      '<div class="bar-id"><span class="bar-name">' + esc(name) + '</span><span class="bar-sub">' + esc(sub) + '</span></div>' +
      (action || '') + '</div>';
  }

  function backBtn(label, act) {
    return '<button class="back" data-act="' + act + '">' + ICONS.back + '<span>' + esc(label) + '</span></button>';
  }

  /* ---------- views: client ---------- */
  function viewLanding() {
    return '<div class="page">' +
      '<div class="hero hero-land">' +
        '<div class="brandline"><span class="ring">ن</span>' +
          '<span class="wordmark"><b>NOVA WELLNESS</b><span>نوفا ويلنس</span></span></div>' +
        '<h1>متابعتك مع<br>د. أمنية</h1>' +
        '<p>نظامك الغذائي، تمارينك، ونصايحك في مكان واحد. الكود اللي د. أمنية بعتته هو مفتاحك.</p>' +
        '<div class="docbar"><div class="doc-av">أ</div>' +
          '<div class="doc-t"><b>د. أمنية</b><span>أخصائية تغذية علاجية · متابعة أونلاين</span></div>' +
          '<span class="dot-live" style="margin-inline-start:auto"></span></div>' +
      '</div>' +
      '<button class="cta" data-act="go" data-val="code">عندي كود من د. أمنية</button>' +
      '<button class="cta ghost" data-act="go" data-val="login">عندي حساب بالفعل</button>' +
      '<div class="value">' +
        '<div class="vcard">' + ICONS.diets + '<span>نظامك</span></div>' +
        '<div class="vcard">' + ICONS.sport + '<span>تمارينك</span></div>' +
        '<div class="vcard">' + ICONS.tips + '<span>نصايحك</span></div>' +
      '</div>' +
      '<button class="link-btn" data-act="go" data-val="alogin">دخول د. أمنية</button>' +
      '<p class="foot">للمتابعة فقط، ومش بديل عن زيارة الطبيب.<br>نوفا ويلنس · د. أمنية · متابعة أونلاين</p>' +
    '</div>';
  }

  function viewCode() {
    return '<div class="page">' + backBtn('رجوع', 'go:landing') +
      '<div class="hero" style="padding:20px 18px 22px">' +
        '<div class="brandline"><span class="ring">ن</span>' +
          '<span class="wordmark"><b>NOVA WELLNESS</b><span>الخطوة الأولى</span></span></div>' +
        '<h1 style="font-size:25px">اكتبي الكود</h1>' +
        '<p>الكود اللي وصلك من د. أمنية على واتساب.</p>' +
      '</div>' +
      '<div class="card">' +
        '<label class="field"><span class="lbl">الكود</span>' +
          '<input id="code" class="input code-input" dir="ltr" placeholder="NOVA-XXXX-XXXX" autocomplete="off" value="' + esc(S.code) + '"></label>' +
        '<span class="hint">مثال: NOVA-XXXX-XXXX</span>' +
        (S.err ? '<div class="alert">' + esc(S.err) + '</div>' : '') +
        '<button class="cta" data-act="codecheck"' + (S.busy ? ' disabled' : '') + '>' + (S.busy ? 'بنتأكد…' : 'كمّلي') + '</button>' +
      '</div>' +
      '<p class="foot">الكود بيستخدم مرة واحدة لعمل حساب، ومش باسورد.</p>' +
    '</div>';
  }

  function viewSignup() {
    return '<div class="page">' + backBtn('رجوع', 'go:code') +
      '<div class="hero" style="padding:20px 18px 22px">' +
        '<div class="brandline"><span class="ring">ن</span>' +
          '<span class="wordmark"><b>NOVA WELLNESS</b><span>حسابك الجديد</span></span></div>' +
        '<h1 style="font-size:25px">اعملي حسابك</h1>' +
        '<p>الاسم اللي هتشوفيه في التطبيق، واسم دخول ورقم سري من ٤ أرقام تختاريهم انتي.</p>' +
      '</div>' +
      '<div class="card">' +
        '<label class="field"><span class="lbl">اسمك</span>' +
          '<input id="nm" class="input" placeholder="مثال: سارة" autocomplete="name" value="' + esc(S.nm || '') + '"></label>' +
        '<label class="field"><span class="lbl">اسم المستخدم</span>' +
          '<input id="un" class="input" dir="ltr" placeholder="sara" autocomplete="off" value="' + esc(S.un || '') + '">' +
          '<span class="hint">حروف إنجليزي وأرقام، ٣ حروف على الأقل</span></label>' +
        '<label class="field"><span class="lbl">الـ PIN</span>' +
          '<input id="pin" class="input pin-input" type="tel" inputmode="numeric" maxlength="4" pattern="[0-9]{4}" dir="ltr" autocomplete="new-password" value=""></label>' +
        '<span class="hint">٤ أرقام تحفظيها. هي اللي هتدخلي بيها بعد كده.</span>' +
        (S.err ? '<div class="alert">' + esc(S.err) + '</div>' : '') +
        '<button class="cta" data-act="signup"' + (S.busy ? ' disabled' : '') + '>' + (S.busy ? 'بنعمل الحساب…' : 'افتحي متابعتي') + '</button>' +
      '</div>' +
    '</div>';
  }

  function viewLogin() {
    return '<div class="page">' + backBtn('رجوع', 'go:landing') +
      '<div class="hero" style="padding:20px 18px 22px">' +
        '<div class="brandline"><span class="ring">ن</span>' +
          '<span class="wordmark"><b>NOVA WELLNESS</b><span>أهلاً بيكي تاني</span></span></div>' +
        '<h1 style="font-size:25px">دخول</h1>' +
        '<p>اسم المستخدم والـ PIN اللي عملتيهم بنفسك.</p>' +
      '</div>' +
      '<div class="card">' +
        '<label class="field"><span class="lbl">اسم المستخدم</span>' +
          '<input id="un" class="input" dir="ltr" autocomplete="username" value="' + esc(S.un || '') + '"></label>' +
        '<label class="field"><span class="lbl">الـ PIN</span>' +
          '<input id="pin" class="input pin-input" type="tel" inputmode="numeric" maxlength="4" pattern="[0-9]{4}" dir="ltr" autocomplete="current-password" value=""></label>' +
        (S.err ? '<div class="alert">' + esc(S.err) + '</div>' : '') +
        '<button class="cta" data-act="login"' + (S.busy ? ' disabled' : '') + '>' + (S.busy ? 'بندخل…' : 'دخول') + '</button>' +
      '</div>' +
      '<div class="card tight">' +
        '<p class="muted">نسيتي الـ PIN؟ كلّمي د. أمنية على واتساب وهي هتعملك PIN مؤقت تدخلي بيه، وبعدها تغيّريه من عندك.</p>' +
        '<a class="cta sm wa" href="' + wa('أهلاً د. أمنية، نسيت الـ PIN بتاع تطبيق نوفا. اسم المستخدم بتاعي: ' + (S.un || '—')) + '">' + ICONS.wa + 'كلّمي د. أمنية على واتساب</a>' +
      '</div>' +
    '</div>';
  }

  function ringSVG(left) {
    var total = 30;
    var pct = Math.max(0, Math.min(1, left / total));
    var r = 31, c = 2 * Math.PI * r;
    var dash = (c * pct).toFixed(1);
    return '<div class="ring-wrap"><svg viewBox="0 0 74 74" width="74" height="74">' +
      '<circle cx="37" cy="37" r="' + r + '" fill="none" stroke="rgba(255,255,255,.75)" stroke-width="5"/>' +
      '<circle cx="37" cy="37" r="' + r + '" fill="none" stroke="#1d6fa8" stroke-width="5" stroke-linecap="round" ' +
        'stroke-dasharray="' + dash + ' ' + c.toFixed(1) + '"/></svg>' +
      '<div style="text-align:center"><div class="num">' + left + '</div><div class="unit">يوم</div></div></div>';
  }

  function berryIcon(cls) {
    return '<span class="berry' + (cls ? ' ' + cls : '') + '">' + ICONS.berry + '</span>';
  }

  function streakCard() {
    var st = S.streak || { streak: 0, total: 0, today_done: false, last_day: null };
    var marks = [7, 30, 60, 100];
    var shelf = '';
    for (var i = 0; i < marks.length; i++) {
      var hit = st.streak >= marks[i];
      shelf += '<span class="ms' + (hit ? ' hit' : '') + '">' + berryIcon('xs') + '<b>' + marks[i] + '</b></span>';
    }
    var gap = false;
    if (st.last_day && !st.today_done) {
      var ld = new Date(st.last_day + 'T00:00:00');
      var diff = Math.round((new Date().setHours(0,0,0,0) - ld.getTime()) / 86400000);
      gap = diff > 1;
    }
    var line = '';
    if (st.today_done) line = '<p class="streak-line ok">تمام، النهاردة محسوبة. نتقابل بكرة.</p>';
    else if (gap) line = '<p class="streak-line">البداية من النهاردة، ومفيش حاجة ضاعت. الفراولة اللي كسبتيها لسه معاكي.</p>';
    else if (st.streak > 0) line = '<p class="streak-line">كمّلي النهاردة وسلسلتك تكبر.</p>';
    else line = '<p class="streak-line">أول فراولة بتتبني من النهاردة.</p>';

    return '<div class="streak' + (S.drop ? ' dropping' : '') + '">' +
      (S.drop ? '<span class="berry-drop">' + ICONS.berry + '</span>' : '') +
      '<div class="streak-head">' +
        '<div class="streak-count">' + berryIcon('lg') + '<span class="streak-num">' + (st.total || 0) + '</span>' +
          '<span class="streak-lbl">فراولة</span></div>' +
        '<div class="streak-streak"><b>' + (st.streak || 0) + '</b><span>يوم ورا بعض</span></div>' +
      '</div>' +
      line +
      (S.day && S.day.plan
        ? (st.today_done
            ? '<div class="streak-done">' + berryIcon('xs') + '<span>اتسجلت النهاردة · ' + ((st.today_pct == null ? 0 : st.today_pct)) + '%</span></div>'
            : '<p class="streak-hint">علّمي الوجبات فوق، وأقفلي اليوم من كارت النهاردة.</p>')
        : (st.today_done
            ? '<div class="streak-done">' + berryIcon('xs') + '<span>اتسجلت النهاردة</span></div>'
            : '<button class="cta streak-btn" data-act="checkin">التزمت النهاردة</button>')) +
      '<div class="milestones">' + shelf + '</div>' +
    '</div>';
  }

  function goalLabel(id) {
    var map = (S.day && S.day.labels) || {};
    return map[id] || id;
  }

  function planChip() {
    var d = S.day || {};
    if (!d.plan) return '';
    return '<span class="plan-chip">' + esc(d.plan.label) + '</span>';
  }

  function mealRow(meal, i, ticks, closed, withTick) {
    var on = (ticks || []).indexOf(i) >= 0;
    var tick = withTick
      ? '<button class="tick' + (on ? ' on' : '') + '" data-act="tick" data-val="' + i + '"' +
          (closed ? ' disabled' : '') + ' aria-label="' + esc(meal.s) + '">' +
          (on ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>' : '') +
        '</button>'
      : '';
    return '<div class="mealrow' + (on ? ' on' : '') + '">' + tick +
      '<span class="meal-t"><b>' + esc(meal.s) + '</b>' +
        '<span class="meal-n">' + esc(meal.n) + '</span>' +
        '<span class="meal-q">' + esc(meal.q) + '</span></span>' +
    '</div>';
  }

  function weightCard() {
    var goals = (S.day && S.day.goals) || [];
    var out = '<div class="wcard"><h3>خطتك بتتظبط على وزنك</h3>' +
      '<p class="muted">اكتبي وزنك من غير خضاضة، وهنختارلك الخطة المناسبة. ولو معاكي نسبة العضل من InBody اكتبيها كمان.</p>' +
      '<div class="wrow">' +
        '<label class="field"><span class="lbl">وزنك (كجم)</span>' +
          '<input id="wt" class="input" dir="ltr" inputmode="decimal" placeholder="95" value="' + esc(String((S.day && S.day.weight) || '')) + '"></label>' +
        '<label class="field"><span class="lbl">العضل % (اختياري)</span>' +
          '<input id="mu" class="input" dir="ltr" inputmode="decimal" placeholder="38" value="' + esc(String((S.day && S.day.muscle_pct) || '')) + '"></label>' +
      '</div>' +
      (S.err ? '<div class="alert">' + esc(S.err) + '</div>' : '') +
      '<button class="cta" data-act="weight"' + (S.busy ? ' disabled' : '') + '>اعرفي خطتي</button>';
    if (goals.length) {
      out += '<p class="muted" style="margin-top:14px">أو اختاري هدف جاهز:</p><div class="chipwrap">';
      for (var i = 0; i < goals.length; i++) {
        out += '<button class="pick" data-act="pickplan" data-val="' + esc(goals[i]) + '">' + esc(goalLabel(goals[i])) + '</button>';
      }
      out += '</div>';
    }
    out += '</div>';
    return out;
  }

  function dayCard() {
    var d = S.day || {};
    var st = S.streak || {};
    if (!d.plan || !d.day) return '<div class="daycard">' + weightCard() + '</div>';
    var meals = d.day.meals || [];
    var ticks = st.ticks || [];
    var open = pctOf(ticks, d.items);
    var closed = !!st.today_done;
    var shown = closed ? (st.today_pct == null ? open : st.today_pct) : open;
    var date = d.today || '';
    var out = '<div class="daycard">' +
      '<div class="day-head">' +
        '<div class="day-no"><span class="eyebrow">النهاردة</span>' +
          '<b>الأسبوع ' + ordinal(d.week) + '</b><span class="daydot">·</span><b>اليوم ' + ordinal(d.day_index) + '</b></div>' +
        '<div class="day-date">' + esc(weekdayAr(date)) + ' ' + esc(fmt(date)) + '</div>' +
      '</div>' +
      '<div class="day-theme"><span>' + esc(d.day.theme || '') + '</span>' + planChip() + '</div>' +
      '<div class="meals">';
    for (var i = 0; i < meals.length; i++) out += mealRow(meals[i], i, ticks, closed, true);
    out += '</div>';
    if (d.day.note) out += '<p class="day-note">' + esc(d.day.note) + '</p>';
    out += '<div class="pctwrap"><div class="pctbar"><span style="width:' + shown + '%"></span></div>' +
      '<div class="pctnum"><b>' + shown + '%</b><span>' + (closed ? (shown >= 70 ? 'محسوبة' : 'مسجلة') : 'لسه مفتوحة') + '</span></div></div>';
    if (closed) {
      out += '<div class="streak-done">' + berryIcon('xs') + '<span>' +
        (shown >= 70 ? 'اليوم اتقفل ونزلت فراولة' : 'اليوم اتسجل، والفراولة محتاجة ٧٠٪') + '</span></div>';
    } else {
      out += '<button class="cta streak-btn" data-act="close"' + (S.busy ? ' disabled' : '') + '>' +
        'اقفلي اليوم' + (open >= 70 ? ' وخدي الفراولة' : '') + '</button>';
    }
    out += '<div class="dayfoot"><button class="link-btn" data-act="past">شوفي الأيام اللي فاتت</button>' +
      '<button class="link-btn" data-act="go" data-val="plan">خطتي كاملة</button></div></div>';
    return out;
  }

  function markSVG() {
    return '<svg viewBox="0 0 64 64" width="36" height="36" aria-hidden="true">' +
      '<defs><linearGradient id="instmark" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0" stop-color="#eaf6ff"/><stop offset="1" stop-color="#a9d2f4"/></linearGradient></defs>' +
      '<rect width="64" height="64" rx="16" fill="url(#instmark)"/>' +
      '<circle cx="32" cy="32" r="21" fill="none" stroke="#d8a94b" stroke-width="1.8" opacity=".9"/>' +
      '<text x="32" y="43" font-size="30" text-anchor="middle" fill="#123a58" font-family="serif">ن</text></svg>';
  }

  function installCard() {
    if (S.installed) return '';
    if (S.installHidden) {
      return '<p class="install-quiet">لو حبيتي تحطي التطبيق على شاشتك، من قائمة المتصفح.</p>';
    }
    var head = '<div class="inst-top"><span class="inst-mark">' + markSVG() + '</span>' +
      '<div class="inst-txt"><h3>خليها على شاشتك</h3>' +
      '<p class="muted">أيقونة نوفا تفضل قدامك، وتفتح على طول من غير متصفح.</p></div></div>';
    if (S.iosHint) {
      return '<div class="card installcard">' + head +
        '<ol class="inst-steps">' +
          '<li><span class="n">١</span><span>دوسي على زر المشاركة في سفاري — المربع اللي فيه سهم لفوق.</span></li>' +
          '<li><span class="n">٢</span><span>اختاري «إضافة إلى الشاشة الرئيسية».</span></li>' +
          '<li><span class="n">٣</span><span>دوسي «إضافة»، وهتلاقي أيقونة نوفا على شاشتك.</span></li>' +
        '</ol>' +
        '<button class="link-btn quiet" data-act="dismissinstall">تمام، فهمت</button></div>';
    }
    if (!S.installEvent) return '';
    return '<div class="card installcard">' + head +
      '<button class="cta install" data-act="install">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v11m0 0l-4-4m4 4l4-4M5 17v2a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
      'ثبّتيها على شاشتي</button>' +
      '<button class="link-btn quiet" data-act="dismissinstall">مش دلوقتي</button></div>';
  }

  function dotsRow() {
    var names = ['النهاردة', 'خطتي', 'رياضة', 'زيادة وزن', 'نصايح'];
    var out = '<div class="dots">';
    for (var i = 0; i < names.length; i++) {
      out += '<button class="dot' + (S.tab === i ? ' on' : '') + '" data-act="tab" data-val="' + i + '" aria-label="' + names[i] + '"></button>';
    }
    out += '</div><p class="swipehint">اسحبي يمين أو شمال بين صفحاتك</p>';
    return out;
  }

  function viewHome() {
    var p = S.plan || {};
    var left = daysLeft(p.expires_at);
    var tip = p.tips && p.tips.blocks && p.tips.blocks[0] ? p.tips.blocks[0].items[0] : '';
    var secs = [];
    if (p.sport) secs.push({ k: 'sport', t: 'الرياضة والتخسيس', s: 'Movement', line: 'حركة بسيطة بتفرق' });
    if (p.gain) secs.push({ k: 'gain', t: 'زيادة الوزن', s: 'Healthy gain', line: 'خطة بناء صح' });
    if (p.tips) secs.push({ k: 'tips', t: 'نصائح', s: 'Daily tips', line: 'حاجات صغيرة بتفرق' });

    var out = '<div class="page">' +
      topbar(p.name || 'عميلة', 'Nova Wellness', themeBtn() + '<button class="icon-btn" data-act="logout">خروج</button>') +
      '<div class="hero compact">' +
        ringSVG(left > 0 ? left : 0) +
        '<div class="brandline" style="margin-bottom:8px"><span class="ring">ن</span>' +
          '<span class="wordmark"><b>NOVA WELLNESS</b><span>خطتك مع د. أمنية</span></span></div>' +
        '<h1 style="font-size:23px;max-width:64%">أهلاً يا ' + esc(p.name || '') + '</h1>' +
        '<div class="hero-meta"><span class="pill gold">باقي ' + (left > 0 ? left + ' يوم' : 'خلص') + '</span>' +
          (p.joined_at ? '<span class="pill">بدأنا ' + esc(fmt(p.joined_at)) + '</span>' : '') + '</div>' +
      '</div>' +
      dayCard() +
      streakCard();

    if (S.err) out += '<div class="alert">' + esc(S.err) + '</div>';
    if (tip) {
      out += '<div class="tip"><span class="tip-label">نصيحة النهاردة</span><p>' + esc(tip) + '</p></div>';
    }
    if (p.note) {
      out += '<div class="card note-card"><div class="note-av">أ</div><div><h3 style="margin:0 0 4px">كلمة من د. أمنية</h3>' +
        '<p>' + esc(p.note) + '</p></div></div>';
    }
    if (secs.length) {
      out += '<div class="grid2">';
      for (var i = 0; i < secs.length; i++) {
        var s = secs[i];
        out += '<button class="tile" data-act="sec" data-val="' + s.k + '">' +
          '<span class="tile-ico">' + (ICONS[s.k] || ICONS.tips) + '</span>' +
          '<span class="tile-t">' + esc(s.t) + '</span>' +
          '<span class="tile-s">' + esc(s.s) + '</span>' +
          '<span class="tile-go">افتحي</span></button>';
      }
      out += '</div>';
    }

    var systems = p.systems || [];
    out += '<div class="sechead"><h2>الأنظمة الغذائية</h2><span>DIET PLANS</span></div>';
    if (systems.length) {
      out += '<p class="secintro">الأنظمة اللي فتحتها د. أمنية ليك</p>';
      for (var j = 0; j < systems.length; j++) {
        var sy = systems[j];
        out += '<button class="row" data-act="sys" data-val="' + esc(sy.id) + '">' +
          '<span class="row-t"><b>' + esc(sy.name) + '</b><span>' + esc(sy.tag) + '</span></span>' +
          '<span class="row-go">اقرأي</span></button>';
      }
    } else {
      out += '<div class="card"><p class="muted">الأنظمة الغذائية هتفتحلك لما د. أمنية تحدد نظامك بعد التقييم.</p></div>';
    }

    out += '<a class="cta wa" href="' + wa('أهلاً د. أمنية، أنا ' + (p.name || '') + ' من تطبيق نوفا') + '">' + ICONS.wa + 'كلّمي د. أمنية على واتساب</a>' +
      '<div class="card"><h3>حسابك</h3>' +
      '<p class="muted">الـ PIN بتاعك في إيدك، وتقدري تبعتلي ملخص التزامك على واتساب في أي وقت.</p>' +
      '<a class="cta sm ghost" href="' + wa(summaryText()) + '">' + ICONS.wa + 'ابعتي ملخص التزامك</a>' +
      '<button class="cta sm ghost" style="margin-top:8px" data-act="go" data-val="pw">تغيير الـ PIN</button></div>' +
      dotsRow() +
      installCard() +
      '<p class="foot">المحتوى ده إرشادي، والخطة النهائية بتتظبط على حالتك وتحاليلك مع د. أمنية.</p></div>';
    return out;
  }

  function viewPlan() {
    var d = S.day || {};
    var p = d.plan;
    var out = '<div class="page">' + topbar((S.plan && S.plan.name) || 'خطتي', 'My plan', themeBtn()) +
      backBtn('رجوع للنهاردة', 'home');
    if (!p) return out + '<div class="daycard">' + weightCard() + '</div></div>';
    out += '<div class="planhero"><span class="eyebrow">خطتك</span><h1>' + esc(p.headline || p.label) + '</h1>' +
      '<p>' + esc(p.intro) + '</p>' +
      '<div class="hero-meta">' +
      (d.weight ? '<span class="pill gold">وزنك ' + esc(String(d.weight)) + ' كجم</span>' : '') +
      '<span class="pill">بروتين حوالي <span dir="ltr">' + esc(String(p.protein)) + '</span> جم في اليوم</span></div></div>';
    if (p.suits) out += '<div class="card"><h3>مناسبة لمين</h3><p>' + esc(p.suits) + '</p></div>';
    if ((p.weeks || []).length) {
      out += '<div class="card"><h3>خط الأسبوع بأسبوع</h3><ul class="list num">';
      for (var i = 0; i < p.weeks.length; i++) out += '<li>' + esc(p.weeks[i]) + '</li>';
      out += '</ul></div>';
    }
    if ((p.days || []).length) {
      out += '<div class="card"><h3>أيام الأسبوع</h3>';
      for (var j = 0; j < p.days.length; j++) {
        out += '<div class="wkday"><b>اليوم ' + ordinal(p.days[j].n) + '</b><span>' + esc(p.days[j].theme) + '</span></div>';
      }
      out += '<p class="muted">الخطة بتلف على الأيام السبعة، وكل أسبوع بياخد ملاحظاته.</p></div>';
    }
    if ((p.mixtures || []).length) {
      out += '<div class="card"><h3>خلطات سريعة</h3>';
      for (var k = 0; k < p.mixtures.length; k++) {
        out += '<div class="mix"><b>' + esc(p.mixtures[k].name) + '</b><p>' + esc(p.mixtures[k].how) + '</p></div>';
      }
      out += '</div>';
    }
    if ((p.proteinTable || []).length) {
      out += '<div class="card"><h3>البروتين في الأكل المصري</h3><div class="ptable">';
      for (var m = 0; m < p.proteinTable.length; m++) {
        out += '<div class="prow"><span>' + esc(p.proteinTable[m].food) + '</span><b>' + esc(p.proteinTable[m].p) + '</b></div>';
      }
      out += '</div><p class="muted">أرقام تقريبية من جداول التغذية المعتادة.</p></div>';
    }
    if ((p.snacks || []).length) {
      out += '<div class="card"><h3>سناكس جاهزة</h3><ul class="list">';
      for (var q = 0; q < p.snacks.length; q++) out += '<li>' + esc(p.snacks[q]) + '</li>';
      out += '</ul></div>';
    }
    if (p.caution) out += '<div class="card warncard"><h3>قبل ما تبدأي</h3><p>' + esc(p.caution) + '</p></div>';
    out += '<div class="card"><h3>تغيير الخطة</h3><p class="muted">لو وزنك اتغير، حدّثي الوزن أو اختاري هدف تاني.</p>' + weightCard() + '</div>';
    out += dotsRow() + '</div>';
    return out;
  }

  function viewPast() {
    var d = S.day || {};
    var idx = d.day_index || 1;
    var out = '<div class="page">' + backBtn('رجوع للنهاردة', 'home') +
      '<div class="sys-hero"><span class="eyebrow">أيامك</span><h1>الأيام اللي فاتت</h1>' +
      '<p>كل يوم محفوظ بنسبته، وتقدري ترجعي له في أي وقت.</p></div>';
    if (!d.plan || idx <= 1) {
      return out + '<div class="card"><p class="muted">لسه مفيش أيام فاتت. النهاردة أول يوم في خطتك.</p></div></div>';
    }
    var hist = {};
    for (var i = 0; i < (S.hist || []).length; i++) hist[S.hist[i].day] = S.hist[i];
    out += '<div class="card">';
    for (var n = idx - 1; n >= 1; n--) {
      var iso = addDays(d.today, -(idx - n));
      var rec = hist[iso];
      var day = (d.plan.days || [])[(n - 1) % 7] || {};
      var pct = rec && rec.pct != null ? rec.pct : null;
      out += '<button class="pastrow" data-act="viewday" data-val="' + n + '">' +
        '<span class="pastnum">' + n + '</span>' +
        '<span class="pastt"><b>اليوم ' + ordinal(n) + ' · ' + esc(day.theme || '') + '</b>' +
          '<span>' + esc(weekdayAr(iso)) + ' ' + esc(fmt(iso)) + '</span></span>' +
        '<span class="pastpct' + (pct == null ? ' none' : pct >= 70 ? ' good' : ' low') + '">' +
          (pct == null ? 'مفتوح' : pct + '%') + '</span></button>';
    }
    out += '</div></div>';
    return out;
  }

  function viewDay() {
    var d = S.day || {};
    var n = Number(S.viewDay) || 1;
    var day = (d.plan && d.plan.days || [])[(n - 1) % 7] || { meals: [] };
    var iso = addDays(d.today, -(d.day_index - n));
    var rec = null;
    for (var i = 0; i < (S.hist || []).length; i++) if (S.hist[i].day === iso) rec = S.hist[i];
    var out = '<div class="page">' + backBtn('رجوع للأيام', 'past') +
      '<div class="sys-hero"><span class="eyebrow">' + esc(weekdayAr(iso)) + ' ' + esc(fmt(iso)) + '</span>' +
      '<h1>اليوم ' + ordinal(n) + '</h1><p>' + esc(day.theme || '') + '</p>' +
      (rec && rec.pct != null ? '<div class="hero-meta"><span class="pill gold">التزام ' + rec.pct + '%</span></div>' : '') +
      '</div><div class="card">';
    for (var j = 0; j < (day.meals || []).length; j++) out += mealRow(day.meals[j], j, [], true, false);
    out += '</div></div>';
    return out;
  }

  function viewPw() {
    return '<div class="page">' + backBtn('رجوع للنهاردة', 'go:home') +
      '<div class="hero" style="padding:20px 18px 22px">' +
        '<div class="brandline"><span class="ring">ن</span>' +
          '<span class="wordmark"><b>NOVA WELLNESS</b><span>حسابك</span></span></div>' +
        '<h1 style="font-size:25px">PIN جديد</h1>' +
        '<p>اختاري ٤ أرقام جديدة، واكتبيها مرتين.</p>' +
      '</div>' +
      '<div class="card">' +
        '<label class="field"><span class="lbl">الـ PIN الجديد</span>' +
          '<input id="npin" class="input pin-input" type="tel" inputmode="numeric" maxlength="4" dir="ltr" autocomplete="new-password">' +
          '<span class="hint">٤ أرقام</span></label>' +
        '<label class="field"><span class="lbl">تأكيد الـ PIN</span>' +
          '<input id="npin2" class="input pin-input" type="tel" inputmode="numeric" maxlength="4" dir="ltr" autocomplete="new-password"></label>' +
        (S.msg ? '<div class="okline">' + esc(S.msg) + '</div>' : '') +
        (S.err ? '<div class="alert">' + esc(S.err) + '</div>' : '') +
        '<button class="cta" data-act="pw"' + (S.busy ? ' disabled' : '') + '>' + (S.busy ? 'بنحفظ…' : 'احفظي الـ PIN') + '</button>' +
      '</div>' +
      '<p class="foot">الـ PIN بيتحفظ مشفّر على السيرفر ومحدش بيشوفه. لو نسيته، د. أمنية تعملك PIN مؤقت.</p></div>';
  }

  function viewExpired() {
    var p = S.plan || {};
    return '<div class="page">' +
      topbar(p.name || 'عميلة', 'Nova Wellness', '<button class="icon-btn" data-act="logout">خروج</button>') +
      '<div class="hero hero-off">' +
        '<div class="brandline"><span class="ring">ن</span>' +
          '<span class="wordmark"><b>NOVA WELLNESS</b><span>اشتراكك وقف</span></span></div>' +
        '<h1 style="font-size:26px">مدة متابعتك خلصت</h1>' +
        '<p>يا ' + esc(p.name || '') + '، متابعتك كانت لحد ' + esc(fmt(p.expires_at)) + '. كل حاجة محفوظة، ومحتاجة تجديد بس.</p>' +
      '</div>' +
      '<div class="card">' +
        '<h3>تجديد الاشتراك</h3>' +
        '<p>كلّمي د. أمنية وهي هتجدّدلك، وأول ما تجدّد هتلاقي نظامك وتمارينك ونصايحك رجعوا زي ما كانوا.</p>' +
        '<a class="cta wa" href="' + wa('أهلاً د. أمنية، عايزة أجدّد اشتراكي في نوفا (' + (p.name || '') + ')') + '">' + ICONS.wa + 'تجديد الاشتراك على واتساب</a>' +
      '</div>' +
      '<p class="foot">نوفا ويلنس · د. أمنية · متابعة أونلاين</p></div>';
  }

  function viewSection() {
    var p = S.plan || {};
    var sec = S.sec === 'sport' ? p.sport : S.sec === 'gain' ? p.gain : p.tips;
    if (!sec) return viewHome();
    var out = '<div class="page">' + backBtn('رجوع لخطتي', 'home') +
      '<div class="sys-hero"><span class="eyebrow" dir="ltr">YOUR PLAN</span>' +
        '<h1>' + esc(sec.title) + '</h1><p>' + esc(sec.intro) + '</p></div>';
    for (var i = 0; i < (sec.blocks || []).length; i++) {
      var b = sec.blocks[i];
      out += '<div class="card"><h3>' + esc(b.h) + '</h3><ul class="list num">';
      for (var k = 0; k < b.items.length; k++) out += '<li>' + esc(b.items[k]) + '</li>';
      out += '</ul></div>';
    }
    out += '<p class="foot">المحتوى ده إرشادي، والخطة النهائية بتتظبط على حالتك وتحاليلك مع د. أمنية.</p></div>';
    return out;
  }

  function viewSystem() {
    var list = (S.plan && S.plan.systems) || [];
    var sy = null;
    for (var i = 0; i < list.length; i++) if (list[i].id === S.sys) sy = list[i];
    if (!sy) return viewHome();
    var out = '<div class="page">' + backBtn('رجوع للأنظمة', 'home') +
      '<div class="sys-hero"><span class="eyebrow" dir="ltr">' + esc(sy.latin) + '</span>' +
        '<h1>' + esc(sy.name) + '</h1><p>' + esc(sy.tag) + '</p>' +
        (sy.assess ? '<span class="badge-assess">' + ICONS.lock + 'بيتفتح بعد تقييم د. أمنية</span>' : '') +
      '</div>' +
      '<div class="card"><h3>إيه هو</h3><p>' + esc(sy.what) + '</p></div>' +
      '<div class="card"><h3>لمين مناسب</h3><p>' + esc(sy.suits) + '</p>' +
        '<h3 class="h3-sub">لمين ممنوع</h3><p>' + esc(sy.avoid) + '</p></div>';

    if (sy.caution) out += '<div class="card warn"><h3>تحذير مهم</h3><p>' + esc(sy.caution) + '</p></div>';

    out += '<div class="card"><h3>قواعد الأكل</h3><ul class="list num">';
    for (var r = 0; r < (sy.rules || []).length; r++) out += '<li>' + esc(sy.rules[r]) + '</li>';
    out += '</ul></div>';

    if (sy.day && sy.day.length) {
      out += '<div class="card"><h3>يوم نموذجي</h3><div class="day">';
      for (var d = 0; d < sy.day.length; d++) {
        out += '<div class="day-row"><span class="day-meal">' + esc(sy.day[d].meal) + '</span>' +
          '<span class="day-food">' + esc(sy.day[d].food) + '</span></div>';
      }
      out += '</div></div>';
    }

    if (sy.allowed && sy.allowed.length) {
      out += '<div class="card good"><h3>مسموح</h3><div class="chips">';
      for (var a = 0; a < sy.allowed.length; a++) out += '<span class="chip good">' + esc(sy.allowed[a]) + '</span>';
      out += '</div></div>';
    }
    if (sy.blocked && sy.blocked.length) {
      out += '<div class="card bad"><h3>ممنوع</h3><div class="chips">';
      for (var bb = 0; bb < sy.blocked.length; bb++) out += '<span class="chip bad">' + esc(sy.blocked[bb]) + '</span>';
      out += '</div></div>';
    }
    if (sy.mistakes && sy.mistakes.length) {
      out += '<div class="card"><h3>أخطاء شائعة</h3><ul class="list">';
      for (var m = 0; m < sy.mistakes.length; m++) out += '<li>' + esc(sy.mistakes[m]) + '</li>';
      out += '</ul></div>';
    }
    if (sy.egypt) out += '<div class="card"><h3>في مصر</h3><p>' + esc(sy.egypt) + '</p></div>';
    out += '<p class="foot">المحتوى ده إرشادي، والخطة النهائية بتتظبط على حالتك وتحاليلك مع د. أمنية.</p></div>';
    return out;
  }

  /* ---------- views: admin ---------- */
  function viewAdminLogin() {
    return '<div class="page">' + backBtn('رجوع لصفحة العميلات', 'go:landing') +
      '<div class="hero" style="padding:22px 20px">' +
        '<div class="brandline"><span class="ring">ن</span>' +
          '<span class="wordmark"><b>NOVA WELLNESS</b><span>لوحة المتابعة</span></span></div>' +
        '<h1 style="font-size:26px">لوحة د. أمنية</h1>' +
        '<p>الدخول هنا بكودك الخاص، مش بكود العميلات.</p>' +
      '</div>' +
      '<div class="card">' +
        '<label class="field"><span class="lbl">كودك</span>' +
          '<input id="acode" class="input code-input" dir="ltr" autocomplete="off" placeholder="DOC-XXXX-XXXX"></label>' +
        (S.err ? '<div class="alert">' + esc(S.err) + '</div>' : '') +
        '<button class="cta" data-act="alogin"' + (S.busy ? ' disabled' : '') + '>' + (S.busy ? 'بندخل…' : 'دخول') + '</button>' +
      '</div>' +
      '<p class="foot">الكود ده ليك انتي بس، ومش بيدخل العميلات. تقدري تغيّريه من جوه اللوحة في أي وقت.</p>' +
    '</div>';
  }

  function viewAdminList() {
    var rows = S.rows || [];
    var out = '<div class="page">' +
      topbar('د. أمنية', 'Doctor panel', '<button class="icon-btn" data-act="alogout">خروج</button>') +
      '<div class="hero" style="padding:20px 18px 22px">' +
        '<div class="brandline"><span class="ring">ن</span>' +
          '<span class="wordmark"><b>NOVA WELLNESS</b><span>عميلاتك</span></span></div>' +
        '<h1 style="font-size:26px">' + (rows.length ? clientsWord(rows.length) : 'عميلاتك') + '</h1>' +
        '<p>' + (rows.length ? 'دوسي على أي عميلة تفتحي لها اللي انتي عايزاه.' : 'لسه محدش دخل. ابعتيليهم الكود.') + '</p>' +
      '</div>';

    if (rows.length > 3) {
      out += '<div class="qwrap"><input id="q" class="input" placeholder="دوري باسم عميلة" autocomplete="off">' +
        '<span class="qcount" id="qcount"></span></div>';
    }

    out += '<div class="card"><h3>كودك انتي</h3>' +
      '<p class="muted">ده الكود اللي بيدخلك لوحة الإدارة، ومش بيدخل أي عميلة.</p>' +
      '<button class="cta sm" data-act="newcode">اعملي كود جديد</button>' +
      (S.newcode ? '<div class="okline">كودك الجديد: <b dir="ltr" style="display:inline-block">' + esc(S.newcode) + '</b><br>اكتبيه في مكان آمن. أي جلسة قديمة اتقفلت.</div>' : '') +
    '</div>';
    out += '<div class="card"><h3>كود الدخول</h3>' +
      '<p class="muted">ده الكود اللي بتبعتيه للعميلة. اللي معاه الكود يقدر يعمل حساب.</p>' +
      '<label class="field"><span class="lbl">كود جديد</span>' +
        '<input id="ncode" class="input code-input" dir="ltr" placeholder="NOVA-XXXX-XXXX" autocomplete="off"></label>' +
      '<button class="cta sm" data-act="rotate">تغيير الكود</button>' +
      (S.msg ? '<div class="okline">' + esc(S.msg) + '</div>' : '') +
      (S.err ? '<div class="alert">' + esc(S.err) + '</div>' : '') +
    '</div>';

    for (var i = 0; i < rows.length; i++) {
      var c = rows[i];
      var d = daysLeft(c.expires_at);
      out += '<button class="client" data-act="aopen" data-val="' + esc(c.id) + '">' +
        '<span class="av">' + esc(initial(c.name)) + '</span>' +
        '<span class="client-t"><b>' + esc(c.name) + '</b><span>' + adminSub(c) + '</span>' +
          '<span class="client-adh">' + heatStrip(streakFor(c.id)) + '<em>' + esc(adherenceLine(streakFor(c.id))) + '</em></span></span>' +
        '<span class="days' + (d <= 5 ? ' warnp' : '') + '">' + (d > 0 ? d + ' يوم' : 'خلص') + '</span></button>';
    }
    out += '<p class="foot">كود الدخول بيسمح بعمل حساب بس. بيانات كل عميلة محمية على حسابها، ولوحة الإدارة محتاجة كودك انتي.</p></div>';
    return out;
  }

  var PLAN_LABELS = {
    b120_150: '١٢٠ لـ ١٥٠ كيلو', b100_120: '١٠٠ لـ ١٢٠ كيلو',
    b_under_100: 'أقل من ١٠٠ كيلو', b_under_80: 'أقل من ٨٠ كيلو',
    goal_10: 'نزول ١٠ كيلو', goal_20: 'نزول ٢٠ كيلو'
  };
  function planLabel(id) { return id ? (PLAN_LABELS[id] || id) : 'لسه مختارتش خطة'; }

  function clientsWord(n) {
    n = Number(n) || 0;
    if (n === 1) return 'عميلة واحدة';
    if (n === 2) return 'عميلتين';
    if (n >= 3 && n <= 10) return n + ' عميلات';
    if (n > 10) return n + ' عميلة';
    return 'عميلات';
  }

  function heatStrip(st) {
    var days = (st && st.days) || [];
    var cells = '';
    for (var i = 0; i < days.length; i++) {
      var p = days[i].pct;
      var cls = p == null ? 'none' : p >= 90 ? 'l4' : p >= 70 ? 'l3' : p >= 40 ? 'l2' : 'l1';
      cells += '<i class="' + cls + '"></i>';
    }
    return '<span class="heat">' + cells + '</span>';
  }

  function adherenceLine(st) {
    if (!st) return 'لسه ما بدأتش';
    var parts = [];
    if (st.avg != null) parts.push('متوسط ' + st.avg + '%');
    if (st.qual != null) parts.push(st.qual + ' يوم محسوب');
    if (st.today_pct != null) parts.push('النهاردة ' + st.today_pct + '%');
    if (!parts.length) parts.push('لسه ما بدأتش');
    return parts.join(' · ');
  }

  function adminSub(c) {
    var st = streakFor(c.id);
    if (!st) return 'دخلت ' + esc(fmt(c.joined_at));
    var parts = [];
    if (st.streak) parts.push(st.streak + ' يوم ورا بعض');
    if (st.total) parts.push(st.total + ' فراولة');
    if (st.last_day) {
      if (st.quiet_days === 0) parts.push('سجلت النهاردة');
      else if (st.quiet_days === 1) parts.push('آخر تسجيل امبارح');
      else parts.push('غايبة ' + st.quiet_days + ' أيام');
    } else parts.push('لسه ما سجلتش');
    return esc(parts.join(' · '));
  }

  function viewAdminClient() {
    var c = S.open;
    if (!c) return viewAdminList();
    var ids = c.diet_ids || [];
    var NAMES = S.systemNames || [];
    var d = daysLeft(c.expires_at);
    var out = '<div class="page">' + backBtn('رجوع للعميلات', 'alist') +
      '<div class="hero" style="padding:20px 18px 22px">' +
        '<div class="brandline"><span class="ring">ن</span>' +
          '<span class="wordmark"><b>NOVA WELLNESS</b><span>ملف العميلة</span></span></div>' +
        '<h1 style="font-size:26px">' + esc(c.name) + '</h1>' +
        '<p>دخلت ' + esc(fmt(c.joined_at)) + ' · الاشتراك لحد ' + esc(fmt(c.expires_at)) + '</p>' +
        '<div class="hero-meta"><span class="pill gold">' + (d > 0 ? 'باقي ' + d + ' يوم' : 'الاشتراك خلص') + '</span></div>' +
      '</div>';

    var stc = streakFor(c.id);
    out += '<div class="card"><h3>الالتزام يوم بيوم</h3>' +
      '<p class="muted" style="margin-bottom:8px">الخطة: ' + esc(planLabel(c.plan_id)) +
        (c.weight ? ' · وزنها ' + esc(String(c.weight)) + ' كجم' : '') + '</p>' +
      heatStrip(stc) +
      '<div class="heatlegend"><span><i class="l1"></i>أقل من ٤٠٪</span><span><i class="l2"></i>٤٠–٦٩٪</span><span><i class="l3"></i>٧٠–٨٩٪</span><span><i class="l4"></i>٩٠٪+</span></div>' +
      '<p class="adh-read">' + esc(adherenceLine(stc)) + '</p>' +
      ((stc && stc.avg != null)
        ? '<p class="muted">' + (stc.avg >= 80 ? 'ملتزمة وثابتة — كمّلي كده.' : stc.avg >= 60 ? 'ماشية بس متقطعة، محتاجة تثبيت.' : 'الالتزام ضعيف، محتاجة مكالمة قبل ما تزهق.') + '</p>'
        : '') +
    '</div>';
    out += '<div class="card"><h3>الفراولة والاستريك</h3>' +
      '<div class="streak-head" style="margin:2px 0 8px">' +
        '<div class="streak-count">' + berryIcon('lg') + '<span class="streak-num">' + ((stc && stc.total) || 0) + '</span><span class="streak-lbl">فراولة</span></div>' +
        '<div class="streak-streak"><b>' + ((stc && stc.streak) || 0) + '</b><span>يوم ورا بعض</span></div>' +
      '</div>' +
      '<p class="muted">' + (stc && stc.last_day ? (stc.quiet_days === 0 ? 'سجلت النهاردة.' : (stc.quiet_days === 1 ? 'آخر تسجيل امبارح.' : 'غايبة ' + stc.quiet_days + ' أيام — دي اللي محتاجة رسالة منك.')) : 'لسه ما سجلتش ولا يوم.') + '</p></div>';

    out += '<div class="card"><h3>الأقسام</h3>';
    var keys = [['sport', 'الرياضة والتخسيس'], ['gain', 'زيادة الوزن'], ['tips', 'نصائح'], ['diets', 'الأنظمة الغذائية']];
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i][0], on = !!c[k];
      out += '<div class="swrow"><span>' + keys[i][1] + '</span>' +
        '<button class="sw' + (on ? ' on' : '') + '" data-act="toggle" data-val="' + k + '" aria-label="' + keys[i][1] + '"></button></div>';
    }
    out += '</div>';

    out += '<div class="card"><h3>الأنظمة اللي فتحتها ليها</h3>' +
      '<p class="muted">اختاري نظام أو أكتر. العميلة مش بتشوف غير اللي مختار.</p><div class="chipwrap">';
    for (var j = 0; j < NAMES.length; j++) {
      var on2 = ids.indexOf(NAMES[j].id) >= 0;
      out += '<button class="pick' + (on2 ? ' on' : '') + '" data-act="diet" data-val="' + NAMES[j].id + '">' + esc(NAMES[j].name) + '</button>';
    }
    out += '</div></div>';

    out += '<div class="card"><h3>كلمة للعميلة</h3>' +
      '<label class="field"><textarea id="cnote" class="input" rows="3" placeholder="مثال: سارة، ابدأي بمشي ١٠ دقايق بعد الغدا…">' + esc(c.note || '') + '</textarea></label>' +
      '<button class="cta sm" data-act="savenote">حفظ الكلمة</button></div>';

    out += '<div class="card"><h3>PIN مؤقت</h3>' +
      '<p class="muted">لو العميلة نسيت الـ PIN، حددي ٤ أرقام مؤقتة وابعتيها لها على واتساب. تقدر تغيّرها بعد ما تدخل.</p>' +
      '<label class="field"><span class="lbl">الـ PIN المؤقت</span>' +
        '<input id="tpin" class="input pin-input" type="tel" inputmode="numeric" maxlength="4" dir="ltr" autocomplete="off" placeholder="٤ أرقام"></label>' +
      '<button class="cta sm" data-act="setpw">تعيين الـ PIN</button>' +
      '<a class="cta sm ghost" style="margin-top:8px" href="' + wa('أهلاً ' + (c.name || '') + '، د. أمنية بعتالك PIN مؤقت لتطبيق نوفا.') + '">' + ICONS.wa + 'ابعتيها واتساب</a>' +
    '</div>';

    out += '<div class="card"><h3>الاشتراك</h3>' +
      '<p class="muted">باقي ' + d + ' يوم. التجديد بيبدأ من النهاردة ٣٠ يوم.</p>' +
      '<button class="cta sm" data-act="renew">جدّدي ٣٠ يوم من النهاردة</button>' +
      '<button class="cta sm ghost" data-act="expire">اقفلي الاشتراك دلوقتي</button></div>';

    if (S.msg) out += '<div class="okline">' + esc(S.msg) + '</div>';
    if (S.err) out += '<div class="alert">' + esc(S.err) + '</div>';
    out += '<p class="foot">كل تغيير هنا بيتحفظ على السيرفر وبيوصل للعميلة أول ما تفتح التطبيق.</p></div>';
    return out;
  }

  /* ---------- swipe / tabs / install ---------- */
  var TABS = ['home', 'plan', 'sport', 'gain', 'tips'];
  function goTab(i) {
    i = ((i % TABS.length) + TABS.length) % TABS.length;
    var k = TABS[i];
    S.tab = i; S.err = '';
    if (k === 'home') { S.keepScroll = false; go('home'); }
    else if (k === 'plan') { go('plan'); }
    else { S.sec = k; go('section'); }
  }

  function bindSwipe() {
    var x0 = null, y0 = null, t0 = 0;
    var app = $('app');
    app.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) { x0 = null; return; }
      var t = e.touches[0];
      x0 = t.clientX; y0 = t.clientY; t0 = Date.now();
    }, { passive: true });
    app.addEventListener('touchend', function (e) {
      if (x0 === null) return;
      var t = e.changedTouches[0];
      var dx = t.clientX - x0, dy = t.clientY - y0, dt = Date.now() - t0;
      x0 = null;
      if (dt > 900) return;
      if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      if (S.view !== 'home' && S.view !== 'plan' && S.view !== 'section') return;
      goTab(S.tab + (dx < 0 ? 1 : -1));
    }, { passive: true });
  }

  function isStandalone() {
    try {
      return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    } catch (e) { return false; }
  }

  function doInstall() {
    if (!S.installEvent) { S.iosHint = true; render(); return; }
    var ev = S.installEvent;
    S.installEvent = null;
    ev.prompt();
    ev.userChoice.then(function (res) {
      if (res && res.outcome === 'accepted') { S.installed = true; render(); }
      else { render(); }
    }).catch(function () { render(); });
  }

  function initPWA() {
    try { S.installHidden = localStorage.getItem('nova.install.hide.v1') === '1'; } catch (e) {}
    S.installed = isStandalone();
    var ua = (navigator.userAgent || '');
    var iOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    var safari = iOS && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
    if (iOS && safari && !S.installed) S.iosHint = true;
    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      S.installEvent = e;
      S.iosHint = false;
      if (S.view === 'home') render();
    });
    window.addEventListener('appinstalled', function () { S.installed = true; S.installEvent = null; render(); });
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    }
  }

  /* ---------- render ---------- */
  function render() {
    var v = S.view;
    var html;
    if (v === 'landing') html = viewLanding();
    else if (v === 'code') html = viewCode();
    else if (v === 'signup') html = viewSignup();
    else if (v === 'login') html = viewLogin();
    else if (v === 'home') html = viewHome();
    else if (v === 'expired') html = viewExpired();
    else if (v === 'section') html = viewSection();
    else if (v === 'system') html = viewSystem();
    else if (v === 'plan') html = viewPlan();
    else if (v === 'past') html = viewPast();
    else if (v === 'day') html = viewDay();
    else if (v === 'pw') html = viewPw();
    else if (v === 'alogin') html = viewAdminLogin();
    else if (v === 'alist') html = viewAdminList();
    else if (v === 'aclient') html = viewAdminClient();
    else html = viewLanding();
    $('app').innerHTML = html;
    toWestern($('app'));
    fitBar();
    if (v !== 'home' || !S.keepScroll) window.scrollTo(0, 0);
  }

  function fitBar() {
    var n = document.querySelector('.bar-name');
    var bar = document.querySelector('.bar');
    if (n && bar && n.scrollWidth > n.clientWidth + 1) bar.classList.add('compact');
  }

  function go(view) {
    S.view = view; S.err = ''; S.msg = ''; S.busy = false;
    render();
  }

  function setBusy(on) { S.busy = on; render(); }

  /* ---------- actions ---------- */
  function loadStreak() {
    return api('/rest/v1/rpc/nova_streak_state', { method: 'POST', body: {}, token: S.session.token })
      .then(function (st) { S.streak = st; })
      .catch(function () { S.streak = null; });
  }

  function loadDay() {
    return api('/rest/v1/rpc/nova_day', { method: 'POST', body: {}, token: S.session.token })
      .then(function (d) { S.day = d; })
      .catch(function () { S.day = null; });
  }

  function loadHist() {
    var uid = (S.session && (S.session.uid || (S.session.user && S.session.user.id))) || '';
    if (!uid) { S.hist = []; return Promise.resolve(); }
    return api('/rest/v1/nova_checkins?uid=eq.' + uid + '&select=day,pct,award&order=day.desc', { token: S.session.token })
      .then(function (rows) { S.hist = rows || []; })
      .catch(function () { S.hist = []; });
  }

  function loadPlan() {
    return myPlan(S.session.token).then(function (p) {
      S.plan = p;
      if (p && p.expired) { S.view = 'expired'; render(); return; }
      return Promise.all([loadStreak(), loadDay(), loadHist()]).then(function () { S.tab = 0; S.view = 'home'; render(); });
    });
  }

  function refreshDay() {
    return Promise.all([loadStreak(), loadDay()]).then(function () { render(); });
  }

  function setWeight() {
    var w = ($('wt') && $('wt').value || '').trim().replace(/[^0-9.]/g, '');
    var m = ($('mu') && $('mu').value || '').trim().replace(/[^0-9.]/g, '');
    if (!w) { S.err = 'اكتبي وزنك الأول.'; render(); return; }
    setBusy(true);
    api('/rest/v1/rpc/nova_set_weight', { method: 'POST', body: { p_w: Number(w), p_m: m ? Number(m) : null }, token: S.session.token })
      .then(function (d) { S.day = d; S.busy = false; S.err = ''; return refreshDay(); })
      .catch(function (e) { S.busy = false; S.err = arabicError(e.message); render(); });
  }

  function pickPlan(id) {
    setBusy(true);
    api('/rest/v1/rpc/nova_set_plan', { method: 'POST', body: { p_id: id }, token: S.session.token })
      .then(function (d) { S.day = d; S.busy = false; S.err = ''; return refreshDay(); })
      .catch(function (e) { S.busy = false; S.err = arabicError(e.message); render(); });
  }

  function toggleTick(slot) {
    var st = S.streak || {};
    if (st.today_done) return;
    var uid = (S.session && (S.session.uid || (S.session.user && S.session.user.id))) || '';
    var today = (S.day && S.day.today) || new Date().toISOString().slice(0, 10);
    var on = (st.ticks || []).indexOf(slot) >= 0;
    var req = on
      ? api('/rest/v1/nova_ticks?uid=eq.' + uid + '&day=eq.' + today + '&slot=eq.' + slot, { method: 'DELETE', token: S.session.token })
      : api('/rest/v1/nova_ticks', { method: 'POST', body: { uid: uid, day: today, slot: slot }, token: S.session.token });
    req.then(function () { return refreshDay(); })
      .catch(function (e) { S.err = arabicError(e.message); render(); });
  }

  function closeDay() {
    setBusy(true);
    api('/rest/v1/rpc/nova_checkin', { method: 'POST', body: {}, token: S.session.token })
      .then(function (st) {
        var gained = (st.total || 0) - ((S.streak && S.streak.total) || 0);
        S.streak = st; S.busy = false;
        if (gained > 0) {
          S.drop = true;
          setTimeout(function () { S.drop = false; render(); }, 1600);
        }
        return loadHist().then(function () { render(); });
      })
      .catch(function (e) { S.busy = false; S.err = arabicError(e.message); render(); });
  }

  function doCodeCheck() {
    var code = ($('code') && $('code').value || '').trim().toUpperCase();
    S.code = code;
    if (!code) { S.err = 'اكتبي الكود الأول.'; render(); return; }
    setBusy(true);
    codeOk(code).then(function (ok) {
      S.busy = false;
      if (ok) { S.view = 'signup'; S.err = ''; render(); }
      else { S.err = 'الكود مش صح. راجعي الكود اللي د. أمنية بعتته.'; render(); }
    }).catch(function (e) {
      S.busy = false; S.err = arabicError(e.message); render();
    });
  }

  function doSignup() {
    var nm = ($('nm') && $('nm').value || '').trim();
    var un = ($('un') && $('un').value || '').trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
    var pin = ($('pin') && $('pin').value || '').trim();
    S.nm = nm; S.un = un;
    if (!nm) { S.err = 'اكتبي اسمك.'; render(); return; }
    if (un.length < 3) { S.err = 'اسم المستخدم ٣ حروف على الأقل، حروف إنجليزي وأرقام.'; render(); return; }
    if (!/^[0-9]{4}$/.test(pin)) { S.err = 'الـ PIN لازم ٤ أرقام بالظبط.'; render(); return; }
    setBusy(true);
    signUp(un, tempPw()).then(function (s) {
      S.session = s; saveClient(s);
      return join(S.code, nm, s.token);
    }).then(function () {
      return pinSet(pin, S.session.token);
    }).then(function () {
      return loadPlan();
    }).catch(function (e) {
      S.busy = false; S.err = arabicError(e.message); render();
    });
  }

  function doLogin() {
    var un = ($('un') && $('un').value || '').trim().toLowerCase();
    var pin = ($('pin') && $('pin').value || '').trim();
    S.un = un;
    if (!un) { S.err = 'اكتبي اسم المستخدم.'; render(); return; }
    if (!/^[0-9]{4}$/.test(pin)) { S.err = 'الـ PIN ٤ أرقام.'; render(); return; }
    setBusy(true);
    pinGate(un, pin).then(function (r) {
      if (!r || !r.ok) {
        S.busy = false;
        if (r && r.locked) S.err = 'قفلنا الدخول ١٥ دقيقة بعد ٥ محاولات غلط. جرّبي بعد شوية أو كلّمي د. أمنية.';
        else if (r && typeof r.left === 'number') S.err = 'الاسم أو الـ PIN مش صح. ' + triesLeft(r.left);
        else S.err = 'الاسم أو الـ PIN مش صح.';
        render(); return;
      }
      return signIn(un + '@' + MAIL, r.pw).then(function (s) {
        S.session = s; saveClient(s);
        return loadPlan();
      });
    }).catch(function (e) {
      S.busy = false; S.err = arabicError(e.message); render();
    });
  }

  function doAdminLogin() {
    var code = ($('acode') && $('acode').value || '').trim().toUpperCase();
    if (!code) { S.err = 'اكتبي كودك.'; render(); return; }
    setBusy(true);
    adminLogin(code).then(function (res) {
      if (!res || !res.ok) {
        S.busy = false;
        S.err = res && res.locked ? 'محاولات كتير. استني ربع ساعة وجربي تاني.' : 'الكود مش صح.';
        render(); return;
      }
      S.admin = { token: res.token };
      saveAdmin({ token: res.token });
      return loadAdminData().then(function () {
        S.busy = false; S.view = 'alist'; S.err = ''; render();
      });
    }).catch(function (e) {
      S.busy = false; S.err = arabicError(e.message); render();
    });
  }

  function loadAdminData() {
    return allRows(S.admin.token).then(function (rows) {
      S.rows = rows || [];
      return api('/rest/v1/rpc/nova_admin_streaks', { method: 'POST', body: { p_token: S.admin.token } })
        .then(function (st) { S.streaks = st || []; })
        .catch(function () { S.streaks = null; });
    });
  }

  function refreshRows() { return loadAdminData(); }

  function streakFor(id) {
    var list = S.streaks || [];
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function patchClient(body) {
    var c = S.open;
    return patchRow(S.admin.token, c.id, body).then(function () {
      for (var k in body) if (Object.prototype.hasOwnProperty.call(body, k)) c[k] = body[k];
      return refreshRows();
    });
  }

  function summaryText() {
    var p = S.plan || {}, st = S.streak || {}, hist = S.hist || [];
    var lines = ['أهلاً د. أمنية، دي متابعتي في نوفا' + (p.name ? ' — ' + p.name : '')];
    if (st.total != null) lines.push('فراولة: ' + (st.total || 0) + ' · أيام ورا بعض: ' + (st.streak || 0));
    var parts = [];
    for (var i = 0; i < hist.length; i++) {
      if (hist[i] && hist[i].pct != null) parts.push(fmt(hist[i].day) + ' ' + hist[i].pct + '%');
    }
    if (parts.length) lines.push('آخر أيام: ' + parts.slice(-7).join(' · '));
    if (p.expires_at) lines.push('باقي ' + daysLeft(p.expires_at) + ' يوم في المتابعة');
    return lines.join('\n');
  }

  function filterClients(v) {
    v = String(v || '').trim();
    var list = document.querySelectorAll('#app .client');
    var shown = 0;
    for (var i = 0; i < list.length; i++) {
      var b = list[i].querySelector('.client-t b');
      var name = b ? b.textContent : '';
      var hit = !v || name.indexOf(v) >= 0;
      list[i].style.display = hit ? '' : 'none';
      if (hit) shown++;
    }
    var note = document.getElementById('qcount');
    if (note) note.textContent = v ? (shown + ' من ' + clientsWord(list.length)) : '';
  }

  function doChangePassword() {
    var n = ($('npin') && $('npin').value || '').trim();
    var n2 = ($('npin2') && $('npin2').value || '').trim();
    S.err = ''; S.msg = '';
    if (!/^[0-9]{4}$/.test(n)) { S.err = 'الـ PIN الجديد لازم ٤ أرقام.'; render(); return; }
    if (n !== n2) { S.err = 'الجديد مش زي التأكيد.'; render(); return; }
    if (!S.session || !S.session.token) { S.err = 'الجلسة خلصت. اقفلي وادخلي تاني.'; render(); return; }
    setBusy(true);
    pinSet(n, S.session.token).then(function () {
      S.busy = false; S.err = ''; S.msg = 'الـ PIN اتغير. استخدميه من المرة الجاية.';
      render();
    }).catch(function (e) {
      S.busy = false; S.err = arabicError(e.message); render();
    });
  }

  function bind() {
    $('app').addEventListener('click', function (ev) {
      var t = ev.target.closest ? ev.target.closest('[data-act]') : null;
      if (!t) return;
      var act = t.getAttribute('data-act');
      var val = t.getAttribute('data-val');

      if (act === 'go') { go(val); return; }
      if (act === 'home') { S.keepScroll = false; go('home'); return; }
      if (act === 'codecheck') { doCodeCheck(); return; }
      if (act === 'signup') { doSignup(); return; }
      if (act === 'login') { doLogin(); return; }
      if (act === 'logout') {
        clearClient(); S.session = null; S.plan = null; go('landing'); return;
      }
      if (act === 'checkin') {
        var btn = t;
        btn.disabled = true;
        api('/rest/v1/rpc/nova_checkin', { method: 'POST', body: {}, token: S.session.token })
          .then(function (st) {
            var gained = (st.total || 0) - ((S.streak && S.streak.total) || 0);
            S.streak = st;
            if (gained > 0) {
              S.drop = true;
              render();
              setTimeout(function () { S.drop = false; render(); }, 1500);
              if (gained > 1) toast('+' + gained + ' فراولة');
            } else { render(); }
          })
          .catch(function (e) { btn.disabled = false; toast(arabicError(e.message)); });
        return;
      }
      if (act === 'sec') { S.sec = val; S.tab = (val === 'sport' ? 2 : val === 'gain' ? 3 : 4); S.view = 'section'; S.err = ''; render(); return; }
      if (act === 'theme') { cycleTheme(); return; }
      if (act === 'pw') { doChangePassword(); return; }
      if (act === 'tick') { toggleTick(Number(val)); return; }
      if (act === 'close') { closeDay(); return; }
      if (act === 'weight') { setWeight(); return; }
      if (act === 'pickplan') { pickPlan(val); return; }
      if (act === 'past') { S.view = 'past'; S.err = ''; render(); return; }
      if (act === 'viewday') { S.viewDay = Number(val); S.view = 'day'; S.err = ''; render(); return; }
      if (act === 'tab') { goTab(Number(val)); return; }
      if (act === 'install') { doInstall(); return; }
      if (act === 'dismissinstall') {
        S.iosHint = false; S.installHidden = true;
        try { localStorage.setItem('nova.install.hide.v1', '1'); } catch (e) {}
        render(); return;
      }
      if (act === 'sys') { S.sys = val; S.view = 'system'; S.err = ''; render(); return; }

      /* admin */
      if (act === 'alogin') { doAdminLogin(); return; }
      if (act === 'alogout') {
        var tok = S.admin && S.admin.token;
        if (tok) adminLogout(tok).catch(function () {});
        clearAdmin(); S.admin = null; S.rows = null; S.streaks = null; S.newcode = null; go('landing'); return;
      }
      if (act === 'newcode') {
        S.err = '';
        newAdminCode(S.admin.token).then(function (res) {
          if (res && res.token) { S.admin = { token: res.token }; saveAdmin({ token: res.token }); }
          S.newcode = res && res.code ? res.code : null;
          S.msg = 'كودك اتغير.';
          render();
        }).catch(function (e) { S.err = arabicError(e.message); render(); });
        return;
      }
      if (act === 'alist') { S.open = null; S.msg = ''; S.err = ''; S.view = 'alist'; render(); return; }
      if (act === 'aopen') {
        var rows = S.rows || [];
        for (var i = 0; i < rows.length; i++) if (rows[i].id === val) S.open = rows[i];
        S.view = 'aclient'; S.msg = ''; S.err = ''; render(); return;
      }
      if (act === 'toggle') {
        var on = !S.open[val];
        var body = {}; body[val] = on;
        S.err = '';
        patchClient(body).then(function () { S.msg = 'اتحفظ.'; render(); })
          .catch(function (e) { S.err = arabicError(e.message); render(); });
        return;
      }
      if (act === 'diet') {
        var ids = (S.open.diet_ids || []).slice();
        var idx = ids.indexOf(val);
        if (idx >= 0) ids.splice(idx, 1); else ids.push(val);
        S.err = '';
        patchClient({ diet_ids: ids }).then(function () { S.msg = 'اتحفظ.'; render(); })
          .catch(function (e) { S.err = arabicError(e.message); render(); });
        return;
      }
      if (act === 'savenote') {
        var note = ($('cnote') && $('cnote').value || '');
        S.err = '';
        patchClient({ note: note }).then(function () { S.msg = 'الكلمة اتحفظت.'; render(); })
          .catch(function (e) { S.err = arabicError(e.message); render(); });
        return;
      }
      if (act === 'setpw') {
        var tpin = ($('tpin') && $('tpin').value || '').trim();
        if (!/^[0-9]{4}$/.test(tpin)) { S.err = 'الـ PIN المؤقت ٤ أرقام.'; render(); return; }
        S.err = '';
        adminSetPin(S.admin.token, S.open.id, tpin).then(function () {
          S.msg = 'الـ PIN اتغير. ابعتيها للعميلة على واتساب.'; render();
        }).catch(function (e) { S.err = arabicError(e.message); render(); });
        return;
      }
      if (act === 'renew') {
        S.err = '';
        patchClient({ expires_at: new Date(Date.now() + 30 * 86400000).toISOString(), renewals: (S.open.renewals || 0) + 1 })
          .then(function () { S.msg = 'اتجددت ٣٠ يوم من النهاردة.'; render(); })
          .catch(function (e) { S.err = arabicError(e.message); render(); });
        return;
      }
      if (act === 'expire') {
        S.err = '';
        patchClient({ expires_at: new Date(Date.now() - 86400000).toISOString() })
          .then(function () { S.msg = 'الاشتراك اتقفل.'; render(); })
          .catch(function (e) { S.err = arabicError(e.message); render(); });
        return;
      }
      if (act === 'rotate') {
        var code = ($('ncode') && $('ncode').value || '').trim().toUpperCase();
        if (code.length < 8) { S.err = 'الكود الجديد ٨ حروف على الأقل.'; render(); return; }
        S.err = '';
        rotateCode(S.admin.token, code).then(function () {
          S.msg = 'الكود اتغير. الكود القديم مش هيعمل حساب جديد.'; render();
        }).catch(function (e) { S.err = arabicError(e.message); render(); });
        return;
      }
    });

    $('app').addEventListener('input', function (ev) {
      var t = ev.target;
      if (t && t.id === 'q') filterClients(t.value);
    });

    /* keep typed values across re-renders */
    var codeEl = $('code');
    if (codeEl) codeEl.addEventListener('input', function () { S.code = codeEl.value; });
    var unEl = $('un');
    if (unEl) unEl.addEventListener('input', function () { S.un = unEl.value; });
    var nmEl = $('nm');
    if (nmEl) nmEl.addEventListener('input', function () { S.nm = nmEl.value; });
  }

  /* ---------- boot ---------- */
  var SYSTEM_NAMES = [
    { id: 'balanced', name: 'النظام المتوازن' }, { id: 'deficit', name: 'عجز السعرات' },
    { id: 'protein', name: 'عالي البروتين' }, { id: 'lowcarb', name: 'اللوكارب' },
    { id: 'keto', name: 'الكيتو' }, { id: 'fasting', name: 'الصيام المتقطع' },
    { id: 'ir', name: 'مقاومة الأنسولين' }, { id: 'mediterranean', name: 'البحر المتوسط' },
    { id: 'dash', name: 'نظام داش' }, { id: 'lowgi', name: 'منخفض الجلايسيمي' },
    { id: 'volume', name: 'الحجم والإشباع' }, { id: 'replace', name: 'بدائل الوجبات' },
    { id: 'plant', name: 'نظام نباتي' }, { id: 'gain', name: 'زيادة الوزن' },
    { id: 'ramadan', name: 'نظام رمضان' }
  ];
  S.systemNames = SYSTEM_NAMES;

  function boot() {
    applyTheme(readTheme());
    bindSwipe();
    initPWA();
    bind();
    setInterval(keepSessionFresh, 15 * 60 * 1000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) keepSessionFresh(); });
    if (window.__NOVA_DEMO__) {
      S.plan = window.__NOVA_DEMO__;
      S.streak = window.__NOVA_STREAK__ || { streak: 5, total: 9, today_done: false, last_day: '2026-12-08' };
      var st = String(window.__NOVA_START__ || '');
      if (st.indexOf('system:') === 0) { S.sys = st.slice(7); S.view = 'system'; }
      else if (st.indexOf('section:') === 0) { S.sec = st.slice(8); S.view = 'section'; }
      else if (st === 'expired') { S.view = 'expired'; }
      else S.view = 'home';
      render();
      return;
    }
    var hash = (location.hash || '').toLowerCase();
    var wantAdmin = hash.indexOf('admin') >= 0 || (location.search || '').toLowerCase().indexOf('admin') >= 0;

    var admin = readAdmin();
    var client = readClient();

    if (wantAdmin) {
      if (admin && admin.token) {
        S.admin = { token: admin.token };
        loadAdminData().then(function () {
          S.view = 'alist'; render();
        }).catch(function () {
          clearAdmin(); S.admin = null; S.view = 'alogin'; render();
        });
      } else {
        S.view = 'alogin'; render();
      }
      return;
    }

    if (client && client.token && client.seen && (Date.now() - client.seen) > SESSION_DAYS * 86400000) {
      clearClient(); client = null;
    }
    if (client && client.token) {
      client.seen = Date.now();
      saveClient(client);
      S.session = client;
      render();
      withFreshSession(client).then(function (s) {
        S.session = s;
        return planWithRetry(s);
      }).then(function (p) {
        S.plan = p;
        if (p && p.expired) { S.view = 'expired'; render(); return; }
        Promise.all([loadStreak(), loadDay(), loadHist()]).then(function () { S.view = 'home'; render(); });
      }).catch(function () {
        clearClient(); S.session = null; S.view = 'landing'; render();
      });
      return;
    }
    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
