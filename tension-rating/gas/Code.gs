/**
 * 緊張感評定データの受け取り（Google Apps Script）
 *
 * 保存先（ROOT_FOLDER_ID のフォルダの中に自動で作られる）:
 *   trials/        本番の評定  例: track03_PAB12CD34_04_20261212-143015.csv
 *   practice/      練習の評定
 *   participants/  参加者情報（1人1ファイル）
 *   debug/         ?debug=1 で送られたデータ（件数に数えない）
 *   log            1曲1行の記録（スプレッドシート。集まり具合の確認用）
 *
 * デプロイ: 「デプロイ」→「新しいデプロイ」→ 種類「ウェブアプリ」
 *   実行ユーザー: 自分 / アクセスできるユーザー: 全員
 * コードを直したら「デプロイを管理」→ 編集 → バージョン「新バージョン」（URLは変わらない）
 */

// ★ 保存先フォルダのID（DriveでフォルダのURLの末尾 https://drive.google.com/drive/folders/ここ）
const ROOT_FOLDER_ID = 'ここにフォルダIDを入れる';

const PID_RE = /^P[A-Z2-9]{8}$/;
const SESSION_RE = /^S[A-Z2-9]{8}$/;
const STIM_RE = /^(track\d{2,3}|practice)$/;
const DEVICES = ['earphone', 'headphone', 'speaker'];
const FAMILIAR = ['', 'yes', 'no', 'unsure'];
const MAX_SAMPLES = 20000;   // 10Hzで約33分まで

// ---------------------------------------------------------
// 受け取り
// ---------------------------------------------------------
function doGet(e) {
  if (e && e.parameter && e.parameter.action === 'counts') {
    return json_({ ok: true, counts: getCounts_() });
  }
  return json_({ ok: true });
}

function doPost(e) {
  let p;
  try {
    p = JSON.parse(e.postData.contents);
  } catch (err) {
    return json_({ ok: false, error: 'bad json' });
  }

  const error = validate_(p);
  if (error) return json_({ ok: false, error: error });

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) return json_({ ok: false, error: 'busy' });   // ページ側が再送する
  try {
    if (p.type === 'participant') saveParticipant_(p);
    else saveTrial_(p);
  } finally {
    lock.releaseLock();
  }
  return json_({ ok: true });
}

// ---------------------------------------------------------
// チェック：形が合わないデータは保存しない
// ---------------------------------------------------------
function validate_(p) {
  if (!p || typeof p !== 'object') return 'not object';
  if (!PID_RE.test(String(p.pid))) return 'bad pid';
  if (!SESSION_RE.test(String(p.session))) return 'bad session';
  if (!/^[\w.-]{1,20}$/.test(String(p.songset))) return 'bad songset';

  if (p.type === 'participant') {
    const age = Number(p.age), years = Number(p.music_years);
    if (!(age >= 18 && age <= 100)) return 'bad age';
    if (!(years >= 0 && years <= 80)) return 'bad music_years';
    for (const k of ['gender', 'edm_freq', 'live_exp']) {
      if (typeof p[k] !== 'string' || p[k].length > 40) return 'bad ' + k;
    }
    return '';
  }

  if (p.type === 'trial') {
    if (!STIM_RE.test(String(p.stimulus))) return 'bad stimulus';
    if (DEVICES.indexOf(p.device) < 0) return 'bad device';
    if (FAMILIAR.indexOf(p.familiar) < 0) return 'bad familiar';
    if (!Array.isArray(p.t) || !Array.isArray(p.v)) return 'no samples';
    if (p.t.length !== p.v.length || p.t.length > MAX_SAMPLES) return 'bad samples';
    for (let i = 0; i < p.t.length; i++) {
      const t = p.t[i], v = p.v[i];
      if (typeof t !== 'number' || !isFinite(t) || t < 0 || t > 3600) return 'bad t';
      if (typeof v !== 'number' || !isFinite(v) || v < 0 || v > 1) return 'bad v';
    }
    return '';
  }
  return 'bad type';
}

// ---------------------------------------------------------
// 保存
// ---------------------------------------------------------
function saveParticipant_(p) {
  const folder = sub_(p.debug ? 'debug' : 'participants');
  const name = p.pid + '.csv';
  if (folder.getFilesByName(name).hasNext()) return;   // 既に保存済み
  const header = ['participant', 'session', 'songset', 'age', 'gender', 'music_years',
                  'edm_freq', 'live_exp', 'consent_at', 'user_agent', 'received_at'];
  const row = [p.pid, p.session, p.songset, p.age, p.gender, p.music_years,
               p.edm_freq, p.live_exp, p.consent_at, p.user_agent, new Date().toISOString()];
  folder.createFile(name, toCsv_([header, row]), MimeType.CSV);
}

function saveTrial_(p) {
  const kind = p.debug ? 'debug' : (p.is_practice ? 'practice' : 'trials');
  const stamp = Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyyMMdd-HHmmss');
  const name = [p.stimulus, p.pid, pad2_(p.trial_index), stamp].join('_') + '.csv';

  // PsychoPy版と同じく「1曲1ファイル・1行1サンプル」。メタ情報は各行に繰り返す
  const meta = {
    participant: p.pid, session: p.session, songset: p.songset, stimulus: p.stimulus,
    is_practice: p.is_practice ? 1 : 0, set_index: p.set_index, pos_in_set: p.pos_in_set,
    trial_index: p.trial_index, device: p.device, familiar: p.familiar,
    interrupted: p.interrupted ? 1 : 0, interrupt_reason: p.interrupt_reason || '',
    moved: p.moved ? 1 : 0, n_stalls: p.n_stalls, stall_s: p.stall_s,
    duration_s: p.duration_s, sample_hz: p.sample_hz, started_at: p.started_at,
  };
  const metaKeys = Object.keys(meta);
  const rows = [metaKeys.concat(['sample', 't_s', 'rating'])];
  const metaVals = metaKeys.map(function (k) { return meta[k]; });
  for (let i = 0; i < p.t.length; i++) {
    rows.push(metaVals.concat([i, p.t[i], p.v[i]]));
  }
  sub_(kind).createFile(name, toCsv_(rows), MimeType.CSV);

  // 集まり具合の記録
  log_([new Date(), p.pid, p.session, p.songset, p.stimulus, kind, p.set_index, p.pos_in_set,
        p.device, p.familiar, meta.interrupted, p.interrupt_reason || '', meta.moved,
        p.t.length, p.duration_s, p.n_stalls, name]);

  // 分析に使える評定（本番・中断なし・知らない曲）だけ件数に数える
  if (kind === 'trials' && !p.interrupted && p.familiar !== 'yes') {
    const counts = getCounts_();
    counts[p.stimulus] = (counts[p.stimulus] || 0) + 1;
    PropertiesService.getScriptProperties().setProperty('counts', JSON.stringify(counts));
  }
}

// ---------------------------------------------------------
// 補助
// ---------------------------------------------------------
function getCounts_() {
  const s = PropertiesService.getScriptProperties().getProperty('counts');
  return s ? JSON.parse(s) : {};
}

function sub_(name) {
  const root = DriveApp.getFolderById(ROOT_FOLDER_ID);
  const it = root.getFoldersByName(name);
  return it.hasNext() ? it.next() : root.createFolder(name);
}

function log_(row) {
  const props = PropertiesService.getScriptProperties();
  let id = props.getProperty('logSheetId');
  let ss;
  if (id) {
    ss = SpreadsheetApp.openById(id);
  } else {
    ss = SpreadsheetApp.create('log');
    DriveApp.getFileById(ss.getId()).moveTo(DriveApp.getFolderById(ROOT_FOLDER_ID));
    ss.getSheets()[0].appendRow(['received_at', 'participant', 'session', 'songset', 'stimulus',
      'kind', 'set_index', 'pos_in_set', 'device', 'familiar', 'interrupted', 'interrupt_reason',
      'moved', 'n_samples', 'duration_s', 'n_stalls', 'file']);
    props.setProperty('logSheetId', ss.getId());
  }
  ss.getSheets()[0].appendRow(row);
}

function toCsv_(rows) {
  return rows.map(function (r) {
    return r.map(function (x) {
      const s = (x === null || x === undefined) ? '' : String(x);
      return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    }).join(',');
  }).join('\n') + '\n';
}

function pad2_(n) { return ('0' + n).slice(-2); }

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

// ---------------------------------------------------------
// 手動で実行する関数（エディタ上部のプルダウンで選んで「実行」）
// ---------------------------------------------------------

/** 最初に1回実行：Driveへのアクセスを許可し、保存できるか確かめる（debug/ に保存） */
function testSave() {
  const e = { postData: { contents: JSON.stringify({
    type: 'trial', debug: true, pid: 'PTEST2345', session: 'STEST2345', songset: 'v1',
    stimulus: 'track01', is_practice: false, set_index: 1, pos_in_set: 1, trial_index: 1,
    device: 'earphone', familiar: 'no', interrupted: false, interrupt_reason: '', moved: true,
    n_stalls: 0, stall_s: 0, duration_s: 1.0, sample_hz: 10, started_at: new Date().toISOString(),
    t: [0, 0.1, 0.2], v: [0.3, 0.35, 0.4],
  }) } };
  Logger.log(doPost(e).getContent());
}

/** 曲ごとの件数を表示 */
function showCounts() { Logger.log(JSON.stringify(getCounts_(), null, 2)); }

/** 本番前に件数をリセット（動作確認のデータを数えないように） */
function resetCounts() { PropertiesService.getScriptProperties().deleteProperty('counts'); }
