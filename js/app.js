// 世界の評価の高いワイン — 産地・葡萄・土壌・気候
// 日本酒版(japan-ranked-in-sake-map)の構成を、米→葡萄、仕込み水→土壌・気候に置き換えたもの。
(function () {
  const DATA = (window.WINE_LIST || []).slice();
  const WORLD = (window.WORLD_OUTLINE && window.WORLD_OUTLINE.rings) || [];
  const S = {sel: null, mode: 'score', view: 'world', metric: 'score', skMid: 'soil', skEnd: 'score', skColor: 'grape', hover: null};

  const GRAPES = ['カベルネ・ソーヴィニヨン', 'サンジョヴェーゼ', 'ピノ・ノワール', 'シャルドネ', 'ジンファンデル', 'ソーヴィニヨン・ブラン', 'メルロー', 'ネッビオーロ', 'シラー', 'テンプラニーリョ', 'グルナッシュ', 'その他'];
  const GRAPE_C = ['#8c2f39', '#d1603d', '#c05a8e', '#d9a521', '#6a4c93', '#5aa469', '#3b78c2', '#a0522d', '#4f6d8f', '#e08a8f', '#2a9d8f', '#a9a59c'];
  const SOILS = ['火山性', '石灰質・泥灰土', '砂利・沖積土', '砂質ローム', '片岩・花崗岩', '粘土質', '複数・未確認'];
  const SOIL_C = {'火山性': '#c2553b', '石灰質・泥灰土': '#c9a227', '砂利・沖積土': '#3b78c2', '砂質ローム': '#d98a2b', '片岩・花崗岩': '#6b6f7a', '粘土質': '#8a5a44'};
  const CLIMS = ['冷涼(海の影響)', '海洋性(温和)', '地中海性(温暖・乾燥)', '大陸性(寒暖差大)'];
  const CLIM_C = {'冷涼(海の影響)': '#3aa0c9', '海洋性(温和)': '#4a9d6f', '地中海性(温暖・乾燥)': '#d98a2b', '大陸性(寒暖差大)': '#8a5aa8'};
  const TYPES = ['赤', '白', '泡', '酒精強化・甘口'];
  const TYPE_C = {'赤': '#8c2f39', '白': '#d9a521', '泡': '#5aa0c9', '酒精強化・甘口': '#8a5a44'};
  const COUNTRIES = ['アメリカ', 'イタリア', 'フランス', 'スペイン', 'ポルトガル', 'オーストラリア', 'ニュージーランド', 'アルゼンチン', 'ジョージア'];
  const SCORE_B = ['97〜98点', '95〜96点', '93〜94点', '90〜92点'];
  const SCORE_BC = ['#8c2f39', '#d1603d', '#d9a521', '#a9a59c'];
  const ABV_B = ['13.5%以下', '14.0〜14.4%', '14.5%以上', '酒精強化(16%)', '未確認'];
  const ABV_BC = ['#3aa0c9', '#a9a59c', '#c2553b', '#8a5a44', '#cfcac0'];
  const NEUTRAL = '#a9a59c';
  const abvScale = d3.scaleLinear().domain([12.8, 14, 15.2]).range(['#3aa0c9', NEUTRAL, '#c2553b']).clamp(true);
  const VIEWS = {
    world: {box: [-170, 180, -56, 72], lab: 8},
    west: {box: [-136, -108, 33, 47.2], lab: 30},
    napa: {box: [-123.75, -121.75, 38.05, 38.95], lab: 30},
    europe: {box: [-10.5, 47.5, 35, 48.5], lab: 12},
    tuscany: {box: [9.6, 12.6, 42.5, 44.1], lab: 30}
  };

  const grapeColor = (g) => GRAPE_C[Math.max(0, GRAPES.indexOf(g))];
  const scoreBand = (s) => (s >= 97 ? SCORE_B[0] : s >= 95 ? SCORE_B[1] : s >= 93 ? SCORE_B[2] : SCORE_B[3]);
  const abvBand = (d) => (d.abv == null ? ABV_B[4] : d.abv >= 15.5 ? ABV_B[3] : d.abv >= 14.5 ? ABV_B[2] : d.abv >= 14 ? ABV_B[1] : ABV_B[0]);
  const fmtAbv = (v) => (v == null ? '未確認' : v.toFixed(1) + '%');
  const safeUrl = (u) => (typeof u === 'string' && /^https?:\/\//.test(u) ? u : null);
  const full = (d) => d.brand + ' ' + d.wine + (d.vintage === 'NV' ? ' NV' : ' ' + d.vintage);

  function h(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  const draws = {};
  function draw(name) {
    document.querySelectorAll('[data-draw="' + name + '"]').forEach((el) => {
      try { draws[name](el); } catch (e) { console.error('draw ' + name + ' failed', e); }
    });
  }
  function pick(brand) {
    S.sel = S.sel === brand ? null : brand;
    ['map', 'scatter', 'strip', 'detail', 'sankey'].forEach(draw);
  }
  function chip(parent, color, label, hollow) {
    const c = h('span', 'sk-chip');
    const sw = h('span', 'sk-sw' + (hollow ? ' sk-hol' : ''));
    if (!hollow) sw.style.background = color;
    c.append(sw, h('span', null, label));
    parent.append(c);
  }
  function tipFor(el) {
    const tip = h('div', 'sk-tip');
    tip.hidden = true;
    el.append(tip);
    return {
      show(title, x, y, lines) {
        tip.replaceChildren(h('strong', null, title), ...lines.filter(Boolean).map((t) => h('span', null, t)));
        tip.hidden = false;
        const w = tip.offsetWidth, hh = tip.offsetHeight, W = el.clientWidth;
        let lx = x + 12, ly = y - hh - 10;
        if (lx + w > W) lx = Math.max(0, x - w - 12);
        if (ly < 0) ly = y + 14;
        tip.style.left = lx + 'px';
        tip.style.top = ly + 'px';
      },
      hide() { tip.hidden = true; }
    };
  }
  function placeLabels(items, W, dots) {
    const boxes = [], out = [];
    const hitDot = (b, it) => (dots || []).some((o) => !(o.x === it.x && o.y === it.y) && b[0] < o.x + 6 && b[2] > o.x - 6 && b[1] < o.y + 6 && b[3] > o.y - 6);
    items.forEach((it) => {
      const w = it.text.length * 6.4 + 6;
      let x = it.x + it.r + 3, anchor = 'start';
      if (x + w > W) { x = it.x - it.r - 3; anchor = 'end'; }
      const bx = anchor === 'start' ? x : x - w;
      const b = [bx, it.y - 7, bx + w, it.y + 7];
      if (bx < 0) return;
      if (!it.force && (hitDot(b, it) || boxes.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]))) return;
      boxes.push(b);
      out.push({x, y: it.y + 4, anchor, text: it.text});
    });
    return out;
  }
  function drawLabels(svg, labels) {
    svg.append('g').selectAll('text').data(labels).join('text')
      .attr('class', 'sk-lab').attr('x', (d) => d.x).attr('y', (d) => d.y)
      .attr('text-anchor', (d) => d.anchor).text((d) => d.text).style('pointer-events', 'none');
  }

  // ---- 集計(リード文) ----
  const SUM = (() => {
    const by = (k) => d3.rollups(DATA, (v) => v.length, (d) => d[k]).sort((a, b) => b[1] - a[1]);
    const c = by('country'), g = by('grape').filter((x) => x[0] !== 'その他');
    const abv = DATA.filter((d) => d.abv != null && d.abv < 15.5).map((d) => d.abv);
    const topG = g.filter((x) => x[1] === g[0][1]).map((x) => x[0]);
    return {
      n: DATA.length, nCountry: c.length, top1: c[0][0], top1N: c[0][1], top2: c[1][0], top2N: c[1][1],
      topGrape: topG.join('と'), topGrapeN: g[0][1], nRed: DATA.filter((d) => d.type === '赤').length,
      medPrice: '$' + d3.median(DATA, (d) => d.price), nUnder50: DATA.filter((d) => d.price <= 50).length,
      nAbv: DATA.filter((d) => d.abv != null).length, medAbv: d3.median(abv).toFixed(1) + '%',
      nSoil: DATA.filter((d) => d.soil !== '複数・未確認').length,
      nLime: DATA.filter((d) => d.soil === '石灰質・泥灰土').length,
      nMed: DATA.filter((d) => d.climate === '地中海性(温暖・乾燥)').length
    };
  })();
  draws.fig = (el) => { const v = SUM[el.dataset.field]; el.textContent = v == null ? '—' : String(v); };

  // ---- 地図 ----
  function enc(d, mode, rs) {
    if (mode === 'type') return {fill: TYPE_C[d.type], r: 6};
    if (mode === 'grape') return {fill: grapeColor(d.grape), r: 6};
    if (mode === 'soil') return SOIL_C[d.soil] ? {fill: SOIL_C[d.soil], r: 6} : {hollow: true, r: 4.5};
    if (mode === 'climate') return {fill: CLIM_C[d.climate], r: 6};
    if (mode === 'abv') return d.abv == null ? {hollow: true, r: 4.5} : {fill: abvScale(d.abv), r: 6};
    return {fill: '#8c2f39', r: rs(d.score)};
  }
  function valueLine(d, mode) {
    if (mode === 'type') return 'タイプ: ' + d.type;
    if (mode === 'grape') return '葡萄: ' + d.grape_note;
    if (mode === 'soil') return '土壌: ' + d.soil;
    if (mode === 'climate') return '気候: ' + d.climate;
    if (mode === 'abv') return 'アルコール度数: ' + fmtAbv(d.abv);
    return d.score + '点・$' + d.price;
  }
  draws.map = (el) => {
    el.replaceChildren();
    const mode = S.mode, V = VIEWS[S.view], [x0, x1, y0, y1] = V.box;
    const W = Math.max(260, el.clientWidth);
    const k = Math.cos((((y0 + y1) / 2) * Math.PI) / 180);
    const sc = W / ((x1 - x0) * k);
    const H = Math.round((y1 - y0) * sc);
    const P = (lon, lat) => [(lon - x0) * k * sc, (y1 - lat) * sc];
    const svg = d3.select(el).append('svg').attr('viewBox', '0 0 ' + W + ' ' + H).attr('width', '100%')
      .attr('role', 'img').attr('aria-label', '評価の高いワイン ' + DATA.length + ' 本の産地を地図に置いた図');
    const cid = 'clip-' + Math.random().toString(36).slice(2, 8);
    svg.append('clipPath').attr('id', cid).append('rect').attr('width', W).attr('height', H);
    svg.append('rect').attr('class', 'sk-sea').attr('width', W).attr('height', H).attr('rx', 6);
    const land = svg.append('g').attr('clip-path', 'url(#' + cid + ')');
    WORLD.forEach((r) => {
      let p = '', inside = false;
      for (let i = 0; i < r.length; i += 2) {
        const lon = r[i] / 100, lat = r[i + 1] / 100;
        if (lon > x0 - 8 && lon < x1 + 8 && lat > y0 - 8 && lat < y1 + 8) inside = true;
        const q = P(lon, lat);
        p += (i ? 'L' : 'M') + q[0].toFixed(1) + ',' + q[1].toFixed(1);
      }
      if (inside) land.append('path').attr('class', 'sk-land').attr('d', p + 'Z');
    });
    const ext = d3.extent(DATA, (d) => d.score);
    const rs = d3.scaleSqrt().domain(ext).range([4, 10]);
    const inView = DATA.filter((d) => d.lon >= x0 && d.lon <= x1 && d.lat >= y0 && d.lat <= y1);
    const pts = inView.map((d) => { const q = P(d.lon, d.lat); return {d, x: q[0], y: q[1], e: enc(d, mode, rs)}; })
      .sort((a, b) => (a.e.hollow ? 0 : 1) - (b.e.hollow ? 0 : 1) || a.d.score - b.d.score);
    const tip = tipFor(el);
    const g = svg.append('g');
    pts.forEach((p) => {
      const c = g.append('circle').attr('cx', p.x).attr('cy', p.y).attr('r', p.e.r)
        .attr('class', 'sk-dot' + (p.e.hollow ? ' sk-hollow' : '') + (S.sel === p.d.brand ? ' sk-on' : ''));
      if (!p.e.hollow) c.style('fill', p.e.fill).style('fill-opacity', 0.9);
    });
    g.selectAll('circle.sk-hit').data(pts).join('circle').attr('class', 'sk-hit')
      .attr('cx', (p) => p.x).attr('cy', (p) => p.y).attr('r', S.view === 'world' ? 8 : 12)
      .on('pointerenter pointermove', (ev, p) => tip.show(p.d.brand, (p.x / W) * el.clientWidth, (p.y / W) * el.clientWidth,
        [p.d.rank + '位・' + p.d.country + ' ' + p.d.region, valueLine(p.d, mode)]))
      .on('pointerleave', () => tip.hide())
      .on('click', (ev, p) => pick(p.d.brand));
    const labs = pts.slice().sort((a, b) => (S.sel === b.d.brand) - (S.sel === a.d.brand) || a.d.rank - b.d.rank)
      .filter((p, i) => i < (W < 480 ? Math.min(6, V.lab) : V.lab) || S.sel === p.d.brand)
      .map((p) => ({x: p.x, y: p.y, r: p.e.r, text: p.d.brand, force: S.sel === p.d.brand}));
    drawLabels(svg, placeLabels(labs, W));

    const lg = h('div', 'sk-legend');
    lg.append(h('span', null, 'この範囲に ' + inView.length + ' 本'));
    if (mode === 'score') {
      lg.append(h('span', null, '円が大きいほど点数が高い(' + ext[0] + '〜' + ext[1] + '点)'));
    } else if (mode === 'abv') {
      const bar = h('span', 'sk-bar');
      bar.style.background = 'linear-gradient(90deg,#3aa0c9,' + NEUTRAL + ',#c2553b)';
      lg.append(h('span', null, '低い 13%'), bar, h('span', null, '15% 高い'));
      chip(lg, null, '未確認(' + inView.filter((d) => d.abv == null).length + ')', true);
    } else {
      const key = mode;
      const order = mode === 'type' ? TYPES : mode === 'grape' ? GRAPES : mode === 'soil' ? SOILS : CLIMS;
      order.forEach((name) => {
        const n = inView.filter((d) => d[key] === name).length;
        if (!n) return;
        const c = mode === 'type' ? TYPE_C[name] : mode === 'grape' ? grapeColor(name) : mode === 'soil' ? SOIL_C[name] : CLIM_C[name];
        chip(lg, c, name + '(' + n + ')', !c);
      });
    }
    el.append(lg);
  };

  draws.detail = (el) => {
    el.replaceChildren();
    const d = DATA.find((r) => r.brand === S.sel);
    if (!d) return;
    el.append(h('h3', null, full(d)), h('div', 'sk-sub', d.rank + '位・' + d.score + '点・$' + d.price + ' / ' + d.country + ' ' + d.region));
    const dl = h('dl', 'sk-dl');
    const add = (t, v) => dl.append(h('dt', null, t), h('dd', null, v));
    add('タイプ', d.type);
    add('葡萄', d.grape_note);
    add('土壌', d.soil + (d.soil_note ? '(' + d.soil_note + ')' : ''));
    if (d.soil_src && d.soil_src !== '—') add('土壌の出典', d.soil_src);
    add('気候', d.climate);
    add('アルコール度数', fmtAbv(d.abv) + (d.abv_src ? '(' + d.abv_src + 'の表示)' : ''));
    el.append(dl);
    const u = safeUrl(d.url);
    if (u) {
      const p = h('p', 'sk-note');
      const a = h('a', null, '販売店の商品ページ');
      a.href = u; a.target = '_blank'; a.rel = 'noopener';
      p.append(a);
      el.append(p);
    }
  };

  // ---- 価格 × 点数 ----
  draws.scatter = (el) => {
    el.replaceChildren();
    const W = Math.max(260, el.clientWidth), H = Math.round(Math.min(440, Math.max(300, W * 0.62)));
    const m = {t: 20, r: 16, b: 46, l: 38};
    const x = d3.scaleLog().domain([12, 240]).range([m.l, W - m.r]);
    const y = d3.scaleLinear().domain([89.4, 98.6]).range([H - m.b, m.t]);
    const svg = d3.select(el).append('svg').attr('viewBox', '0 0 ' + W + ' ' + H).attr('width', '100%')
      .attr('role', 'img').attr('aria-label', DATA.length + ' 本を価格と点数で置いた散布図');
    const xt = [15, 25, 50, 100, 200], yt = d3.range(90, 99);
    svg.append('g').selectAll('line').data(yt).join('line').attr('class', 'sk-grid')
      .attr('x1', m.l).attr('x2', W - m.r).attr('y1', (v) => y(v)).attr('y2', (v) => y(v));
    svg.append('g').selectAll('line').data(xt).join('line').attr('class', 'sk-grid')
      .attr('x1', (v) => x(v)).attr('x2', (v) => x(v)).attr('y1', m.t).attr('y2', H - m.b);
    svg.append('g').selectAll('text').data(xt).join('text').attr('x', (v) => x(v)).attr('y', H - m.b + 16)
      .attr('text-anchor', 'middle').text((v) => '$' + v);
    svg.append('g').selectAll('text').data(yt).join('text').attr('x', m.l - 6).attr('y', (v) => y(v) + 4)
      .attr('text-anchor', 'end').text((v) => v);
    svg.append('text').attr('x', W - m.r).attr('y', H - 8).attr('text-anchor', 'end').text('価格(米ドル、対数目盛) →');
    svg.append('text').attr('x', m.l - 30).attr('y', 12).text('点数');
    // 同じ点数・近い価格の点が重ならないよう、縦に少しずらす
    const seen = {};
    const pts = DATA.slice().sort((a, b) => a.rank - b.rank).map((d) => {
      const key = d.score + ':' + Math.round(x(d.price) / 11);
      const i = seen[key] = (seen[key] || 0) + 1;
      const off = i === 1 ? 0 : (i % 2 ? 1 : -1) * Math.ceil((i - 1) / 2) * 0.15;
      return {d, x: x(d.price), y: y(d.score + off)};
    });
    const tip = tipFor(el);
    const g = svg.append('g');
    pts.forEach((p) => {
      g.append('circle').attr('cx', p.x).attr('cy', p.y).attr('r', 6)
        .attr('class', 'sk-dot' + (S.sel === p.d.brand ? ' sk-on' : '')).style('fill', grapeColor(p.d.grape));
    });
    g.selectAll('circle.sk-hit').data(pts).join('circle').attr('class', 'sk-hit')
      .attr('cx', (p) => p.x).attr('cy', (p) => p.y).attr('r', 10)
      .on('pointerenter pointermove', (ev, p) => tip.show(p.d.brand, (p.x / W) * el.clientWidth, (p.y / W) * el.clientWidth,
        [p.d.wine, p.d.rank + '位・' + p.d.score + '点・$' + p.d.price, '葡萄: ' + p.d.grape]))
      .on('pointerleave', () => tip.hide())
      .on('click', (ev, p) => pick(p.d.brand));
    const labs = pts.slice().sort((a, b) => (S.sel === b.d.brand) - (S.sel === a.d.brand) || a.d.rank - b.d.rank)
      .filter((p, i) => i < 30 || S.sel === p.d.brand)
      .map((p) => ({x: p.x, y: p.y, r: 6, text: p.d.brand, force: S.sel === p.d.brand}));
    drawLabels(svg, placeLabels(labs, W, pts));
    const lg = h('div', 'sk-legend');
    GRAPES.forEach((name) => {
      const n = DATA.filter((d) => d.grape === name).length;
      if (n) chip(lg, grapeColor(name), name + '(' + n + ')');
    });
    el.append(lg);
  };

  // ---- 葡萄ごとの分布 ----
  const METRIC = {
    score: {get: (d) => d.score, fmt: (v) => (Number.isInteger(v) ? v : v.toFixed(1)) + '点', left: '← 低い(点数)', right: '高い →', pad: 0.6, ticks: (v) => v},
    price: {get: (d) => d.price, fmt: (v) => '$' + Math.round(v), left: '← 安い(価格、対数目盛)', right: '高い →', log: true, ticks: (v) => '$' + v},
    abv: {get: (d) => d.abv, fmt: (v) => v.toFixed(1) + '%', left: '← 低い(アルコール度数)', right: '高い →', pad: 0.3, ticks: (v) => v + '%'}
  };
  draws.strip = (el) => {
    el.replaceChildren();
    const M = METRIC[S.metric];
    const data = DATA.filter((d) => M.get(d) != null);
    const groups = d3.groups(data, (d) => d.grape).map(([name, rows]) => ({name, rows, med: d3.median(rows, M.get)}))
      .sort((a, b) => (a.name === 'その他') - (b.name === 'その他') || b.med - a.med || b.rows.length - a.rows.length);
    const W = Math.max(260, el.clientWidth), rowH = 44, m = {t: 8, r: 16, b: 40, l: W < 480 ? 118 : 150};
    const H = m.t + m.b + rowH * groups.length;
    const xe = d3.extent(data, M.get);
    const x = M.log ? d3.scaleLog().domain([12, 240]).range([m.l, W - m.r])
      : d3.scaleLinear().domain([xe[0] - M.pad, xe[1] + M.pad]).range([m.l, W - m.r]);
    const svg = d3.select(el).append('svg').attr('viewBox', '0 0 ' + W + ' ' + H).attr('width', '100%')
      .attr('role', 'img').attr('aria-label', '葡萄の種類ごとに ' + data.length + ' 本を並べた図');
    const xt = M.log ? [15, 25, 50, 100, 200] : x.ticks(W < 420 ? 5 : 9);
    svg.append('g').selectAll('line').data(xt).join('line').attr('class', 'sk-grid')
      .attr('x1', (v) => x(v)).attr('x2', (v) => x(v)).attr('y1', m.t).attr('y2', H - m.b);
    svg.append('g').selectAll('text').data(xt).join('text').attr('x', (v) => x(v)).attr('y', H - m.b + 16)
      .attr('text-anchor', 'middle').text(M.ticks);
    svg.append('text').attr('x', m.l).attr('y', H - 6).text(M.left);
    svg.append('text').attr('x', W - m.r).attr('y', H - 6).attr('text-anchor', 'end').text(M.right);
    const tip = tipFor(el);
    const pts = [];
    groups.forEach((gr, gi) => {
      const cy = m.t + rowH * gi + rowH / 2;
      svg.append('text').attr('x', 0).attr('y', cy - 2).style('fill', 'var(--color-fg)').text(gr.name);
      svg.append('text').attr('x', 0).attr('y', cy + 12).text(gr.rows.length + ' 本・中央値 ' + M.fmt(gr.med));
      svg.append('line').attr('x1', x(gr.med)).attr('x2', x(gr.med)).attr('y1', cy - 17).attr('y2', cy + 17)
        .style('stroke', 'var(--color-fg)').style('stroke-width', 1.5);
      const levels = [];
      gr.rows.slice().sort((a, b) => M.get(a) - M.get(b)).forEach((d) => {
        const px = x(M.get(d));
        let lv = 0;
        while (levels[lv] != null && px - levels[lv] < 11) lv++;
        levels[lv] = px;
        const off = (lv % 2 ? -1 : 1) * Math.ceil(lv / 2) * 9;
        pts.push({d, x: px, y: cy + off});
      });
    });
    const g = svg.append('g');
    pts.forEach((p) => {
      g.append('circle').attr('cx', p.x).attr('cy', p.y).attr('r', 5)
        .attr('class', 'sk-dot' + (S.sel === p.d.brand ? ' sk-on' : '')).style('fill', grapeColor(p.d.grape));
    });
    g.selectAll('circle.sk-hit').data(pts).join('circle').attr('class', 'sk-hit')
      .attr('cx', (p) => p.x).attr('cy', (p) => p.y).attr('r', 9)
      .on('pointerenter pointermove', (ev, p) => tip.show(p.d.brand, (p.x / W) * el.clientWidth, (p.y / W) * el.clientWidth,
        [p.d.wine, p.d.score + '点・$' + p.d.price + '・' + fmtAbv(p.d.abv), '葡萄: ' + p.d.grape_note]))
      .on('pointerleave', () => tip.hide())
      .on('click', (ev, p) => pick(p.d.brand));
    if (S.sel) {
      const p = pts.find((q) => q.d.brand === S.sel);
      if (p) drawLabels(svg, placeLabels([{x: p.x, y: p.y - 12, r: 0, text: p.d.brand, force: true}], W));
    }
    if (S.metric === 'abv') el.append(h('p', 'sk-note', 'アルコール度数を確認できた ' + data.length + ' 本だけを描いています。'));
  };

  // ---- サンキー図: 葡萄 → テロワール → 銘柄 → 終点 ----
  const MID = {
    soil: {head: '土壌', order: SOILS, get: (d) => d.soil},
    climate: {head: '気候', order: CLIMS, get: (d) => d.climate},
    country: {head: '国', order: COUNTRIES, get: (d) => d.country}
  };
  const END = {
    score: {head: '点数', order: SCORE_B, colors: SCORE_BC, get: (d) => scoreBand(d.score)},
    abv: {head: 'アルコール度数', order: ABV_B, colors: ABV_BC, get: abvBand},
    type: {head: 'タイプ', order: TYPES, colors: TYPES.map((t) => TYPE_C[t]), get: (d) => d.type}
  };
  function layout(data, Wraw) {
    const mid = MID[S.skMid], end = END[S.skEnd];
    const cols = [{key: 'grape', order: GRAPES}, {key: 'mid', order: mid.order}, {key: 'brand', order: null}, {key: 'end', order: end.order}];
    const bi = (d) => [mid.order.indexOf(d.mid), end.order.indexOf(d.end), GRAPES.indexOf(d.grape), d.rank];
    const brands = data.slice().sort((a, b) => {
      const p = bi(a), q = bi(b);
      for (let i = 0; i < p.length; i++) if (p[i] !== q[i]) return p[i] - q[i];
      return 0;
    }).map((d) => d.brand);
    cols[2].order = brands;
    const W = Math.max(600, Wraw), unit = 13, gap = 9, top = 30, nodeW = 10;
    const labelL = 150, labelR = 118;
    const usable = W - labelL - labelR - nodeW;
    const xs = [labelL, labelL + usable * 0.36, labelL + usable * 0.60, labelL + usable];
    const present = cols.map((c) => c.order.filter((name) => data.some((d) => d[c.key] === name)));
    const totals = present.map((p, ci) => data.length * unit + (p.length - 1) * (ci === 2 ? 0 : gap));
    const maxH = Math.max(...totals);
    const nodes = {};
    cols.forEach((c, ci) => {
      let y = top + (maxH - totals[ci]) / 2;
      present[ci].forEach((name) => {
        const n = data.filter((d) => d[c.key] === name).length;
        nodes[ci + ':' + name] = {ci, name, x: xs[ci], y, h: n * unit, n, inUsed: 0, outUsed: 0};
        y += n * unit + (ci === 2 ? 0 : gap);
      });
    });
    const links = [];
    for (let ci = 0; ci < 3; ci++) {
      const a = cols[ci].key, b = cols[ci + 1].key;
      const items = data.map((d) => ({d, s: nodes[ci + ':' + d[a]], t: nodes[(ci + 1) + ':' + d[b]]}));
      const bo = (it) => brands.indexOf(it.d.brand);
      items.slice().sort((p, q) => p.s.y - q.s.y || p.t.y - q.t.y || bo(p) - bo(q))
        .forEach((it) => { it.y0 = it.s.y + it.s.outUsed; it.s.outUsed += unit; });
      items.slice().sort((p, q) => p.t.y - q.t.y || p.s.y - q.s.y || bo(p) - bo(q))
        .forEach((it) => { it.y1 = it.t.y + it.t.inUsed; it.t.inUsed += unit; });
      items.forEach((it) => links.push({d: it.d, x0: it.s.x + nodeW, x1: it.t.x, y0: it.y0, y1: it.y1}));
    }
    return {nodes: Object.values(nodes), links, unit, nodeW, xs, H: top + maxH + 6, W, mid, end};
  }
  function bandPath(l, u) {
    const mx = (l.x0 + l.x1) / 2;
    return 'M' + l.x0 + ',' + l.y0 + 'C' + mx + ',' + l.y0 + ' ' + mx + ',' + l.y1 + ' ' + l.x1 + ',' + l.y1 +
      'L' + l.x1 + ',' + (l.y1 + u) + 'C' + mx + ',' + (l.y1 + u) + ' ' + mx + ',' + (l.y0 + u) + ' ' + l.x0 + ',' + (l.y0 + u) + 'Z';
  }
  draws.sankey = (el) => {
    el.replaceChildren();
    const data = DATA.map((d) => Object.assign({}, d, {mid: MID[S.skMid].get(d), end: END[S.skEnd].get(d)}));
    const L = layout(data, el.clientWidth);
    const endColor = (name) => L.end.colors[L.end.order.indexOf(name)];
    const color = (d) => (S.skColor === 'grape' ? grapeColor(d.grape) : endColor(d.end));
    const focus = S.hover || (S.sel ? {key: 'brand', name: S.sel} : null);
    const on = (d) => !focus || d[focus.key] === focus.name;
    const svg = d3.select(el).append('svg').attr('viewBox', '0 0 ' + L.W + ' ' + L.H)
      .attr('width', L.W).attr('height', L.H).attr('role', 'img')
      .attr('aria-label', data.length + ' 本を、葡萄・' + L.mid.head + '・銘柄・' + L.end.head + 'の順につないだサンキー図');
    ['葡萄', L.mid.head, '銘柄', L.end.head].forEach((t, i) => {
      svg.append('text').attr('class', 'sk-colhead').attr('x', L.xs[i] + L.nodeW / 2).attr('y', 14).attr('text-anchor', 'middle').text(t);
    });
    const tip = h('div', 'sk-tip');
    tip.hidden = true; el.append(tip);
    const showTip = (ev, title, lines) => {
      tip.replaceChildren(h('strong', null, title), ...lines.map((t) => h('span', null, t)));
      tip.hidden = false;
      const box = el.getBoundingClientRect();
      let x = ev.clientX - box.left + 12;
      const y = ev.clientY - box.top + 12;
      if (x + tip.offsetWidth > el.clientWidth) x = ev.clientX - box.left - tip.offsetWidth - 12;
      tip.style.left = Math.max(0, x) + 'px'; tip.style.top = y + 'px';
    };
    const hideTip = () => { tip.hidden = true; };
    const setHover = (v) => { S.hover = v; draw('sankey'); };
    const lines = (d) => [d.wine, d.country + ' ' + d.region, '葡萄: ' + d.grape, '土壌: ' + d.soil + ' / 気候: ' + d.climate, d.score + '点・$' + d.price + '・' + fmtAbv(d.abv)];
    svg.append('g').selectAll('path').data(L.links).join('path')
      .attr('class', 'sk-flow').attr('d', (l) => bandPath(l, L.unit - 1))
      .style('fill', (l) => color(l.d)).style('opacity', (l) => (on(l.d) ? (focus ? 0.85 : 0.5) : 0.07))
      .on('pointermove', (ev, l) => showTip(ev, l.d.brand, lines(l.d)))
      .on('pointerleave', hideTip)
      .on('click', (ev, l) => pick(l.d.brand));
    const g = svg.append('g');
    const KEYS = ['grape', 'mid', 'brand', 'end'];
    L.nodes.forEach((n) => {
      const key = KEYS[n.ci];
      const isOn = !focus || (focus.key === key ? focus.name === n.name : data.some((d) => d[key] === n.name && on(d)));
      const r = g.append('rect').attr('class', 'sk-node').attr('x', n.x).attr('y', n.y)
        .attr('width', L.nodeW).attr('height', Math.max(2, n.h - (n.ci === 2 ? 1 : 0))).style('opacity', isOn ? 1 : 0.3);
      if (n.ci === 0) r.style('fill', grapeColor(n.name));
      if (n.ci === 3) r.style('fill', endColor(n.name));
      const right = n.ci >= 2;
      const t = g.append('text').attr('class', n.ci === 2 ? 'sk-brand' : null)
        .attr('x', right ? n.x + L.nodeW + 5 : n.x - 5).attr('y', n.y + n.h / 2 + 4)
        .attr('text-anchor', right ? 'start' : 'end').style('opacity', isOn ? 1 : 0.35)
        .text(n.ci === 2 ? (n.name.length > 22 ? n.name.slice(0, 21) + '…' : n.name) : n.name + ' ' + n.n);
      if (n.ci === 2 && S.sel === n.name) t.style('font-weight', 700);
      g.append('rect').attr('class', 'sk-hit')
        .attr('x', right ? n.x : n.x - 140).attr('y', n.y)
        .attr('width', L.nodeW + (n.ci === 2 ? 130 : n.ci === 3 ? 110 : 140)).attr('height', Math.max(8, n.h))
        .on('pointerenter', () => { if (n.ci !== 2) setHover({key, name: n.name}); })
        .on('pointermove', (ev) => {
          if (n.ci === 2) { const d = data.find((q) => q.brand === n.name); showTip(ev, d.brand, lines(d)); }
          else showTip(ev, n.name, [n.n + ' 本']);
        })
        .on('pointerleave', () => { hideTip(); if (n.ci !== 2 && S.hover) setHover(null); })
        .on('click', () => {
          if (n.ci === 2) { pick(n.name); return; }
          setHover(S.hover && S.hover.name === n.name ? null : {key, name: n.name});
        });
    });
    const lg = h('div', 'sk-legend');
    if (S.skColor === 'grape') GRAPES.filter((n) => data.some((d) => d.grape === n)).forEach((n) => chip(lg, grapeColor(n), n));
    else L.end.order.filter((n) => data.some((d) => d.end === n)).forEach((n) => chip(lg, endColor(n), n));
    el.append(lg);
  };

  // ---- 土壌 × 気候 の集計表 ----
  draws.cross = (el) => {
    el.replaceChildren();
    const max = d3.max(SOILS.flatMap((s) => CLIMS.map((c) => DATA.filter((d) => d.soil === s && d.climate === c).length)));
    const thead = h('thead'), hr = h('tr');
    hr.append(h('th', null, '土壌 ＼ 気候'), ...CLIMS.map((c) => h('th', 'sk-num', c)), h('th', 'sk-num', '計'), h('th', 'sk-num', '点数の中央値'));
    thead.append(hr);
    const tb = h('tbody');
    SOILS.forEach((s) => {
      const rows = DATA.filter((d) => d.soil === s);
      if (!rows.length) return;
      const tr = h('tr');
      tr.append(h('td', null, s));
      CLIMS.forEach((c) => {
        const n = rows.filter((d) => d.climate === c).length;
        const td = h('td', 'sk-num sk-cell', n ? String(n) : '');
        if (n) td.style.background = 'color-mix(in srgb, #8c2f39 ' + Math.round(8 + (n / max) * 42) + '%, transparent)';
        tr.append(td);
      });
      tr.append(h('td', 'sk-num', String(rows.length)), h('td', 'sk-num', String(d3.median(rows, (d) => d.score))));
      tb.append(tr);
    });
    el.append(thead, tb);
  };

  // ---- マリアージュ: 人物 → ワイン → 料理 → 評価 ----
  const PAIRS = (window.PAIRINGS || []).slice();
  const P_ORDER = {
    person: ['田中克幸', '田崎真也', '吉田まさきこ', 'Jancis Robinson', 'Tamlyn Currin', 'Tara Q Thomas', 'Madeline Puckette', 'Fiona Beckett'],
    group: ['カベルネ・ソーヴィニヨン', 'シラー', 'ジンファンデル', 'サンジョヴェーゼ', 'マルベック', 'グルナッシュ', 'ピノ・ノワール', '日本の品種', '泡', 'シャルドネ', 'ソーヴィニヨン・ブラン', 'その他の白', '酒精強化・甘口'],
    food: ['牛肉', '羊肉', 'トマト料理', '鶏肉', '鴨・ジビエ', 'きのこ', '和食(醤油・照り焼き)', 'パテ・フォアグラ', 'チーズ', '魚介'],
    verdict: ['好相性', '合わない']
  };
  const P_HEAD = {person: '人物', group: 'ワイン(葡萄・タイプ)', food: '料理の主素材', verdict: '評価'};
  const P_KEYS = ['person', 'group', 'food'];
  const GROUP_X = {'マルベック': '#7b3f6b', '日本の品種': '#7a9e3a', '泡': '#5aa0c9', 'その他の白': '#c9b458', '酒精強化・甘口': '#8a5a44'};
  const VERDICT_C = {'好相性': '#4a9d6f', '合わない': '#c2553b'};
  const groupColor = (g) => GROUP_X[g] || grapeColor(g);
  const top50Of = (g) => (GRAPES.indexOf(g) >= 0 && g !== 'その他' ? DATA.filter((d) => d.grape === g).length : null);
  S.pColor = 'group'; S.pSel = null; S.pHover = null;

  draws.pairing = (el) => {
    el.replaceChildren();
    const W = Math.max(640, el.clientWidth), unit = 15, gap = 10, top = 30, nodeW = 10, labelL = 138, labelR = 168;
    const usable = W - labelL - labelR - nodeW;
    const xs = [labelL, labelL + usable * 0.46, labelL + usable];
    const idx = (r) => P_KEYS.map((k) => P_ORDER[k].indexOf(r[k]));
    const present = P_KEYS.map((k) => P_ORDER[k].filter((n) => PAIRS.some((r) => r[k] === n)));
    const totals = present.map((p) => PAIRS.length * unit + (p.length - 1) * gap);
    const maxH = Math.max(...totals), H = top + maxH + 6;
    const nodes = {};
    P_KEYS.forEach((k, ci) => {
      let y = top + (maxH - totals[ci]) / 2;
      present[ci].forEach((name) => {
        const n = PAIRS.filter((r) => r[k] === name).length;
        nodes[ci + ':' + name] = {ci, key: k, name, x: xs[ci], y, h: n * unit, n, inUsed: 0, outUsed: 0};
        y += n * unit + gap;
      });
    });
    const links = [];
    for (let ci = 0; ci < P_KEYS.length - 1; ci++) {
      const a = P_KEYS[ci], b = P_KEYS[ci + 1];
      const items = PAIRS.map((r) => ({r, s: nodes[ci + ':' + r[a]], t: nodes[(ci + 1) + ':' + r[b]], o: idx(r)}));
      const cmp = (p, q) => { for (let i = 0; i < P_KEYS.length; i++) if (p.o[i] !== q.o[i]) return p.o[i] - q.o[i]; return p.r.id - q.r.id; };
      items.slice().sort((p, q) => p.s.y - q.s.y || p.t.y - q.t.y || cmp(p, q)).forEach((it) => { it.y0 = it.s.y + it.s.outUsed; it.s.outUsed += unit; });
      items.slice().sort((p, q) => p.t.y - q.t.y || p.s.y - q.s.y || cmp(p, q)).forEach((it) => { it.y1 = it.t.y + it.t.inUsed; it.t.inUsed += unit; });
      items.forEach((it) => links.push({r: it.r, x0: it.s.x + nodeW, x1: it.t.x, y0: it.y0, y1: it.y1}));
    }
    const color = (r) => groupColor(r.group);
    const focus = S.pHover || (S.pSel != null ? {key: 'id', name: S.pSel} : null);
    const on = (r) => !focus || r[focus.key] === focus.name;
    const svg = d3.select(el).append('svg').attr('viewBox', '0 0 ' + W + ' ' + H).attr('width', W).attr('height', H)
      .attr('role', 'img').attr('aria-label', PAIRS.length + ' 組の組み合わせを、人物・ワイン・料理の順につないだサンキー図');
    P_KEYS.forEach((k, i) => svg.append('text').attr('class', 'sk-colhead').attr('x', xs[i] + nodeW / 2).attr('y', 14).attr('text-anchor', 'middle').text(P_HEAD[k]));
    const tip = h('div', 'sk-tip'); tip.hidden = true; el.append(tip);
    const showTip = (ev, title, lines) => {
      tip.replaceChildren(h('strong', null, title), ...lines.map((t) => h('span', null, t)));
      tip.hidden = false;
      const box = el.getBoundingClientRect();
      let x = ev.clientX - box.left + 12;
      if (x + tip.offsetWidth > el.clientWidth) x = ev.clientX - box.left - tip.offsetWidth - 12;
      tip.style.left = Math.max(0, x) + 'px'; tip.style.top = (ev.clientY - box.top + 12) + 'px';
    };
    const hideTip = () => { tip.hidden = true; };
    const setHover = (v) => { S.pHover = v; draw('pairing'); };
    svg.append('g').selectAll('path').data(links).join('path').attr('class', 'sk-flow')
      .attr('d', (l) => bandPath(l, unit - 1.5)).style('fill', (l) => color(l.r))
      .style('opacity', (l) => (on(l.r) ? (focus ? 0.85 : 0.5) : 0.07))
      .on('pointermove', (ev, l) => showTip(ev, l.r.dish + ' × ' + l.r.group, [l.r.person + '(' + l.r.role + ')', 'ワイン: ' + l.r.wine, '理由: ' + l.r.note]))
      .on('pointerleave', hideTip)
      .on('click', (ev, l) => { S.pSel = S.pSel === l.r.id ? null : l.r.id; S.pHover = null; draw('pairing'); draw('pdetail'); });
    const g = svg.append('g');
    Object.values(nodes).forEach((n) => {
      const isOn = !focus || (focus.key === n.key ? focus.name === n.name : PAIRS.some((r) => r[n.key] === n.name && on(r)));
      const rect = g.append('rect').attr('class', 'sk-node').attr('x', n.x).attr('y', n.y).attr('width', nodeW).attr('height', Math.max(2, n.h)).style('opacity', isOn ? 1 : 0.3);
      if (n.ci === 1) rect.style('fill', groupColor(n.name));
      const right = n.ci >= 2;
      g.append('text').attr('x', right ? n.x + nodeW + 5 : n.x - 5).attr('y', n.y + n.h / 2 + 4)
        .attr('text-anchor', right ? 'start' : 'end').style('opacity', isOn ? 1 : 0.35).text(n.name + ' ' + n.n);
      g.append('rect').attr('class', 'sk-hit').attr('x', right ? n.x : n.x - 130).attr('y', n.y).attr('width', nodeW + 130).attr('height', Math.max(10, n.h))
        .on('pointerenter', () => setHover({key: n.key, name: n.name}))
        .on('pointermove', (ev) => {
          const t50 = n.ci === 1 ? top50Of(n.name) : null;
          showTip(ev, n.name, [n.n + ' 組'].concat(t50 != null ? ['Top 50 にこの葡萄が主体のワインは ' + t50 + ' 本'] : []));
        })
        .on('pointerleave', () => { hideTip(); if (S.pHover) setHover(null); })
        .on('click', () => setHover(S.pHover && S.pHover.name === n.name ? null : {key: n.key, name: n.name}));
    });
    const lg = h('div', 'sk-legend');
    present[1].forEach((n) => chip(lg, groupColor(n), n));
    el.append(lg);
  };
  draws.pdetail = (el) => {
    el.replaceChildren();
    const r = PAIRS.find((q) => q.id === S.pSel);
    if (!r) return;
    el.append(h('h3', null, r.dish + ' × ' + r.wine), h('div', 'sk-sub', r.person + '(' + r.role + ')'));
    const dl = h('dl', 'sk-dl');
    const add = (t, v) => dl.append(h('dt', null, t), h('dd', null, v));
    add('理由', r.note); add('料理の主素材', r.food); add('ワインの分類', r.group);
    const t50 = top50Of(r.group);
    if (t50 != null) add('Top 50 との関係', 'この葡萄が主体のワインは ' + t50 + ' 本');
    el.append(dl);
    const p = h('p', 'sk-note'), a = h('a', null, '出典: ' + r.source);
    a.href = r.url; a.target = '_blank'; a.rel = 'noopener'; p.append(a); el.append(p);
  };
  draws.prows = (tb) => {
    tb.replaceChildren();
    PAIRS.forEach((r) => {
      const tr = h('tr');
      [r.person, r.dish, r.wine, r.group, r.note].forEach((v, i) => tr.append(h('td', i === 2 || i === 4 ? 'sk-wraptd' : null, v)));
      const td = h('td'), a = h('a', null, r.source);
      a.href = r.url; a.target = '_blank'; a.rel = 'noopener'; td.className = 'sk-wraptd'; td.append(a); tr.append(td);
      tb.append(tr);
    });
  };
  draws.pfig = (el) => {
    const v = {
      n: PAIRS.length, nPerson: new Set(PAIRS.map((r) => r.person)).size,
      nBeef: PAIRS.filter((r) => r.food === '牛肉').length,
      nBeefKinds: new Set(PAIRS.filter((r) => r.food === '牛肉').map((r) => r.group)).size,
      nPinot: PAIRS.filter((r) => r.group === 'ピノ・ノワール').length,
      nPinotFoods: new Set(PAIRS.filter((r) => r.group === 'ピノ・ノワール').map((r) => r.food)).size
    }[el.dataset.field];
    el.textContent = v == null ? '—' : String(v);
  };

  function fillRows(tb, rows, cells) {
    tb.replaceChildren();
    rows.forEach((d) => {
      const tr = h('tr');
      cells.forEach((c) => {
        const td = h('td', c.cls || null);
        const v = c.f(d);
        if (c.link && safeUrl(d.url)) {
          const a = h('a', null, v);
          a.href = d.url; a.target = '_blank'; a.rel = 'noopener';
          td.append(a);
        } else td.textContent = v;
        tr.append(td);
      });
      tb.append(tr);
    });
  }
  draws.rows = (tb) => fillRows(tb, DATA.slice().sort((a, b) => a.rank - b.rank), [
    {f: (d) => String(d.rank), cls: 'sk-num'}, {f: (d) => d.brand, link: true}, {f: (d) => d.wine + ' ' + d.vintage, cls: 'sk-wraptd'},
    {f: (d) => d.country}, {f: (d) => d.region}, {f: (d) => String(d.score), cls: 'sk-num'}, {f: (d) => '$' + d.price, cls: 'sk-num'},
    {f: (d) => d.type}, {f: (d) => d.grape}, {f: (d) => d.soil}, {f: (d) => d.climate}, {f: (d) => fmtAbv(d.abv), cls: 'sk-num'}
  ]);
  draws.trows = (tb) => fillRows(tb, DATA.filter((d) => d.soil !== '複数・未確認')
    .sort((a, b) => SOILS.indexOf(a.soil) - SOILS.indexOf(b.soil) || a.rank - b.rank), [
    {f: (d) => d.brand}, {f: (d) => d.region}, {f: (d) => d.soil}, {f: (d) => d.soil_note, cls: 'sk-wraptd'},
    {f: (d) => d.soil_src}, {f: (d) => d.climate}, {f: (d) => d.grape}, {f: (d) => String(d.score), cls: 'sk-num'}
  ]);

  const bind = (id, key, names, reset) => {
    const sel = document.getElementById(id);
    if (sel) sel.addEventListener('change', () => { S[key] = sel.value; if (reset) S.hover = null; names.forEach(draw); });
  };
  bind('sk-mode', 'mode', ['map']);
  bind('sk-view', 'view', ['map']);
  bind('sk-metric', 'metric', ['strip']);
  bind('sk-mid', 'skMid', ['sankey'], true);
  bind('sk-end', 'skEnd', ['sankey'], true);
  bind('sk-color', 'skColor', ['sankey']);

  const all = () => Object.keys(draws).forEach(draw);
  let lastW = 0, timer = null;
  window.addEventListener('resize', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const w = document.documentElement.clientWidth;
      if (w === lastW) return;
      lastW = w;
      ['map', 'scatter', 'strip', 'sankey', 'pairing'].forEach(draw);
    }, 150);
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', all); else all();
})();
