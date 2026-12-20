// 낱말 탐험대 v2.0 — 앱 동작
// 기록은 문제를 풀 때마다 이 기기에 바로 적고(localStorage), 서버(파이어베이스)에는 틈틈이 보냅니다.
// 서버가 느리거나 끊겨도 앱은 기다리지 않고 그대로 돌아갑니다.
(function () {
  'use strict';
  var ZONES = window.ZONES, ZORDER = window.ZORDER, BANKS = window.BANKS, SAY = window.SAY, CAT_INFO = window.CAT_INFO, Art = window.Art, Snd = window.Snd;
  var $ = function (id) { return document.getElementById(id); };
  var now = function () { return Date.now(); };
  var CATS = ['고유어', '한자어', '외래어'];

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function shuffle(a, r) {
    a = a.slice(); r = r || Math.random;
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  // 씨앗이 같으면 늘 같은 차례가 나오는 주사위(같은 날은 늘 같은 문제를 내려고)
  function rng(seed) {
    var a = seed >>> 0;
    return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  // 받침이 있으면 앞의 것, 없으면 뒤의 것: josa('눈','은','는') → '은'
  function josa(w, withB, without) {
    var c = String(w).charCodeAt(String(w).length - 1);
    if (c < 0xAC00 || c > 0xD7A3) return without;
    return (c - 0xAC00) % 28 > 0 ? withB : without;
  }
  function uWord(phrase, word) { return esc(phrase).replace(esc(word), '<u>' + esc(word) + '</u>'); }
  function dateStr(d) { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

  // 문제 번호·낱말 꺼내기·30일 차례는 data.js 의 window.W 에 있습니다(선생님 화면과 함께 씀).
  var W = window.W, mkId = W.mkId, zOf = W.zOf, iOf = W.iOf, itemOf = W.itemOf, validId = W.validId,
    wordOf = W.wordOf, meanOf = W.meanOf, exOf = W.exOf, sayOf = W.sayOf, dayKind = W.dayKind, dayName = W.dayName,
    LAST = W.LAST, FIRST = W.FIRST, jOf = W.jOf, dIn = W.dIn, dayLabel = W.dayLabel;

  // ═══════════ 30일 차례 ═══════════
  // 분류·선잇기는 갈래(고유어/한자어/외래어, 비슷한말/반대말)가 골고루 나오도록 차례를 섞어 둡니다.
  function interleave(zone, keyFn) {
    var groups = {}, keys = [], order = [], row = 0, added = true;
    BANKS[zone].forEach(function (it, i) { var k = keyFn(it); if (!groups[k]) { groups[k] = []; keys.push(k); } groups[k].push(i); });
    while (added) { added = false; keys.forEach(function (k) { if (groups[k][row] != null) { order.push(groups[k][row]); added = true; } }); row++; }
    return order;
  }
  var ORDER = { bunryu: interleave('bunryu', function (it) { return it.cat; }) };

  // 구역 날의 문제: 같은 날은 늘 같은 문제, 주가 다르면 새 문제
  function idsForDay(zone, day) {
    var week = Math.floor((dIn(day) - 1) / 7) + 4 * jOf(day), out = [], k;     // 두 번째 여행은 5~8주째 문제
    if (zone === 'kwangye') {
      var yu = [], ban = [];
      BANKS.kwangye.forEach(function (it, i) { (it.rel === '유의' ? yu : ban).push(i); });
      for (k = 0; k < 5; k++) out.push(mkId(zone, yu[(week * 5 + k) % yu.length]));
      for (k = 0; k < 5; k++) out.push(mkId(zone, ban[(week * 5 + k) % ban.length]));
      return out;
    }
    var order = ORDER[zone] || BANKS[zone].map(function (_, i) { return i; });
    var n = zone === 'bunryu' ? 9 : 5;               // 낱말 분류 마을은 하루 9낱말(갈래마다 3개씩)
    for (k = 0; k < n; k++) out.push(mkId(zone, order[(week * n + k) % order.length]));
    return out;
  }
  // 두 번째 여행에서 새로 만나는 문제(구역마다)
  function pool2(z) {
    if (z === 'bunryu') return ORDER.bunryu.slice(36);
    var a = [];
    for (var i = FIRST[z]; i < BANKS[z].length; i++) a.push(i);
    return a;
  }
  function picksForDay(day) {
    var kind = dayKind(day), r, out = [];
    if (ZONES[kind]) return idsForDay(kind, day);
    if (kind === 'review') {                      // 그 주에 만난 문제 가운데 다섯 구역에서 하나씩(늘 같은 문제)
      r = rng(day * 97 + 5);
      shuffle(ZORDER, r).slice(0, 5).forEach(function (z) { var ids = idsForDay(z, day); out.push(ids[Math.floor(r() * ids.length)]); });
      return out;
    }
    if (kind === 'mixed') {                       // 여섯 구역에서 하나씩(늘 같은 문제)
      if (jOf(day)) { r = rng(5959); ZORDER.forEach(function (z) { var pl = pool2(z); out.push(mkId(z, pl[Math.floor(r() * pl.length)])); }); return out; }
      r = rng(2929);
      ZORDER.forEach(function (z) { out.push(mkId(z, Math.floor(r() * FIRST[z]))); });
      return out;
    }
    // 졸업 산책 10문제: 틀렸던 낱말 먼저, 모자라면 여섯 구역에서 골고루
    out = wrongIds().slice(0, 10);
    var two = jOf(day);
    r = rng(two ? 6060 : 3030);
    for (var n = 0; out.length < 10 && n < 300; n++) {
      var z = ZORDER[n % ZORDER.length], pl = two ? pool2(z) : null, id = mkId(z, two ? pl[Math.floor(r() * pl.length)] : Math.floor(r() * FIRST[z]));
      if (out.indexOf(id) < 0) out.push(id);
    }
    return out;
  }

  // ═══════════ 기록(상태) ═══════════
  // S = { v, nick, key,
  //       days:{날:{b 맞힌 수, t 문제 수, r 다시 걸은 횟수, at 처음 끝낸 때}}, ok:{구역:[맞힌 문제 차례]},
  //       w:{문제 이름: ±시각}, miss:{문제 이름: 틀린 횟수}, rc:{구역: 복습 횟수}, walked:[걸은 날짜],
  //       prog: 푸는 중인 산책 {kind, day, zone, ids, res, put, at} 또는 null, at }
  //   fav:{문제 이름: ±시각} 는 ♥ 좋아하는 낱말(+이면 켬, -이면 끔).
  //   w 의 값이 +이면 "오답 낱말장에 있음", -이면 "다시 맞힘". 기기끼리 합칠 때 더 나중 것을 따릅니다.
  var LS_CUR = 'nadmal2_cur', LS_USER = 'nadmal2_u_', LS_FS = 'nadmal2_fs';
  var S = null;        // 지금 들어온 사람
  var play = null;     // 지금 걷는 산책
  var rev = 0;         // 바뀔 때마다 +1 (서버에 보낸 뒤 또 바뀌었는지 알려고)

  function newState(nick, key) {
    return { v: 1, nick: nick, key: key, days: {}, ok: {}, w: {}, miss: {}, rc: {}, fav: {}, walked: [], prog: null, at: now(), dirty: true };
  }
  function cleanProg(p) {
    if (!p || typeof p !== 'object' || !+p.at) return null;
    if (['day', 'zone', 'wrong', 'free'].indexOf(p.kind) < 0) return null;
    if (!Array.isArray(p.ids) || !p.ids.length || p.ids.length > 10 || !p.ids.every(validId)) return null;
    var o = { kind: p.kind, ids: p.ids.slice(), res: {}, put: {}, at: +p.at }, k;
    if (p.kind === 'day') { o.day = Math.floor(+p.day); if (!(o.day >= 1 && o.day <= LAST)) return null; }
    if (p.kind === 'zone') { if (!ZONES[p.zone]) return null; o.zone = p.zone; }
    if (p.res && typeof p.res === 'object') for (k in p.res) if (o.ids.indexOf(k) >= 0) o.res[k] = p.res[k] ? 1 : 0;
    if (p.put && typeof p.put === 'object') for (k in p.put) if (o.ids.indexOf(k) >= 0 && p.put[k]) o.put[k] = 1;
    return o;
  }
  // 어디서 온 자료든(이 기기·서버) 모양을 바로잡아 돌려줍니다. 알 수 없는 값은 버립니다.
  function clean(x, nick, key) {
    var o = newState(nick || '', key || ''), k, d;
    if (!x || typeof x !== 'object') return o;
    if (typeof x.nick === 'string' && !nick) o.nick = x.nick.slice(0, 10);
    if (typeof x.key === 'string' && !key) o.key = x.key;
    o.at = +x.at || 0;
    o.dirty = !!x.dirty;
    for (d = 1; d <= LAST; d++) {
      var v = x.days && x.days[d];
      if (v && typeof v === 'object') o.days[d] = { b: Math.max(0, Math.min(10, Math.floor(+v.b || 0))), t: Math.max(0, Math.min(10, Math.floor(+v.t || 0))), r: Math.max(0, Math.floor(+v.r || 0)), at: +v.at || 0 };
    }
    ZORDER.forEach(function (z) {
      var a = x.ok && x.ok[z];
      if (Array.isArray(a)) {
        a = a.map(Number).filter(function (i, n, all) { return i >= 0 && i < BANKS[z].length && i === Math.floor(i) && all.indexOf(i) === n; });
        if (a.length) o.ok[z] = a.sort(function (p, q) { return p - q; });
      }
      if (x.rc && +x.rc[z] > 0) o.rc[z] = Math.floor(+x.rc[z]);
    });
    if (x.w && typeof x.w === 'object') for (k in x.w) if (validId(k) && +x.w[k]) o.w[k] = +x.w[k];
    if (x.miss && typeof x.miss === 'object') for (k in x.miss) if (validId(k) && +x.miss[k] > 0) o.miss[k] = Math.floor(+x.miss[k]);
    if (x.fav && typeof x.fav === 'object') for (k in x.fav) if (validId(k) && +x.fav[k]) o.fav[k] = +x.fav[k];
    if (Array.isArray(x.walked)) {
      o.walked = x.walked.filter(function (s, n, all) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && all.indexOf(s) === n; }).sort().slice(-400);
    }
    o.prog = cleanProg(x.prog);
    return o;
  }

  // 두 기록 합치기(이 기기 a + 서버 b). 순서를 바꿔 합쳐도, 여러 번 합쳐도 결과가 같습니다.
  function merge(a, b) {
    if (!b) return a;
    var o = newState(a.nick, a.key), k, d;
    o.at = Math.max(a.at || 0, b.at || 0);
    o.dirty = !!a.dirty;
    for (d = 1; d <= LAST; d++) {
      var da = a.days[d], db = b.days[d];
      if (da || db) {
        da = da || db; db = db || da;
        o.days[d] = { b: Math.max(da.b, db.b), t: Math.max(da.t, db.t), r: Math.max(da.r, db.r), at: Math.min(da.at || db.at, db.at || da.at) };
      }
    }
    ZORDER.forEach(function (z) {
      var arr = (a.ok[z] || []).slice();
      (b.ok[z] || []).forEach(function (i) { if (arr.indexOf(i) < 0) arr.push(i); });
      if (arr.length) o.ok[z] = arr.sort(function (p, q) { return p - q; });
      var rc = Math.max(a.rc[z] || 0, b.rc[z] || 0);
      if (rc) o.rc[z] = rc;
    });
    [a.w, b.w].forEach(function (w) { for (k in w) if (!o.w[k] || Math.abs(w[k]) > Math.abs(o.w[k])) o.w[k] = w[k]; });
    [a.miss, b.miss].forEach(function (ms) { for (k in ms) o.miss[k] = Math.max(o.miss[k] || 0, ms[k]); });
    [a.fav, b.fav].forEach(function (f) { for (k in f) if (!o.fav[k] || Math.abs(f[k]) > Math.abs(o.fav[k])) o.fav[k] = f[k]; });
    o.walked = a.walked.slice();
    b.walked.forEach(function (s) { if (o.walked.indexOf(s) < 0) o.walked.push(s); });
    o.walked = o.walked.sort().slice(-400);
    // 푸는 중이던 산책은 더 나중 것을 따릅니다.
    // 다만 다른 기기에서 그날을 이미 끝냈다면(끝낸 때가 더 나중) 그 표시는 버립니다.
    function live(p) { return p && !(p.kind === 'day' && o.days[p.day] && o.days[p.day].at > p.at) ? p : null; }
    var pa = live(a.prog), pb = live(b.prog);
    o.prog = (!pb || (pa && pa.at >= pb.at)) ? (pa || null) : pb;
    return o;
  }

  function loadUser(key) {
    try {
      var raw = localStorage.getItem(LS_USER + key);
      if (!raw) return null;
      var st = clean(JSON.parse(raw));
      return st.key === key && st.nick ? st : null;
    } catch (e) { return null; }
  }
  function saveLocal() {
    if (!S) return;
    try { localStorage.setItem(LS_USER + S.key, JSON.stringify(S)); } catch (e) {}
  }
  // 기록이 바뀔 때마다 부릅니다: 이 기기에 바로 적고, 조금 뒤 서버로 보냅니다.
  function touch() {
    S.at = now(); S.dirty = true; rev++;
    saveLocal();
    scheduleSync(20000);
  }

  // ═══════════ 규칙 ═══════════
  function doneCount() { var n = 0; for (var d = 1; d <= LAST; d++) { if (S.days[d]) n++; else break; } return n; }
  function curDay() { return Math.min(LAST, doneCount() + 1); }    // 지금 걸을 차례인 날
  function graduated() { return !!S.days[LAST]; }                  // 두 여행을 모두 끝냄(자유 산책이 열림)
  function second() { return !!S.days[30]; }                       // 두 번째 여행이 열렸는지
  // 지금 열려 있는 문제 수(두 번째 여행이 열리면 창고 자리가 늘어납니다)
  function openTotal(z) { return second() ? BANKS[z].length : FIRST[z]; }
  function acornCount() { var n = 0; ZORDER.forEach(function (z) { n += (S.ok[z] || []).length; }); return n; }
  function wrongIds() {
    return Object.keys(S.w).filter(function (k) { return S.w[k] > 0 && validId(k); }).sort(function (p, q) { return S.w[p] - S.w[q]; });
  }
  // 친구 하트: 그 구역의 날(여행마다 4번)을 끝낸 횟수. 두 번째 여행에서는 하트가 금빛으로 바뀝니다(5~8).
  function hearts(z) { var zi = ZORDER.indexOf(z), n = 0; for (var k = 0; k < 8; k++) if (S.days[zi + 1 + 7 * (k % 4) + 30 * Math.floor(k / 4)]) n++; return n; }
  var HEART_GOLD = Art.ICON.heartOn.replace('#F29DBC', '#F2B632');
  function heartsHTML(n) {
    var s = '';
    for (var i = 0; i < 4; i++) s += i < n - 4 ? HEART_GOLD : i < n ? Art.ICON.heartOn : Art.ICON.heartOff;
    return '<span class="hearts" aria-label="' + (n > 4 ? '하트 4칸, 그 가운데 금빛 ' + (n - 4) + '칸' : '하트 ' + n + '칸') + '">' + s + '</span>';
  }
  function answered(p) { return p && p.res ? Object.keys(p.res).length : 0; }
  // 이번 주(월~일) 날짜 7개
  function weekDates() {
    var d = new Date(), out = [], mon = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
    for (var i = 0; i < 7; i++) out.push(dateStr(new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i)));
    return out;
  }

  // ═══════════ 화면 바꾸기 ═══════════
  var VIEWS = ['login', 'home', 'walk', 'done', 'dex', 'wrong', 'play'];
  var view = '';
  function show(name) {
    view = name;
    VIEWS.forEach(function (v) { $('view-' + v).classList.toggle('on', v === name); });
    var nav = name === 'home' || name === 'dex' || name === 'wrong';
    $('nav').classList.toggle('hidden', !nav);
    document.body.classList.toggle('has-nav', nav);
    Array.prototype.forEach.call($('nav').querySelectorAll('button'), function (b) { b.classList.toggle('on', b.dataset.nav === name); });
    if (name !== 'walk') hideSheet();
    clearTimeout(toastT); $('toast').classList.add('hidden');
    window.scrollTo(0, 0);
  }

  var toastT = 0;
  function toast(msg) {
    var t = $('toast');
    t.textContent = msg; t.classList.remove('hidden');
    clearTimeout(toastT);
    toastT = setTimeout(function () { t.classList.add('hidden'); }, 2200);
  }

  // 알림 창. yes/no 글자를 주고, 누른 쪽(true/false)을 돌려줍니다. no 가 없으면 단추 하나.
  function ask(o) {
    return new Promise(function (res) {
      var art = $('modal-art');
      art.className = 'modal-art' + (o.art ? '' : ' hidden') + (o.wide ? ' wide' : '');
      art.innerHTML = o.art || '';
      $('modal-title').textContent = o.title || '';
      $('modal-msg').textContent = o.msg || '';
      $('modal-yes').textContent = o.yes || '좋아요';
      $('modal-no').textContent = o.no || '';
      $('modal-no').classList.toggle('hidden', !o.no);
      $('modal').classList.remove('hidden');
      function done(v) { $('modal').classList.add('hidden'); $('modal-yes').onclick = $('modal-no').onclick = null; res(v); }
      $('modal-yes').onclick = function () { done(true); };
      $('modal-no').onclick = function () { done(false); };
    });
  }

  // ═══════════ 첫 화면 ═══════════
  var pending = null;   // 이 기기에 남아 있는 지난번 사람
  function showLogin(formOnly) {
    var cur = null;
    try { cur = localStorage.getItem(LS_CUR); } catch (e) {}
    pending = !formOnly && cur ? loadUser(cur) : null;
    $('login-back').classList.toggle('hidden', !pending);
    $('login-form').classList.toggle('hidden', !!pending);
    if (pending) $('back-name').textContent = pending.nick + ' 님, 반가워요!';
    $('login-msg').textContent = '';
    $('in-pin').value = '';
    show('login');
  }

  async function sha256(text) {
    var buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.prototype.map.call(new Uint8Array(buf), function (b) { return (b < 16 ? '0' : '') + b.toString(16); }).join('');
  }

  var busy = false, FINDING = '산책길을 찾고 있어요…';
  function setBusy(on, msg) {
    busy = on;
    $('btn-enter').disabled = on;
    $('login-msg').textContent = msg || '';
  }

  async function submitLogin() {
    if (busy) return;
    var nick = $('in-nick').value.replace(/\s+/g, ' ').trim();
    var pin = $('in-pin').value.trim();
    if (!nick) { $('login-msg').textContent = '별명을 써 주세요.'; $('in-nick').focus(); return; }
    if (!/^\d{4}$/.test(pin)) { $('login-msg').textContent = '비밀 숫자 4자리를 써 주세요.'; $('in-pin').focus(); return; }
    if (!(window.crypto && crypto.subtle)) { $('login-msg').textContent = '이 주소에서는 들어갈 수 없어요. https:// 로 시작하는 주소로 열어 주세요.'; return; }
    setBusy(true, FINDING);
    try {
      // 비밀 숫자는 어디에도 그대로 두지 않습니다. 별명과 섞어 알아볼 수 없는 글자(열쇠)로 바꿔서만 씁니다.
      var key = await sha256('nadmal|' + nick + '|' + pin);
      var local = loadUser(key);
      if (local) { enter(local); return; }             // 이 기기에서 하던 사람
      for (;;) {
        var r = await remoteGet(key);
        if (r.state === 'ok' && r.data) { var st = merge(newState(nick, key), clean(r.data, nick, key)); st.dirty = false; enter(st); return; }
        if (r.state === 'ok' || r.state === 'off') {
          var yes = await ask({
            art: Art.sok('normal'), title: '처음 오셨나요?',
            msg: '‘' + nick + '’ 님의 새 산책길을 만들어요.\n이 별명과 숫자를 꼭 기억해 주세요.\n\n전에 하던 분이면 별명과 숫자를 다시 확인해 주세요.',
            yes: '새로 시작', no: '다시 쓰기'
          });
          if (yes) enter(newState(nick, key));
          return;
        }
        var go = await ask({
          title: '인터넷 연결이 약해요',
          msg: '지금은 서버에서 기록을 찾지 못했어요.\n이 기기에서 먼저 시작해도 돼요. 전에 하던 기록은 연결되면 저절로 합쳐져요.',
          yes: '이 기기에서 시작', no: '다시 찾아보기'
        });
        if (go) { enter(newState(nick, key)); return; }
      }
    } catch (e) {
      $('login-msg').textContent = '잠깐 문제가 생겼어요. 다시 눌러 주세요.';
    } finally {
      setBusy(false, $('login-msg').textContent === FINDING ? '' : $('login-msg').textContent);
    }
  }

  function enter(st) {
    S = st; play = null; rev++;
    try { localStorage.setItem(LS_CUR, S.key); } catch (e) {}
    saveLocal();
    mapWeek = -1;
    showHome();
    syncNow();
  }

  // ═══════════ 홈: 산책길 지도 ═══════════
  var mapWeek = -1;      // 지금 보고 있는 주(0~3, 4는 마지막 길)
  var mapJ = 0;          // 지금 보고 있는 여행(0 첫 번째, 1 두 번째)
  function showHome() {
    play = null;
    if (mapWeek < 0) { mapJ = jOf(curDay()); mapWeek = Math.min(4, Math.floor((dIn(curDay()) - 1) / 7)); }
    if (!second()) mapJ = 0;
    renderHome();
    show('home');
  }

  function renderHome() {
    var cur = curDay(), grad = graduated(), kind = dayKind(cur);
    // 인사
    var hello = $('hello');
    if (grad) hello.innerHTML = esc(S.nick) + ' 님, 두 번째 여행까지 모두 걸었어요!';
    else {
      var z = ZONES[kind];
      hello.innerHTML = esc(S.nick) + ' 님, 오늘은 <b style="background:' + (z ? z.fill : '#fff') + '">' + esc(dayName(cur)) + '</b>'
        + (z ? '에 가는 날!' : kind === 'mixed' ? '을 떠나는 날!' : '을 하는 날!');
    }
    // 여행 고르기(두 번째 여행이 열린 뒤에만 보임)
    var jr = $('journeys');
    jr.innerHTML = '';
    jr.classList.toggle('hidden', !second());
    if (second()) ['첫 번째 여행', '두 번째 여행'].forEach(function (name, j) {
      var b = document.createElement('button');
      b.className = j === mapJ ? 'on' : '';
      b.textContent = name;
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', j === mapJ ? 'true' : 'false');
      b.onclick = function () { mapJ = j; mapWeek = 0; renderHome(); };
      jr.appendChild(b);
    });
    // 주 고르기
    var weeks = $('weeks');
    weeks.innerHTML = '';
    ['1주', '2주', '3주', '4주', '마지막'].forEach(function (name, w) {
      var b = document.createElement('button');
      b.className = w === mapWeek ? 'on' : '';
      b.textContent = name;
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', w === mapWeek ? 'true' : 'false');
      b.onclick = function () { mapWeek = w; renderHome(); };
      weeks.appendChild(b);
    });
    $('map').innerHTML = mapSVG(mapWeek);
    // 큰 단추
    var p = S.prog, start = $('btn-start');
    if (p && answered(p) > 0) start.textContent = '이어서 걷기 (' + answered(p) + '/' + p.ids.length + ')';
    else start.textContent = grad ? '자유 산책' : jOf(cur) ? '두 번째 여행 · ' + dIn(cur) + '일째 시작' : cur + '일째 산책 시작';
    // 숫자 칸
    var wd = weekDates(), paws = wd.map(function (d) { return S.walked.indexOf(d) >= 0 ? Art.ICON.pawOn : Art.ICON.pawOff; }).join('');
    $('st-walk').innerHTML = '<span class="paws" aria-label="이번 주에 걸은 날">' + paws + '</span><span class="st-l">걸은 날 <b>' + S.walked.length + '일</b></span>';
    $('st-acorn').innerHTML = Art.acorn() + '<span class="st-l">낱말 창고 <b>' + acornCount() + '알</b></span>';
    var wn = wrongIds().length;
    $('st-wrong').innerHTML = Art.acorn('pale') + '<span class="st-l">오답 낱말장 <b>' + wn + '개</b></span>';
    renderZoneCards();
    drawSndChip();
  }

  // 한 주의 길(디딤돌 7개) 또는 마지막 길(29일·30일)
  var P7 = [[44, 246], [118, 214], [192, 242], [264, 206], [258, 122], [176, 98], [92, 84]], P2 = [[92, 176], [220, 104]];
  function mapSVG(week) {
    var last = week >= 4, P = last ? P2 : P7, H = last ? 236 : 296, cur = curDay(), grad = graduated();
    var days = (last ? [29, 30] : P7.map(function (_, i) { return week * 7 + i + 1; })).map(function (d) { return d + 30 * mapJ; });
    var path = 'M' + P[0][0] + ' ' + P[0][1], i;
    for (i = 1; i < P.length; i++) { var a = P[i - 1], b = P[i]; path += ' Q' + ((a[0] + b[0]) / 2 + (i % 2 ? 10 : -10)) + ' ' + ((a[1] + b[1]) / 2 + (i % 2 ? -22 : 22)) + ' ' + b[0] + ' ' + b[1]; }
    var s = '<svg viewBox="0 0 312 ' + H + '" xmlns="http://www.w3.org/2000/svg" role="group" aria-label="' + (last ? '마지막 길' : (week + 1) + '주째 길') + '">';
    s += last ? '<circle cx="40" cy="60" r="20" fill="#C9EDD6"/><circle cx="276" cy="196" r="18" fill="#C9EDD6"/>'
      : '<circle cx="34" cy="150" r="20" fill="#C9EDD6"/><circle cx="56" cy="138" r="13" fill="#C9EDD6"/><circle cx="288" cy="42" r="18" fill="#C9EDD6"/><circle cx="268" cy="54" r="11" fill="#C9EDD6"/><circle cx="130" cy="150" r="14" fill="#C9EDD6"/>';
    s += '<path d="' + path + '" stroke="#fff" stroke-width="16" fill="none" stroke-linecap="round"/><path d="' + path + '" stroke="#BFE3CB" stroke-width="3" fill="none" stroke-dasharray="2 10" stroke-linecap="round"/>';
    var sokAt = null;
    days.forEach(function (day, n) {
      var p = P[n], kind = dayKind(day), z = ZONES[kind] || { fill: '#fff', deep: '#D6E2EF' }, d = S.days[day];
      var open = day <= cur || grad, isCur = day === cur && !grad;
      var label = dIn(day) + '일' + (kind === 'review' ? ' 복습' : kind === 'mixed' ? ' 종합' : kind === 'grad' ? ' 졸업' : '');
      var say = dayLabel(day) + ' ' + dayName(day) + (d ? ', 끝냄' + (d.r ? ', 다시 걸은 횟수 ' + d.r : '') : isCur ? ', 오늘 걸을 차례' : open ? '' : ', 아직 잠겨 있어요');
      s += '<g class="stone' + (open ? ' open' : '') + '" data-day="' + day + '"' + (open ? ' role="button" tabindex="0"' : '') + ' aria-label="' + say + '">';
      s += '<g' + (open ? '' : ' opacity=".6"') + '><ellipse cx="' + p[0] + '" cy="' + (p[1] + 5) + '" rx="27" ry="24" fill="' + z.deep + '"/><ellipse cx="' + p[0] + '" cy="' + p[1] + '" rx="27" ry="24" fill="' + z.fill + '"/>';
      s += '<svg x="' + (p[0] - 17) + '" y="' + (p[1] - 18) + '" width="34" height="34" viewBox="0 0 64 64">' + Art.sceneIn(kind) + '</svg></g>';
      s += '<text x="' + p[0] + '" y="' + (p[1] + 44) + '" text-anchor="middle" class="st-day' + (isCur ? ' cur' : '') + '">' + label + '</text>';
      if (d) s += '<svg x="' + (p[0] + 8) + '" y="' + (p[1] - 32) + '" width="30" height="30" viewBox="0 0 40 40">' + Art.stampIn() + '</svg>';
      if (d && d.r) {                                        // 다시 걸은 날: 작은 꽃 도장(3개까지, 넘으면 꽃 ×N)
        var fx = p[0] - 40, fy = p[1] - 30;
        if (d.r <= 3) for (var f = 0; f < d.r; f++) s += '<svg x="' + (fx + f * 13) + '" y="' + (fy - f * 7) + '" width="17" height="17" viewBox="0 0 24 24">' + Art.flowerIn() + '</svg>';
        else s += '<svg x="' + fx + '" y="' + (fy - 6) + '" width="18" height="18" viewBox="0 0 24 24">' + Art.flowerIn() + '</svg><text x="' + (fx + 19) + '" y="' + (fy + 8) + '" class="st-rep">×' + (d.r > 99 ? '99+' : d.r) + '</text>';
      }
      s += '</g>';
      if (isCur) sokAt = p;
    });
    // 한 주를 다 걸으면 길 끝에 깃발
    if (!last && days.every(function (dd) { return S.days[dd]; })) s += '<svg x="' + (P[6][0] - 52) + '" y="' + (P[6][1] - 44) + '" width="32" height="32" viewBox="0 0 28 28">' + Art.flagIn() + '</svg>';
    if (sokAt) s += '<g class="hop" pointer-events="none"><svg x="' + (sokAt[0] - 29) + '" y="' + (sokAt[1] - 70) + '" width="62" height="62" viewBox="0 0 120 120">' + Art.sokIn('normal') + '</svg></g>';
    return s + '</svg>';
  }

  // 구역 복습 코너
  function renderZoneCards() {
    var box = $('zcards');
    box.innerHTML = '';
    ZORDER.forEach(function (zk) {
      var z = ZONES[zk], n = (S.ok[zk] || []).length, tot = Math.max(n, openTotal(zk)), h = hearts(zk), rc = S.rc[zk] || 0;
      var card = document.createElement('div');
      card.className = 'zcard';
      card.innerHTML = (h ? Art.friendBadge(zk, z.fill) : Art.sceneBadge(zk, z.fill))
        + '<div class="zc-t"><div class="zc-n">' + esc(z.name) + '</div>'
        + '<div class="zc-s">' + (h ? heartsHTML(h) + '<span>' + esc(z.fname) + (h >= 4 ? ' · 단짝' : '') + '</span>' : '<span>아직 못 만난 친구</span>') + '</div>'
        + '<div class="zc-s"><span>문제 ' + n + '/' + tot + (rc ? ' · 복습 ' + rc + '회' : '') + '</span></div></div>';
      var b = document.createElement('button');
      b.className = 'zc-go' + (n ? '' : ' lock');
      b.textContent = '복습';
      if (n) { b.style.background = z.fill; b.style.boxShadow = '0 3px 0 ' + z.deep; }
      b.setAttribute('aria-label', z.name + ' 복습' + (n ? '' : ' (아직 잠겨 있어요)'));
      b.onclick = function () { if (n) startZone(zk); else toast('이 구역을 한 번 산책하면 복습이 열려요'); };
      card.appendChild(b);
      box.appendChild(card);
    });
  }

  // ═══════════ 산책 시작 ═══════════
  function newPlay(kind, ids, extra) {
    var p = { kind: kind, ids: ids, res: {}, put: {}, at: now(), fresh: {}, closed: false, pos: 0 };
    for (var k in extra) p[k] = extra[k];
    return p;
  }
  function resumePlay(pr) {
    var p = newPlay(pr.kind, pr.ids.slice(), { day: pr.day, zone: pr.zone });
    p.res = pr.res || {}; p.put = pr.put || {}; p.at = pr.at;
    return p;
  }
  function sameProg(kind, key) {
    var p = S.prog;
    if (!p || p.kind !== kind || !answered(p)) return null;
    if (kind === 'day' && p.day !== key) return null;
    if (kind === 'zone' && p.zone !== key) return null;
    return p;
  }
  function begin(p) {
    play = p;
    // 묶음으로 푸는 날(숲: 짝 잇기, 마을: 바구니)인지
    var k = p.kind === 'day' ? dayKind(p.day) : '';
    p.batch = k === 'kwangye' ? 'match' : k === 'bunryu' ? 'sort' : '';
    p.pos = 0;
    while (p.pos < p.ids.length - 1 && p.res[p.ids[p.pos]] != null) p.pos++;
    show('walk');
    renderQ();
  }

  async function startDay(day) {
    var pr = sameProg('day', day);
    if (pr) { begin(resumePlay(pr)); return; }
    var kind = dayKind(day), z = ZONES[kind];
    if (z && hearts(kind) === 0) {                 // 그 구역에 처음 가는 날: 친구를 처음 만남
      await ask({
        art: Art.friend(kind, 'happy'), title: '안녕! 나는 ' + z.fname + josa(z.fname, '이에요', '예요'),
        msg: z.name + '에 사는 ' + z.fkind + josa(z.fkind, '이에요', '예요') + '.\n' + z.hello, yes: '같이 가요'
      });
      if (!S) return;
    }
    begin(newPlay('day', picksForDay(day), { day: day }));
  }
  function startMain() {
    var p = S.prog;
    if (p && answered(p) > 0) { begin(resumePlay(p)); return; }
    if (graduated()) startFree(); else startDay(curDay());
  }
  function startFree() {
    var ids = shuffle(ZORDER).slice(0, 5).map(function (z) { return mkId(z, Math.floor(Math.random() * BANKS[z].length)); });
    begin(newPlay('free', ids, {}));
  }
  // 구역 복습: 맞힌 문제가 쌓인 곳에서 한 번에 10문제까지. 복습할 때마다 다음 묶음이 나와 골고루 돌아갑니다.
  function startZone(zk) {
    var pr = sameProg('zone', zk);
    if (pr) { begin(resumePlay(pr)); return; }
    var pool = (S.ok[zk] || []).slice().sort(function (a, b) { return a - b; }), ids = [], off = ((S.rc[zk] || 0) * 10) % pool.length;
    for (var i = 0; i < Math.min(10, pool.length); i++) ids.push(mkId(zk, pool[(off + i) % pool.length]));
    if (!ids.length) return;
    begin(newPlay('zone', shuffle(ids), { zone: zk }));
  }
  function startWrong() {
    var ids = wrongIds().slice(0, 5);
    if (!ids.length) return;
    begin(newPlay('wrong', ids, {}));
  }

  // ═══════════ 풀기 ═══════════
  function isComplete() {
    var p = play;
    if (p.batch === 'sort') return p.ids.every(function (id) { return p.put[id]; });
    return p.ids.every(function (id) { return p.res[id] != null; });
  }
  // 푸는 중인 자리(다음에 열면 여기서 이어집니다)
  function progOf(p) {
    var o = { kind: p.kind, ids: p.ids, res: p.res, put: p.put, at: now() };
    if (p.kind === 'day') o.day = p.day;
    if (p.kind === 'zone') o.zone = p.zone;
    return o;
  }
  function saveProg() { S.prog = play.closed ? null : progOf(play); }
  // 한 문제의 첫 답을 기록합니다(문제마다 한 번만). 다 풀면 그 순간 도장이 찍힙니다.
  function record(id, ok) {
    var p = play, t = now();
    if (p.res[id] == null) {
      p.res[id] = ok ? 1 : 0;
      var z = zOf(id), i = iOf(id);
      if (ok) {
        var arr = S.ok[z] || (S.ok[z] = []);
        if (arr.indexOf(i) < 0) { arr.push(i); p.fresh[id] = 1; }
        if (S.w[id] > 0) S.w[id] = -t;
      } else {
        S.w[id] = t;
        S.miss[id] = (S.miss[id] || 0) + 1;
      }
    }
    if (!p.closed && isComplete()) closeWalk();
    saveProg();
    touch();
    drawAcorns();
  }
  function closeWalk() {
    var p = play, today = dateStr();
    p.closed = true;
    p.score = p.ids.filter(function (id) { return p.res[id] === 1; }).length;
    if (S.walked.indexOf(today) < 0) S.walked.push(today);
    if (p.kind === 'day') {
      var d = S.days[p.day];
      if (!d) { S.days[p.day] = { b: p.score, t: p.ids.length, r: 0, at: now() }; p.first = true; }
      else { d.r = (d.r || 0) + 1; d.b = Math.max(d.b, p.score); p.first = false; }
    } else if (p.kind === 'zone') {
      S.rc[p.zone] = (S.rc[p.zone] || 0) + 1;
    }
  }

  function drawAcorns() {
    if (!play) return;
    $('acorns').innerHTML = play.ids.map(function (id) { var r = play.res[id]; return Art.acorn(r == null ? 'none' : r ? '' : 'pale'); }).join('');
    $('acorns').className = 'acorns' + (play.ids.length > 6 ? ' many' : '');
  }
  function setBand(zk, count) {
    var z = ZONES[zk], band = $('zband');
    band.style.background = z.fill; band.style.boxShadow = '0 4px 0 ' + z.deep;
    band.innerHTML = Art.scene(zk) + '<span class="zb-n">' + esc(z.name) + '</span><span class="zb-c" style="color:' + z.tone + '">' + esc(count) + '</span>';
  }
  // 듣기 단추(누르면 기기의 한국어 읽기 기능으로 읽어 줍니다). 읽기 기능이 없는 기기에서는 보이지 않습니다.
  function listenBtn(text) { return Snd.canSay && text ? '<button class="listen sm" data-say="' + esc(text) + '">' + Art.ICON.sound + '듣기</button>' : ''; }
  function sayBtn(text) { return Snd.canSay && text ? '<button class="wc-s" data-say="' + esc(text) + '" aria-label="듣기">' + Art.ICON.sound + '</button>' : ''; }
  function qCard(inner, say) {
    return '<div class="q"><div class="mini" id="mini">' + Art.sok('normal', { noGlass: true }) + '</div>' + inner + '<div class="q-snd" id="q-snd">' + listenBtn(say) + '</div></div>';
  }
  function setMood(m) { var el = $('mini'); if (el) { el.innerHTML = Art.sok(m, { noGlass: true }); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); } }

  function renderQ() {
    var p = play;
    hideSheet();
    drawAcorns();
    if (p.batch === 'match') { renderMatch(); return; }
    if (p.batch === 'sort') { renderSort(); return; }
    var id = p.ids[p.pos], z = zOf(id);
    setBand(z, '· ' + (p.pos + 1) + ' / ' + p.ids.length);
    if (z === 'daui') qDaui(id);
    else if (z === 'dongeum') qDongeum(id);
    else if (z === 'yeoneo') qYeoneo(id);
    else if (z === 'kwangye') qKwangye(id);
    else if (z === 'bunryu') qBunryu(id);
    else qSajeon(id);
    window.scrollTo(0, 0);
  }

  // 공통 객관식: 보기 자리를 섞고, 답한 뒤에는 다른 보기를 눌러 뜻을 비교할 수 있습니다.
  // cfg = { id, prompt(HTML), options:[{html, label, gloss, say}], answer, cls, say(풀기 전 듣기), afterSay(답한 뒤에만 듣기) }
  function mc(cfg) {
    var box = $('qbox'), first = null, done = false;
    box.innerHTML = qCard(cfg.prompt, cfg.say) + '<div class="opts' + (cfg.cls ? ' ' + cfg.cls : '') + '" id="opts"></div>';
    var opts = $('opts');
    shuffle(cfg.options.map(function (_, i) { return i; })).forEach(function (oi) {
      var b = document.createElement('button');
      b.className = 'opt'; b.dataset.oi = oi; b.innerHTML = '<span>' + cfg.options[oi].html + '</span>';
      b.onclick = function () { pick(oi); };
      opts.appendChild(b);
    });
    function paint(sel) {
      Array.prototype.forEach.call(opts.children, function (x) {
        var xi = +x.dataset.oi, tag = x.querySelector('i');
        if (tag) tag.remove();
        x.classList.remove('good', 'miss', 'peek', 'sel');
        if (xi === cfg.answer) { x.classList.add('good'); x.insertAdjacentHTML('beforeend', '<i>정답</i>'); }
        else if (xi === first) { x.classList.add('miss'); x.insertAdjacentHTML('beforeend', '<i>내가 고른 것</i>'); }
        else if (xi === sel) x.classList.add('peek');
        if (xi === sel) x.classList.add('sel');
      });
    }
    function pick(oi) {
      var ok = oi === cfg.answer;
      if (!done) {
        done = true;
        if (!ok) first = oi;
        firstOk = ok;
        if (ok) Snd.good();
        setMood(ok ? 'happy' : 'tilt');
        record(cfg.id, ok);
        if (cfg.afterSay && $('q-snd') && !$('q-snd').firstChild) $('q-snd').innerHTML = listenBtn(cfg.afterSay);
      }
      paint(oi);
      var o = cfg.options[oi];
      showSheet({ ok: firstOk, noMiss: cfg.noMiss, html: (o.label ? '<b>' + esc(o.label) + '</b> — ' : '') + esc(o.gloss), say: o.say || o.label, hint: true });
    }
    var firstOk = false;
  }

  // 다의어 섬
  function qDaui(id) {
    var it = itemOf(id);
    mc({
      id: id, answer: it.answer, say: it.target,
      prompt: '<p class="ask">밑줄 친 <b>' + esc(it.word) + '</b>' + josa(it.word, '과', '와') + ' <b>같은 뜻</b>으로 쓰인 것은?</p><p class="sent">「 ' + uWord(it.target, it.word) + ' 」</p>',
      options: it.options.map(function (o, i) { return { html: uWord(o, it.word), label: o, gloss: (it.glosses && it.glosses[i]) || '' }; })
    });
  }
  // 소리 골짜기 — 같은 뜻으로 쓰인 문장 고르기
  function qDongeum(id) {
    var it = itemOf(id);
    mc({
      id: id, answer: it.answer, cls: 'long', afterSay: it.sentence,
      prompt: '<p class="sent sm">「' + uWord(it.sentence, it.word) + '」</p><p class="ask">밑줄 친 <b>' + esc(it.word) + '</b>' + josa(it.word, '과', '와') + ' <b>같은 뜻</b>으로 쓰인 문장은?</p>',
      options: it.options.map(function (o, i) { return { html: uWord(o, it.word), label: o, gloss: (it.glosses && it.glosses[i]) || '' }; })
    });
  }
  // 짝꿍 낱말 골목
  function qYeoneo(id) {
    var it = itemOf(id);
    mc({
      id: id, answer: it.answer, afterSay: it.phrase.replace('___', it.options[it.answer]),
      prompt: '<p class="ask">빈칸에 가장 <b>어울리는</b> 낱말은?</p><p class="sent">' + esc(it.phrase) + '</p>',
      options: it.options.map(function (o, i) {
        return { html: esc(o), label: it.phrase.replace('___', o), gloss: o + ': ' + ((it.glosses && it.glosses[i]) || '') + ' · ' + (i === it.answer ? '자연스럽게 어울려요 ✓' : '이 낱말과는 어울리지 않아요') };
      })
    });
  }
  // 비슷한말·반대말 — 복습·혼합용 객관식(다른 보기를 누르면 그 낱말의 짝과 뜻을 보여 줍니다)
  function qKwangye(id) {
    var it = itemOf(id), K = BANKS.kwangye;
    var others = shuffle(K.filter(function (x) { return x.b !== it.b && x.a !== it.b && x.b !== it.a && x.a !== it.a; })).slice(0, 2);
    var options = [{ html: esc(it.b), label: it.a + (it.rel === '유의' ? ' ≒ ' : ' ↔ ') + it.b, gloss: it.g, say: it.b }];
    others.forEach(function (x) {
      options.push({ html: esc(x.b), label: x.b, say: x.b, gloss: '‘' + x.a + '’' + (x.rel === '유의' ? josa(x.a, '과', '와') + ' 비슷한 말이에요 · ' + x.g : '의 반대말이에요 · ' + x.g) });
    });
    mc({
      id: id, answer: 0, say: it.a,
      prompt: '<p class="ask"><b class="big">' + esc(it.a) + '</b>' + josa(it.a, '과', '와') + ' 뜻이 <b>' + (it.rel === '유의' ? '비슷한' : '반대인') + '</b> 낱말은?</p>',
      options: options
    });
  }
  // 낱말 분류 — 복습·혼합용 객관식
  function qBunryu(id) {
    var it = itemOf(id), mean = (it.h ? it.h + ' · ' : '') + (it.m || '');
    mc({
      id: id, answer: CATS.indexOf(it.cat), say: it.w,
      prompt: '<p class="ask"><b class="big">' + esc(it.w) + '</b>' + josa(it.w, '은', '는') + ' 어느 갈래일까요?</p>',
      options: CATS.map(function (c) {
        return c === it.cat ? { html: c, label: it.w + ' (' + c + ')', gloss: mean || c, say: it.w } : { html: c, label: c, gloss: CAT_INFO[c] || '', say: c };
      })
    });
  }
  // 사전 탐험대
  function qSajeon(id) {
    var it = itemOf(id), box = $('qbox');
    if (it.type === 'base') {
      box.innerHTML = qCard('<p class="ask">이 낱말의 <b>기본형</b>을 써 보세요</p><p class="sent huge">' + esc(it.shown) + '</p>', it.shown)
        + '<input class="input base" id="base-in" type="text" placeholder="기본형 입력" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done">'
        + '<button class="btn" id="base-ok">확인</button>';
      var inp = $('base-in'), submit = function () {
        var val = (inp.value || '').trim();
        if (!val || play.res[id] != null) return;
        var ok = val === it.answer;
        inp.disabled = true; inp.classList.add(ok ? 'good' : 'miss'); inp.blur();
        $('base-ok').classList.add('hidden');
        if (ok) Snd.good();
        setMood(ok ? 'happy' : 'tilt');
        record(id, ok);
        showSheet({
          ok: ok, noMiss: true, say: it.answer,
          html: esc(it.shown) + ' → <b>' + esc(it.answer) + '</b>' + (it.meaning ? ' · ' + esc(it.meaning) : ''),
          dict: ok ? '' : it.answer
        });
      };
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); submit(); } });
      $('base-ok').onclick = submit;
      setTimeout(function () { if (view === 'walk' && $('base-in') === inp) inp.focus(); }, 80);
    } else {
      var other = it.first === it.a ? it.b : it.a;
      mc({
        id: id, answer: 0, noMiss: true,
        prompt: '<p class="ask">가나다 순서로 <b>먼저</b> 나오는 낱말은?</p>',
        options: [
          { html: esc(it.first), label: '', gloss: '가나다 순서로 ‘' + it.first + '’' + josa(it.first, '이', '가') + ' 먼저예요', say: it.first },
          { html: esc(other), label: '', gloss: '가나다 순서로 ‘' + it.first + '’' + josa(it.first, '이', '가') + ' 먼저예요', say: other }
        ]
      });
    }
  }

  // 비슷한말·반대말 숲 — 비슷한말 5쌍 → 반대말 5쌍 따로 잇기
  function renderMatch() {
    var p = play, K = BANKS.kwangye;
    var rounds = ['유의', '반의'].map(function (rel) { return { rel: rel, ids: p.ids.filter(function (id) { return itemOf(id).rel === rel; }) }; }).filter(function (r) { return r.ids.length; });
    var ri = 0;
    if (p.round != null) ri = Math.min(p.round, rounds.length - 1);
    else while (ri < rounds.length - 1 && rounds[ri].ids.every(function (id) { return p.res[id] != null; })) ri++;
    p.round = ri;
    var round = rounds[ri], rel = round.rel, yu = rel === '유의', sym = yu ? ' ≒ ' : ' ↔ ';
    setBand('kwangye', '· ' + (ri + 1) + ' / ' + rounds.length);
    var box = $('qbox');
    box.innerHTML = qCard('<p class="ask big2"><b>' + (yu ? '비슷한말' : '반대말') + '</b> 짝을 이어요</p><p class="ask">왼쪽 낱말을 누르고, 짝이 되는 오른쪽 낱말을 누르세요.</p>')
      + '<div class="match"><div class="mcol"><div class="mlbl">낱말</div><div class="mstack" id="mL"></div></div><div class="mcol"><div class="mlbl">짝꿍</div><div class="mstack" id="mR"></div></div></div><div id="after"></div>';
    var L = $('mL'), R = $('mR'), sel = null, tried = {};
    function pairDone(btn) { btn.classList.add('done', yu ? 'yu' : 'ban'); btn.classList.remove('sel'); btn.disabled = true; }
    round.ids.forEach(function (id) {
      var b = document.createElement('button');
      b.className = 'mbtn'; b.textContent = itemOf(id).a; b.dataset.id = id;
      if (p.res[id] != null) pairDone(b);
      b.onclick = function () {
        Array.prototype.forEach.call(L.children, function (x) { x.classList.remove('sel'); });
        b.classList.add('sel'); sel = id;
      };
      L.appendChild(b);
    });
    shuffle(round.ids).forEach(function (id) {
      var word = itemOf(id).b, b = document.createElement('button');
      b.className = 'mbtn'; b.textContent = word; b.dataset.id = id;
      if (p.res[id] != null) pairDone(b);
      b.onclick = function () {
        if (sel == null) { toast('왼쪽 낱말을 먼저 눌러 주세요'); return; }
        var lbtn = L.querySelector('[data-id="' + sel + '"]');
        if (itemOf(sel).b === word) {
          pairDone(b); pairDone(lbtn);
          Snd.good();
          var sid = sel; sel = null;
          record(sid, !tried[sid]);
          if (round.ids.every(function (x) { return p.res[x] != null; })) finish();
        } else {
          tried[sel] = true;
          [b, lbtn].forEach(function (x) { x.classList.remove('shake'); void x.offsetWidth; x.classList.add('shake'); });
        }
      };
      R.appendChild(b);
    });
    function finish() {
      var last = ri >= rounds.length - 1;
      setMood('happy');
      $('after').innerHTML = '<div class="fb good">' + (yu ? '비슷한말' : '반대말') + ' 짝을 모두 이었어요!</div><p class="after-l">낱말의 뜻을 확인해요</p>'
        + '<div class="wlist">' + round.ids.map(function (id) { var it = itemOf(id); return '<div class="wcard"><div><div class="wc-w">' + esc(it.a + sym + it.b) + '</div><div class="wc-m">' + esc(it.g) + '</div></div>' + sayBtn(it.a + ', ' + it.b) + '</div>'; }).join('') + '</div>'
        + '<button class="btn" id="after-next">' + (last ? '마무리' : '다음: 반대말 잇기') + '</button>';
      $('after-next').onclick = function () { if (last) showDone(); else { p.round = ri + 1; renderQ(); window.scrollTo(0, 0); } };
      $('after-next').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    if (round.ids.every(function (x) { return p.res[x] != null; })) finish();
  }

  // 낱말 분류 마을 — 세 바구니에 담기
  function renderSort() {
    var p = play;
    setBand('bunryu', '· 낱말 ' + p.ids.length + '개');
    var box = $('qbox');
    box.innerHTML = qCard('<p class="ask big2">낱말을 알맞은 <b>바구니</b>에 담아요</p><p class="ask">낱말을 누른 뒤, 담을 바구니를 누르세요.</p>')
      + '<div class="tray" id="tray"></div><div class="baskets" id="baskets"></div><div id="after"></div>';
    var tray = $('tray'), bw = $('baskets'), sel = null, selEl = null, bis = {};
    shuffle(p.ids.filter(function (id) { return !p.put[id]; })).forEach(function (id) {
      var c = document.createElement('button');
      c.className = 'wchip'; c.textContent = itemOf(id).w;
      c.onclick = function () {
        Array.prototype.forEach.call(tray.children, function (x) { x.classList.remove('sel'); });
        c.classList.add('sel'); sel = id; selEl = c;
      };
      tray.appendChild(c);
    });
    CATS.forEach(function (cat) {
      var bk = document.createElement('button');
      bk.className = 'basket';
      bk.innerHTML = '<span class="bt">' + cat + '</span><span class="bi"></span>';
      bis[cat] = bk.querySelector('.bi');
      bk.onclick = function () {
        if (sel == null) { toast('낱말을 먼저 눌러 주세요'); return; }
        var it = itemOf(sel);
        if (it.cat === cat) {
          bis[cat].insertAdjacentHTML('beforeend', '<em>' + esc(it.w) + '</em>');
          selEl.remove();
          p.put[sel] = 1;
          Snd.good();
          var sid = sel; sel = null; selEl = null;
          record(sid, true);
          if (isComplete()) finish();
        } else {
          record(sel, false);                      // 첫 답이 틀리면 오답 낱말장에 담깁니다
          bk.classList.remove('shake'); void bk.offsetWidth; bk.classList.add('shake');
        }
      };
      bw.appendChild(bk);
    });
    p.ids.forEach(function (id) { if (p.put[id]) { var it = itemOf(id); bis[it.cat].insertAdjacentHTML('beforeend', '<em>' + esc(it.w) + '</em>'); } });
    function finish() {
      setMood('happy');
      $('after').innerHTML = '<div class="fb good">세 바구니 완성!</div><p class="after-l">낱말의 뜻을 확인해요</p>'
        + '<div class="wlist">' + p.ids.map(function (id) { var it = itemOf(id); return '<div class="wcard"><div><div class="wc-w">' + esc(it.w) + ' <small>' + esc(it.cat) + '</small></div><div class="wc-m">' + esc(meanOf(id)) + '</div></div>' + sayBtn(it.w) + '</div>'; }).join('') + '</div>'
        + '<button class="btn" id="after-next">마무리</button>';
      $('after-next').onclick = showDone;
      $('after-next').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    if (isComplete()) finish();
  }

  // ── 뜻풀이 카드(아래에서 올라옴) ──
  function showSheet(o) {
    var say = $('sh-say');
    say.className = 'sh-say ' + (o.ok ? 'good' : 'miss');
    say.textContent = o.ok ? '정답이에요 ✓' : (o.noMiss ? '' : '아쉬워요');
    $('sh-d').innerHTML = o.html;
    var lis = $('sh-listen');
    lis.classList.toggle('hidden', !Snd.canSay || !o.say);
    lis.innerHTML = Art.ICON.sound + '듣기';
    lis.onclick = function () { Snd.say(o.say); };
    var dict = $('sh-dict');
    dict.classList.toggle('hidden', !o.dict);
    if (o.dict) { dict.href = window.DICT_SEARCH + encodeURIComponent(o.dict); dict.innerHTML = Art.ICON.book + '국어사전에서 ‘' + esc(o.dict) + '’ 찾아보기'; }
    $('sh-hint').classList.toggle('hidden', !o.hint);
    $('btn-next').textContent = play.closed ? '마무리' : '다음';
    var sheet = $('sheet'), fresh = sheet.classList.contains('hidden');
    sheet.classList.remove('hidden');
    // 카드가 보기를 가리지 않도록, 카드 높이만큼 아래 여백을 두고 필요하면 조금 올려 줍니다.
    var h = $('sheet-in').offsetHeight;
    $('view-walk').style.paddingBottom = (h + 8) + 'px';
    if (fresh) {
      var over = document.documentElement.scrollHeight - window.innerHeight;
      if (over > 0) window.scrollTo({ top: over, behavior: 'smooth' });
    }
  }
  function hideSheet() {
    $('sheet').classList.add('hidden');
    $('view-walk').style.paddingBottom = '';
  }
  function next() {
    if (!play) return;
    if (play.closed) { showDone(); return; }
    if (play.res[play.ids[play.pos]] == null) return;
    play.pos = Math.min(play.pos + 1, play.ids.length - 1);
    renderQ();
  }

  // ═══════════ 산책 끝 ═══════════
  function showDone() {
    var p = play;
    if (!p || !p.closed) return;
    var tot = p.ids.length, score = p.score, fresh = Object.keys(p.fresh).length, wn = wrongIds().length;
    var title, sub = '', extra = '', big = false, stampSnd = false;
    if (p.kind === 'day') {
      var kind = dayKind(p.day), z = ZONES[kind], d = S.days[p.day];
      if (p.first) {
        title = dayLabel(p.day) + ' 산책 끝!'; stampSnd = true;
        if (z) {
          var h = hearts(kind);
          extra = '<div class="zcard">' + Art.friendBadge(kind, z.fill, 'happy') + '<div class="zc-t"><div class="zc-n">'
            + (h <= 1 ? esc(z.name) + '의 ' + esc(z.fname) + josa(z.fname, '과', '와') + ' 친구가 됐어요' : h > 4 ? esc(z.fname) + josa(z.fname, '과', '와') + ' 금빛 하트를 나눴어요' : h === 4 ? esc(z.fname) + josa(z.fname, '과', '와') + ' 단짝이 됐어요!' : esc(z.fname) + josa(z.fname, '과', '와') + ' 더 친해졌어요')
            + '</div><div class="zc-s">' + heartsHTML(h) + '</div></div></div>';
        }
        if (kind === 'review') { sub = (jOf(p.day) ? '두 번째 여행 ' : '') + (Math.floor((dIn(p.day) - 1) / 7) + 1) + '주째 길을 다 걸었어요!'; big = true; }
        if (kind === 'grad') big = true;
      } else {
        title = dayLabel(p.day) + ' 다시 걷기 끝!'; stampSnd = true;
        sub = '작은 꽃 도장을 받았어요 · ' + d.r + '번째 다시 걷기';
        extra = '<div class="flowers" aria-hidden="true">' + new Array(Math.min(d.r, 5) + 1).join(Art.ICON.flower) + (d.r > 5 ? '<span>×' + d.r + '</span>' : '') + '</div>';
      }
    } else if (p.kind === 'zone') {
      title = ZONES[p.zone].name + ' 복습 끝!';
      sub = '이 구역 ' + (S.rc[p.zone] || 1) + '번째 복습 · 편하게 되풀이할수록 오래 기억돼요';
    } else if (p.kind === 'wrong') {
      title = '다시 탐험 끝!';
      sub = wn ? '오답 낱말장에 ' + wn + '개가 남았어요. 천천히 다시 만나요.' : '오답 낱말장을 모두 비웠어요!';
    } else {
      title = '자유 산책 끝!';
    }
    var line = fresh ? '오늘 도토리 <b>' + fresh + '알</b> 주웠어요 · ' + tot + '문제 중 ' + score + '개' : tot + '문제 중 <b>' + score + '개</b> 맞혔어요';
    var okIds = p.ids.filter(function (id) { return p.res[id] === 1; }), missN = tot - okIds.length;
    var words = okIds.length ? '<p class="after-l">' + (p.kind === 'day' && p.first ? '오늘 모은 낱말' : '맞힌 낱말') + '</p><div class="wlist">'
      + okIds.map(function (id) { return '<div class="wcard"><div><div class="wc-w">' + esc(wordOf(id)) + '</div><div class="wc-m">' + esc(meanOf(id)) + '</div></div>' + sayBtn(sayOf(id)) + Art.scene(zOf(id)) + '</div>'; }).join('') + '</div>' : '';
    if (missN) words += '<p class="after-l">아쉬운 낱말 ' + missN + '개는 오답 낱말장에 담았어요.</p>';
    // 오늘의 한마디: 그날 만난 낱말이 들어간 쉬운 문장 하나(해 봤는지 묻거나 기록하지 않음)
    var td = p.kind === 'day' && window.TODAY && window.TODAY[p.day], today = '';
    if (td) today = '<div class="today"><p class="td-h">오늘의 한마디</p><p class="td-g">오늘 아이에게 이 말을 해 보세요</p><p class="td-s">' + esc(td).replace(/\[(.+?)\]/g, '<b>$1</b>') + '</p>' + listenBtn(td.replace(/[\[\]]/g, '')) + '</div>';
    var btns = '';
    if (p.kind === 'zone') btns = '<button class="btn" id="dn-again">한 번 더</button><button class="btn soft" id="dn-home">지도로</button>';
    else if (p.kind === 'wrong' && wn) btns = '<button class="btn" id="dn-again">다음 낱말 이어서 (' + wn + ')</button><button class="btn soft" id="dn-home">지도로</button>';
    else btns = '<button class="btn" id="dn-home">지도로</button>';
    $('done').innerHTML = '<div class="dn-art">' + Art.sok(score * 2 >= tot ? 'cheer' : 'happy') + '</div>'
      + '<h2 class="dn-title">' + esc(title) + '</h2>' + (sub ? '<p class="dn-sub">' + esc(sub) + '</p>' : '')
      + '<p class="dn-line">' + line + '</p>'
      + '<div class="dn-acorns' + (tot > 6 ? ' many' : '') + '" aria-hidden="true">' + p.ids.map(function (id) { return Art.acorn(p.res[id] === 1 ? '' : 'pale'); }).join('') + '</div>'
      + extra + today + words + '<div class="dn-btns">' + btns + '<button class="btn soft" id="dn-play">한 판 더 놀기</button></div>';
    $('dn-home').onclick = function () { mapWeek = -1; showHome(); };
    $('dn-play').onclick = function () { showPlay(p.ids); };
    if ($('dn-again')) $('dn-again').onclick = function () { if (p.kind === 'zone') startZone(p.zone); else startWrong(); };
    show('done');
    if (!p.shown) {                                  // 소리·축하는 한 번만
      p.shown = true;
      if (big) { Snd.bloom(); confetti(); } else if (stampSnd) Snd.stamp();
      if (p.kind === 'day' && p.first && dIn(p.day) === 30) graduate(jOf(p.day));
    }
    syncNow();
  }

  function graduate(two) {
    ask({
      art: Art.team(ZORDER), wide: true, title: two ? '두 번째 여행도 완주했어요!' : '30일 완주를 축하해요!',
      msg: (two ? '으뜸 탐험가 졸업장\n' : '탐험가 졸업장\n') + S.nick + ' 님\n\n' + (two ? '두 번의 낱말 여행, 60일을 모두 마쳤어요.' : '30일 낱말 산책을 모두 마쳤어요.')
        + '\n낱말 창고에 도토리 ' + acornCount() + '알 · 걸은 날 ' + S.walked.length + '일\n\n'
        + (two ? '이제 자유 산책이 열렸어요.' : '두 번째 여행이 열렸어요.\n새 낱말 친구들이 기다려요.'),
      yes: '고마워요'
    });
  }

  // 종이 꽃가루(한 주를 끝낸 날과 졸업 날에만). "움직임 줄이기"를 켠 기기에서는 하지 않습니다.
  function confetti() {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var box = document.createElement('div'), cols = ['#9ADBB0', '#FFE08A', '#F29DBC', '#94BBEC', '#F2A97F', '#B1A7EE'];
    box.className = 'pfall';
    for (var i = 0; i < 26; i++) {
      var p = document.createElement('i');
      p.style.left = (2 + Math.random() * 96) + '%';
      p.style.background = cols[i % cols.length];
      p.style.animationDelay = (Math.random() * 0.9) + 's';
      p.style.animationDuration = (1.6 + Math.random() * 1.1) + 's';
      box.appendChild(p);
    }
    document.body.appendChild(box);
    setTimeout(function () { box.remove(); }, 3800);
  }

  // ═══════════ 낱말 창고 ═══════════
  // 구역마다 선반 하나. 모은 낱말은 카드로, 아직 못 만난 낱말은 빈 자리로 보입니다(낱말은 가려 둠).
  var dexTab = 'all', wordId = null;
  function isFav(id) { return S.fav[id] > 0; }
  function has(id) { return (S.ok[zOf(id)] || []).indexOf(iOf(id)) >= 0; }
  function favIds() { return Object.keys(S.fav).filter(function (k) { return S.fav[k] > 0 && validId(k) && has(k); }).sort(function (p, q) { return S.fav[p] - S.fav[q]; }); }
  function showDex() { renderDex(); show('dex'); }
  function dexGrid(ids) {
    var grid = document.createElement('div');
    grid.className = 'dexgrid';
    ids.forEach(function (id) {
      var z = ZONES[zOf(id)], ex = exOf(id), b = document.createElement('button');
      b.className = 'dex';
      b.style.setProperty('--zf', z.fill);
      b.innerHTML = '<span class="dx-w">' + esc(wordOf(id)) + '</span><span class="dx-m">' + esc(meanOf(id)) + '</span>' + (ex ? '<span class="dx-e">' + esc(ex) + '</span>' : '')
        + (isFav(id) ? '<span class="dx-s">' + Art.ICON.heartOn + '</span>' : '');
      b.setAttribute('aria-label', wordOf(id) + ', ' + meanOf(id) + (isFav(id) ? ', 좋아하는 낱말' : '') + ', 누르면 크게 보여요');
      b.onclick = function () { openWord(id); };
      grid.appendChild(b);
    });
    return grid;
  }
  function dexEmpty(box, art, msg) { box.innerHTML = '<div class="empty">' + art + '<p>' + msg + '</p></div>'; }
  function renderDex() {
    var total = acornCount(), favs = favIds();
    $('dex-count').textContent = '쏙쏙이의 낱말 창고 · 도토리 ' + total + '알 / ' + ZORDER.reduce(function (s, z) { return s + Math.max((S.ok[z] || []).length, openTotal(z)); }, 0) + '자리';
    var tabs = $('dex-tabs');
    tabs.innerHTML = '';
    function tab(key, html, label) {
      var b = document.createElement('button');
      b.className = 'tab' + (dexTab === key ? ' on' : '');
      b.innerHTML = html;
      if (label) b.setAttribute('aria-label', label);
      b.onclick = function () { dexTab = key; renderDex(); };
      tabs.appendChild(b);
    }
    tab('all', '전체 ' + total);
    ZORDER.forEach(function (z) { var n = (S.ok[z] || []).length; tab(z, Art.scene(z) + '<span>' + n + '</span>', ZONES[z].name + ' ' + n + '개'); });
    tab('fav', Art.ICON.heartOn + '<span>' + favs.length + '</span>', '좋아하는 낱말 ' + favs.length + '개');
    var box = $('dex');
    box.innerHTML = '';
    if (dexTab === 'fav') {
      if (!favs.length) dexEmpty(box, Art.ICON.heartOff, '낱말 카드를 누르고 ♥를 누르면<br>좋아하는 낱말이 여기에 모여요.');
      else box.appendChild(dexGrid(favs));
      return;
    }
    if (dexTab === 'all') {
      if (!total) { dexEmpty(box, Art.acorn('none'), '아직 모은 낱말이 없어요.<br>오늘의 산책을 시작해 도토리를 모아요!'); return; }
      var all = [];
      ZORDER.forEach(function (z) { (S.ok[z] || []).forEach(function (i) { all.push(mkId(z, i)); }); });
      box.appendChild(dexGrid(all));
      return;
    }
    // 구역 선반: 모은 도토리 / 전체 자리
    var zk = dexTab, z = ZONES[zk], got = (S.ok[zk] || []), tot = Math.max(got.length, openTotal(zk)), left = tot - got.length, h = hearts(zk);
    var shelf = document.createElement('div');
    shelf.className = 'shelf';
    shelf.style.background = z.fill; shelf.style.boxShadow = '0 4px 0 ' + z.deep;
    shelf.innerHTML = (h ? Art.friendBadge(zk, '#fff') : Art.sceneBadge(zk, '#fff'))
      + '<div class="sf-t"><div class="sf-n">' + esc(z.name) + '</div><div class="sf-c" style="color:' + z.tone + '">도토리 ' + got.length + ' / ' + tot + '</div>'
      + '<div class="sf-bar"><i style="width:' + Math.round(got.length / tot * 100) + '%;background:' + z.tone + '"></i></div></div>';
    box.appendChild(shelf);
    if (got.length) box.appendChild(dexGrid(got.map(function (i) { return mkId(zk, i); })));
    if (left) {
      var rest = document.createElement('div');
      rest.innerHTML = '<p class="after-l">' + (got.length ? '아직 못 만난 낱말 ' + left + '개 · 산책하면 채워져요' : '이 구역을 산책하면 낱말이 채워져요 · 빈 자리 ' + left + '개') + '</p>'
        + '<div class="slots" aria-hidden="true">' + new Array(left + 1).join(Art.acorn('none')) + '</div>';
      box.appendChild(rest);
    } else {
      box.insertAdjacentHTML('beforeend', '<div class="fb good">이 구역의 낱말을 모두 모았어요!</div>');
    }
  }
  // 낱말 카드 크게 보기: 낱말 · 뜻 · 예 · 듣기 · ♥
  function openWord(id) {
    wordId = id;
    var zk = zOf(id), z = ZONES[zk], ex = exOf(id);
    $('wd-zone').innerHTML = Art.scene(zk) + '<span>' + esc(z.name) + '</span>';
    $('wd-zone').style.background = z.fill;
    $('wd-w').textContent = wordOf(id);
    $('wd-m').textContent = meanOf(id);
    $('wd-e').textContent = ex;
    $('wd-e').classList.toggle('hidden', !ex);
    $('wd-listen').innerHTML = Art.ICON.sound + '듣기';
    $('wd-listen').classList.toggle('hidden', !Snd.canSay);
    drawFav();
    $('word').classList.remove('hidden');
  }
  function drawFav() {
    var on = isFav(wordId), b = $('wd-fav');
    b.innerHTML = (on ? Art.ICON.heartOn : Art.ICON.heartOff) + (on ? '좋아하는 낱말' : '좋아요');
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
  function toggleFav() {
    if (!wordId || !S) return;
    S.fav[wordId] = isFav(wordId) ? -now() : now();
    touch();
    drawFav();
  }

  // ═══════════ 오답 낱말장 ═══════════
  function showWrong() {
    var ids = wrongIds(), box = $('wrong-body');
    if (!ids.length) box.innerHTML = '<div class="empty">' + Art.sok('happy') + '<p>오답이 없어요. 정말 잘하고 있어요!</p></div>';
    else {
      box.innerHTML = '<div class="wlist">' + ids.map(function (id) {
        return '<div class="wcard"><div><div class="wc-w">' + esc(wordOf(id)) + '</div><div class="wc-m">' + esc(meanOf(id)) + '</div><div class="wc-z">' + esc(ZONES[zOf(id)].name) + '</div></div>' + sayBtn(sayOf(id)) + Art.scene(zOf(id)) + '</div>';
      }).join('') + '</div><button class="btn" id="wr-go">다시 탐험하기 (' + ids.length + ')</button>';
      $('wr-go').onclick = startWrong;
    }
    show('wrong');
  }

  // ═══════════ 놀이 한 판 ═══════════
  // 산책을 끝낸 뒤 그날 만난 낱말로 하는 놀이. 점수도 기록도 남기지 않습니다.
  var game = { ids: [], kind: 'cards' };
  function showPlay(ids) { game.ids = ids.slice(); game.kind = 'cards'; show('play'); renderPlay(); }
  function leavePlay() { if (play && play.closed) show('done'); else { mapWeek = -1; showHome(); } }
  function allOkIds() { var a = []; ZORDER.forEach(function (z) { (S.ok[z] || []).forEach(function (i) { a.push(mkId(z, i)); }); }); return a; }
  function allIds() { var a = []; ZORDER.forEach(function (z) { for (var i = 0, n = openTotal(z); i < n; i++) a.push(mkId(z, i)); }); return a; }
  function renderPlay() {
    var tabs = $('pl-tabs');
    tabs.innerHTML = '';
    [['cards', '카드 짝 맞추기'], ['order', '가나다 차례 놀이']].forEach(function (t) {
      var b = document.createElement('button');
      b.className = 'tab' + (game.kind === t[0] ? ' on' : '');
      b.textContent = t[1];
      b.onclick = function () { game.kind = t[0]; renderPlay(); };
      tabs.appendChild(b);
    });
    if (game.kind === 'cards') playCards(); else playOrder();
    window.scrollTo(0, 0);
  }
  function playEnd(box, msg, list, again) {
    Snd.bloom();
    box.insertAdjacentHTML('beforeend', '<div class="fb good">' + msg + '</div>' + (list || '')
      + '<div class="dn-btns"><button class="btn" id="pl-again">한 판 더</button><button class="btn soft" id="pl-stop">그만하기</button></div>');
    $('pl-again').onclick = again;
    $('pl-stop').onclick = leavePlay;
    $('pl-again').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  // ── 카드 짝 맞추기: 낱말과 뜻, 비슷한말끼리, 짝꿍 낱말끼리 ──
  function pairOf(id) {
    var z = zOf(id), it = itemOf(id);
    if (z === 'daui' || z === 'dongeum') return [it.word, it.glosses[it.answer]];
    if (z === 'kwangye') return it.rel === '유의' ? [it.a, it.b] : null;
    if (z === 'bunryu') return it.m ? [it.w, it.m] : null;
    if (z === 'sajeon') return it.type === 'base' && it.meaning ? [it.answer, it.meaning] : null;
    return [it.phrase.replace('___', '…'), it.options[it.answer]];
  }
  function pickPairs(n) {
    // 오늘 만난 낱말 먼저, 모자라면 모아 둔 낱말, 그래도 모자라면 다른 낱말로 채웁니다. 같은 글자의 카드는 겹치지 않게.
    var cand = shuffle(game.ids).concat(shuffle(allOkIds()), shuffle(allIds())), out = [], seen = {};
    cand.forEach(function (id) {
      if (out.length >= n) return;
      var p = pairOf(id);
      if (!p || !p[0] || !p[1] || seen[p[0]] || seen[p[1]] || p[0] === p[1]) return;
      seen[p[0]] = seen[p[1]] = 1;
      out.push({ id: id, a: p[0], b: p[1] });
    });
    return out;
  }
  function playCards() {
    var box = $('pl-box'), pairs = pickPairs(6), cards = [], open = null, lock = false, found = 0;
    pairs.forEach(function (p, i) { cards.push({ pair: i, text: p.a }); cards.push({ pair: i, text: p.b }); });
    cards = shuffle(cards);
    box.innerHTML = qCard('<p class="ask big2">카드를 뒤집어 <b>짝</b>을 찾아요</p><p class="ask">낱말과 뜻, 비슷한말, 짝꿍 낱말이 서로 짝이에요.</p>')
      + '<div class="pgrid" id="pgrid"></div>';
    var grid = $('pgrid');
    function flip(el, up) {
      el.classList.toggle('down', !up);
      el.setAttribute('aria-label', up ? el.dataset.text : '뒤집힌 카드');
    }
    cards.forEach(function (c) {
      var b = document.createElement('button');
      b.className = 'pcard down' + (c.text.length > 9 ? ' long' : '');
      b.dataset.text = c.text;
      b.innerHTML = '<span class="pc-back" aria-hidden="true">' + Art.acorn() + '</span><span class="pc-face">' + esc(c.text) + '</span>';
      b.setAttribute('aria-label', '뒤집힌 카드');
      b.onclick = function () {
        if (lock || !b.classList.contains('down')) return;
        flip(b, true);
        if (!open) { open = { el: b, c: c }; return; }
        var first = open; open = null;
        if (first.c.pair === c.pair) {
          first.el.classList.add('done'); b.classList.add('done');
          Snd.good(); setMood('happy');
          if (++found === pairs.length) finish();
        } else {
          lock = true;
          setTimeout(function () { flip(first.el, false); flip(b, false); lock = false; }, 1000);
        }
      };
      grid.appendChild(b);
    });
    function finish() {
      playEnd(box, '짝을 모두 찾았어요!', '<p class="after-l">찾은 짝</p><div class="wlist">' + pairs.map(function (p) {
        return '<div class="wcard"><div><div class="wc-w">' + esc(wordOf(p.id)) + '</div><div class="wc-m">' + esc(meanOf(p.id)) + '</div></div>' + sayBtn(sayOf(p.id)) + Art.scene(zOf(p.id)) + '</div>';
      }).join('') + '</div>', playCards);
    }
  }

  // ── 가나다 차례 놀이: 낱말 셋을 사전에 나오는 차례대로 누르기 ──
  var CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
  function cho(w) { var c = w.charCodeAt(0); return c >= 0xAC00 && c <= 0xD7A3 ? CHO[Math.floor((c - 0xAC00) / 588)] : ''; }
  function wordPool() {
    var out = [], seen = {};
    function add(w) { if (w && /^[가-힣]+$/.test(w) && !seen[w]) { seen[w] = 1; out.push(w); } }
    function words(id) {
      var z = zOf(id), it = itemOf(id);
      if (z === 'daui' || z === 'dongeum') add(it.word);
      else if (z === 'kwangye') { add(it.a); add(it.b); }
      else if (z === 'bunryu') add(it.w);
      else if (z === 'sajeon') { if (it.type === 'base') add(it.answer); else { add(it.a); add(it.b); } }
    }
    shuffle(game.ids).forEach(words);
    shuffle(allOkIds()).forEach(words);
    if (out.length < 15) shuffle(allIds()).forEach(words);
    return out;
  }
  function playOrder() {
    var box = $('pl-box'), pool = wordPool(), rounds = [], used = {}, r, i;
    // 한 판에 다섯 번. 한 번에 낱말 셋(첫 글자가 서로 다른 것끼리)
    for (r = 0; r < 5; r++) {
      var set = [], firsts = {};
      for (i = 0; i < pool.length && set.length < 3; i++) {
        var w = pool[i];
        if (used[w] || firsts[w[0]]) continue;
        set.push(w); firsts[w[0]] = 1;
      }
      if (set.length < 3) break;
      set.forEach(function (x) { used[x] = 1; });
      rounds.push(set);
    }
    var ri = 0;
    function round() {
      var set = shuffle(rounds[ri]), right = set.slice().sort(function (a, b) { return a < b ? -1 : a > b ? 1 : 0; }), at = 0;
      box.innerHTML = qCard('<p class="ask big2"><b>가나다 순서</b>대로 눌러요</p><p class="ask">국어사전에 먼저 나오는 낱말부터 차례로 누르세요. (' + (ri + 1) + ' / ' + rounds.length + ')</p>')
        + '<div class="otray" id="otray"></div><div class="oslots" id="oslots">' + [1, 2, 3].map(function (n) { return '<span class="oslot"><i>' + n + '</i><b></b></span>'; }).join('') + '</div><div id="pl-after"></div>';
      var tray = $('otray'), slots = $('oslots').children;
      set.forEach(function (w) {
        var b = document.createElement('button');
        b.className = 'wchip'; b.textContent = w;
        b.onclick = function () {
          if (b.disabled) return;
          if (w !== right[at]) { b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); setMood('tilt'); return; }
          b.disabled = true; b.classList.add('gone');
          slots[at].classList.add('on'); slots[at].querySelector('b').textContent = w;
          at++;
          if (at === 3) done();
        };
        tray.appendChild(b);
      });
      function done() {
        Snd.good(); setMood('happy');
        var cs = right.map(cho), distinct = cs[0] && cs[1] && cs[2] && cs[0] !== cs[1] && cs[1] !== cs[2];
        var hint = distinct ? '<p class="after-l">첫소리가 ' + cs.join(' → ') + ' 차례예요</p>' : '<p class="after-l">첫소리가 같으면 그다음 소리를 견주어요</p>';
        if (ri < rounds.length - 1) {
          $('pl-after').innerHTML = '<div class="fb good">' + esc(right.join(' → ')) + '</div>' + hint + '<button class="btn" id="pl-next">다음</button>';
          $('pl-next').onclick = function () { ri++; round(); window.scrollTo(0, 0); };
        } else {
          $('pl-after').innerHTML = '<div class="fb good">' + esc(right.join(' → ')) + '</div>' + hint;
          playEnd($('pl-after'), '가나다 차례를 다 맞혔어요!', '', playOrder);
        }
      }
    }
    if (!rounds.length) { box.innerHTML = '<div class="empty">' + Art.sok('normal') + '<p>낱말을 조금 더 모으면 놀 수 있어요.</p></div>'; return; }
    round();
  }

  // ═══════════ 서버와 맞추기 ═══════════
  var SYNC = null, syncOff = false, syncP = null, syncT = 0, syncing = false, syncedAt = 0, syncTries = 0, syncErr = '';

  function startSync() {
    var cfg = window.FIREBASE_CONFIG;
    // 내 컴퓨터 미리보기(localhost)에서는 실제 서버에 보내지 않습니다. 꼭 보내 보려면 주소 끝에 ?sync
    var local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && !/[?&]sync\b/.test(location.search);
    if (!cfg || !cfg.apiKey || local) { syncOff = true; return; }
    syncTries++;
    syncP = import('./sync.js?v=' + (window.APP_V || ''))
      .then(function (mod) { return mod.create(cfg); })
      .then(function (s) { SYNC = s; syncTries = 0; if (S) syncNow(); return s; });
    syncP.catch(function () {
      syncP = null;
      if (syncTries < 5) setTimeout(startSync, syncTries * 20000);   // 접속이 안 되면 조금 뒤 다시
    });
  }
  function wait(p, ms) {
    return Promise.race([p, new Promise(function (_, rej) { setTimeout(function () { rej(new Error('timeout')); }, ms); })]);
  }
  // 들어갈 때: 서버에 이 열쇠의 기록이 있는지. { state: 'ok', data } | { state: 'off' } | { state: 'fail' }
  async function remoteGet(key) {
    if (syncOff) return { state: 'off' };
    try {
      if (!syncP) startSync();
      var s = SYNC || await wait(syncP, 9000);
      return { state: 'ok', data: await wait(s.open(key), 9000) };
    } catch (e) {
      // 서버가 열어 주지 않을 때(보안 규칙을 아직 게시하지 않았을 때)는 이 기기에서 먼저 시작합니다.
      return { state: e && e.code === 'permission-denied' ? 'off' : 'fail' };
    }
  }
  function scheduleSync(ms) {
    if (syncOff || syncT) return;
    syncT = setTimeout(function () { syncT = 0; syncNow(); }, ms);
  }
  // 서버에 보낼 모양(기기에만 두는 값은 뺍니다)
  function toDoc(mg) {
    var d = { v: 1, nick: mg.nick, days: mg.days, ok: mg.ok, w: mg.w, miss: mg.miss, rc: mg.rc, fav: mg.fav, walked: mg.walked, at: mg.at };
    if (mg.prog) d.prog = mg.prog;
    return d;
  }
  // 서버 기록과 이 기기 기록을 합쳐서 양쪽에 똑같이 적습니다.
  function syncNow() {
    if (syncOff || !S || !SYNC || syncing) return;
    syncing = true;
    var key = S.key, rev0 = rev, me = S, merged = null;
    SYNC.sync(key, function (remote) {
      merged = merge(S && S.key === key ? S : me, clean(remote, me.nick, key));
      return toDoc(merged);
    }).then(function () {
      syncing = false; syncErr = '';
      if (!S || S.key !== key) return;
      var st = merge(S, merged);
      st.dirty = rev !== rev0;
      // 지금 걷고 있는 산책은 이 기기 것이 맞습니다.
      if (play && !play.closed && answered(play) > 0) st.prog = progOf(play);
      S = st;
      saveLocal();
      syncedAt = now();
      if (view === 'home') renderHome();
      if (S.dirty) scheduleSync(20000);
    }).catch(function (e) {
      syncing = false;
      syncErr = (e && e.code) || 'fail';
      scheduleSync(45000);
    });
  }

  // ═══════════ 설정 ═══════════
  function openSet() {
    var fs = 1;
    try { fs = +localStorage.getItem(LS_FS) || 1; } catch (e) {}
    Array.prototype.forEach.call($('fs-pick').children, function (b) { b.classList.toggle('on', +b.dataset.fs === fs); });
    drawSnd();
    $('set-me').classList.toggle('hidden', !S);
    $('set-switch').classList.toggle('hidden', !S);
    if (S) {
      $('set-nick').textContent = S.nick + ' 님의 산책길';
      $('set-sync').textContent = syncOff ? '지금은 이 기기에만 저장돼요.'
        : S.dirty ? (navigator.onLine === false ? '인터넷이 연결되면 서버에 저장돼요.' : syncErr === 'permission-denied' ? '아직 서버에 저장하지 못했어요. 이 기기에는 잘 저장되고 있어요.' : '곧 서버에 저장돼요.')
        : syncedAt ? '서버에 저장됐어요. 다른 기기에서도 이어서 할 수 있어요.' : '서버와 맞추는 중이에요.';
    }
    $('ver').textContent = /^_/.test(window.APP_V || '_') ? '미리보기' : window.APP_V;
    $('set').classList.remove('hidden');
  }
  function drawSnd() {
    Array.prototype.forEach.call($('snd-pick').children, function (b) { b.classList.toggle('on', (b.dataset.snd === '1') === Snd.isOn()); });
    drawSndChip();
  }
  function drawSndChip() { $('btn-snd').innerHTML = (Snd.isOn() ? Art.ICON.sound : Art.ICON.mute) + (Snd.isOn() ? '소리 켬' : '소리 끔'); }
  function setFs(fs) {
    document.documentElement.className = fs > 1 ? 'fs' + fs : '';
    try { localStorage.setItem(LS_FS, fs); } catch (e) {}
    Array.prototype.forEach.call($('fs-pick').children, function (b) { b.classList.toggle('on', +b.dataset.fs === fs); });
    if (view === 'walk' && !$('sheet').classList.contains('hidden')) $('view-walk').style.paddingBottom = ($('sheet-in').offsetHeight + 8) + 'px';
  }

  // ═══════════ 시작 ═══════════
  function boot() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-ico]'), function (el) { el.outerHTML = Art.ICON[el.dataset.ico]; });
    Array.prototype.forEach.call(document.querySelectorAll('[data-dict]'), function (a) { a.href = window.DICT_URL; });
    $('hub-1').href = $('hub-2').href = window.HUB_URL;
    $('hero-art').innerHTML = Art.friend('daui') + Art.sok('normal') + Art.friend('yeoneo');

    $('btn-continue').onclick = function () { if (pending) enter(pending); };
    $('btn-other').onclick = function () { showLogin(true); $('in-nick').value = ''; $('in-nick').focus(); };
    $('btn-enter').onclick = submitLogin;
    $('in-nick').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); $('in-pin').focus(); } });
    $('in-pin').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); submitLogin(); } });
    $('in-pin').addEventListener('input', function () { this.value = this.value.replace(/\D/g, '').slice(0, 4); });

    $('btn-start').onclick = startMain;
    $('st-acorn').onclick = showDex;
    $('st-wrong').onclick = showWrong;
    $('btn-next').onclick = next;
    // 듣기 단추(어느 화면에 있든 data-say 에 적힌 말을 읽어 줌)
    document.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-say]') : null;
      if (b) { e.stopPropagation(); Snd.say(b.dataset.say); }
    });
    $('wd-listen').onclick = function () { if (wordId) Snd.say(sayOf(wordId)); };
    $('wd-fav').onclick = toggleFav;
    $('pl-back').onclick = leavePlay;
    $('wd-close').onclick = function () { $('word').classList.add('hidden'); if (view === 'dex') renderDex(); };
    // 디딤돌 누르기(지나온 날·오늘만)
    function stoneOf(e) { var g = e.target.closest ? e.target.closest('.stone') : null; return g && g.classList.contains('open') ? +g.dataset.day : 0; }
    $('map').addEventListener('click', function (e) {
      var d = stoneOf(e);
      if (d) startDay(d);
      else if (e.target.closest && e.target.closest('.stone')) toast('앞의 날을 먼저 걸어요');
    });
    $('map').addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { var d = stoneOf(e); if (d) { e.preventDefault(); startDay(d); } } });
    Array.prototype.forEach.call(document.querySelectorAll('[data-go="home"]'), function (b) { b.onclick = function () { mapWeek = -1; showHome(); }; });
    Array.prototype.forEach.call($('nav').querySelectorAll('button'), function (b) {
      b.onclick = function () { var n = b.dataset.nav; if (n === 'home') { mapWeek = -1; showHome(); } else if (n === 'dex') showDex(); else openSet(); };
    });

    $('btn-snd').onclick = function () { Snd.set(!Snd.isOn()); drawSndChip(); if (Snd.isOn()) Snd.good(); };
    $('snd-pick').onclick = function (e) { var b = e.target.closest('button'); if (b) { Snd.set(b.dataset.snd === '1'); drawSnd(); if (Snd.isOn()) Snd.good(); } };
    $('btn-set-1').onclick = openSet;
    $('set-close').onclick = function () { $('set').classList.add('hidden'); };
    $('fs-pick').onclick = function (e) { var b = e.target.closest('button'); if (b) setFs(+b.dataset.fs); };
    $('set-switch').onclick = function () {
      $('set').classList.add('hidden');
      syncNow();
      S = null; play = null;
      showLogin(true);
      $('in-nick').value = '';
    };

    // 화면을 떠날 때·다시 연결됐을 때 서버로 보냅니다.
    document.addEventListener('visibilitychange', function () { if (document.hidden && S && S.dirty) syncNow(); });
    window.addEventListener('online', function () { if (!SYNC && !syncP) startSync(); else if (S && S.dirty) syncNow(); });

    showLogin(false);
    startSync();
  }

  // 시험할 때 들여다보는 창구(화면에는 쓰이지 않음)
  window.__nadmal = {
    merge: merge, clean: clean, newState: newState, picksForDay: function (d) { return picksForDay(d); }, idsForDay: idsForDay, dayKind: dayKind,
    state: function () { return S; }, play: function () { return play; }, wordOf: wordOf, meanOf: meanOf, itemOf: itemOf,
    set: function (st) { S = st; saveLocal(); }, home: function () { mapWeek = -1; showHome(); }
  };

  boot();
})();
