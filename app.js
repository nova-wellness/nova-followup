/* Nova Wellness — client + doctor app (static, no build step) */
(function () {
  'use strict';

  var SB_URL = 'https://yldcivkctyndbgkdydab.supabase.co';
  var SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InlsZGNpdmtjdHluZGJna2R5ZGFiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY4NDI0NjEsImV4cCI6MjExMjQxODQ2MX0.OCh6g6u7azmvy4qBo-iTLjde3u6c7WtHIqw0zHT2snk';
  var ADMIN_EMAIL = 'menomone313@gmail.com';
  var WHATSAPP = '201060713242';
  var MAIL = 'nova-clients.app';
  var LS_CLIENT = 'nova.client.v1';
  var LS_ADMIN = 'nova.admin.v1';
  var ADMIN_DAYS = 7;

  var S = {
    view: 'landing', err: '', busy: false, code: '', plan: null, session: null,
    sec: '', sys: '', admin: null, rows: null, open: null, msg: '',
    streak: null, streaks: null, drop: false
  };

  /* ---------- helpers ---------- */
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function wa(text) { return 'https://wa.me/' + WHATSAPP + '?text=' + encodeURIComponent(text); }
  function fmt(iso) {
    if (!iso) return '';
    try {
      return new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso));
    } catch (e) { return String(iso).slice(0, 10); }
  }
  function daysLeft(iso) {
    if (!iso) return 0;
    return Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000);
  }
  function initial(name) { var n = String(name || 'ن').trim(); return n.charAt(0); }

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
          throw new Error(typeof raw === 'string' ? raw : 'HTTP ' + res.status);
        }
        return data;
      });
    });
  }

  function arabicError(message) {
    var m = String(message || '').toLowerCase();
    if (m.indexOf('already registered') >= 0 || m.indexOf('user already') >= 0) return 'الاسم ده محجوز. جرّبي اسم تاني.';
    if (m.indexOf('invalid login') >= 0) return 'الاسم أو الباسورد غلط.';
    if (m.indexOf('password') >= 0) return 'الباسورد لازم ٦ حروف على الأقل.';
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
        return { token: d.access_token, uid: d.user.id, email: email };
      });
  }
  function signIn(email, password) {
    return api('/auth/v1/token?grant_type=password', { method: 'POST', body: { email: email, password: password } })
      .then(function (d) { return { token: d.access_token, uid: d.user.id, email: email }; });
  }
  function codeOk(code) { return api('/rest/v1/rpc/nova_code_ok', { method: 'POST', body: { p: code } }); }
  function join(code, name, token) { return api('/rest/v1/rpc/nova_join', { method: 'POST', body: { p: code, nm: name }, token: token }); }
  function myPlan(token) { return api('/rest/v1/rpc/nova_my_plan', { method: 'POST', body: {}, token: token }); }
  function allRows(token) { return api('/rest/v1/nova_clients?select=*&order=joined_at.desc', { token: token }); }
  function patchRow(token, id, body) { return api('/rest/v1/nova_clients?id=eq.' + id, { method: 'PATCH', body: body, token: token }); }
  function setClientPassword(token, id, pw) { return api('/rest/v1/rpc/nova_set_password', { method: 'POST', body: { p_id: id, p_new: pw }, token: token }); }
  function rotateCode(token, code) { return api('/rest/v1/rpc/nova_rotate', { method: 'POST', body: { p: code }, token: token }); }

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
    berry: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21.4c-4.3-2.5-7.2-6.2-7.2-9.6 0-2.8 2.7-4.7 7.2-4.7s7.2 1.9 7.2 4.7c0 3.4-2.9 7.1-7.2 9.6z" fill="#dd453c"/><path d="M12 7.1C10.7 5.3 8.9 4.6 7.4 4.9c1 .9 1.7 2 1.9 2.7M12 7.1c1.3-1.8 3.1-2.5 4.6-2.2-1 .9-1.7 2-1.9 2.7" fill="none" stroke="#2f8f4e" stroke-width="1.5" stroke-linecap="round"/><g fill="#ffeccd"><circle cx="10" cy="11.2" r=".75"/><circle cx="14" cy="11.6" r=".75"/><circle cx="12" cy="14" r=".75"/><circle cx="9.4" cy="15.6" r=".65"/><circle cx="14.6" cy="15.2" r=".65"/></g></svg>',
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
        '<p>الاسم اللي هتشوفيه في التطبيق، واسم دخول وباسورد تختاريهم انتي.</p>' +
      '</div>' +
      '<div class="card">' +
        '<label class="field"><span class="lbl">اسمك</span>' +
          '<input id="nm" class="input" placeholder="مثال: سارة" autocomplete="name" value="' + esc(S.nm || '') + '"></label>' +
        '<label class="field"><span class="lbl">اسم المستخدم</span>' +
          '<input id="un" class="input" dir="ltr" placeholder="sara" autocomplete="off" value="' + esc(S.un || '') + '">' +
          '<span class="hint">حروف إنجليزي وأرقام، ٣ حروف على الأقل</span></label>' +
        '<label class="field"><span class="lbl">الباسورد</span>' +
          '<input id="pw" class="input" type="password" dir="ltr" autocomplete="new-password" value=""></label>' +
        '<span class="hint">٦ حروف على الأقل. اكتبيه في مكان تعرفيه.</span>' +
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
        '<p>اسم المستخدم والباسورد اللي عملتيهم بنفسك.</p>' +
      '</div>' +
      '<div class="card">' +
        '<label class="field"><span class="lbl">اسم المستخدم</span>' +
          '<input id="un" class="input" dir="ltr" autocomplete="username" value="' + esc(S.un || '') + '"></label>' +
        '<label class="field"><span class="lbl">الباسورد</span>' +
          '<input id="pw" class="input" type="password" dir="ltr" autocomplete="current-password" value=""></label>' +
        (S.err ? '<div class="alert">' + esc(S.err) + '</div>' : '') +
        '<button class="cta" data-act="login"' + (S.busy ? ' disabled' : '') + '>' + (S.busy ? 'بندخل…' : 'دخول') + '</button>' +
      '</div>' +
      '<div class="card tight">' +
        '<p class="muted">نسيتي الباسورد؟ كلّمي د. أمنية على واتساب وهي هتعملك باسورد مؤقت تدخلي بيه، وبعدها تغيّريه من عندك.</p>' +
        '<a class="cta sm wa" href="' + wa('أهلاً د. أمنية، نسيت باسورد تطبيق نوفا. اسم المستخدم بتاعي: ' + (S.un || '—')) + '">' + ICONS.wa + 'كلّمي د. أمنية على واتساب</a>' +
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
    if (st.today_done) line = '<p class="streak-line ok">تمام، النهاردة محسوبة. نتقابل بكرة 🤍</p>';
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
      (st.today_done
        ? '<div class="streak-done">' + berryIcon('xs') + '<span>اتسجلت النهاردة</span></div>'
        : '<button class="cta streak-btn" data-act="checkin">التزمت النهاردة</button>') +
      '<div class="milestones">' + shelf + '</div>' +
    '</div>';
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
      topbar(p.name || 'عميلة', 'Nova Wellness', '<button class="icon-btn" data-act="logout">خروج</button>') +
      '<div class="hero" style="padding-top:20px">' +
        ringSVG(left > 0 ? left : 0) +
        '<div class="brandline" style="margin-bottom:10px"><span class="ring">ن</span>' +
          '<span class="wordmark"><b>NOVA WELLNESS</b><span>خطتك مع د. أمنية</span></span></div>' +
        '<h1 style="font-size:26px;max-width:62%">أهلاً يا ' + esc(p.name || '') + '</h1>' +
        '<p style="max-width:60%">لحد ' + esc(fmt(p.expires_at)) + '</p>' +
        '<div class="hero-meta"><span class="pill gold">باقي ' + (left > 0 ? left + ' يوم' : 'خلص') + '</span>' +
          (p.joined_at ? '<span class="pill">بدأنا ' + esc(fmt(p.joined_at)) + '</span>' : '') + '</div>' +
      '</div>' +
      streakCard();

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
      '<p class="foot">المحتوى ده إرشادي، والخطة النهائية بتتظبط على حالتك وتحاليلك مع د. أمنية.</p></div>';
    return out;
  }

  function viewExpired() {
    var p = S.plan || {};
    return '<div class="page">' +
      topbar(p.name || 'عميلة', 'Nova Wellness', '<button class="icon-btn" data-act="logout">خروج</button>') +
      '<div class="hero" style="background:linear-gradient(155deg,#f3f8fd,#dbe9f5 60%,#c9dcec)">' +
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
      '<div class="sys-hero"><span class="eyebrow">YOUR PLAN</span>' +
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
      '<div class="sys-hero"><span class="eyebrow">' + esc(sy.latin) + '</span>' +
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
        '<p>الدخول هنا ليك انتي بس. العميلات بيدخلوا من الكود.</p>' +
      '</div>' +
      '<div class="card">' +
        '<label class="field"><span class="lbl">الباسورد</span>' +
          '<input id="apw" class="input" type="password" dir="ltr" autocomplete="current-password" value=""></label>' +
        (S.err ? '<div class="alert">' + esc(S.err) + '</div>' : '') +
        '<button class="cta" data-act="alogin"' + (S.busy ? ' disabled' : '') + '>' + (S.busy ? 'بندخل…' : 'دخول') + '</button>' +
      '</div>' +
      '<p class="foot">الباسورد بتاعك محفوظ في الـ Vault على Instinct. لو مش لاقياه، اطلبيه من هناك.</p>' +
    '</div>';
  }

  function viewAdminList() {
    var rows = S.rows || [];
    var out = '<div class="page">' +
      topbar('د. أمنية', 'Doctor panel', '<button class="icon-btn" data-act="alogout">خروج</button>') +
      '<div class="hero" style="padding:20px 18px 22px">' +
        '<div class="brandline"><span class="ring">ن</span>' +
          '<span class="wordmark"><b>NOVA WELLNESS</b><span>عميلاتك</span></span></div>' +
        '<h1 style="font-size:26px">' + (rows.length ? rows.length + ' عميلة' : 'عميلاتك') + '</h1>' +
        '<p>' + (rows.length ? 'دوسي على أي عميلة تفتحي لها اللي انتي عايزاه.' : 'لسه محدش دخل. ابعتيليهم الكود.') + '</p>' +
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
        '<span class="client-t"><b>' + esc(c.name) + '</b><span>' + adminSub(c) + '</span></span>' +
        '<span class="days' + (d <= 5 ? ' warnp' : '') + '">' + (d > 0 ? d + ' يوم' : 'خلص') + '</span></button>';
    }
    out += '<p class="foot">كود الدخول بيسمح بعمل حساب بس. بيانات كل عميلة محمية على حسابها، ولوحة الإدارة محتاجة باسوردك.</p></div>';
    return out;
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
    out += '<div class="card"><h3>الالتزام</h3>' +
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

    out += '<div class="card"><h3>باسورد مؤقت</h3>' +
      '<p class="muted">لو العميلة نسيت باسوردها، حددي باسورد مؤقت وابعتيها لها على واتساب. تقدر تغيّره بعد ما تدخل.</p>' +
      '<label class="field"><span class="lbl">الباسورد المؤقت</span>' +
        '<input id="tpw" class="input" dir="ltr" autocomplete="off" placeholder="٦ حروف على الأقل"></label>' +
      '<button class="cta sm" data-act="setpw">تعيين الباسورد</button>' +
      '<a class="cta sm ghost" style="margin-top:8px" href="' + wa('أهلاً ' + (c.name || '') + '، د. أمنية بعتالك باسورد مؤقت لتطبيق نوفا.') + '">' + ICONS.wa + 'ابعتيها واتساب</a>' +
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
    else if (v === 'alogin') html = viewAdminLogin();
    else if (v === 'alist') html = viewAdminList();
    else if (v === 'aclient') html = viewAdminClient();
    else html = viewLanding();
    $('app').innerHTML = html;
    if (v !== 'home' || !S.keepScroll) window.scrollTo(0, 0);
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

  function loadPlan() {
    return myPlan(S.session.token).then(function (p) {
      S.plan = p;
      if (p && p.expired) { S.view = 'expired'; render(); return; }
      return loadStreak().then(function () { S.view = 'home'; render(); });
    });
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
    var pw = ($('pw') && $('pw').value || '');
    S.nm = nm; S.un = un;
    if (!nm) { S.err = 'اكتبي اسمك.'; render(); return; }
    if (un.length < 3) { S.err = 'اسم المستخدم ٣ حروف على الأقل، حروف إنجليزي وأرقام.'; render(); return; }
    if (pw.length < 6) { S.err = 'الباسورد ٦ حروف على الأقل.'; render(); return; }
    setBusy(true);
    signUp(un, pw).then(function (s) {
      S.session = s; saveClient(s);
      return join(S.code, nm, s.token);
    }).then(function () {
      return loadPlan();
    }).catch(function (e) {
      S.busy = false; S.err = arabicError(e.message); render();
    });
  }

  function doLogin() {
    var un = ($('un') && $('un').value || '').trim().toLowerCase();
    var pw = ($('pw') && $('pw').value || '');
    S.un = un;
    if (!un || !pw) { S.err = 'اكتبي الاسم والباسورد.'; render(); return; }
    setBusy(true);
    signIn(un + '@' + MAIL, pw).then(function (s) {
      S.session = s; saveClient(s);
      return loadPlan();
    }).catch(function (e) {
      S.busy = false; S.err = arabicError(e.message); render();
    });
  }

  function doAdminLogin() {
    var pw = ($('apw') && $('apw').value || '');
    if (!pw) { S.err = 'اكتبي الباسورد.'; render(); return; }
    setBusy(true);
    signIn(ADMIN_EMAIL, pw).then(function (s) {
      if (s.email !== ADMIN_EMAIL) throw new Error('not admin');
      S.admin = s; saveAdmin(s);
      return allRows(s.token).then(function (rows) {
        S.rows = rows; S.busy = false; S.view = 'alist'; render();
      });
    }).catch(function (e) {
      S.busy = false; S.err = arabicError(e.message); render();
    });
  }

  function refreshRows() {
    return allRows(S.admin.token).then(function (rows) {
      S.rows = rows;
      return api('/rest/v1/rpc/nova_admin_streaks', { method: 'POST', body: {}, token: S.admin.token })
        .then(function (st) { S.streaks = st || []; })
        .catch(function () { S.streaks = null; });
    });
  }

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
      if (act === 'sec') { S.sec = val; S.view = 'section'; S.err = ''; render(); return; }
      if (act === 'sys') { S.sys = val; S.view = 'system'; S.err = ''; render(); return; }

      /* admin */
      if (act === 'alogin') { doAdminLogin(); return; }
      if (act === 'alogout') { clearAdmin(); S.admin = null; S.rows = null; go('landing'); return; }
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
        var pw = ($('tpw') && $('tpw').value || '');
        if (pw.length < 6) { S.err = 'الباسورد المؤقت ٦ حروف على الأقل.'; render(); return; }
        S.err = '';
        setClientPassword(S.admin.token, S.open.id, pw).then(function () {
          S.msg = 'الباسورد اتغير. ابعتيها للعميلة على واتساب.'; render();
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
    bind();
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
        allRows(admin.token).then(function (rows) {
          S.rows = rows; S.view = 'alist'; render();
        }).catch(function () {
          clearAdmin(); S.admin = null; S.view = 'alogin'; render();
        });
      } else {
        S.view = 'alogin'; render();
      }
      return;
    }

    if (client && client.token) {
      S.session = client;
      render();
      myPlan(client.token).then(function (p) {
        S.plan = p;
        if (p && p.expired) { S.view = 'expired'; render(); return; }
        loadStreak().then(function () { S.view = 'home'; render(); });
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
