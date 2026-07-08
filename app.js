import * as THREE from 'three';

// モバイル端末でのデバッグ用にグローバルエラーハンドラーを設置
window.onerror = function(message, source, lineno, colno, error) {
  alert("アプリ起動エラーが発生しました:\n" + message + "\n\nファイル: " + source + "\n行: " + lineno);
  return false;
};

// -------------------------------------------------------------
// アプリケーションの状態管理
// -------------------------------------------------------------
const state = {
  // 観測地 (デフォルト: 東京)
  latitude: 35.6895,
  longitude: 139.6917,
  hasSensor: false,
  isSensorActive: false,
  deviceOrientation: { alpha: 0, beta: 0, gamma: 0 },
  screenOrientation: 0,
  // ドラッグ操作用（PCおよびセンサーなしスマホのフォールバック）
  drag: {
    isDragging: false,
    lon: 0,      // 経度（左右回転）
    lat: 0,      // 緯度（上下回転）
    targetLon: 0,
    targetLat: 0,
    startX: 0,
    startY: 0,
    startLon: 0,
    startLat: 0
  },
  lockedTarget: null,
  currentDate: new Date()
};

// -------------------------------------------------------------
// 天体データ定義 (恒星・惑星・太陽・月)
// -------------------------------------------------------------

// 星座を構成する主要な恒星データ (赤経 RA は「時:h」から「度:deg (1h = 15deg)」に変換、赤緯 Dec は度)
// 星座線を描画するために、星座ごとにグループ化して管理します
const constellationData = {
  orion: {
    name: 'オリオン座',
    stars: [
      { name: 'ベテルギウス', ra: 5.92, dec: 7.41, mag: 0.42, color: 0xffaa66, desc: '冬の大三角を構成する赤色超巨星。まもなく超新星爆発を起こすのではないかと注目されています。' }, // 0
      { name: 'リゲル', ra: 5.25, dec: -8.20, mag: 0.12, color: 0x88ccff, desc: 'オリオン座の足元で青白く輝く超巨星。太陽の数万倍ものエネルギーで輝いています。' }, // 1
      { name: 'ベラトリックス', ra: 5.42, dec: 6.35, mag: 1.64, color: 0xaaccff, desc: 'オリオン座の左肩に位置する青色巨星。別名「女戦士の星」。' }, // 2
      { name: 'サイフ', ra: 5.79, dec: -9.67, mag: 2.06, color: 0xaaccff, desc: 'オリオン座の右足にあたる二等星。非常に高温の青色超巨星です。' }, // 3
      { name: 'アルニタク', ra: 5.68, dec: -1.94, mag: 1.74, color: 0xaaccff, desc: 'オリオン座の「三つ星」の東端（左側）にある青色超巨星。' }, // 4
      { name: 'アルニラム', ra: 5.60, dec: -1.20, mag: 1.69, color: 0xaaccff, desc: 'オリオン座の「三つ星」の中央に位置する青色超巨星。' }, // 5
      { name: 'ミンタカ', ra: 5.53, dec: -0.30, mag: 2.25, color: 0xaaccff, desc: 'オリオン座の「三つ星」の西端（右側）にある星。天の赤道に非常に近い位置にあります。' }  // 6
    ],
    connections: [
      [0, 2], [2, 6], [6, 1], [1, 3], [3, 0], // 体の輪郭
      [4, 5], [5, 6] // 三つ星
    ]
  },
  ursaMajor: {
    name: 'おおぐま座 (北斗七星)',
    stars: [
      { name: 'ドゥーベ', ra: 11.06, dec: 61.75, mag: 1.79, color: 0xffddaa, desc: '北斗七星のひしゃくの先端の星。メラクと結んだ線をのばすと北極星が見つかります。' }, // 0
      { name: 'メラク', ra: 11.03, dec: 56.38, mag: 2.34, color: 0xffffff, desc: '北斗七星のひしゃくの先端下側の星。北極星を指し示す指極星の一つ。' }, // 1
      { name: 'フェクダ', ra: 11.89, dec: 53.69, mag: 2.41, color: 0xffffff, desc: '北斗七星のひしゃくの底の星。' }, // 2
      { name: 'メグレズ', ra: 12.25, dec: 57.03, mag: 3.32, color: 0xffffff, desc: '北斗七星のひしゃくの柄の付け根にある、一番暗い星。' }, // 3
      { name: 'アリオト', ra: 12.90, dec: 55.96, mag: 1.76, color: 0xffffff, desc: '北斗七星の柄の最初（ひしゃく側）の星。おおぐま座で最も明るい星です。' }, // 4
      { name: 'ミザール', ra: 13.40, dec: 54.92, mag: 2.23, color: 0xffffff, desc: '北斗七星の柄のカーブにある星。すぐ隣にアルコルという暗い星があり、肉眼二重星として有名です。' }, // 5
      { name: 'アルカイド', ra: 13.79, dec: 49.31, mag: 1.85, color: 0xaaccff, desc: '北斗七星のひしゃくの柄の先端にある星。おおぐま座の尻尾の先端にあたります。' }  // 6
    ],
    connections: [
      [0, 1], [1, 2], [2, 3], [3, 0], // ひしゃくの器
      [3, 4], [4, 5], [5, 6] // ひしゃくの柄
    ]
  },
  cassiopeia: {
    name: 'カシオペヤ座',
    stars: [
      { name: 'カフ', ra: 0.15, dec: 59.15, mag: 2.28, color: 0xffffff, desc: 'カシオペヤ座のW字の右端（または左端）の星。' }, // 0
      { name: 'シェダル', ra: 0.68, dec: 56.54, mag: 2.24, color: 0xffccaa, desc: 'カシオペヤ座で最も明るいオレンジ色の二等星です。' }, // 1
      { name: 'ツィー', ra: 0.95, dec: 60.72, mag: 2.15, color: 0xaaccff, desc: 'W字の中央に位置する星。ガスを放出する変光星です。' }, // 2
      { name: 'ルクバー', ra: 1.43, dec: 60.23, mag: 2.66, color: 0xffffff, desc: 'W字の左から二番目の星。アラビア語で「膝」を意味します。' }, // 3
      { name: 'セギン', ra: 1.90, dec: 63.67, mag: 3.35, color: 0xaaccff, desc: 'W字の左端（または右端）の星。' }  // 4
    ],
    connections: [
      [0, 1], [1, 2], [2, 3], [3, 4] // W字の接続
    ]
  },
  cygnus: {
    name: 'はくちょう座',
    stars: [
      { name: 'デネブ', ra: 20.69, dec: 45.28, mag: 1.25, color: 0xffffff, desc: '夏の大三角を形作る一等星。非常に大きく、太陽の数万倍の光度を持つ白鳥の尾の星です。' }, // 0
      { name: 'サドル', ra: 20.37, dec: 40.26, mag: 2.23, color: 0xffddaa, desc: 'はくちょう座の胸の部分、十字架の交点にあたる二等星です。' }, // 1
      { name: 'ギェナー', ra: 20.77, dec: 33.97, mag: 2.48, color: 0xffffff, desc: 'はくちょう座の右の翼にあたる星。' }, // 2
      { name: 'ファワリス', ra: 19.60, dec: 45.13, mag: 2.87, color: 0xffffff, desc: 'はくちょう座の左の翼にあたる星。' }, // 3
      { name: 'アルビレオ', ra: 19.51, dec: 27.96, mag: 3.05, color: 0xffcc77, desc: '白鳥の頭部にあたる三等星。望遠鏡で見るとサファイアとトパーズのように美しい青と黄色の二重星です。' }  // 4
    ],
    connections: [
      [0, 1], [1, 4], // 胴体（縦の線）
      [1, 2], [1, 3]  // 翼（横の線）
    ]
  },
  lyra: {
    name: 'こと座',
    stars: [
      { name: 'ベガ', ra: 18.62, dec: 38.78, mag: 0.03, color: 0xd0e8ff, desc: '夏の大三角を構成する非常に明るい星で、七夕の「織姫（織女星）」です。青白く輝きます。' }, // 0
      { name: 'シェリアク', ra: 18.83, dec: 33.36, mag: 3.45, color: 0xffffff, desc: 'こと座の平行四辺形を作る星の一つ。食変光星として有名です。' }, // 1
      { name: 'スラファト', ra: 18.98, dec: 32.68, mag: 3.24, color: 0xaaccff, desc: 'こと座の平行四辺形の南東の角にある星。' }, // 2
      { name: 'こと座デルタ星', ra: 18.90, dec: 36.96, mag: 4.30, color: 0xff8888, desc: 'こと座の平行四辺形の北東にある星。赤色の美しい二重星です。' }, // 3
      { name: 'こと座ゼータ星', ra: 18.75, dec: 37.60, mag: 4.34, color: 0xffffff, desc: 'ベガのすぐ隣に位置し、平行四辺形に繋がる星。' }  // 4
    ],
    connections: [
      [0, 4], [4, 3], [3, 1], [1, 2], [2, 4] // ベガから平行四辺形への接続
    ]
  },
  aquila: {
    name: 'わし座',
    stars: [
      { name: 'アルタイル', ra: 19.85, dec: 8.87, mag: 0.76, color: 0xffffff, desc: '夏の大三角の一つで、七夕の「彦星（牽牛星）」です。非常に高速で自転しています。' }, // 0
      { name: 'タラゼド', ra: 19.77, dec: 10.61, mag: 2.72, color: 0xffccaa, desc: 'アルタイルのすぐ北側で寄り添うように輝くオレンジ色の二等星です。' }, // 1
      { name: 'アルシャイン', ra: 19.92, dec: 6.40, mag: 3.71, color: 0xffffff, desc: 'アルタイルのすぐ南側に位置する三等星。' }, // 2
      { name: 'わし座デルタ星', ra: 19.42, dec: 3.11, mag: 3.36, color: 0xffffff, desc: 'わしの胴体・右翼の付け根付近にある星。' }  // 3
    ],
    connections: [
      [1, 0], [0, 2], [0, 3] // アルタイルを中心に一直線に並ぶ星と胴体の接続
    ]
  },
  scorpius: {
    name: 'さそり座',
    stars: [
      { name: 'アンタレス', ra: 16.49, dec: -26.43, mag: 1.06, color: 0xff8844, desc: 'さそりの心臓にあたる赤色超巨星。火星のライバル（対抗者）という意味を持ちます。' }, // 0
      { name: 'アクラブ', ra: 16.09, dec: -19.80, mag: 2.56, color: 0xaaccff, desc: 'さそり座のはさみの部分にある二等星。多重連星です。' }, // 1
      { name: 'ジュバ', ra: 16.01, dec: -22.62, mag: 2.29, color: 0xaaccff, desc: 'さそりの額にあたる星。周期的に急激に増光することで知られます。' }, // 2
      { name: 'グラフィアス', ra: 15.98, dec: -26.11, mag: 3.86, color: 0xaaccff, desc: 'さそりの南側のハサミに近い星。' }, // 3
      { name: 'さそり座イプシロン星', ra: 16.84, dec: -34.29, mag: 2.29, color: 0xffccaa, desc: 'アンタレスから尾の方へ下りた最初の星。' }, // 4
      { name: 'シャウラ', ra: 17.56, dec: -37.10, mag: 1.62, color: 0xaaccff, desc: 'さそりの毒針の先で鋭く輝く二等星。ギリシャ神話では天の川の水を吸う針とされます。' }  // 5
    ],
    connections: [
      [1, 2], [2, 3], [2, 0], // ハサミと心臓
      [0, 4], [4, 5] // 体から毒針
    ]
  },
  leo: {
    name: 'しし座',
    stars: [
      { name: 'レグルス', ra: 10.14, dec: 11.97, mag: 1.35, color: 0xd0e8ff, desc: 'しし座の心臓に位置する一等星。黄道のすぐそばにあり、しし座で最も明るい星です。' }, // 0
      { name: 'デネボラ', ra: 11.82, dec: 14.57, mag: 2.14, color: 0xffffff, desc: 'ライオンの尻尾にある二等星。春の大三角の一つ。' }, // 1
      { name: 'アルギエバ', ra: 10.33, dec: 19.84, mag: 2.01, color: 0xffccaa, desc: 'ライオンの首（たてがみ）にある星。非常に美しい二重星です。' }, // 2
      { name: 'ゾスマ', ra: 11.23, dec: 20.52, mag: 2.56, color: 0xffffff, desc: 'ライオンの腰にあたる二等星です。' }  // 3
    ],
    connections: [
      [0, 2], [2, 3], [3, 1], [3, 0] // 獅子の胴体の四辺形
    ]
  },
  pegasus: {
    name: 'ペガスス座 (秋の四辺形)',
    stars: [
      { name: 'マルカブ', ra: 23.08, dec: 15.20, mag: 2.49, color: 0xffffff, desc: 'ペガススの四辺形の南西（右下）の星。鞍を意味します。' }, // 0
      { name: 'シェアト', ra: 23.06, dec: 28.08, mag: 2.44, color: 0xffaa77, desc: 'ペガススの四辺形の北西（右上）の星。巨星でオレンジ色の光です。' }, // 1
      { name: 'アルゲニブ', ra: 0.22, dec: 15.18, mag: 2.83, color: 0xaaccff, desc: 'ペガススの四辺形の南東（左下）の星。翼を意味します。' }, // 2
      { name: 'アルフェラッツ', ra: 0.14, dec: 29.09, mag: 2.07, color: 0xaaccff, desc: 'ペガススの四辺形の北東（左上）の星。実はアンドロメダ座の頭の星でもあります。' }  // 3
    ],
    connections: [
      [0, 1], [1, 3], [3, 2], [2, 0] // 秋の四辺形の接続
    ]
  },
  taurus: {
    name: 'おうし座',
    stars: [
      { name: 'アルデバラン', ra: 4.60, dec: 16.51, mag: 0.85, color: 0xffbb66, desc: 'おうし座の一等星。ヒアデス星団に重なる赤い巨星で、オリオン座から見つけやすい星です。' }, // 0
      { name: 'エルナト', ra: 5.43, dec: 28.60, mag: 1.65, color: 0xaaccff, desc: '牡牛の角の先にある二等星。ぎょしゃ座の五角形の一部でもあります。' }, // 1
      { name: 'おうし座ゼータ星', ra: 5.63, dec: 21.14, mag: 2.97, color: 0xaaccff, desc: '牡牛のもう一方の角の先にある星。' }, // 2
      { name: 'アルシオーネ (昴の主星)', ra: 3.78, dec: 24.10, mag: 2.85, color: 0x99ccff, desc: '日本で「すばる」として愛されるプレアデス星団（M45）で最も明るい星です。' }  // 3
    ],
    connections: [
      [0, 1], [0, 2] // 牡牛の角のライン
    ]
  }
};

// -------------------------------------------------------------
// UI要素の取得
// -------------------------------------------------------------
const canvas = document.getElementById('webgl-canvas');
const welcomeOverlay = document.getElementById('welcome-overlay');
const startBtn = document.getElementById('start-btn');
const hud = document.getElementById('hud');
const compassDirection = document.getElementById('compass-direction');
const compassDegrees = document.getElementById('compass-degrees');
const altitudeValue = document.getElementById('altitude-value');
const targetName = document.getElementById('target-name');
const targetDetails = document.getElementById('target-details');
const controlMode = document.getElementById('control-mode');
const reticle = document.querySelector('.reticle');
const httpsWarning = document.getElementById('https-warning');

// -------------------------------------------------------------
// 天文学位置計算用エンジン
// -------------------------------------------------------------

// 1. ユリウス日の計算 (J2000からの経過日数 d)
function getDaysSinceJ2000(date) {
  const ms = date.getTime();
  const julianDate = (ms / 86400000) + 2440587.5;
  return julianDate - 2451545.0;
}

// 2. 地方恒星時 (LST: Local Sidereal Time) の計算 (度単位: 0〜360)
function getLocalSiderealTime(d, longitude) {
  // グリニッジ平均恒星時 (GMST) の近似式 (度数法)
  let gmst = 280.46061837 + 360.98564736629 * d;
  gmst = gmst % 360;
  if (gmst < 0) gmst += 360;

  // 地方恒星時 LST = GMST + 経度
  let lst = gmst + longitude;
  lst = lst % 360;
  if (lst < 0) lst += 360;
  return lst;
}

// 3. 赤道座標 (RA/Dec) から地平座標 (Alt/Az) への変換
// 入力: ra(時:0-24 または 度:0-360), dec(度), lat(緯度:度), lst(恒星時:度)
// 出力: { altitude, azimuth } (度数)
function raDecToAltAz(ra, dec, lat, lst) {
  // raが時の単位 (0〜24) で与えられている場合は度数 (0〜360) に変換
  const raDeg = ra <= 24 ? ra * 15 : ra;

  const raRad = THREE.MathUtils.degToRad(raDeg);
  const decRad = THREE.MathUtils.degToRad(dec);
  const latRad = THREE.MathUtils.degToRad(lat);
  const lstRad = THREE.MathUtils.degToRad(lst);

  // 時角 (Hour Angle: HA) = LST - RA
  let haRad = lstRad - raRad;

  // 高度 (Altitude) の計算
  const sinAlt = Math.sin(decRad) * Math.sin(latRad) + Math.cos(decRad) * Math.cos(latRad) * Math.cos(haRad);
  const altRad = Math.asin(Math.max(-1.0, Math.min(1.0, sinAlt))); // 境界値クランプ

  // 方位角 (Azimuth) の計算 (北が0, 東が90)
  // 天文学の標準的な変換式（北基準・時計回り）
  const y = -Math.sin(haRad);
  const x = Math.tan(decRad) * Math.cos(latRad) - Math.sin(latRad) * Math.cos(haRad);
  
  let azRad = Math.atan2(y, x);
  let azDeg = THREE.MathUtils.radToDeg(azRad);
  
  // 0〜360度の範囲に補正
  if (azDeg < 0) azDeg += 360;

  return {
    altitude: THREE.MathUtils.radToDeg(altRad),
    azimuth: azDeg
  };
}

// 4. 太陽の位置計算 (赤経・赤緯)
function getSunPosition(d) {
  let g = 357.529 + 0.9856003 * d; // 平均近点角
  let q = 280.459 + 0.9856474 * d; // 平均黄経
  g = g % 360;
  q = q % 360;
  
  const gRad = THREE.MathUtils.degToRad(g);
  let L = q + 1.915 * Math.sin(gRad) + 0.020 * Math.sin(2 * gRad); // 軌道上の黄経
  L = L % 360;
  
  const LRad = THREE.MathUtils.degToRad(L);
  const e = 23.439 - 0.0000004 * d; // 黄道傾斜角
  const eRad = THREE.MathUtils.degToRad(e);

  const raRad = Math.atan2(Math.cos(eRad) * Math.sin(LRad), Math.cos(LRad));
  const decRad = Math.asin(Math.sin(eRad) * Math.sin(LRad));

  let raDeg = THREE.MathUtils.radToDeg(raRad);
  if (raDeg < 0) raDeg += 360;

  return { ra: raDeg, dec: THREE.MathUtils.radToDeg(decRad) };
}

// 5. 月の位置計算 (赤経・赤緯、および満ち欠け角度)
function getMoonPosition(d) {
  // 平均軌道要素の近似
  let L = (218.316 + 13.176396 * d) % 360; // 平均黄経
  let M = (134.963 + 13.064993 * d) % 360; // 平均近点角
  let F = (93.272 + 13.229350 * d) % 360;  // 昇交点黄経
  let D = (297.850 + 12.190749 * d) % 360;  // 太陽との平均離角

  const MRad = THREE.MathUtils.degToRad(M);
  const FRad = THREE.MathUtils.degToRad(F);
  const DRad = THREE.MathUtils.degToRad(D);

  // 黄経・黄緯の概算
  let lambda = L + 6.289 * Math.sin(MRad) - 1.274 * Math.sin(MRad - 2 * DRad) + 0.658 * Math.sin(2 * DRad);
  let beta = 5.128 * Math.sin(FRad) + 0.280 * Math.sin(MRad + FRad);

  lambda = THREE.MathUtils.degToRad(lambda);
  beta = THREE.MathUtils.degToRad(beta);
  
  const epsilon = THREE.MathUtils.degToRad(23.439); // 黄道傾斜角

  const x = Math.cos(beta) * Math.cos(lambda);
  const y = Math.cos(epsilon) * Math.cos(beta) * Math.sin(lambda) - Math.sin(epsilon) * Math.sin(beta);
  const z = Math.sin(epsilon) * Math.cos(beta) * Math.sin(lambda) + Math.cos(epsilon) * Math.sin(beta);

  const raRad = Math.atan2(y, x);
  const decRad = Math.asin(z);

  let raDeg = THREE.MathUtils.radToDeg(raRad);
  if (raDeg < 0) raDeg += 360;

  // 満ち欠けの割合（簡易版: 太陽との離角Dから算出。0:新月, 0.5:上弦/下弦, 1:満月）
  const phase = 0.5 * (1 - Math.cos(DRad));

  return { ra: raDeg, dec: THREE.MathUtils.radToDeg(decRad), phase: phase };
}

// 6. 太陽系の主要惑星の位置計算 (赤経・赤緯)
// 各惑星の公転軌道（ケプラー要素）から地心座標を割り出します
const planetOrbitElements = {
  mercury: { a: 0.3871, e: 0.2056, i: 7.005, L: 252.25, w: 77.46, P: 87.97 },
  venus:   { a: 0.7233, e: 0.0068, i: 3.395, L: 181.98, w: 131.56, P: 224.70 },
  earth:   { a: 1.0000, e: 0.0167, i: 0.000, L: 100.46, w: 102.94, P: 365.25 }, // 地球（引き算用）
  mars:    { a: 1.5237, e: 0.0934, i: 1.850, L: 355.45, w: 336.06, P: 686.98 },
  jupiter: { a: 5.2028, e: 0.0484, i: 1.303, L: 34.35,  w: 14.33,  P: 4332.59 },
  saturn:  { a: 9.5388, e: 0.0541, i: 2.489, L: 50.08,  w: 92.85,  P: 10759.22 }
};

function getPlanetPosition(planetName, d) {
  const p = planetOrbitElements[planetName];
  const e = planetOrbitElements.earth;

  // 1. 各々の太陽を回る位置（日心極座標）を計算する
  const getHelioCoords = (el) => {
    // 経過日数から平均黄経Mを算出
    const M = (el.L + (360.0 / el.P) * d - el.w) % 360;
    const MRad = THREE.MathUtils.degToRad(M);
    
    // 真近点角vの近似 (ケプラー方程式の簡易解)
    const v = M + 2 * el.e * Math.sin(MRad) * 57.29578;
    const vRad = THREE.MathUtils.degToRad(v);
    
    // 太陽からの距離 r
    const r = el.a * (1 - el.e * el.e) / (1 + el.e * Math.cos(vRad));
    
    // 軌道面上の座標
    const u = vRad + THREE.MathUtils.degToRad(el.w);
    const i = THREE.MathUtils.degToRad(el.i);
    
    // 日心座標 (黄道座標系)
    const x = r * Math.cos(u);
    const y = r * Math.sin(u) * Math.cos(i);
    const z = r * Math.sin(u) * Math.sin(i);
    
    return { x, y, z };
  };

  // 惑星と地球の日心座標
  const hp = getHelioCoords(p);
  const he = getHelioCoords(e);

  // 2. 地心座標に変換（惑星座標 - 地球座標）
  const x = hp.x - he.x;
  const y = hp.y - he.y;
  const z = hp.z - he.z;

  // 3. 黄道傾斜角の適用（赤道座標系へ変換）
  const epsilon = THREE.MathUtils.degToRad(23.439);
  const eqX = x;
  const eqY = y * Math.cos(epsilon) - z * Math.sin(epsilon);
  const eqZ = y * Math.sin(epsilon) + z * Math.cos(epsilon);

  // 赤経・赤緯の算出
  const raRad = Math.atan2(eqY, eqX);
  const decRad = Math.asin(eqZ / Math.sqrt(eqX*eqX + eqY*eqY + eqZ*eqZ));

  let raDeg = THREE.MathUtils.radToDeg(raRad);
  if (raDeg < 0) raDeg += 360;

  return { ra: raDeg, dec: THREE.MathUtils.radToDeg(decRad) };
}

// -------------------------------------------------------------
// 3D空間への天体オブジェクトマッピング
// -------------------------------------------------------------

const celestialObjects3D = []; // レンダラーと当たり判定で使用する全3Dスプライト・メッシュ
const sceneObjectsGroup = new THREE.Group(); // 時間経過での再配置のためグループにまとめる
let starsPointsMesh = null; // 星座の星々用
let constellationLinesMesh = null; // 星座線用

// 方位・高度から、Three.js の3D空間座標 (x, y, z) への変換
// 天球の半径 R
// Three.jsの標準: 北は -z, 東は +x, 南は +z, 西は -x, 天頂は +y
function altAzToVector3(azimuthDeg, altitudeDeg, radius = 250) {
  const az = THREE.MathUtils.degToRad(azimuthDeg);
  const alt = THREE.MathUtils.degToRad(altitudeDeg);
  
  const x = radius * Math.cos(alt) * Math.sin(az);
  const y = radius * Math.sin(alt);
  const z = -radius * Math.cos(alt) * Math.cos(az);
  
  return new THREE.Vector3(x, y, z);
}

// 全天体（星・月・太陽・惑星）の3D位置を再配置する関数
function updateCelestialPositions() {
  const d = getDaysSinceJ2000(state.currentDate);
  const lst = getLocalSiderealTime(d, state.longitude);
  const lat = state.latitude;

  // 1. 各天体の高度・方位角を計算し、3Dモデルの位置を更新
  celestialObjects3D.forEach(obj => {
    let ra, dec, infoText = "";
    const ud = obj.userData;

    if (ud.type === 'star') {
      // 恒星は固定の赤経・赤緯
      ra = ud.ra;
      dec = ud.dec;
    } else if (ud.type === 'sun') {
      const sun = getSunPosition(d);
      ra = sun.ra;
      dec = sun.dec;
    } else if (ud.type === 'moon') {
      const moon = getMoonPosition(d);
      ra = moon.ra;
      dec = moon.dec;
      ud.phase = moon.phase;
      
      // 月のテクスチャ（満ち欠け）を簡易シミュレート表示
      const phaseText = Math.round(moon.phase * 100);
      ud.description = `地球から約38万km離れた唯一の自然衛星。現在の満ち欠け率: ${phaseText}%。` + 
                       (phaseText < 15 ? " 新月に近い繊細な月です。" : phaseText > 85 ? " 満月に近く、夜空を明るく照らします。" : " 半月（弓張り月）の姿をしています。");
    } else if (ud.type === 'planet') {
      const planet = getPlanetPosition(ud.planetKey, d);
      ra = planet.ra;
      dec = planet.dec;
    }

    // 地平座標 Alt/Az への変換
    const coords = raDecToAltAz(ra, dec, lat, lst);
    ud.calculatedAltitude = coords.altitude;
    ud.calculatedAzimuth = coords.azimuth;

    // 3D座標へ変換
    const pos = altAzToVector3(coords.azimuth, coords.altitude, 250);
    obj.position.copy(pos);
    ud.directionVector.copy(pos).normalize();

    // 地平線の下にある場合はスプライトを非表示または半透明にする
    if (coords.altitude < 0) {
      obj.visible = false; // 地平線の下は非表示
    } else {
      obj.visible = true;
    }
  });

  // 2. 星座線と恒星パーティクル（背景ではない、線で繋がる星々）の更新
  rebuildConstellations3D(lst, lat);
}

// 10星座の星々および星座線の3D座標を再構築する
function rebuildConstellations3D(lst, lat) {
  const sphereRadius = 245; // 恒星スプライトの内側に少し引っ込める

  // 星座線の頂点を収集
  const linePoints = [];
  const starsPositions = [];
  const starsColors = [];
  const starsSizes = [];

  Object.keys(constellationData).forEach(key => {
    const c = constellationData[key];
    
    // この星座の星の位置を計算
    const calculatedPositions = c.stars.map(star => {
      const coords = raDecToAltAz(star.ra, star.dec, lat, lst);
      const pos = altAzToVector3(coords.azimuth, coords.altitude, sphereRadius);
      return { pos, altitude: coords.altitude };
    });

    // 星座線の追加 (高度が両方とも地平線より上の場合のみ描画)
    c.connections.forEach(pair => {
      const p1 = calculatedPositions[pair[0]];
      const p2 = calculatedPositions[pair[1]];
      
      if (p1.altitude > -2 && p2.altitude > -2) { // わずかに地平線下まで許容して滑らかにする
        linePoints.push(p1.pos.clone());
        linePoints.push(p2.pos.clone());
      }
    });
  });

  // 星座線のジオメトリ更新
  if (constellationLinesMesh) {
    sceneObjectsGroup.remove(constellationLinesMesh);
  }
  
  if (linePoints.length > 0) {
    const lineGeometry = new THREE.BufferGeometry().setFromPoints(linePoints);
    const lineMaterial = new THREE.LineBasicMaterial({
      color: 0x00d8ff,
      transparent: true,
      opacity: 0.25,
      blending: THREE.AdditiveBlending
    });
    constellationLinesMesh = new THREE.LineSegments(lineGeometry, lineMaterial);
    sceneObjectsGroup.add(constellationLinesMesh);
  }
}

// -------------------------------------------------------------
// 3Dシーンと地平線の初期構築
// -------------------------------------------------------------
let scene, camera, renderer;

function initThree() {
  scene = new THREE.Scene();
  scene.add(sceneObjectsGroup); // グループをシーンへ追加

  // カメラ作成 (視野角60度)
  const aspect = window.innerWidth / window.innerHeight;
  camera = new THREE.PerspectiveCamera(60, aspect, 0.1, 1000);
  camera.position.set(0, 0, 0);

  // レンダラー作成
  renderer = new THREE.WebGLRenderer({
    canvas: document.getElementById('webgl-canvas'),
    antialias: true,
    alpha: false
  });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  // 1. 背景のランダム星（固定天球として描画）
  createStaticBackgroundStars(4000);

  // 2. 地平線（Horizon）および方位表記の追加
  createHorizonGrid();

  // 3. ロックオン用・軌道シミュレーション用の天体オブジェクト初期定義
  createInteractiveObjects();

  window.addEventListener('resize', onWindowResize);
}

// 地平線リング、地面ディスク、東西南北のテキストを追加
function createHorizonGrid() {
  const horizonColor = 0x00f0ff;
  
  // 地平線リング (高度0度)
  const ringGeo = new THREE.RingGeometry(248, 250, 64);
  const ringMat = new THREE.MeshBasicMaterial({
    color: horizonColor,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.4,
    blending: THREE.AdditiveBlending
  });
  const horizonRing = new THREE.Mesh(ringGeo, ringMat);
  horizonRing.rotation.x = Math.PI / 2; // 地平に倒す
  scene.add(horizonRing);

  // 半透明の地面（下半球を少し遮るための半透明シリンダー）
  const groundGeo = new THREE.CylinderGeometry(250, 250, 10, 64);
  const groundMat = new THREE.MeshBasicMaterial({
    color: 0x040614,
    transparent: true,
    opacity: 0.75,
    side: THREE.DoubleSide
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.position.y = -5.1; // 地平線よりわずかに下
  scene.add(ground);

  // 地面のワイヤーフレームグリッド（同心円状のグリッド）
  const gridHelper = new THREE.GridHelper(500, 24, 0x00f0ff, 0x004466);
  gridHelper.position.y = -5.0;
  gridHelper.material.transparent = true;
  gridHelper.material.opacity = 0.15;
  scene.add(gridHelper);

  // 方位テキスト (N, E, S, W) を地平線上に配置
  const directions = [
    { text: 'N (北)', azimuth: 0 },
    { text: 'E (東)', azimuth: 90 },
    { text: 'S (南)', azimuth: 180 },
    { text: 'W (西)', azimuth: 270 }
  ];

  directions.forEach(dir => {
    const canvasText = document.createElement('canvas');
    canvasText.width = 128;
    canvasText.height = 64;
    const ctx = canvasText.getContext('2d');
    
    // ネオン風の文字描画
    ctx.font = 'bold 32px Orbitron, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = '#00f0ff';
    ctx.shadowBlur = 10;
    ctx.fillText(dir.text, 64, 32);

    const texture = new THREE.CanvasTexture(canvasText);
    const spriteMat = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      blending: THREE.AdditiveBlending
    });
    
    const sprite = new THREE.Sprite(spriteMat);
    sprite.scale.set(30, 15, 1);
    
    // 地平線上（高度0度）の東西南北に配置
    const pos = altAzToVector3(dir.azimuth, 2, 240); // わずかに地平線より上に浮かせる
    sprite.position.copy(pos);
    scene.add(sprite);
  });
}

// 動かない背景の無数の微細な星（プラネタリウムのバックグラウンド）
function createStaticBackgroundStars(count) {
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);

  const sphereRadius = 290;

  for (let i = 0; i < count; i++) {
    const u = Math.random();
    const v = Math.random();
    const theta = u * 2.0 * Math.PI;
    const phi = Math.acos(2.0 * v - 1.0);

    // 地平線より上（phi < Math.PI / 2）をメインにしつつ全天に散らす
    positions[i * 3] = sphereRadius * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = sphereRadius * Math.cos(phi);
    positions[i * 3 + 2] = sphereRadius * Math.sin(phi) * Math.sin(theta);

    // 色
    const r = Math.random();
    if (r < 0.7) {
      colors[i * 3] = 0.8; colors[i * 3 + 1] = 0.8; colors[i * 3 + 2] = 0.9; // 白
    } else if (r < 0.9) {
      colors[i * 3] = 0.6; colors[i * 3 + 1] = 0.7; colors[i * 3 + 2] = 1.0; // 青白い
    } else {
      colors[i * 3] = 0.9; colors[i * 3 + 1] = 0.7; colors[i * 3 + 2] = 0.5; // オレンジ
    }

    sizes[i] = Math.random() * 0.8 + 0.2;
  }

  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const canvasStar = document.createElement('canvas');
  canvasStar.width = 16;
  canvasStar.height = 16;
  const ctx = canvasStar.getContext('2d');
  const grad = ctx.createRadialGradient(8, 8, 0, 8, 8, 8);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 16, 16);

  const texture = new THREE.CanvasTexture(canvasStar);
  const material = new THREE.PointsMaterial({
    size: 1.5,
    vertexColors: true,
    map: texture,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });

  const starPoints = new THREE.Points(geometry, material);
  scene.add(starPoints);
}

// ユーザーがタップ・照準を合わせることができる個別天体の初期登録
function createInteractiveObjects() {
  const getGlowTexture = (colorHex) => {
    const canvasBody = document.createElement('canvas');
    canvasBody.width = 64;
    canvasBody.height = 64;
    const ctx = canvasBody.getContext('2d');
    const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 30);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.2, colorHex);
    grad.addColorStop(0.6, colorHex + '33');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(canvasBody);
  };

  // 1. 太陽の登録
  const sunTexture = getGlowTexture('#ffaa00');
  const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunTexture, transparent: true, blending: THREE.AdditiveBlending }));
  sunSprite.scale.set(30, 30, 1);
  sunSprite.userData = {
    type: 'sun',
    name: '太陽 (Sun)',
    constellation: '黄道十二星座',
    description: '太陽系の中心にある唯一の恒星。地球に光と温もりを供給する、すべての生命の源です。',
    directionVector: new THREE.Vector3()
  };
  sceneObjectsGroup.add(sunSprite);
  celestialObjects3D.push(sunSprite);

  // 2. 月の登録
  const moonTexture = getGlowTexture('#ffffcc');
  const moonSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTexture, transparent: true, blending: THREE.AdditiveBlending }));
  moonSprite.scale.set(22, 22, 1);
  moonSprite.userData = {
    type: 'moon',
    name: '月 (Moon)',
    constellation: '天球',
    description: '地球の衛星。満ち欠けによって夜空の表情を大きく変化させます。',
    phase: 0.5,
    directionVector: new THREE.Vector3()
  };
  sceneObjectsGroup.add(moonSprite);
  celestialObjects3D.push(moonSprite);

  // 3. 惑星の登録
  const planets = [
    { key: 'mercury', name: '水星 (Mercury)', color: '#888888', scale: 12, desc: '太陽に最も近い一番小さな惑星。大気がほとんどなく、昼夜の温度差が極めて激しい惑星です。' },
    { key: 'venus',   name: '金星 (Venus)',   color: '#ffdd88', scale: 18, desc: '地球の姉妹星と呼ばれる惑星。二酸化炭素の分厚い大気による温室効果で、全天で最も明るく輝きます（宵の明星・明けの明星）。' },
    { key: 'mars',    name: '火星 (Mars)',    color: '#ff6644', scale: 14, desc: '表面の酸化鉄（錆）により赤く見える惑星。かつて水が存在した痕跡があり、移住計画の対象として盛んに研究されています。' },
    { key: 'jupiter', name: '木星 (Jupiter)', color: '#eeccaa', scale: 22, desc: '太陽系最大のガス巨大惑星。トレードマークの大赤斑（巨大な渦）があり、数十もの衛星を従えています。' },
    { key: 'saturn',  name: '土星 (Saturn)',  color: '#eedeaa', scale: 18, desc: '氷やチリでできた美しく巨大な「環（リング）」を持つガス惑星。密度が非常に低く、水に浮くほど軽い惑星です。' }
  ];

  planets.forEach(p => {
    const tex = getGlowTexture(p.color);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending }));
    sprite.scale.set(p.scale, p.scale, 1);
    sprite.userData = {
      type: 'planet',
      planetKey: p.key,
      name: p.name,
      constellation: '黄道',
      description: p.desc,
      directionVector: new THREE.Vector3()
    };
    sceneObjectsGroup.add(sprite);
    celestialObjects3D.push(sprite);
  });

  // 4. 星座を構成する主要な恒星（一等星・二等星など）を個別のターゲットとして登録
  Object.keys(constellationData).forEach(key => {
    const c = constellationData[key];
    c.stars.forEach(star => {
      const tex = getGlowTexture('#' + star.color.toString(16).padStart(6, '0'));
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending }));
      
      // 明るさ(等級)に基づいてサイズを変化させる (等級が小さいほど明るい)
      // mag 0.0 -> size 14, mag 3.0 -> size 7
      const size = Math.max(6, 16 - star.mag * 3.0);
      sprite.scale.set(size, size, 1);
      
      sprite.userData = {
        type: 'star',
        name: star.name,
        constellation: c.name,
        description: star.desc,
        ra: star.ra,
        dec: star.dec,
        directionVector: new THREE.Vector3()
      };
      sceneObjectsGroup.add(sprite);
      celestialObjects3D.push(sprite);
    });
  });
}

function onWindowResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

// -------------------------------------------------------------
// デバイスオリエンテーション (ジャイロセンサー) & 位置情報 (GPS)
// -------------------------------------------------------------

function onDeviceOrientation(event) {
  if (!state.isSensorActive && (event.alpha !== null || event.beta !== null)) {
    state.isSensorActive = true;
    controlMode.textContent = 'SENSOR ACTIVE';
    controlMode.style.borderColor = 'var(--accent-color)';
    controlMode.style.color = 'var(--accent-color)';
  }

  state.deviceOrientation.alpha = event.alpha || 0;
  state.deviceOrientation.beta = event.beta || 0;
  state.deviceOrientation.gamma = event.gamma || 0;
}

function onScreenOrientation() {
  state.screenOrientation = window.orientation || 0;
}

const updateCameraRotationFromSensor = (() => {
  const zee = new THREE.Vector3(0, 0, 1);
  const euler = new THREE.Euler();
  const q0 = new THREE.Quaternion();
  const q1 = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5));

  return () => {
    const alpha = state.deviceOrientation.alpha ? THREE.MathUtils.degToRad(state.deviceOrientation.alpha) : 0;
    const beta = state.deviceOrientation.beta ? THREE.MathUtils.degToRad(state.deviceOrientation.beta) : 0;
    const gamma = state.deviceOrientation.gamma ? THREE.MathUtils.degToRad(state.deviceOrientation.gamma) : 0;
    const orient = state.screenOrientation ? THREE.MathUtils.degToRad(state.screenOrientation) : 0;

    euler.set(beta, alpha, -gamma, 'YXZ');
    camera.quaternion.setFromEuler(euler);
    camera.quaternion.multiply(q0.setFromAxisAngle(zee, -orient));
    camera.quaternion.multiply(q1);
  };
})();

// GPSの初期化と自動追跡
function initGPS() {
  const gpsStatus = document.getElementById('gps-status');
  const gpsCoords = document.getElementById('gps-coords');

  if ("geolocation" in navigator) {
    gpsStatus.textContent = "GPS SEARCHING";
    gpsStatus.className = "gps-badge searching";

    navigator.geolocation.getCurrentPosition(
      (position) => {
        state.latitude = position.coords.latitude;
        state.longitude = position.coords.longitude;
        gpsCoords.textContent = `LAT: ${state.latitude.toFixed(2)}° / LON: ${state.longitude.toFixed(2)}°`;
        gpsStatus.textContent = "GPS ACTIVE";
        gpsStatus.className = "gps-badge";
        
        // 取得した現在地に基づいて天体を再マッピング
        updateCelestialPositions();
      },
      (error) => {
        console.warn("GPS access denied or error. Using default (Tokyo):", error);
        gpsCoords.textContent = `LAT: ${state.latitude.toFixed(2)}° / LON: ${state.longitude.toFixed(2)}° (Default)`;
        gpsStatus.textContent = "TOKYO (DEFAULT)";
        gpsStatus.className = "gps-badge default";
        updateCelestialPositions();
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 600000 }
    );
  } else {
    gpsCoords.textContent = `LAT: ${state.latitude.toFixed(2)}° / LON: ${state.longitude.toFixed(2)}° (Default)`;
    gpsStatus.textContent = "TOKYO (DEFAULT)";
    gpsStatus.className = "gps-badge default";
    updateCelestialPositions();
  }
}

// -------------------------------------------------------------
// ドラッグ・フリック操作（PCおよびセンサーなしのフォールバック）
// -------------------------------------------------------------
function initDragControls() {
  window.addEventListener('pointerdown', (e) => {
    if (e.target.closest('#hud') || e.target.closest('#welcome-overlay')) return;

    state.drag.isDragging = true;
    state.drag.startX = e.clientX;
    state.drag.startY = e.clientY;
    state.drag.startLon = state.drag.lon;
    state.drag.startLat = state.drag.lat;
  });

  window.addEventListener('pointermove', (e) => {
    if (!state.drag.isDragging) return;

    const factor = 0.15;
    const dx = e.clientX - state.drag.startX;
    const dy = e.clientY - state.drag.startY;

    state.drag.targetLon = state.drag.startLon - dx * factor;
    state.drag.targetLat = state.drag.startLat + dy * factor;

    // 仰角を-85度〜85度にクランプ (地底深くや真上を向きすぎないように)
    state.drag.targetLat = Math.max(-85, Math.min(85, state.drag.targetLat));
  });

  window.addEventListener('pointerup', () => {
    state.drag.isDragging = false;
  });

  window.addEventListener('touchmove', (e) => {
    if (state.drag.isDragging) {
      e.preventDefault();
    }
  }, { passive: false });
}

function updateCameraRotationFromDrag() {
  state.drag.lon += (state.drag.targetLon - state.drag.lon) * 0.1;
  state.drag.lat += (state.drag.targetLat - state.drag.lat) * 0.1;

  const phi = THREE.MathUtils.degToRad(90 - state.drag.lat);
  const theta = THREE.MathUtils.degToRad(state.drag.lon + 180);

  const target = new THREE.Vector3();
  target.x = Math.sin(phi) * Math.sin(theta);
  target.y = Math.cos(phi);
  target.z = Math.sin(phi) * Math.cos(theta);

  camera.lookAt(target);
}

// -------------------------------------------------------------
// 天体ロックオンシステム & HUD情報更新
// -------------------------------------------------------------
const cameraDirection = new THREE.Vector3();

function checkTargetLockOn() {
  camera.getWorldDirection(cameraDirection);
  
  let closestBody = null;
  let maxDot = -1;

  celestialObjects3D.forEach(sprite => {
    if (!sprite.visible) return; // 地平線下の星はロックオンしない
    
    const bodyDir = sprite.userData.directionVector;
    const dot = cameraDirection.dot(bodyDir);

    // 約2.5度以内のズレで判定 (cos(2.5度) ≒ 0.999)
    if (dot > 0.999 && dot > maxDot) {
      maxDot = dot;
      closestBody = sprite.userData;
    }
  });

  if (closestBody) {
    if (state.lockedTarget !== closestBody.name) {
      state.lockedTarget = closestBody.name;
      
      targetName.textContent = closestBody.name;
      targetDetails.innerHTML = `<strong>【${closestBody.constellation}】</strong><br>${closestBody.description}`;
      reticle.classList.add('lock-on');
      
      if ('vibrate' in navigator) {
        navigator.vibrate(15);
      }
    }
  } else {
    if (state.lockedTarget !== null) {
      state.lockedTarget = null;
      targetName.textContent = '星空を探索中...';
      targetDetails.textContent = 'スマホを動かして、夜空の星や星座、月、惑星に照準を合わせてみましょう。';
      reticle.classList.remove('lock-on');
    }
  }
}

// HUDの時間・方角・高度のリアルタイム更新
const hudDate = document.getElementById('hud-date');
const hudTime = document.getElementById('hud-time');

function updateHUDIndicators() {
  camera.getWorldDirection(cameraDirection);

  // 1. 方位角 (Azimuth) の計算 (北=0, 東=90, 南=180, 西=270)
  let angleRad = Math.atan2(cameraDirection.x, -cameraDirection.z);
  let azimuthDeg = THREE.MathUtils.radToDeg(angleRad);
  if (azimuthDeg < 0) azimuthDeg += 360;

  const roundedAzimuth = Math.round(azimuthDeg);
  compassDegrees.textContent = `${roundedAzimuth}°`;

  const directions = [
    { name: 'N (北)', min: 337.5, max: 360 },
    { name: 'N (北)', min: 0, max: 22.5 },
    { name: 'NE (北東)', min: 22.5, max: 67.5 },
    { name: 'E (東)', min: 67.5, max: 112.5 },
    { name: 'SE (南東)', min: 112.5, max: 157.5 },
    { name: 'S (南)', min: 157.5, max: 202.5 },
    { name: 'SW (南西)', min: 202.5, max: 247.5 },
    { name: 'W (西)', min: 247.5, max: 292.5 },
    { name: 'NW (北西)', min: 292.5, max: 337.5 }
  ];

  let dirName = 'N';
  for (const d of directions) {
    if (d.min === 0) {
      if (azimuthDeg >= 337.5 || azimuthDeg < 22.5) { dirName = d.name; break; }
    } else if (azimuthDeg >= d.min && azimuthDeg < d.max) {
      dirName = d.name;
      break;
    }
  }
  compassDirection.textContent = dirName;

  // 2. 仰角 (Elevation) の計算
  const lengthXZ = Math.sqrt(cameraDirection.x * cameraDirection.x + cameraDirection.z * cameraDirection.z);
  let pitchRad = Math.atan2(cameraDirection.y, lengthXZ);
  const pitchDeg = Math.round(THREE.MathUtils.radToDeg(pitchRad));
  altitudeValue.textContent = `${pitchDeg}°`;

  // 3. 時計表示の更新
  state.currentDate = new Date();
  const year = state.currentDate.getFullYear();
  const month = String(state.currentDate.getMonth() + 1).padStart(2, '0');
  const day = String(state.currentDate.getDate()).padStart(2, '0');
  const hrs = String(state.currentDate.getHours()).padStart(2, '0');
  const mins = String(state.currentDate.getMinutes()).padStart(2, '0');
  const secs = String(state.currentDate.getSeconds()).padStart(2, '0');

  hudDate.textContent = `${year}/${month}/${day}`;
  hudTime.textContent = `${hrs}:${mins}:${secs}`;
}

// -------------------------------------------------------------
// メインレンダリングループ (1秒に1回、天体計算も再実行)
// -------------------------------------------------------------
let lastCalcTime = 0;

function animate(timestamp) {
  requestAnimationFrame(animate);

  // センサーが動いているならセンサー値を適用、動いていない（またはPC）ならドラッグ値を適用
  if (state.isSensorActive) {
    updateCameraRotationFromSensor();
  } else {
    updateCameraRotationFromDrag();
  }

  // 10秒に1回、天文学の位置計算を再実行して、星々の動きを追従させる（時間の経過に伴う日周運動）
  if (timestamp - lastCalcTime > 10000) {
    updateCelestialPositions();
    lastCalcTime = timestamp;
  }

  // ロックオン判定
  checkTargetLockOn();

  // HUDの更新 (毎フレーム)
  updateHUDIndicators();

  renderer.render(scene, camera);
}

// -------------------------------------------------------------
// アプリ起動プロセス
// -------------------------------------------------------------
async function startApp() {
  // iOS 13+ 対策: ユーザーのタップ直後（同期コンテキストの最優先）でジャイロ権限を要求する
  if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
    try {
      const permissionState = await DeviceOrientationEvent.requestPermission();
      if (permissionState === 'granted') {
        setupSensorListeners();
      } else {
        alert('ジャイロセンサーのアクセスが拒否されました。ドラッグ操作で星空を移動してください。');
        switchToDragMode();
      }
    } catch (error) {
      console.error('センサー権限リクエストエラー:', error);
      alert('センサー許可時にエラーが発生しました: ' + error.message);
      switchToDragMode();
    }
  } else {
    if ('ondeviceorientation' in window) {
      setupSensorListeners();
      setTimeout(() => {
        if (!state.isSensorActive) {
          switchToDragMode();
        }
      }, 1500);
    } else {
      switchToDragMode();
    }
  }

  // センサー要求の後に各種初期化を行う
  initThree();
  initDragControls();

  // 位置情報の取得 (GPS) の開始
  initGPS();

  // 初回天体配置計算を即座に実行する（GPSの応答を待たずにデフォルト値で初期描画する）
  updateCelestialPositions();

  welcomeOverlay.classList.add('hidden');
  hud.classList.remove('hidden');

  // アニメーション開始
  animate(0);
}

function setupSensorListeners() {
  window.addEventListener('deviceorientation', onDeviceOrientation, true);
  window.addEventListener('orientationchange', onScreenOrientation);
  onScreenOrientation();
}

function switchToDragMode() {
  state.isSensorActive = false;
  controlMode.textContent = 'DRAG MODE';
  controlMode.style.borderColor = 'rgba(255, 255, 255, 0.3)';
  controlMode.style.color = 'var(--text-secondary)';
}

startBtn.addEventListener('click', startApp);
