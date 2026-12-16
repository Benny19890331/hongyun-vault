/* 苰韻小金庫：遊戲（商店、任務、成就、零消費打卡、扭蛋、領養、成長進化、節日、日記、回娘家）
 *
 * 遊戲事件都存成 kind 'ev' 的一筆（只新增、不修改），兩支手機不會互相蓋掉：
 *   buy   {item, coins:-價錢}            商店買東西
 *   task  {key, tid, coins}              領任務獎勵（id 固定：task-期間-任務，不會重複領）
 *   ach   {aid, coins}                   成就（id 固定：ach-成就）
 *   zero  {date, who}                    零消費打卡（當天之後又記了支出就自動不算）
 *   ticket{week}                         一週任務全部完成送的扭蛋券
 *   gacha {prize:{type,key,coins}, coins, ticket}  扭蛋
 *   snack {item, pet}                    餵零食（用掉一個）
 *   gift  {item, why}                    節日禮物
 * 寵物：第一隻在 settings.pet，之後的是 kind 'pet'。房間佈置：kind 'room'，id 'room-房間'。
 */
var Game = (function () {
  'use strict';
  var DAY = 864e5;
  var F = .19;   // 素材 1px = 0.19 房間單位

  /* ───────── 目錄：家具、裝飾、壁紙地板、零食、穿戴、節日限定 ───────── */
  // t: furn 會擋住寵物的家具 | flat 平放地上 | wall 掛牆上 | floorp 地板花色 | wallp 壁紙 | snack 零食 | wear 穿戴
  // art: [圖, 寬, 高]；dirs: 4 方向的圖（沒有就只能左右翻）；sc 縮放；dd 前角深度
  var R = 'assets/room/', SF = 'assets/sprites/furniture/', SI = 'assets/sprites/items/', SK = 'assets/sprites/kitchen/', SB = 'assets/sprites/balcony/', SE = 'assets/sprites/event/';
  var ITEMS = {
    sofa:      { n: '沙發', t: 'furn', price: 380, art: [R + 'sofa.png', 480, 401], sc: F, dd: 1.65, dirs: [[SF + 'sofa-front-m.png', 480, 401], [SF + 'sofa-back.png', 480, 378], [SF + 'sofa-back-m.png', 480, 378]] },
    bookshelf: { n: '書櫃', t: 'furn', price: 300, art: [R + 'bookshelf.png', 309, 419], sc: F, dd: 1.1, dirs: [[SF + 'bookshelf-front-m.png', 309, 419], [SF + 'bookshelf-back.png', 334, 472], [SF + 'bookshelf-back-m.png', 334, 472]] },
    cattree:   { n: '貓跳台', t: 'furn', price: 320, art: [R + 'cattree.png', 251, 449], sc: F, dd: .8, dirs: [[SF + 'cattree-front-m.png', 251, 449], [SF + 'cattree-back.png', 300, 568], [SF + 'cattree-back-m.png', 300, 568]], toy: 1 },
    armchair:  { n: '單人沙發', t: 'furn', price: 260, art: [SF + 'armchair-front.png', 337, 377], sc: F * .95, dd: 1, dirs: [[SF + 'armchair-front-m.png', 337, 377], [SF + 'armchair-back.png', 407, 408], [SF + 'armchair-back-m.png', 407, 408]] },
    lamp:      { n: '立燈', t: 'furn', price: 160, art: [R + 'lamp.png', 197, 417], sc: F * 1.25, dd: .5 },
    sidetable: { n: '小邊桌', t: 'furn', price: 140, art: [R + 'sidetable.png', 225, 412], sc: F * .85, dd: .6 },
    monstera:  { n: '龜背芋', t: 'furn', price: 150, art: [R + 'monstera.png', 354, 413], sc: F * .95, dd: .7 },
    succulent: { n: '多肉盆栽', t: 'furn', price: 70, art: [SI + 'succulent.png', 234, 281], sc: F * .4, dd: .25 },
    flowers:   { n: '花瓶', t: 'furn', price: 90, art: [R + 'flowers.png', 286, 293], sc: F * .45, dd: .25 },
    candle:    { n: '香氛蠟燭', t: 'furn', price: 60, art: [SI + 'candle.png', 219, 267], sc: F * .35, dd: .2 },
    piggy:     { n: '小豬撲滿', t: 'furn', price: 120, art: [SI + 'piggy.png', 291, 282], sc: F * .4, dd: .25, mirror: SI + 'piggy-m.png' },
    pillow:    { n: '大抱枕', t: 'furn', price: 80, art: [SI + 'pillow.png', 330, 297], sc: F * .42, dd: .3, toy: 1 },
    blanket:   { n: '毛毯', t: 'flat', price: 90, art: [SI + 'blanket.png', 372, 293], sc: F * .55, oy: 6 },
    rug:       { n: '地毯', t: 'flat', price: 200, art: [R + 'rug.png', 536, 314], sc: F * .95, oy: 6, center: 1 },
    catbed:    { n: '寵物窩', t: 'flat', price: 160, art: [R + 'catbed.png', 349, 280], sc: F * .62, oy: 12, bed: 1 },
    bowl:      { n: '飯碗', t: 'flat', price: 50, art: [R + 'bowl.png', 287, 203], sc: F * .42, oy: 5, bowl: 1 },
    yarn:      { n: '毛線球', t: 'flat', price: 40, art: [R + 'yarn.png', 338, 255], sc: F * .4, oy: 5, toy: 1, mirror: SI + 'yarn-m.png' },
    frame:     { n: '我們的畫像', t: 'wall', price: 120, art: [R + 'frame.png', 301, 373], sc: F * .82, couple: 1 },
    bunting:   { n: '三角旗', t: 'wall', price: 70, art: [R + 'bunting.png', 382, 217], sc: F * .95 },
    clock:     { n: '時鐘', t: 'wall', price: 110, art: [R + 'clock.png', 294, 322], sc: F * .62 },
    wallshelf: { n: '牆上小架', t: 'wall', price: 130, art: [SI + 'wallshelf.png', 349, 424], sc: F * .55 },
    // 廚房（第 6 批）
    sink:      { n: '流理台', t: 'furn', price: 300, art: [SK + 'sink-front.png', 473, 410], sc: F * .95, dd: .9, dirs: [[SK + 'sink-front-m.png', 473, 410], [SK + 'sink-back.png', 473, 486], [SK + 'sink-back-m.png', 473, 486]], room: 'kitchen' },
    fridge:    { n: '小冰箱', t: 'furn', price: 320, art: [SK + 'fridge-front.png', 299, 442], sc: F, dd: .7, dirs: [[SK + 'fridge-front-m.png', 299, 442], [SK + 'fridge-back.png', 331, 484], [SK + 'fridge-back-m.png', 331, 484]], room: 'kitchen' },
    diningtable:{ n: '小圓餐桌', t: 'furn', price: 260, art: [SK + 'diningtable-front.png', 419, 386], sc: F * .8, dd: .8, room: 'kitchen' },
    chair:     { n: '木頭餐椅', t: 'furn', price: 120, art: [SK + 'chair-front.png', 304, 441], sc: F * .68, dd: .45, dirs: [[SK + 'chair-front-m.png', 304, 441], [SK + 'chair-back.png', 349, 483], [SK + 'chair-back-m.png', 349, 483]], room: 'kitchen' },
    stove:     { n: '瓦斯爐台', t: 'furn', price: 260, art: [SK + 'stove-front.png', 375, 430], sc: F * .85, dd: .75, mirror: SK + 'stove-front-m.png', room: 'kitchen' },
    cart:      { n: '三層小推車', t: 'furn', price: 180, art: [SK + 'cart-front.png', 371, 430], sc: F * .75, dd: .55, dirs: [[SK + 'cart-front-m.png', 371, 430], [SK + 'cart-back.png', 404, 492], [SK + 'cart-back-m.png', 404, 492]], room: 'kitchen' },
    mugrack:   { n: '馬克杯架', t: 'wall', price: 110, art: [SK + 'mugrack-front.png', 452, 352], sc: F * .5, room: 'kitchen' },
    veggies:   { n: '蔬果籃', t: 'furn', price: 80, art: [SK + 'veggies-front.png', 348, 328], sc: F * .45, dd: .3, room: 'kitchen' },
    petmat:    { n: '寵物餐墊', t: 'flat', price: 90, art: [SK + 'petmat-front.png', 454, 259], sc: F * .5, oy: 5, bowl: 1, room: 'kitchen' },
    // 陽台（第 6 批）
    dryrack:   { n: '晾衣架', t: 'furn', price: 140, art: [SB + 'dryrack.png', 437, 445], sc: F * .8, dd: .6, mirror: SB + 'dryrack-m.png', room: 'balcony' },
    plantshelf:{ n: '花架', t: 'furn', price: 200, art: [SB + 'plantshelf.png', 447, 459], sc: F * .8, dd: .6, mirror: SB + 'plantshelf-m.png', room: 'balcony' },
    swing:     { n: '藤編吊椅', t: 'furn', price: 320, art: [SB + 'swing.png', 335, 472], sc: F * .95, dd: .7, toy: 1, room: 'balcony' },
    bistro:    { n: '戶外小桌椅', t: 'furn', price: 220, art: [SB + 'bistro.png', 454, 379], sc: F * .75, dd: .7, mirror: SB + 'bistro-m.png', room: 'balcony' },
    wateringcan:{ n: '澆水壺', t: 'furn', price: 50, art: [SB + 'wateringcan.png', 387, 285], sc: F * .32, dd: .2, mirror: SB + 'wateringcan-m.png', room: 'balcony' },
    lemontree: { n: '檸檬樹', t: 'furn', price: 180, art: [SB + 'lemontree.png', 387, 425], sc: F * .8, dd: .5, room: 'balcony' },
    herbs:     { n: '香草花盆', t: 'furn', price: 120, art: [SB + 'herbs.png', 419, 349], sc: F * .55, dd: .4, mirror: SB + 'herbs-m.png', room: 'balcony' },
    tent:      { n: '寵物小帳篷', t: 'furn', price: 240, art: [SB + 'tent.png', 441, 440], sc: F * .72, dd: .7, mirror: SB + 'tent-m.png', bed: 1, toy: 1, room: 'balcony' },
    starlights:{ n: '星星小燈', t: 'wall', price: 120, art: [SB + 'starlights.png', 470, 256], sc: F * .7, room: 'balcony' },
    // 節日限定（程式畫的，不在商店賣）
    lantern:   { n: '紅燈籠', t: 'wall', svg: 'lantern', w: 26, h: 40, fest: 1 },
    heartb:    { n: '愛心氣球', t: 'furn', svg: 'heartb', w: 24, h: 52, dd: .2, fest: 1 },
    moonlamp:  { n: '月亮燈', t: 'furn', svg: 'moonlamp', w: 26, h: 30, dd: .2, fest: 1 },
    cake:      { n: '生日蛋糕', t: 'furn', svg: 'cake', w: 26, h: 24, dd: .2, fest: 1 },
    wreath:    { n: '紀念日花圈', t: 'wall', svg: 'wreath', w: 34, h: 34, fest: 1 },
    // 壁紙、地板（疊在房間上的花紋）
    wp_dots:   { n: '點點壁紙', t: 'wallp', price: 220, pat: 'dots', c: '#E7B98F' },
    wp_stripe: { n: '直條紋壁紙', t: 'wallp', price: 220, pat: 'stripe', c: '#9EC3DE' },
    wp_flower: { n: '小花壁紙', t: 'wallp', price: 260, pat: 'flower', c: '#EBA3B5' },
    wp_mint:   { n: '薄荷綠壁紙', t: 'wallp', price: 200, pat: 'solid', c: '#BFE0CC' },
    fl_check:  { n: '格子地板', t: 'floorp', price: 220, pat: 'check', c: '#C9A27A' },
    fl_herring:{ n: '人字拼地板', t: 'floorp', price: 260, pat: 'herring', c: '#B98E63' },
    fl_tile:   { n: '白磁磚', t: 'floorp', price: 200, pat: 'tile', c: '#D9D2C6' },
    // 零食
    sn_fish:   { n: '小魚乾', t: 'snack', price: 20, food: 15 },
    sn_paste:  { n: '肉泥', t: 'snack', price: 30, food: 25 },
    sn_cookie: { n: '寵物餅乾', t: 'snack', price: 15, food: 10 },
    // 穿戴（程式畫在寵物身上）
    w_scarf_r: { n: '紅領巾', t: 'wear', price: 120, wear: 'scarf', c: '#E0675B' },
    w_scarf_b: { n: '藍領巾', t: 'wear', price: 120, wear: 'scarf', c: '#5E95D6' },
    w_bow_p:   { n: '粉紅蝴蝶結', t: 'wear', price: 140, wear: 'bow', c: '#F08BAA' },
    w_bow_y:   { n: '黃色蝴蝶結', t: 'wear', price: 140, wear: 'bow', c: '#F4B948' },
    w_hat_p:   { n: '派對小帽', t: 'wear', price: 160, wear: 'hat', c: '#8FB3DE' },
    w_hat_g:   { n: '綠色小帽', t: 'wear', price: 160, wear: 'hat', c: '#7DBB86' },
    // 活動限定家具（集章拿，不賣）
    ev_tree:   { n: '聖誕樹', t: 'furn', art: [SE + 'tree.png', 425, 618], sc: F * .82, dd: .7, limited: 'xmas' },
    ev_gifts:  { n: '聖誕禮物堆', t: 'furn', art: [SE + 'gifts.png', 419, 457], sc: F * .48, dd: .35, mirror: SE + 'gifts-m.png', limited: 'xmas' },
    ev_snowman:{ n: '雪人擺飾', t: 'furn', art: [SE + 'snowman.png', 333, 523], sc: F * .45, dd: .3, mirror: SE + 'snowman-m.png', limited: 'xmas' },
    ev_ginger: { n: '薑餅屋', t: 'furn', art: [SE + 'ginger.png', 421, 494], sc: F * .42, dd: .35, mirror: SE + 'ginger-m.png', limited: 'xmas' },
    ev_stocking:{ n: '聖誕襪', t: 'wall', art: [SE + 'stocking.png', 264, 523], sc: F * .34, limited: 'xmas' },
    ev_wreath: { n: '聖誕花圈', t: 'wall', art: [SE + 'wreath.png', 425, 509], sc: F * .4, limited: 'xmas' },
    ev_couplet:{ n: '春聯', t: 'wall', art: [SE + 'couplet.png', 343, 550], sc: F * .45, limited: 'cny' },
    ev_candy:  { n: '年糖果盒', t: 'furn', art: [SE + 'candy.png', 445, 517], sc: F * .38, dd: .3, mirror: SE + 'candy-m.png', limited: 'cny' },
    ev_kumquat:{ n: '金桔盆栽', t: 'furn', art: [SE + 'kumquat.png', 435, 545], sc: F * .55, dd: .4, limited: 'cny' },
    ev_lion:   { n: '舞獅頭', t: 'furn', art: [SE + 'lion.png', 423, 541], sc: F * .5, dd: .4, mirror: SE + 'lion-m.png', limited: 'cny' },
    ev_firecracker:{ n: '鞭炮掛飾', t: 'wall', art: [SE + 'firecracker.png', 218, 658], sc: F * .34, limited: 'cny' },
    ev_lanterns:{ n: '大紅燈籠', t: 'wall', art: [SE + 'lanterns.png', 470, 620], sc: F * .42, limited: 'cny' },
    // 活動限定穿戴（集章拿，不賣）
    w_xhat:    { n: '聖誕帽', t: 'wear', wear: 'xhat', c: '#D9473F', limited: 'xmas' },
    w_antler:  { n: '麋鹿角', t: 'wear', wear: 'antler', c: '#A9744A', limited: 'xmas' },
    w_ingot:   { n: '金元寶項鍊', t: 'wear', wear: 'ingot', c: '#F2B935', limited: 'cny' },
    w_cape:    { n: '紅色小斗篷', t: 'wear', wear: 'cape', c: '#D63F3A', limited: 'cny' },
    // 進化配件（不賣，長大後自動戴上）
    e_badge:   { n: '金庫徽章', t: 'wear', wear: 'badge', c: '#F4B948', evo: 1 },
    e_bib:     { n: '小圍兜', t: 'wear', wear: 'bib', c: '#FFFFFF', evo: 1 },
    e_apron:   { n: '小圍裙', t: 'wear', wear: 'apron', c: '#E9A27C', evo: 1 }
  };
  var SHOP_TABS = [['furn', '家具'], ['deco', '裝飾'], ['kitchen', '廚房'], ['balcony', '陽台'], ['paper', '壁紙地板'], ['snack', '零食'], ['wear', '穿戴'], ['event', '活動限定']];
  function shopTab(k) {
    var it = ITEMS[k]; if (it.limited) return 'event'; if (!it.price) return null;
    if (it.room) return it.room;
    if (it.t === 'snack') return 'snack';
    if (it.t === 'wear') return 'wear';
    if (it.t === 'wallp' || it.t === 'floorp') return 'paper';
    if (it.t === 'wall' || it.t === 'flat' || (it.t === 'furn' && it.dd <= .3)) return 'deco';
    return 'furn';
  }

  /* ───────── 房間 ───────── */
  var GEOM0 = { w: 1244, h: 1240, back: [620, 612], right: [1209, 917], left: [31, 917], nx: 6, ny: 6, wins: [[.45, 3]] };
  var ROOMS = [
    { id: 'main', n: '客廳兼臥室', need: 0, art: 'assets/room/room.png' },
    { id: 'kitchen', n: '廚房', need: 100000, art: 'assets/room/kitchen.png' },
    { id: 'balcony', n: '陽台', need: 200000, art: 'assets/room/balcony.png' },
    { id: 'big', n: '大客廳', need: 300000, art: 'assets/room/big.png', geom: { w: 1474, h: 1051, back: [834, 402], right: [1446, 694], left: [27, 748], nx: 6.2, ny: 8.2, wins: [[.45, 2.4], [.45, 5.9]] } }
  ];
  // 預設佈置：x,y 是房間地板座標（0~6），wall 的 t 是牆上位置、z 是高度
  var DEFAULT_LAYOUT = {
    main: [
      { k: 'lamp', x: .55, y: .55 }, { k: 'bookshelf', x: 3.1, y: .45 }, { k: 'cattree', x: 5.1, y: .6 }, { k: 'sidetable', x: .7, y: 2.15 },
      { k: 'sofa', x: .7, y: 3.8 }, { k: 'monstera', x: .55, y: 5.55 }, { k: 'rug', x: 3.3, y: 3.3 }, { k: 'catbed', x: 5.1, y: 3.85 },
      { k: 'bowl', x: 4.85, y: 1.95 }, { k: 'yarn', x: 2.35, y: 4.95 },
      { k: 'frame', wall: 'R', t: 1.55, z: 118 }, { k: 'bunting', wall: 'R', t: 2.75, z: 158 }, { k: 'clock', wall: 'R', t: 4.35, z: 132 }
    ],
    kitchen: [{ k: 'sink', x: 1.4, y: .5 }, { k: 'fridge', x: 3.2, y: .45 }, { k: 'stove', x: .55, y: 2.1 }, { k: 'diningtable', x: 3.6, y: 3.4 },
      { k: 'chair', x: 4.6, y: 3.6 }, { k: 'petmat', x: 4.8, y: 1.6 }, { k: 'mugrack', wall: 'R', t: 4.6, z: 120 }],
    balcony: [{ k: 'plantshelf', x: 1.2, y: .5 }, { k: 'lemontree', x: .6, y: 4.4 }, { k: 'bistro', x: 3.6, y: 3 }, { k: 'tent', x: 4.7, y: 4.4 },
      { k: 'bowl', x: 4.6, y: 1.6 }, { k: 'starlights', wall: 'R', t: 3, z: 150 }],
    big: [
      { k: 'lamp', x: .55, y: .55 }, { k: 'bookshelf', x: 3.3, y: .45 }, { k: 'cattree', x: 5.4, y: .6 }, { k: 'sidetable', x: .7, y: 3.6 },
      { k: 'sofa', x: .7, y: 4.8 }, { k: 'monstera', x: .55, y: 7.6 }, { k: 'rug', x: 3.4, y: 4.6 }, { k: 'catbed', x: 5.2, y: 6.4 },
      { k: 'bowl', x: 5.2, y: 2.2 }, { k: 'yarn', x: 2.7, y: 6.8 },
      { k: 'frame', wall: 'R', t: 1.5, z: 118 }, { k: 'bunting', wall: 'R', t: 3.2, z: 158 }, { k: 'clock', wall: 'R', t: 5.2, z: 132 }]
  };
  function layout(room) {
    var d = Store.get('room-' + room);
    if (d && !d.deleted && d.items) return d;
    return { items: DEFAULT_LAYOUT[room].map(function (x, i) { return Object.assign({ u: room + i, r: 0 }, x); }), wallp: '', floorp: '' };
  }
  function saveLayout(room, l) { Store.put({ id: 'room-' + room, kind: 'room', items: l.items, wallp: l.wallp || '', floorp: l.floorp || '' }); }
  var OPEN = ['main'];
  function geomOf(id) { var r = ROOMS.filter(function (x) { return x.id === id; })[0]; return (r && r.geom) || GEOM0; }
  function roomsOpen(saved) { var l = ROOMS.filter(function (r) { return saved >= r.need; }); OPEN = l.map(function (r) { return r.id; }); return l; }

  /* ───────── 事件與金幣 ───────── */
  function evs() { return Store.all('ev'); }
  function zeroValid(e, recs) {
    return !recs.some(function (r) { return !r.deleted && r.kind === 'rec' && r.type === 'expense' && !r.seed && r.by === e.who && r.date === e.date; });
  }
  var ZERO_COINS = 15;
  function balance(recs) {
    var mc = Money.coins(recs), c = mc.total;
    evs().forEach(function (e) {
      if (e.t === 'zero') { if (zeroValid(e, recs)) c += ZERO_COINS; }
      else if (e.t === 'hug') c += Math.round((mc.byDay[e.date] || 0) * .2);   // 抱抱：當天記帳的金幣 ×1.2
      else c += +e.coins || 0;
    });
    return c;
  }
  var WALK_FINDS = ['sn_cookie', 'sn_fish', 'sn_cookie', 'succulent', 'candle', 'flowers', 'yarn', 'pillow'];
  /* 寵物互動的加成：每天各一次 */
  function petBuff(id, date) {
    if (id === 'hug') return addEv('hug-' + date, { t: 'hug', date: date, coins: 0 }) ? { msg: '抱抱加成：今天記帳拿到的金幣 ×1.2' } : null;
    if (id === 'play') return addEv('play-' + date, { t: 'play', date: date, coins: 0 }) ? { msg: '一起玩：今天的親密度加倍' } : null;
    if (id === 'walk') {
      var k = WALK_FINDS[hash(date + 'walk') % WALK_FINDS.length];
      return addEv('walk-' + date, { t: 'gift', item: k, why: '放風撿到', coins: 0 }) ? { msg: '放風的時候撿到了「' + ITEMS[k].n + '」！', item: k } : null;
    }
    return null;
  }
  /* ───────── 飽足度：0–200%，會慢慢變餓 ─────────
     餵飯（早餐 6–10、晚餐 17–21，每餐每人一次）+40；當天第一次記帳（開飯）+20；之後每筆 +5（一天最多 +30）；
     兩人當天都記帳（加菜）+10；零食照原本。每小時 -2，熄燈時間 -1，休假時不變。 */
  var FEED = { cap: 200, decay: 2, decaySleep: 1, meal: 40, first: 20, per: 5, perMax: 30, both: 10 };
  var MEALS = [{ id: 'b', n: '早餐', from: 6, to: 10 }, { id: 'd', n: '晚餐', from: 17, to: 21 }];
  function mealSlot(now) { var d = new Date(now), h = d.getHours() + d.getMinutes() / 60; return MEALS.filter(function (m) { return h >= m.from && h < m.to; })[0] || null; }
  function nextMeal(now) { var h = new Date(now).getHours(); var m = MEALS.filter(function (x) { return h < x.from; })[0]; return m ? { m: m, tomorrow: false } : { m: MEALS[0], tomorrow: true }; }
  function mealId(date, slot, who) { return 'meal-' + date + '-' + slot + '-' + who; }
  function fedBy(date, slot) { var o = {}; ['h', 'w'].forEach(function (p) { var e = Store.get(mealId(date, slot, p)); o[p] = !!(e && !e.deleted); }); return o; }
  function feedMeal(who, now, full) {
    var m = mealSlot(now), date = dayOf(now);
    if (!m) return { err: 'time', next: nextMeal(now) };
    if (fedBy(date, m.id)[who]) return { err: 'done', m: m };
    if (full >= FEED.cap - .5) return { err: 'full', m: m };
    var e = addEv(mealId(date, m.id, who), { t: 'meal', date: date, slot: m.id, who: who, coins: 0 });
    return e ? { ok: true, m: m } : { err: 'done', m: m };
  }
  function sleepAt(ms, bed) { var d = new Date(ms), m = d.getHours() * 60 + d.getMinutes(); return bed >= 1140 ? (m >= bed || m < 300) : (m >= bed && m < 300); }
  function fullness(recs, S, now, bed) {
    var start = Store.get('feed-start');
    if (!start) start = addEv('feed-start', { t: 'fstart', coins: 0 }) || { createdAt: now };
    var t0 = Math.max(start.createdAt || now, now - 7 * 864e5), v = 100;
    var vac = evs().filter(function (e) { return e.t === 'vac'; }).map(function (e) { return [e.from, e.to]; });
    if (S && S.vacation && S.vacation.on && S.vacation.at) vac.push([S.vacation.at, now + 1]);
    var onVac = function (ms) { return vac.some(function (x) { return ms >= x[0] && ms < x[1]; }); };
    // 事件：記帳、餵飯、零食
    var list = [], logs = logEvents(recs, dayOf(t0 - 864e5), '9999').sort(function (a, b) { return a.createdAt - b.createdAt; });
    var per = {};
    logs.forEach(function (r) {
      var d = dayOf(r.createdAt), st = per[d] || (per[d] = { n: 0, add: 0, who: {} }), amt;
      st.n++;
      if (st.n === 1) amt = FEED.first; else { amt = Math.max(0, Math.min(FEED.per, FEED.perMax - st.add)); st.add += amt; }
      var both = !st.who[r.by] && Object.keys(st.who).length === 1 && (r.by === 'h' || r.by === 'w');
      st.who[r.by] = 1;
      if (r.createdAt >= t0) list.push({ t: r.createdAt, amt: amt + (both ? FEED.both : 0), rec: r.group || r.id, kind: st.n === 1 ? 'first' : 'log' });
    });
    evs().forEach(function (e) {
      if ((e.createdAt || 0) < t0) return;
      if (e.t === 'meal') list.push({ t: e.createdAt, amt: FEED.meal, kind: 'meal' });
      else if (e.t === 'snack') list.push({ t: e.createdAt, amt: (ITEMS[e.item] || {}).food || 10, kind: 'snack' });
    });
    list.sort(function (a, b) { return a.t - b.t; });
    var cur = t0, bonus = [], superDays = {}, pours = [];
    var decayTo = function (t) {
      while (cur < t) {
        var step = Math.min(t - cur, 15 * 60e3);
        if (!onVac(cur)) v -= (sleepAt(cur, bed) ? FEED.decaySleep : FEED.decay) * step / 3600e3;
        if (v < 0) v = 0;
        cur += step;
      }
    };
    list.forEach(function (x) {
      decayTo(x.t);
      if (x.rec) { var pct = v >= 150 ? 20 : v >= 80 ? 10 : 0; if (pct) bonus.push({ rec: x.rec, pct: pct, date: dayOf(x.t) }); }
      v = Math.min(FEED.cap, v + x.amt);
      if (v >= 150) superDays[dayOf(x.t)] = 1;
      if (x.kind !== 'snack') pours.push({ t: x.t, kind: x.kind });
    });
    decayTo(now);
    if (v >= 150) superDays[dayOf(now)] = 1;
    return { v: v, tier: v >= 150 ? 2 : v >= 80 ? 1 : 0, bonus: bonus, superDays: Object.keys(superDays), pours: pours };
  }
  /* 吃飽的加成：記帳金幣（記帳當下的飽足決定）、吃超飽的天數（親密度）；寫成事件才不會變來變去 */
  function feedRewards(f, recs) {
    var byRec = Money.coins(recs).byRec, got = 0;
    f.bonus.forEach(function (b) { var c = Math.round((byRec[b.rec] || 0) * b.pct / 100); if (c > 0 && addEv('fb-' + b.rec, { t: 'fbonus', date: b.date, pct: b.pct, coins: c })) got += c; });
    f.superDays.forEach(function (d) { addEv('fs-' + d, { t: 'fsuper', date: d, coins: 0 }); });
    return got;
  }
  function superDayCount() { return evs().filter(function (e) { return e.t === 'fsuper'; }).length; }
  /* 碗裡還有多少飼料：最近倒的，慢慢吃完（餵飯 3 小時、開飯 2 小時、記一筆 40 分鐘） */
  function bowlLevel(f, now) {
    var lv = 0;
    f.pours.forEach(function (p) { var dur = p.kind === 'meal' ? 3 : p.kind === 'first' ? 2 : .67, full = p.kind === 'meal' ? 1 : p.kind === 'first' ? .75 : .35; lv = Math.max(lv, full * (1 - (now - p.t) / (dur * 3600e3))); });
    return Math.max(0, Math.min(1, lv));
  }

  /* ───────── 活動：聖誕節（12 月整個月）、過年（除夕前兩週到元宵） ─────────
     活動期間每天最多 3 個章：有人記帳 1、兩人都記帳再 1、完成當天的小任務再 1。
     集到指定的章數就送期間限定的服飾和家具（只有活動期間拿得到，拿到就永遠留著）。 */
  var MINI = [
    { id: 'note', n: '記一筆有寫備註的帳', f: function (c) { return c.logs.some(function (r) { return (r.note || '').trim(); }); } },
    { id: 'shared', n: '記一筆共同開銷', f: function (c) { return c.logs.some(function (r) { return r.type === 'expense' && r.owner === 'shared'; }); } },
    { id: 'zero', n: '有人零消費打卡', f: function (c) { return c.zero > 0; } },
    { id: 'snack', n: '餵寵物吃一次零食', f: function (c) { return c.snacks > 0; } },
    { id: 'wish', n: '待買清單買到一樣', f: function (c) { return c.wishDone > 0; } },
    { id: 'both', n: '兩個人都寫一筆備註', f: function (c) { return ['h', 'w'].every(function (p) { return c.logs.some(function (r) { return r.by === p && (r.note || '').trim(); }); }); } }
  ];
  function eventsOf(year) {
    var L = (LUNAR[year] || [])[0], out = [{ id: 'xmas' + year, kind: 'xmas', n: '聖誕節活動', ic: '🎄', from: year + '-12-01', to: year + '-12-31',
      rewards: [[3, 'w_xhat'], [6, 'ev_gifts'], [10, 'ev_stocking'], [14, 'w_antler'], [18, 'ev_ginger'], [22, 'ev_snowman'], [26, 'ev_wreath'], [30, 'ev_tree']] }];
    if (L) out.push({ id: 'cny' + year, kind: 'cny', n: '過年活動', ic: '🧧', from: addDays(L, -14), to: addDays(L, 14),
      rewards: [[3, 'w_ingot'], [6, 'ev_candy'], [10, 'ev_couplet'], [14, 'w_cape'], [18, 'ev_firecracker'], [22, 'ev_lanterns'], [26, 'ev_kumquat'], [30, 'ev_lion']] });
    return out;
  }
  function currentEvent(date) {
    var y = +date.slice(0, 4);
    return eventsOf(y).concat(eventsOf(y + 1)).filter(function (e) { return date >= e.from && date <= e.to; })[0] || null;
  }
  function nextEvent(date) {
    var y = +date.slice(0, 4);
    return eventsOf(y).concat(eventsOf(y + 1)).filter(function (e) { return e.from > date; }).sort(function (a, b) { return a.from < b.from ? -1 : 1; })[0] || null;
  }
  function miniOf(ev, date) { return MINI[hash(ev.id + date) % MINI.length]; }
  /* 這兩場活動是為了「養成習慣、熟悉 App」：
     每天登入：有人打開 App 1 章，兩個人都打開再 1 章；
     操作練習：12 個新手練習，每人做完一個就 1 章（兩個人都做 2 章），只算一次。 */
  var PRACTICE = [
    { id: 'exp', n: '記一筆支出', how: '按下面中間的＋', rec: function (r) { return r.type === 'expense'; } },
    { id: 'note', n: '記帳時寫上備註', how: '記一筆時，在備註欄寫這筆是做什麼的', rec: function (r) { return (r.type === 'expense' || r.type === 'income') && (r.note || '').trim(); } },
    { id: 'dep', n: '記一筆存款', how: '記一筆時，上面切到「存款」', rec: function (r) { return r.type === 'income'; } },
    { id: 'wish', n: '在待買清單加一樣東西', how: '下面的「待買」', wish: true },
    { id: 'search', n: '在明細搜尋一筆帳', how: '「明細」上方的搜尋框' },
    { id: 'stats', n: '打開統計看看', how: '下面的「統計」' },
    { id: 'budget', n: '看一下本月預算', how: '點最上面的「本月可用」' },
    { id: 'pet', n: '摸摸寵物', how: '點寵物，再按「摸摸」' },
    { id: 'wear', n: '幫寵物換裝', how: '點寵物，再按下面的「換裝」' },
    { id: 'decor', n: '移動一件家具', how: '左上角「佈置」，拖一件家具' },
    { id: 'task', n: '領一個任務獎勵', how: '左上角「任務」' },
    { id: 'shop', n: '逛一下商店', how: '左上角「商店」' }
  ];
  function inRange(ms, ev) { var d = dayOf(ms); return d >= ev.from && d <= ev.to; }
  function practiceDone(ev, recs, id, p) {
    var t = PRACTICE.filter(function (x) { return x.id === id; })[0];
    if (t.rec) return recs.some(function (r) { return !r.deleted && r.kind === 'rec' && !r.seed && r.by === p && inRange(r.createdAt, ev) && t.rec(r); });
    if (t.wish) return Store.all('wish').some(function (w) { return w.by === p && inRange(w.createdAt, ev); });
    return !!Store.get('prac-' + ev.id + '-' + id + '-' + p);
  }
  function eventStamps(ev, recs, date) {
    var days = [], total = 0, d = ev.from, end = date < ev.to ? date : ev.to;
    while (d <= end) {
      var lh = !!Store.get('login-' + d + '-h'), lw = !!Store.get('login-' + d + '-w');
      var n = (lh || lw ? 1 : 0) + (lh && lw ? 1 : 0);
      days.push({ date: d, n: n, h: lh, w: lw });
      total += n; d = addDays(d, 1);
    }
    var prac = PRACTICE.map(function (t) { return { id: t.id, n: t.n, how: t.how, h: practiceDone(ev, recs, t.id, 'h'), w: practiceDone(ev, recs, t.id, 'w') }; });
    prac.forEach(function (x) { total += (x.h ? 1 : 0) + (x.w ? 1 : 0); });
    return { total: total, days: days, prac: prac, today: days.filter(function (x) { return x.date === date; })[0] || null };
  }
  /* 打開 App、做了某個練習：活動期間才記 */
  function markLogin(p, date) { if (currentEvent(date)) addEv('login-' + date + '-' + p, { t: 'login', date: date, coins: 0 }); }
  function practice(key, p, date) { var ev = currentEvent(date); if (ev) addEv('prac-' + ev.id + '-' + key + '-' + p, { t: 'prac', key: key, coins: 0 }); }
  /* 集到章數就送（每樣只送一次）；回傳這次新拿到的 */
  function checkEvent(recs, date) {
    var ev = currentEvent(date); if (!ev) return [];
    var st = eventStamps(ev, recs, date), got = [];
    ev.rewards.forEach(function (r) {
      if (st.total >= r[0] && ITEMS[r[1]] && addEv('evt-' + ev.id + '-' + r[0], { t: 'gift', item: r[1], why: ev.n, coins: 0 })) got.push(r[1]);
    });
    return got;
  }
  function playDays() { return evs().filter(function (e) { return e.t === 'play'; }).length; }
  function inventory() {
    var inv = {};
    var add = function (k, n) { if (k && ITEMS[k]) inv[k] = (inv[k] || 0) + n; };
    // 預設家具：每間已開的房間的預設佈置
    Object.keys(DEFAULT_LAYOUT).forEach(function (room) { if (OPEN.indexOf(room) >= 0) DEFAULT_LAYOUT[room].forEach(function (x) { add(x.k, 1); }); });
    evs().forEach(function (e) {
      if (e.t === 'buy' || e.t === 'gift') add(e.item, e.qty || 1);
      if (e.t === 'gacha' && e.prize && e.prize.type === 'item') add(e.prize.key, 1);
      if (e.t === 'snack') add(e.item, -1);
      if (e.t === 'roomgift') (e.items || []).forEach(function (k) { add(k, 1); });
    });
    return inv;
  }
  function placedCount(rooms) {
    var n = {};
    rooms.forEach(function (r) { layout(r.id).items.forEach(function (x) { n[x.k] = (n[x.k] || 0) + 1; }); });
    return n;
  }
  function owns(k) { return (inventory()[k] || 0) > 0; }
  function tickets() {
    var n = 0; evs().forEach(function (e) { if (e.t === 'ticket') n++; if (e.t === 'gacha' && e.ticket) n--; }); return Math.max(0, n);
  }
  function addEv(id, f) {
    if (id && Store.get(id) && !Store.get(id).deleted) return null;
    return Store.put(Object.assign(id ? { id: id } : {}, { kind: 'ev' }, f));
  }
  function buy(k, qty) {
    var it = ITEMS[k]; qty = qty || 1;
    return addEv(null, { t: 'buy', item: k, qty: qty, coins: -it.price * qty });
  }

  /* ───────── 日期工具 ───────── */
  function dayOf(ms) { return Money.localDay(ms); }
  function weekKey(date) { var d = new Date(date + 'T00:00:00'), w = (d.getDay() + 6) % 7; d.setDate(d.getDate() - w); return dayOf(d.getTime()); }
  function addDays(date, k) { var d = new Date(date + 'T00:00:00'); d.setDate(d.getDate() + k); return dayOf(d.getTime()); }
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function pickN(list, n, seed) {
    var a = list.slice(), h = hash(seed);
    for (var i = a.length - 1; i > 0; i--) { h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0; var j = h % (i + 1); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a.slice(0, n);
  }

  /* 一段期間內的記帳事件（拆帳算一次；舊帳不算） */
  function logEvents(recs, from, to) {
    var seen = {}, out = [];
    recs.forEach(function (r) {
      if (r.deleted || r.kind !== 'rec' || r.seed || !(r.type === 'expense' || r.type === 'income' || r.type === 'refund')) return;
      var d = dayOf(r.createdAt); if (d < from || d > to) return;
      var k = r.group || r.id; if (seen[k]) return; seen[k] = 1; out.push(r);
    });
    return out;
  }

  /* ───────── 任務 ───────── */
  var DAILY = [
    { id: 'd_log3', n: '兩人加起來記 3 筆帳', goal: 3, f: function (c) { return c.logs.length; } },
    { id: 'd_both', n: '兩個人今天都記帳', goal: 2, f: function (c) { return (c.logs.some(function (r) { return r.by === 'h'; }) ? 1 : 0) + (c.logs.some(function (r) { return r.by === 'w'; }) ? 1 : 0); } },
    { id: 'd_note', n: '記 2 筆有寫備註的帳', goal: 2, f: function (c) { return c.logs.filter(function (r) { return (r.note || '').trim(); }).length; } },
    { id: 'd_wish', n: '待買清單買到 1 樣', goal: 1, f: function (c) { return c.wishDone; } },
    { id: 'd_snack', n: '餵寵物吃一次零食', goal: 1, f: function (c) { return c.snacks; } },
    { id: 'd_zero', n: '有人零消費打卡', goal: 1, f: function (c) { return c.zero; } },
    { id: 'd_shared', n: '記一筆共同開銷', goal: 1, f: function (c) { return c.logs.filter(function (r) { return r.type === 'expense' && r.owner === 'shared'; }).length; } },
    { id: 'd_fix', n: '幫一筆以前的帳補上備註', goal: 1, f: function (c) { return c.fixed; } }
  ];
  var WEEKLY = [
    { id: 'w_days5', n: '這週有 5 天記帳', goal: 5, f: function (c) { return c.days; } },
    { id: 'w_each7', n: '兩人這週各記 7 筆', goal: 7, f: function (c) { return Math.min(c.per.h, c.per.w); } },
    { id: 'w_dep', n: '這週存一筆款', goal: 1, f: function (c) { return c.deps; } },
    { id: 'w_wish3', n: '這週買到 3 樣待買', goal: 3, f: function (c) { return c.wishDone; } },
    { id: 'w_zero2', n: '這週零消費打卡 2 次', goal: 2, f: function (c) { return c.zero; } },
    { id: 'w_log20', n: '這週記 20 筆帳', goal: 20, f: function (c) { return c.logs.length; } }
  ];
  var DAILY_COINS = 20, WEEKLY_COINS = 60;
  function ctx(recs, from, to) {
    var logs = logEvents(recs, from, to), per = { h: 0, w: 0 }, days = {};
    logs.forEach(function (r) { if (per[r.by] !== undefined) per[r.by]++; days[dayOf(r.createdAt)] = 1; });
    var es = evs(), inR = function (e) { var d = dayOf(e.createdAt); return d >= from && d <= to; };
    var wishDone = Store.all('wish').filter(function (w) { return w.done && w.doneAt && dayOf(w.doneAt) >= from && dayOf(w.doneAt) <= to; }).length;
    var fixed = recs.filter(function (r) { return !r.deleted && r.kind === 'rec' && (r.note || '').trim() && r.version > 1 && dayOf(r.updatedAt) >= from && dayOf(r.updatedAt) <= to && dayOf(r.createdAt) < from; }).length;
    return {
      logs: logs, per: per, days: Object.keys(days).length, wishDone: wishDone, fixed: fixed,
      snacks: es.filter(function (e) { return e.t === 'snack' && inR(e); }).length,
      meals: es.filter(function (e) { return e.t === 'meal' && e.date >= from && e.date <= to; }).length,
      zero: es.filter(function (e) { return e.t === 'zero' && e.date >= from && e.date <= to && zeroValid(e, recs); }).length,
      deps: logs.filter(function (r) { return r.type === 'income' && (r.payer === 'h' || r.payer === 'w'); }).length
    };
  }
  function tasks(recs, date) {
    var wk = weekKey(date), we = addDays(wk, 6);
    var dc = ctx(recs, date, date), wc = ctx(recs, wk, we);
    var mk = function (list, c, key, coins) {
      return list.map(function (t) {
        var v = Math.min(t.goal, t.f(c)), id = 'task-' + key + '-' + t.id;
        return { id: id, tid: t.id, key: key, n: t.n, goal: t.goal, v: v, coins: coins, done: v >= t.goal, claimed: !!(Store.get(id) && !Store.get(id).deleted) };
      });
    };
    var daily = mk(pickN(DAILY, 3, 'd' + date).concat([{ id: 'd_meal', n: '餵寵物吃一餐', goal: 1, f: function (c) { return c.meals; } }]), dc, date, DAILY_COINS);
    var fe = festival(date);
    if (fe) {
      var bothToday = dc.logs.some(function (r) { return r.by === 'h'; }) && dc.logs.some(function (r) { return r.by === 'w'; });
      var fid = 'task-' + date + '-fest';
      daily.push({ id: fid, tid: 'fest', key: date, n: fe.n + '限定：兩人今天都記帳', goal: 2, v: (dc.logs.some(function (r) { return r.by === 'h'; }) ? 1 : 0) + (dc.logs.some(function (r) { return r.by === 'w'; }) ? 1 : 0),
        coins: 30, gift: fe.item, done: bothToday, claimed: !!Store.get(fid), fest: 1 });
    }
    var weekly = mk(pickN(WEEKLY, 2, 'w' + wk), wc, wk, WEEKLY_COINS);
    var tk = 'ticket-' + wk;
    return { daily: daily, weekly: weekly, week: wk, ticketReady: weekly.every(function (t) { return t.claimed; }) && !Store.get(tk), ticketId: tk, ticketGot: !!Store.get(tk) };
  }
  function claim(t) {
    if (!t.done || t.claimed) return null;
    var e = addEv(t.id, { t: 'task', key: t.key, tid: t.tid, coins: t.coins });
    if (e && t.gift) addEv('gift-' + t.key + '-' + t.gift, { t: 'gift', item: t.gift, why: '節日任務', coins: 0 });
    return e;
  }

  /* ───────── 成就徽章 ───────── */
  function longestStreak(recs) {
    var days = {}; logEvents(recs, '0000', '9999').forEach(function (r) { days[dayOf(r.createdAt)] = 1; });
    var ks = Object.keys(days).sort(), best = 0, cur = 0, prev = null;
    ks.forEach(function (d) { cur = prev && addDays(prev, 1) === d ? cur + 1 : 1; best = Math.max(best, cur); prev = d; });
    return best;
  }
  var ACH = [
    { id: 'first', n: '第一筆', d: '在 App 裡記下第一筆帳', coins: 20, ic: '✏️', f: function (c) { return c.logs >= 1; } },
    { id: 'rec100', n: '百筆達人', d: '兩人加起來記滿 100 筆', coins: 100, ic: '📒', f: function (c) { return c.logs >= 100; } },
    { id: 'rec500', n: '記帳大師', d: '兩人加起來記滿 500 筆', coins: 300, ic: '📚', f: function (c) { return c.logs >= 500; } },
    { id: 'streak7', n: '一週不間斷', d: '連續 7 天都有記帳', coins: 60, ic: '🔥', f: function (c) { return c.streak >= 7; } },
    { id: 'streak30', n: '一個月不間斷', d: '連續 30 天都有記帳', coins: 200, ic: '🌙', f: function (c) { return c.streak >= 30; } },
    { id: 'streak100', n: '百日之約', d: '連續 100 天都有記帳（金庫小怪獸會出現）', coins: 500, ic: '👾', f: function (c) { return c.streak >= 100; } },
    { id: 'zero1', n: '省錢的一天', d: '第一次零消費打卡', coins: 30, ic: '🐷', f: function (c) { return c.zero >= 1; } },
    { id: 'zero10', n: '省錢高手', d: '零消費打卡 10 次', coins: 120, ic: '💰', f: function (c) { return c.zero >= 10; } },
    { id: 'note50', n: '寫得清清楚楚', d: '50 筆帳有寫備註', coins: 60, ic: '📝', f: function (c) { return c.notes >= 50; } },
    { id: 'save50k', n: '第一個五萬', d: '開始用 App 後存滿 $50,000', coins: 150, ic: '🏦', f: function (c) { return c.saved >= 50000; } },
    { id: 'save200k', n: '二十萬里程碑', d: '開始用 App 後存滿 $200,000', coins: 400, ic: '🏆', f: function (c) { return c.saved >= 200000; } },
    { id: 'target3', n: '存款三連勝', d: '兩人存款目標都達標滿 3 個月', coins: 200, ic: '🎯', f: function (c) { return c.bothMonths >= 3; } },
    { id: 'wishall', n: '全部買齊', d: '待買清單全部買齊（至少買過 5 樣）', coins: 50, ic: '🛒', f: function (c) { return c.wishOpen === 0 && c.wishDone >= 5; } },
    { id: 'shop', n: '第一次逛街', d: '在商店買第一樣東西', coins: 20, ic: '🛍️', f: function (c) { return c.buys >= 1; } },
    { id: 'gacha10', n: '扭蛋迷', d: '轉了 10 次扭蛋', coins: 80, ic: '🎰', f: function (c) { return c.gachas >= 10; } },
    { id: 'adopt', n: '家裡更熱鬧了', d: '家裡有第二隻寵物', coins: 100, ic: '🏠', f: function (c) { return c.pets >= 2; } },
    { id: 'off1', n: '第一次折扣', d: '第一次記下有折扣的帳', coins: 20, ic: '🏷️', f: function (c) { return c.offN >= 1; } },
    { id: 'off1k', n: '折扣達人', d: '折扣累積省下 $1,000', coins: 80, ic: '✂️', f: function (c) { return c.offSum >= 1000; } },
    { id: 'dinner7', n: '一起顧家', d: '連續 7 天兩個人都有餵晚餐', coins: 100, ic: '🍚', f: function (c) { return c.dinner >= 7; } },
    { id: 'anniv', n: '一起過紀念日', d: '11/6 結婚紀念日兩人都有記帳', coins: 200, ic: '💍', f: function (c) { return c.anniv; } }
  ];
  function achCtx(recs, S) {
    var es = evs(), logs = logEvents(recs, '0000', '9999');
    var L = Money.ledger(recs), months = {};
    recs.forEach(function (r) { if (!r.deleted && r.kind === 'rec' && r.type === 'income' && !r.seed) months[r.forMonth || Money.ym(r.date)] = 1; });
    var both = Object.keys(months).filter(function (m) { return ['h', 'w'].every(function (p) { return Money.deposit(recs, S, p, m, {}).reached; }); }).length;
    var anniv = false, byDay = {};
    logs.forEach(function (r) { var d = dayOf(r.createdAt); if (d.slice(5) === '11-06') { byDay[d] = byDay[d] || {}; byDay[d][r.by] = 1; if (byDay[d].h && byDay[d].w) anniv = true; } });
    var wishes = Store.all('wish');
    return {
      logs: logs.length, streak: longestStreak(recs), notes: logs.filter(function (r) { return (r.note || '').trim(); }).length,
      zero: es.filter(function (e) { return e.t === 'zero' && zeroValid(e, recs); }).length,
      saved: Money.savedSince(recs, S.start || '0000'), bothMonths: both,
      wishOpen: wishes.filter(function (w) { return !w.done; }).length, wishDone: wishes.filter(function (w) { return w.done && !w.seed; }).length,
      buys: es.filter(function (e) { return e.t === 'buy'; }).length, gachas: es.filter(function (e) { return e.t === 'gacha'; }).length,
      pets: 1 + Store.all('pet').length, anniv: anniv, L: L, dinner: dinnerStreak(es),
      offN: recs.filter(function (r) { return !r.deleted && r.kind === 'rec' && r.type === 'expense' && +r.off > 0; }).length,
      offSum: recs.reduce(function (s, r) { return s + (!r.deleted && r.kind === 'rec' && r.type === 'expense' ? (+r.off || 0) : 0); }, 0)
    };
  }
  function dinnerStreak(es) {
    var days = {};
    es.forEach(function (e) { if (e.t === 'meal' && e.slot === 'd') { days[e.date] = days[e.date] || {}; days[e.date][e.who] = 1; } });
    var ks = Object.keys(days).filter(function (d) { return days[d].h && days[d].w; }).sort(), best = 0, cur = 0, prev = null;
    ks.forEach(function (d) { cur = prev && addDays(prev, 1) === d ? cur + 1 : 1; best = Math.max(best, cur); prev = d; });
    return best;
  }
  /* 檢查成就，新達成的自動領（回傳新拿到的） */
  function checkAch(recs, S) {
    var c = achCtx(recs, S), got = [];
    ACH.forEach(function (a) {
      if (Store.get('ach-' + a.id)) return;
      if (a.f(c)) { var e = addEv('ach-' + a.id, { t: 'ach', aid: a.id, coins: a.coins }); if (e) got.push(a); }
    });
    return got;
  }
  function badges() { return ACH.map(function (a) { var e = Store.get('ach-' + a.id); return Object.assign({ got: !!e, at: e ? e.createdAt : 0 }, a); }); }

  /* ───────── 零消費打卡 ───────── */
  function zeroState(recs, me, date, hour) {
    var id = 'zero-' + date + '-' + me, e = Store.get(id);
    var spent = recs.some(function (r) { return !r.deleted && r.kind === 'rec' && r.type === 'expense' && !r.seed && r.by === me && r.date === date; });
    return { id: id, done: !!e && !spent, canceled: !!e && spent, can: !e && !spent && hour >= 20 };
  }
  function zeroCheckin(me, date) { return addEv('zero-' + date + '-' + me, { t: 'zero', date: date, who: me }); }

  /* ───────── 寵物：清單、成長、進化 ───────── */
  var SPECIES = [
    ['abyssinian', '阿比西尼亞貓'], ['cat', '橘貓'], ['munchkin-cream', '曼赤肯（奶油白）'], ['munchkin-graywhite', '曼赤肯（灰白）'], ['munchkin-calico', '曼赤肯（三花）'],
    ['shiba', '柴犬'], ['bordercollie', '邊境牧羊犬'], ['hamster', '黃金鼠'], ['djungarian', '三線鼠'], ['cockatiel', '玄鳳鸚鵡'], ['budgie', '虎皮鸚鵡']
  ];
  var RARE = [['blackcat', '黑貓'], ['ragdoll', '布偶貓'], ['british', '英國短毛貓'], ['corgi', '柯基'], ['golden', '黃金獵犬'], ['guineapig', '天竺鼠'], ['lop', '垂耳兔'], ['javasparrow', '文鳥'], ['monster', '金庫小怪獸']];
  var HAS_ART = function (sp) { var m = window.Room && Room.manifest && Room.manifest(); return !!(m && (m[sp + '/sit-open'] || m[sp + '/sit-front'])); };
  var FUTURE_ALL = ['黃金獵犬', '天竺鼠', '垂耳兔', '文鳥', '金庫小怪獸'];
  function future() { return RARE.filter(function (r) { return !HAS_ART(r[0]); }).map(function (r) { return r[1]; }); }
  function rareReady() { return RARE.filter(function (r) { return r[0] !== 'monster' && HAS_ART(r[0]); }); }
  function pets(S) {
    var list = [];
    if (S && S.pet) list.push(Object.assign({ id: 'main', main: true, active: true }, S.pet));
    Store.all('pet').sort(function (a, b) { return a.createdAt - b.createdAt; }).forEach(function (p) { list.push(Object.assign({}, p)); });
    return list;
  }
  function activePets(S) { return pets(S).filter(function (p) { return p.active; }).slice(0, 3); }
  function savePet(p, patch) {
    if (p.main) { var S = Store.settings(); Store.put({ id: 'settings', pet: Object.assign({}, S.pet, patch) }); }
    else Store.put(Object.assign({ id: p.id }, patch));
  }
  function adoptSlots(recs, S) {
    var saved = Money.savedSince(recs, S.start || '0000');
    var earned = 1 + Math.floor(saved / 50000), adopted = pets(S).filter(function (p) { return !p.gacha; }).length;
    return { saved: saved, earned: earned, left: Math.max(0, earned - adopted), next: (Math.floor(saved / 50000) + 1) * 50000 };
  }
  function adopt(species, name, how) {
    var act = activePets(Store.settings()).length < 3;
    return Store.put({ kind: 'pet', species: species, name: name, born: dayOf(Date.now()), active: act, gacha: how === 'gacha', wear: '' });
  }
  function ageDays(p, date) { return Math.max(0, Math.round((new Date(date) - new Date(p.born || date)) / DAY)); }
  function stage(p, date) {
    var a = ageDays(p, date);
    if (a < 30) return { k: 'baby', n: '幼年', scale: .8, next: 30 - a };
    if (a < 90) return { k: 'teen', n: '少年', scale: .9, next: 90 - a };
    return { k: 'adult', n: '成年', scale: 1, next: 0 };
  }
  var EVO = { guard: { n: '金庫守護型', wear: 'e_badge' }, foodie: { n: '美食家型', wear: 'e_bib' }, life: { n: '生活達人型', wear: 'e_apron' } };
  /* 長到成年時，看前 3 個月的花錢習慣決定（定了就不變） */
  function decideEvo(p, recs, S, date) {
    if (p.evo || stage(p, date).k !== 'adult') return null;
    var adultDay = addDays(p.born, 90), m = Money.ym(adultDay), tg = 0, dn = 0, food = 0, tot = 0;
    for (var i = 1; i <= 3; i++) {
      var y = m.split('-').map(Number), x = new Date(y[0], y[1] - 1 - i, 1), k = x.getFullYear() + '-' + ('0' + (x.getMonth() + 1)).slice(-2);
      ['h', 'w'].forEach(function (pp) { var dp = Money.deposit(recs, S, pp, k, {}); tg += dp.target; dn += dp.done; });
      recs.forEach(function (r) { if (!r.deleted && r.kind === 'rec' && r.type === 'expense' && r.owner === 'shared' && !r.big && Money.ym(r.date) === k) { tot += +r.amount; if (r.cat === 'food') food += +r.amount; } });
    }
    var evo = tg > 0 && dn >= tg ? 'guard' : tot > 0 && food / tot >= .35 ? 'foodie' : 'life';
    savePet(p, { evo: evo });
    return evo;
  }

  /* ───────── 扭蛋 ───────── */
  var GACHA_COST = 100;
  var ODDS = [['pet', 5, '稀有寵物'], ['wear', 25, '穿戴配件'], ['item', 50, '家具裝飾'], ['coins', 20, '金幣 30～150']];
  function gacha(S, useTicket) {
    var r = Math.random() * 100, acc = 0, kind = 'coins';
    for (var i = 0; i < ODDS.length; i++) { acc += ODDS[i][1]; if (r < acc) { kind = ODDS[i][0]; break; } }
    var prize;
    var owned = {}; pets(S).forEach(function (p) { owned[p.species] = 1; });
    var rnd = function (a) { return a[Math.floor(Math.random() * a.length)]; };
    if (kind === 'pet') {
      var left = SPECIES.concat(rareReady()).filter(function (s) { return !owned[s[0]]; });
      prize = left.length ? { type: 'pet', key: rnd(left)[0] } : { type: 'coins', coins: 300, dup: 1 };
    } else if (kind === 'wear') {
      var ws = Object.keys(ITEMS).filter(function (k) { return ITEMS[k].t === 'wear' && ITEMS[k].price; });
      var k = rnd(ws); prize = owns(k) ? { type: 'coins', coins: 50, dup: k } : { type: 'item', key: k };
    } else if (kind === 'item') {
      var fs = Object.keys(ITEMS).filter(function (k) { var t = ITEMS[k].t; return ITEMS[k].price && (t === 'furn' || t === 'flat' || t === 'wall' || t === 'wallp' || t === 'floorp'); });
      var k2 = rnd(fs); prize = (ITEMS[k2].t === 'wallp' || ITEMS[k2].t === 'floorp') && owns(k2) ? { type: 'coins', coins: 60, dup: k2 } : { type: 'item', key: k2 };
    } else prize = { type: 'coins', coins: 30 + 10 * Math.floor(Math.random() * 13) };
    var e = addEv(null, { t: 'gacha', prize: prize, ticket: !!useTicket, coins: (useTicket ? 0 : -GACHA_COST) + (prize.type === 'coins' ? prize.coins : 0) });
    if (prize.type === 'pet') adopt(prize.key, labelOf(prize.key), 'gacha');
    return prize;
  }
  function labelOf(sp) { var x = SPECIES.concat(RARE).filter(function (s) { return s[0] === sp; })[0]; return x ? x[1].replace(/（.*/, '') : sp; }

  /* ───────── 節日 ───────── */
  var LUNAR = { // 過年（大年初一）、中秋
    2026: ['2026-02-17', '2026-09-25'], 2027: ['2027-02-06', '2027-09-15'], 2028: ['2028-01-26', '2028-10-03'], 2029: ['2029-02-13', '2029-09-22'],
    2030: ['2030-02-03', '2030-09-12'], 2031: ['2031-01-23', '2031-10-01'], 2032: ['2032-02-11', '2032-09-19']
  };
  function festival(date, S) {
    var md = date.slice(5), y = date.slice(0, 4), L = LUNAR[y] || [];
    S = S || Store.settings() || {};
    if (md === '11-06') return { id: 'anniv', n: '結婚紀念日', item: 'wreath', decor: 'wreath', birthday: 'pet', msg: '今天是結婚紀念日，也是寵物的生日！' };
    if (md === '02-14') return { id: 'val', n: '情人節', item: 'heartb', decor: 'heart', msg: '情人節快樂！' };
    if (md === '03-31') return { id: 'bd-h', n: N(S, 'h') + '生日', item: 'cake', decor: 'cake', birthday: 'h', msg: '祝' + N(S, 'h') + '生日快樂！' };
    if (md === '05-23') return { id: 'bd-w', n: N(S, 'w') + '生日', item: 'cake', decor: 'cake', birthday: 'w', msg: '祝' + N(S, 'w') + '生日快樂！' };
    if (L[0] && date >= L[0] && date <= addDays(L[0], 2)) return { id: 'cny', n: '過年', item: 'lantern', decor: 'lantern', msg: '新年快樂！' };
    if (L[1] === date) return { id: 'moon', n: '中秋節', item: 'moonlamp', decor: 'moon', msg: '中秋節快樂！' };
    return null;
  }
  function N(S, p) { return (S && S.names && S.names[p]) || (p === 'h' ? '苰栯' : '韻雯'); }

  /* ───────── 回娘家：兩人都 14 天沒記帳；回來要兩人加起來記 5 筆 ───────── */
  function awayState(recs, S, now) {
    if (S && S.vacation && S.vacation.on) return { away: false };
    var logs = logEvents(recs, '0000', '9999').sort(function (a, b) { return a.createdAt - b.createdAt; });
    var start = S && S.start ? new Date(S.start + 'T00:00:00').getTime() : (logs[0] ? logs[0].createdAt : now);
    var last = start, away = null, count = 0;
    logs.forEach(function (r) {
      if (away) { if (r.createdAt - last >= 14 * DAY) count = 0; count++; if (count >= 5) { away = null; count = 0; } last = r.createdAt; return; }
      if (r.createdAt - last >= 14 * DAY) { away = last + 14 * DAY; count = 1; if (count >= 5) { away = null; count = 0; } }
      last = r.createdAt;
    });
    if (!away && now - last >= 14 * DAY) { away = last + 14 * DAY; count = 0; }
    return away ? { away: true, since: away, count: count, need: 5 - count } : { away: false };
  }

  /* ───────── 月底寵物日記（固定句型套數字，不用 AI、不外傳） ───────── */
  var DIARY = {
    open: ['今天是{m}月的最後一天，{p}翻開日記本。', '{m}月要結束了，{p}趴在窗邊想了想這個月。', '{p}咬著鉛筆，寫下{m}月的日記。', '{m}月過得好快，{p}把這個月的事記下來。'],
    logs: ['這個月{h}和{w}一共記了 {n} 次帳，{p}每次都有被餵到。', '{n} 次記帳！{p}覺得自己被照顧得好好的。', '這個月記了 {n} 次帳，其中{top}最常記。'],
    few: ['這個月記帳的次數比較少，{p}抱著碗等了好幾天。', '這個月只記了 {n} 次帳，{p}有點想念大家。'],
    spend: ['家裡這個月一起花了 ${s}，最多的是{cat}（${cs}）。', '這個月共同開銷 ${s}，{cat}花得最多。'],
    under: ['預算還有剩，{p}開心地轉了三圈。', '這個月沒有超過預算，{p}覺得大家好厲害。'],
    over: ['這個月比預算多了一點，{p}決定下個月幫忙盯著。', '預算有點不夠用，{p}說沒關係，下個月一起加油。'],
    dep: ['{h}和{w}一起存了 ${d} 進基金，金庫又變胖了。', '這個月存進基金 ${d}，{p}偷偷數了好幾遍。'],
    nodep: ['這個月還沒有存款，{p}幫大家把小豬撲滿擦亮了。'],
    zero: ['有 {z} 天零消費，{p}給了大家一個大大的讚。'],
    streak: ['最長連續記帳 {k} 天，{p}覺得很驕傲。'],
    close: ['下個月也要一起好好過喔！', '{p}打了一個大哈欠，晚安。', '寫完了，{p}要去睡覺了。', '期待下個月的冒險！']
  };
  function diary(recs, S, month, petName) {
    var y = month.split('-').map(Number), from = month + '-01', to = dayOf(new Date(y[0], y[1], 0).getTime());
    var logs = logEvents(recs, from, to), per = { h: 0, w: 0 };
    logs.forEach(function (r) { if (per[r.by] !== undefined) per[r.by]++; });
    var used = Money.dailyShared(recs, month), budget = (S.budgets && S.budgets[month]) || S.budget || 0, byCat = {};
    recs.forEach(function (r) { if (!r.deleted && r.kind === 'rec' && r.type === 'expense' && r.owner === 'shared' && !r.big && Money.ym(r.date) === month) byCat[r.cat] = (byCat[r.cat] || 0) + +r.amount; });
    var topCat = Object.keys(byCat).sort(function (a, b) { return byCat[b] - byCat[a]; })[0];
    var dep = 0; recs.forEach(function (r) { if (!r.deleted && r.kind === 'rec' && r.type === 'income' && (r.payer === 'h' || r.payer === 'w') && Money.ym(r.date) === month) dep += +r.amount; });
    var zero = evs().filter(function (e) { return e.t === 'zero' && e.date >= from && e.date <= to && zeroValid(e, recs); }).length;
    var days = {}; logs.forEach(function (r) { days[dayOf(r.createdAt)] = 1; });
    var best = 0, cur = 0, prev = null; Object.keys(days).sort().forEach(function (d) { cur = prev && addDays(prev, 1) === d ? cur + 1 : 1; best = Math.max(best, cur); prev = d; });
    var V = { m: y[1], p: petName, h: N(S, 'h'), w: N(S, 'w'), n: logs.length, top: per.h >= per.w ? N(S, 'h') : N(S, 'w'), s: fmt(used.daily),
      cat: topCat ? (CATNAME[topCat] || '其他') : '', cs: topCat ? fmt(byCat[topCat]) : '0', d: fmt(dep), z: zero, k: best };
    var pick = function (arr, salt) { return arr[hash(month + salt) % arr.length].replace(/\{(\w+)\}/g, function (_, k) { return V[k]; }); };
    var lines = [pick(DIARY.open, 'o'), pick(logs.length >= 15 ? DIARY.logs : DIARY.few, 'l')];
    if (used.daily > 0 && topCat) lines.push(pick(DIARY.spend, 's'));
    if (budget) lines.push(pick(used.daily <= budget ? DIARY.under : DIARY.over, 'b'));
    lines.push(pick(dep > 0 ? DIARY.dep : DIARY.nodep, 'd'));
    if (zero) lines.push(pick(DIARY.zero, 'z'));
    if (best >= 3) lines.push(pick(DIARY.streak, 'k'));
    lines.push(pick(DIARY.close, 'c'));
    return { month: month, lines: lines, logs: logs.length, spent: used.daily, dep: dep };
  }
  var CATNAME = {};
  function fmt(n) { return Math.round(Math.abs(n)).toLocaleString('en-US'); }

  /* ───────── 程式畫的圖：節日裝飾、穿戴 ───────── */
  var SVGS = {
    lantern: '<path d="M13 0v5" stroke="#8C6A55" stroke-width="1.4"/><rect x="8" y="4" width="10" height="3" rx="1" fill="#D9A43C"/><ellipse cx="13" cy="19" rx="12" ry="12.5" fill="#E2504A"/><path d="M13 6.5v25M6 9q-3 10 0 20M20 9q3 10 0 20" stroke="#B83A35" stroke-width="1.1" fill="none"/><rect x="8" y="30" width="10" height="3" rx="1" fill="#D9A43C"/><path d="M11 33v6M13 33v7M15 33v6" stroke="#E8B547" stroke-width="1.2"/><ellipse cx="9" cy="14" rx="2.5" ry="4" fill="#fff" opacity=".25"/>',
    heartb: '<path d="M12 40q-3 6 1 12" stroke="#8C6A55" stroke-width="1" fill="none"/><path d="M12 38s-11-6.5-11-15A6 6 0 0 1 12 19.5 6 6 0 0 1 23 23c0 8.5-11 15-11 15z" fill="#EE7F9C"/><path d="M6 22a3 3 0 0 1 3-2.5" stroke="#FFD3DE" stroke-width="1.6" stroke-linecap="round" fill="none"/><path d="M10.5 38.5l1.5 2 1.5-2z" fill="#D85F80"/>',
    moonlamp: '<rect x="11" y="22" width="4" height="7" fill="#B98E63"/><ellipse cx="13" cy="29" rx="7" ry="2" fill="#A07A52"/><circle cx="13" cy="12" r="11" fill="#FFE9A8"/><circle cx="17" cy="9" r="11" fill="#FFF8E2" opacity=".0"/><circle cx="9" cy="9" r="2" fill="#F2D27A"/><circle cx="16" cy="15" r="1.6" fill="#F2D27A"/><circle cx="13" cy="12" r="13" fill="#FFE9A8" opacity=".25"/>',
    cake: '<ellipse cx="13" cy="22" rx="12" ry="2.5" fill="#E8DCCB"/><rect x="3" y="11" width="20" height="10" rx="2" fill="#F7C9D4"/><path d="M3 14q2.5 3 5 0t5 0 5 0 5 0" fill="#fff"/><rect x="12" y="4" width="2" height="7" fill="#8FB3DE"/><path d="M13 0.5q2 2 0 3.5-2-1.5 0-3.5z" fill="#F4B948"/>',
    wreath: '<circle cx="17" cy="17" r="13" fill="none" stroke="#7DBB86" stroke-width="5"/><g fill="#EE8FA8"><circle cx="17" cy="4.5" r="2.6"/><circle cx="28.5" cy="12" r="2.4"/><circle cx="26" cy="26" r="2.6"/><circle cx="8" cy="26" r="2.4"/><circle cx="5.5" cy="12" r="2.6"/></g><g fill="#FFF1C9"><circle cx="23" cy="6.5" r="1.8"/><circle cx="30" cy="19.5" r="1.8"/><circle cx="17" cy="30" r="1.8"/><circle cx="4" cy="19.5" r="1.8"/><circle cx="10.5" cy="6.5" r="1.8"/></g><path d="M13 29l4 5 4-5" fill="#F4B948"/>'
  };
  // 穿戴：以寵物圖的寬 w、高 h 為準，畫在脖子或頭上（座標原點在腳下中間）
  function wearSvg(key, w, h) {
    var it = ITEMS[key]; if (!it) return '';
    var c = it.c, nx = 0, ny = -h * .5, s = w / 60;
    switch (it.wear) {
      case 'scarf': return '<g transform="translate(' + nx + ' ' + ny + ') scale(' + s + ')"><path d="M-13 -2q13 7 26 0l1 5q-14 7-28 0z" fill="' + c + '" stroke="#8C6A55" stroke-opacity=".35"/><path d="M5 3l3 11 5-2-3-10z" fill="' + c + '" stroke="#8C6A55" stroke-opacity=".35"/></g>';
      case 'bow': return '<g transform="translate(' + nx + ' ' + ny + ') scale(' + s + ')"><path d="M0 0l-10-6v12zM0 0l10-6v12z" fill="' + c + '" stroke="#8C6A55" stroke-opacity=".35"/><circle r="2.8" fill="' + c + '" stroke="#8C6A55" stroke-opacity=".4"/></g>';
      case 'hat': return '<g transform="translate(' + (w * .05) + ' ' + (-h * .93) + ') scale(' + s + ') rotate(-12)"><path d="M-8 4L0 -16 8 4z" fill="' + c + '" stroke="#8C6A55" stroke-opacity=".4"/><path d="M-5 -3l9 2M-2.5 -9l6 1.2" stroke="#fff" stroke-width="1.6" opacity=".8"/><circle cy="-17" r="2.6" fill="#F4B948"/><ellipse cy="4" rx="9.5" ry="2.4" fill="' + c + '"/></g>';
      case 'badge': return '<g transform="translate(' + nx + ' ' + (ny + 2) + ') scale(' + s + ')"><path d="M-12 -2q12 6 24 0" stroke="#C98A20" stroke-width="2" fill="none"/><circle cy="6" r="5.5" fill="#F7C04F" stroke="#C98A20"/><path d="M0 9s-3-1.8-3-4a1.7 1.7 0 0 1 3-1 1.7 1.7 0 0 1 3 1c0 2.2-3 4-3 4z" fill="#FFF1C9"/></g>';
      case 'bib': return '<g transform="translate(' + nx + ' ' + ny + ') scale(' + s + ')"><path d="M-10 -2q10 5 20 0q1 12-10 14-11-2-10-14z" fill="#fff" stroke="#8C6A55" stroke-opacity=".4"/><circle cx="-3" cy="5" r="1.4" fill="#EE8FA8"/><circle cx="3" cy="7" r="1.4" fill="#8FB3DE"/></g>';
      case 'xhat': return '<g transform="translate(' + (w * .04) + ' ' + (-h * .92) + ') scale(' + s + ') rotate(-14)"><path d="M-10 3Q-3-14 8-15Q4-8 9 3z" fill="' + c + '" stroke="#8C6A55" stroke-opacity=".4"/><path d="M8-15q4 1 5 5" stroke="' + c + '" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="13" cy="-9" r="3.4" fill="#fff" stroke="#8C6A55" stroke-opacity=".3"/><rect x="-12" y="1" width="23" height="6" rx="3" fill="#fff" stroke="#8C6A55" stroke-opacity=".3"/></g>';
      case 'antler': return '<g transform="translate(0 ' + (-h * .9) + ') scale(' + s + ')" stroke="' + c + '" stroke-width="2.6" stroke-linecap="round" fill="none"><path d="M-6 2q-3-8-9-12M-11 -5l-5 1M-13 -8l-2-5"/><path d="M6 2q3-8 9-12M11 -5l5 1M13 -8l2-5"/></g>';
      case 'ingot': return '<g transform="translate(' + nx + ' ' + ny + ') scale(' + s + ')"><path d="M-12 -2q12 6 24 0" stroke="#C9302C" stroke-width="1.8" fill="none"/><path d="M-6 4q6-4 12 0l-2 5h-8z" fill="' + c + '" stroke="#B9851E"/><ellipse cy="3.6" rx="3" ry="1.6" fill="#FFE08A"/></g>';
      case 'cape': return '<g transform="translate(' + nx + ' ' + (ny - 1) + ') scale(' + s + ')"><path d="M-13 -1q13 6 26 0l4 15q-17 6-34 0z" fill="' + c + '" stroke="#8C6A55" stroke-opacity=".4"/><circle cy="2.5" r="2.4" fill="#F2B935"/><path d="M-6 9l2 2M4 10l2-2" stroke="#F2B935" stroke-width="1.2"/></g>';
      case 'apron': return '<g transform="translate(' + nx + ' ' + (ny + 3) + ') scale(' + s + ')"><path d="M-9 0h18l-2 16h-14z" fill="' + c + '" stroke="#8C6A55" stroke-opacity=".4"/><rect x="-4" y="6" width="8" height="5" rx="1" fill="#fff" opacity=".7"/><path d="M-9 0q-4-4-2-8M9 0q4-4 2-8" stroke="' + c + '" stroke-width="1.6" fill="none"/></g>';
    }
    return '';
  }
  function itemIcon(k) {   // 商店、背包用的小圖
    var it = ITEMS[k]; if (!it) return '';
    if (it.art) return '<img src="' + it.art[0] + '" alt="">';
    if (it.svg) return '<svg viewBox="0 0 ' + it.w + ' ' + it.h + '">' + SVGS[it.svg] + '</svg>';
    if (it.t === 'wear') return '<svg viewBox="-30 -64 60 70">' + wearSvg(k, 60, 60) + '</svg>';
    if (it.t === 'snack') return '<svg viewBox="0 0 24 24">' + ({ sn_fish: '<path d="M3 12c3.2-5 10-5.8 14-1l4-3.2v8.4l-4-3.2c-4 4.8-10.8 4-14-1z" fill="#C9A27A"/><circle cx="8" cy="11.2" r="1.2" fill="#5A4636"/>', sn_paste: '<rect x="7" y="3" width="10" height="18" rx="3" fill="#F7C9D4"/><rect x="7" y="3" width="10" height="5" rx="2" fill="#EE8FA8"/><path d="M9.5 12h5M9.5 15h5" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/>', sn_cookie: '<path d="M12 4l2.2 2.6 3.4-.5.4 3.4 2.8 2-2 2.8.4 3.4-3.4.4-2 2.8-2.8-2-3.4.4-.4-3.4-2.8-2 2-2.8-.4-3.4 3.4.4z" fill="#E3B26F"/><circle cx="10" cy="10" r="1" fill="#8C6A55"/><circle cx="14" cy="13" r="1" fill="#8C6A55"/>' })[k] + '</svg>';
    if (it.t === 'wallp' || it.t === 'floorp') return '<svg viewBox="0 0 24 24"><rect x="2" y="2" width="20" height="20" rx="5" fill="' + it.c + '"/><rect x="2" y="2" width="20" height="20" rx="5" fill="url(#pat-' + k + '-I)" opacity=".9"/></svg>';
    return '';
  }

  return {
    ITEMS: ITEMS, SHOP_TABS: SHOP_TABS, geomOf: geomOf, shopTab: shopTab, ROOMS: ROOMS, roomsOpen: roomsOpen, layout: layout, saveLayout: saveLayout,
    balance: balance, inventory: inventory, placedCount: placedCount, owns: owns, buy: buy, tickets: tickets, addEv: addEv,
    tasks: tasks, claim: claim, petBuff: petBuff, FEED: FEED, MEALS: MEALS, mealSlot: mealSlot, nextMeal: nextMeal, fedBy: fedBy, feedMeal: feedMeal, fullness: fullness, feedRewards: feedRewards, superDayCount: superDayCount, bowlLevel: bowlLevel, currentEvent: currentEvent, nextEvent: nextEvent, eventStamps: eventStamps, checkEvent: checkEvent, markLogin: markLogin, practice: practice, playDays: playDays, checkAch: checkAch, badges: badges, zeroState: zeroState, zeroCheckin: zeroCheckin, ZERO_COINS: ZERO_COINS,
    SPECIES: SPECIES, RARE: RARE, future: future, rareReady: rareReady, hasArt: HAS_ART, pets: pets, activePets: activePets, savePet: savePet, adopt: adopt, adoptSlots: adoptSlots,
    stage: stage, ageDays: ageDays, EVO: EVO, decideEvo: decideEvo, GACHA_COST: GACHA_COST, ODDS: ODDS, gacha: gacha, labelOf: labelOf,
    festival: festival, awayState: awayState, diary: diary, CATNAME: CATNAME, SVGS: SVGS, wearSvg: wearSvg, itemIcon: itemIcon,
    weekKey: weekKey, addDays: addDays, logEvents: logEvents
  };
})();
