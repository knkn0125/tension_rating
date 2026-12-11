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
    // { id: 'track06', file: 'audio/track06.mp3' },
  ],

  // ---- 使用楽曲のクレジット（CC BY）：終了画面に表示 ----
  // 練習・音量調節用の曲もCC BYなら載せる
  CREDITS: [
    {
      title: '曲名', artist: '作者名', url: 'https://example.com/',
      license: 'CC BY 4.0', license_url: 'https://creativecommons.org/licenses/by/4.0/',
      changes: '一部を切り出し、音量を調整',
    },
  ],
};

      changes: '一部を切り出し、音量を調整',
    },
  ],
};
