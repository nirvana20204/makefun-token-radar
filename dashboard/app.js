// The page: the board, the filter, the detail view and the market's own multiples. Everything it shows
// comes from window.RADAR, which main.ts writes from the snapshot; there is no network here.

const R = window.RADAR;
const $ = (id) => document.getElementById(id);
const state = { view: 'board', q: '', cat: null, chain: null, sort: 'implied', watchOnly: false, sel: R.rows[0] ? R.rows[0].slug : null };

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function money(n) {
  if (n === null || n === undefined) return '--';
  const a = Math.abs(n);
  if (a >= 1e12) return `$${(n / 1e12).toFixed(2)}T`;
  if (a >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (a >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  if (a >= 1e3) return `$${(n / 1e3).toFixed(1)}K`;
  return `$${Math.round(n)}`;
}

const pct = (v) => (v === null || v === undefined ? '--' : `${v > 0 ? '+' : ''}${v.toFixed(1)}%`);

function age(d) {
  if (d === null || d === undefined) return '--';
  if (d >= 365) return `${(d / 365).toFixed(1)}y`;
  return `${d}d`;
}

const mult = (v) => (v === null || v === undefined ? '--' : `${v.toFixed(2)}x`);

function byId(slug) {
  return R.rows.find((r) => r.slug === slug);
}

function filtered() {
  const q = state.q.trim().toLowerCase();
  let rows = R.rows.filter((r) => {
    if (state.watchOnly && !r.on_watchlist) return false;
    if (state.cat !== null && (r.category || 'Uncategorised') !== state.cat) return false;
    if (state.chain !== null && !r.chains.includes(state.chain)) return false;
    if (q !== '' && !(r.name.toLowerCase().includes(q) || (r.category || '').toLowerCase().includes(q) || r.chains.join(' ').toLowerCase().includes(q))) return false;
    return true;
  });
  const key = state.sort;
  rows = rows.slice().sort((a, b) => {
    if (key === 'tvl') return b.tvl_usd - a.tvl_usd;
    if (key === 'growth') return (b.change_7d ?? -999) - (a.change_7d ?? -999);
    if (key === 'age') return (b.age_days ?? -1) - (a.age_days ?? -1);
    if (key === 'multiple') return b.peer_multiple - a.peer_multiple;
    return a.rank - b.rank;
  });
  return rows;
}

function drawStrip() {
  const book = R.peer_book;
  const top = R.rows[0];
  const cats = Object.keys(book.by_category).length;
  $('strip').innerHTML = [
    `<div class="stat hot"><div class="k">Top of the board</div><div class="v">${top ? money(top.implied_value_usd) : '--'}<em> ${top ? esc(top.name) : ''}</em></div></div>`,
    `<div class="stat"><div class="k">Watchlist covered</div><div class="v">${R.watchlist_size}<em> / ${R.board_size} rows</em></div></div>`,
    `<div class="stat"><div class="k">Book multiple</div><div class="v">${mult(book.global)}<em> n=${book.global_n}</em></div></div>`,
    `<div class="stat"><div class="k">Categories priced</div><div class="v">${cats}<em> peer medians</em></div></div>`,
    `<div class="stat"><div class="k">Trading protocols</div><div class="v">${R.live_size}<em> to compare</em></div></div>`,
  ].join('');
  $('stamp').innerHTML = `snapshot <b>${esc(R.as_of)}</b><br/>floor ${money(R.floor_usd)}<br/>model <b>${esc(R.model_version)}</b>`;
  $('sub').textContent = `${R.rows.length} pre-token protocols priced from ${book.global_n} trading peers; floor ${money(R.floor_usd)} TVL`;
  $('model-line').textContent =
    `A dollar of TVL is worth what the market already pays for it: for each category the model takes the median market cap over TVL of the snapshot's own trading protocols, shrinks that median toward the whole book's when a category is thin, and prices a pre-token protocol at its TVL times that multiple, times a damped seven-day growth factor and a maturity factor.`;
  $('model-fine').textContent =
    `multiple = (n x category median + ${R.model.peer_shrink} x book median) / (n + ${R.model.peer_shrink})  |  growth = 1 + clamp(7d, ${R.model.growth_floor}, ${R.model.growth_cap})/100 x ${R.model.growth_weight}  |  maturity = ${R.model.maturity_floor} + min(age, ${R.model.maturity_days})/${R.model.maturity_days} x ${R.model.maturity_range}  |  implied = TVL x multiple x growth x maturity`;
  $('foot-line').textContent = `Source: ${R.source} | ${R.watchlist_size} watchlist protocols, ${R.board_size} rows, ${R.live_size} trading protocols kept apart from the board | implied values are this model's claim, not a prediction.`;
}

function buildMenu(host, picker, options, current, onPick) {
  const drawer = $(host);
  drawer.innerHTML = '';
  options.forEach((o) => {
    const b = document.createElement('button');
    b.textContent = o.label;
    b.className = o.value === current ? 'on' : '';
    b.onclick = () => {
      drawer.classList.remove('open');
      onPick(o.value, o.label);
    };
    drawer.appendChild(b);
  });
  picker.onclick = (e) => {
    e.stopPropagation();
    const wasOpen = drawer.classList.contains('open');
    document.querySelectorAll('.drawer').forEach((d) => d.classList.remove('open'));
    if (!wasOpen) drawer.classList.add('open');
  };
}

function drawMenus() {
  const cats = [...new Set(R.rows.map((r) => r.category || 'Uncategorised'))].sort();
  const chains = [...new Set(R.rows.flatMap((r) => r.chains))].sort();
  buildMenu('draw-cat', $('pick-cat'), [{ label: 'All categories', value: null }, ...cats.map((c) => ({ label: c, value: c }))], state.cat, (v) => {
    state.cat = v;
    $('pick-cat').textContent = v === null ? 'All categories' : v;
    draw();
  });
  buildMenu('draw-chain', $('pick-chain'), [{ label: 'All chains', value: null }, ...chains.map((c) => ({ label: c, value: c }))], state.chain, (v) => {
    state.chain = v;
    $('pick-chain').textContent = v === null ? 'All chains' : v;
    draw();
  });
  const sorts = [
    { label: 'Sort: implied value', value: 'implied' },
    { label: 'Sort: TVL', value: 'tvl' },
    { label: 'Sort: seven-day growth', value: 'growth' },
    { label: 'Sort: age, oldest first', value: 'age' },
    { label: 'Sort: multiple', value: 'multiple' },
  ];
  buildMenu('draw-sort', $('pick-sort'), sorts, state.sort, (v, label) => {
    state.sort = v;
    $('pick-sort').textContent = label;
    draw();
  });
}

function drawBoard() {
  const rows = filtered();
  $('count').textContent = `${rows.length} of ${R.rows.length} rows`;
  if (rows.length === 0) {
    $('rows').innerHTML = '<div class="empty">Nothing matches these filters. Clear the search or pick another category.</div>';
    return;
  }
  $('rows').innerHTML = rows
    .map((r) => {
      const g = r.change_7d === null ? '' : r.change_7d >= 0 ? 'pos' : 'neg';
      return `<div class="row${r.slug === state.sel ? ' sel' : ''}" data-slug="${esc(r.slug)}">
        <span class="c-rank">${r.rank}</span>
        <span class="c-name"><b>${esc(r.name)}</b><i>${r.on_watchlist ? '<span class="watch">WATCHLIST</span> ' : ''}${esc(r.chains.slice(0, 3).join(' / ') || 'chain not recorded')}</i></span>
        <span class="c-cat">${esc(r.category || 'Uncategorised')}</span>
        <span class="c-num">${money(r.tvl_usd)}</span>
        <span class="c-num ${g}">${pct(r.change_7d)}</span>
        <span class="c-num">${age(r.age_days)}</span>
        <span class="c-num mults">${mult(r.peer_multiple)}</span>
        <span class="c-num">${money(r.implied_value_usd)}</span>
      </div>`;
    })
    .join('');
  [...$('rows').querySelectorAll('.row')].forEach((el) => {
    el.onclick = () => {
      state.sel = el.getAttribute('data-slug');
      drawBoard();
      drawDetail();
    };
  });
}

function drawDetail() {
  const r = byId(state.sel) || filtered()[0];
  if (!r) {
    $('detail').innerHTML = '<div class="empty">Pick a row to see how its value is derived.</div>';
    return;
  }
  state.sel = r.slug;
  const steps = (r.steps || []).length > 0 ? r.steps : null;
  const calc = [
    `TVL <b>${money(r.tvl_usd)}</b>`,
    `<span class="op">x</span> multiple <b>${mult(r.peer_multiple)}</b> <span class="op">(${r.peer_count >= R.model.peer_min_n ? `${esc(r.category || 'book')} median ${mult(r.peer_median)} over ${r.peer_count} trading peers, shrunk toward the book` : `too thin to price alone: book median ${mult(R.peer_book.global)}; ${esc(r.category || 'its category')} shows ${mult(r.peer_median)} over ${r.peer_count} peer${r.peer_count === 1 ? '' : 's'}`})</span>`,
    `<span class="op">x</span> growth <b>${r.growth_multiplier.toFixed(3)}</b> <span class="op">(${pct(r.change_7d)} over 7d, damped)</span>`,
    `<span class="op">x</span> maturity <b>${r.maturity_multiplier.toFixed(3)}</b> <span class="op">(age ${age(r.age_days)})</span>`,
    `<span class="op">=</span> implied <b>${money(r.implied_value_usd)}</b>`,
  ].join('<br/>');
  $('detail').innerHTML = `
    <div class="head">
      <h3>${esc(r.name)}</h3>
      <div class="tag">#${r.rank} | ${esc(r.category || 'Uncategorised')} | ${esc(r.chains.join(' / ') || 'chain not recorded')}${r.on_watchlist ? ' | watchlist' : ' | early radar'}</div>
    </div>
    <div class="hero"><div class="k">Implied value if a token launched at these multiples</div><div class="big">${money(r.implied_value_usd)}</div></div>
    <div class="calc">${calc}</div>
    <div class="steps">
      <h4>How to farm it</h4>
      ${(r.farm_steps || [])
        .map(
          (s, i) => {
            const m = s.match(/^(.*?)\s*Cost:\s*(.*?)\.\s*Time:\s*(.*?)\.$/);
            const text = m ? m[1] : s;
            const cost = m ? m[2] : '';
            const time = m ? m[3] : '';
            return `<div class="step"><span class="n">${i + 1}</span><p>${esc(text)}${cost || time ? `<small>${esc(cost)} | ${esc(time)}</small>` : ''}</p></div>`;
          },
        )
        .join('')}
    </div>`;
}

function drawLive() {
  const head = `<div class="table-head">
      <span class="c-rank">#</span><span class="c-name">Trading protocol</span><span class="c-cat">Category</span>
      <span class="c-num">TVL</span><span class="c-num">7d</span><span class="c-num">Market cap</span><span class="c-num">Cap / TVL</span>
    </div>`;
  const body = R.live
    .map((r, i) => {
      const g = r.change_7d === null ? '' : r.change_7d >= 0 ? 'pos' : 'neg';
      return `<div class="row">
        <span class="c-rank">${i + 1}</span>
        <span class="c-name"><b>${esc(r.name)}</b><i>${esc(r.chains.slice(0, 3).join(' / ') || 'chain not recorded')}</i></span>
        <span class="c-cat">${esc(r.category || 'Uncategorised')}</span>
        <span class="c-num">${money(r.tvl_usd)}</span>
        <span class="c-num ${g}">${pct(r.change_7d)}</span>
        <span class="c-num">${money(r.mcap_usd)}</span>
        <span class="c-num mults">${mult(r.ratio)}</span>
      </div>`;
    })
    .join('');
  $('rows').innerHTML = head + body;
  $('count').textContent = `${R.live.length} trading protocols, the multiples the board prices with`;
  $('detail').innerHTML = `<div class="head"><h3>What the market pays</h3><div class="tag">the peer set</div></div>
    <div class="calc">Each row is a protocol the snapshot records a token for. Its market cap over its TVL is the multiple the market pays for a dollar of that kind of TVL; the board's model takes the median of these, per category, and prices the pre-token protocols at it.<br/><br/>Book median <b>${mult(R.peer_book.global)}</b> over <b>${R.peer_book.global_n}</b> trading protocols.</div>
    <div class="steps"><h4>Why this is the honest anchor</h4>
      <div class="step"><span class="n">1</span><p>The multiple is measured, not assumed: every trading protocol in the snapshot states both its market cap and its TVL.<span class="n"></span></p></div>
      <div class="step"><span class="n">2</span><p>A category's median is used instead of its mean, so one 20x outlier cannot lift a whole book.<span class="n"></span></p></div>
      <div class="step"><span class="n">3</span><p>Thin categories lean on the book's median: with n peers the weight on the category is n/(n+${R.model.peer_shrink}).<span class="n"></span></p></div>
    </div>`;
}

function draw() {
  state.view === 'board' ? (drawBoard(), drawDetail()) : drawLive();
}

$('q').addEventListener('input', (e) => {
  state.q = e.target.value;
  draw();
});
$('watch-only').addEventListener('click', (e) => {
  state.watchOnly = !state.watchOnly;
  e.currentTarget.classList.toggle('on', state.watchOnly);
  draw();
});
$('tabs').addEventListener('click', (e) => {
  const btn = e.target.closest('.tab');
  if (!btn) return;
  state.view = btn.getAttribute('data-view');
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('on', t === btn));
  draw();
});
document.addEventListener('click', () => document.querySelectorAll('.drawer').forEach((d) => d.classList.remove('open')));

// A hash sets the page's opening state, so a screenshot can show the board, a detail view or a filter.
function fromHash() {
  const h = decodeURIComponent((location.search || '').replace(/^\?/, '') || (location.hash || '').replace(/^#/, ''));
  if (h === '') return;
  for (const part of h.split('&')) {
    const [k, v] = part.split('=');
    if (k === 'sel') state.sel = v;
    else if (k === 'cat') state.cat = v;
    else if (k === 'chain') state.chain = v;
    else if (k === 'sort') state.sort = v;
    else if (k === 'watch') state.watchOnly = v === '1';
    else if (k === 'view') state.view = v;
    else if (k === 'q') state.q = v;
  }
  if (state.cat !== null) $('pick-cat').textContent = state.cat;
  if (state.chain !== null) $('pick-chain').textContent = state.chain;
  if (state.q !== '') $('q').value = state.q;
  $('watch-only').classList.toggle('on', state.watchOnly);
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('on', t.getAttribute('data-view') === state.view));
}

drawStrip();
drawMenus();
fromHash();
draw();
