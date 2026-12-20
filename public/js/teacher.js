// 낱말 탐험대 — 선생님용 화면: 진도표(학생 × 30일, 여행 두 번) · 구역별 맞힌 비율 · 많이 틀린 낱말 · 엑셀로 받기 (보기 전용)
(function () {
  'use strict';
  var ZONES = window.ZONES, ZORDER = window.ZORDER, BANKS = window.BANKS, W = window.W;
  var $ = function (id) { return document.getElementById(id); };
  var API = null, rows = [], sort = 'recent', missZone = 'all', first = false, tj = 0;   // tj: 진도표에 보이는 여행(0 첫 번째, 1 두 번째)

  function view(id) { ['t-gate', 't-list'].forEach(function (v) { $(v).classList.toggle('on', v === id); }); window.scrollTo(0, 0); }
  function sub(t) { $('gate-sub').textContent = t; }
  async function sha256(text) {
    var buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.prototype.map.call(new Uint8Array(buf), function (b) { return (b < 16 ? '0' : '') + b.toString(16); }).join('');
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function when(ms) {
    if (!ms) return '-';
    var d = new Date(ms);
    return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
  }
  function dateStr(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  // 이번 주(월~일) 날짜 7개
  function weekDates() {
    var d = new Date(), out = [], mon = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
    for (var i = 0; i < 7; i++) out.push(dateStr(new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i)));
    return out;
  }

  // 한 학생의 기록을 표에 쓰기 좋은 모양으로
  function norm(d) {
    var days = d.days || {}, ok = d.ok || {}, w = d.w || {}, miss = d.miss || {}, walked = Array.isArray(d.walked) ? d.walked : [];
    var prog = d.prog && d.prog.kind === 'day' ? d.prog : null, cells = [], done = 0, again = 0, n;
    for (n = 1; n <= W.LAST; n++) {
      var x = days[n], live = prog && +prog.day === n && prog.res ? Object.keys(prog.res).length : 0;
      if (x) { done++; again += +x.r || 0; cells.push({ step: +x.r > 0 ? 3 : 2, b: +x.b || 0, t: +x.t || 0, r: +x.r || 0, live: live }); }
      else cells.push({ step: live ? 1 : 0, b: 0, t: 0, r: 0, live: live });
    }
    var acorns = 0, zone = {};
    ZORDER.forEach(function (z) {
      var got = Array.isArray(ok[z]) ? ok[z] : [], tried = {};
      got.forEach(function (i) { tried[i] = 1; });
      Object.keys(miss).forEach(function (k) { if (W.zOf(k) === z && W.validId(k)) tried[W.iOf(k)] = 1; });
      zone[z] = { ok: got.length, tried: Object.keys(tried).length };
      acorns += got.length;
    });
    var wk = weekDates();
    return {
      id: d.id, nick: String(d.nick || '?'), cells: cells, done: done, again: again, acorns: acorns, zone: zone, miss: miss,
      wrong: Object.keys(w).filter(function (k) { return w[k] > 0; }).length,
      walked: walked.length, week: walked.filter(function (s) { return wk.indexOf(s) >= 0; }).length,
      at: +d.seenAt || +d.at || 0
    };
  }
  // 같은 별명이 여럿이면 미영(1), 미영(2)
  function nameThem(list) {
    var by = {};
    list.forEach(function (r) { (by[r.nick] = by[r.nick] || []).push(r); });
    Object.keys(by).forEach(function (k) {
      var g = by[k].sort(function (a, b) { return a.id < b.id ? -1 : 1; });
      g.forEach(function (r, i) { r.name = g.length > 1 ? k + '(' + (i + 1) + ')' : k; });
    });
  }
  function cellText(c) { return c.step === 0 ? '·' : c.step === 1 ? c.live : c.b; }
  function cellTip(c, day) {
    var head = dayHead(day);
    if (c.step === 0) return head + ' · 아직';
    if (c.step === 1) return head + ' · 걷는 중(' + c.live + '문제 풂)';
    return head + ' · ' + c.t + '문제 중 ' + c.b + '개 맞힘' + (c.r ? ' · 다시 걸음 ' + c.r + '번' : '') + (c.live ? ' · 지금 다시 걷는 중' : '');
  }
  function dayHead(day) { return (W.jOf(day) ? '두 번째 여행 ' : '') + W.dIn(day) + '일 ' + W.dayName(day); }
  function dayFill(day) { var z = ZONES[W.dayKind(day)]; return z ? z.fill : '#EEF3F9'; }

  function sorted() {
    var a = rows.slice();
    if (sort === 'name') a.sort(function (x, y) { return x.name.localeCompare(y.name, 'ko'); });
    else if (sort === 'walk') a.sort(function (x, y) { return y.done - x.done || y.acorns - x.acorns || y.at - x.at; });
    else a.sort(function (x, y) { return y.at - x.at; });
    return a;
  }

  function render() {
    var stats = [
      [rows.length, '명', '학생'],
      [rows.filter(function (r) { return r.week > 0; }).length, '명', '이번 주에 온 학생'],
      [rows.filter(function (r) { return r.cells[29].step >= 2; }).length, '명', '30일을 다 걸은 학생'],
      [rows.reduce(function (s, r) { return s + r.acorns; }, 0), '알', '모두가 모은 도토리']
    ];
    $('t-stats').innerHTML = stats.map(function (x) { return '<div class="t-stat"><b>' + x[0] + '<small>' + x[1] + '</small></b><span>' + x[2] + '</span></div>'; }).join('');

    // 진도표
    var head = '<tr><th class="nm">별명</th>', n;
    var off = 30 * tj;
    for (n = 1; n <= 30; n++) head += '<th class="d" style="background:' + dayFill(n + off) + '" title="' + esc(dayHead(n + off)) + '">' + n + '</th>';
    head += '<th>걸은 칸</th><th>다시 걸음</th><th>도토리</th><th>오답 낱말장</th><th>걸은 날</th><th>이번 주</th><th>마지막으로 온 때</th></tr>';
    $('t-table').innerHTML = head + sorted().map(function (r) {
      return '<tr><td class="nm" title="' + esc(r.name) + '">' + esc(r.name) + '</td>'
        + r.cells.slice(off, off + 30).map(function (c, i) { return '<td><span class="cell s' + c.step + '" title="' + esc(cellTip(c, i + 1 + off)) + '">' + cellText(c) + '</span></td>'; }).join('')
        + '<td class="num">' + r.cells.slice(off, off + 30).filter(function (c) { return c.step >= 2; }).length + '/30</td><td class="num">' + r.again + '번</td><td class="num">' + r.acorns + '알</td><td class="num">' + r.wrong + '개</td>'
        + '<td class="num">' + r.walked + '일</td><td class="num">' + r.week + '일</td><td class="dim">' + when(r.at) + '</td></tr>';
    }).join('');
    $('t-empty').classList.toggle('hidden', rows.length > 0);

    // 구역별 맞힌 비율
    $('t-zones').innerHTML = ZORDER.map(function (z) {
      var okN = 0, tried = 0;
      rows.forEach(function (r) { okN += r.zone[z].ok; tried += r.zone[z].tried; });
      var pct = tried ? Math.round(okN / tried * 100) : 0;
      return '<div class="zrow"><span class="zn">' + esc(ZONES[z].name) + '</span>'
        + '<span class="zbar"><i style="width:' + pct + '%;background:' + ZONES[z].deep + '"></i></span>'
        + '<span class="zc">' + (tried ? '<b>' + pct + '%</b> · ' + okN + '/' + tried + '문제' : '아직 기록 없음') + '</span></div>';
    }).join('');

    renderMiss();
    $('t-time').textContent = when(Date.now()) + ' 기준';
  }

  // 많이 틀린 낱말: 틀린 횟수를 모두 더해 많은 순으로 15개(구역을 골라 볼 수 있음)
  function renderMiss() {
    var tabs = [['all', '전체']].concat(ZORDER.map(function (z) { return [z, ZONES[z].name]; }));
    $('t-mz').innerHTML = tabs.map(function (t) { return '<button class="tab' + (missZone === t[0] ? ' on' : '') + '" data-z="' + t[0] + '">' + esc(t[1]) + '</button>'; }).join('');
    var sum = {}, who = {};
    rows.forEach(function (r) {
      Object.keys(r.miss).forEach(function (k) {
        var v = +r.miss[k] || 0;
        if (v > 0 && W.validId(k) && (missZone === 'all' || W.zOf(k) === missZone)) { sum[k] = (sum[k] || 0) + v; who[k] = (who[k] || 0) + 1; }
      });
    });
    var top = Object.keys(sum).sort(function (a, b) { return sum[b] - sum[a] || who[b] - who[a] || (a < b ? -1 : 1); }).slice(0, 15);
    $('t-miss').innerHTML = top.length ? top.map(function (k, i) {
      var ex = W.exOf(k);
      return '<div class="mrow"><span class="rk">' + (i + 1) + '</span><span class="ex">' + esc(W.wordOf(k))
        + '<small>' + esc(ZONES[W.zOf(k)].name) + ' · ' + esc(W.meanOf(k)) + (ex ? ' · ' + esc(ex) : '') + '</small></span>'
        + '<span class="ct"><b>' + sum[k] + '번</b> · ' + who[k] + '명</span></div>';
    }).join('') : '<p class="t-empty">아직 틀린 기록이 없어요.</p>';
  }

  function csv() {
    var q = function (v) { return '"' + String(v).replace(/"/g, '""') + '"'; }, cols = ['별명'], n;
    for (n = 1; n <= W.LAST; n++) cols.push(dayHead(n));
    cols = cols.concat(['걸은 칸', '다시 걸음', '도토리', '오답 낱말장', '걸은 날', '이번 주에 온 날', '마지막으로 온 때']);
    var lines = [cols.map(q).join(',')];
    sorted().forEach(function (r) {
      var cells = r.cells.map(function (c) { return c.step === 0 ? '' : c.step === 1 ? '걷는 중 ' + c.live + '문제' : c.b + '/' + c.t + (c.r ? ' (다시 ' + c.r + '번)' : ''); });
      lines.push([r.name].concat(cells, [r.done, r.again, r.acorns, r.wrong, r.walked, r.week, when(r.at)]).map(q).join(','));
    });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    var d = new Date();
    a.download = '낱말탐험대_진도_' + d.getFullYear() + ('0' + (d.getMonth() + 1)).slice(-2) + ('0' + d.getDate()).slice(-2) + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
  }

  async function load() {
    $('t-refresh').disabled = true;
    try {
      rows = (await API.listExplorers()).map(norm);
      nameThem(rows);
      render();
      view('t-list');
    } catch (e) {
      view('t-gate'); sub('기록을 불러오지 못했어요. 새로 고쳐 주세요.');
    }
    $('t-refresh').disabled = false;
  }

  async function gate() {
    try {
      var mod = await import('./teacher-api.js?v=' + (window.APP_V || ''));
      API = await mod.create(window.FIREBASE_CONFIG);
      if (await API.isTeacher()) { load(); return; }
      var r = await API.ready();
      if (r === 'norules') { sub('보안 규칙을 아직 게시하지 않았어요. Firebase 콘솔의 규칙 탭에 firestore.rules 를 붙여 넣고 게시한 뒤 다시 열어 주세요.'); return; }
      first = r === 'no';
      sub(first ? '처음 오셨어요. 선생님 번호를 정해 주세요.' : '선생님 번호를 넣어 주세요.');
      $('gate-label').textContent = first ? '새 선생님 번호 (8글자 이상)' : '선생님 번호';
      $('gate-again').classList.toggle('hidden', !first);
      $('gate-note').classList.toggle('hidden', !first);
      $('gate-note').textContent = '이 번호를 아는 사람만 학생들의 진도를 볼 수 있어요. 잊지 않게 적어 두세요.';
      $('t-enter').textContent = first ? '이 번호로 정하기' : '들어가기';
      $('gate-card').classList.remove('hidden');
    } catch (e) {
      sub('연결하지 못했어요. 인터넷을 확인하고 새로 고쳐 주세요.');
    }
  }

  async function enter() {
    var code = $('t-code').value.trim(), msg = $('gate-msg');
    msg.textContent = '';
    if (first) {
      if (code.length < 8) { msg.textContent = '8글자 이상으로 정해 주세요.'; return; }
      if (code !== $('t-code2').value.trim()) { msg.textContent = '두 번 쓴 번호가 서로 달라요.'; return; }
    } else if (!code) { msg.textContent = '선생님 번호를 써 주세요.'; return; }
    $('t-enter').disabled = true;
    try {
      var hash = await sha256('nadmal-teacher|' + code);
      if (first) await API.setSecret(hash);
      if (await API.enter(hash)) { $('t-code').value = $('t-code2').value = ''; await load(); }
      else msg.textContent = '번호가 맞지 않아요.';
    } catch (e) {
      msg.textContent = first ? '정하지 못했어요. 이미 번호가 정해졌을 수 있어요. 새로 고쳐 주세요.' : '잠깐 문제가 생겼어요. 다시 눌러 주세요.';
    }
    $('t-enter').disabled = false;
  }

  $('t-enter').onclick = enter;
  $('t-code').addEventListener('keydown', function (e) { if (e.key === 'Enter' && !first) enter(); });
  $('t-code2').addEventListener('keydown', function (e) { if (e.key === 'Enter') enter(); });
  $('t-refresh').onclick = load;
  $('t-csv').onclick = csv;
  $('t-leave').onclick = async function () { try { await API.leave(); } catch (e) {} location.reload(); };
  $('t-jr').onclick = function (e) {
    var b = e.target.closest ? e.target.closest('[data-j]') : null;
    if (!b) return;
    tj = +b.dataset.j;
    Array.prototype.forEach.call($('t-jr').children, function (x) { x.classList.toggle('on', x === b); });
    render();
  };
  $('t-sort').onclick = function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    sort = b.dataset.sort;
    Array.prototype.forEach.call($('t-sort').children, function (x) { x.classList.toggle('on', x === b); });
    render();
  };
  $('t-mz').onclick = function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    missZone = b.dataset.z;
    renderMiss();
  };
  gate();
})();
