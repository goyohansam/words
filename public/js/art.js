// 낱말 탐험대 v2.0 — 그림(모두 직접 그린 SVG, 이모지를 쓰지 않습니다)
// 그림체 규칙: 얼굴 틀 하나(점 눈 + 분홍 볼 + 작은 입) · 동글동글 · 색면 위주 · 색은 아래 C 에서만
(function () {
  'use strict';
  var C = { ink: '#2E2A35', nut: '#C8925F', nutD: '#8E5E3A', cream: '#FFF3DD', cheek: '#F7B4B4', main: '#9ADBB0', mainD: '#5FB583', sub: '#5A667A' };

  // ── 얼굴 틀 ── mood: normal · happy · tilt · cheer
  function face(cx, cy, o) {
    o = o || {};
    var d = o.d || 10, mood = o.mood || 'normal', ey = cy - 4, r = o.r || 3.3, eyes, brow = '', mouth = '', ck = o.ck || 7;
    if (mood === 'happy' || mood === 'cheer') {
      eyes = '<path d="M' + (cx - d - 4) + ' ' + (ey + 1) + ' q4 -6 8 0M' + (cx + d - 4) + ' ' + (ey + 1) + ' q4 -6 8 0" stroke="' + C.ink + '" stroke-width="2.6" fill="none" stroke-linecap="round"/>';
    } else {
      eyes = '<circle cx="' + (cx - d) + '" cy="' + ey + '" r="' + r + '" fill="' + C.ink + '"/><circle cx="' + (cx + d) + '" cy="' + ey + '" r="' + r + '" fill="' + C.ink + '"/>'
        + '<circle cx="' + (cx - d + 1.1) + '" cy="' + (ey - 1.1) + '" r="1" fill="#fff"/><circle cx="' + (cx + d + 1.1) + '" cy="' + (ey - 1.1) + '" r="1" fill="#fff"/>';
    }
    if (mood === 'tilt') brow = '<path d="M' + (cx + d - 5) + ' ' + (ey - 8) + ' q5 -3 9 0" stroke="' + C.ink + '" stroke-width="2.2" fill="none" stroke-linecap="round"/>';
    if (!o.noMouth) {
      if (mood === 'happy' || mood === 'cheer') mouth = '<path d="M' + (cx - 5) + ' ' + (cy + 6) + ' q5 8 10 0 z" fill="#B5553F"/>';
      else if (mood === 'tilt') mouth = '<ellipse cx="' + cx + '" cy="' + (cy + 8) + '" rx="2.4" ry="2.8" fill="#B5553F"/>';
      else mouth = '<path d="M' + (cx - 4.5) + ' ' + (cy + 6) + ' q4.5 4.5 9 0" stroke="' + C.ink + '" stroke-width="2.2" fill="none" stroke-linecap="round"/>';
    }
    return eyes + brow + '<circle cx="' + (cx - d - ck) + '" cy="' + (cy + 5) + '" r="5" fill="' + C.cheek + '" opacity=".9"/><circle cx="' + (cx + d + ck) + '" cy="' + (cy + 5) + '" r="5" fill="' + C.cheek + '" opacity=".9"/>' + mouth;
  }

  // ── 도토리 ── (viewBox 0 0 40 40 안쪽) kind: '' 갈색 · 'pale' 연한 · 'none' 빈 자리
  function acornIn(kind) {
    if (kind === 'none') {
      return '<path d="M10 18 Q10 35 20 37 Q30 35 30 18 Z" fill="#DCE6F1"/><path d="M6.5 17 Q6.5 8 20 8 Q33.5 8 33.5 17 Q33.5 21 30 21 H10 Q6.5 21 6.5 17 Z" fill="#C9D6E5"/><rect x="18.3" y="3" width="3.4" height="8" rx="1.7" fill="#C9D6E5"/>';
    }
    var n = kind === 'pale' ? '#EAD8C3' : C.nut, cp = kind === 'pale' ? '#D4BFA7' : C.nutD;
    return '<rect x="18.3" y="3" width="3.4" height="8" rx="1.7" fill="' + cp + '"/>'
      + '<path d="M10 18 Q10 35 20 37 Q30 35 30 18 Z" fill="' + n + '"/>'
      + '<path d="M6.5 17 Q6.5 8 20 8 Q33.5 8 33.5 17 Q33.5 21 30 21 H10 Q6.5 21 6.5 17 Z" fill="' + cp + '"/>'
      + '<ellipse cx="15" cy="27" rx="1.8" ry="4" fill="#fff" opacity=".4"/>';
  }
  function wrap(vb, inner, cls) { return '<svg viewBox="' + vb + '" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"' + (cls ? ' class="' + cls + '"' : '') + '>' + inner + '</svg>'; }
  function acorn(kind) { return wrap('0 0 40 40', acornIn(kind), 'acorn'); }
  // 도토리 도장(오늘의 산책을 끝낸 날): 도토리 + 잎, 살짝 기울여 찍힌 느낌
  function stampIn() { return '<g transform="rotate(-12 20 20)"><ellipse cx="31" cy="12" rx="7" ry="3.6" transform="rotate(-35 31 12)" fill="#6CC08D"/>' + acornIn() + '</g>'; }
  // 작은 꽃 도장(다시 걸은 날)
  function flowerIn() {
    var p = '';
    for (var i = 0; i < 5; i++) { var a = (i * 72 - 90) * Math.PI / 180; p += '<circle cx="' + (12 + 6 * Math.cos(a)).toFixed(1) + '" cy="' + (12 + 6 * Math.sin(a)).toFixed(1) + '" r="4.3" fill="#F29DBC"/>'; }
    return p + '<circle cx="12" cy="12" r="3.4" fill="#FFE08A"/>';
  }
  function pawIn(on) {
    var f = on ? C.nutD : '#D6E2EF';
    return '<ellipse cx="12" cy="15.5" rx="6" ry="5" fill="' + f + '"/><circle cx="5.5" cy="9" r="2.5" fill="' + f + '"/><circle cx="10" cy="5.5" r="2.5" fill="' + f + '"/><circle cx="15" cy="5.8" r="2.5" fill="' + f + '"/><circle cx="19" cy="9.6" r="2.5" fill="' + f + '"/>';
  }
  function heartIn(on) { return '<path d="M12 20.5 C4 15 2.5 10.5 4.2 7.3 C6 4 10.2 4.2 12 7.4 C13.8 4.2 18 4 19.8 7.3 C21.5 10.5 20 15 12 20.5Z" fill="' + (on ? '#F29DBC' : '#E3EAF2') + '"/>'; }
  function flagIn() { return '<rect x="8" y="3" width="3" height="22" rx="1.5" fill="' + C.nutD + '"/><path d="M11 4 H23 Q25 4 24 6 L22.5 9 L24 12 Q25 14 23 14 H11Z" fill="#F2A97F"/>'; }

  // ── 쏙쏙이 ── (viewBox 0 0 120 120 안쪽) o.noGlass: 돋보기 없이
  function sokIn(mood, o) {
    o = o || {}; mood = mood || 'normal';
    var tilt = mood === 'tilt' ? ' transform="rotate(-9 56 80)"' : '', cheer = mood === 'cheer';
    var arms = cheer
      ? '<ellipse cx="34" cy="74" rx="6" ry="10" transform="rotate(28 34 74)" fill="' + C.nut + '"/><ellipse cx="78" cy="74" rx="6" ry="10" transform="rotate(-28 78 74)" fill="' + C.nut + '"/>'
      : '<ellipse cx="37" cy="90" rx="6" ry="9" transform="rotate(24 37 90)" fill="' + C.nut + '"/><ellipse cx="75" cy="92" rx="6" ry="9" transform="rotate(-18 75 92)" fill="' + C.nut + '"/>';
    var glass = (o.noGlass || cheer) ? '' : '<line x1="29" y1="96" x2="36" y2="103" stroke="#5A667A" stroke-width="4" stroke-linecap="round"/><circle cx="23" cy="90" r="9" fill="#fff" fill-opacity=".65" stroke="#5A667A" stroke-width="3.4"/>';
    var prize = cheer ? '<g transform="translate(43 -3) scale(.65)">' + acornIn() + '</g>' : '';
    return '<ellipse cx="60" cy="113" rx="32" ry="5" fill="#000" opacity=".07"/><g' + tilt + '>'
      + '<ellipse cx="93" cy="70" rx="16" ry="29" transform="rotate(16 93 70)" fill="#B37C4C"/><circle cx="97" cy="44" r="13" fill="#B37C4C"/>'
      + '<path d="M92 92 Q104 76 98 50" stroke="#E0B48A" stroke-width="5" fill="none" stroke-linecap="round"/>'
      + '<ellipse cx="46" cy="110" rx="9" ry="5" fill="' + C.nutD + '"/><ellipse cx="68" cy="110" rx="9" ry="5" fill="' + C.nutD + '"/>'
      + '<ellipse cx="56" cy="92" rx="23" ry="21" fill="' + C.nut + '"/><ellipse cx="56" cy="96" rx="14" ry="14" fill="' + C.cream + '"/>' + arms
      + '<ellipse cx="33" cy="27" rx="8" ry="11" fill="' + C.nut + '"/><ellipse cx="79" cy="27" rx="8" ry="11" fill="' + C.nut + '"/>'
      + '<ellipse cx="33" cy="28" rx="4" ry="6" fill="' + C.cheek + '"/><ellipse cx="79" cy="28" rx="4" ry="6" fill="' + C.cheek + '"/>'
      + '<circle cx="56" cy="52" r="30" fill="' + C.nut + '"/><ellipse cx="56" cy="60" rx="23" ry="19" fill="' + C.cream + '"/>'
      + '<path d="M38 27 Q38 9 56 9 Q74 9 74 27 Z" fill="' + C.main + '"/><rect x="38" y="21" width="36" height="6" fill="' + C.mainD + '"/><ellipse cx="56" cy="27" rx="25" ry="5.5" fill="' + C.mainD + '"/>'
      + face(56, 56, { mood: mood, d: 11 }) + '<ellipse cx="56" cy="58.5" rx="2.6" ry="2" fill="#6B4630"/>' + glass + prize + '</g>';
  }
  function sok(mood, o) { return '<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="쏙쏙이" class="sok">' + sokIn(mood, o) + '</svg>'; }

  // ── 구역 풍경 ── (viewBox 0 0 64 64 안쪽)
  function sceneIn(k) {
    if (k === 'daui') return '<ellipse cx="32" cy="52" rx="29" ry="8" fill="#94BBEC"/><path d="M12 50 Q32 30 52 50 Z" fill="#FFE2A6"/>'
      + '<path d="M33 44 Q31 30 35 19" stroke="' + C.nutD + '" stroke-width="4.5" fill="none" stroke-linecap="round"/>'
      + '<ellipse cx="25" cy="18" rx="11" ry="4.5" transform="rotate(-18 25 18)" fill="#6CC08D"/><ellipse cx="45" cy="18" rx="11" ry="4.5" transform="rotate(18 45 18)" fill="#6CC08D"/><ellipse cx="35" cy="11" rx="4.5" ry="9" fill="#8ECFA8"/>';
    if (k === 'dongeum') return '<path d="M0 56 Q16 10 32 56 Z" fill="#EE9DBB"/><path d="M30 56 Q47 18 64 56 Z" fill="#F7B9CF"/>'
      + '<path d="M27 20 q5 5 0 10M33 15 q9 10 0 20M39 10 q13 15 0 30" stroke="#C4567F" stroke-width="2.6" fill="none" stroke-linecap="round" transform="translate(-4 -4)"/>';
    if (k === 'kwangye') return '<rect x="20" y="36" width="6" height="20" rx="3" fill="' + C.nutD + '"/><circle cx="23" cy="26" r="17" fill="#6CC08D"/><circle cx="17" cy="21" r="4" fill="#8ED9A9"/>'
      + '<rect x="44" y="44" width="5" height="12" rx="2.5" fill="' + C.nutD + '"/><circle cx="46.5" cy="38" r="10.5" fill="#8ECFA8"/><ellipse cx="32" cy="57" rx="28" ry="3" fill="#8ECFA8" opacity=".5"/>';
    if (k === 'bunryu') {
      var h = function (x, c) { return '<rect x="' + x + '" y="34" width="16" height="20" rx="3" fill="#FFF7EE"/><path d="M' + (x - 3) + ' 36 L' + (x + 8) + ' 22 L' + (x + 19) + ' 36 Z" fill="' + c + '" stroke="' + c + '" stroke-width="3" stroke-linejoin="round"/><rect x="' + (x + 5.5) + '" y="43" width="5" height="11" rx="2" fill="' + C.nut + '"/>'; };
      return h(3, '#F2A97F') + h(24, '#EBC456') + h(45, '#8ECFA8');
    }
    if (k === 'sajeon') return '<rect x="8" y="42" width="48" height="11" rx="4" fill="#B1A7EE"/><rect x="12" y="45.5" width="24" height="3.5" rx="1.7" fill="#fff" opacity=".7"/>'
      + '<rect x="13" y="30" width="40" height="11" rx="4" fill="#F29DBC"/><rect x="29" y="33.5" width="20" height="3.5" rx="1.7" fill="#fff" opacity=".7"/>'
      + '<rect x="10" y="18" width="38" height="11" rx="4" fill="#8ECFA8"/><rect x="14" y="21.5" width="20" height="3.5" rx="1.7" fill="#fff" opacity=".7"/>'
      + '<circle cx="48" cy="12" r="6.5" fill="#fff" fill-opacity=".7" stroke="#5A667A" stroke-width="2.8"/><line x1="52.5" y1="17" x2="57" y2="22" stroke="#5A667A" stroke-width="3.2" stroke-linecap="round"/>';
    if (k === 'yeoneo') return '<path d="M22 58 L28 30 H40 L48 58 Z" fill="#F4D98C"/><path d="M34 58 V52M34 46 V41" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>'
      + '<rect x="12" y="20" width="4.5" height="38" rx="2.2" fill="#5A667A"/><path d="M14 21 Q14 12 23 12" stroke="#5A667A" stroke-width="4" fill="none" stroke-linecap="round"/>'
      + '<circle cx="25" cy="15" r="6" fill="#FFF3B8"/><circle cx="25" cy="15" r="10" fill="#FFF3B8" opacity=".45"/>'
      + '<rect x="46" y="26" width="14" height="32" rx="3" fill="#EBC456"/><rect x="50" y="32" width="6" height="6" rx="1.5" fill="#fff"/>';
    // 복습 산책: 되돌아보는 화살표 동그라미
    if (k === 'review') return '<path d="M46 20 A19 19 0 1 0 51 36" stroke="' + C.mainD + '" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M36 13 L49 19 L44 32 Z" fill="' + C.mainD + '" stroke="' + C.mainD + '" stroke-width="3" stroke-linejoin="round"/>';
    // 종합 탐험: 나침반 별
    if (k === 'mixed') return '<circle cx="32" cy="32" r="24" fill="#fff"/><circle cx="32" cy="32" r="24" fill="none" stroke="#B1A7EE" stroke-width="5"/><path d="M32 12 L37.5 26.5 L52 32 L37.5 37.5 L32 52 L26.5 37.5 L12 32 L26.5 26.5 Z" fill="#F2A97F" stroke="#F2A97F" stroke-width="2" stroke-linejoin="round"/><circle cx="32" cy="32" r="4" fill="#fff"/>';
    // 졸업 산책: 깃발 꽂힌 언덕
    return '<path d="M4 58 Q32 26 60 58 Z" fill="#8ECFA8"/><rect x="29" y="10" width="4" height="34" rx="2" fill="' + C.nutD + '"/><path d="M33 11 H52 Q55 11 53.5 14 L51 19 L53.5 24 Q55 27 52 27 H33Z" fill="#F2A97F"/><circle cx="43" cy="19" r="3.4" fill="#FFE08A"/>';
  }
  function scene(k) { return wrap('0 0 64 64', sceneIn(k), 'scene'); }

  // ── 구역 친구 ── (viewBox 0 0 100 100 안쪽)
  function friendIn(k, mood) {
    var f = function (cx, cy, o) { o = o || {}; o.mood = mood || 'normal'; return face(cx, cy, o); };
    if (k === 'daui') return '<path d="M30 64 Q26 80 18 84M43 66 Q42 82 36 90M57 66 Q58 82 64 90M70 64 Q74 80 82 84" stroke="#7FAEEA" stroke-width="10" fill="none" stroke-linecap="round"/>'
      + '<path d="M22 58 Q22 20 50 20 Q78 20 78 58 Q78 72 50 72 Q22 72 22 58Z" fill="#7FAEEA"/><ellipse cx="37" cy="30" rx="6" ry="3.5" transform="rotate(-25 37 30)" fill="#fff" opacity=".45"/>' + f(50, 52);
    if (k === 'dongeum') return '<ellipse cx="41" cy="16" rx="4" ry="9" transform="rotate(-18 41 16)" fill="#EBC456"/><ellipse cx="50" cy="13" rx="4" ry="10" fill="#F2A97F"/><ellipse cx="59" cy="16" rx="4" ry="9" transform="rotate(18 59 16)" fill="#EBC456"/>'
      + '<ellipse cx="43" cy="92" rx="6" ry="3.5" fill="#F2A97F"/><ellipse cx="57" cy="92" rx="6" ry="3.5" fill="#F2A97F"/>'
      + '<ellipse cx="24" cy="64" rx="8" ry="15" transform="rotate(14 24 64)" fill="#E77FA6"/><ellipse cx="76" cy="64" rx="8" ry="15" transform="rotate(-14 76 64)" fill="#E77FA6"/>'
      + '<ellipse cx="50" cy="56" rx="26" ry="34" fill="#F29DBC"/><ellipse cx="50" cy="70" rx="16" ry="17" fill="#FFE7F0"/>'
      + f(50, 46, { noMouth: true }) + '<path d="M44 49 Q50 44 56 49 Q54 60 50 61 Q46 60 44 49Z" fill="#F2B43A"/>';
    if (k === 'kwangye') return '<ellipse cx="38" cy="24" rx="8.5" ry="21" transform="rotate(-8 38 24)" fill="#FFFDF8"/><ellipse cx="62" cy="24" rx="8.5" ry="21" transform="rotate(8 62 24)" fill="#FFFDF8"/>'
      + '<ellipse cx="38" cy="26" rx="4" ry="14" transform="rotate(-8 38 26)" fill="' + C.cheek + '"/><ellipse cx="62" cy="26" rx="4" ry="14" transform="rotate(8 62 26)" fill="' + C.cheek + '"/>'
      + '<ellipse cx="50" cy="88" rx="20" ry="11" fill="#FFFDF8"/><circle cx="50" cy="58" r="27" fill="#FFFDF8"/>'
      + f(50, 58) + '<ellipse cx="50" cy="60.5" rx="2.4" ry="1.8" fill="#E77FA6"/>';
    if (k === 'bunryu') {
      var sp = '';
      [[20, 62], [20, 46], [27, 32], [39, 23], [52, 20], [65, 24], [76, 33], [82, 47], [82, 62]].forEach(function (p) { sp += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="10" fill="' + C.nutD + '"/>'; });
      return sp + '<circle cx="51" cy="50" r="27" fill="' + C.nutD + '"/><circle cx="62" cy="18" r="7.5" fill="#F29DBC"/><ellipse cx="66" cy="10" rx="4" ry="2.2" transform="rotate(-30 66 10)" fill="#6CC08D"/>'
        + '<ellipse cx="50" cy="68" rx="22" ry="18" fill="#FFE8CF"/><ellipse cx="38" cy="88" rx="7" ry="4" fill="' + C.nut + '"/><ellipse cx="62" cy="88" rx="7" ry="4" fill="' + C.nut + '"/>'
        + f(50, 66, { d: 9, ck: 6 }) + '<ellipse cx="50" cy="69" rx="3.4" ry="2.6" fill="#6B4630"/>';
    }
    if (k === 'sajeon') return '<ellipse cx="50" cy="90" rx="34" ry="8" fill="#C8925F"/><path d="M24 88 Q24 22 50 22 Q76 22 76 88 Z" fill="#8B80C9"/>'
      + '<ellipse cx="24" cy="76" rx="7" ry="5" transform="rotate(-25 24 76)" fill="#F7B4B4"/><ellipse cx="76" cy="76" rx="7" ry="5" transform="rotate(25 76 76)" fill="#F7B4B4"/>'
      + f(50, 52, { noMouth: true, d: 11 })
      + '<circle cx="39" cy="48" r="8.5" fill="#fff" fill-opacity=".35" stroke="' + C.ink + '" stroke-width="2.4"/><circle cx="61" cy="48" r="8.5" fill="#fff" fill-opacity=".35" stroke="' + C.ink + '" stroke-width="2.4"/><line x1="47.5" y1="48" x2="52.5" y2="48" stroke="' + C.ink + '" stroke-width="2.4"/>'
      + '<ellipse cx="50" cy="60" rx="6" ry="4.5" fill="#F29DBC"/><path d="M46 68 q4 3.5 8 0" stroke="' + C.ink + '" stroke-width="2.2" fill="none" stroke-linecap="round"/>';
    return '<path d="M72 84 Q92 82 86 60" stroke="#E5B645" stroke-width="8" fill="none" stroke-linecap="round"/>'
      + '<path d="M25 44 Q21 20 28 19 Q38 22 45 32 Z" fill="#F2C75C" stroke="#F2C75C" stroke-width="4" stroke-linejoin="round"/><path d="M75 44 Q79 20 72 19 Q62 22 55 32 Z" fill="#F2C75C" stroke="#F2C75C" stroke-width="4" stroke-linejoin="round"/>'
      + '<path d="M29 36 Q28 26 31 25 Q36 27 39 32 Z" fill="' + C.cheek + '"/><path d="M71 36 Q72 26 69 25 Q64 27 61 32 Z" fill="' + C.cheek + '"/>'
      + '<ellipse cx="50" cy="88" rx="21" ry="11" fill="#F2C75C"/><circle cx="50" cy="56" r="27" fill="#F2C75C"/><ellipse cx="50" cy="65" rx="13" ry="10" fill="#FFF6DA"/>'
      + f(50, 56) + '<ellipse cx="50" cy="58.5" rx="2.6" ry="1.9" fill="#E77FA6"/>'
      + '<path d="M20 58 H9M20 64 L10 67M80 58 H91M80 64 L90 67" stroke="#B98A2A" stroke-width="1.8" stroke-linecap="round"/>';
  }
  function friend(k, mood) { return wrap('0 0 100 100', friendIn(k, mood), 'friend'); }
  // 친구 얼굴이 든 동그란 딱지(구역 색 바탕)
  function friendBadge(k, fill, mood) { return '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" class="fbadge"><rect width="100" height="100" rx="28" fill="' + fill + '"/><g transform="translate(8 9) scale(.84)">' + friendIn(k, mood) + '</g></svg>'; }
  function sceneBadge(k, fill) { return '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" class="fbadge"><rect width="100" height="100" rx="28" fill="' + fill + '"/><g transform="translate(18 18)">' + sceneIn(k) + '</g></svg>'; }

  // 졸업장: 탐험대 단체 그림(쏙쏙이 + 친구 6명)
  function team(zorder) {
    var s = '<svg viewBox="0 0 430 150" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="탐험대 단체 그림" class="team"><ellipse cx="215" cy="138" rx="208" ry="10" fill="#C9EDD6"/>';
    var xs = [2, 54, 106, 257, 309, 361], ys = [70, 78, 70, 70, 78, 70];
    zorder.forEach(function (z, i) { s += '<g transform="translate(' + xs[i] + ' ' + ys[i] + ') scale(.56)">' + friendIn(z, 'happy') + '</g>'; });
    return s + '<g transform="translate(156 10) scale(.98)">' + sokIn('cheer') + '</g></svg>';
  }

  // ── 단추 그림 ──
  var I = function (inner) { return '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" class="ico">' + inner + '</svg>'; };
  var ICON = {
    back: I('<path d="M14.5 5 L7.5 12 L14.5 19" stroke="' + C.ink + '" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'),
    home: I('<path d="M3.5 11.5 L12 4 L20.5 11.5" stroke="' + C.ink + '" stroke-width="2.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M6 11 V19.5 H18 V11" fill="' + C.main + '" stroke="' + C.ink + '" stroke-width="2.4" stroke-linejoin="round"/>'),
    book: I('<path d="M12 6 Q8 3.5 3.5 5 V18.5 Q8 17 12 19.5 Q16 17 20.5 18.5 V5 Q16 3.5 12 6Z" fill="#DDD8FB" stroke="' + C.ink + '" stroke-width="2.2" stroke-linejoin="round"/><line x1="12" y1="6" x2="12" y2="19" stroke="' + C.ink + '" stroke-width="2.2"/>'),
    sound: I('<path d="M4 9.5 H8 L13 5.5 V18.5 L8 14.5 H4 Z" fill="' + C.ink + '" stroke="' + C.ink + '" stroke-width="1.6" stroke-linejoin="round"/><path d="M16 9 Q18.5 12 16 15M18.5 6.5 Q23 12 18.5 17.5" stroke="' + C.ink + '" stroke-width="2" fill="none" stroke-linecap="round"/>'),
    mute: I('<path d="M4 9.5 H8 L13 5.5 V18.5 L8 14.5 H4 Z" fill="' + C.sub + '" stroke="' + C.sub + '" stroke-width="1.6" stroke-linejoin="round"/><path d="M16.5 9.5 L21.5 14.5M21.5 9.5 L16.5 14.5" stroke="' + C.sub + '" stroke-width="2.2" stroke-linecap="round"/>'),
    gear: I('<circle cx="12" cy="12" r="3.2" fill="none" stroke="' + C.ink + '" stroke-width="2.4"/><path d="M12 2.8 V5.4M12 18.6 V21.2M2.8 12 H5.4M18.6 12 H21.2M5.5 5.5 L7.3 7.3M16.7 16.7 L18.5 18.5M18.5 5.5 L16.7 7.3M7.3 16.7 L5.5 18.5" stroke="' + C.ink + '" stroke-width="2.6" stroke-linecap="round"/>'),
    acorn: '<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" class="ico">' + acornIn() + '</svg>',
    heartOn: I(heartIn(true)), heartOff: I(heartIn(false)),
    pawOn: I(pawIn(true)), pawOff: I(pawIn(false)),
    flower: I(flowerIn())
  };

  window.Art = {
    C: C, sok: sok, sokIn: sokIn, acorn: acorn, acornIn: acornIn, stampIn: stampIn, flowerIn: flowerIn, flagIn: flagIn,
    scene: scene, sceneIn: sceneIn, friend: friend, friendIn: friendIn, friendBadge: friendBadge, sceneBadge: sceneBadge, team: team, ICON: ICON
  };
})();
