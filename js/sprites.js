// 所有圖案都用程式畫成像素，沒有外部圖檔。
const INK = '#1d2233';
function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

// 畫好色塊後自動補一圈深色外框，讓全部圖案風格一致。
function sprite(w, h, draw, outline = INK) {
  const c = makeCanvas(w + 2, h + 2), g = c.getContext('2d', { willReadFrequently: true });
  g.translate(1, 1);
  draw((col, x, y, ww = 1, hh = 1) => { g.fillStyle = col; g.fillRect(x, y, ww, hh); }, g);
  if (!outline) return c;
  g.setTransform(1, 0, 0, 1, 0, 0);
  const W = c.width, H = c.height, d = g.getImageData(0, 0, W, H).data;
  const solid = (x, y) => x >= 0 && y >= 0 && x < W && y < H && d[(y * W + x) * 4 + 3] > 100;
  g.fillStyle = outline;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++)
    if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) g.fillRect(x, y, 1, 1);
  return c;
}
function flip(src) {
  const c = makeCanvas(src.width, src.height), g = c.getContext('2d');
  g.translate(src.width, 0); g.scale(-1, 1); g.drawImage(src, 0, 0); return c;
}
// 把系統字型去掉反鋸齒，變成像素字。
function pixelText(text, size, color, weight = 900) {
  const font = `${weight} ${size}px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif`;
  const m = makeCanvas(1, 1).getContext('2d'); m.font = font;
  const w = Math.ceil(m.measureText(text).width) + 2, h = Math.ceil(size * 1.3);
  const c = makeCanvas(w, h), g = c.getContext('2d', { willReadFrequently: true });
  g.font = font; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(text, 1, h / 2);
  const im = g.getImageData(0, 0, w, h);
  for (let i = 3; i < im.data.length; i += 4) im.data[i] = im.data[i] > 120 ? 255 : 0;
  g.putImageData(im, 0, 0); return c;
}

const HAIR = '#2b2430', SKIN = '#f5c69b', SHIRT = '#fbf6e9', SHADE = '#cfd3df', PANTS = '#34508a', TIE = '#d8392f', BAG = '#a8612d';
function hero(view, helmet) {
  return sprite(18, 22, r => {
    const top = () => {
      if (helmet) { r('#ffc933', 3, 0, 12, 3); r('#ffc933', 2, 2, 14, 3); r('#fff0a8', 5, 1, 4, 1); r('#d99512', 1, 5, 16, 1); }
      else { r(HAIR, 4, 0, 10, 3); r(HAIR, 3, 1, 12, 5); r('#51425a', 6, 1, 4, 1); r(HAIR, 8, -1, 2, 1); }
    };
    if (view === 'back') {
      r(HAIR, 3, 3, 12, 8); r(SKIN, 7, 11, 4, 1); top();
      r(SHIRT, 4, 12, 10, 6); r(SHIRT, 3, 13, 12, 4); r('#e08a2c', 5, 12, 8, 6); r('#f5b04d', 6, 13, 6, 2); r('#8c4f14', 6, 16, 6, 1);
    } else if (view === 'side') {
      r(SKIN, 4, 4, 11, 7); r(HAIR, 3, 3, 6, 6); r(HAIR, 3, 3, 11, 2); r(SKIN, 7, 7, 2, 2); r(INK, 12, 6, 1, 3); r('#ee9477', 10, 9, 2, 1); top();
      r(SHIRT, 5, 11, 8, 7); r(TIE, 12, 12, 1, 4); r(SHADE, 7, 13, 3, 4); r('#e08a2c', 2, 12, 4, 6); r(SKIN, 9, 16, 2, 2); r(BAG, 8, 18, 7, 3);
    } else {
      r(SKIN, 4, 4, 10, 7); r(HAIR, 3, 3, 1, 5); r(HAIR, 14, 3, 1, 5); r(HAIR, 4, 4, 10, 1); r(HAIR, 5, 5, 3, 1); r(HAIR, 11, 5, 2, 1); top();
      if (view === 'hurt') { r(INK, 5, 6); r(INK, 7, 6); r(INK, 6, 7); r(INK, 5, 8); r(INK, 7, 8); r(INK, 10, 6); r(INK, 12, 6); r(INK, 11, 7); r(INK, 10, 8); r(INK, 12, 8); r(TIE, 8, 9, 2, 1); }
      else { r(INK, 6, 6, 1, 3); r(INK, 11, 6, 1, 3); r('#ee9477', 5, 9, 2, 1); r('#ee9477', 11, 9, 2, 1); r('#a24a3a', 8, 9, 2, 1); }
      r(SHIRT, 5, 11, 8, 7); r(SHADE, 3, 12, 2, 4); r(SHADE, 13, 12, 2, 4); r(TIE, 8, 11, 2, 5); r(SKIN, 3, 16, 2, 1); r(SKIN, 13, 16, 2, 1); r(BAG, 13, 17, 5, 4); r('#e0a254', 15, 18, 1, 1);
    }
    r(PANTS, 5, 18, 3, 3); r(PANTS, 10, 18, 3, 3); r(PANTS, 5, 17, 8, 2); r('#5a3a26', 5, 21, 3, 1); r('#5a3a26', 10, 21, 3, 1);
  });
}

const GLASS = '#a9e0ea', GLOSS = '#e6fbff';
function wheel(r, x, y) { r('#2a2c3a', x + 1, y, 5, 7); r('#2a2c3a', x, y + 1, 7, 5); r('#c9ccd8', x + 2, y + 2, 3, 3); }
function driver(r, x, y, hair) { r(SKIN, x, y + 1, 4, 4); r(hair, x, y, 4, 2); }
function sedan(c, dark, light, extra) {
  return sprite(40, 21, r => {
    r(c, 9, 1, 19, 8); r(c, 7, 3, 23, 6); r(light, 10, 1, 17, 1);
    r(GLASS, 9, 4, 8, 5); r(GLASS, 19, 4, 9, 5); driver(r, 22, 4, '#5a3a26'); r(GLOSS, 10, 4, 2, 5); r(GLOSS, 19, 4, 1, 5);
    r(c, 1, 9, 38, 8); r(light, 1, 9, 38, 1); r(dark, 1, 14, 38, 3); r(dark, 17, 9, 1, 6); r(dark, 13, 11, 3, 1);
    r('#fff2a0', 36, 10, 3, 3); r('#ff6a52', 1, 10, 2, 3); r('#dfe3ec', 0, 15, 3, 2); r('#dfe3ec', 37, 15, 3, 2);
    if (extra) extra(r); wheel(r, 6, 14); wheel(r, 27, 14);
  });
}
function scooter(c, dark, coat) {
  return sprite(23, 23, r => {
    r(c, 1, 12, 9, 4); r(dark, 1, 15, 14, 3); r('#33364a', 2, 11, 8, 2); r(c, 15, 9, 3, 8); r(c, 14, 16, 5, 2); r('#fff2a0', 18, 9, 2, 3); r('#ff6a52', 0, 12, 1, 2); r('#33364a', 13, 8, 4, 1);
    r(coat, 4, 5, 6, 7); r(coat, 9, 7, 5, 2); r(PANTS, 6, 11, 6, 2); r(PANTS, 10, 12, 2, 4);
    r(c, 4, -1, 7, 3); r(c, 3, 0, 9, 3); r(GLASS, 8, 2, 4, 2); r(SKIN, 6, 3, 4, 2);
    wheel(r, 1, 16); wheel(r, 14, 16);
  });
}
const bus = () => sprite(76, 29, r => {
  r('#2e9c8c', 1, 1, 74, 23); r('#7fd6c2', 2, 0, 72, 2); r('#f6e7c1', 1, 14, 74, 4); r('#1f6f68', 1, 21, 74, 4);
  for (let i = 0; i < 5; i++) { r(GLASS, 4 + i * 11, 5, 9, 7); r(GLOSS, 5 + i * 11, 5, 2, 7); if (i !== 2) driver(r, 8 + i * 11, 7, ['#5a3a26', '#2b2430', '', '#8d8d9b', '#a8612d'][i]); }
  r('#1f6f68', 59, 5, 7, 18); r(GLASS, 60, 6, 5, 14); r(GLASS, 68, 5, 7, 9); driver(r, 69, 8, HAIR); r('#ffc933', 68, 1, 6, 3);
  r('#fff2a0', 73, 18, 2, 3); r('#ff6a52', 1, 18, 2, 3); wheel(r, 11, 22); wheel(r, 50, 22);
});
const truck = () => sprite(56, 27, r => {
  r('#fbf6e9', 1, 0, 36, 20); r('#d9cfb4', 1, 17, 36, 3); r('#e8703a', 1, 12, 36, 3);
  r('#a8612d', 13, 4, 11, 7); r('#d08c4d', 13, 4, 11, 2); r('#f6e7c1', 17, 4, 3, 4);
  r('#e8703a', 39, 5, 14, 16); r('#e8703a', 50, 12, 5, 9); r('#ffa06b', 39, 5, 13, 1); r(GLASS, 43, 7, 9, 6); driver(r, 45, 8, HAIR); r(GLOSS, 43, 7, 1, 6);
  r('#8d3b1c', 1, 20, 54, 2); r('#fff2a0', 53, 14, 2, 3); r('#ff6a52', 1, 18, 1, 2); wheel(r, 7, 20); wheel(r, 41, 20);
});
const train = () => sprite(264, 31, r => {
  for (let k = 0; k < 3; k++) {
    const x = k * 88; r('#dfe3ec', x + 1, 1, 86, 25); r('#ffffff', x + 2, 0, 84, 2); r('#2f6fc4', x + 1, 16, 86, 4); r('#ffc933', x + 1, 20, 86, 1); r('#8b91a6', x + 1, 24, 86, 4);
    for (let i = 0; i < 6; i++) { const d = i === 1 || i === 4; r(d ? '#aab0c4' : GLASS, x + 5 + i * 14, d ? 4 : 5, 10, d ? 19 : 8); if (d) r(GLASS, x + 7 + i * 14, 6, 6, 8); else r(GLOSS, x + 6 + i * 14, 5, 2, 8); }
    r('#33364a', x + 10, 26, 16, 4); r('#33364a', x + 62, 26, 16, 4);
  }
  r(GLASS, 256, 4, 7, 10); r('#fff2a0', 261, 17, 2, 3); r(GLASS, 1, 4, 5, 10);
});

const cup = () => sprite(12, 14, r => { r('#fbf6e9', 1, 3, 10, 2); r('#7a4526', 0, 1, 12, 2); r('#7a4526', 2, 0, 8, 1); r('#fbf6e9', 2, 5, 8, 8); r('#d9cfb4', 8, 5, 2, 8); r('#2e9c8c', 2, 7, 8, 4); r('#fbf6e9', 5, 8, 2, 2); });
const helmetIcon = () => sprite(16, 11, r => { r('#ffc933', 4, 0, 8, 3); r('#ffc933', 2, 2, 12, 6); r('#fff0a8', 5, 1, 3, 4); r('#d99512', 0, 8, 16, 2); r('#d99512', 9, 1, 1, 7); });
const heart = full => sprite(13, 11, r => { const c = full ? '#e8463c' : '#c8b98f'; r(c, 1, 0, 4, 2); r(c, 8, 0, 4, 2); r(c, 0, 1, 13, 5); r(c, 1, 6, 11, 1); r(c, 2, 7, 9, 1); r(c, 3, 8, 7, 1); r(c, 5, 9, 3, 1); if (full) r('#ffb3a1', 2, 2, 2, 2); });

const tree = (a, b, c) => sprite(28, 38, r => {
  r('#7a4a2c', 12, 26, 5, 11); r('#a16a3f', 12, 26, 2, 11);
  r(b, 5, 3, 18, 22); r(b, 1, 8, 26, 14); r(b, 9, 0, 11, 28); r(a, 6, 3, 14, 12); r(a, 3, 8, 16, 8); r(c, 8, 4, 6, 3); r(c, 5, 10, 4, 2); r(c, 15, 8, 3, 2);
  r(b, 10, 9, 3, 2); r(a, 18, 17, 4, 2); r(a, 9, 20, 4, 2);
});
const bush = () => sprite(22, 14, r => { r('#3f8f4f', 3, 2, 16, 11); r('#3f8f4f', 0, 5, 22, 8); r('#6dbb58', 4, 2, 9, 5); r('#6dbb58', 13, 5, 6, 3); r('#b8df76', 6, 3, 3, 1); r('#ffd23f', 4, 9, 2, 2); r('#fff', 15, 8, 2, 2); r('#fff', 10, 6, 2, 2); });
const vending = () => sprite(19, 32, r => { r('#d8463a', 0, 0, 19, 31); r('#ff8168', 0, 0, 19, 2); r('#eaf7fb', 2, 4, 15, 13); ['#2e9c8c', '#ffc933', '#2f6fc4', '#e8703a'].forEach((c, i) => { r(c, 3 + i * 4, 5, 2, 4); r(c, 15 - i * 4 - 1, 11, 2, 4); }); r('#8d2620', 2, 19, 15, 2); r('#33364a', 4, 24, 11, 5); });
const mailbox = () => sprite(17, 25, r => { r('#3a9a5c', 0, 0, 8, 16); r('#d8463a', 9, 0, 8, 16); r('#7fd08e', 0, 0, 8, 2); r('#ff8168', 9, 0, 8, 2); r(INK, 2, 5, 4, 1); r(INK, 11, 5, 4, 1); r('#fff', 2, 9, 4, 3); r('#fff', 11, 9, 4, 3); r('#596280', 3, 16, 2, 8); r('#596280', 12, 16, 2, 8); });
const cone = () => sprite(13, 17, r => { r('#f0692c', 5, 0, 3, 5); r('#fff', 4, 5, 5, 3); r('#f0692c', 3, 8, 7, 6); r('#b5461a', 0, 14, 13, 2); });
const cat = () => sprite(16, 13, r => { r('#f0a04a', 1, 5, 10, 7); r('#f0a04a', 8, 1, 8, 7); r('#f0a04a', 8, 0, 2, 2); r('#f0a04a', 14, 0, 2, 2); r('#c9752a', 3, 5, 1, 4); r('#c9752a', 6, 5, 1, 4); r('#fff', 11, 5, 3, 3); r(INK, 10, 3, 1, 2); r(INK, 14, 3, 1, 2); r('#f0a04a', 0, 1, 2, 6); });

// ---------- 陷阱 ----------
const phoneWalker = (coat, dark, hair, pants) => sprite(17, 22, r => {
  r(SKIN, 5, 5, 9, 6); r(hair, 3, 1, 11, 5); r(hair, 3, 3, 5, 7); r(hair, 12, 5, 2, 1); r(INK, 11, 8, 2, 1);
  r(coat, 4, 11, 9, 7); r(dark, 4, 16, 9, 2); r(dark, 7, 13, 6, 2); r(SKIN, 13, 12, 2, 2); r(INK, 14, 8, 2, 5); r('#8df0ff', 13, 9, 1, 3);
  r(pants, 5, 18, 3, 3); r(pants, 10, 18, 3, 3); r('#f3ead2', 5, 21, 4, 1); r('#f3ead2', 10, 21, 4, 1);
});
const FUR = '#c98a4b', FUR_D = '#94602e';
const dogSleep = () => sprite(21, 9, r => { r(FUR, 2, 2, 14, 7); r(FUR_D, 4, 1, 8, 3); r(FUR, 12, 3, 8, 6); r(FUR_D, 12, 2, 3, 4); r(INK, 16, 5, 2, 1); r(INK, 19, 6, 2, 2); r(FUR_D, 0, 6, 4, 3); });
const dogRun = () => sprite(23, 16, r => {
  r(FUR, 3, 5, 13, 6); r(FUR_D, 4, 4, 9, 3); r(FUR, 13, 1, 8, 8); r(FUR_D, 13, 0, 3, 4); r(FUR, 0, 1, 3, 6); r(INK, 18, 3, 1, 2); r(INK, 21, 4, 2, 2); r('#fff', 17, 7, 5, 1); r('#d8392f', 17, 8, 3, 1); r('#d8392f', 12, 5, 2, 5);
  r(FUR, 2, 11, 3, 3); r(FUR, 6, 11, 2, 4); r(FUR, 12, 11, 2, 4); r(FUR, 15, 10, 3, 3);
});
const bird = up => sprite(17, 12, r => { r('#8d93ab', 3, 5, 10, 4); r('#6d7390', 0, 6, 4, 2); r('#5b8f8a', 11, 3, 4, 4); r('#f2a72e', 15, 5, 2, 1); r(INK, 13, 4, 1, 1); if (up) r('#b7bccf', 5, 0, 4, 6); else r('#b7bccf', 5, 7, 4, 5); });
const splat = () => sprite(16, 9, r => { r('#fbf6e9', 3, 1, 9, 6); r('#fbf6e9', 1, 3, 13, 3); r('#fbf6e9', 0, 7, 2, 1); r('#fbf6e9', 13, 0, 2, 2); r('#d6d2bd', 4, 5, 8, 2); r('#7d8a5a', 6, 2, 3, 2); });

const ART = {};
function buildArt() {
  for (const v of ['front', 'back', 'side', 'hurt']) for (const h of [0, 1]) ART[`hero_${v}_${h}`] = hero(v, !!h);
  const cars = {
    red: sedan('#d8463a', '#8d2620', '#ff8a70'), blue: sedan('#3b7dd1', '#234d8c', '#83b8f2'), cream: sedan('#eadcb8', '#ab9a70', '#fff8e2'),
    taxi: sedan('#ffc933', '#c28412', '#fff0a8', r => { r('#fff', 15, -1, 7, 2); for (let i = 0; i < 9; i++) r(INK, 4 + i * 4, 12 + i % 2, 2, 1); }),
    boss: sedan('#3a3d52', '#20222f', '#7a7f9c', r => { r('#ffc933', 38, 7, 1, 2); r('#c9ccd8', 1, 13, 38, 1); }),
    scootA: scooter('#e8463c', '#8d2620', '#5b7fc0'), scootB: scooter('#46b2a2', '#1f6f68', '#f0b04a'), scootC: scooter('#f3ead2', '#ab9a70', '#d86f8f'),
    bus: bus(), truck: truck(), train: train(),
  };
  ART.cars = {}; for (const k in cars) ART.cars[k] = { r: cars[k], l: flip(cars[k]), w: cars[k].width, h: cars[k].height };
  Object.assign(ART, { cup: cup(), helmet: helmetIcon(), heart1: heart(true), heart0: heart(false),
    tree: tree('#5fb35a', '#3a8450', '#b4dc78'), tree2: tree('#f09a3c', '#c4622a', '#ffd27a'), bush: bush(), vending: vending(), mailbox: mailbox(), cone: cone(), cat: cat() });
  const both = c => ({ r: c, l: flip(c) });
  ART.phone = [both(phoneWalker('#d86f8f', '#a5476a', '#6b3f2a', '#4d566e')), both(phoneWalker('#46b2a2', '#1f6f68', '#2b2430', '#5a4a6e'))];
  ART.dogSleep = both(dogSleep()); ART.dogRun = both(dogRun()); ART.bird = [both(bird(true)), both(bird(false))]; ART.splat = splat();
  ART.drop = sprite(4, 7, r => { r('#fbf6e9', 1, 0, 2, 7); r('#fbf6e9', 0, 3, 4, 3); }); ART.zzz = pixelText('z', 12, '#fff');
  const ghost = makeCanvas(ART.cup.width, ART.cup.height), gg = ghost.getContext('2d'); gg.globalAlpha = .28; gg.drawImage(ART.cup, 0, 0); ART.cup0 = ghost;
  ART.sound1 = sprite(16, 14, r => { r(INK, 0, 4, 4, 6); r(INK, 4, 2, 2, 10); r(INK, 6, 0, 2, 14); r(INK, 10, 4, 1, 6); r(INK, 13, 2, 1, 10); }, null);
  ART.sound0 = sprite(16, 14, r => { r(INK, 0, 4, 4, 6); r(INK, 4, 2, 2, 10); r(INK, 6, 0, 2, 14); for (let i = 0; i < 6; i++) { r('#c8342f', 10 + i, 4 + i, 1, 2); r('#c8342f', 15 - i, 4 + i, 1, 2); } }, null);
  ART.pause = sprite(12, 14, r => { r(INK, 1, 0, 4, 14); r(INK, 8, 0, 4, 14); }, null);
  ART.sign = pixelText('打卡處', 13, '#ffe9a8');
}
