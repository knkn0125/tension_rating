/* =========================================================
 * 設定 ── 実験のパラメータはここに集める
 * ========================================================= */
window.CONFIG = {
  // ---- 表示する研究者情報（★要編集） ----
  RESEARCHER: {
    affiliation: '法政大学 情報科学部 音・言語メディア研究室',
    name: '加藤 乃愛',
    contact: 'noe.kato.4i@stu.hosei.ac.jp',
  },

  // ---- データ送信先：GASのWebアプリURL（★要編集） ----
  // 空のままだと送信せず、コンソールに出力するだけ（動作確認用）
  GAS_URL: 'https://script.google.com/macros/s/AKfycbye2rNlYHXr7DAvMWKiYBETgiUvEh2PJzpJQ3d4_4ArtUO0-l3ueyFUGlDxSDmqYdwZ2w/exec',

  // 曲リストのバージョン。曲を追加・削除したら v2, v3… と上げる
  SONGSET: 'v1',

  // ---- 実験の構成 ----
  SET_SIZE: 5,        // 1セットの曲数
  MAX_SETS: 6,        // 1回の訪問で続けられる最大セット数
  SAMPLE_HZ: 10,      // スライダー値の記録頻度（Hz）

  // ---- スライダー（PsychoPy版と同じ） ----
  INITIAL_VALUE: 0.30,  // 各曲の開始位置（幅の30%）
  MAX_MARKER: 0.70,     // 最大緊張マーカー（幅の70%）
  N_SEGMENTS: 10,       // 目盛り：10等分

  // ---- 音声ファイル ----
  VOLUME_FILE: 'audio/volume.mp3',     // 音量調節用（15秒程度）
  PRACTICE_FILE: 'audio/practice.mp3', // 練習用（30秒程度）

  // 本番曲。id は一度振ったら変えない・詰めない（削除しても番号を再利用しない）
  // ファイル名は曲名がわからないように中立的に
  SONGS: [
    { id: 'track01', file: 'audio/track01.mp3' },
    { id: 'track02', file: 'audio/track02.mp3' },
    { id: 'track03', file: 'audio/track03.mp3' },
    { id: 'track04', file: 'audio/track04.mp3' },
    { id: 'track05', file: 'audio/track05.mp3' },
    { id: 'track06', file: 'audio/track06.mp3' },
    { id: 'track07', file: 'audio/track07.mp3' },
    { id: 'track08', file: 'audio/track08.mp3' },
    { id: 'track09', file: 'audio/track09.mp3' },
    { id: 'track10', file: 'audio/track10.mp3' },
    { id: 'track11', file: 'audio/track11.mp3' },
    // 追加するときは track12, track13 … と続け、SONGSET を上げる
  ],
  // ---- 使用楽曲のクレジット（CC BY）：終了画面に表示 ----
  // 練習・音量調節用の曲もCC BYなら載せる
  CREDITS: [
    {"title": "Again, Once Again", "artist": "fluffy", "url": "https://dig.ccmixter.org/files/fluffy/53739", "license": "CC BY 3.0", "license_url": "https://creativecommons.org/licenses/by/3.0/", "changes": "1:30〜2:30を切り出し、音量を調整、フェードを付加"},
    {"title": "Lo squalo", "artist": "AleXZavesa", "url": "https://openverse.org/audio/e6e5e10e-2dcd-4eaa-b00a-d85979cdcd4b", "license": "CC BY 3.0", "license_url": "https://creativecommons.org/licenses/by/3.0/", "changes": "2:45〜3:45を切り出し、音量を調整、フェードを付加"},
    {"title": "EDM party (Lite Mix)", "artist": "ISItheDreaMakeR", "url": "https://openverse.org/audio/0a097d8c-dc62-4ebb-b30c-5b870d82ff95", "license": "CC BY-NC-SA 3.0", "license_url": "https://creativecommons.org/licenses/by-nc-sa/3.0/", "changes": "0:20〜1:20を切り出し、音量を調整、フェードを付加。この切り出し音源も同じライセンスで提供"},
    {"title": "AquaBot (EDM Trance Progressive)", "artist": "AlexZavesa", "url": "https://openverse.org/audio/d812a4cb-3c5b-4d65-8402-053455c84e45", "license": "CC BY-SA 3.0", "license_url": "https://creativecommons.org/licenses/by-sa/3.0/", "changes": "1:00〜2:25を切り出し、音量を調整、フェードを付加。この切り出し音源も同じライセンスで提供"},
    {"title": "Raven (EDM Trance Progressive)", "artist": "AleXZavesa", "url": "https://openverse.org/audio/849475de-97ff-421b-9dd7-3adf5f8a9ccc", "license": "CC BY 3.0", "license_url": "https://creativecommons.org/licenses/by/3.0/", "changes": "1:30〜2:15を切り出し、音量を調整、フェードを付加"},
    {"title": "Inheritance", "artist": "Calling Sister Midnight", "url": "https://dig.ccmixter.org/files/romancito/70174", "license": "CC BY-NC 4.0", "license_url": "https://creativecommons.org/licenses/by-nc/4.0/", "changes": "1:40〜2:40を切り出し、音量を調整、フェードを付加"},
    {"title": "THR33 Oh THR33 (TeeBee Mix)", "artist": "Kraftamt", "url": "https://dig.ccmixter.org/files/Karstenholymoly/71246", "license": "CC BY-NC 4.0", "license_url": "https://creativecommons.org/licenses/by-nc/4.0/", "changes": "1:33〜2:53を切り出し、音量を調整、フェードを付加"},
    {"title": "Action Sport Dubstep (Original)", "artist": "Vicate", "url": "https://openverse.org/audio/3dde2e7d-1ba8-4024-9843-f0b58589c4e1", "license": "CC BY-NC 3.0", "license_url": "https://creativecommons.org/licenses/by-nc/3.0/", "changes": "0:15〜1:15を切り出し、音量を調整、フェードを付加"},
    {"title": "Action Sports Dubstep 3", "artist": "Vicate", "url": "https://openverse.org/audio/93a59ba0-b2a2-4c3a-8f76-809fe38c93bc", "license": "CC BY-NC-SA 3.0", "license_url": "https://creativecommons.org/licenses/by-nc-sa/3.0/", "changes": "0:30〜1:30を切り出し、音量を調整、フェードを付加。この切り出し音源も同じライセンスで提供"},
    {"title": "Old Mexico (Dubstep)", "artist": "Capashen", "url": "https://openverse.org/audio/4c2f44f1-a04a-4c97-9b4f-51e015dbbbbe", "license": "CC BY-NC-SA 3.0", "license_url": "https://creativecommons.org/licenses/by-nc-sa/3.0/", "changes": "0:20〜1:40を切り出し、音量を調整、フェードを付加。この切り出し音源も同じライセンスで提供"},
    {"title": "Big Room House", "artist": "Eddie Mcgilvray", "url": "https://openverse.org/audio/567d3efa-7f0c-4e2d-be68-a9b96df11f94", "license": "CC BY-SA 3.0", "license_url": "https://creativecommons.org/licenses/by-sa/3.0/", "changes": "0:20〜1:20を切り出し、音量を調整、フェードを付加。この切り出し音源も同じライセンスで提供"},
    {"title": "Progressive House Track Music", "artist": "Vannipat", "url": "https://openverse.org/audio/087fd2b3-27d5-4b82-be35-aa30f145e903", "license": "CC0 1.0", "license_url": "https://creativecommons.org/publicdomain/zero/1.0/", "changes": "0:00〜1:00（音量調節用はその一部15秒）を切り出し、音量を調整、フェードを付加"},
  ],
};

      changes: '一部を切り出し、音量を調整',
    },
  ],
};
