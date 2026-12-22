const T = 24, SPAN = 1200, HOP = .125, MAX_LIFE = 3;
const HELMET_CHANCE = .3; // 週二到週五，每關出現安全帽的機率
const $ = id => document.getElementById(id);
const canvas = $('view'), ctx = canvas.getContext('2d');
const DAYS = ['週一', '週二', '週三', '週四', '週五'];
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

// S 人行道　R 車道　T 鐵軌　P 路邊停車格（下面一定要接 S）。由下往上排列。
// traps：phone 低頭族人數、dog 流浪狗隻數、bird 會不會有鳥大便；開車門跟著 P 出現。
const LEVELS = [
  { name: '住宅區', plan: 'SRRSRRS', speed: 46, time: 25, kinds: ['red', 'blue', 'cream', 'taxi'], gap: [84, 150], tip: '避開車子，走到公司門口打卡！' },
  { name: '機車大軍', plan: 'SRRRSRRSRRS', speed: 62, time: 35, traps: { phone: 2, bird: true }, kinds: ['scootA', 'scootB', 'scootC', 'scootA', 'taxi'], gap: [66, 128], tip: '小心低頭族擋路，看到地上有影子快閃開。' },
  { name: '下雨天', plan: 'SRRSPRRRSSPRRS', speed: 60, time: 42, traps: { phone: 2 }, kinds: ['blue', 'cream', 'truck', 'taxi', 'scootB'], gap: [78, 140], rain: true, tip: '路邊車子閃黃燈，就是要開門了！' },
  { name: '平交道', plan: 'SRRSTSRRRSTTSRRS', speed: 64, time: 50, traps: { phone: 1, dog: 2, bird: true }, kinds: ['red', 'bus', 'truck', 'taxi', 'scootC'], gap: [80, 140], tip: '別吵醒流浪狗，警示燈閃了別上鐵軌。' },
  { name: '最後衝刺', plan: 'SRRRSTSRRRRSPRRRSTSPRRS', speed: 74, time: 60, traps: { phone: 2, dog: 2, bird: true }, kinds: ['boss', 'scootA', 'bus', 'scootB', 'taxi', 'truck'], gap: [74, 130], rain: true, tip: '老闆的車也在路上，快！' },
];

let view = { w: 300, h: 300, s: 2, half: 5 };
let G = null, cam = { x: 0, y: 0 }, clockT = 0, last = 0, overlay = false, shake = 0;
const store = { get(k, d) { try { return localStorage.getItem('zoker-hop:' + k) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('zoker-hop:' + k, v); } catch {} } };
const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0];
const hash = (a, b) => { let n = Math.imul(a, 374761393) + Math.imul(b, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };

// 欄位的水平位置；最外側那一欄貼齊畫面邊緣。
const colX = c => Math.sign(c) * Math.min(Math.abs(c) * T, view.w / 2 - 10);

function buildLevel(day, week) {
  const L = LEVELS[day], boost = 1 + (week - 1) * .18, rows = [];
  let group = 0;
  const add = (type, more) => rows.push({ type, props: {}, items: {}, group, ...more });
  add('safe', { start: true });
  for (const ch of L.plan) {
    if (ch === 'S') { group++; add('safe'); }
    else if (ch === 'P') add('lot', { parked: parkCars() });
    else if (ch === 'T') add('rail', { dir: Math.random() < .5 ? 1 : -1, t: rnd(1, 4), period: rnd(4.6, 6), x: null });
    else {
      const prev = rows[rows.length - 1], first = prev.type !== 'road';
      const dir = first ? (Math.random() < .5 ? 1 : -1) : (Math.random() < .75 ? -prev.dir : prev.dir);
      const cars = []; let x = 0;
      while (true) { const kind = pick(L.kinds), w = ART.cars[kind].w, need = w + rnd(...L.gap); if (x + need > SPAN) break; cars.push({ kind, w, x: x + w / 2 }); x += need; }
      const stretch = SPAN / x; cars.forEach(c => c.x *= stretch);
      add('road', { dir, speed: L.speed * boost * rnd(.8, 1.3), cars, off: rnd(0, SPAN) });
    }
  }
  group++; add('goal');
  const top = rows.length - 1;
  // 安全島上的障礙物；中間一欄永遠留空，保證走得過去。
  const belowLot = r => rows[r + 1]?.type === 'lot';
  rows.forEach((row, r) => {
    if (row.type === 'lot') for (const k of row.parked) row.props[k.c] = row.props[k.c + 1] = 'parked';
    if (row.type !== 'safe') return;
    for (let c = -26; c <= 26; c++) {
      if (Math.abs(c) === view.half || (belowLot(r) && Math.abs(c) < view.half)) continue; // 停車格前要能橫著走
      if (Math.abs(c) < 2 && row.start) continue;
      if (c && Math.random() < (Math.abs(c) > view.half ? .4 : .17)) row.props[c] = pick(rows[r + 1].type === 'safe' || rows[r + 1].type === 'goal' ? ['tree', 'tree', 'bush', 'vending', 'mailbox', day === 3 ? 'tree2' : 'tree'] : ['bush', 'bush', 'cone', 'cat']); // 緊鄰車道只放矮的，才不會擋住來車
    }
    if (L.rain && !row.start) for (let i = 0; i < 2; i++) { const c = Math.round(rnd(-4, 4)); if (!row.props[c]) (row.puddle ??= {})[c] = 1; }
  });
  addWalkers(rows, L.traps || {}, r => rows[r].type === 'safe' && !rows[r].start && !belowLot(r));
  for (let i = 0; i < 3; i++) for (let k = 0; k < 40; k++) { const r = 1 + Math.floor((i + Math.random()) * (top - 1) / 3); if (rows[r].type !== 'rail' && placeItem(rows, r, 'cup')) break; }
  if (day && Math.random() < HELMET_CHANCE) for (let k = 0; k < 40; k++) if (placeItem(rows, 2 + (Math.random() * (top - 3) | 0), 'helmet')) break;
  return { ...L, rows, top };
}
// 停車格：每台車佔兩格，車與車之間留一格通道，最多連停兩台。
function parkCars() {
  const cars = []; let c = -27 + (Math.random() * 3 | 0), run = 0;
  while (c < 26) {
    cars.push({ c, kind: pick(['red', 'blue', 'cream', 'taxi']), t: rnd(1.5, 5), open: 0 }); c += 2;
    if (++run === 2 || Math.random() < .5) { c++; run = 0; }
  }
  return cars;
}
function addWalkers(rows, traps, usable) {
  const free = rows.map((_, r) => r).filter(usable).sort(() => Math.random() - .5);
  const clear = row => { for (let c = -6; c <= 6; c++) delete row.props[c]; };
  for (let i = 0; i < (traps.dog || 0) && free.length; i++) { const row = rows[free.pop()]; clear(row); row.dog = { x: pick([-4, -3, 3, 4]) * T, state: 'sleep', t: 0, dir: 1 }; }
  for (let i = 0; i < (traps.phone || 0) && free.length; i++) { const row = rows[free.pop()], mid = Math.round(rnd(-1, 1)) * T; clear(row); row.phone = { x: mid + pick([-2, 2]) * T, lo: mid - 3 * T, hi: mid + 3 * T, dir: pick([-1, 1]), look: Math.random() * 2 | 0 }; }
}
function placeItem(rows, r, kind) {
  const row = rows[r]; if (!row || row.type === 'lot') return false;
  const c = Math.round(rnd(-4, 4));
  if (row.items[c] || row.puddle?.[c]) return false;
  for (const [dr, dc] of [[0, 0], [0, 1], [0, -1], [1, 0], [-1, 0]]) if (rows[r + dr] && rows[r + dr].type !== 'lot') delete rows[r + dr].props[c + dc];
  row.items[c] = { kind, used: false }; return true;
}

function newRun() { G = { day: 0, week: 1, score: 0, lives: MAX_LIFE, punches: [], state: 'play' }; startDay(); }
function startDay() {
  const lv = buildLevel(G.day, G.week);
  Object.assign(G, { lv, time: lv.time, cups: 0, shield: G.shield || false, best: 0, check: 0, clean: true, dayStart: G.score, state: 'play', fx: [], drops: [], birdT: 3, warned: false,
    p: { c: 0, r: 0, fc: 0, fr: 0, t: 1, face: 'front', dir: 1, inv: 0, hurt: 0, queue: null, slide: false } });
  cam.y = null; cam.x = 0; Sound.tempo = 1; toast(`${DAYS[G.day]}：${lv.name}。${lv.tip}`, 3200); updateHud(true);
}

const DIRS = { up: [0, 1], down: [0, -1], left: [-1, 0], right: [1, 0] };
function input(dir) {
  if (overlay || document.body.dataset.screen !== 'play' || G.state !== 'play') return;
  const p = G.p; if (p.hurt > 0) return;
  if (p.t < 1) { p.queue = dir; return; }
  move(dir);
}
function carAt(row, x, pad) { if (row.type !== 'road') return null; return row.cars.find(c => Math.abs(carX(row, c) - x) < c.w / 2 + pad) || null; }
function carX(row, c) { return (((c.x + row.off * row.dir) % SPAN) + SPAN) % SPAN - SPAN / 2; }
function move(dir, slide) {
  const p = G.p, [dc, dr] = DIRS[dir], c = p.c + dc, r = p.r + dr;
  p.face = dir === 'up' ? 'back' : dir === 'down' ? 'front' : 'side'; if (dc) p.dir = dc;
  const row = G.lv.rows[r];
  const blocked = !row || Math.abs(c) > view.half || row.props[c] || trapBlocks(r, c);
  if (blocked) { if (!slide) { Sound.bump(); p.nudge = .08; } return false; }
  Object.assign(p, { fc: p.c, fr: p.r, c, r, t: 0, slide: !!slide, lastDir: dir });
  if (!slide) Sound.hop(); return true;
}
function trapBlocks(r, c) {
  const row = G.lv.rows[r], x = colX(c), lot = G.lv.rows[r + 1];
  if (row.phone && Math.abs(row.phone.x - x) < 18) return true;
  if (row.dog && row.dog.state === 'sleep' && Math.abs(row.dog.x - x) < 16) return true;
  return lot?.type === 'lot' && lot.parked.some(k => k.open > 0 && k.c + 1 === c);
}
const DOOR_WARN = 1.1, DROP_TIME = 1.1;
function traps(dt) {
  const p = G.p, at = p.t < .5 ? p.fr : p.r, px = colX(p.fc) + (colX(p.c) - colX(p.fc)) * p.t, near = r => Math.abs(r - at) < 6;
  G.lv.rows.forEach((row, r) => {
    const here = r === at, w = row.phone, d = row.dog;
    if (w) { // 低頭族：慢慢來回走，快碰到你才轉身
      if (here && Math.abs(w.x - px) < 20) w.dir = w.x < px ? -1 : 1;
      else if (w.x < w.lo) w.dir = 1; else if (w.x > w.hi) w.dir = -1;
      w.x += w.dir * 20 * dt;
    }
    if (d) {
      d.t -= dt;
      if (d.state === 'sleep') { if (here && d.t <= 0 && p.inv <= 0 && p.hurt <= 0 && Math.abs(d.x - px) < 4.5 * T) { d.state = 'alert'; d.t = .6; Sound.bark(); } }
      else if (d.state === 'alert') { d.dir = px < d.x ? -1 : 1; if (d.t <= 0) { d.state = 'run'; d.t = 2; } }
      else {
        if (here) { if (Math.abs(px - d.x) > 3) d.dir = px < d.x ? -1 : 1; d.x += d.dir * 90 * dt; if (Math.abs(d.x - px) < 13) { hurt('被流浪狗咬到了！'); d.t = 0; } }
        else d.t = Math.min(d.t, .3); // 離開那一排，牠就不追了
        if (d.t <= 0) { d.state = 'sleep'; d.t = 2.5; }
      }
    }
    if (row.parked) for (const k of row.parked) {
      if (k.open > 0) { if ((k.open -= dt) <= 0) k.t = rnd(3.5, 6.5); continue; }
      if ((k.t -= dt) > 0) continue;
      k.open = .9; const x = colX(k.c + 1);
      if (near(r) && Math.abs(x - px) < 5 * T) Sound.door();
      if (at === r - 1 && Math.abs(x - px) < 15) hurt('被車門打到了！');
    }
  });
  if (G.lv.traps?.bird && (G.birdT -= dt) <= 0) {
    G.birdT = rnd(2.6, 4.6);
    const ahead = Math.random() < .3 && G.lv.rows[p.r + 1]; G.drops.push({ r: p.r + (ahead ? 1 : 0), x: colX(p.c), t: DROP_TIME, side: pick([-1, 1]) }); Sound.coo();
  }
  for (const b of G.drops) {
    const was = b.t; b.t -= dt;
    if (was > 0 && b.t <= 0) { Sound.splat(); splash(b.x, -b.r * T + 16, '#fbf6e9'); if (at === b.r && Math.abs(b.x - px) < 13) hurt('被鳥大便打中了！'); }
  }
  G.drops = G.drops.filter(b => b.t > -3);
}
function land() {
  const p = G.p, row = G.lv.rows[p.r], it = row.items[p.c];
  if (p.r > G.best) { G.score += (p.r - G.best) * 10; G.best = p.r; }
  if (row.type === 'safe' && row.group > G.lv.rows[G.check].group) G.check = p.r;
  if (it && !it.used) {
    it.used = true;
    const x = colX(p.c), y = -p.r * T;
    if (it.kind === 'cup') {
      G.cups++; G.score += 50; pop('+50', x, y); Sound.coffee();
    } else if (it.kind === 'helmet') { G.shield = true; Sound.power(); toast('戴上安全帽，可以擋一次撞擊', 2000); }
  }
  updateHud(true);
  if (row.type === 'goal') return finishDay();
  if (row.puddle?.[p.c] && !p.slide) { Sound.splash(); splash(colX(p.c), -p.r * T + 18, '#bfe6f5'); if (move(p.lastDir, true)) return; }
  if (p.queue) { const q = p.queue; p.queue = null; move(q); }
}
function pop(text, x, y) { G.fx.push({ img: pixelText(text, 11, '#fff'), x, y: y - 8, vx: 0, vy: -24, t: .8, text: true }); }
function splash(x, y, col) { for (let i = 0; i < 12; i++) G.fx.push({ col, x, y, vx: rnd(-60, 60), vy: rnd(-80, -10), t: rnd(.25, .5) }); }
function hurt(why) {
  const p = G.p; if (p.inv > 0 || p.hurt > 0 || G.state !== 'play') return;
  shake = calm ? 0 : .25; Sound.hit(); splash(colX(p.c), -p.r * T + 12, '#ffe08a');
  if (G.shield) { G.shield = false; p.inv = 1.4; toast('安全帽擋下來了！', 1500); return; }
  if (why) toast(why, 1500);
  G.clean = false; G.lives--; p.hurt = .7; p.queue = null; p.t = 1; updateHud(true);
  if (G.lives <= 0) { G.state = 'dead'; G.wait = .9; }
}
function respawn() { Object.assign(G.p, { c: 0, r: G.check, fc: 0, fr: G.check, t: 1, inv: 1.6, hurt: 0, face: 'back', queue: null }); }
function stampTime(left) { const s = Math.max(0, 60 - Math.ceil(left)); return s >= 60 ? '09:00:00' : `08:59:${String(s).padStart(2, '0')}`; }

function finishDay() {
  G.state = 'done'; G.wait = .55; G.p.face = 'front'; Sound.music(false); Sound.punch();
  const bonus = Math.ceil(G.time) * 10 + (G.clean ? 100 : 0) + (G.day === 4 ? 500 : 0);
  G.score += bonus; G.bonus = bonus;
  G.punches[G.day] = { time: G.late ? '遲到' : stampTime(G.time), score: G.score - G.dayStart }; G.late = false; saveBest(); updateHud(true);
}
function saveBest() { const b = +store.get('best', 0); G.record = G.score > b; if (G.record) store.set('best', G.score); }
function showCard() {
  const dead = G.state === 'dead', week = !dead && G.day === 4;
  $('cardWeek').textContent = `第 ${G.week} 週`;
  $('cardTitle').textContent = dead ? '今天先請假吧' : week ? '全勤！週末愉快' : '打卡成功！';
  const left = Math.ceil(G.time);
  $('cardText').textContent = dead ? (G.record ? `新紀錄 ${G.score} 分！再挑戰一次？` : `走到第 ${G.week} 週${DAYS[G.day]}。最高分 ${store.get('best', 0)}。`)
    : `剩 ${left} 秒 +${left * 10}${G.clean ? '，零碰撞 +100' : ''}${week ? '，全週完成 +500' : ''}`;
  $('cardRows').innerHTML = DAYS.map((d, i) => { const q = G.punches[i]; return `<tr><td>${d}</td><td>${q ? `<span class="stamp${!dead && i === G.day ? ' new' : ''}">${q.time}</span>` : dead && i === G.day ? '請假' : ''}</td><td>${q ? q.score : ''}</td></tr>`; }).join('');
  $('cardTotal').textContent = G.score;
  $('btnNext').textContent = dead ? '再玩一次' : week ? `挑戰第 ${G.week + 1} 週` : '下一天';
  open($('card'));
}
function nextFromCard() {
  close($('card')); Sound.init();
  if (G.state === 'dead') newRun();
  else { if (++G.day > 4) { G.day = 0; G.week++; G.punches = []; } startDay(); }
  Sound.music(true);
}

function traffic(dt) {
  for (const row of G.lv.rows) {
    if (row.type === 'road') {
      row.off = (row.off + row.speed * dt) % SPAN;
    } else if (row.type === 'rail') {
      if (row.x === null) { row.t -= dt; if (row.t < 1.5 && Math.floor(row.t * 3) !== row.beep) { row.beep = Math.floor(row.t * 3); if (document.body.dataset.screen === 'play' && Math.abs(G.p.r - G.lv.rows.indexOf(row)) < 5) Sound.bell(); } if (row.t <= 0) row.x = -(SPAN / 2 + 140); }
      else { row.x += 520 * dt; if (row.x > SPAN / 2 + 140) { row.x = null; row.t = row.period; } }
    }
  }
}
function update(dt) {
  clockT += dt; if (shake > 0) shake -= dt;
  traffic(dt);
  G.fx = G.fx.filter(f => (f.t -= dt) > 0); for (const f of G.fx) { f.x += f.vx * dt; f.y += f.vy * dt; if (!f.text) f.vy += 260 * dt; }
  if (document.body.dataset.screen !== 'play') return;
  const p = G.p;
  if (p.nudge > 0) p.nudge -= dt;
  if (G.state !== 'play') {
    if (p.t < 1) p.t = Math.min(1, p.t + dt / HOP);
    if (G.wait > 0 && (G.wait -= dt) <= 0) { if (G.state === 'dead') { Sound.music(false); Sound.over(); saveBest(); } showCard(); }
    return;
  }
  if (p.inv > 0) p.inv -= dt;
  if (p.hurt > 0) { if ((p.hurt -= dt) <= 0) respawn(); }
  else {
    if (p.t < 1 && (p.t += dt / HOP) >= 1) { p.t = 1; land(); if (G.state !== 'play') return; }
    const row = G.lv.rows[p.t < .5 ? p.fr : p.r], x = colX(p.fc) + (colX(p.c) - colX(p.fc)) * p.t;
    if (row.type === 'road') { if (carAt(row, x, 4)) hurt(); }
    else if (row.type === 'rail' && row.x !== null && Math.abs(row.x * row.dir - x) < 136) hurt();
  }
  traps(dt); if (G.state !== 'play') return;
  const before = Math.ceil(G.time); G.time -= dt;
  if (G.time <= 10 && !G.warned) { G.warned = true; Sound.tempo = 1.35; toast('快九點了！', 1200); }
  if (G.time <= 10 && Math.ceil(G.time) !== before && G.time > 0) Sound.tick();
  if (G.time <= 0 && G.state === 'play') {
    G.late = true; G.clean = false; G.lives--; Sound.hit();
    if (G.lives <= 0) { G.time = 0; G.state = 'dead'; G.wait = .9; } else { G.time = 15; toast('遲到了！扣一顆心，寬限 15 秒', 2200); }
    updateHud(true);
  }
  updateHud();
}

// ---------- 繪圖 ----------
const tiles = {};
function buildTiles() {
  const mk = (n, f) => { const c = makeCanvas(T, T), g = c.getContext('2d'); f((col, x, y, w = 1, h = 1) => { g.fillStyle = col; g.fillRect(x, y, w, h); }); tiles[n] = c; };
  mk('brick', r => { r('#d98d63', 0, 0, T, T); for (let y = 0; y < 4; y++) for (let x = -1; x < 3; x++) { const X = x * 12 + (y % 2) * 6; r(['#e2a076', '#d98d63', '#cf8159'][(x + y * 2 + 3) % 3], X, y * 6, 11, 5); r('#b96c49', X, y * 6 + 5, 12, 1); r('#b96c49', X + 11, y * 6, 1, 5); } });
  mk('park', r => { r('#86c464', 0, 0, T, T); for (let i = 0; i < 9; i++) r(i % 2 ? '#74b257' : '#9dd578', hash(i, 1) * 22 | 0, hash(i, 2) * 23 | 0, 2, 1); });
  mk('road', r => { r('#4d566e', 0, 0, T, T); for (let i = 0; i < 9; i++) r(i % 2 ? '#454d64' : '#586280', hash(i, 5) * 22 | 0, hash(i, 6) * 23 | 0, i % 3 + 1, 1); });
  mk('rail', r => { r('#a89a86', 0, 0, T, T); for (let i = 0; i < 26; i++) r(i % 2 ? '#8b7e6d' : '#c2b5a0', hash(i, 8) * 23 | 0, hash(i, 9) * 23 | 0, 2, 1); for (let i = 0; i < 2; i++) r('#6b4a34', i * 12 + 3, 2, 5, 20); r('#565d73', 0, 5, T, 3); r('#d5dae6', 0, 5, T, 1); r('#565d73', 0, 16, T, 3); r('#d5dae6', 0, 16, T, 1); });
}
const put = (img, x, y) => ctx.drawImage(img, Math.round(x), Math.round(y));
const rect = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
const shadow = (x, y, w) => { ctx.fillStyle = '#1d223344'; ctx.fillRect(Math.round(x - w / 2), Math.round(y), Math.round(w), 3); ctx.fillRect(Math.round(x - w / 2 + 2), Math.round(y + 3), Math.round(w - 4), 1); };

function drawFacade(ox, base) { // base：公司門口那一列的上緣
  const sky = ['#9fd8ea', '#f7cf9a', '#8fa3b8', '#c9d4ec', '#8a99b8'][G.day];
  rect(sky, 0, -5, view.w, Math.max(0, base) + 5);
  const from = Math.floor((-ox) / 72) - 1, to = Math.ceil((view.w - ox) / 72) + 1;
  for (let i = from; i <= to; i++) { const h = 128 + (hash(i, 77) * 5 | 0) * 9; rect('#7f9bb8', ox + i * 72 - 20, base - h, 52, h); for (let y = 6; y < h; y += 10) for (let x = 5; x < 48; x += 11) rect('#a5bdd2', ox + i * 72 - 20 + x, base - h + y, 6, 4); }
  const cols = ['#e7b37a', '#c9d2b4', '#e39a86', '#b9c7dd'], awn = ['#2e9c8c', '#d8463a', '#f2a72e', '#3b7dd1'];
  for (let i = from; i <= to; i++) {
    const x = ox + i * 72 - 36, k = (hash(i, 3) * 4) | 0, h = 84 + (hash(i, 4) * 3 | 0) * 8; if (i >= -1 && i <= 1) continue;
    rect(INK, x, base - h - 1, 72, h + 1); rect(cols[k], x + 1, base - h, 70, h); rect('#ffffff55', x + 1, base - h, 70, 3);
    for (let w = 0; w < 3; w++) { rect(INK, x + 7 + w * 21, base - h + 10, 16, 18); rect(hash(i, w + 9) > .5 ? '#ffe9a8' : GLASS, x + 8 + w * 21, base - h + 11, 14, 16); rect(INK, x + 14 + w * 21, base - h + 11, 1, 16); }
    rect('#3a3f57', x + 6, base - 32, 60, 32); rect('#ffe9a8', x + 8, base - 30, 36, 26); rect('#c99b5a', x + 48, base - 30, 16, 30);
    for (let s = 0; s < 9; s++) rect(s % 2 ? '#fbf6e9' : awn[(i + 40) % 4], x + s * 8, base - 42, 8, 11 + (s % 2)); rect(INK, x, base - 43, 72, 1);
  }
  const x = ox - 108, h = 136; // 公司大樓
  rect(INK, x - 1, base - h - 1, 218, h + 1); rect('#2c6f7d', x, base - h, 216, h); rect('#4fa3ab', x, base - h, 216, 4);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 9; c++) { const lit = hash(r + G.day * 7, c) > .72; rect(lit ? '#ffe9a8' : '#8fd3da', x + 6 + c * 23, base - h + 10 + r * 19, 19, 14); if (!lit) rect('#c9f2f2', x + 8 + c * 23, base - h + 10 + r * 19, 3, 14); }
  rect('#1d3f4d', x, base - 46, 216, 46); for (let i = 0; i < 9; i++) { const px = x + 6 + i * 23; if (i > 2 && i < 6) continue; rect('#70bcc4', px, base - 40, 19, 36); rect('#b8ecec', px + 3, base - 40, 3, 36); }
  rect('#ffe9a8', ox - 31, base - 32, 62, 32); rect(INK, ox - 1, base - 32, 2, 32); rect('#fff8dc', ox - 27, base - 32, 5, 32); rect('#fff8dc', ox + 5, base - 32, 5, 32);
  rect(INK, ox - 37, base - 54, 74, 21); rect('#c8342f', ox - 36, base - 53, 72, 19); put(ART.sign, ox - ART.sign.width / 2, base - 53 + (19 - ART.sign.height) / 2 + 1);
}

function draw() {
  if (!G) return;
  const p = G.p, e = p.t, pr = p.fr + (p.r - p.fr) * e, px = colX(p.fc) + (colX(p.c) - colX(p.fc)) * e;
  const top = G.lv.top, ty = -pr * T - view.h * (view.h > view.w * 1.3 ? .6 : document.body.dataset.screen === 'title' ? .66 : .74), maxUp = -top * T - 150;
  const want = Math.max(ty, Math.min(maxUp, -T * 2 - view.h * .5));
  cam.y = cam.y === null ? want : cam.y + (want - cam.y) * (calm ? 1 : .14);
  const sh = shake > 0 ? Math.sin(clockT * 90) * shake * 10 : 0;
  const ox = Math.round(view.w / 2 + sh), oy = -Math.round(cam.y), rowY = r => oy - r * T;
  const c0 = Math.floor((-ox - T) / T), c1 = Math.ceil((view.w - ox + T) / T);
  const base = rowY(top);
  if (base > -20) drawFacade(ox, base);
  const rLow = Math.floor((oy - view.h) / T) - 1, rHigh = Math.min(top, Math.ceil(oy / T) + 1), rows = G.lv.rows;
  for (let r = rHigh; r >= rLow; r--) {
    const row = rows[r], y = rowY(r), type = row?.type || 'park';
    const img = type === 'road' || type === 'lot' ? tiles.road : type === 'rail' ? tiles.rail : type === 'park' ? tiles.park : tiles.brick;
    for (let c = c0; c <= c1; c++) ctx.drawImage(img, ox + c * T - T / 2, y);
    if (type === 'road') {
      const up = rows[r + 1]?.type === 'road', dn = rows[r - 1]?.type === 'road';
      if (up) for (let c = c0; c <= c1; c++) if (c % 2) rect('#e9e3cf', ox + c * T - 7, y - 1, 14, 2);
      if (!up) rect('#f2c14e', ox + c0 * T, y + 2, (c1 - c0 + 1) * T, 1); if (!dn) rect('#f2c14e', ox + c0 * T, y + T - 3, (c1 - c0 + 1) * T, 1);
      for (let s = 0; s < 3; s++) rect('#dcdcd8', ox - 22, y + 2 + s * 8, 44, 4);
    } else if (type === 'lot') {
      rect('#a9b4cc55', 0, y, view.w, T);
      for (const k of row.parked) { const x = ox + k.c * T - T / 2; rect('#e9e3cf', x, y + 2, 1, T - 4); rect('#e9e3cf', x + 2 * T - 1, y + 2, 1, T - 4); }
    } else if (type !== 'park') {
      if (['road', 'rail', 'lot'].includes(rows[r - 1]?.type)) { rect('#e9dfc8', 0, y + T - 4, view.w, 3); rect('#8f8776', 0, y + T - 1, view.w, 1); }
      if (['road', 'rail', 'lot'].includes(rows[r + 1]?.type)) rect('#e9dfc8', 0, y, view.w, 2);
    }
    if (type === 'goal') { rect('#c8342f', ox - 30, y, 60, 14); rect('#e8705f', ox - 28, y + 2, 56, 10); }
    if (row?.puddle) for (const c in row.puddle) { const x = ox + c * T; rect('#5f9fc4', x - 9, y + 8, 18, 9); rect('#5f9fc4', x - 7, y + 6, 14, 13); rect('#a8d8ec', x - 6, y + 8, 6, 2); rect('#d9f3fb', x + 2, y + 13, 4, 1); }
  }
  for (const b of G.drops) drawDropGround(b, ox + b.x, rowY(b.r));
  for (let r = rHigh; r >= rLow; r--) {
    const row = rows[r], y = rowY(r), foot = y + T - 4;
    if (!row) { for (let c = c0; c <= c1; c++) { const h = hash(r, c); if (h < .2 && Math.abs(c) > 1) { const s = ART[h < .09 ? 'tree' : 'bush']; shadow(ox + c * T, foot, s.width - 6); put(s, ox + c * T - s.width / 2, foot + 2 - s.height); } } }
    else {
      for (const c in row.props) { if (row.props[c] === 'parked') continue; const s = ART[row.props[c]], x = ox + c * T; if (x < -30 || x > view.w + 30) continue; shadow(x, foot, s.width - 4); put(s, x - s.width / 2, foot + 2 - s.height); }
      for (const c in row.items) {
        const it = row.items[c], x = ox + c * T;
        if (!it.used) { const s = ART[it.kind], b = calm ? 0 : Math.round(Math.sin(clockT * 5 + +c) * 1.6); rect('#fff3b080', x - 9, y + 9, 18, 9); shadow(x, foot - 1, 12); put(s, x - s.width / 2, foot - s.height - 1 + b); }
      }
      if (row.parked) for (const k of row.parked) drawParked(k, ox, y);
      if (row.phone) { const w = row.phone, s = ART.phone[w.look][w.dir > 0 ? 'r' : 'l'], x = ox + w.x; shadow(x, foot, 13); put(s, x - s.width / 2, foot + 2 - s.height - (calm ? 0 : Math.floor(clockT * 4) % 2)); }
      if (row.dog) drawDog(row.dog, ox, foot);
      if (row.type === 'rail') drawSignals(ox, y, row);
      if (row.type === 'road') for (const c of row.cars) { const x = ox + carX(row, c); if (x < -60 || x > view.w + 60) continue; const s = ART.cars[c.kind]; shadow(x, y + T - 4, c.w - 4); put(row.dir > 0 ? s.r : s.l, x - c.w / 2, y + T - 2 - s.h); }
      if (row.type === 'rail' && row.x !== null) { const s = ART.cars.train, x = ox + row.x * row.dir; put(row.dir > 0 ? s.r : s.l, x - s.w / 2, y + T - 2 - s.h); }
    }
    if (r === (e < .5 ? Math.min(p.fr, p.r) : p.r)) drawHero(ox + px, oy - pr * T, e);
  }
  for (const b of G.drops) drawBird(b, ox + b.x, rowY(b.r));
  for (const f of G.fx) { const x = ox + f.x, y = oy + f.y; if (f.text) { rect('#1d2233cc', x - f.img.width / 2 - 2, y - 1, f.img.width + 4, f.img.height); put(f.img, x - f.img.width / 2, y); } else rect(f.col, x, y, 2, 2); }
  if (G.lv.rain) { rect('#2b3f6838', 0, 0, view.w, view.h); if (!calm) for (let i = 0; i < 90; i++) { const x = (hash(i, 21) * view.w + clockT * -50) % view.w, y = (hash(i, 22) * view.h + clockT * (300 + i)) % view.h; rect('#cfe8f599', (x + view.w) % view.w, y, 1, 6); } }
  else if (G.day === 1) rect('#ffb45a1c', 0, 0, view.w, view.h);
}
function drawParked(k, ox, y) {
  const x = ox + (k.c + .5) * T, s = ART.cars[k.kind].r, dx = ox + (k.c + 1) * T; if (x < -40 || x > view.w + 40) return;
  const warn = k.open <= 0 && k.t < DOOR_WARN, blink = Math.floor(clockT * 8) % 2;
  if (warn || k.open > 0) rect(k.open > 0 || blink ? '#d8392f88' : '#ffc93388', dx - 10, y + T + 3, 20, 17);
  shadow(x, y + T - 4, s.width - 4); put(s, x - s.width / 2, y + T - 2 - s.height);
  if (warn && blink) { rect('#ffb020', x - 21, y + T - 14, 5, 5); rect('#ffb020', x + 16, y + T - 14, 5, 5); }
  if (k.open > 0) { rect(INK, dx - 9, y + T - 14, 14, 11); rect('#5a3a26', dx - 7, y + T - 12, 10, 7); rect(INK, dx - 10, y + T - 4, 16, 15); rect(k.kind === 'taxi' ? '#ffc933' : { red: '#d8463a', blue: '#3b7dd1', cream: '#eadcb8' }[k.kind], dx - 9, y + T - 3, 14, 13); rect(GLASS, dx - 7, y + T - 1, 10, 5); rect('#dfe3ec', dx + 1, y + T + 6, 3, 1); }
}
function drawDog(d, ox, foot) {
  const x = ox + d.x, run = d.state === 'run', s = ART[d.state === 'sleep' ? 'dogSleep' : 'dogRun'][d.dir > 0 ? 'r' : 'l'];
  shadow(x, foot, 16); put(s, x - s.width / 2, foot + 2 - s.height - (run ? Math.floor(clockT * 12) % 2 * 2 : 0));
  if (d.state === 'alert') { rect(INK, x - 3, foot - 30, 6, 13); rect('#ff4a36', x - 1, foot - 29, 2, 7); rect('#ff4a36', x - 1, foot - 20, 2, 2); }
  else if (d.state === 'sleep') put(ART.zzz, x + 5, foot - 22 - (calm ? 0 : Math.floor(clockT * 1.5) % 3));
}
function drawDropGround(b, x, y) {
  if (b.t <= 0) { ctx.globalAlpha = Math.min(1, b.t + 3); put(ART.splat, x - ART.splat.width / 2, y + 10); ctx.globalAlpha = 1; return; }
  const w = 6 + Math.round((1 - b.t / DROP_TIME) * 12); rect('#1d223388', x - w / 2, y + 11, w, 7); rect('#1d223388', x - w / 2 + 2, y + 9, w - 4, 11);
  for (const [i, j] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) { rect('#fff', x + (i < 0 ? -11 : 7), y + (j ? 21 : 5), 4, 1); rect('#fff', x + (i < 0 ? -11 : 10), y + (j ? 18 : 5), 1, 4); }
}
function drawBird(b, x, y) {
  if (b.t < -1) return;
  const s = ART.bird[Math.floor(clockT * 9) % 2][b.side > 0 ? 'l' : 'r']; put(s, x + (b.t - .35) * 170 * b.side - s.width / 2, y - 92);
  if (b.t > 0 && b.t < .35) put(ART.drop, x - 3, y + 8 - b.t / .35 * 92);
}
function drawSignals(ox, y, row) {
  const on = row.x !== null || row.t < 1.5, a = on && Math.floor(clockT * 6) % 2;
  for (const s of [-1, 1]) { const x = ox + s * Math.min(view.half, 4) * T + s * 13; rect(INK, x - 1, y - 12, 3, 32); rect(INK, x - 8, y - 14, 17, 9); rect(on && a ? '#ff4a36' : '#6d2a2a', x - 6, y - 12, 5, 5); rect(on && !a ? '#ff4a36' : '#6d2a2a', x + 2, y - 12, 5, 5); }
}
function drawHero(x, y, e) {
  const p = G.p; if (p.inv > 0 && Math.floor(p.inv * 12) % 2) return;
  const h = p.slide ? 0 : Math.sin(Math.min(1, e) * Math.PI) * 9;
  const s = ART[`hero_${p.hurt > 0 || G.state === 'dead' ? 'hurt' : p.face}_${G.shield ? 1 : 0}`];
  shadow(x, y + T - 4, 14 - h / 3);
  ctx.save(); ctx.translate(Math.round(x), Math.round(y + T - 2 - h));
  if (p.hurt > 0 || G.state === 'dead') { ctx.translate(0, -8); ctx.rotate(Math.PI / 2); ctx.drawImage(s, -s.width / 2, -s.height / 2); }
  else { if (p.face === 'side' && p.dir < 0) ctx.scale(-1, 1); ctx.drawImage(s, -s.width / 2, -s.height); }
  ctx.restore();
}

// ---------- 介面 ----------
let hudKey = '', toastTimer;
function icons(el, list) { el.replaceChildren(...list.map(a => { const c = makeCanvas(a.width, a.height); c.getContext('2d').drawImage(a, 0, 0); return c; })); }
function updateHud(force) {
  if (document.body.dataset.screen !== 'play') { $('scoreLabel').textContent = '最高分'; $('score').textContent = store.get('best', 0); return; }
  const t = G.late ? `遲到 ${Math.max(0, Math.ceil(G.time))}` : stampTime(G.time), key = t + G.score; if (!force && key === hudKey) return; hudKey = key;
  $('time').textContent = t; $('day').textContent = DAYS[G.day]; $('clock').classList.toggle('late', G.time <= 10);
  $('scoreLabel').textContent = '分數'; $('score').textContent = G.score;
  if (force) { icons($('lives'), [0, 1, 2].map(i => i < G.lives ? ART.heart1 : ART.heart0)); icons($('cups'), [0, 1, 2].map(i => i < G.cups ? ART.cup : ART.cup0)); $('lives').ariaLabel = `剩餘 ${G.lives} 顆愛心`; $('cups').ariaLabel = `咖啡 ${G.cups} / 3`; }
}
function toast(text, ms) { const el = $('toast'); el.textContent = text; el.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('on'), ms); }
function open(d) { overlay = true; if (!d.open) d.showModal(); }
function close(d) { d.close(); overlay = false; }
function screen(s) { document.body.dataset.screen = s; }
function toTitle() { screen('title'); G = { day: 0, week: 1, score: 0, lives: 3, punches: [] }; startDay(); $('toast').classList.remove('on'); Sound.music(false); updateHud(); }
function start() { Sound.init(); screen('play'); newRun(); Sound.music(true); document.activeElement?.blur(); }
function pause() { if (document.body.dataset.screen === 'play' && !overlay && G.state === 'play') { Sound.music(false); open($('pause')); } }
function resume() { close($('pause')); Sound.music(true); }
function soundButton() { icons($('btnSound'), [Sound.on ? ART.sound1 : ART.sound0]); $('btnSound').ariaLabel = Sound.on ? '關閉聲音' : '開啟聲音'; }

function logo() {
  const a = pixelText('Zoker', 32, '#f2a72e'), b = pixelText('趕打卡', 34, '#fbf6e9'), W = a.width + b.width + 12, H = 50, c = $('logo'), g = c.getContext('2d');
  c.width = W; c.height = H; const m = makeCanvas(W, H), mg = m.getContext('2d'); mg.drawImage(a, 4, 3); mg.drawImage(b, a.width + 7, 1);
  const dark = makeCanvas(W, H), dg = dark.getContext('2d'); dg.drawImage(m, 0, 0); dg.globalCompositeOperation = 'source-in'; dg.fillStyle = INK; dg.fillRect(0, 0, W, H);
  for (let y = -2; y <= 5; y++) for (let x = -2; x <= 2; x++) g.drawImage(dark, x, y);
  g.drawImage(m, 0, 0);
}
function helpList() {
  const L = [[ART.hero_front_0, '在 09:00 前走到公司門口打卡。被撞會掉一顆心，從最近的人行道再出發。'], [ART.cup, '咖啡一杯 +50 分，每關有三杯。'], [ART.helmet, '安全帽偶爾才會出現，可以擋一次撞擊。'],
    [ART.phone[0].r, '低頭族只顧著看手機，會擋路，等他走開或繞過去。'], [ART.splat, '地上出現影子就快閃開，鳥大便要掉下來了。'], [ART.cars.red.r, '路邊的車閃黃燈，車門馬上會打開，別站在門前。'], [ART.dogRun.r, '走近流浪狗會吵醒牠，往前或往後跳離那一排就追不到你。']];
  $('helpList').replaceChildren(...L.map(([a, t]) => { const li = document.createElement('li'), c = makeCanvas(a.width, a.height), d = document.createElement('span'); c.getContext('2d').drawImage(a, 0, 0); c.style.width = a.width * 1.8 + 'px'; d.textContent = t; li.append(c, d); return li; }));
}
function resize() {
  const d = devicePixelRatio || 1, W = Math.round(innerWidth * d), H = Math.round(innerHeight * d);
  const s = Math.max(1, Math.floor(Math.min(W / (9 * T), H / (11 * T))));
  view = { s, w: Math.ceil(W / s), h: Math.ceil(H / s), half: 0 }; view.half = Math.max(4, Math.min(24, Math.ceil((view.w / 2 - 14) / T)));
  canvas.width = view.w; canvas.height = view.h; canvas.style.width = view.w * s / d + 'px'; canvas.style.height = view.h * s / d + 'px'; ctx.imageSmoothingEnabled = false;
  if (G) { const p = G.p; if (Math.abs(p.c) > view.half) p.c = p.fc = Math.sign(p.c) * view.half; cam.y = null; }
}

const KEYS = { ArrowUp: 'up', KeyW: 'up', Space: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (overlay) return;
  if (document.body.dataset.screen === 'title') { if ((e.code === 'Space' || e.code === 'Enter') && !e.target.closest?.('button')) { e.preventDefault(); start(); } return; }
  if (e.code === 'KeyP' || e.code === 'Escape') { e.preventDefault(); return pause(); }
  if (KEYS[e.code]) { e.preventDefault(); if (!e.repeat) input(KEYS[e.code]); }
});
let touch = null;
canvas.addEventListener('pointerdown', e => { touch = { x: e.clientX, y: e.clientY, id: e.pointerId, done: false }; });
const swipe = e => { const dx = e.clientX - touch.x, dy = e.clientY - touch.y; if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return null; return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); };
addEventListener('pointermove', e => { if (touch && !touch.done && e.pointerId === touch.id) { const d = swipe(e); if (d) { touch.done = true; input(d); } } });
addEventListener('pointerup', e => { if (touch && e.pointerId === touch.id) { if (!touch.done) input('up'); touch = null; } });
addEventListener('pointercancel', () => { touch = null; });

$('btnStart').onclick = start; $('btnNext').onclick = nextFromCard; $('btnPause').onclick = pause; $('btnResume').onclick = resume;
$('btnQuit').onclick = () => { close($('pause')); toTitle(); };
$('btnHelp').onclick = () => { Sound.music(false); open($('help')); };
$('btnClose').onclick = () => { close($('help')); if (document.body.dataset.screen === 'play') Sound.music(true); };
$('btnSound').onclick = e => { Sound.init(); Sound.set(!Sound.on); store.set('sound', Sound.on ? 1 : 0); soundButton(); if (e.detail) e.currentTarget.blur(); };
$('card').addEventListener('cancel', e => e.preventDefault());
$('pause').addEventListener('cancel', e => { e.preventDefault(); resume(); });
$('help').addEventListener('cancel', e => { e.preventDefault(); $('btnClose').click(); });
addEventListener('blur', pause); document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
addEventListener('resize', resize);

function frame(now) { const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; if (!overlay) update(dt); draw(); requestAnimationFrame(frame); }
buildArt(); buildTiles(); resize(); Sound.set(store.get('sound', '1') === '1'); soundButton(); icons($('btnPause'), [ART.pause]); logo(); helpList();
$('favicon').href = (() => { const c = makeCanvas(32, 32), g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(ART.hero_front_0, 1, 0, 18, 16, 0, 2, 32, 28); return c.toDataURL(); })();
toTitle(); requestAnimationFrame(frame);
