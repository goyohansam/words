// 낱말 탐험대 — 소리: 정답 "딩동", 도장 "콩", 축하 "반짝", 낱말 읽어 주기(기기에 들어 있는 한국어 읽기 기능)
// 설정에서 소리를 끄면 딩동·콩·반짝은 나지 않습니다. "듣기" 단추는 직접 누르는 것이라 그대로 읽어 줍니다.
(function () {
  var LS = 'nadmal2_snd', on = true, ctx = null;
  try { on = localStorage.getItem(LS) !== '0'; } catch (e) {}

  function ac() {
    if (!ctx) { var C = window.AudioContext || window.webkitAudioContext; if (C) ctx = new C(); }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, at, dur, vol, type) {
    var c = ac();
    if (!c) return;
    var o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at;
    o.type = type || 'sine';
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(c.destination);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function good() { if (!on) return; try { tone(784, 0, 0.2, 0.16); tone(1047, 0.15, 0.34, 0.16); } catch (e) {} }
  function stamp() { if (!on) return; try { tone(330, 0, 0.12, 0.2, 'triangle'); tone(220, 0.05, 0.18, 0.18, 'triangle'); } catch (e) {} }
  function bloom() {
    if (!on) return;
    try { [523, 659, 784, 1047, 1319].forEach(function (f, i) { tone(f, i * 0.09, 0.4, 0.12, 'triangle'); }); } catch (e) {}
  }

  var canSay = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
  function say(text) {
    if (!canSay) return;
    try {
      speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text);
      u.lang = 'ko-KR';
      u.rate = 0.85;
      var v = (speechSynthesis.getVoices() || []).filter(function (x) { return /^ko/i.test(x.lang); })[0];
      if (v) u.voice = v;
      speechSynthesis.speak(u);
    } catch (e) {}
  }

  window.Snd = {
    good: good, stamp: stamp, bloom: bloom, say: say, canSay: canSay,
    isOn: function () { return on; },
    set: function (v) { on = !!v; try { localStorage.setItem(LS, on ? '1' : '0'); } catch (e) {} }
  };
})();
