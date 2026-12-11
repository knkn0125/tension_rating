/* =========================================================
 * 音楽の緊張感 連続評定実験（Web版）
 *   - スライダー値を audio.currentTime 基準で SAMPLE_HZ ごとに記録
 *   - 1曲ごとにGASへ送信（失敗したら端末に保存して後で再送）
 *   - URLに ?debug=1 を付けるとDEBUGモード（スキップボタン・別フォルダ保存）
 * ========================================================= */
(() => {
  'use strict';

  const C = window.CONFIG;
  const DEBUG = new URLSearchParams(location.search).has('debug');
  const $ = (id) => document.getElementById(id);

  // =========================================================
  // 1. 端末への保存（localStorage）
  // =========================================================
  const KEY = {
    pid: 'tr_pid',          // 参加者ID
    rated: 'tr_rated',      // 評定済みの曲ID
    demoSent: 'tr_demo',    // 参加者情報を送信済みか
    queue: 'tr_queue',      // 未送信データ
  };
  const store = {
    get(k, d) {
      try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); }
      catch (e) { return d; }
    },
    set(k, v) {
      try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 保存できなくても続行 */ }
    },
  };

  function makeId(prefix, n) {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // 紛らわしい文字を除く
    const buf = new Uint32Array(n);
    crypto.getRandomValues(buf);
    return prefix + Array.from(buf, (x) => chars[x % chars.length]).join('');
  }

  const state = {
    pid: null,
    session: makeId('S', 8),     // 訪問ごとのID
    device: '',
    setIndex: 0,                 // 何セット目か
    trialIndex: 0,               // この訪問で何曲目か（練習を含む）
    counts: {},                  // 曲ごとの評定件数（GASから取得）
    completed: 0,                // この訪問で評定した本番曲の数
  };

  // =========================================================
  // 2. 画面の切り替え
  // =========================================================
  function show(id) {
    document.querySelectorAll('.screen').forEach((s) => { s.hidden = s.id !== id; });
    document.body.classList.toggle('in-trial', id === 's-trial');
    window.scrollTo(0, 0);
  }

  function waitClick(el) {
    return new Promise((resolve) => {
      el.addEventListener('click', () => resolve(), { once: true });
    });
  }

  function notice(title, text) {
    $('notice-title').textContent = title;
    $('notice-text').textContent = text;
    show('s-notice');
    return waitClick($('btn-notice'));
  }

  // =========================================================
  // 3. スライダー（値は幅に対する割合 0〜1）
  // =========================================================
  class TensionSlider {
    constructor(root) {
      this.root = root;
      this.track = root.querySelector('.slider-track');
      this.thumb = root.querySelector('.slider-thumb');
      this.dragging = false;
      this.moved = false;

      // 目盛り（0%, 10%, ..., 100%）
      const ticks = root.querySelector('.slider-ticks');
      for (let i = 0; i <= C.N_SEGMENTS; i++) {
        const t = document.createElement('span');
        t.style.left = (100 * i / C.N_SEGMENTS) + '%';
        ticks.appendChild(t);
      }
      root.querySelector('.slider-max').style.left = (C.MAX_MARKER * 100) + '%';
      root.querySelector('.slider-max-label').style.left = (C.MAX_MARKER * 100) + '%';

      root.addEventListener('pointerdown', (e) => this.onDown(e));
      root.addEventListener('pointermove', (e) => this.onMove(e));
      root.addEventListener('pointerup', () => this.onUp());
      root.addEventListener('pointercancel', () => this.onUp());
      root.addEventListener('contextmenu', (e) => e.preventDefault());

      this.reset();
    }

    valueFrom(e) {
      const r = this.track.getBoundingClientRect();
      return (e.clientX - r.left) / r.width;
    }
    set(v) {
      this.value = Math.min(1, Math.max(0, v));
      this.thumb.style.left = (this.value * 100) + '%';
    }
    onDown(e) {
      e.preventDefault();
      this.dragging = true;
      this.moved = true;
      this.root.classList.add('dragging');
      try { this.root.setPointerCapture(e.pointerId); } catch (err) { /* 古い端末 */ }
      this.set(this.valueFrom(e));
    }
    onMove(e) {
      if (!this.dragging) return;
      e.preventDefault();
      this.set(this.valueFrom(e));
    }
    onUp() {
      this.dragging = false;
      this.root.classList.remove('dragging');
    }
    reset() {
      this.onUp();
      this.moved = false;
      this.set(C.INITIAL_VALUE);
    }
  }

  // =========================================================
  // 4. 画面のスリープ防止・離脱防止
  // =========================================================
  let wakeLock = null;
  async function keepAwake() {
    try {
      if ('wakeLock' in navigator && !wakeLock) {
        wakeLock = await navigator.wakeLock.request('screen');
        wakeLock.addEventListener('release', () => { wakeLock = null; });
      }
    } catch (e) { /* 非対応端末では何もしない */ }
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && state.pid) keepAwake();
  });

  let guardLeave = false;
  window.addEventListener('beforeunload', (e) => {
    if (guardLeave) { e.preventDefault(); e.returnValue = ''; }
  });

  // =========================================================
  // 5. データ送信（キューに積んでから送る → 失敗しても消えない）
  // =========================================================
  let flushing = false;

  async function post(payload) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 20000);
    try {
      // text/plain にしてCORSのプリフライトを避ける
      const res = await fetch(C.GAS_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload),
        signal: ctrl.signal,
      });
      const json = await res.json();
      return json.ok === true;
    } catch (e) {
      return false;
    } finally {
      clearTimeout(timer);
    }
  }

  async function flush() {
    if (flushing) return;
    flushing = true;
    try {
      let q = store.get(KEY.queue, []);
      while (q.length) {
        let ok = false;
        for (let attempt = 0; attempt < 3 && !ok; attempt++) {
          ok = await post(q[0]);
          if (!ok) await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
        }
        if (!ok) break;              // 次の機会に再送
        q = store.get(KEY.queue, []);
        q.shift();
        store.set(KEY.queue, q);
      }
    } finally {
      flushing = false;
    }
  }

  function send(payload) {
    if (!C.GAS_URL) {
      console.log('[GAS_URL未設定のため送信しません]', payload);
      return;
    }
    const q = store.get(KEY.queue, []);
    q.push(payload);
    store.set(KEY.queue, q);
    flush();
  }

  function pendingCount() {
    return store.get(KEY.queue, []).length;
  }

  // 曲ごとの評定件数を取得（取れなければ空のまま＝完全ランダム）
  async function refreshCounts() {
    if (!C.GAS_URL) return;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 6000);
    try {
      const res = await fetch(C.GAS_URL + '?action=counts', { signal: ctrl.signal });
      const json = await res.json();
      if (json.ok && json.counts) state.counts = json.counts;
    } catch (e) { /* 取得できなくても続行 */ }
    finally { clearTimeout(timer); }
  }

  // =========================================================
  // 6. 曲の選び方：未評定の曲から、件数が少ない曲ほど選ばれやすく
  // =========================================================
  function pickSongs(n) {
    const rated = new Set(store.get(KEY.rated, []));
    let pool = C.SONGS.filter((s) => !rated.has(s.id));
    const chosen = [];
    while (chosen.length < n && pool.length) {
      const w = pool.map((s) => 1 / Math.pow((state.counts[s.id] || 0) + 1, 2));
      let r = Math.random() * w.reduce((a, b) => a + b, 0);
      let i = 0;
      while (i < pool.length - 1 && r >= w[i]) { r -= w[i]; i++; }
      chosen.push(pool[i]);
      pool = pool.filter((_, j) => j !== i);
    }
    return chosen;
  }

  function remainingSongs() {
    const rated = new Set(store.get(KEY.rated, []));
    return C.SONGS.filter((s) => !rated.has(s.id)).length;
  }

  function markRated(id) {
    const rated = store.get(KEY.rated, []);
    if (!rated.includes(id)) { rated.push(id); store.set(KEY.rated, rated); }
  }

  // =========================================================
  // 7. 1試行（1曲）
  //    準備画面の「スタート」のタップの中で play() を呼ぶ（iPhoneの自動再生制限のため）
  // =========================================================
  const audio = $('audio');
  let slider;

  function runTrial(stim, opts) {
    return new Promise((resolve) => {
      $('ready-label').textContent = opts.label || '';
      $('ready-title').textContent = opts.title;
      $('ready-text').textContent = opts.text;
      show('s-ready');

      audio.src = stim.file;
      audio.load();

      const btn = $('btn-ready');
      btn.onclick = () => {
        btn.onclick = null;
        startTrial(stim, opts, resolve);   // ← タップと同じ処理の中で再生を始める
      };
    });
  }

  function startTrial(stim, opts, resolve) {
    slider.reset();
    $('trial-title').textContent = opts.label || '';
    $('trial-status').textContent = '読み込み中…';
    show('s-trial');
    guardLeave = true;

    const t = [];
    const v = [];
    let started = false;
    let finished = false;
    let timer = null;
    let nStalls = 0;
    let stallStart = null;
    let stallTotal = 0;
    const startedAt = new Date().toISOString();

    const sample = () => {
      if (!started) return;
      t.push(Math.round(audio.currentTime * 1000) / 1000);
      v.push(Math.round(slider.value * 10000) / 10000);
    };

    const onPlaying = () => {
      if (stallStart !== null) {
        stallTotal += (performance.now() - stallStart) / 1000;
        stallStart = null;
      }
      if (!started) {
        started = true;
        $('trial-status').textContent = '';
        sample();
        timer = setInterval(sample, 1000 / C.SAMPLE_HZ);
      }
    };
    const onWaiting = () => {           // 読み込み待ちで止まった
      if (started && stallStart === null) { nStalls++; stallStart = performance.now(); }
    };
    const onEnded = () => finish('');
    const onPause = () => {             // 曲の終わり以外で止まった（イヤホンが抜けた等）
      setTimeout(() => { if (!finished && !audio.ended) finish('paused'); }, 300);
    };
    const onError = () => finish('audio_error');
    const onHidden = () => { if (document.hidden) finish('hidden'); };
    const onSkip = () => finish('debug_skip');

    audio.addEventListener('playing', onPlaying);
    audio.addEventListener('waiting', onWaiting);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('error', onError);
    document.addEventListener('visibilitychange', onHidden);
    if (DEBUG) $('btn-skip').addEventListener('click', onSkip);

    const p = audio.play();
    if (p && p.catch) p.catch((err) => finish('play_failed_' + (err && err.name)));

    function finish(reason) {
      if (finished) return;
      finished = true;
      sample();
      clearInterval(timer);
      audio.removeEventListener('playing', onPlaying);
      audio.removeEventListener('waiting', onWaiting);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('error', onError);
      document.removeEventListener('visibilitychange', onHidden);
      if (DEBUG) $('btn-skip').removeEventListener('click', onSkip);
      if (!audio.paused) audio.pause();
      guardLeave = false;
      resolve({
        t, v,
        interrupted: reason !== '',
        interrupt_reason: reason,
        moved: slider.moved,
        n_stalls: nStalls,
        stall_s: Math.round(stallTotal * 100) / 100,
        duration_s: isFinite(audio.duration) ? Math.round(audio.duration * 100) / 100 : null,
        started_at: startedAt,
      });
    }
  }

  function askFamiliar() {
    show('s-familiar');
    return new Promise((resolve) => {
      const btns = document.querySelectorAll('[data-familiar]');
      const handler = (e) => {
        btns.forEach((b) => b.removeEventListener('click', handler));
        resolve(e.currentTarget.dataset.familiar);
      };
      btns.forEach((b) => b.addEventListener('click', handler));
    });
  }

  function trialPayload(stim, res, extra) {
    return Object.assign({
      type: 'trial',
      debug: DEBUG,
      pid: state.pid,
      session: state.session,
      songset: C.SONGSET,
      stimulus: stim.id,
      trial_index: state.trialIndex,
      device: state.device,
      sample_hz: C.SAMPLE_HZ,
      user_agent: navigator.userAgent,
      sent_at: new Date().toISOString(),
    }, res, extra);
  }

  // =========================================================
  // 8. セット（5曲）
  // =========================================================
  async function runSet() {
    state.setIndex++;
    await refreshCounts();
    const songs = pickSongs(C.SET_SIZE);

    for (let i = 0; i < songs.length; i++) {
      const stim = songs[i];
      state.trialIndex++;
      const res = await runTrial(stim, {
        label: `セット ${state.setIndex}　曲 ${i + 1} / ${songs.length}`,
        title: i === 0 ? `セット ${state.setIndex} を始めます` : '次の曲',
        text: '準備ができたら「スタート」を押してください。曲が始まったら、スライダーで評定してください。',
      });
      markRated(stim.id);

      let familiar = '';
      if (res.interrupted && res.interrupt_reason !== 'debug_skip') {
        await notice('再生が中断されました',
          'この曲の評定は分析から除外されます。次の曲に進みます。');
      } else {
        familiar = await askFamiliar();
        state.completed++;
      }
      send(trialPayload(stim, res, {
        is_practice: false,
        set_index: state.setIndex,
        pos_in_set: i + 1,
        familiar,
      }));
    }
  }

  // =========================================================
  // 9. 実験の流れ
  // =========================================================
  async function main() {
    if (DEBUG) { $('debug-banner').hidden = false; $('btn-skip').hidden = false; }
    $('r-affiliation').textContent = C.RESEARCHER.affiliation;
    $('r-name').textContent = C.RESEARCHER.name;
    $('r-contact').textContent = C.RESEARCHER.contact;

    state.pid = store.get(KEY.pid, null);
    if (!state.pid) { state.pid = makeId('P', 8); store.set(KEY.pid, state.pid); }
    flush();   // 前回の未送信データがあれば送る

    // 1. タイトル
    show('s-title');
    await waitClick($('btn-title'));

    // 2. 同意
    show('s-consent');
    $('chk-consent').addEventListener('change', (e) => { $('btn-consent').disabled = !e.target.checked; });
    await waitClick($('btn-consent'));
    const consentAt = new Date().toISOString();
    keepAwake();

    // 3. 参加者情報（2回目以降の訪問では省略）
    if (!store.get(KEY.demoSent, false)) {
      show('s-demo');
      const demo = await new Promise((resolve) => {
        $('demo-form').addEventListener('submit', function onSubmit(e) {
          e.preventDefault();
          const f = new FormData(e.target);
          const d = Object.fromEntries(f.entries());
          const age = parseInt(d.age, 10);
          const years = parseInt(d.music_years, 10);
          const ok = age >= 18 && age <= 100 && years >= 0 && years <= 80 &&
            d.gender && d.edm_freq && d.live_exp;
          $('demo-error').hidden = ok;
          if (!ok) return;
          e.target.removeEventListener('submit', onSubmit);
          resolve({ age, music_years: years, gender: d.gender, edm_freq: d.edm_freq, live_exp: d.live_exp });
        });
      });
      send(Object.assign({
        type: 'participant',
        debug: DEBUG,
        pid: state.pid,
        session: state.session,
        songset: C.SONGSET,
        consent_at: consentAt,
        user_agent: navigator.userAgent,
        sent_at: new Date().toISOString(),
      }, demo));
      store.set(KEY.demoSent, true);
    }

    // 4-5. 説明
    show('s-inst1');
    await waitClick($('btn-inst1'));
    show('s-inst2');
    await waitClick($('btn-inst2'));

    // 6. 音量調節・再生機器
    show('s-volume');
    const vol = $('audio-vol');
    vol.src = C.VOLUME_FILE;
    let played = false;
    const updateVolBtn = () => { $('btn-volume').disabled = !(played && $('sel-device').value); };
    $('btn-vol-play').addEventListener('click', () => {
      if (vol.paused) {
        vol.play().catch(() => {});
        $('btn-vol-play').textContent = 'テスト音を停止';
        played = true;
      } else {
        vol.pause();
        $('btn-vol-play').textContent = 'テスト音を再生';
      }
      updateVolBtn();
    });
    $('sel-device').addEventListener('change', updateVolBtn);
    await waitClick($('btn-volume'));
    vol.pause();
    state.device = $('sel-device').value;

    // 7. 練習
    state.trialIndex++;
    const pres = await runTrial({ id: 'practice', file: C.PRACTICE_FILE }, {
      label: '練習',
      title: '練習',
      text: '1分ほどの曲で操作を練習します。準備ができたら「スタート」を押してください。',
    });
    send(trialPayload({ id: 'practice' }, pres, { is_practice: true, set_index: 0, pos_in_set: 0, familiar: '' }));
    await notice('練習が終わりました', 'ここから本番です。次の画面から1曲ずつ評定していただきます。');

    // 8. 本番：セットを繰り返す
    while (true) {
      if (remainingSongs() === 0) break;
      await runSet();
      if (remainingSongs() === 0 || state.setIndex >= C.MAX_SETS) break;
      $('continue-title').textContent = `セット ${state.setIndex} が終わりました`;
      $('next-set-n').textContent = Math.min(C.SET_SIZE, remainingSongs());
      show('s-continue');
      const cont = await new Promise((resolve) => {
        $('btn-cont-yes').onclick = () => resolve(true);
        $('btn-cont-no').onclick = () => resolve(false);
      });
      if (!cont) break;
    }

    // 9. 終了
    finishScreen();
  }

  function finishScreen() {
    $('end-text').textContent = remainingSongs() === 0
      ? '用意したすべての曲を評定していただきました。'
      : `今回は ${state.completed} 曲を評定していただきました。`;
    $('end-pid').textContent = state.pid;

    const ul = $('credits');
    ul.innerHTML = '';
    C.CREDITS.forEach((c) => {
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.href = c.url; a.textContent = `“${c.title}” by ${c.artist}`;
      a.target = '_blank'; a.rel = 'noopener';
      const lic = document.createElement('a');
      lic.href = c.license_url; lic.textContent = c.license;
      lic.target = '_blank'; lic.rel = 'noopener';
      li.append(a, ' / ', lic, c.changes ? `（${c.changes}）` : '');
      ul.appendChild(li);
    });
    show('s-end');

    // 未送信データが残っていれば送り切るまで表示
    const status = $('send-status');
    const tick = () => {
      const n = pendingCount();
      if (!C.GAS_URL || n === 0) { status.textContent = 'データの送信は完了しています。'; return; }
      status.textContent = `データを送信中です（残り ${n} 件）。このままお待ちください。`;
      flush();
      setTimeout(tick, 1500);
    };
    tick();
  }

  slider = new TensionSlider($('slider'));
  main();
})();
